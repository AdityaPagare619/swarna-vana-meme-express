// POST /api/conductor — one Conductor beat proposal (BOL §4).
//   Body: { world, trigger, playerSaid?, sessionId? }
//   Live: Sarvam-105B reads the world summary and proposes ≤3 tool calls
//         as strict JSON → { source:'live', calls, parseErrors, modelUsed }
//   Mock / no key / host cap reached → { source:'scripted', calls:[] }
//         (+ capped/capReason/message when capped). The client then plays
//         an authored beat and labels it Scripted — never fake Live.
//   Live but unparseable → { source:'live', calls:[], invalid:true } so
//         the client falls back honestly instead of dressing seed as live.
// GET /api/conductor — health { ok, route, live, liveVia, payer }.
//
// This route only *proposes*. Guards + application live in
// src/game/conductor.ts on the client, where the World is the single
// source of truth; a hostile or hallucinating reply cannot move anything
// the guards reject. Hybrid key pattern mirrors api/turn.ts (read-only
// reference): BYOK `X-Sarvam-Api-Key` bypasses all host caps; host-paid
// live calls charge server/caps.ts (kind 'conductor' = 1 turn) and the
// guard.ts INR backstops. Key is request-scoped, never stored/logged/echoed.
//
// Choice documented (Lane C): a dedicated route instead of a new `kind`
// on /api/turn, because turn.ts is owned by another lane and the beat
// contract (world in, tool calls out) is not a player turn. Dev note:
// vite.config.ts currently mounts /api/turn.ts for every /api/* path, so
// local dev needs a one-line route for /api/conductor (integrator);
// Vercel serves this file as its own function automatically.
//
// UNVERIFIED: native tool-calling shape of sarvam-105b. We therefore ask
// for strict JSON in message content (the contract the NPC lane already
// relies on) and parseToolCalls also accepts an OpenAI-style tool_calls
// array if one ever comes back. No `tools` parameter is sent.

import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  buildConductorPrompt, createWorld, parseToolCalls,
  type Trigger, type World,
} from '../src/game/conductor.js';
import {
  estimate, forceMockForRequest, getActiveApiKey, guarded, hasServerApiKey,
  keyPayer, pick, asString, runWithApiKey, sarvamMode, sarvamPostJson,
} from '../server/sarvam/guard.js';
import { CAPPED_MESSAGE, chargeHostCall } from '../server/caps.js';

type Req = IncomingMessage & { body?: unknown };
type Res = ServerResponse;
type CapRes = Res & {
  capNotice?: { capped: true; capReason: string; message: string };
  capCookie?: string;
};

const MAX_BODY_BYTES = 256 * 1024;
const TRIGGER_KINDS = ['gate_open', 'two_misses', 'idle', 'unused_word', 'station_approaching', 'kind_or_rude', 'manual'];

function send(res: Res, status: number, payload: unknown): void {
  const r = res as CapRes;
  if (r.capCookie) res.setHeader('Set-Cookie', r.capCookie);
  const merged = r.capNotice && payload && typeof payload === 'object' && !Array.isArray(payload)
    ? { ...(payload as Record<string, unknown>), ...r.capNotice } : payload;
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(merged));
}

