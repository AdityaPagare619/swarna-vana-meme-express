// POST /api/turn — one memoryful player turn (TurnRequest → TurnResponse
//   + reaction + questSignals). Free-text channel: mode 'type' accepts any
//   language / Romanized / code-mix; history, questState, inventory, wallet,
//   clipped/mastered words ride along so NPCs remember (amendment 26 Dec).
//   NO FAKE: live mode (SARVAM_MODE=live + key) failure → HTTP 502
//   { error:'live_call_failed', retryable:true }; mock replies source:'mock'.
// GET  /api/turn — health { ok, mode, live, ... }; `live` drives the UI
//   "Live Sarvam" indicator.
// Extra POST kinds (discriminated by `kind`, absent on a plain TurnRequest):
//   { kind:'ambient', routeId, lang, coach, clippedWords?, seedLines?, sessionId? }
//   { kind:'ambient_voices', routeId, lang, coach, stationName?, sessionId? }
//   { kind:'transcribe', audioBase64, lang, coach?, npc?, vocabulary?, durationSec?, sessionId? }
//   { kind:'speak', text, lang, npc, coach, pace?, pitch?, sessionId? }
//   { kind:'rhyme_clash', routeId, lang, coach, npc, hookPrompt, expectedHint, acceptedTerms, slipPairs?, playerText, mode, hintStripped?, sessionId? }
//   { kind:'generate_event', routeId, lang, stationName, sessionId? }
//   { kind:'apna_state', sessionId? }
//   { kind:'models' }
//   { kind:'ivc_clone', audioBase64, mimeType?, lang, name?, consent:{explicit:true,consentedAt}, sessionId? }
//   { kind:'ivc_speak', voiceHandle, text, lang, pace?, pitch?, sessionId? }
//   { kind:'ivc_delete', voiceHandle, sessionId? }
// Node-style handler: runs unchanged as a Vercel serverless function and
// under the Vite dev middleware in vite.config.ts. Keys: server env
// (SARVAM_API_KEY) or the player's BYOK `X-Sarvam-Api-Key` header (wins,
// request-scoped, never stored/logged/echoed; svc- IDs never echoed either).
// A BYOK header also opts this instance into live mode when no server key
// exists — see enableLiveForByok.

import type { IncomingMessage, ServerResponse } from 'node:http';
import type { CoachId, LangCode, RhymeClashRequest, RhymeClashSlipPair, TurnRequest } from '../shared/contracts.js';
import {
  explainKhidkiWord, generateKhidkiVerse,
  generateLiveEvent, getAmbientGossip, getAmbientVoices, getApnaSnapshot, getHealth, handleRhymeClash,
  handleTurn, LiveCallFailedError, speakText, transcribe,
  type AmbientRequest, type TranscribeRequest,
} from '../server/orchestrator.js';
import { cloneVoice, deleteVoice, IVC_MAX_SPEAK_CHARS, speakAsTwin } from '../server/sarvam/ivc.js';
import { forceMockForRequest, getActiveApiKey, hasServerApiKey, keyPayer, redact, runWithApiKey, sarvamFetch, sarvamMode, SarvamValidationError } from '../server/sarvam/guard.js';
import { capConfig, CAPPED_MESSAGE, chargeHostCall, decodeSession } from '../server/caps.js';
import { assignAbVariant, logPlaytestEvent, summarizePlaytestLogs } from '../server/playtestLog.js';

type Req = IncomingMessage & { body?: unknown };
type Res = ServerResponse;

const LANGS: LangCode[] = ['kn-IN', 'ta-IN', 'mr-IN', 'bn-IN', 'ml-IN', 'te-IN', 'gu-IN', 'pa-IN', 'od-IN', 'hi-IN', 'en-IN'];
const COACHES: CoachId[] = ['A1', 'B2', 'S2', 'PC', 'PLATFORM'];
const MAX_BODY_BYTES = 8 * 1024 * 1024; // headroom for base64 push-to-talk clips
const MAX_IVC_AUDIO_B64 = 4 * 1024 * 1024; // ~3 MB binary cap for IVC reference clip

function safeMsg(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  return redact(raw).replace(/\bsvc-[A-Za-z0-9_-]+\b/g, '[redacted-voice]');
}