async function readJsonBody(req: Req): Promise<unknown> {
  if (req.body !== undefined && req.body !== null && req.body !== '') {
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

/** Same BYOK live opt-in as api/turn.ts enableLiveForByok (kept in sync;
 *  duplicated so this function does not bundle the whole turn pipeline). */
function enableLiveForByok(candidate: string | undefined): boolean {
  if (!candidate || candidate.length < 12) return false;
  if (hasServerApiKey()) return false;
  if (process.env.SARVAM_MODE?.toLowerCase() !== 'live') process.env.SARVAM_MODE = 'live';
  return true;
}

/** Client world is untrusted input used only to build the prompt summary;
 *  bound its shape so a bloated payload cannot inflate the model call.
 *  Anything malformed falls back to the authored A1 opening world. */
function sanitizeWorld(raw: unknown): World {
  if (!isRecord(raw)) return createWorld();
  const bound = (v: unknown, max: number): Record<string, never> =>
    isRecord(v) ? Object.fromEntries(Object.entries(v).slice(0, max)) as Record<string, never> : {};
  const base = createWorld();
  return {
    ...base,
    clockMin: typeof raw.clockMin === 'number' ? Math.min(10_000, Math.max(0, raw.clockMin)) : 0,
    station: typeof raw.station === 'string' ? raw.station.slice(0, 64) : base.station,
    lightsOn: raw.lightsOn === true,
    home: (typeof raw.home === 'string' ? raw.home.slice(0, 8) : base.home) as World['home'],
    target: (typeof raw.target === 'string' ? raw.target.slice(0, 8) : base.target) as World['target'],
    activeEvent: typeof raw.activeEvent === 'string' ? raw.activeEvent.slice(0, 32) : null,
    hintLevel: typeof raw.hintLevel === 'number' ? Math.min(3, Math.max(0, Math.floor(raw.hintLevel))) : 0,
    places: Array.isArray(raw.places)
      ? raw.places.filter((p): p is string => typeof p === 'string').slice(0, 16) : base.places,
    people: bound(raw.people, 24) as World['people'],
    objects: bound(raw.objects, 24) as World['objects'],
    words: bound(raw.words, 40) as World['words'],
    events: Array.isArray(raw.events) ? raw.events.slice(-30) as World['events'] : [],
  };
}

function sanitizeTrigger(raw: unknown): Trigger {
  if (isRecord(raw) && typeof raw.kind === 'string' && TRIGGER_KINDS.includes(raw.kind)) {
    const t: Record<string, unknown> = { kind: raw.kind };
    for (const k of ['objectId', 'wordId', 'station', 'factId'])
      if (typeof raw[k] === 'string') t[k] = (raw[k] as string).slice(0, 64);
    if (typeof raw.idleSec === 'number') t.idleSec = Math.min(3600, Math.max(0, raw.idleSec));
    return t as Trigger;
  }
  return { kind: 'manual' };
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
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Sarvam-Api-Key');
  try {
    if (req.method === 'OPTIONS') { res.statusCode = 204; res.end(); return; }
    if (req.method === 'GET') {
      const live = sarvamMode() === 'live';
      send(res, 200, {
        ok: true, route: 'conductor', live,
        liveVia: live ? (headerKey ? 'byok' : 'host') : null,
        payer: keyPayer(),
      });
      return;
    }
    if (req.method !== 'POST') { send(res, 405, { error: 'method not allowed — use GET (health) or POST (beat)' }); return; }

    const body = await readJsonBody(req);
    if (!isRecord(body)) { send(res, 400, { error: 'JSON object body required' }); return; }

    // Hybrid caps: BYOK bypasses entirely. Host-paid live calls charge
    // per-IP/min + per-session + global daily; exceeded → honest scripted.
    if (keyPayer() === 'host' && sarvamMode() === 'live') {
      const ip = (typeof req.headers?.['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0].trim() : '')
        || req.socket?.remoteAddress || 'unknown';
      const decision = chargeHostCall({
        kind: 'conductor', ip,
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

    const world = sanitizeWorld(body.world);
    const trigger = sanitizeTrigger(body.trigger);
    const playerSaid = typeof body.playerSaid === 'string' ? body.playerSaid.slice(0, 500) : undefined;
    const sessionId = typeof body.sessionId === 'string' ? body.sessionId.slice(0, 64) : undefined;
    const prompt = buildConductorPrompt(world, trigger, playerSaid);
    const model = process.env.SARVAM_CONDUCTOR_MODEL?.trim() || 'sarvam-105b';

    const { data, meta } = await guarded<{ raw: unknown } | null>({
      product: 'llm105b',
      sessionId,
      model,
      estimatedInr: estimate.llm(prompt.system.length + prompt.user.length, 800),
      timeoutMs: 8_000,
      fallback: () => null, // mock / capped / breaker / live failure
      live: async (signal) => {
        const resJson = await sarvamPostJson('/v2/chat/completions', {
          model, temperature: 0.4, max_tokens: 400,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: prompt.system },
            { role: 'user', content: prompt.user },
          ],
        }, { signal });
        const message = pick(resJson, 'choices', '0', 'message');
        const toolCalls = isRecord(message) ? message.tool_calls : undefined;
        if (Array.isArray(toolCalls) && toolCalls.length) return { raw: toolCalls };
        const content = asString(pick(resJson, 'choices', '0', 'message', 'content'));
        if (!content) throw new Error('conductor: live response had no message content');
        return { raw: content };
      },
    });

    if (!data || meta.source !== 'live') {
      // Mock, capped, or live failure: scripted, labelled. (Unlike a
      // player turn, a beat has an authored fallback by design — BOL §9 —
      // so this is a 200 the client turns into a Scripted beat, not a 502.)
      send(res, 200, { source: 'scripted', calls: [], modelUsed: undefined, creditsSpent: 0 });
      return;
    }
    const { calls, errors } = parseToolCalls(data.raw);
    send(res, 200, {
      source: 'live',
      calls,
      parseErrors: errors,
      ...(calls.length ? {} : { invalid: true }),
      modelUsed: model,
      creditsSpent: meta.creditsSpent,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const status = message === 'body too large' ? 413 : message.includes('JSON') ? 400 : 500;
    if (!res.headersSent) send(res, status, { error: status === 500 ? 'conductor route failed' : message });
    else res.end();
  }
}