// Hybrid caps: set per-request (on res, concurrency-safe) before dispatch;
// send() merges it into JSON payloads so the client badge can say "Capped".
type CapRes = Res & {
  capNotice?: { capped: true; capReason: string; message: string };
  capCookie?: string;
};
function send(res: Res, status: number, payload: unknown): void {
  const r = res as CapRes;
  if (r.capCookie) res.setHeader('Set-Cookie', r.capCookie);
  const merged = r.capNotice && payload && typeof payload === 'object' && !Array.isArray(payload)
    ? { ...(payload as Record<string, unknown>), ...r.capNotice } : payload;
  const body = JSON.stringify(merged);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(body);
}

async function readJsonBody(req: Req): Promise<unknown> {
  if (req.body !== undefined && req.body !== null && req.body !== '') {
    // P2: validate size even when Vercel/middleware pre-parsed req.body.
    const rawStr = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    if (Buffer.byteLength(rawStr, 'utf8') > MAX_BODY_BYTES) throw new Error('body too large');
    return typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as string);
    size += buf.length;
    if (size > MAX_BODY_BYTES) throw new Error('body too large');
    chunks.push(buf);
  }
  const text = Buffer.concat(chunks).toString('utf8').trim();
  return text ? JSON.parse(text) : {};
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v : undefined);
const sessionIdOf = (v: unknown): string | undefined => str(v)?.slice(0, 64);
const strArray = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 100) : [];

function parseHistory(v: unknown): TurnRequest['history'] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((h) => {
    if (!isRecord(h)) return [];
    const role = h.role === 'npc' || h.role === 'assistant' ? 'npc' as const
      : h.role === 'player' || h.role === 'user' ? 'player' as const : undefined;
    const text = typeof h.text === 'string' ? h.text.slice(0, 500)
      : typeof h.content === 'string' ? h.content.slice(0, 500) : '';
    return role && text.trim() ? [{ role, text }] : [];
  }).slice(-12);
}

function parseTurn(body: Record<string, unknown>): TurnRequest | string {
  const lang = body.lang as LangCode;
  const coach = body.coach as CoachId;
  if (!LANGS.includes(lang)) return `lang must be one of ${LANGS.join(', ')}`;
  if (!COACHES.includes(coach)) return `coach must be one of ${COACHES.join(', ')}`;
  const mode = body.mode;
  if (mode !== 'voice' && mode !== 'domino' && mode !== 'type') return "mode must be 'voice' | 'domino' | 'type'";
  // playerText is free-form: any language / Romanized / code-mix, verbatim.
  // Empty = player approaches silently; the NPC opens (memory intact).
  return {
    routeId: str(body.routeId) ?? 'unknown',
    lang,
    coach,
    npc: str(body.npc) ?? 'Passenger',
    playerText: typeof body.playerText === 'string' ? body.playerText.slice(0, 1000) : '',
    mode,
    clippedWords: strArray(body.clippedWords),
    masteredWords: strArray(body.masteredWords),
    history: parseHistory(body.history),
    questState: typeof body.questState === 'string' ? body.questState.slice(0, 500)
      : isRecord(body.questState) ? JSON.stringify(body.questState).slice(0, 500) : undefined,
    inventory: strArray(body.inventory).slice(0, 20),
    wallet: typeof body.wallet === 'number' && Number.isFinite(body.wallet)
      ? Math.min(100_000, Math.max(0, Math.round(body.wallet))) : undefined,
    sessionId: sessionIdOf(body.sessionId),
  };
}

/**
 * BYOK live opt-in (27 Dec 2026, test-deploy root cause): the guard and
 * orchestrator only go live when SARVAM_MODE=live AND a key is present.
 * The test deploy shipped with neither SARVAM_MODE nor a server key, so a
 * player could paste+validate their own key and every NPC call still ran
 * mock/seed — validate_key bypasses mode, so entry looked successful while
 * voice/chat stayed scripted. A BYOK header is the player's explicit
 * opt-in to spend their OWN credits, so when (and only when) there is no
 * server key to protect, its presence flips this instance to live. Keyless
 * requests still resolve mock (no key → sarvamMode()='mock'), and a
 * deployment WITH a server key keeps the operator's SARVAM_MODE exactly as
 * configured — BYOK can never unlock spend on the host's key. Operators
 * should still set SARVAM_MODE=live (+ SARVAM_REQUIRE_KEY=true on public
 * deploys, see .env.example); this makes BYOK work even when they forgot.
 */
export function enableLiveForByok(candidate: string | undefined): boolean {
  if (!candidate || candidate.length < 12) return false;
  if (hasServerApiKey()) return false;
  if (process.env.SARVAM_MODE?.toLowerCase() !== 'live') {
    process.env.SARVAM_MODE = 'live';
  }
  return true;
}

export default async function handler(req: Req, res: Res): Promise<void> {
  const headerKey =
    typeof req.headers?.['x-sarvam-api-key'] === 'string'
      ? req.headers['x-sarvam-api-key'].replace(/^["']|["']$/g, '').trim().slice(0, 200)
      : undefined;
  enableLiveForByok(headerKey || undefined);
  return runWithApiKey(headerKey || undefined, () => handleRequest(req, res, headerKey || undefined));
}

async function handleRequest(req: Req, res: Res, headerKey?: string): Promise<void> {
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-SVE-AB, X-Sarvam-Api-Key');
  const t0 = Date.now();
  let logKind: 'turn' | 'ambient' | 'ambient_voices' | 'transcribe' | 'models' | 'ivc_clone' | 'ivc_speak' | 'ivc_delete' | 'speak' | 'rhyme_clash' | 'generate_event' | 'apna_state' | 'khidki_explain' | 'khidki_verse' = 'turn';
  let logSession = 'local-player';
  let logAb = assignAbVariant(logSession, typeof req.headers?.['x-sve-ab'] === 'string' ? req.headers['x-sve-ab'] : undefined);
  let logMeta: Record<string, string | undefined> = {};
  try {
    if (req.method === 'OPTIONS') { res.statusCode = 204; res.end(); return; }
    if (req.method === 'GET') {
      if (typeof req.url === 'string' && req.url.includes('logs=summary')) {
        send(res, 200, summarizePlaytestLogs());
        return;
      }
      const health = await getHealth();
      // Honest status for the HUD: `live` already reflects BYOK header +
      // mode; say whose key would pay so the UI never guesses.
      const cfg = capConfig();
      const sess = decodeSession(
        typeof req.headers?.cookie === 'string' ? req.headers.cookie : undefined, Date.now());
      const capped = !headerKey && health.live && sess.used >= cfg.sessionTurns;
      send(res, 200, {
        ...health,
        byokKeyPresent: !!headerKey,
        liveVia: health.live ? (headerKey ? 'byok' : 'host') : null,
        payer: keyPayer(),
        capped,
        ...(capped ? { message: CAPPED_MESSAGE } : {}),
        cap: { sessionUsed: sess.used, sessionLimit: cfg.sessionTurns, ipPerMin: cfg.ipPerMin, dailyLimit: cfg.dailyTurns },
      });
      return;
    }
    if (req.method !== 'POST') { send(res, 405, { error: 'method not allowed — use GET (health) or POST (turn)' }); return; }

    const body = await readJsonBody(req);
    if (!isRecord(body)) { send(res, 400, { error: 'JSON object body required' }); return; }

    // BYOK key validation (₹0 GET /v2/models probe — never logs or echoes key!)
    if (body.kind === 'validate_key') {
      const candidate = str(body.apiKey)?.replace(/^["']|["']$/g, '').trim() ?? getActiveApiKey();
      if (!candidate || candidate.length < 12) {
        send(res, 400, { ok: false, error: 'Please paste a valid Sarvam API key.' });
        return;
      }
      try {
        const base = (process.env.SARVAM_BASE_URL ?? 'https://api.sarvam.ai').replace(/\/$/, '');
        const r = await fetch(`${base}/v2/models`, {
          method: 'GET',
          headers: { 'api-subscription-key': candidate },
        });
        if (!r.ok) {
          send(res, 401, {
            ok: false,
            error: r.status === 401 || r.status === 403
              ? 'Sarvam rejected that API key. Please check and paste a valid subscription key.'
              : `Could not verify key right now (HTTP ${r.status}).`,
          });
          return;
        }
        const json = (await r.json().catch(() => ({}))) as { data?: unknown[]; models?: unknown[] };
        const count = Array.isArray(json?.data) ? json.data.length : Array.isArray(json?.models) ? json.models.length : 0;
        // A verified BYOK key is a live opt-in (see enableLiveForByok).
        // Report `live` truthfully: if a server key exists but the operator
        // left SARVAM_MODE=mock, live stays false and the client must say so
        // instead of claiming "live unlocked".
        enableLiveForByok(candidate);
        send(res, 200, { ok: true, modelCount: count, live: sarvamMode() === 'live' || (!hasServerApiKey() && candidate.length >= 12) });
      } catch {
        send(res, 502, { ok: false, error: 'Could not reach Sarvam API to verify the key.' });
      }
      return;
    }

    // Strict fail-closed BYOK gate (enforced on Vercel via SARVAM_REQUIRE_KEY=true!)
    const requireKey = process.env.SARVAM_REQUIRE_KEY?.toLowerCase() === 'true';
    if (requireKey && !getActiveApiKey()) {
      send(res, 401, {
        error: 'api_key_required',
        message: 'Import your own Sarvam API key to board and run live AI agents, voices, and evaluations.',
      });
      return;
    }

    // HYBRID CAPS: BYOK bypasses entirely. Host-paid live calls charge
    // per-IP/min + per-session + global daily; exceeded → this request
    // degrades to honest scripted fallback (forceMock), never a wall.
    if (keyPayer() === 'host' && sarvamMode() === 'live') {
      const ip = (typeof req.headers?.['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0].trim() : '')
        || req.socket?.remoteAddress || 'unknown';
      const decision = chargeHostCall({
        kind: typeof body.kind === 'string' ? body.kind : undefined,
        ip,
        cookieHeader: typeof req.headers?.cookie === 'string' ? req.headers.cookie : undefined,
      });
      (res as CapRes).capCookie = decision.setCookie;
      if (!decision.allowed) {
        forceMockForRequest();
        (res as CapRes).capNotice = {
          capped: true, capReason: decision.reason ?? 'session', message: CAPPED_MESSAGE,
        };
      }
    }

    logSession = sessionIdOf(body.sessionId) ?? 'local-player';
    logAb = assignAbVariant(logSession, typeof body.abVariant === 'string' ? body.abVariant : (typeof req.headers?.['x-sve-ab'] === 'string' ? req.headers['x-sve-ab'] : undefined));
    logMeta = {
      routeId: str(body.routeId),
      lang: str(body.lang),
      coach: str(body.coach),
      npc: str(body.npc),
      mode: str(body.mode),
    };

    if (body.kind === 'ambient_voices') {
      logKind = 'ambient_voices';
      const lang = body.lang as LangCode;
      const coach = body.coach as CoachId;
      if (!LANGS.includes(lang) || !COACHES.includes(coach)) {
        send(res, 400, { error: 'ambient_voices requires valid lang and coach' }); return;
      }
      const out = await getAmbientVoices({
        routeId: str(body.routeId) ?? 'unknown',
        lang,
        coach,
        stationName: str(body.stationName)?.slice(0, 64),
        sessionId: logSession,
      });
      logPlaytestEvent({
        ts: new Date().toISOString(), kind: 'ambient_voices', sessionId: logSession,
        abVariant: logAb.variant, abArmLabel: logAb.label,
        ...logMeta, status: 200, totalMs: Date.now() - t0,
        source: out.source, modelUsed: out.modelUsed, creditsSpent: out.creditsSpent,
      });
      send(res, 200, out);
      return;
    }

    if (body.kind === 'khidki_explain') {
      logKind = 'khidki_explain';
      const lang = body.lang as LangCode;
      const word = str(body.word);
      if (!LANGS.includes(lang) || !word) {
        send(res, 400, { error: 'khidki_explain requires valid lang and word' }); return;
      }
      const out = await explainKhidkiWord({
        lang,
        word: word.slice(0, 64),
        rom: str(body.rom)?.slice(0, 64),
        gloss: str(body.gloss)?.slice(0, 120),
        songTitle: str(body.songTitle)?.slice(0, 80),
        sessionId: logSession,
      });
      send(res, 200, out);
      return;
    }

    if (body.kind === 'khidki_verse') {
      logKind = 'khidki_verse';
      const lang = body.lang as LangCode;
      if (!LANGS.includes(lang)) {
        send(res, 400, { error: 'khidki_verse requires valid lang' }); return;
      }
      const out = await generateKhidkiVerse({
        lang,
        songTitle: str(body.songTitle)?.slice(0, 80),
        learnedWords: strArray(body.learnedWords).slice(0, 6),
        companionName: str(body.companionName)?.slice(0, 48),
        question: str(body.question)?.slice(0, 220),
        sessionId: logSession,
      });
      send(res, 200, out);
      return;
    }

    if (body.kind === 'ambient') {
      logKind = 'ambient';
      const lang = body.lang as LangCode;
      const coach = body.coach as CoachId;
      if (!LANGS.includes(lang) || !COACHES.includes(coach)) {
        send(res, 400, { error: 'ambient requires valid lang and coach' }); return;
      }
      const ambient: AmbientRequest = {
        routeId: str(body.routeId) ?? 'unknown', lang, coach,
        clippedWords: strArray(body.clippedWords),
        seedLines: strArray(body.seedLines),
        sessionId: logSession,
      };
      const out = await getAmbientGossip(ambient);
      logPlaytestEvent({
        ts: new Date().toISOString(), kind: 'ambient', sessionId: logSession,
        abVariant: logAb.variant, abArmLabel: logAb.label,
        ...logMeta, status: 200, totalMs: Date.now() - t0,
        source: out.source, creditsSpent: out.creditsSpent,
      });
      send(res, 200, out);
      return;
    }

    if (body.kind === 'transcribe') {
      logKind = 'transcribe';
      const lang = body.lang as LangCode;
      if (!LANGS.includes(lang) || !str(body.audioBase64)) {
        send(res, 400, { error: 'transcribe requires valid lang and audioBase64' }); return;
      }
      const coach = COACHES.includes(body.coach as CoachId) ? (body.coach as CoachId) : undefined;
      const rawDur = typeof body.durationSec === 'number' && Number.isFinite(body.durationSec)
        ? Math.min(30, Math.max(0, body.durationSec)) : undefined;
      const input: TranscribeRequest = {
        audioBase64: body.audioBase64 as string,
        mimeType: str(body.mimeType),
        lang, coach,
        npc: str(body.npc),
        vocabulary: strArray(body.vocabulary),
        durationSec: rawDur,
        prefer: body.prefer === 'dictate' || body.prefer === 'saaras' ? body.prefer : 'auto',
        sessionId: logSession,
      };
      const out = await transcribe(input);
      logPlaytestEvent({
        ts: new Date().toISOString(), kind: 'transcribe', sessionId: logSession,
        abVariant: logAb.variant, abArmLabel: logAb.label,
        ...logMeta, status: 200, totalMs: Date.now() - t0,
        source: out.source, creditsSpent: out.creditsSpent,
        transcriptPreview: out.transcript,
      });
      send(res, 200, out);
      return;
    }

    if (body.kind === 'apna_state') {
      logKind = 'apna_state';
      const snap = getApnaSnapshot(logSession);
      logPlaytestEvent({
        ts: new Date().toISOString(), kind: 'apna_state', sessionId: logSession,
        abVariant: logAb.variant, abArmLabel: logAb.label,
        ...logMeta, status: 200, totalMs: Date.now() - t0,
        source: 'mock', creditsSpent: 0,
      });
      send(res, 200, snap);
      return;
    }

    if (body.kind === 'speak') {
      logKind = 'speak';
      const lang = body.lang as LangCode;
      const coach = COACHES.includes(body.coach as CoachId) ? (body.coach as CoachId) : 'B2';
      const text = str(body.text);
      if (!LANGS.includes(lang) || !text) {
        send(res, 400, { error: 'speak requires valid lang and text' }); return;
      }
      const out = await speakText({
        text: text.slice(0, 420),
        lang,
        npc: str(body.npc) ?? 'Passenger',
        coach,
        speaker: str(body.speaker),
        pace: typeof body.pace === 'number' && Number.isFinite(body.pace) ? body.pace : undefined,
        pitch: typeof body.pitch === 'number' && Number.isFinite(body.pitch) ? body.pitch : undefined,
        sessionId: logSession,
      });
      logPlaytestEvent({
        ts: new Date().toISOString(), kind: 'speak', sessionId: logSession,
        abVariant: logAb.variant, abArmLabel: logAb.label,
        ...logMeta, status: 200, totalMs: Date.now() - t0,
        source: out.source, creditsSpent: out.creditsSpent,
        hasAudio: !!out.audioUrl, audioBytes: out.audioUrl?.length ?? 0,
      });
      send(res, 200, out);
      return;
    }

    if (body.kind === 'rhyme_clash') {
      logKind = 'rhyme_clash';
      const lang = body.lang as LangCode;
      const coach = body.coach as CoachId;
      if (!LANGS.includes(lang) || !COACHES.includes(coach)) {
        send(res, 400, { error: 'rhyme_clash requires valid lang and coach' }); return;
      }
      const rawMode = body.mode;
      if (rawMode !== 'voice' && rawMode !== 'type' && rawMode !== 'bluff') {
        send(res, 400, { error: "rhyme_clash mode must be 'voice' | 'type' | 'bluff'" }); return;
      }
      const slipPairs: RhymeClashSlipPair[] = Array.isArray(body.slipPairs)
        ? body.slipPairs.flatMap((p) => {
            if (!isRecord(p)) return [];
            const heard = str(p.heard);
            const intended = str(p.intended);
            const badgeTitle = str(p.badgeTitle);
            if (!heard || !intended || !badgeTitle) return [];
            return [{
              heard: heard.slice(0, 48),
              intended: intended.slice(0, 48),
              badgeTitle: badgeTitle.slice(0, 48),
              ...(str(p.badgeIcon) ? { badgeIcon: str(p.badgeIcon)!.slice(0, 8) } : {}),
              ...(str(p.rumorText) ? { rumorText: str(p.rumorText)!.slice(0, 180) } : {}),
            }];
          }).slice(0, 20)
        : [];
      const clashReq: RhymeClashRequest = {
        routeId: str(body.routeId) ?? 'unknown',
        lang,
        coach,
        npc: str(body.npc) ?? 'Card Squad',
        hookPrompt: typeof body.hookPrompt === 'string' ? body.hookPrompt.slice(0, 360) : '',
        expectedHint: typeof body.expectedHint === 'string' ? body.expectedHint.slice(0, 180) : '',
        acceptedTerms: strArray(body.acceptedTerms).slice(0, 24),
        ...(slipPairs.length ? { slipPairs } : {}),
        playerText: typeof body.playerText === 'string' ? body.playerText.slice(0, 500) : '',
        mode: rawMode,
        hintStripped: body.hintStripped === true,
        sessionId: logSession,
      };
      const out = await handleRhymeClash(clashReq);
      logPlaytestEvent({
        ts: new Date().toISOString(), kind: 'rhyme_clash', sessionId: logSession,
        abVariant: logAb.variant, abArmLabel: logAb.label,
        ...logMeta, status: 200, totalMs: Date.now() - t0,
        source: out.source, modelUsed: out.modelUsed, creditsSpent: out.creditsSpent,
        playerPreview: clashReq.playerText,
        npcNativePreview: out.npcNative,
        npcGlossPreview: out.npcGloss,
        hasAudio: !!out.audioUrl, audioBytes: out.audioUrl?.length ?? 0,
      });
      send(res, 200, out);
      return;
    }

    if (body.kind === 'generate_event') {
      logKind = 'generate_event';
      const lang = body.lang as LangCode;
      const stationName = str(body.stationName);
      if (!LANGS.includes(lang) || !stationName) {
        send(res, 400, { error: 'generate_event requires valid lang and stationName' }); return;
      }
      const out = await generateLiveEvent({
        routeId: str(body.routeId) ?? 'unknown',
        lang,
        stationName: stationName.slice(0, 64),
        sessionId: logSession,
      });
      logPlaytestEvent({
        ts: new Date().toISOString(), kind: 'generate_event', sessionId: logSession,
        abVariant: logAb.variant, abArmLabel: logAb.label,
        ...logMeta, status: 200, totalMs: Date.now() - t0,
        source: out.source, modelUsed: out.modelUsed, creditsSpent: out.creditsSpent,
      });
      send(res, 200, out);
      return;
    }

    if (body.kind === 'models') {
      if (sarvamMode() !== 'live') {
        send(res, 200, {
          mode: 'mock',
          live: false,
          models: [
            'sarvam-105b-conversations',
            'sarvam-prism',
            'bulbul:v4-flash',
            'mayura:v1',
            'saaras:v3',
            'dictate:v1',
            'embeddinggemma-2',
          ],
        });
        return;
      }
      try {
        const raw = await sarvamFetch('/v2/models', { method: 'GET' });
        send(res, 200, { mode: 'live', live: true, data: raw });
      } catch (err) {
        send(res, 502, { error: 'models_fetch_failed', detail: safeMsg(err), retryable: true });
      }
      return;
    }

    const ivcError = (meta: { error?: { status: number; code?: string; failureReasons?: string[]; failedChecks?: string[]; message: string } }, what: string) => {
      const e = meta.error;
      const reasons = [...(e?.failureReasons ?? []), ...(e?.failedChecks ?? []).map((c) => `failed check: ${c}`)];
      return {
        error: `${what} failed on Sarvam${e ? ` (HTTP ${e.status}${e.code ? ` ${e.code}` : ''})` : ''}: ${reasons.length ? reasons.join('; ') : (e?.message ?? 'live call did not complete')}. Nothing was saved.`,
        sarvamStatus: e?.status, sarvamCode: e?.code,
        failureReasons: e?.failureReasons, failedChecks: e?.failedChecks,
      };
    };
    if (body.kind === 'ivc_clone') {
      const lang = body.lang as LangCode | 'as-IN';
      const audioBase64 = str(body.audioBase64);
      const consent = isRecord(body.consent) ? body.consent : null;
      if ((lang !== 'as-IN' && !LANGS.includes(lang)) || !audioBase64) {
        send(res, 400, { error: 'ivc_clone requires valid lang and audioBase64' }); return;
      }
      if (audioBase64.length > MAX_IVC_AUDIO_B64) {
        send(res, 413, { error: 'ivc_clone audio exceeds size limit' }); return;
      }
      const cloneMime = (str(body.mimeType) ?? 'audio/wav').split(';')[0].trim().toLowerCase();
      if (!['audio/wav','audio/x-wav','audio/mpeg','audio/flac','audio/opus','audio/aac','audio/x-mulaw','audio/basic','audio/l16'].includes(cloneMime)) {
        send(res, 422, { error: `Unsupported sample format "${cloneMime}" — Sarvam accepts WAV/MP3/FLAC/OPUS/AAC, not webm. The app converts to WAV; please re-record/re-upload.` }); return;
      }
      const dur = typeof body.durationSec === 'number' ? body.durationSec : undefined;
      if (dur !== undefined && (dur < 4.9 || dur > 15.1)) {
        send(res, 422, { error: `Sample is ${dur.toFixed(1)}s — Sarvam needs 5–15s of voice (10–15s works best).` }); return;
      }
      if (!consent || consent.explicit !== true || typeof consent.consentedAt !== 'string' || !Number.isFinite(Date.parse(consent.consentedAt))) {
        send(res, 400, { error: 'ivc_clone requires explicit consent with valid ISO consentedAt timestamp' }); return;
      }
      const cloned = await cloneVoice({
        audioBase64,
        mimeType: str(body.mimeType) ?? 'audio/wav',
        lang,
        name: str(body.name)?.slice(0, 48),
        consent: {
          explicit: true,
          consentedAt: consent.consentedAt,
          statement: str(consent.statement)?.slice(0, 240),
        },
        sessionId: sessionIdOf(body.sessionId),
      });
      // mock/seed-fallback is never live
      if (sarvamMode() === 'live' && cloned.meta.source !== 'live') {
        send(res, cloned.meta.error?.status === 422 ? 422 : 502, ivcError(cloned.meta, 'Voice cloning')); return;
      }
      send(res, 200, cloned);
      return;
    }

    if (body.kind === 'ivc_speak') {
      const voiceHandle = str(body.voiceHandle);
      const text = str(body.text);
      const lang = body.lang as LangCode | 'as-IN';
      if ((!voiceHandle && !str(body.refAudioBase64)) || !text || (lang !== 'as-IN' && !LANGS.includes(lang))) {
        send(res, 400, { error: 'ivc_speak requires voiceHandle, text, and valid lang' }); return;
      }
      if (text.length > IVC_MAX_SPEAK_CHARS) {
        send(res, 400, { error: `ivc_speak text exceeds ${IVC_MAX_SPEAK_CHARS} chars` }); return;
      }
      if (str(body.refAudioBase64) && (str(body.refAudioBase64) as string).length > MAX_IVC_AUDIO_B64) {
        send(res, 413, { error: 'ivc_speak ref audio exceeds size limit' }); return;
      }
      if (str(body.refAudioBase64)) {
        const c = isRecord(body.consent) ? body.consent : null;
        if (!c || c.explicit !== true || typeof c.consentedAt !== 'string' || !Number.isFinite(Date.parse(c.consentedAt))) {
          send(res, 400, { error: 'ivc_speak with ref audio requires explicit consent with valid ISO consentedAt timestamp' }); return;
        }
      }
      const spoken = await speakAsTwin({
        voiceHandle: voiceHandle ?? '',
        refAudioBase64: str(body.refAudioBase64) && (str(body.refAudioBase64) as string).length <= MAX_IVC_AUDIO_B64 ? str(body.refAudioBase64) : undefined,
        text,
        lang,
        refMimeType: str(body.refMimeType) ?? 'audio/wav',
        pace: typeof body.pace === 'number' && Number.isFinite(body.pace) ? Math.min(2, Math.max(0.5, body.pace)) : undefined,
        pitch: typeof body.pitch === 'number' && Number.isFinite(body.pitch) ? Math.min(0.5, Math.max(-0.5, body.pitch)) : undefined,
        sessionId: sessionIdOf(body.sessionId),
      });
      // mock silent WAV is never live
      if (sarvamMode() === 'live' && spoken.meta.source !== 'live') {
        send(res, spoken.meta.error?.status === 422 ? 422 : 502, ivcError(spoken.meta, 'Twin speech')); return;
      }
      send(res, 200, spoken);
      return;
    }

    if (body.kind === 'ivc_delete') {
      const voiceHandle = str(body.voiceHandle);
      if (!voiceHandle) { send(res, 400, { error: 'ivc_delete requires voiceHandle' }); return; }
      const deleted = await deleteVoice({ voiceHandle, sessionId: sessionIdOf(body.sessionId) });
      if (!deleted.deleted && sarvamMode() === 'live' && deleted.meta.source !== 'live') {
        send(res, 502, { error: 'ivc_delete_failed', retryable: true }); return;
      }
      send(res, 200, deleted);
      return;
    }

    const turn = parseTurn(body);
    if (typeof turn === 'string') { send(res, 400, { error: turn }); return; }
    // Experiment teach-style-v1: Arm B gently nudges a culture/cinema-hook-first teaching tone.
    if (logAb.variant === 'B') {
      const cue = ' [AB-B: weave a warm cultural or cinema-rhyme hook into your reply!]';
      turn.questState = ((turn.questState ?? '') + cue).slice(0, 500);
    }
    const turnOut = await handleTurn(turn);
    logPlaytestEvent({
      ts: new Date().toISOString(),
      kind: 'turn',
      sessionId: logSession,
      abVariant: logAb.variant,
      abArmLabel: logAb.label,
      routeId: turn.routeId,
      lang: turn.lang,
      coach: turn.coach,
      npc: turn.npc,
      mode: turn.mode,
      status: 200,
      totalMs: Date.now() - t0,
      source: turnOut.source,
      modelUsed: turnOut.modelUsed,
      creditsSpent: turnOut.creditsSpent,
      playerPreview: turn.playerText,
      npcNativePreview: turnOut.npcNative,
      npcGlossPreview: turnOut.npcGloss,
      reaction: turnOut.reaction,
      intent: turnOut.prism?.intent,
      politeness: turnOut.prism?.politeness,
      evalVerdict: turnOut.evaluation?.verdict,
      evalScore: turnOut.evaluation?.score,
      hasAudio: !!turnOut.audioUrl,
      audioBytes: turnOut.audioUrl?.length ?? 0,
      hasLesson: !!turnOut.lesson,
      hasRecast: !!turnOut.recast,
    });
    send(res, 200, { ...turnOut, abVariant: logAb.variant, abArmLabel: logAb.label });
  } catch (err) {
    // NO FAKE: live failure is a retryable 502, never seed-as-live.
    logPlaytestEvent({
      ts: new Date().toISOString(),
      kind: logKind,
      sessionId: logSession,
      abVariant: logAb.variant,
      abArmLabel: logAb.label,
      ...logMeta,
      status: err instanceof LiveCallFailedError ? 502 : 500,
      totalMs: Date.now() - t0,
      error: safeMsg(err),
    });
    if (err instanceof LiveCallFailedError) {
      if (!res.headersSent) send(res, 502, { error: 'live_call_failed', retryable: true });
      else res.end();
      return;
    }
    if (err instanceof SarvamValidationError) {
      if (!res.headersSent) send(res, 400, { error: safeMsg(err) });
      else res.end();
      return;
    }
    const message = safeMsg(err);
    const status = message === 'body too large' ? 413 : message.includes('JSON') ? 400 : 500;
    if (!res.headersSent) send(res, status, { error: message });
    else res.end();
  }
}
