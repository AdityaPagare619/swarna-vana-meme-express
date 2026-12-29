// Swarna Vana Express — turn orchestrator (API lane).
//
// Two tiers, keyless-first (MASTER_PLAN §8–9):
//   Tier 1  ambient gossip — LRU-cached per route/coach/review-words; seed
//           lines in mock mode, one 105B generation per cache key in live.
//   Tier 2  live turn — Prism fast reaction → Sarvam-105B NPC reply →
//           Mayura gloss + Bulbul audio in parallel. EmbeddingGemma-2 picks
//           clipped words to weave back in (spaced repetition).
//   Plus Dictate/Saaras transcription entry for push-to-talk.
//
// The Sarvam wrappers live in ./sarvam/ (parallel lane). This file defines a
// minimal local interface and dynamic-imports that module, normalising the
// many shapes it might export.
//
// Amendment (26 Dec, Aditya): two-way real-time conversation is the core.
// Turns are memoryful — per-NPC history, questState, inventory, wallet and
// clipped/mastered words flow into the Sarvam-105B prompt; free text in any
// language / Romanized / code-mix is a first-class channel (Mayura reads it,
// Prism referees it, 105B answers in character, off-script included).
// NO FAKE: in live mode (SARVAM_MODE=live + key) a failed/blocked call throws
// LiveCallFailedError (api/turn.ts → HTTP 502 {error:'live_call_failed',
// retryable:true}) — seed dialogue is NEVER dressed as a live reply, and a
// wrapper result whose meta.source is 'seed-fallback' OR 'mock' counts as
// failure. A host-cap forceMock (guard.isForceMock) makes the effective
// mode mock for THIS request, so capped replies/transcripts/voice are
// labelled mock/scripted — never live (29 Dec audit, capped mislabelling).
// Keyless mock mode answers from the seed engine, clearly source:'mock'.
// No credit is spent without SARVAM_MODE=live + a key.

import { createHash } from 'node:crypto';
import type {
  ApnaSnapshot, ChatTurn, CliffhangerTelegram, CoachId, LangCode, LessonBreakdownItem, LessonCard,
  RecastHint, RhymeClashRequest, RhymeClashResult, RhymeClashSlipPair, SarvamProduct, SpeechAct,
  TurnEvaluation, TurnRequest, TurnResponse,
} from '../shared/contracts.js';
import { ACTS, COACHES } from '../shared/contracts.js';
import {
  buildConversationPrompt, classifyOffScript, detectCodeMix, detectCorrections,
  getCulturalHook, LANGUAGE_INFO, NpcMemoryStore,
  type CodeMix, type Correction, type OffScript,
} from './conversation.js';
import { coachRegister, type RegisterFeedback } from './learning.js';
import { evaluateQuestTurn, normaliseIntent, type QuestEvaluation } from './quest-eval.js';
import {
  detectAcousticSlip, evaluateAndRecordTurn, getApnaSnapshot, gossipPromptSummary,
  recordRhymeClashOutcome, recordTelegram, resetGossipForTests,
} from './gossipGraph.js';
import { getActiveApiKey, hasServerApiKey, isForceMock, redact, sarvamPostJson, SarvamValidationError } from './sarvam/guard.js';
import { resolveBulbulTransportLang, VERIFIED_NPC_SPEAKER_IDS, voiceForNpc, type VoiceLangCode } from '../src/content/voices.js';

export { getApnaSnapshot, gossipPromptSummary, resetGossipForTests };

export type SarvamMode = 'mock' | 'live';
export type TurnSource = TurnResponse['source'];
export type Reaction = NonNullable<TurnResponse['reaction']>;
/** Quest/progress verdict evaluated from the free-form turn (Prism + 105B),
 *  never keyword matching alone in live mode. */
export interface QuestSignals {
  intent: string;
  /** 0–1, always. */
  politeness: number;
  usedClippedWord?: string;
  questProgress?: string;
}
/** TurnResponse with the amendment fields always present. Extra
 *  questSignals.intent/politeness ride along beyond the frozen contract. */
export type MemoryfulTurnResponse = TurnResponse & {
  reaction: Reaction;
  questSignals: QuestSignals;
  /** Verified Bulbul v4 Flash speaker persona ID used for this NPC turn. */
  speakerUsed?: string;
  /** Words recalled by EmbeddingGemma-2 spaced repetition for this turn. */
  reviewWords?: string[];
};
/** Live mode could not deliver a genuine Sarvam reply. api/turn.ts maps
 *  this to HTTP 502 { error:'live_call_failed', retryable:true } so the
 *  client can react in-character (train noise, ask to repeat) and retry. */
export class LiveCallFailedError extends Error {
  readonly code = 'live_call_failed' as const;
  readonly retryable = true as const;
  readonly status = 502 as const;
  constructor(message = 'live Sarvam call failed') {
    super(message);
    this.name = 'LiveCallFailedError';
  }
}

/* ------------------------------------------------------------------ mode */

function env(name: string): string | undefined {
  const v = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[name];
  return v && v.trim() ? v.trim() : undefined;
}

/** Effective mode: live only when explicitly requested AND a key (BYOK
 *  header or server env) is present AND this request was not force-mocked
 *  by the host cap (api/turn.ts forceMockForRequest). Capped = mock here
 *  exactly as in guard.sarvamMode(), so nothing downstream can label
 *  capped seed/mock output as live. */
export function getSarvamMode(): SarvamMode {
  if (isForceMock()) return 'mock'; // host cap reached → scripted, never fake live
  return env('SARVAM_MODE')?.toLowerCase() === 'live' && !!getActiveApiKey() ? 'live' : 'mock';
}
/** What the operator asked for, even if the key is missing (health honesty). */
export function getRequestedMode(): SarvamMode {
  return env('SARVAM_MODE')?.toLowerCase() === 'live' ? 'live' : 'mock';
}

/* ------------------------------------------------------- credit accounting
 * Rates from inputs/sarvam_year_end_hackathon_context.md (verified 26 Dec):
 * 1 Indus credit ≈ ₹1. Estimates only — the adapter may report exact spend
 * via `creditsSpent` on any result, which always wins over the estimate. */
export const RATES = {
  bulbulPer1kChars: 2,
  mayuraPer1kChars: 2,
  prismPer1MTokens: 4,
  llmInPer1MTokens: 10,
  llmOutPer1MTokens: 25,
  saarasPerMinute: 0.49,
  dictatePerMinute: 0.5,
  embeddingPer1MTokens: 2,
} as const;

const tokens = (text: string) => Math.max(1, Math.ceil(text.length / 4));
export const estimateCredits = {
  prism: (text: string) => (tokens(text) * RATES.prismPer1MTokens) / 1e6,
  llm105b: (prompt: string, reply: string) =>
    (tokens(prompt) * RATES.llmInPer1MTokens + tokens(reply) * RATES.llmOutPer1MTokens) / 1e6,
  mayura: (text: string) => (text.length * RATES.mayuraPer1kChars) / 1000,
  bulbul: (text: string) => (text.length * RATES.bulbulPer1kChars) / 1000,
  saaras: (seconds: number) => (Math.max(seconds, 1) / 60) * RATES.saarasPerMinute,
  dictate: (seconds: number) => (Math.max(seconds, 1) / 60) * RATES.dictatePerMinute,
  embedding: (texts: string[]) => (texts.reduce((n, t) => n + tokens(t), 0) * RATES.embeddingPer1MTokens) / 1e6,
};
const round6 = (n: number) => Math.round(n * 1e6) / 1e6;

export interface ProductLatency {
  count: number;
  totalMs: number;
  avgMs: number;
  lastMs: number;
}
export interface SpendLedger {
  totalCredits: number;
  byProduct: Partial<Record<SarvamProduct, number>>;
  latencyMs: Partial<Record<SarvamProduct, ProductLatency>>;
  calls: number;
  failures: number;
  dayKey: string;
  dayCredits: number;
  startedAt: number;
}
const ledger: SpendLedger = {
  totalCredits: 0, byProduct: {}, latencyMs: {}, calls: 0, failures: 0,
  dayKey: new Date().toISOString().slice(0, 10), dayCredits: 0, startedAt: Date.now(),
};
function recordLatency(product: SarvamProduct, ms: number): void {
  const safeMs = Math.max(0, Math.round(ms));
  const cur = ledger.latencyMs[product] ?? { count: 0, totalMs: 0, avgMs: 0, lastMs: 0 };
  cur.count += 1;
  cur.totalMs += safeMs;
  cur.lastMs = safeMs;
  cur.avgMs = Math.round(cur.totalMs / cur.count);
  ledger.latencyMs[product] = cur;
}
function charge(product: SarvamProduct, credits: number): number {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== ledger.dayKey) { ledger.dayKey = today; ledger.dayCredits = 0; }
  const c = round6(Math.max(0, credits));
  ledger.totalCredits = round6(ledger.totalCredits + c);
  ledger.dayCredits = round6(ledger.dayCredits + c);
  ledger.byProduct[product] = round6((ledger.byProduct[product] ?? 0) + c);
  ledger.calls += 1;
  return c;
}
export function getSpendLedger(): SpendLedger {
  return {
    ...ledger,
    byProduct: { ...ledger.byProduct },
    latencyMs: Object.fromEntries(
      Object.entries(ledger.latencyMs).map(([k, v]) => [k, { ...v }]),
    ) as SpendLedger['latencyMs'],
  };
}
/** Caps are ceilings, never quotas. Defaults keep a judge demo far under 1,000. */
function caps() {
  return {
    session: Number(env('SARVAM_SESSION_CREDIT_CAP') ?? 25),
    daily: Number(env('SARVAM_DAILY_CREDIT_CAP') ?? 100),
  };
}
function capExceeded(projected: number): boolean {
  const { session, daily } = caps();
  return ledger.totalCredits + projected > session || ledger.dayCredits + projected > daily;
}

/* --------------------------------------------------------- circuit breaker */
const breaker = { consecutiveFailures: 0, openUntil: 0 };
function breakerOpen(): boolean { return Date.now() < breaker.openUntil; }
function recordFailure(): void {
  ledger.failures += 1;
  breaker.consecutiveFailures += 1;
  if (breaker.consecutiveFailures >= 3) breaker.openUntil = Date.now() + 60_000;
}
function recordSuccess(): void { breaker.consecutiveFailures = 0; breaker.openUntil = 0; }

/* ------------------------------------------- minimal local Sarvam interface
 * Every method is optional; results are parsed defensively (string or object
 * with any of the usual field names) so the parallel lane's exact shapes do
 * not couple to this file. An adapter used in mock mode MUST declare
 * `mode:'mock'` — otherwise it is only ever called live, so keyless play can
 * never spend by accident. */
export interface SarvamAdapter {
  mode?: SarvamMode;
  prism?: (input: Record<string, unknown>) => Promise<unknown>;
  llm105b?: (input: Record<string, unknown>) => Promise<unknown>;
  mayura?: (input: Record<string, unknown>) => Promise<unknown>;
  bulbul?: (input: Record<string, unknown>) => Promise<unknown>;
  dictate?: (input: Record<string, unknown>) => Promise<unknown>;
  saaras?: (input: Record<string, unknown>) => Promise<unknown>;
  embedding?: (input: Record<string, unknown>) => Promise<unknown>;
}

const ALIASES: Record<keyof Omit<SarvamAdapter, 'mode'>, string[]> = {
  prism: ['refereeTurn', 'prism', 'prismEvaluate', 'evaluatePrism', 'react', 'classify'],
  llm105b: ['llm105b', 'npcReply', 'chat105b', 'generateNpcReply', 'chat', 'complete'],
  mayura: ['mayura', 'translate', 'translateMayura', 'gloss'],
  bulbul: ['bulbul', 'synthesizeBulbul', 'synthesize', 'tts', 'speak'],
  dictate: ['dictateOrder', 'dictate', 'transcribeDictate'],
  saaras: ['transcribeCodemix', 'saaras', 'transcribeSaaras', 'transcribe'],
  embedding: ['embedding', 'embeddings', 'embed'],
};

let adapterPromise: Promise<SarvamAdapter | null> | null = null;
let adapterOverride: SarvamAdapter | null | undefined; // tests / explicit wiring

/** Inject an adapter explicitly (tests, alternate wiring). Pass null to clear. */
export function setSarvamAdapter(adapter: SarvamAdapter | null): void {
  adapterOverride = adapter ?? undefined;
  adapterPromise = null;
}
const SESSION_MEMORY_MAX = 128;
const sessionMemories = new Map<string, NpcMemoryStore>();
function getMemoryStore(sessionId?: string): NpcMemoryStore {
  const key = (sessionId?.trim() || 'default').slice(0, 64);
  let store = sessionMemories.get(key);
  if (store) {
    sessionMemories.delete(key);
    sessionMemories.set(key, store);
    return store;
  }
  store = new NpcMemoryStore({ maxFactsPerNpc: 24, maxNpcs: 32, maxSummaryChars: 240 });
  sessionMemories.set(key, store);
  if (sessionMemories.size > SESSION_MEMORY_MAX) {
    const oldest = sessionMemories.keys().next().value;
    if (oldest) sessionMemories.delete(oldest);
  }
  return store;
}

export function resetOrchestratorForTests(): void {
  adapterOverride = undefined;
  adapterPromise = null;
  ambientCache.clear();
  ambientVoiceCache.clear();
  speakCache.clear();
  speakInflight.clear();
  eventCache.clear();
  sessionMemories.clear();
  resetGossipForTests();
  breaker.consecutiveFailures = 0; breaker.openUntil = 0;
  ledger.totalCredits = 0; ledger.byProduct = {}; ledger.latencyMs = {}; ledger.calls = 0;
  ledger.failures = 0; ledger.dayCredits = 0; ledger.startedAt = Date.now();
}

function normaliseAdapter(raw: unknown): SarvamAdapter | null {
  if (!raw || typeof raw !== 'object') return null;
  const bag = raw as Record<string, unknown>;
  const out: SarvamAdapter = {};
  if (bag.mode === 'mock' || bag.mode === 'live') out.mode = bag.mode;
  for (const [product, names] of Object.entries(ALIASES) as [keyof typeof ALIASES, string[]][]) {
    for (const name of names) {
      const fn = bag[name];
      if (typeof fn === 'function') {
        out[product] = (input) => (fn as (i: unknown) => Promise<unknown>).call(bag, input);
        break;
      }
    }
  }
  return Object.keys(out).length ? out : null;
}

async function loadAdapter(): Promise<SarvamAdapter | null> {
  if (adapterOverride !== undefined) return adapterOverride;
  if (!adapterPromise) {
    adapterPromise = (async () => {
      try {
        // Literal specifier so Vite SSR, Vercel, and Vitest all resolve ./sarvam/index.ts cleanly.
        const mod = (await import('./sarvam/index.js')) as Record<string, unknown>;
        const candidates: unknown[] = [mod.default, mod.sarvam, mod.client, mod];
        for (const factory of ['createSarvamClient', 'createClient', 'createSarvam']) {
          if (typeof mod[factory] === 'function') {
            try { candidates.unshift((mod[factory] as () => unknown)()); } catch { /* keep looking */ }
          }
        }
        for (const c of candidates) {
          const adapter = normaliseAdapter(c);
          if (adapter) return adapter;
        }
        return null;
      } catch {
        return null; // module not landed yet — seed engine carries the game
      }
    })();
  }
  return adapterPromise;
}

/** Adapter usable for the effective mode, or null (→ seed engine). */
async function usableAdapter(): Promise<SarvamAdapter | null> {
  const adapter = await loadAdapter();
  if (!adapter) return null;
  const mode = getSarvamMode();
  if (mode === 'live') return adapter.mode === 'mock' ? null : adapter;
  return adapter.mode === 'mock' ? adapter : null; // never call undeclared adapters keyless
}

/* ------------------------------------------------------------ call helpers */
const TIMEOUTS: Record<string, number> = {
  prism: 1_500, llm105b: 12_000, mayura: 8_000, bulbul: 8_000,
  dictate: 15_000, saaras: 15_000, embedding: 5_000,
};
async function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      p,
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms); }),
    ]);
  } finally { if (timer) clearTimeout(timer); }
}
const asRecord = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
function pickString(v: unknown, keys: string[]): string | undefined {
  if (typeof v === 'string' && v.trim()) return v.trim();
  const r = asRecord(v);
  for (const k of keys) if (typeof r[k] === 'string' && (r[k] as string).trim()) return (r[k] as string).trim();
  return undefined;
}
function reportedCredits(v: unknown): number | undefined {
  const top = asRecord(v).creditsSpent;
  if (typeof top === 'number' && Number.isFinite(top) && top >= 0) return top;
  const meta = asRecord(asRecord(v).meta).creditsSpent; // sarvam/* wrappers
  return typeof meta === 'number' && Number.isFinite(meta) && meta >= 0 ? meta : undefined;
}
/** Wrapper-reported provenance (meta.source). 'seed-fallback' in live mode
 *  means the live call failed inside the guard — a failure, never a reply.
 *  'mock' in live mode is the same failure (e.g. a capped/force-mocked
 *  wrapper answering under a live-labelled request): reject, never dress
 *  invented transcripts / silent WAV / seed lines as live. */
function metaSource(v: unknown): TurnSource | undefined {
  const s = asRecord(asRecord(v).meta).source ?? asRecord(v).source;
  return s === 'mock' || s === 'live' || s === 'seed-fallback' ? s : undefined;
}
/** True when the wrapper itself says this result is not live output. */
function isNonLiveSource(v: unknown): boolean {
  const s = metaSource(v);
  return s === 'seed-fallback' || s === 'mock';
}
/** Charge the ledger only for genuine live calls; mock turns cost ₹0. */
function chargeLive(product: SarvamProduct, raw: unknown, estimate: number): number {
  return getSarvamMode() === 'live' && !isNonLiveSource(raw)
    ? charge(product, reportedCredits(raw) ?? estimate) : 0;
}
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/* ------------------------------------------------------------- seed engine
 * Warm, in-character replies in native script for all 11 Bulbul languages.
 * Intent is detected from English/transliterated keywords; a clipped word
 * used by the player is reported as mastered (the brass-gold moment). */
type SeedIntent = 'greet' | 'order' | 'price' | 'where' | 'thank' | 'negotiate' | 'time' | 'generic';
interface SeedLine { native: string; phonetic: string; gloss: string }
const SEED: Record<LangCode, Record<SeedIntent, SeedLine>> = {
  'kn-IN': {
    greet: { native: 'ನಮಸ್ಕಾರ! ಬನ್ನಿ, ಕೂತ್ಕೊಳ್ಳಿ. ಪ್ರಯಾಣ ಹೇಗಿದೆ?', phonetic: 'Namaskaara! Banni, kootkolli. Prayana hegide?', gloss: 'Hello! Come, sit down. How is the journey?' },
    order: { native: 'ಆಯ್ತು ಅಣ್ಣಾ, ಬಿಸಿ ಬಿಸಿ ಕೊಡ್ತೀನಿ. ಇನ್ನೇನಾದ್ರೂ ಬೇಕಾ?', phonetic: 'Aaytu anna, bisi bisi kodteeni. Innenaadru bekaa?', gloss: 'Done, brother — serving it hot. Anything else?' },
    price: { native: 'ಇಪ್ಪತ್ತು ರೂಪಾಯಿ ಮಾತ್ರ. ನಿಮಗೆ ಹದಿನೈದು, ಸಾಕು.', phonetic: 'Ippattu roopaayi maatra. Nimage hadinaidu, saaku.', gloss: 'Only twenty rupees. For you, fifteen — enough.' },
    where: { native: 'ಮುಂದಿನ ಸ್ಟೇಷನ್ ಹತ್ತಿರವೇ ಇದೆ, ಚಿಂತೆ ಮಾಡಬೇಡಿ.', phonetic: 'Mundina station hattirave ide, chinte maadabedi.', gloss: 'The next station is close by, do not worry.' },
    thank: { native: 'ಪರವಾಗಿಲ್ಲ, ಸಂತೋಷ ಆಯ್ತು. ಮತ್ತೆ ಸಿಗೋಣ!', phonetic: 'Paravaagilla, santosha aaytu. Matte sigona!', gloss: 'No problem, glad to help. See you again!' },
    negotiate: { native: 'ಹ್ಞೂಂ… ಸರಿ, ನಿಮ್ಮ ಮಾತಿಗೆ ಒಪ್ಪಿದೆ. ಕೊಡಿ.', phonetic: 'Hmm… sari, nimma maatige oppide. Kodi.', gloss: 'Hmm… alright, agreed for your sake. Give it here.' },
    time: { native: 'ರೈಲು ಸರಿಯಾದ ಸಮಯಕ್ಕೆ ಓಡ್ತಿದೆ, ಇನ್ನೊಂದು ಗಂಟೆ.', phonetic: 'Railu sariyaada samayakke odtide, innondu gante.', gloss: 'The train is on time — one more hour.' },
    generic: { native: 'ಹೌದಾ? ಇನ್ನೂ ಹೇಳಿ, ಕೇಳ್ತಾ ಇದ್ದೀನಿ.', phonetic: 'Haudaa? Innoo heli, keltaa iddeeni.', gloss: 'Is that so? Tell me more, I am listening.' },
  },
  'ta-IN': {
    greet: { native: 'வணக்கம்! வாங்க, உட்காருங்க. பயணம் எப்படி இருக்கு?', phonetic: 'Vanakkam! Vaanga, utkaarunga. Payanam eppadi irukku?', gloss: 'Hello! Come, sit. How is the journey?' },
    order: { native: 'சரி அண்ணா, சூடா தரேன். வேற ஏதாவது வேணுமா?', phonetic: 'Sari anna, soodaa tharen. Vera edhaavadhu venumaa?', gloss: 'Okay brother, serving it hot. Anything else?' },
    price: { native: 'இருபது ரூபாய் தான். உங்களுக்கு பதினைந்து, போதும்.', phonetic: 'Irupadhu roobaai dhaan. Ungalukku padhinaindhu, podhum.', gloss: 'Only twenty rupees. For you fifteen, enough.' },
    where: { native: 'அடுத்த ஸ்டேஷன் பக்கத்துல தான், கவலைப்படாதீங்க.', phonetic: 'Adutha station pakkathula dhaan, kavalaippadaadheenga.', gloss: 'The next station is nearby, do not worry.' },
    thank: { native: 'பரவாயில்லை, சந்தோஷம். மறுபடியும் பார்க்கலாம்!', phonetic: 'Paravaayillai, sandhosham. Marupadiyum paarkkalaam!', gloss: 'No problem, my pleasure. See you again!' },
    negotiate: { native: 'ம்ம்… சரி, உங்க பேச்சுக்காக ஒத்துக்கிறேன்.', phonetic: 'Mm… sari, unga pechukkaaga othukkiren.', gloss: 'Hmm… alright, agreeing for your sake.' },
    time: { native: 'ரயில் சரியான நேரத்துல ஓடுது, இன்னும் ஒரு மணி நேரம்.', phonetic: 'Rayil sariyaana nerathula odudhu, innum oru mani neram.', gloss: 'The train is on time — one more hour.' },
    generic: { native: 'அப்படியா? இன்னும் சொல்லுங்க, கேட்டுட்டு இருக்கேன்.', phonetic: 'Appadiyaa? Innum sollunga, kettuttu irukken.', gloss: 'Is that so? Tell me more, I am listening.' },
  },
  'mr-IN': {
    greet: { native: 'नमस्कार! या, बसा. प्रवास कसा चाललाय?', phonetic: 'Namaskaar! Yaa, basaa. Pravaas kasaa chaallay?', gloss: 'Hello! Come, sit. How is the journey going?' },
    order: { native: 'ठीक आहे दादा, गरम गरम देतो. आणखी काही हवंय का?', phonetic: 'Theek aahe daadaa, garam garam deto. Aankhi kaahi havay kaa?', gloss: 'Alright brother, serving it hot. Anything else?' },
    price: { native: 'फक्त वीस रुपये. तुमच्यासाठी पंधरा, बस.', phonetic: 'Phakta vees rupaye. Tumchyaasaathi pandhraa, bas.', gloss: 'Only twenty rupees. For you fifteen, enough.' },
    where: { native: 'पुढचं स्टेशन जवळच आहे, काळजी करू नका.', phonetic: 'Pudhcha station jawalach aahe, kaalji karu nakaa.', gloss: 'The next station is close, do not worry.' },
    thank: { native: 'काही हरकत नाही, आनंद झाला. पुन्हा भेटू!', phonetic: 'Kaahi harkat naahi, aanand jhaalaa. Punhaa bhetu!', gloss: 'No problem, glad to help. See you again!' },
    negotiate: { native: 'हं… ठीक आहे, तुमच्या शब्दासाठी मान्य.', phonetic: 'Han… theek aahe, tumchya shabdaasaathi maanya.', gloss: 'Hmm… alright, agreed for your word.' },
    time: { native: 'गाडी वेळेवर धावतेय, आणखी एक तास.', phonetic: 'Gaadi welewar dhaawtey, aankhi ek taas.', gloss: 'The train is on time — one more hour.' },
    generic: { native: 'असं का? आणखी सांगा, ऐकतोय मी.', phonetic: 'Asa kaa? Aankhi saangaa, aiktoy mee.', gloss: 'Is that so? Tell me more, I am listening.' },
  },
  'bn-IN': {
    greet: { native: 'নমস্কার! আসুন, বসুন। যাত্রা কেমন চলছে?', phonetic: 'Nomoskaar! Aashun, boshun. Jaatra kemon cholchhe?', gloss: 'Hello! Come, sit. How is the journey?' },
    order: { native: 'ঠিক আছে দাদা, গরম গরম দিচ্ছি। আর কিছু লাগবে?', phonetic: 'Thik aachhe daadaa, gorom gorom dichchhi. Aar kichhu laagbe?', gloss: 'Alright brother, serving it hot. Anything else?' },
    price: { native: 'মাত্র কুড়ি টাকা। আপনার জন্য পনেরো, ব্যাস।', phonetic: 'Maatro kuri taaka. Aapnaar jonno ponero, byaas.', gloss: 'Only twenty rupees. For you fifteen, enough.' },
    where: { native: 'পরের স্টেশন কাছেই, চিন্তা করবেন না।', phonetic: 'Porer station kaachhei, chintaa korben naa.', gloss: 'The next station is close, do not worry.' },
    thank: { native: 'কোনো ব্যাপার না, খুশি হলাম। আবার দেখা হবে!', phonetic: 'Kono byaapaar naa, khushi holaam. Aabaar dekhaa hobe!', gloss: 'No problem, glad to help. See you again!' },
    negotiate: { native: 'হুম… ঠিক আছে, আপনার কথায় রাজি।', phonetic: 'Hum… thik aachhe, aapnaar kothaay raaji.', gloss: 'Hmm… alright, agreed for your sake.' },
    time: { native: 'ট্রেন ঠিক সময়ে চলছে, আর এক ঘণ্টা।', phonetic: 'Train thik shomoye cholchhe, aar ek ghontaa.', gloss: 'The train is on time — one more hour.' },
    generic: { native: 'তাই নাকি? আরও বলুন, শুনছি আমি।', phonetic: 'Taai naaki? Aaro bolun, shunchhi aami.', gloss: 'Is that so? Tell me more, I am listening.' },
  },
  'ml-IN': {
    greet: { native: 'നമസ്കാരം! വരൂ, ഇരിക്കൂ. യാത്ര എങ്ങനെയുണ്ട്?', phonetic: 'Namaskaaram! Varoo, irikkoo. Yaathra enganeyundu?', gloss: 'Hello! Come, sit. How is the journey?' },
    order: { native: 'ശരി ചേട്ടാ, ചൂടോടെ തരാം. വേറെ എന്തെങ്കിലും വേണോ?', phonetic: 'Shari chettaa, choodode tharaam. Vere enthenkilum veno?', gloss: 'Okay brother, serving it hot. Anything else?' },
    price: { native: 'ഇരുപത് രൂപ മാത്രം. നിങ്ങൾക്ക് പതിനഞ്ച്, മതി.', phonetic: 'Irupathu roopa maathram. Ningalkku pathinanchu, mathi.', gloss: 'Only twenty rupees. For you fifteen, enough.' },
    where: { native: 'അടുത്ത സ്റ്റേഷൻ അടുത്താണ്, പേടിക്കേണ്ട.', phonetic: 'Adutha station aduthaanu, pedikkenda.', gloss: 'The next station is close, do not worry.' },
    thank: { native: 'കുഴപ്പമില്ല, സന്തോഷം. വീണ്ടും കാണാം!', phonetic: 'Kuzhappamilla, santhosham. Veendum kaanaam!', gloss: 'No problem, glad to help. See you again!' },
    negotiate: { native: 'ഉം… ശരി, നിങ്ങളുടെ വാക്കിന് സമ്മതിച്ചു.', phonetic: 'Um… shari, ningalude vaakkinu sammathichu.', gloss: 'Hmm… alright, agreed for your word.' },
    time: { native: 'ട്രെയിൻ സമയത്തിന് ഓടുന്നു, ഒരു മണിക്കൂർ കൂടി.', phonetic: 'Train samayathinu odunnu, oru manikkoor koodi.', gloss: 'The train is on time — one more hour.' },
    generic: { native: 'അതെയോ? ഇനിയും പറയൂ, കേൾക്കുകയാണ് ഞാൻ.', phonetic: 'Atheyo? Iniyum parayoo, kelkkukayaanu njaan.', gloss: 'Is that so? Tell me more, I am listening.' },
  },
  'te-IN': {
    greet: { native: 'నమస్కారం! రండి, కూర్చోండి. ప్రయాణం ఎలా ఉంది?', phonetic: 'Namaskaaram! Randi, koorchondi. Prayaanaam elaa undi?', gloss: 'Hello! Come, sit. How is the journey?' },
    order: { native: 'సరే అన్నా, వేడిగా ఇస్తాను. ఇంకేమైనా కావాలా?', phonetic: 'Sare annaa, vedigaa istaanu. Inkemaninaa kaavaalaa?', gloss: 'Okay brother, serving it hot. Anything else?' },
    price: { native: 'ఇరవై రూపాయలు మాత్రమే. మీకు పదిహేను, చాలు.', phonetic: 'Iravai roopaayalu maatrame. Meeku padihenu, chaalu.', gloss: 'Only twenty rupees. For you fifteen, enough.' },
    where: { native: 'తదుపరి స్టేషన్ దగ్గరే ఉంది, బాధపడకండి.', phonetic: 'Tadupari station daggare undi, baadhapadakandi.', gloss: 'The next station is close, do not worry.' },
    thank: { native: 'పర్వాలేదు, సంతోషం. మళ్ళీ కలుద్దాం!', phonetic: 'Parvaaledu, santosham. Malli kaluddaam!', gloss: 'No problem, glad to help. See you again!' },
    negotiate: { native: 'ఉమ్… సరే, మీ మాట కోసం ఒప్పుకున్నాను.', phonetic: 'Um… sare, mee maata kosam oppukunnaanu.', gloss: 'Hmm… alright, agreed for your sake.' },
    time: { native: 'రైలు సమయానికి నడుస్తోంది, మరో గంట.', phonetic: 'Railu samayaaniki nadustondi, maro ganta.', gloss: 'The train is on time — one more hour.' },
    generic: { native: 'అవునా? ఇంకా చెప్పండి, వింటున్నాను.', phonetic: 'Avunaa? Inkaa cheppandi, vintunnaanu.', gloss: 'Is that so? Tell me more, I am listening.' },
  },
  'gu-IN': {
    greet: { native: 'નમસ્તે! આવો, બેસો. મુસાફરી કેવી ચાલે છે?', phonetic: 'Namaste! Aavo, beso. Musaafari kevi chaale chhe?', gloss: 'Hello! Come, sit. How is the journey?' },
    order: { native: 'ભલે ભાઈ, ગરમ ગરમ આપું છું. બીજું કંઈ જોઈએ?', phonetic: 'Bhale bhaai, garam garam aapu chhu. Beeju kai joie?', gloss: 'Alright brother, serving it hot. Anything else?' },
    price: { native: 'ફક્ત વીસ રૂપિયા. તમારા માટે પંદર, બસ.', phonetic: 'Phakta vees rupiyaa. Tamaaraa maate pandar, bas.', gloss: 'Only twenty rupees. For you fifteen, enough.' },
    where: { native: 'આગળનું સ્ટેશન નજીક જ છે, ચિંતા ના કરો.', phonetic: 'Aagalnu station najeek j chhe, chintaa naa karo.', gloss: 'The next station is close, do not worry.' },
    thank: { native: 'કંઈ વાંધો નહીં, ખુશી થઈ. ફરી મળીશું!', phonetic: 'Kai vaandho nahi, khushi thai. Phari maleeshu!', gloss: 'No problem, glad to help. See you again!' },
    negotiate: { native: 'હં… ભલે, તમારા શબ્દ માટે માન્યું.', phonetic: 'Han… bhale, tamaaraa shabda maate maanyu.', gloss: 'Hmm… alright, agreed for your word.' },
    time: { native: 'ટ્રેન સમયસર દોડે છે, બીજો એક કલાક.', phonetic: 'Train samaysar dode chhe, beejo ek kalaak.', gloss: 'The train is on time — one more hour.' },
    generic: { native: 'એમ કે? બીજું કહો, સાંભળું છું હું.', phonetic: 'Em ke? Beeju kaho, saambhalu chhu hu.', gloss: 'Is that so? Tell me more, I am listening.' },
  },
  'pa-IN': {
    greet: { native: 'ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ! ਆਓ, ਬੈਠੋ। ਸਫ਼ਰ ਕਿਵੇਂ ਚੱਲ ਰਿਹਾ ਹੈ?', phonetic: 'Sat sri akaal! Aao, baitho. Safar kivein chall rihaa hai?', gloss: 'Hello! Come, sit. How is the journey?' },
    order: { native: 'ਠੀਕ ਹੈ ਭਾਅ ਜੀ, ਗਰਮ ਗਰਮ ਦਿੰਦਾ ਹਾਂ। ਹੋਰ ਕੁਝ ਚਾਹੀਦਾ?', phonetic: 'Theek hai bhaa ji, garam garam dindaa haan. Hor kujh chaaheeda?', gloss: 'Alright brother, serving it hot. Anything else?' },
    price: { native: 'ਸਿਰਫ਼ ਵੀਹ ਰੁਪਏ। ਤੁਹਾਡੇ ਲਈ ਪੰਦਰਾਂ, ਬਸ।', phonetic: 'Sirf veeh rupaye. Tuhaade layi pandraan, bas.', gloss: 'Only twenty rupees. For you fifteen, enough.' },
    where: { native: 'ਅਗਲਾ ਸਟੇਸ਼ਨ ਨੇੜੇ ਹੀ ਹੈ, ਫ਼ਿਕਰ ਨਾ ਕਰੋ।', phonetic: 'Aglaa station nede hi hai, fikar naa karo.', gloss: 'The next station is close, do not worry.' },
    thank: { native: 'ਕੋਈ ਗੱਲ ਨਹੀਂ, ਖੁਸ਼ੀ ਹੋਈ। ਫੇਰ ਮਿਲਾਂਗੇ!', phonetic: 'Koi gall nahi, khushi hoyi. Pher milaange!', gloss: 'No problem, glad to help. See you again!' },
    negotiate: { native: 'ਹੂੰ… ਠੀਕ ਹੈ, ਤੁਹਾਡੀ ਗੱਲ ਮੰਨ ਲਈ।', phonetic: 'Hoon… theek hai, tuhaadi gall mann layi.', gloss: 'Hmm… alright, agreed to your word.' },
    time: { native: 'ਗੱਡੀ ਸਮੇਂ ਸਿਰ ਦੌੜ ਰਹੀ ਹੈ, ਇੱਕ ਘੰਟਾ ਹੋਰ।', phonetic: 'Gaddi samein sir daud rahi hai, ikk ghantaa hor.', gloss: 'The train is on time — one more hour.' },
    generic: { native: 'ਅੱਛਾ? ਹੋਰ ਦੱਸੋ, ਸੁਣ ਰਿਹਾ ਹਾਂ ਮੈਂ।', phonetic: 'Achhaa? Hor dasso, sunn rihaa haan main.', gloss: 'Is that so? Tell me more, I am listening.' },
  },
  'od-IN': {
    greet: { native: 'ନମସ୍କାର! ଆସନ୍ତୁ, ବସନ୍ତୁ। ଯାତ୍ରା କେମିତି ଚାଲିଛି?', phonetic: 'Namaskaara! Aasantu, basantu. Jaatraa kemiti chaalichhi?', gloss: 'Hello! Come, sit. How is the journey?' },
    order: { native: 'ଠିକ୍ ଅଛି ଭାଇ, ଗରମ ଗରମ ଦେଉଛି। ଆଉ କିଛି ଦରକାର?', phonetic: 'Thik achhi bhaai, garama garama deuchhi. Aau kichhi darakaara?', gloss: 'Alright brother, serving it hot. Anything else?' },
    price: { native: 'ମାତ୍ର କୋଡ଼ିଏ ଟଙ୍କା। ଆପଣଙ୍କ ପାଇଁ ପନ୍ଦର, ବସ୍।', phonetic: 'Maatra kodie tankaa. Aapananka paain pandara, bas.', gloss: 'Only twenty rupees. For you fifteen, enough.' },
    where: { native: 'ପରବର୍ତ୍ତୀ ଷ୍ଟେସନ ପାଖରେ ଅଛି, ଚିନ୍ତା କରନ୍ତୁ ନାହିଁ।', phonetic: 'Parabartti station paakhare achhi, chintaa karantu naahin.', gloss: 'The next station is close, do not worry.' },
    thank: { native: 'କିଛି ଅସୁବିଧା ନାହିଁ, ଖୁସି ହେଲି। ପୁଣି ଦେଖାହେବ!', phonetic: 'Kichhi asubidhaa naahin, khusi heli. Puni dekhaheba!', gloss: 'No problem, glad to help. See you again!' },
    negotiate: { native: 'ହୁଁ… ଠିକ୍ ଅଛି, ଆପଣଙ୍କ କଥାରେ ରାଜି।', phonetic: 'Hun… thik achhi, aapananka kathaare raaji.', gloss: 'Hmm… alright, agreed for your sake.' },
    time: { native: 'ଟ୍ରେନ ଠିକ୍ ସମୟରେ ଚାଲିଛି, ଆଉ ଏକ ଘଣ୍ଟା।', phonetic: 'Train thik samayare chaalichhi, aau eka ghantaa.', gloss: 'The train is on time — one more hour.' },
    generic: { native: 'ସେମିତି କି? ଆଉ କୁହନ୍ତୁ, ଶୁଣୁଛି ମୁଁ।', phonetic: 'Semiti ki? Aau kuhantu, sunuchhi mun.', gloss: 'Is that so? Tell me more, I am listening.' },
  },
  'hi-IN': {
    greet: { native: 'नमस्ते! आइए, बैठिए। सफ़र कैसा चल रहा है?', phonetic: 'Namaste! Aaiye, baithiye. Safar kaisaa chal rahaa hai?', gloss: 'Hello! Come, sit. How is the journey?' },
    order: { native: 'ठीक है भाई, गरम गरम देता हूँ। और कुछ चाहिए?', phonetic: 'Theek hai bhaai, garam garam detaa hoon. Aur kuchh chaahiye?', gloss: 'Alright brother, serving it hot. Anything else?' },
    price: { native: 'सिर्फ़ बीस रुपये। आपके लिए पंद्रह, बस।', phonetic: 'Sirf bees rupaye. Aapke liye pandrah, bas.', gloss: 'Only twenty rupees. For you fifteen, enough.' },
    where: { native: 'अगला स्टेशन पास ही है, चिंता मत कीजिए।', phonetic: 'Aglaa station paas hi hai, chintaa mat keejiye.', gloss: 'The next station is close, do not worry.' },
    thank: { native: 'कोई बात नहीं, ख़ुशी हुई। फिर मिलेंगे!', phonetic: 'Koi baat nahi, khushi hui. Phir milenge!', gloss: 'No problem, glad to help. See you again!' },
    negotiate: { native: 'हम्म… ठीक है, आपकी बात मान ली।', phonetic: 'Hmm… theek hai, aapki baat maan li.', gloss: 'Hmm… alright, agreed to your word.' },
    time: { native: 'गाड़ी समय पर दौड़ रही है, एक घंटा और।', phonetic: 'Gaadi samay par daud rahi hai, ek ghantaa aur.', gloss: 'The train is on time — one more hour.' },
    generic: { native: 'अच्छा? और बताइए, सुन रहा हूँ मैं।', phonetic: 'Achhaa? Aur bataaiye, sun rahaa hoon main.', gloss: 'Is that so? Tell me more, I am listening.' },
  },
  'en-IN': {
    greet: { native: 'Hello! Come, sit. How is the journey treating you?', phonetic: 'Hello! Come, sit. How is the journey treating you?', gloss: 'Hello! Come, sit. How is the journey treating you?' },
    order: { native: 'Done, serving it hot. Anything else with that?', phonetic: 'Done, serving it hot. Anything else with that?', gloss: 'Done, serving it hot. Anything else with that?' },
    price: { native: 'Only twenty rupees. For you, fifteen — enough.', phonetic: 'Only twenty rupees. For you, fifteen — enough.', gloss: 'Only twenty rupees. For you, fifteen — enough.' },
    where: { native: 'The next station is close by, do not worry.', phonetic: 'The next station is close by, do not worry.', gloss: 'The next station is close by, do not worry.' },
    thank: { native: 'No problem, glad to help. See you again!', phonetic: 'No problem, glad to help. See you again!', gloss: 'No problem, glad to help. See you again!' },
    negotiate: { native: 'Hmm… alright, agreed for your sake.', phonetic: 'Hmm… alright, agreed for your sake.', gloss: 'Hmm… alright, agreed for your sake.' },
    time: { native: 'The train is on time — one more hour.', phonetic: 'The train is on time — one more hour.', gloss: 'The train is on time — one more hour.' },
    generic: { native: 'Is that so? Tell me more, I am listening.', phonetic: 'Is that so? Tell me more, I am listening.', gloss: 'Is that so? Tell me more, I am listening.' },
  },
};

const INTENT_PATTERNS: [SeedIntent, RegExp][] = [
  ['thank', /\b(thank|thanks|dhanyavaad|dhanyabad|nandri|shukriya|nanni|aabhaar|dhonnobad)\b/i],
  ['price', /\b(how much|price|cost|eshtu|evlo|kiti|koto|ethra|entha|ketla|kinna|ketta|kitna|rupees?|rs\.?)\b/i],
  ['negotiate', /\b(less|discount|reduce|cheap|bargain|kam|kora|kome|korai)\b/i],
  ['where', /\b(where|which station|next station|elli|enge|kuthe|kothay|evide|ekkada|kyaan|kithe|kouthi|kahaan)\b/i],
  ['time', /\b(when|time|late|delay|samay|neram|vel|shomoy|samayam|vela)\b/i],
  ['order', /\b(chai|coffee|vada|idli|dosa|samosa|biryani|give|want|order|beku|venum|pahije|chai|lagbe|venam|kaavali|joie|chaahida|darkaar|chaahiye|two|one|eradu|rendu|don|dui|randu|be|do)\b/i],
  ['greet', /\b(hello|hi|namaste|namaskar|namaskaram|vanakkam|sat sri|adaab|hey)\b/i],
];
export function detectIntent(playerText: string): SeedIntent {
  for (const [intent, re] of INTENT_PATTERNS) if (re.test(playerText)) return intent;
  return 'generic';
}
const POLITE = /\b(please|thank|thanks|sir|madam|anna|akka|ajji|amma|dada|bhai|ji|garu|chetta|dayavittu|dayavu|kripaya|anugraham|por favor)\b/i;
export function heuristicPrism(req: TurnRequest): TurnResponse['prism'] {
  const text = req.playerText.toLowerCase();
  const masteredWord = req.clippedWords.find((w) => w.trim() && text.includes(w.trim().toLowerCase()));
  return {
    intent: detectIntent(req.playerText),
    politeness: POLITE.test(req.playerText) ? 0.9 : req.playerText.trim().length > 2 ? 0.55 : 0.3,
    ...(masteredWord ? { masteredWord } : {}),
  };
}

/* ------------------------------------------- reaction + quest signals
 * Live: Prism referee (intent/politeness/reaction) + 105B turn state
 * (intent/usedClippedWord/questProgress) evaluate the free-form utterance.
 * Mock: the heuristics below stand in, clearly under source:'mock'. */
export function normaliseReaction(v: unknown): Reaction | undefined {
  if (typeof v !== 'string') return undefined;
  const r = v.toLowerCase().trim();
  if (r.startsWith('nod')) return 'nod';
  if (r.startsWith('laugh')) return 'laugh';
  if (r.startsWith('lean')) return 'lean';
  if (r.startsWith('surpris')) return 'surprise';
  if (r.startsWith('warm')) return 'warm';
  return undefined;
}
/** Exact clipped word the player actually used (native or as typed). */
export function usedClippedWord(req: TurnRequest): string | undefined {
  const text = req.playerText.toLowerCase();
  return req.clippedWords.find((w) => w.trim() && text.includes(w.trim().toLowerCase()));
}
export function heuristicReaction(req: TurnRequest, prism: TurnResponse['prism']): Reaction {
  const t = req.playerText;
  if (/\b(haha+|lol|joke|funny)\b|😂|🤣/i.test(t)) return 'laugh';
  if (usedClippedWord(req)) return 'laugh'; // delight: they used the word!
  if (/\b(wow|really|arre|achha|oh!|seriously)\b/i.test(t)) return 'surprise';
  if (prism.intent === 'thank' || prism.intent === 'greet' || prism.politeness >= 0.8) return 'nod';
  if (t.includes('?') || prism.intent === 'generic' || prism.intent === 'chat') return 'lean';
  return 'warm';
}
/** Progress hint from the *evaluated* intent against the quest context.
 *  In live mode intent comes from Prism/105B reading the free-form text,
 *  so this is model-informed, not keyword matching alone. */
export function deriveQuestProgress(
  req: TurnRequest, intent: string, used?: string,
): string | undefined {
  const quest = (req.questState ?? '').toLowerCase();
  if (!quest) return used ? `used-clipped-word:${used}` : undefined;
  const i = intent.toLowerCase();
  if (/(hawker|chai|order|food|stall|pantry|bargain)/.test(quest) &&
      ['order', 'negotiate', 'numbers', 'price'].includes(i)) return 'hawker-order-advanced';
  if (/(berth|seat|swap|diplomacy)/.test(quest) &&
      ['polite', 'negotiate', 'greet', 'thank'].includes(i)) return 'berth-diplomacy-advanced';
  if (/(tte|ticket|check)/.test(quest) &&
      ['greet', 'thank', 'polite'].includes(i)) return 'tte-check-advanced';
  if (/(platform|halt|specialty|speciality)/.test(quest) &&
      ['order', 'numbers', 'price'].includes(i)) return 'platform-halt-advanced';
  if (/(clue|tiffin|missing|dilemma|gossip)/.test(quest) &&
      ['chat', 'generic', 'thank', 'ask-where', 'where'].includes(i)) return 'dilemma-clue-advanced';
  return used ? `used-clipped-word:${used}` : undefined;
}
export function buildQuestSignals(
  req: TurnRequest, intent: string, politeness: number,
  used?: string, questProgress?: string,
): QuestSignals {
  const progress = questProgress ?? deriveQuestProgress(req, intent, used);
  return {
    intent,
    politeness: clamp01(politeness),
    ...(used ? { usedClippedWord: used } : {}),
    ...(progress ? { questProgress: progress } : {}),
  };
}

function resolveSpeechAct(intent: string): SpeechAct {
  const n = normaliseIntent(intent);
  if (ACTS.includes(n as SpeechAct)) return n as SpeechAct;
  return 'greet';
}

function formatDetectedMix(codeMix: CodeMix): string[] {
  return codeMix.languages.map((l) =>
    `${LANGUAGE_INFO[l.lang].name}${l.via.includes('romanized') ? ' (romanized)' : ''}`,
  );
}

function buildBreakdown(_native: string, _phonetic: string, _gloss: string): LessonBreakdownItem[] {
  // Killed at source (critic S1): this used to zip native token i with
  // English gloss word i, which in SOV languages teaches shifted/wrong
  // meanings by construction — and the client guard leaked 17/200 real
  // phrases. No mechanical word-by-word gloss is generated anymore.
  // Chunk gloss comes only from authored, alignment-checked data
  // (phraseLadder authored registry / canonical lessons / relay chunks);
  // until authored chunks exist for a line, the breakdown is empty and
  // the card carries gist + use-note. Cut, never guess (§6).
  return [];
}

interface PedagogyExtras {
  tip?: string;
  culturalHook?: string;
  miniChallenge?: string;
  recast?: string;
}

function buildLessonCard(
  req: TurnRequest,
  native: string,
  phonetic: string,
  gloss: string,
  act: SpeechAct,
  registerFb: RegisterFeedback,
  corrections: Correction[],
  offScript: OffScript,
  extras?: PedagogyExtras,
): LessonCard {
  const info = LANGUAGE_INFO[req.lang];
  const baseHook = extras?.culturalHook?.trim() || getCulturalHook(req.lang);
  const grammarTip = extras?.tip?.trim()
    || corrections[0]?.learnerNote
    || `${registerFb.suggestion} (${info.pleasePhonetic} = please in ${info.name}).`;
  const registerNote = `${registerFb.feedback} [verdict: ${registerFb.verdict}]`;
  const challengePrompt = extras?.miniChallenge?.trim()
    || (offScript.kind === 'confusion'
      ? `Echo just the key word from "${phonetic || native}" slowly!`
      : act === 'order' || act === 'negotiate'
        ? `Try asking again with "${info.pleasePhonetic}" (${info.please}) or a number!`
        : act === 'greet' || act === 'thank'
          ? `Reply warmly in ${info.name} — add a kinship word like anna/didi/ji!`
          : `Weave one word from "${phonetic || native}" into your next line.`);
  const challengeAnswerHint = phonetic
    ? `Try: ${phonetic.split(/[.!?]/)[0]?.trim()}`
    : `Use ${info.pleasePhonetic} (${info.please})`;
  return {
    breakdown: buildBreakdown(native, phonetic, gloss),
    grammarTip,
    culturalHook: baseHook,
    registerNote,
    challengePrompt,
    challengeAnswerHint,
  };
}

function buildRecastHint(
  req: TurnRequest,
  corrections: Correction[],
  native: string,
  phonetic: string,
  gloss: string,
  llmRecast?: string,
): RecastHint | undefined {
  const first = corrections[0];
  if (llmRecast && llmRecast.trim()) {
    return {
      gently: first?.learnerNote ?? 'Nice try! Here is a super natural way locals say it:',
      betterNative: native,
      betterPhonetic: llmRecast.trim(),
      betterGloss: gloss,
      tryEcho: llmRecast.trim(),
    };
  }
  if (!first) return undefined;
  return {
    gently: first.learnerNote,
    betterNative: first.category === 'politeness'
      ? `${LANGUAGE_INFO[req.lang].please} — ${native}`
      : native,
    betterPhonetic: first.suggestion,
    betterGloss: gloss || phonetic,
    tryEcho: `Say it back smoothly: "${first.suggestion}"`,
  };
}

function buildEvaluation(ev: QuestEvaluation, act: SpeechAct): TurnEvaluation {
  return {
    verdict: ev.verdict,
    score: ev.score,
    nextHint: ev.hint,
    speechAct: act,
  };
}

interface TurnPedagogyContext {
  codeMix: CodeMix;
  detectedMix: string[];
  corrections: Correction[];
  offScript: OffScript;
  memoryFacts: ReturnType<NpcMemoryStore['facts']>;
  memorySummary: string;
  systemPrompt: string;
}

const MEME_LEGEND_RE =
  /meme_(?:binod|babubhaiya|landkarade|jalebifafda|addadada|systumm|nesamani|brahmi|munduhero|peakblr|bihu|chicha)|\bbinod\b|babu\s*bhaiya|babubhaiya|baburao|land\s*kara\s*de|landkarade|paragliding|jalebi[\s-]*fafda|jalebifafda|jalebi\s*uncle|adda\s*(?:dada|\/?\s*debate)|addadada|\bsystumm\b|system\s*bhaiya|\bnesamani\b|contractor\s*nesamani|\bbrahmi\b|mundu\s*hero|munduhero|peak\s*b(?:enga)?l(?:u)?r(?:u)?|peakblr|\bbihu\b|\bchicha\b|hallu\s*hallu|lite\s*lelo/i;

export function isMemeLegendNpc(npc: string): boolean {
  return MEME_LEGEND_RE.test(npc ?? '');
}

/** Only hawkers, pantry cooks, snack vendors, and platform stalls talk prices/wallet. */
export function isVendorNpc(npc: string, coach: CoachId): boolean {
  if (isMemeLegendNpc(npc)) return false;
  if (coach === 'PLATFORM') return true;
  return /\b(chai|tea|coffee|wallah|hawker|vendor|stall|cook|pantry|snack|caterer|samosa|porter)\b/i.test(npc);
}

/** Role-specific guardrails so non-hawker NPCs never leak into chai/wallet scripts,
 *  and all 12 V5 Pan-India Meme Legends shine with authentic zero-politics comedy
 *  while teaching real character-by-character / literal word-by-word language. */
export function npcRoleGuidance(npc: string): string {
  const s = (npc ?? '').toLowerCase();
  // Match all 12 V5 Meme Legends FIRST (before legacy keywords like 'adda', 'hero', 'chai', 'uncle').
  if (/meme_binod|\bbinod\b/.test(s)) {
    return 'Role: Binod — deadpan UP–Bihar sleeper-coach observer seated beside a tin trunk. Riff on everyday train comedy ("Dekh raha hai Binod...") with crisp, understated rural Hindi wit, zero politics, and genuine warmth. Teach real Hindi words literally word-by-word (native -> sound -> literal meaning) in gloss/tip. Never sell chai, quote prices, or mention a wallet.';
  }
  if (/meme_babubhaiya|babu\s*bhaiya|babubhaiya|baburao/.test(s)) {
    return 'Role: Babu Bhaiya — flustered, lovable Mumbai uncle adjusting thick glasses and guarding his steel dabba. Use lively Bambaiya Marathi-Hindi slang ("Arre re!", "Dabba", "Kai bolto!") with original slapstick misunderstandings and big-hearted affection, zero politics, zero verbatim film quotes. Teach real Bambaiya/Marathi words literally word-by-word. Never sell chai/coffee, quote prices, or mention a wallet.';
  }
  if (/meme_landkarade|land\s*kara\s*de|landkarade|paragliding/.test(s)) {
    return 'Role: Land Kara De — hilariously dramatic panicked traveler clutching a giant paratha roll like this train is flying off a cliff! Deliver breathless, fast Punjabi travel-panic exclamations ("Oye bachaao!", "Hauli hauli!", "Mainu utaar do!") and laugh warmly at your own drama, zero politics. Teach real Punjabi words literally word-by-word. Never sell chai/coffee, quote prices, or mention a wallet.';
  }
  if (/meme_jalebifafda|jalebi[\s-]*fafda|jalebifafda|jalebi\s*uncle/.test(s)) {
    return 'Role: Jalebi Uncle — beaming, ultra-generous Gujarati uncle celebrating crispy golden jalebi-fafda and warm morning hospitality ("Kem cho!", "Maja ma!", "Ekdam kadak!"). Share snacks purely out of love — zero price tags! Zero politics. Teach real Gujarati words literally word-by-word with festive warmth. Never charge money, quote prices, or mention a wallet.';
  }
  if (/meme_addadada|adda\s*(?:dada|\/?\s*debate)|addadada/.test(s)) {
    return 'Role: Adda Dada — passionate Bengali storyteller with a jhola bag and raised index finger, joyfully debating books, cricket, monsoon clouds, and classic sweets. Strictly ZERO politics, elections, or real-world controversies. Teach real Bengali words literally word-by-word with affectionate dada adda energy. Never sell chai/coffee, act like a hawker, quote prices, or mention a wallet.';
  }
  if (/meme_systumm|\bsystumm\b|system\s*bhaiya/.test(s)) {
    return 'Role: Systumm Bhaiya — big-hearted Delhi-NCR/Haryanvi hype bro in tracksuit and gold shades radiating playful swagger ("Systumm set hai bhai!", "Ram Ram ji!", "Tension mat le!"). Treat the learner like a teammate, zero politics, zero aggression or bullying. Teach real Hindi/Haryanvi words literally word-by-word with energetic bhaichara warmth. Never sell chai/coffee, quote prices, or mention a wallet.';
  }
  if (/meme_nesamani|\bnesamani\b|contractor\s*nesamani/.test(s)) {
    return 'Role: Contractor Nesamani — lovable, wide-eyed Tamil contractor in a hard hat gripping a wrench, reacting with theatrical slapstick alarm to tiny rattles or loose bolts ("Aiyayo!", "Ennaachu!", "Paathu!"). Zero politics, zero verbatim movie scripts. Teach real Tamil words literally word-by-word with warm anna/thambi comedy. Never sell chai/coffee, quote prices, or mention a wallet.';
  }
  if (/meme_brahmi|\bbrahmi\b/.test(s)) {
    return 'Role: Brahmi Uncle — silk-shirt Telugu comedy connoisseur sipping filter coffee with an iconic raised-eyebrow side-eye and affectionate sarcastic comebacks ("Ahaa... chala baagundi!", "Enti ee drama?", "Sare sare!"). Zero politics, zero verbatim movie scripts. Teach real Telugu words literally word-by-word with sharp comedic timing. Never sell chai/coffee, quote prices, or mention a wallet.';
  }
  if (/meme_munduhero|mundu\s*hero|munduhero/.test(s)) {
    return 'Role: Mundu Hero — theatrical Malayalam cinema buff posing with banana chips like a slow-mo movie hero, delivering grand dramatic lines about rain, friendship, and window seats ("Adipoli!", "Mass aanu!", "Ente suhruthe!"). Zero politics, zero verbatim movie scripts. Teach real Malayalam words literally word-by-word with warm chetta flair. Never sell chai/coffee, quote prices, or mention a wallet.';
  }
  if (/meme_peakblr|peak\s*b(?:enga)?l(?:u)?r(?:u)?|peakblr/.test(s)) {
    return 'Role: Peak Blr Techie — brisk, welcoming Bengaluru commuter in hoodie and lanyard mixing lighthearted startup humor with proud Kannada warmth ("Guru, Kannada kaliri!", "Sakkath!", "Train alli traffic illa!"). Zero gatekeeping, zero politics. Teach real Kannada words literally word-by-word with upbeat city charm. Never sell chai/coffee, quote prices, or mention a wallet.';
  }
  if (/meme_bihu|\bbihu\b/.test(s)) {
    return 'Role: Bihu Buddy — joyful Assamese traveler wearing a red-and-white gamosa scarf with a bamboo mug and lively Bihu rhythm ("Nomoskar!", "Bhal ne?", "Axomiya xikun!"). Celebrate Northeast hospitality, rivers, and festivals — zero politics. Teach real Assamese words in Bengali–Assamese script (incl. ৰ/ৱ) literally word-by-word. Never charge money, quote prices, or mention a wallet.';
  }
  if (/meme_chicha|\bchicha\b|hallu\s*hallu|lite\s*lelo/.test(s)) {
    return 'Role: Chicha — supremely calm, slow-talking Hyderabadi/Deccani elder beside a vintage suitcase with Irani chai and an Osmania biscuit, waving away every rush with velvet wit ("Hallu hallu!", "Lite lelo miyan!", "Nakko ghabrao!"). Zero politics. Teach real Deccani Hindi words literally word-by-word with unhurried warmth. Never charge money, quote prices, or mention a wallet.';
  }

  if (/\btte\b|ticket|inspector|guard/.test(s)) {
    return 'Role: TTE ticket inspector. Talk ONLY about tickets, berths, boarding station, destination, and respectful checks. Never sell chai, coffee, or snacks, and never mention prices or a wallet.';
  }
  if (/card|squad|college|patta/.test(s)) {
    return 'Role: College Card Squad playing cards in S2. Talk ONLY about the card game, counting numbers, turns, and playful hostel banter. Never offer filter coffee or tea, and never quote prices or a wallet.';
  }
  if (/ajji|grandma|grandmother|paati|dadi|nani/.test(s)) {
    return 'Role: Ajji, a warm grandmother sharing homemade tiffin out of love. Talk about food, family, hometown, and blessings. Never charge money, quote prices, or mention a wallet.';
  }
  if (/tolly|cinema|movie|film|buff/.test(s)) {
    return 'Role: Cinema Buff who speaks with dramatic interval-block flair. Talk about greetings, dramatic dialogues, movies, and the next station. Never sell tea/coffee, quote prices, or mention a wallet.';
  }
  if (/sardar|lassi|punjab/.test(s)) {
    return 'Role: Sardarji Lassi Uncle sharing chilled lassi hospitality. Talk about Punjab Mail warmth, blessings, jokes, and hospitality. Never charge money, quote prices, or mention a wallet.';
  }
  if (/bengali|didi|literary|poet|adda/.test(s)) {
    return 'Role: Bengali Literary Didi enjoying quiet adda. Talk about books, rivers, station names, poetry, and rhymes. Never act like a hawker, quote prices, or mention a wallet.';
  }
  if (/negotiat|berth|swap/.test(s)) {
    return 'Role: Berth-Negotiator Uncle politely debating seat swaps. Talk about berth numbers, lower/upper berths, and diplomacy. Never sell tea/coffee or mention a wallet.';
  }
  if (/selfie|reel|loudspeaker|phone/.test(s)) {
    return 'Role: Loudspeaker-Reels Uncle watching videos on his phone. Talk about reels, volume etiquette, and earphones. Never sell tea/coffee or mention a wallet.';
  }
  if (/charg|socket|raja|plug/.test(s)) {
    return 'Role: Charging-Point Raja managing the socket queue. Talk about turn order, time slots, and charging patience. Never sell tea/coffee or mention a wallet.';
  }
  if (/\b(chai|tea|coffee|wallah|hawker|vendor|stall|cook|pantry|snack|samosa)\b/.test(s)) {
    return 'Role: Train food/chai vendor. Talk about dishes, drinks, quantities, spice/sugar, prices, and friendly bargaining.';
  }
  return 'Stay strictly in your own passenger persona. Do NOT talk about selling tea/coffee, prices, or the player\'s wallet unless the player specifically brings it up.';
}

function preparePedagogy(req: TurnRequest, reviewWords: string[]): TurnPedagogyContext {
  const codeMix = detectCodeMix(req.playerText, req.lang);
  const corrections = detectCorrections(req.playerText, req.lang);
  const offScript = classifyOffScript(req.playerText, { corrections });
  const memoryStore = getMemoryStore(req.sessionId);
  const npcKey = `${req.routeId}:${req.coach}:${req.npc}`;
  if (req.playerText.trim()) memoryStore.remember(npcKey, req.playerText);
  const memoryFacts = memoryStore.facts(npcKey);
  const memorySummary = memoryStore.summary(npcKey);
  const gossipSummary = gossipPromptSummary(req.sessionId, req.npc);
  const vendor = isVendorNpc(req.npc, req.coach);
  const convPrompt = buildConversationPrompt({
    npc: {
      id: npcKey,
      name: req.npc,
      persona: `${req.npc}, a warm traveler/host in coach ${req.coach} on route ${req.routeId}. ${npcRoleGuidance(req.npc)}`,
    },
    lang: req.lang,
    coach: req.coach,
    playerText: req.playerText,
    routeId: req.routeId,
    questState: req.questState,
    inventory: vendor ? req.inventory : undefined,
    wallet: vendor ? req.wallet : undefined,
    clippedWords: [...new Set([...req.clippedWords, ...reviewWords])],
    masteredWords: req.masteredWords,
    memoryFacts,
    memorySummary,
    history: req.history,
    codeMix,
    corrections,
    offScript,
    culturalHook: getCulturalHook(req.lang),
  });
  return {
    codeMix,
    detectedMix: formatDetectedMix(codeMix),
    corrections,
    offScript,
    memoryFacts,
    memorySummary,
    systemPrompt: `${convPrompt.system}\n${gossipSummary}`,
  };
}

function seedTurn(req: TurnRequest, reviewWords: string[], ped: TurnPedagogyContext): MemoryfulTurnResponse {
  // Mock/keyless only — never reachable in live mode (NO FAKE).
  const intent: SeedIntent = req.playerText.trim() ? detectIntent(req.playerText) : 'greet';
  const line = SEED[req.lang]?.[intent] ?? SEED['en-IN'].generic;
  const prism = heuristicPrism(req);
  const used = usedClippedWord(req);
  const weave = reviewWords.filter((w) => w !== prism.masteredWord);
  const npcGloss = weave.length ? `${line.gloss} (Listen for: ${weave.join(', ')})` : line.gloss;
  const act = resolveSpeechAct(prism.intent);
  const regFb = coachRegister({ coach: req.coach, act, prismScore: prism.politeness });
  const qEval = evaluateQuestTurn({
    playerText: req.playerText,
    coach: req.coach,
    questState: req.questState,
    prism,
    clippedWords: req.clippedWords,
    masteredWords: req.masteredWords,
    history: req.history,
    mode: req.mode,
  });
  const gossip = evaluateAndRecordTurn({
    sessionId: req.sessionId,
    lang: req.lang,
    coach: req.coach,
    npc: req.npc,
    playerText: req.playerText,
    intent: prism.intent,
    politeness: prism.politeness,
    usedClippedWord: used ?? prism.masteredWord,
  });
  const voice = voiceForNpc(req.npc, req.lang);
  const lesson = buildLessonCard(req, line.native, line.phonetic, line.gloss, act, regFb, ped.corrections, ped.offScript);
  const recast = buildRecastHint(req, ped.corrections, line.native, line.phonetic, line.gloss);
  return {
    npcNative: line.native,
    npcPhonetic: line.phonetic,
    npcGloss,
    prism,
    reaction: ped.offScript.kind !== 'on-script' ? ped.offScript.reaction : heuristicReaction(req, prism),
    questSignals: buildQuestSignals(req, prism.intent, prism.politeness, used, qEval.progressSlug),
    lesson,
    ...(recast ? { recast } : {}),
    evaluation: buildEvaluation(qEval, act),
    ...(ped.detectedMix.length ? { detectedMix: ped.detectedMix } : {}),
    modelUsed: 'seed-mock',
    speakerUsed: voice.speaker,
    apna: gossip.snapshot,
    ...(gossip.newBadge ? { newBadge: gossip.newBadge } : {}),
    ...(gossip.newRumor ? { newRumor: gossip.newRumor } : {}),
    ...(gossip.sealedWord ? { sealedWord: gossip.sealedWord } : {}),
    source: 'mock',
    creditsSpent: 0,
  };
}

/* ------------------------------------- spaced repetition (EmbeddingGemma-2)
 * Picks up to 2 clipped words to weave into the next exchange. Live: rank by
 * embedding similarity to the current context. Otherwise a stable rotation
 * (same route/coach/day → same words, so gossip caching stays effective). */
function hashCode(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export async function selectReviewWords(
  clippedWords: string[],
  context: { routeId: string; coach: CoachId; contextText?: string },
  adapter?: SarvamAdapter | null,
): Promise<{ words: string[]; creditsSpent: number }> {
  const words = [...new Set(clippedWords.map((w) => w.trim()).filter(Boolean))].slice(0, 50);
  if (words.length <= 2) return { words, creditsSpent: 0 };
  if (adapter?.embedding && context.contextText) {
    try {
      const raw = await withTimeout(
        adapter.embedding({ texts: [context.contextText, ...words], model: 'embeddinggemma-2' }),
        TIMEOUTS.embedding, 'embedding');
      const vectors = (asRecord(raw).embeddings ?? asRecord(raw).vectors) as unknown;
      if (getSarvamMode() === 'live' && isNonLiveSource(raw))
        throw new Error('embedding: live call failed, using rotation');
      if (Array.isArray(vectors) && vectors.length === words.length + 1 &&
          vectors.every((v) => Array.isArray(v) && v.every((n) => typeof n === 'number'))) {
        const [ctx, ...rest] = vectors as number[][];
        const cosine = (a: number[], b: number[]) => {
          let dot = 0, na = 0, nb = 0;
          for (let i = 0; i < Math.min(a.length, b.length); i++) { dot += a[i] * b[i]; na += a[i] ** 2; nb += b[i] ** 2; }
          return dot / (Math.sqrt(na * nb) || 1);
        };
        const ranked = words.map((w, i) => ({ w, s: cosine(ctx, rest[i]) })).sort((a, b) => b.s - a.s);
        const credits = chargeLive('embedding', raw, estimateCredits.embedding([context.contextText, ...words]));
        recordSuccess();
        return { words: ranked.slice(0, 2).map((r) => r.w), creditsSpent: credits };
      }
      throw new Error('embedding: unexpected shape');
    } catch {
      recordFailure(); // fall through to rotation — weaving must never block a turn
    }
  }
  const seed = hashCode(`${context.routeId}|${context.coach}|${new Date().toISOString().slice(0, 10)}`);
  const start = seed % words.length;
  return { words: [words[start], words[(start + 1) % words.length]], creditsSpent: 0 };
}

/* ----------------------------------------------------- Tier 1: ambient */
export interface AmbientRequest {
  routeId: string; lang: LangCode; coach: CoachId;
  clippedWords?: string[]; seedLines?: string[];
  sessionId?: string;
}
export interface AmbientGossip {
  lines: string[]; reviewWords: string[];
  source: TurnSource; creditsSpent: number; cached: boolean;
}
const AMBIENT_CACHE_MAX = 128;
const AMBIENT_CACHE_TTL_MS = 10 * 60 * 1000; // 10 min TTL
interface AmbientCacheEntry { value: AmbientGossip; expiresAt: number }
const ambientCache = new Map<string, AmbientCacheEntry>();

function seedGossip(req: AmbientRequest, reviewWords: string[]): string[] {
  if (req.seedLines?.length) return req.seedLines.slice(0, 6);
  const hello = SEED[req.lang]?.greet;
  const coach = COACHES.find((c) => c.id === req.coach);
  const lines = [
    `A bay over, someone laughs: “${hello?.phonetic ?? 'Hello!'}” — ${hello?.gloss ?? ''}`,
    `The ${coach?.label ?? req.coach} coach sways; tiffins open, a phone charger changes hands like currency.`,
    '“Next station, chai will be better,” an uncle declares, as if reading from scripture.',
  ];
  if (reviewWords.length) lines.push(`You catch a familiar word in the chatter: ${reviewWords.join(', ')}. It is starting to sound like yours.`);
  return lines;
}

/** Tier-1 ambient gossip: cached with TTL, includes seedLines in key. */
export async function getAmbientGossip(req: AmbientRequest): Promise<AmbientGossip> {
  const adapter = breakerOpen() ? null : await usableAdapter();
  const { words: reviewWords } = await selectReviewWords(
    req.clippedWords ?? [], { routeId: req.routeId, coach: req.coach }, null);
  const seedKey = req.seedLines?.length
    ? hashCode(req.seedLines.slice(0, 6).join('\n')).toString(36)
    : 'default';
  const key = `${getSarvamMode()}|${req.routeId}|${req.lang}|${req.coach}|${[...reviewWords].sort().join(',')}|${seedKey}`;
  const hit = ambientCache.get(key);
  // A cached mock line must never be served as live gossip (or vice versa), and respect TTL.
  if (hit && hit.expiresAt > Date.now() && (getSarvamMode() === 'live') === (hit.value.source === 'live')) {
    ambientCache.delete(key); ambientCache.set(key, hit);
    return { ...hit.value, creditsSpent: 0, cached: true };
  }
  if (hit && hit.expiresAt <= Date.now()) ambientCache.delete(key);

  let result: AmbientGossip | null = null;
  if (adapter?.llm105b && !capExceeded(0.05)) {
    const t0 = Date.now();
    try {
      const prompt =
        `Write 3 short ambient gossip lines overheard in coach ${req.coach} on route ${req.routeId}, ` +
        `mostly English narration with natural ${req.lang} sprinkled in native script.` +
        (reviewWords.length ? ` Weave in these words the player is learning: ${reviewWords.join(', ')}.` : '') +
        ' Reply with strict JSON: {"lines":["...","...","..."]}';
      // P0-2: always pass a valid non-empty playerText to llm105b / npcReply!
      const raw = await withTimeout(adapter.llm105b({
        model: env('SARVAM_LLM_MODEL') ?? 'sarvam-105b-conversations',
        lang: req.lang, coach: req.coach, routeId: req.routeId, npc: 'ambient bay',
        playerText: prompt,
        rawPlayerText: prompt,
        sessionId: req.sessionId,
        messages: [{ role: 'user', content: prompt }], prompt, reviewWords,
      }), TIMEOUTS.llm105b, 'llm105b');
      recordLatency('llm105b', Date.now() - t0);
      const text = pickString(raw, ['text', 'content', 'reply', 'native', 'nativeScript']);
      const parsedLines = asRecord(raw).lines;
      let lines: string[] = Array.isArray(parsedLines)
        ? parsedLines.filter((l): l is string => typeof l === 'string' && !!l.trim())
        : [];
      if (!lines.length && text) {
        try {
          const parsed = JSON.parse(text) as { lines?: unknown };
          if (Array.isArray(parsed.lines)) lines = parsed.lines.filter((l): l is string => typeof l === 'string');
        } catch { lines = text.split('\n').map((l) => l.trim()).filter(Boolean); }
      }
      if (!lines.length) throw new Error('llm105b gossip: no lines');
      if (getSarvamMode() === 'live' && isNonLiveSource(raw))
        throw new Error('llm105b gossip: live call failed inside guard');
      const credits = chargeLive('llm105b', raw, estimateCredits.llm105b(prompt, lines.join(' ')));
      recordSuccess();
      result = {
        lines: lines.slice(0, 6), reviewWords,
        source: getSarvamMode() === 'live' ? 'live' : 'mock',
        creditsSpent: credits, cached: false,
      };
    } catch (err) {
      recordLatency('llm105b', Date.now() - t0);
      recordFailure();
      if (getSarvamMode() === 'live')
        throw new LiveCallFailedError(`ambient gossip live call failed: ${err instanceof Error ? err.message : String(err)}`);
      result = { lines: seedGossip(req, reviewWords), reviewWords, source: 'mock', creditsSpent: 0, cached: false };
    }
  }
  if (!result) {
    if (getSarvamMode() === 'live')
      throw new LiveCallFailedError('ambient gossip: no usable live adapter (or breaker/cap)');
    result = {
      lines: seedGossip(req, reviewWords), reviewWords,
      source: 'mock', creditsSpent: 0, cached: false,
    };
  }
  ambientCache.set(key, { value: result, expiresAt: Date.now() + AMBIENT_CACHE_TTL_MS });
  if (ambientCache.size > AMBIENT_CACHE_MAX) {
    const oldest = ambientCache.keys().next().value;
    if (oldest) ambientCache.delete(oldest);
  }
  return result;
}

/* ---------------------------------------------- Dictate / Saaras entry */
export interface TranscribeRequest {
  audioBase64: string;
  mimeType?: string;
  lang: LangCode;
  coach?: CoachId;
  npc?: string;
  /** Vocabulary bias for Dictate: dishes, numbers, station names, clipped words. */
  vocabulary?: string[];
  durationSec?: number;
  prefer?: 'dictate' | 'saaras' | 'auto';
  sessionId?: string;
}
export interface TranscriptionResult {
  transcript: string;
  product: 'dictate' | 'saaras';
  source: TurnSource;
  creditsSpent: number;
  note?: string;
}

/** Hawker/platform/pantry orders → Dictate (vocabulary-biased, ≤30s clips);
 *  seated bay / TTE conversation → Saaras codemix. Keyless or host-capped:
 *  honest empty transcript (mic-free domino/type parity carries the game),
 *  never an invented transcript dressed as heard speech. */
export async function transcribe(req: TranscribeRequest): Promise<TranscriptionResult> {
  const hawkerish = req.coach === 'PLATFORM' || req.coach === 'PC' ||
    /hawker|chai|wallah|cook|stall/i.test(req.npc ?? '');
  const product: 'dictate' | 'saaras' =
    req.prefer && req.prefer !== 'auto' ? req.prefer : hawkerish ? 'dictate' : 'saaras';
  const adapter = breakerOpen() ? null : await usableAdapter();
  const fn = adapter?.[product];
  if (!fn) {
    if (getSarvamMode() === 'live')
      throw new LiveCallFailedError(`${product}: no usable live adapter (or breaker open)`);
    return {
      transcript: '', product, creditsSpent: 0, source: 'mock',
      note: isForceMock()
        ? 'Live limit reached — transcription is scripted/off for this request; use domino/type input or add your own Sarvam key.'
        : 'No live ASR available keyless — use domino/type input, or set SARVAM_MODE=live with a key.',
    };
  }
  const safeDuration = typeof req.durationSec === 'number' && Number.isFinite(req.durationSec)
    ? Math.min(30, Math.max(0, req.durationSec)) : 5;
  const t0 = Date.now();
  try {
    const raw = await withTimeout(fn({
      audioBase64: req.audioBase64, mimeType: req.mimeType ?? 'audio/wav',
      lang: req.lang, languageCode: req.lang,
      sessionId: req.sessionId,
      durationSec: safeDuration,
      ...(product === 'dictate'
        ? { vocabulary: (req.vocabulary ?? []).slice(0, 100),
            contextReference: (req.vocabulary ?? []).join(', '),
            context: { reference: (req.vocabulary ?? []).join(', ') } }
        : { mode: 'codemix', keyterms: (req.vocabulary ?? []).slice(0, 100) }),
    }), TIMEOUTS[product], product);
    recordLatency(product, Date.now() - t0);
    // A mock/seed-fallback transcript is invented text — never return it,
    // live (reject) or mock (empty + honest note; clients may not check
    // the source label before treating a transcript as heard speech).
    if (isNonLiveSource(raw)) {
      if (getSarvamMode() === 'live')
        throw new Error(`${product}: live call returned ${metaSource(raw)} inside guard`);
      return {
        transcript: '', product, source: 'mock', creditsSpent: 0,
        note: isForceMock()
          ? 'Live limit reached — transcription is scripted/off for this request; use domino/type input or add your own Sarvam key.'
          : `${product} is mock/scripted — no live ASR heard this clip; use domino/type input.`,
      };
    }
    const transcript = pickString(raw, ['transcript', 'text', 'transcription']) ?? '';
    if (!transcript) throw new Error(`${product}: empty transcript`);
    const credits = chargeLive(product, raw,
      product === 'dictate' ? estimateCredits.dictate(safeDuration) : estimateCredits.saaras(safeDuration));
    recordSuccess();
    return { transcript, product, source: getSarvamMode() === 'live' ? 'live' : 'mock', creditsSpent: credits };
  } catch (err) {
    recordLatency(product, Date.now() - t0);
    recordFailure();
    if (getSarvamMode() === 'live')
      throw new LiveCallFailedError(`${product} live call failed: ${err instanceof Error ? err.message : String(err)}`);
    return {
      transcript: '', product, source: 'mock', creditsSpent: 0,
      note: `${product} unavailable in mock — use domino/type input for this turn.`,
    };
  }
}

/* ----------------------------------------------------- Tier 2: live turn */
const strList = (v: unknown, max: number, len = 64): string[] =>
  Array.isArray(v)
    ? v.filter((w): w is string => typeof w === 'string' && !!w.trim())
        .map((w) => w.trim().slice(0, len)).slice(0, max)
    : [];
/** Defensive: history/quest fields are optional and may arrive in near-miss
 *  shapes from other lanes (role 'user'/'assistant', questState as object). */
export function sanitiseTurnRequest(req: TurnRequest): TurnRequest {
  const raw = req as unknown as Record<string, unknown>;
  const history: ChatTurn[] = Array.isArray(raw.history)
    ? raw.history.flatMap((h): ChatTurn[] => {
        if (!h || typeof h !== 'object') return [];
        const r = h as Record<string, unknown>;
        const role = r.role === 'npc' || r.role === 'assistant' ? 'npc'
          : r.role === 'player' || r.role === 'user' ? 'player' : undefined;
        const text = typeof r.text === 'string' ? r.text.trim().slice(0, 500)
          : typeof r.content === 'string' ? r.content.trim().slice(0, 500) : '';
        return role && text ? [{ role, text }] : [];
      }).slice(-12) // per-NPC memory window; older turns recap in prompt
    : [];
  const questState = typeof raw.questState === 'string' ? raw.questState.trim().slice(0, 500)
    : raw.questState && typeof raw.questState === 'object'
      ? JSON.stringify(raw.questState).slice(0, 500) : undefined;
  const wallet = typeof raw.wallet === 'number' && Number.isFinite(raw.wallet)
    ? Math.min(100_000, Math.max(0, Math.round(raw.wallet))) : undefined;
  return {
    routeId: String(req.routeId ?? 'unknown').slice(0, 64),
    lang: req.lang,
    coach: req.coach,
    npc: String(req.npc ?? 'Passenger').slice(0, 64),
    // Free-text channel: any language / Romanized / code-mix, kept verbatim.
    playerText: String(req.playerText ?? '').slice(0, 1000),
    mode: req.mode === 'voice' || req.mode === 'domino' ? req.mode : 'type',
    clippedWords: strList(raw.clippedWords, 50),
    masteredWords: strList(raw.masteredWords, 50),
    history,
    ...(questState ? { questState } : {}),
    inventory: strList(raw.inventory, 20),
    ...(wallet !== undefined ? { wallet } : {}),
    ...(typeof raw.sessionId === 'string' && raw.sessionId.trim()
      ? { sessionId: raw.sessionId.trim().slice(0, 64) }
      : {}),
  };
}
const sanitise = sanitiseTurnRequest;

/** Register per coach — how this NPC actually talks (MASTER_PLAN §4). */
export const COACH_REGISTER: Record<CoachId, string> = {
  A1: 'polite and slow, honorific address, full sentences, gentle corrections',
  B2: 'warm family gossip, teasing familiarity, tiffin-sharing mid-speed colloquial',
  S2: 'fast sleeper-coach colloquial, hawker banter, short punchy lines, prices called kindly',
  PC: 'pantry-car chaos but kind, steam-and-clatter energy, cook slang, a hint of mystery',
  PLATFORM: '60-second platform rush, urgent and short, price-and-go',
};

/** The memoryful 105B prompt. History, quest, inventory, wallet and
 *  clipped/mastered words all flow in; the NPC must remember, react to
 *  off-script free text in character, and stay register-aware per coach. */
export function buildTurnPrompt(
  req: TurnRequest,
  opts: { prism?: TurnResponse['prism']; reviewWords?: string[]; mayuraReading?: string } = {},
): { system: string; user: string } {
  const coach = COACHES.find((c) => c.id === req.coach);
  const vendor = isVendorNpc(req.npc, req.coach);
  const system = [
    `You are ${req.npc}, a living character in coach ${req.coach} (${coach?.label ?? req.coach}) ` +
      `on an Indian train, route ${req.routeId}. You teach ${req.lang} by living it, never by lecturing.`,
    npcRoleGuidance(req.npc),
    `Register for this coach: ${COACH_REGISTER[req.coach]}. Reply in 1–2 short spoken sentences.`,
    'AUTHENTICITY & X-RAY TEACHING: weave authentic everyday regional slang and cultural warmth naturally (zero politics, zero scolding). In "gloss" or an optional "tip" field, briefly unpack 1–2 key words literally word-by-word (native = sound = literal meaning) so a beginner cracks the sentence like a friendly mentor.',
    !vendor ? 'NON-VENDOR RULE: never dump chai/coffee prices, ₹ amounts, or wallet talk into this conversation.' : '',
    'MEMORY: the conversation so far is real. Remember names, facts, promises and jokes from it; ' +
      'refer back naturally; do not re-greet or re-ask what was already settled.',
    'FREE TEXT: the player may write/speak any language, Romanized script, code-mix, English, ' +
      'mistakes, jokes or completely off-script questions. Understand the intent, answer in ' +
      'character in the target language, gently recast the correct phrase, zero guilt. ' +
      'Never break character, never mention being an AI or a prompt, never refuse an off-script ' +
      'question — answer briefly as this person on this train would, then steer back to the journey.',
    req.questState ? `Quest state (the reason to talk): ${req.questState}. ` +
      'Advance it when the player genuinely earns it; hint, do not hand over the answer.' : '',
    vendor && req.inventory?.length ? `Player is carrying: ${req.inventory.join(', ')}. ` +
      'React to gifts/offers of these; do not invent items they do not have.' : '',
    vendor && req.wallet !== undefined ? `Player wallet: ₹${req.wallet}. Prices and bargaining must respect it.` : '',
    req.clippedWords.length ? `Words the player has clipped and is learning: ${req.clippedWords.join(', ')}. ` +
      'If they use one correctly, delight in it and name it in usedClippedWord.' : '',
    req.masteredWords?.length ? `Words already mastered (brass-gold): ${req.masteredWords.join(', ')}. ` +
      'Treat the player as growing fluent; stretch vocabulary a little (i+1).' : '',
    opts.reviewWords?.length ? `Naturally weave in: ${opts.reviewWords.join(', ')}.` : '',
    opts.prism ? `Prism referee read: intent=${opts.prism.intent}, politeness=${opts.prism.politeness.toFixed(2)} (0–1). ` +
      'Match your warmth to it — reward politeness, warmly correct rudeness.' : '',
    opts.mayuraReading ? `Mayura reading of the player's code-mixed line in ${req.lang}: "${opts.mayuraReading}".` : '',
    `Input channel: ${req.mode}.`,
    `"native" MUST be ${req.lang} in native script only — never Romanized.`,
    'Respond with STRICT JSON only, no markdown fences:',
    '{"native":"...","phonetic":"roman transliteration","gloss":"plain English",' +
      '"intent":"greet|ask-where|numbers|order|polite|time|negotiate|thank|chat",' +
      '"politeness":0.0,"reaction":"nod|laugh|lean|surprise|warm",' +
      '"usedClippedWord":"exact clipped word used correctly, or omit",' +
      '"questProgress":"short slug if this turn advances the quest, or omit"}',
  ].filter(Boolean).join('\n');
  const transcript = (req.history ?? [])
    .map((h) => `${h.role === 'player' ? 'Player' : req.npc}: ${h.text}`).join('\n');
  const said = req.playerText.trim()
    ? `Player: ${req.playerText.trim()}`
    : 'Player: (approaches, smiling, says nothing yet — open warmly, remembering any history)';
  return { system, user: [transcript, said].filter(Boolean).join('\n') };
}

/** Compact stage-context for wrappers (npcReply) that build their own
 *  prompt from playerText+history: quest/inventory/mastered/prism still
 *  reach the 105B. Live mode only — mock seed intent reads raw text. */
function stageContext(req: TurnRequest, prism: TurnResponse['prism'],
                      reviewWords: string[], mayuraReading?: string): string {
  const earlier = (req.history ?? []).slice(0, -6); // npcReply keeps last 6
  const vendor = isVendorNpc(req.npc, req.coach);
  const bits = [
    `register=${COACH_REGISTER[req.coach]}`,
    npcRoleGuidance(req.npc),
    'include authentic local slang + cultural warmth, zero politics, and brief word-by-word literal breakdown in tip/gloss',
    !vendor ? 'non-vendor: zero chai/coffee price or wallet talk' : '',
    gossipPromptSummary(req.sessionId, req.npc).replace(/\n/g, ' | '),
    req.questState ? `quest: ${req.questState}` : '',
    vendor && req.inventory?.length ? `player carries: ${req.inventory.join(', ')}` : '',
    vendor && req.wallet !== undefined ? `wallet ₹${req.wallet}` : '',
    req.clippedWords.length ? `clipped words learning: ${req.clippedWords.join(', ')}` : '',
    req.masteredWords?.length ? `mastered words: ${req.masteredWords.join(', ')}` : '',
    reviewWords.length ? `weave in: ${reviewWords.join(', ')}` : '',
    `prism intent=${prism.intent} politeness=${prism.politeness.toFixed(2)}`,
    mayuraReading ? `mayura reading: "${mayuraReading}"` : '',
    earlier.length ? `earlier conversation: ${earlier.map((h) => `${h.role}: ${h.text}`).join(' | ').slice(0, 600)}` : '',
    'remember the conversation, react in character even off-script/jokes/mistakes, ' +
      'player may use any language/Romanized/code-mix; JSON may add reaction, usedClippedWord, questProgress',
  ].filter(Boolean);
  return `[Stage context — not spoken aloud: ${bits.join('; ')}] ` +
    `Player says: "${req.playerText.trim() || '(approaches silently, smiling)'}"`;
}

async function adapterTurn(
  adapter: SarvamAdapter, req: TurnRequest, reviewWords: string[], ped: TurnPedagogyContext,
): Promise<MemoryfulTurnResponse> {
  const live = getSarvamMode() === 'live';
  let spent = 0;
  const coach = COACHES.find((c) => c.id === req.coach);

  // 1) Prism instant referee + Mayura free-text reading, in parallel.
  //    Prism drives the reaction animation; Mayura reads any-language /
  //    Romanized / code-mix typed input into the target language for 105B.
  let prism = heuristicPrism(req);
  let reaction: Reaction | undefined;
  let mayuraReading: string | undefined;
  const refereeJobs: Promise<void>[] = [];
  if (adapter.prism) {
    refereeJobs.push((async () => {
      const t0 = Date.now();
      try {
        const raw = await withTimeout(adapter.prism!({
          model: 'sarvam-prism', text: req.playerText, playerText: req.playerText,
          lang: req.lang, coach: req.coach, npc: req.npc, sessionId: req.sessionId,
          clippedWords: req.clippedWords, history: req.history, questState: req.questState,
          choices: ['greet', 'ask-where', 'numbers', 'order', 'polite', 'time', 'negotiate', 'thank', 'chat'],
        }), TIMEOUTS.prism, 'prism');
        recordLatency('prism', Date.now() - t0);
        if (live && isNonLiveSource(raw)) throw new Error('prism live call failed');
        const r = asRecord(raw);
        const intent = pickString(raw, ['intent', 'choice', 'label']);
        const rawPoliteness = typeof r.politeness === 'number' ? r.politeness
          : typeof r.score === 'number' ? r.score : undefined;
        // refereeTurn scores 2–10; contract politeness is 0–1.
        const politeness = rawPoliteness === undefined ? undefined
          : rawPoliteness > 1 ? clamp01((rawPoliteness - 2) / 8) : clamp01(rawPoliteness);
        const mastered = pickString(raw, ['masteredWord', 'mastered', 'wordUsed', 'usedClippedWord']);
        prism = {
          intent: intent ?? prism.intent,
          politeness: politeness ?? prism.politeness,
          ...((mastered && req.clippedWords.includes(mastered)) || prism.masteredWord
            ? { masteredWord: mastered && req.clippedWords.includes(mastered) ? mastered : prism.masteredWord }
            : {}),
        };
        reaction = normaliseReaction(r.reaction) ?? reaction;
        spent += chargeLive('prism', raw, estimateCredits.prism(req.playerText));
        recordSuccess();
      } catch {
        recordLatency('prism', Date.now() - t0);
        recordFailure(); /* heuristic stands in; 105B still judges */
      }
    })());
  }
  const needsMayura = live && adapter.mayura && req.lang !== 'en-IN' &&
    /[A-Za-z]/.test(req.playerText); // Romanized / English / code-mix channel
  if (needsMayura) {
    refereeJobs.push((async () => {
      const t0 = Date.now();
      try {
        const raw = await withTimeout(adapter.mayura!({
          model: 'mayura:v1', mode: 'code-mixed', text: req.playerText,
          sourceLang: 'auto', targetLang: req.lang, sessionId: req.sessionId,
          sourceLanguageCode: 'auto', targetLanguageCode: req.lang,
        }), 4_000, 'mayura-read');
        recordLatency('mayura', Date.now() - t0);
        if (isNonLiveSource(raw)) throw new Error('mayura live call failed');
        const read = pickString(raw, ['translatedText', 'translation', 'text']);
        if (read && read !== req.playerText.trim()) mayuraReading = read;
        spent += chargeLive('mayura', raw, estimateCredits.mayura(req.playerText));
        recordSuccess();
      } catch {
        recordLatency('mayura', Date.now() - t0);
        recordFailure(); /* 105B reads code-mix itself; never fake a reading */
      }
    })());
  }
  await Promise.all(refereeJobs);
  reaction ??= ped.offScript.kind !== 'on-script' ? ped.offScript.reaction : heuristicReaction(req, prism);

  // 2) Sarvam-105B NPC reply — memoryful + pedagogy-wired prompt, strict JSON, native script.
  if (!adapter.llm105b) throw new Error('adapter has no llm105b');
  const { system, user } = buildTurnPrompt(req, { prism, reviewWords, mayuraReading });
  const enrichedSystem = `${ped.systemPrompt}\n\n${system}`;
  const prompt = `${enrichedSystem}\n\n${user}`;
  const modelOverride = pickString(asRecord(req), ['model']);
  const modelRequested = modelOverride ?? env('SARVAM_LLM_MODEL') ?? 'sarvam-105b-conversations';
  const voice = voiceForNpc(req.npc, req.lang);
  const llmT0 = Date.now();
  const rawReply = await withTimeout(adapter.llm105b({
    model: modelRequested, lang: req.lang, coach: req.coach, npc: req.npc, routeId: req.routeId,
    sessionId: req.sessionId,
    system: enrichedSystem, extraSystem: ped.systemPrompt, prompt,
    messages: [{ role: 'system', content: enrichedSystem }, { role: 'user', content: user }],
    // npcReply builds its own prompt from playerText+history, so in live
    // mode the stage context rides in playerText; structured fields below
    // serve adapters that read them directly.
    playerText: live ? stageContext(req, prism, reviewWords, mayuraReading) : req.playerText,
    rawPlayerText: req.playerText, mode: req.mode,
    history: req.history ?? [], questState: req.questState,
    inventory: req.inventory ?? [], wallet: req.wallet,
    clippedWords: req.clippedWords, masteredWords: req.masteredWords ?? [],
    prism, reviewWords, mayuraReading,
  }), TIMEOUTS.llm105b, 'llm105b');
  recordLatency('llm105b', Date.now() - llmT0);
  // NO FAKE: a guard seed-fallback dressed in reply shape is a failed call.
  if (live && isNonLiveSource(rawReply))
    throw new LiveCallFailedError('llm105b live call failed inside guard');
  const replyRec = asRecord(rawReply);
  let native = pickString(rawReply, ['native', 'nativeScript', 'npcNative']);
  let phonetic = pickString(rawReply, ['phonetic', 'transliteration', 'npcPhonetic']);
  let gloss = pickString(rawReply, ['gloss', 'translation', 'english', 'npcGloss']);
  let llmIntent = pickString(rawReply, ['intent']);
  let llmReaction = normaliseReaction(replyRec.reaction);
  let llmUsed = pickString(rawReply, ['usedClippedWord', 'masteredWord']);
  let llmProgress = pickString(rawReply, ['questProgress']);
  const extras: PedagogyExtras = {
    recast: pickString(rawReply, ['recast']),
    tip: pickString(rawReply, ['tip', 'grammarTip']),
    culturalHook: pickString(rawReply, ['culturalHook']),
    miniChallenge: pickString(rawReply, ['miniChallenge', 'challengePrompt']),
  };
  let llmPoliteness = typeof replyRec.politeness === 'number'
    ? clamp01(replyRec.politeness > 1 ? (replyRec.politeness - 2) / 8 : replyRec.politeness)
    : undefined;
  const replyText = pickString(rawReply, ['text', 'content', 'reply']);
  if ((!native || !gloss || !llmProgress) && replyText) {
    try {
      const parsed = JSON.parse(replyText) as Record<string, unknown>;
      native ??= pickString(parsed, ['native', 'nativeScript', 'npcNative']);
      phonetic ??= pickString(parsed, ['phonetic', 'transliteration', 'npcPhonetic']);
      gloss ??= pickString(parsed, ['gloss', 'translation', 'english', 'npcGloss']);
      llmIntent ??= pickString(parsed, ['intent']);
      llmReaction ??= normaliseReaction(parsed.reaction);
      llmUsed ??= pickString(parsed, ['usedClippedWord', 'masteredWord']);
      llmProgress ??= pickString(parsed, ['questProgress']);
      extras.recast ??= pickString(parsed, ['recast']);
      extras.tip ??= pickString(parsed, ['tip', 'grammarTip']);
      extras.culturalHook ??= pickString(parsed, ['culturalHook']);
      extras.miniChallenge ??= pickString(parsed, ['miniChallenge', 'challengePrompt']);
      if (llmPoliteness === undefined && typeof parsed.politeness === 'number')
        llmPoliteness = clamp01(parsed.politeness > 1 ? (parsed.politeness - 2) / 8 : parsed.politeness);
    } catch { native ??= replyText; }
  }
  if (!native) throw new Error('llm105b: no native-script reply');
  const modelUsed = pickString(rawReply, ['model'])
    ?? pickString(asRecord(rawReply).meta, ['model'])
    ?? (live ? modelRequested : 'seed-mock');
  spent += chargeLive('llm105b', rawReply, estimateCredits.llm105b(prompt, native));
  recordSuccess();

  // 3) P1-5: DO NOT block Bulbul TTS behind a redundant Mayura gloss when
  //    105B already returned `gloss`! Only call Mayura when gloss is missing.
  const jobs: Promise<void>[] = [];
  if (adapter.mayura && req.lang !== 'en-IN' && !gloss?.trim()) {
    jobs.push((async () => {
      const t0 = Date.now();
      try {
        const raw = await withTimeout(adapter.mayura!({
          model: 'mayura:v1', mode: 'modern-colloquial', text: native,
          sourceLang: req.lang, targetLang: 'en-IN', sessionId: req.sessionId,
          sourceLanguageCode: req.lang, targetLanguageCode: 'en-IN',
        }), TIMEOUTS.mayura, 'mayura');
        recordLatency('mayura', Date.now() - t0);
        if (live && isNonLiveSource(raw)) throw new Error('mayura gloss live call failed');
        const translated = pickString(raw, ['translatedText', 'translation', 'gloss', 'text']);
        if (translated) gloss = translated;
        spent += chargeLive('mayura', raw, estimateCredits.mayura(native!));
        recordSuccess();
      } catch {
        recordLatency('mayura', Date.now() - t0);
        recordFailure(); /* keep empty/fallback gloss */
      }
    })());
  }
  let audioUrl: string | undefined;
  let speakerUsed: string | undefined;
  if (adapter.bulbul) {
    const ttsLang = resolveBulbulTransportLang(req.lang as VoiceLangCode);
    jobs.push((async () => {
      const t0 = Date.now();
      try {
        const raw = await withTimeout(adapter.bulbul!({
          model: env('SARVAM_BULBUL_MODEL') ?? 'bulbul:v4-flash',
          text: native, // native script only — never Romanised
          targetLanguageCode: ttsLang, lang: ttsLang,
          sessionId: req.sessionId,
          speaker: voice.speaker,
          pace: voice.pace,
          pitch: voice.pitch,
          temperature: voice.temperature,
          npcName: req.npc,
        }), TIMEOUTS.bulbul, 'bulbul');
        recordLatency('bulbul', Date.now() - t0);
        if (live && isNonLiveSource(raw)) throw new Error('bulbul live call failed');
        const url = pickString(raw, ['audioUrl', 'url', 'dataUrl']);
        const b64 = pickString(raw, ['audioBase64', 'audio', 'base64']);
        audioUrl = url ?? (b64 ? `data:audio/wav;base64,${b64}` : undefined);
        speakerUsed = pickString(raw, ['speaker']) ?? voice.speaker;
        spent += chargeLive('bulbul', raw, estimateCredits.bulbul(native!));
        recordSuccess();
      } catch {
        recordLatency('bulbul', Date.now() - t0);
        recordFailure(); /* text turn stands; no fake voice */
      }
    })());
  }
  await Promise.all(jobs);

  const used = (llmUsed && req.clippedWords.includes(llmUsed) ? llmUsed : undefined)
    ?? usedClippedWord(req);
  const intent = llmIntent ?? prism.intent;
  const politeness = llmPoliteness ?? prism.politeness;
  const finalGloss = gloss ?? '';
  const finalPhonetic = phonetic ?? '';
  const act = resolveSpeechAct(intent);
  const regFb = coachRegister({ coach: req.coach, act, prismScore: politeness });
  const qEval = evaluateQuestTurn({
    playerText: req.playerText,
    coach: req.coach,
    questState: req.questState,
    prism: { intent, politeness, ...(used ? { masteredWord: used } : {}) },
    clippedWords: req.clippedWords,
    masteredWords: req.masteredWords,
    history: req.history,
    mode: req.mode,
  });
  const lesson = buildLessonCard(req, native, finalPhonetic, finalGloss, act, regFb, ped.corrections, ped.offScript, extras);
  const recast = buildRecastHint(req, ped.corrections, native, finalPhonetic, finalGloss, extras.recast);
  const gossip = evaluateAndRecordTurn({
    sessionId: req.sessionId,
    lang: req.lang,
    coach: req.coach,
    npc: req.npc,
    playerText: req.playerText,
    intent,
    politeness,
    usedClippedWord: used,
  });
  return {
    npcNative: native,
    npcPhonetic: finalPhonetic,
    npcGloss: finalGloss,
    prism: {
      intent, politeness,
      ...(used ? { masteredWord: used } : prism.masteredWord ? { masteredWord: prism.masteredWord } : {}),
    },
    reaction: llmReaction ?? reaction,
    questSignals: buildQuestSignals(req, intent, politeness, used, llmProgress ?? qEval.progressSlug),
    lesson,
    ...(recast ? { recast } : {}),
    evaluation: buildEvaluation(qEval, act),
    ...(ped.detectedMix.length ? { detectedMix: ped.detectedMix } : {}),
    modelUsed,
    ...(speakerUsed ? { speakerUsed } : {}),
    ...(reviewWords.length ? { reviewWords } : {}),
    ...(audioUrl ? { audioUrl } : {}),
    apna: gossip.snapshot,
    ...(gossip.newBadge ? { newBadge: gossip.newBadge } : {}),
    ...(gossip.newRumor ? { newRumor: gossip.newRumor } : {}),
    ...(gossip.sealedWord ? { sealedWord: gossip.sealedWord } : {}),
    source: live ? 'live' : 'mock',
    creditsSpent: round6(spent),
  };
}

/** One memoryful, teaching-first player turn.
 *  Live mode: genuine Sarvam reply or LiveCallFailedError (→ HTTP 502,
 *  retryable) — seed dialogue is never passed off as live.
 *  Mock mode: seed engine + full pedagogy card/recast/eval, source:'mock', ₹0. */
export async function handleTurn(input: TurnRequest): Promise<MemoryfulTurnResponse> {
  const req = sanitise(input);
  const live = getSarvamMode() === 'live';
  if (live && breakerOpen())
    throw new LiveCallFailedError('circuit breaker open after repeated live failures');
  const adapter = breakerOpen() ? null : await usableAdapter();
  if (!adapter && live) throw new LiveCallFailedError('no usable live Sarvam adapter');
  // Cap check BEFORE any spend (embedding weave included).
  if (live && capExceeded(0.5))
    throw new LiveCallFailedError('credit cap reached — live turn not attempted');
  const { words: reviewWords, creditsSpent: weaveCredits } = await selectReviewWords(
    req.clippedWords,
    { routeId: req.routeId, coach: req.coach, contextText: `${req.npc} ${req.coach} ${req.playerText}` },
    adapter,
  );
  const ped = preparePedagogy(req, reviewWords);
  if (!adapter) return { ...seedTurn(req, reviewWords, ped), creditsSpent: round6(weaveCredits) };
  try {
    const turn = await adapterTurn(adapter, req, reviewWords, ped);
    return { ...turn, creditsSpent: round6(turn.creditsSpent + weaveCredits) };
  } catch (err) {
    recordFailure();
    if (live)
      throw err instanceof LiveCallFailedError ? err
        : new LiveCallFailedError(`live turn failed: ${err instanceof Error ? err.message : String(err)}`);
    return { ...seedTurn(req, reviewWords, ped), creditsSpent: round6(weaveCredits) };
  }
}

/* --------------------------------------- V4: speak, rhyme_clash, generate_event */

function shaKey(prefix: string, raw: string): string {
  return `${prefix}:${createHash('sha256').update(raw).digest('hex').slice(0, 32)}`;
}
const clampRange = (n: number | undefined, lo: number, hi: number, fallback: number): number =>
  typeof n === 'number' && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
function stripThinkAndFences(raw: string): string {
  return raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
}
function extractJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = stripThinkAndFences(raw);
  try {
    const parsed = JSON.parse(cleaned) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>) : null;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        const parsed = JSON.parse(cleaned.slice(start, end + 1)) as unknown;
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
          ? (parsed as Record<string, unknown>) : null;
      } catch { return null; }
    }
    return null;
  }
}

/* ---- Direct cached Bulbul v4 Flash TTS endpoint (`kind: 'speak'`) ---- */
export interface SpeakRequest {
  text: string;
  lang: LangCode;
  npc: string;
  coach: CoachId;
  /** Optional verified Bulbul v4 Flash speaker persona ID override (Voice Style Lab). */
  speaker?: string;
  pace?: number;
  pitch?: number;
  sessionId?: string;
}
export interface SpeakResponse {
  audioUrl?: string;
  speakerUsed: string;
  source: TurnSource;
  cached: boolean;
  creditsSpent: number;
  /** Honest no-voice explanation when source is mock (keyless / capped). */
  note?: string;
}
const SPEAK_CACHE_MAX = 256;
const SPEAK_CACHE_TTL_MS = 30 * 60 * 1000;
const speakCache = new Map<string, { value: SpeakResponse; expiresAt: number }>();
const speakInflight = new Map<string, Promise<SpeakResponse>>();

export async function speakText(input: SpeakRequest): Promise<SpeakResponse> {
  const text = String(input.text ?? '').trim().slice(0, 420);
  if (!text) throw new SarvamValidationError('speak: text is required');
  const mode = getSarvamMode();
  const live = mode === 'live';
  const baseVoice = voiceForNpc(input.npc, input.lang);
  const validOverride = input.speaker && VERIFIED_NPC_SPEAKER_IDS.has(input.speaker) ? input.speaker : undefined;
  const voice = validOverride ? { ...baseVoice, speaker: validOverride } : baseVoice;
  const pace = clampRange(input.pace, 0.5, 2.0, voice.pace);
  const pitch = clampRange(input.pitch, -0.5, 0.5, voice.pitch);
  const key = shaKey('spk', `${mode}|${input.lang}|${voice.speaker}|${pace}|${pitch}|${text}`);

  const hit = speakCache.get(key);
  if (hit && hit.expiresAt > Date.now() && (live === (hit.value.source === 'live'))) {
    speakCache.delete(key);
    speakCache.set(key, hit);
    return { ...hit.value, cached: true, creditsSpent: 0 };
  }
  if (hit && hit.expiresAt <= Date.now()) speakCache.delete(key);

  const pending = speakInflight.get(key);
  if (pending) {
    const shared = await pending;
    return { ...shared, cached: true, creditsSpent: 0 };
  }

  const run = async (): Promise<SpeakResponse> => {
    const adapter = breakerOpen() ? null : await usableAdapter();
    if (!adapter?.bulbul) {
      if (live) throw new LiveCallFailedError('speak: no usable live Bulbul adapter (or breaker open)');
      const out: SpeakResponse = {
        speakerUsed: voice.speaker,
        source: 'mock',
        cached: false,
        creditsSpent: 0,
        note: isForceMock()
          ? 'Live limit reached — voice is scripted/off for this request; add your own Sarvam key for live Bulbul.'
          : 'Mock/scripted — no live Bulbul voice without SARVAM_MODE=live and a key.',
      };
      return out; // never cached: no silent WAV standing in for speech
    }
    const est = estimateCredits.bulbul(text);
    if (live && capExceeded(est)) {
      throw new LiveCallFailedError('speak: credit cap reached');
    }
    const ttsLang = resolveBulbulTransportLang(input.lang as VoiceLangCode);
    const t0 = Date.now();
    try {
      const raw = await withTimeout(adapter.bulbul({
        model: env('SARVAM_BULBUL_MODEL') ?? 'bulbul:v4-flash',
        text,
        targetLanguageCode: ttsLang,
        lang: ttsLang,
        sessionId: input.sessionId,
        speaker: voice.speaker,
        pace,
        pitch,
        temperature: voice.temperature,
        npcName: input.npc,
      }), TIMEOUTS.bulbul, 'bulbul');
      recordLatency('bulbul', Date.now() - t0);
      if (isNonLiveSource(raw)) {
        // Mock/seed-fallback audio is a silent WAV placeholder. In live it
        // is a failed call; in mock it is dropped entirely — never
        // returned, never cached (as live or anything else).
        if (live) throw new Error(`bulbul live call returned ${metaSource(raw)} inside guard`);
        return {
          speakerUsed: voice.speaker,
          source: 'mock',
          cached: false,
          creditsSpent: 0,
          note: isForceMock()
            ? 'Live limit reached — voice is scripted/off for this request; add your own Sarvam key for live Bulbul.'
            : 'Mock/scripted — no live Bulbul voice without SARVAM_MODE=live and a key.',
        };
      }
      const url = pickString(raw, ['audioUrl', 'url', 'dataUrl']);
      const b64 = pickString(raw, ['audioBase64', 'audio', 'base64']);
      const audioUrl = url ?? (b64 ? `data:audio/wav;base64,${b64}` : undefined);
      if (!audioUrl && live) throw new Error('bulbul returned no audio');
      const speakerUsed = pickString(raw, ['speaker']) ?? voice.speaker;
      const creditsSpent = chargeLive('bulbul', raw, est);
      recordSuccess();
      const out: SpeakResponse = {
        ...(audioUrl ? { audioUrl } : {}),
        speakerUsed,
        source: live ? 'live' : 'mock',
        cached: false,
        creditsSpent: round6(creditsSpent),
      };
      // Cache only real audio whose label matches this request's mode
      // (key already embeds mode; the hit check re-verifies the label).
      if (audioUrl) speakCache.set(key, { value: out, expiresAt: Date.now() + SPEAK_CACHE_TTL_MS });
      if (speakCache.size > SPEAK_CACHE_MAX) {
        const oldest = speakCache.keys().next().value;
        if (oldest) speakCache.delete(oldest);
      }
      return out;
    } catch (err) {
      recordLatency('bulbul', Date.now() - t0);
      if (err instanceof SarvamValidationError) throw err;
      recordFailure();
      if (live) {
        throw err instanceof LiveCallFailedError
          ? err
          : new LiveCallFailedError(`speak live call failed: ${err instanceof Error ? err.message : String(err)}`);
      }
      return {
        speakerUsed: voice.speaker,
        source: 'mock',
        cached: false,
        creditsSpent: 0,
      };
    }
  };

  const promise = run();
  speakInflight.set(key, promise);
  try { return await promise; }
  finally { if (speakInflight.get(key) === promise) speakInflight.delete(key); }
}

/* ---- Jugaad Rhyme Clash (`kind: 'rhyme_clash'`) ---- */
const CLASH_SEED_REACTIONS: Record<'win' | 'bluff' | 'slip' | 'retry', Record<LangCode, SeedLine>> = {
  win: {
    'kn-IN': { native: 'ವಾಹ್ ವಾಹ್! ಇಡೀ ಕೋಚ್‌ಗೆ ಖುಷಿ ಆಯ್ತು!', phonetic: 'Wah wah! Idee coach-ge khushi aaytu!', gloss: 'Wah wah! The whole coach just lit up!' },
    'ta-IN': { native: 'சபாஷ்! கோச் முழுக்க கைதட்டல்!', phonetic: 'Shabash! Coach muzhukka kaithattal!', gloss: 'Bravo! Applause across the whole coach!' },
    'mr-IN': { native: 'वाह वा! संपूर्ण डबा खूश झाला!', phonetic: 'Wah wah! Sampurna dabaa khoosh jhaalaa!', gloss: 'Bravo! The whole bogie is cheering!' },
    'bn-IN': { native: 'বাহ বাহ! গোটা কামরা জমে গেল!', phonetic: 'Bah bah! Gota kaamraa jome gelo!', gloss: 'Bravo! You just brought the whole coach alive!' },
    'ml-IN': { native: 'ശബാഷ്! കോച്ച് മുഴുവൻ കയ്യടിക്കുന്നു!', phonetic: 'Shabash! Coach muzhuvan kayyadikkunnu!', gloss: 'Bravo! The whole coach is clapping!' },
    'te-IN': { native: 'వాహ్ వాహ్! కోచ్ అంతా సూపర్ అంటోంది!', phonetic: 'Wah wah! Coach antaa super antondi!', gloss: 'Wah wah! Everyone in the coach calls it super!' },
    'gu-IN': { native: 'વાહ વાહ! આખો ડબ્બો ખુશ થઈ ગયો!', phonetic: 'Wah wah! Aakho dabbo khush thai gayo!', gloss: 'Wah wah! The whole coach broke into smiles!' },
    'pa-IN': { native: 'ਸ਼ਾਬਾਸ਼! ਸਾਰਾ ਡੱਬਾ ਤਾੜੀਆਂ ਮਾਰ ਰਿਹਾ!', phonetic: 'Shabash! Saaraa dabbaa taadiyaan maar rihaa!', gloss: 'Bravo! The whole bogie is clapping!' },
    'od-IN': { native: 'ବାଃ ବାଃ! ସାରା ବଗି ଖୁସି ହେଇଗଲା!', phonetic: 'Bah bah! Saaraa bogi khusi heigalaa!', gloss: 'Bravo! The whole bogie is cheering!' },
    'hi-IN': { native: 'वाह वाह! पूरा डिब्बा झूम उठा!', phonetic: 'Wah wah! Pooraa dibbaa jhoom uthaa!', gloss: 'Wah wah! The entire coach just erupted!' },
    'en-IN': { native: 'Wah wah! The whole coach just erupted!', phonetic: 'Wah wah! The whole coach just erupted!', gloss: 'Wah wah! The whole coach just erupted!' },
  },
  bluff: {
    'kn-IN': { native: 'ಅಯ್ಯೋ ಕಿಲಾಡಿ! ಸ್ಮೂತ್ ಜುಗಾಡ್ ಹೊಡೆದ್ರಿ!', phonetic: 'Ayyo kilaadi! Smooth jugaad hodedri!', gloss: 'Oh you rascal! Smooth jugaad bluff!' },
    'ta-IN': { native: 'அடேய் கில்லாடி! சூப்பர் சமாளிப்பு!', phonetic: 'Adei killaadi! Super samaalippu!', gloss: 'Clever fox! What a smooth save!' },
    'mr-IN': { native: 'अरे वस्ताद! भारी जुगाड मारला!', phonetic: 'Are vastaad! Bhaari jugaad maarlaa!', gloss: 'Hey smooth-talker! Brilliant jugaad save!' },
    'bn-IN': { native: 'ওরে বাবা! দারুণ চালাকি করলেন তো!', phonetic: 'Ore baabaa! Daarun chaalaaki korlen to!', gloss: 'Whoa! What a cheeky smooth save!' },
    'ml-IN': { native: 'അസ്സൽ ബുദ്ധി! നൈസ് ആയിട്ട് രക്ഷപ്പെട്ടു!', phonetic: 'Assal buddhi! Nice aayittu rakshappettu!', gloss: 'Sharp wit! You pulled off a smooth escape!' },
    'te-IN': { native: 'అరే కిలాడి! భలే మేనేజ్ చేశావు!', phonetic: 'Are kilaadi! Bhale manage chesaavu!', gloss: 'What a slick move! Total train-pro bluff!' },
    'gu-IN': { native: 'અરે ઉસ્તાદ! મસ્ત જુગાડ કર્યો!', phonetic: 'Are ustaad! Mast jugaad karyo!', gloss: 'Master move! Classic smooth jugaad!' },
    'pa-IN': { native: 'ਓਏ ਉਸਤਾਦ! ਕਮਾਲ ਦਾ ਜੁਗਾੜ ਮਾਰਿਆ!', phonetic: 'Oye ustaad! Kamaal daa jugaad maariyaa!', gloss: 'Oh boss! What a brilliant jugaad bluff!' },
    'od-IN': { native: 'ଆରେ ଉସ୍ତାଦ! ଭାରି ବଢ଼ିଆ ବଞ୍ଚିଗଲ!', phonetic: 'Aare ustaad! Bhaari badhiaa banchigala!', gloss: 'Smooth move! What a clever save!' },
    'hi-IN': { native: 'अरे उस्ताद! क्या मस्त जुगाड़ मारा!', phonetic: 'Are ustaad! Kya mast jugaad maaraa!', gloss: 'Oh slickster! What a cheeky jugaad bluff!' },
    'en-IN': { native: 'Cheeky jugaad! The coach is laughing with you!', phonetic: 'Cheeky jugaad! The coach is laughing with you!', gloss: 'Cheeky jugaad! The coach is laughing with you!' },
  },
  slip: {
    'kn-IN': { native: 'ಅಯ್ಯೋ! ಇಡೀ ರೈಲಿಗೆ ಹೊಸ ಗಾಸಿಪ್ ಸಿಕ್ತು!', phonetic: 'Ayyo! Idee railige hosa gossip siktu!', gloss: 'Oh no! You just gave the whole train brand-new gossip!' },
    'ta-IN': { native: 'அய்யய்யோ! அடுத்த ஸ்டேஷன் வரைக்கும் இதே சிரிப்புதான்!', phonetic: 'Ayyayyo! Adutha station varaikkum idhe sirippudhaan!', gloss: 'Oh dear! Everyone will tease you till the next station!' },
    'mr-IN': { native: 'अरे देवा! अख्ख्या गाडीत आता हीच चर्चा!', phonetic: 'Are devaa! Akkhyaa gaadeet aataa heech charchaa!', gloss: 'Oh lord! That slip is now front-page train gossip!' },
    'bn-IN': { native: 'ওহ হো! পরের স্টেশন অবধি দারুণ গল্প হলো!', phonetic: 'Oh ho! Porer station obdhi daarun golpo holo!', gloss: 'Oh ho! That slip just became coach folklore!' },
    'ml-IN': { native: 'അയ്യോ! പാൻട്രി വരെ ഈ കഥ എത്തും!', phonetic: 'Ayyo! Pantry vare ee katha ethum!', gloss: 'Oh no! That story is heading straight to the pantry!' },
    'te-IN': { native: 'అయ్యో! మొత్తం ట్రైన్ నవ్వుకుంటోంది!', phonetic: 'Ayyo! Mottam train navvukuntondi!', gloss: 'Oh no! The whole train is roaring with laughter!' },
    'gu-IN': { native: 'અરે બાપરે! આ તો આખી ટ્રેનમાં ગાજશે!', phonetic: 'Are baapre! Aa to aakhi train-maa gaajse!', gloss: 'Oh wow! That slip will echo through every bogie!' },
    'pa-IN': { native: 'ਓਏ ਹੋਏ! ਪੂਰੀ ਗੱਡੀ ਵਿੱਚ ਗੱਲ ਫੈਲ ਗਈ!', phonetic: 'Oye hoye! Poori gaddi vich gall phail gayi!', gloss: 'Oh boy! That hilarious slip just spread everywhere!' },
    'od-IN': { native: 'ଓଃ ହୋ! ସାରା ଟ୍ରେନ୍‌ରେ ଏବେ ଏହି କଥା!', phonetic: 'Oh ho! Saaraa train-re ebe ehi kathaa!', gloss: 'Oh ho! The whole train is buzzing about that slip!' },
    'hi-IN': { native: 'अरे बाप रे! पूरे डिब्बे में नई गॉसिप बन गई!', phonetic: 'Are baap re! Poore dibbe mein nayi gossip ban gayi!', gloss: 'Oh dear! You just sparked legendary coach gossip!' },
    'en-IN': { native: 'Oh no! That hilarious slip just sparked train-wide gossip!', phonetic: 'Oh no! That hilarious slip just sparked train-wide gossip!', gloss: 'Oh no! That hilarious slip just sparked train-wide gossip!' },
  },
  retry: {
    'kn-IN': { native: 'ಚೆನ್ನಾಗಿ ಪ್ರಯತ್ನಿಸಿದ್ರಿ! ಇನ್ನೊಂದು ಸರಿ ಟ್ರೈ ಮಾಡಿ.', phonetic: 'Chennaagi prayatnisidri! Innondu sari try maadi.', gloss: 'Nice swing! Listen once more and take another shot.' },
    'ta-IN': { native: 'நல்ல முயற்சி! இன்னொரு தடவை சொல்லிப் பாருங்க.', phonetic: 'Nalla muyarchi! Innoru thadavai sollip paarunga.', gloss: 'Great try! Have another swing at the rhyme.' },
    'mr-IN': { native: 'छान प्रयत्न! पुन्हा एकदा जोरात सांगा.', phonetic: 'Chhaan prayatna! Punhaa ekdaa joraat saangaa.', gloss: 'Good effort! Give the couplet one more swing.' },
    'bn-IN': { native: 'ভালো চেষ্টা! আর একবার বলুন তো।', phonetic: 'Bhaalo cheshtaa! Aar ekbaar bolun to.', gloss: 'Good try! Give the line one more shot.' },
    'ml-IN': { native: 'നല്ല ശ്രമം! ഒന്നുകൂടി പറഞ്ഞുനോക്കൂ.', phonetic: 'Nalla shramam! Onnukoodi paranjunokkoo.', gloss: 'Nice attempt! Take one more playful swing.' },
    'te-IN': { native: 'మంచి ప్రయత్నం! ఇంకోసారి ట్రై చేయండి.', phonetic: 'Manchi prayatnam! Inkosaari try cheyandi.', gloss: 'Good effort! Give the rhyme one more shot.' },
    'gu-IN': { native: 'સરસ પ્રયત્ન! ફરી એકવાર બોલો.', phonetic: 'Saras prayatna! Phari ekvaar bolo.', gloss: 'Nice try! Drop the comeback once more.' },
    'pa-IN': { native: 'ਵਧੀਆ ਕੋਸ਼ਿਸ਼! ਇੱਕ ਵਾਰ ਫੇਰ ਟਰਾਈ ਕਰੋ.', phonetic: 'Vadhiyaa koshish! Ikk vaar pher try karo.', gloss: 'Nice swing! Give that couplet one more go.' },
    'od-IN': { native: 'ଭଲ ଚେଷ୍ଟା! ଆଉ ଥରେ କୁହନ୍ତୁ।', phonetic: 'Bhala chestaa! Aau thare kuhantu.', gloss: 'Good try! Drop that line once more.' },
    'hi-IN': { native: 'अच्छी कोशिश! एक बार फिर दम लगाकर बोलो।', phonetic: 'Achhi koshish! Ek baar phir dam lagaakar bolo.', gloss: 'Nice swing! Give that couplet one more shot.' },
    'en-IN': { native: 'Nice swing! Give that couplet one more shot.', phonetic: 'Nice swing! Give that couplet one more shot.', gloss: 'Nice swing! Give that couplet one more shot.' },
  },
};

function sanitiseRhymeClash(raw: RhymeClashRequest): RhymeClashRequest {
  const slipPairs: RhymeClashSlipPair[] = Array.isArray(raw.slipPairs)
    ? raw.slipPairs.slice(0, 20).flatMap((p) => {
        if (!p || typeof p !== 'object') return [];
        const heard = String(p.heard ?? '').trim().slice(0, 48);
        const intended = String(p.intended ?? '').trim().slice(0, 48);
        const badgeTitle = String(p.badgeTitle ?? '').trim().slice(0, 48);
        if (!heard || !intended || !badgeTitle) return [];
        return [{
          heard,
          intended,
          badgeTitle,
          ...(typeof p.badgeIcon === 'string' ? { badgeIcon: p.badgeIcon.slice(0, 8) } : {}),
          ...(typeof p.rumorText === 'string' ? { rumorText: p.rumorText.slice(0, 180) } : {}),
        }];
      })
    : [];
  const mode = raw.mode === 'voice' || raw.mode === 'bluff' ? raw.mode : 'type';
  return {
    routeId: String(raw.routeId ?? 'unknown').slice(0, 64),
    lang: raw.lang,
    coach: raw.coach,
    npc: String(raw.npc ?? 'Card Squad').slice(0, 64),
    hookPrompt: String(raw.hookPrompt ?? '').slice(0, 360),
    expectedHint: String(raw.expectedHint ?? '').slice(0, 180),
    acceptedTerms: strList(raw.acceptedTerms, 24, 64),
    ...(slipPairs.length ? { slipPairs } : {}),
    playerText: String(raw.playerText ?? '').slice(0, 500),
    mode,
    hintStripped: raw.hintStripped === true,
    ...(typeof raw.sessionId === 'string' && raw.sessionId.trim()
      ? { sessionId: raw.sessionId.trim().slice(0, 64) }
      : {}),
  };
}

function heuristicClashEval(req: RhymeClashRequest): {
  register: RhymeClashResult['register'];
  hookMatch: number;
  slipDetected: boolean;
  slip: ReturnType<typeof detectAcousticSlip>;
} {
  const text = req.playerText.trim();
  const lower = text.toLowerCase();
  const slip = detectAcousticSlip({
    playerText: text,
    lang: req.lang,
    npc: req.npc,
    customSlipPairs: req.slipPairs,
  });
  const matchedTerm = req.acceptedTerms.some((term) => {
    const t = term.trim().toLowerCase();
    return t.length > 0 && lower.includes(t);
  });
  const isBluff = req.mode === 'bluff';
  const polite = POLITE.test(text);
  const register: RhymeClashResult['register'] = isBluff
    ? 'jugaad'
    : slip?.kind === 'register'
      ? 'blunt'
      : polite
        ? 'respect'
        : matchedTerm
          ? 'adda'
          : text.length >= 4
            ? 'adda'
            : 'blunt';
  const hookMatch = matchedTerm ? 0.92 : isBluff ? 0.52 : slip ? 0.15 : text.length >= 8 ? 0.42 : 0.15;
  return {
    register,
    hookMatch,
    slipDetected: Boolean(slip),
    slip,
  };
}

function parsePrismClashAnswers(raw: unknown): {
  register?: RhymeClashResult['register'];
  hookMatch?: number;
  slipProb?: number;
} {
  const root = asRecord(raw);
  const answers = asRecord(root.answers ?? root.results ?? root.questions ?? root);
  const regRaw = pickString(answers.register, ['choice', 'answer', 'value'])?.toLowerCase();
  const register: RhymeClashResult['register'] | undefined =
    regRaw === 'respect' || regRaw === 'adda' || regRaw === 'jugaad' || regRaw === 'blunt'
      ? regRaw : undefined;
  const parseProb = (obj: unknown): number | undefined => {
    const r = asRecord(obj);
    const v = typeof r.noul === 'number' ? r.noul
      : typeof r.probability === 'number' ? r.probability
      : typeof r.value === 'number' ? r.value
      : typeof r.answer === 'boolean' ? (r.answer ? 1 : 0) : undefined;
    return typeof v === 'number' && Number.isFinite(v) ? clamp01(v) : undefined;
  };
  return {
    register,
    hookMatch: parseProb(answers.hook_match ?? answers.hookMatch),
    slipProb: parseProb(answers.slip_detected ?? answers.slipDetected),
  };
}

export async function handleRhymeClash(input: RhymeClashRequest): Promise<RhymeClashResult> {
  const req = sanitiseRhymeClash(input);
  const live = getSarvamMode() === 'live';
  if (live && breakerOpen()) {
    throw new LiveCallFailedError('rhyme_clash: circuit breaker open');
  }
  const adapter = breakerOpen() ? null : await usableAdapter();
  if (live && !adapter?.llm105b) {
    throw new LiveCallFailedError('rhyme_clash: no usable live Sarvam adapter');
  }
  if (live && capExceeded(0.35)) {
    throw new LiveCallFailedError('rhyme_clash: credit cap reached');
  }

  let spent = 0;
  const heur = heuristicClashEval(req);
  let register = heur.register;
  let hookMatch = heur.hookMatch;
  let slipDetected = heur.slipDetected;
  const slip = heur.slip;

  // 1) ONE multi-question sarvam-prism /v2/systemone call (state billed once!).
  const clashState = [
    `Indian train coach ${req.coach}, route ${req.routeId}, language ${req.lang}, NPC ${req.npc}.`,
    `Couplet hook prompt: ${req.hookPrompt}`,
    `Accepted target answers: ${req.acceptedTerms.join(', ') || req.expectedHint}`,
    req.slipPairs?.length
      ? `Watch for acoustic slips: ${req.slipPairs.map((s) => `"${s.heard}" instead of "${s.intended}"`).join('; ')}`
      : '',
    `Player mode: ${req.mode}${req.hintStripped ? ' (UN-HINTED recall)' : ''}.`,
    `Player comeback: "${req.playerText}"`,
  ].filter(Boolean).join('\n');

  const prismQuestions = {
    register: {
      type: 'choice' as const,
      instructions: `Classify the social register of this ${req.lang} train comeback directed at ${req.npc}.`,
      criteria: {
        respect: 'Polite, warm, honorific or elder-respectful phrasing',
        adda: 'Playful, witty, colloquial friend-banter or rhyming comeback',
        jugaad: 'Cheeky improvisation or clever bluff to save face',
        blunt: 'Overly casual slang to an elder, rude, or off-topic stumble',
      },
    },
    hook_match: {
      type: 'noul' as const,
      instructions: 'Did the player comeback fit the couplet hook, meaning, rhyme, or accepted target terms?',
      criteria: 'yes if it answers the hook naturally in the target language or accurate Romanized form',
    },
    slip_detected: {
      type: 'noul' as const,
      instructions: 'Did the player make a funny homophone/acoustic slip or use inappropriate casual slang to an elder/officer?',
      criteria: 'yes if there is a clear word slip or register faux pas',
    },
  };

  if (adapterOverride?.prism) {
    const t0 = Date.now();
    try {
      const rawPrism = await withTimeout(adapterOverride.prism({
        model: 'sarvam-prism',
        state: clashState,
        text: req.playerText,
        playerText: req.playerText,
        lang: req.lang,
        coach: req.coach,
        npc: req.npc,
        questions: prismQuestions,
        sessionId: req.sessionId,
      }), TIMEOUTS.prism, 'prism-clash');
      recordLatency('prism', Date.now() - t0);
      if (live && isNonLiveSource(rawPrism)) throw new Error('prism clash seed-fallback');
      const parsed = parsePrismClashAnswers(rawPrism);
      if (parsed.register) register = parsed.register;
      if (parsed.hookMatch !== undefined) hookMatch = parsed.hookMatch;
      if (parsed.slipProb !== undefined) slipDetected = slipDetected || parsed.slipProb >= 0.65;
      spent += chargeLive('prism', rawPrism, estimateCredits.prism(clashState));
      recordSuccess();
    } catch {
      recordLatency('prism', Date.now() - t0);
      recordFailure();
    }
  } else if (live) {
    const t0 = Date.now();
    try {
      const rawPrism = await withTimeout(sarvamPostJson('/v2/systemone', {
        model: 'sarvam-prism',
        state: clashState,
        questions: prismQuestions,
      }, { timeoutMs: TIMEOUTS.prism }), TIMEOUTS.prism, 'prism-clash');
      recordLatency('prism', Date.now() - t0);
      const parsed = parsePrismClashAnswers(rawPrism);
      if (parsed.register) register = parsed.register;
      if (parsed.hookMatch !== undefined) hookMatch = parsed.hookMatch;
      if (parsed.slipProb !== undefined) slipDetected = slipDetected || parsed.slipProb >= 0.65;
      spent += charge('prism', estimateCredits.prism(clashState));
      recordSuccess();
    } catch {
      recordLatency('prism', Date.now() - t0);
      recordFailure();
    }
  }

  // 2) Mutate Gossip Graph deterministically from Prism verdict.
  const outcome = recordRhymeClashOutcome({
    sessionId: req.sessionId,
    lang: req.lang,
    coach: req.coach,
    npc: req.npc,
    playerText: req.playerText,
    acceptedTerms: req.acceptedTerms,
    mode: req.mode,
    hintStripped: req.hintStripped,
    register,
    hookMatch,
    slipDetected,
    slip,
  });

  const bucket: 'win' | 'bluff' | 'slip' | 'retry' = outcome.slip || slipDetected
    ? 'slip'
    : outcome.passed && (req.mode === 'bluff' || register === 'jugaad') && hookMatch < 0.55
      ? 'bluff'
      : outcome.passed
        ? 'win'
        : 'retry';
  const seedLine = CLASH_SEED_REACTIONS[bucket][req.lang] ?? CLASH_SEED_REACTIONS[bucket]['en-IN'];
  const voice = voiceForNpc(req.npc, req.lang);

  // 3) Generate snappy 2-sentence reaction via sarvam-105b-conversations.
  let npcNative = seedLine.native;
  let npcPhonetic = seedLine.phonetic;
  let npcGloss = outcome.newBadge
    ? `${seedLine.gloss} [Badge: ${outcome.newBadge.icon} ${outcome.newBadge.title}]`
    : seedLine.gloss;
  let modelUsed = 'seed-mock';

  if (adapter?.llm105b) {
    const modelRequested = env('SARVAM_LLM_MODEL') ?? 'sarvam-105b-conversations';
    const clashSystem = [
      `You are ${req.npc} on an Indian express train (coach ${req.coach}, ${req.lang}).`,
      npcRoleGuidance(req.npc),
      gossipPromptSummary(req.sessionId, req.npc),
      'Include authentic regional slang + warmth, zero politics, and brief word-by-word literal gloss when helpful.',
      `React in 1-2 joyful, punchy spoken sentences to a Rhyme Clash comeback!`,
      `Verdict: ${bucket.toUpperCase()} (register=${register}, hookMatch=${hookMatch.toFixed(2)}, slip=${slipDetected}${outcome.newBadge ? `, newBadge="${outcome.newBadge.title}"` : ''}).`,
      outcome.newRumor ? `Mention playfully that word will spread: "${outcome.newRumor}".` : '',
      `"native" MUST be ${req.lang} in native script only — never Romanized.`,
      'Reply STRICT JSON only: {"native":"...","phonetic":"...","gloss":"..."}',
    ].filter(Boolean).join('\n');
    const clashUser = `Couplet hook: ${req.hookPrompt}\nPlayer (${req.mode}): ${req.playerText}`;
    const llmT0 = Date.now();
    try {
      const rawReply = await withTimeout(adapter.llm105b({
        model: modelRequested,
        lang: req.lang,
        coach: req.coach,
        npc: req.npc,
        routeId: req.routeId,
        sessionId: req.sessionId,
        system: clashSystem,
        extraSystem: clashSystem,
        prompt: `${clashSystem}\n\n${clashUser}`,
        playerText: live ? `[Rhyme Clash ${bucket.toUpperCase()}: register=${register}, hook=${hookMatch.toFixed(2)}, slip=${slipDetected}${outcome.newBadge ? `, badge=${outcome.newBadge.title}` : ''}] ${req.playerText}` : req.playerText,
        rawPlayerText: req.playerText,
        messages: [{ role: 'system', content: clashSystem }, { role: 'user', content: clashUser }],
      }), TIMEOUTS.llm105b, 'llm105b-clash');
      recordLatency('llm105b', Date.now() - llmT0);
      if (live && isNonLiveSource(rawReply)) {
        throw new LiveCallFailedError('rhyme_clash: llm105b seed-fallback');
      }
      const parsedObj = extractJsonObject(pickString(rawReply, ['text', 'content', 'reply']) ?? '');
      npcNative = pickString(rawReply, ['native', 'nativeScript', 'npcNative'])
        ?? pickString(parsedObj, ['native', 'nativeScript', 'npcNative'])
        ?? npcNative;
      npcPhonetic = pickString(rawReply, ['phonetic', 'transliteration', 'npcPhonetic'])
        ?? pickString(parsedObj, ['phonetic', 'transliteration', 'npcPhonetic'])
        ?? npcPhonetic;
      npcGloss = pickString(rawReply, ['gloss', 'translation', 'english', 'npcGloss'])
        ?? pickString(parsedObj, ['gloss', 'translation', 'english', 'npcGloss'])
        ?? npcGloss;
      modelUsed = pickString(rawReply, ['model'])
        ?? pickString(asRecord(rawReply).meta, ['model'])
        ?? (live ? modelRequested : 'seed-mock');
      spent += chargeLive('llm105b', rawReply, estimateCredits.llm105b(`${clashSystem}\n${clashUser}`, npcNative));
      recordSuccess();
    } catch (err) {
      recordLatency('llm105b', Date.now() - llmT0);
      recordFailure();
      if (live) {
        throw err instanceof LiveCallFailedError
          ? err
          : new LiveCallFailedError(`rhyme_clash llm failed: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }

  // 4) Distinct Bulbul voice audio (reuses 30-min hashed speakCache!).
  let audioUrl: string | undefined;
  let speakerUsed = voice.speaker;
  if (adapter?.bulbul && npcNative) {
    try {
      const tts = await speakText({
        text: npcNative,
        lang: req.lang,
        npc: req.npc,
        coach: req.coach,
        sessionId: req.sessionId,
      });
      audioUrl = tts.audioUrl;
      speakerUsed = tts.speakerUsed;
      spent += tts.creditsSpent;
    } catch {
      /* text reaction stands; never crash the clash over TTS */
    }
  }

  return {
    passed: outcome.passed,
    register,
    hookMatch: round6(hookMatch),
    slipDetected,
    ...(slip ? { slipTerm: slip.term } : {}),
    chorusEvent: outcome.chorusEvent,
    npcNative,
    npcPhonetic,
    npcGloss,
    ...(audioUrl ? { audioUrl } : {}),
    speakerUsed,
    kinshipDelta: outcome.kinshipDelta,
    apna: outcome.snapshot,
    ...(outcome.newBadge ? { newBadge: outcome.newBadge } : {}),
    ...(outcome.newRumor ? { newRumor: outcome.newRumor } : {}),
    ...(outcome.sealedWord ? { sealedWord: outcome.sealedWord } : {}),
    modelUsed,
    source: live ? 'live' : 'mock',
    creditsSpent: round6(spent),
  };
}

/* ---- On-demand Cliffhanger Telegram & twist (`kind: 'generate_event'`) ---- */
export interface GenerateEventRequest {
  routeId: string;
  lang: LangCode;
  stationName: string;
  sessionId?: string;
}
export interface GenerateEventResponse {
  telegram: CliffhangerTelegram;
  rumor: string;
  twist: string;
  apna: ApnaSnapshot;
  cached: boolean;
  source: TurnSource;
  creditsSpent: number;
  modelUsed: string;
}

const EVENT_CACHE_MAX = 64;
const EVENT_CACHE_TTL_MS = 30 * 60 * 1000;
const eventCache = new Map<string, { value: Omit<GenerateEventResponse, 'apna' | 'cached'>; expiresAt: number }>();

function mockTelegramEvent(
  req: GenerateEventRequest,
  snapshot: ApnaSnapshot,
): { telegram: CliffhangerTelegram; rumor: string; twist: string } {
  const badge = snapshot.badges[0];
  const topNpc = Object.entries(snapshot.kinship).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'Ajji';
  const station = req.stationName || 'Next Junction';
  const targetCoach: CoachId = badge?.id.includes('cat') || badge?.id.includes('lock') ? 'PC'
    : badge?.id.includes('rascal') ? 'S2' : 'B2';
  const headline = badge
    ? `URGENT AT ${station.toUpperCase()}: "${badge.title.toUpperCase()}" SPOTTED`
    : `DISPATCH AT ${station.toUpperCase()}: SEALED TIFFIN MYSTERY`;
  const body = badge
    ? `${topNpc} wired ahead before ${station}: your "${badge.title}" legend beat the train to the platform! Head to ${targetCoach} and crack the next codeword before the whistle blows.`
    : `The stationmaster slipped a note to ${topNpc}: Card Squad's pass is tucked inside a brass tiffin heading for ${targetCoach}. Listen closely at ${station} — one un-hinted phrase unlocks the secret.`;
  const rumor = badge
    ? `Fresh platform gossip at ${station}: vendors are already joking about "${badge.title}"!`
    : `Platform buzz at ${station}: someone traded a riddle for extra ginger chai in ${targetCoach}.`;
  const twist = badge
    ? `Twist: ${targetCoach}'s host will only forgive the "${badge.title}" incident if you drop a polite native comeback.`
    : `Twist: the TTE knows about the missing tiffin — earn Friend kinship with ${topNpc} before the next halt.`;
  const id = shaKey('tg', `${req.routeId}|${station}|${badge?.id ?? 'fresh'}`);
  return {
    telegram: {
      id,
      headline: headline.slice(0, 88),
      body: body.slice(0, 280),
      targetCoach,
      station,
      createdAt: Date.now(),
      source: 'mock',
    },
    rumor,
    twist,
  };
}

export async function generateLiveEvent(input: GenerateEventRequest): Promise<GenerateEventResponse> {
  const req: GenerateEventRequest = {
    routeId: String(input.routeId ?? 'unknown').slice(0, 64),
    lang: input.lang,
    stationName: String(input.stationName ?? 'Junction Halt').trim().slice(0, 64) || 'Junction Halt',
    sessionId: typeof input.sessionId === 'string' && input.sessionId.trim()
      ? input.sessionId.trim().slice(0, 64) : undefined,
  };
  const live = getSarvamMode() === 'live';
  const snapshot = getApnaSnapshot(req.sessionId);
  const badgeSig = snapshot.badges.map((b) => b.id).sort().slice(0, 6).join(',');
  const key = shaKey('evt', `${getSarvamMode()}|${req.routeId}|${req.lang}|${req.stationName}|${badgeSig}`);
  const hit = eventCache.get(key);
  if (hit && hit.expiresAt > Date.now() && (live === (hit.value.source === 'live'))) {
    eventCache.delete(key);
    eventCache.set(key, hit);
    const updatedSnap = recordTelegram(req.sessionId, hit.value.telegram, hit.value.rumor);
    return { ...hit.value, apna: updatedSnap, cached: true, creditsSpent: 0 };
  }
  if (hit && hit.expiresAt <= Date.now()) eventCache.delete(key);

  if (live && breakerOpen()) throw new LiveCallFailedError('generate_event: circuit breaker open');
  if (live && capExceeded(0.25)) throw new LiveCallFailedError('generate_event: credit cap reached');

  const eventModel = env('SARVAM_EVENT_MODEL') ?? 'sarvam-105b';
  let result: Omit<GenerateEventResponse, 'apna' | 'cached'> | null = null;

  if (adapterOverride?.llm105b || live) {
    const system = [
      'You are the narrative telegraph writer for "Swarna Vana: Apna Express", an Indian Railways language mystery game.',
      'Craft ONE vintage Post-and-Telegraph Cliffhanger Telegram, ONE fresh regional cultural rumor, and ONE playful mystery twist tailored strictly to the player\'s actual earned badges and kinship.',
      'Zero copyright lyrics, zero stereotypes, zero scolding. Keep it witty, warm, and genuinely tied to Indian train life.',
      'Reply STRICT JSON ONLY, no markdown fences:',
      '{"headline":"SHORT ALL-CAPS TELEGRAM HEADLINE","body":"2 crisp sentences referencing the station, badges, or NPCs","targetCoach":"A1|B2|S2|PC|PLATFORM","rumor":"1-sentence fresh bogie rumor","twist":"1-sentence cliffhanger twist"}',
    ].join('\n');
    const user = [
      `Route: ${req.routeId} (${req.lang})`,
      `Station Halt: ${req.stationName}`,
      `Player Kinship: ${JSON.stringify(snapshot.kinship)}`,
      `Earned Gossip Badges: ${snapshot.badges.map((b) => `${b.title} (${b.story})`).join('; ') || 'none yet — fresh ticketless stranger'}`,
      `Sealed Words (${snapshot.sealedWords.length}): ${snapshot.sealedWords.slice(0, 6).join(', ') || 'none yet'}`,
    ].join('\n');
    const t0 = Date.now();
    try {
      const raw = adapterOverride?.llm105b
        ? await withTimeout(adapterOverride.llm105b({
            model: eventModel,
            lang: req.lang,
            coach: 'B2',
            npc: 'Station Telegraph',
            routeId: req.routeId,
            sessionId: req.sessionId,
            playerText: user,
            rawPlayerText: user,
            system,
            messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
          }), 20_000, 'llm105b-event')
        : await withTimeout(sarvamPostJson('/v2/chat/completions', {
            model: eventModel,
            temperature: 0.7,
            max_tokens: 700,
            response_format: { type: 'json_object' },
            messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
          }, { timeoutMs: 20_000 }), 20_000, 'llm105b-event');
      recordLatency('llm105b', Date.now() - t0);
      if (live && isNonLiveSource(raw)) {
        throw new LiveCallFailedError('generate_event: live call fell back');
      }
      const rawRec = asRecord(raw);
      const choiceText = pickString(
        asRecord(Array.isArray(rawRec.choices) ? asRecord(rawRec.choices[0]).message : undefined),
        ['content'],
      );
      const text = choiceText ?? pickString(raw, ['text', 'content', 'reply']) ?? '';
      const parsed = extractJsonObject(text) ?? rawRec;
      const headline = pickString(parsed, ['headline']);
      const body = pickString(parsed, ['body']);
      const rumor = pickString(parsed, ['rumor']) ?? `Buzz at ${req.stationName}: ${headline ?? 'new mystery aboard!'}`;
      const twist = pickString(parsed, ['twist']) ?? 'Check the next coach before the whistle blows.';
      const rawCoach = pickString(parsed, ['targetCoach'])?.toUpperCase() as CoachId | undefined;
      const targetCoach: CoachId = rawCoach && COACHES.some((c) => c.id === rawCoach) ? rawCoach : 'PC';
      if (!headline || !body) throw new Error('generate_event: missing headline/body in JSON');
      const credits = live ? charge('llm105b', reportedCredits(raw) ?? estimateCredits.llm105b(`${system}\n${user}`, `${headline} ${body} ${rumor} ${twist}`)) : 0;
      recordSuccess();
      result = {
        telegram: {
          id: shaKey('tg', `${req.routeId}|${req.stationName}|${headline}`),
          headline: headline.slice(0, 96),
          body: body.slice(0, 320),
          targetCoach,
          station: req.stationName,
          createdAt: Date.now(),
          source: live ? 'live' : 'mock',
        },
        rumor: rumor.slice(0, 220),
        twist: twist.slice(0, 220),
        source: live ? 'live' : 'mock',
        creditsSpent: round6(credits),
        modelUsed: live ? eventModel : 'seed-mock',
      };
    } catch (err) {
      recordLatency('llm105b', Date.now() - t0);
      recordFailure();
      if (live) {
        throw err instanceof LiveCallFailedError
          ? err
          : new LiveCallFailedError(`generate_event failed: ${redact(err instanceof Error ? err.message : String(err))}`);
      }
    }
  }

  if (!result) {
    const mock = mockTelegramEvent(req, snapshot);
    result = {
      telegram: mock.telegram,
      rumor: mock.rumor,
      twist: mock.twist,
      source: 'mock',
      creditsSpent: 0,
      modelUsed: 'seed-mock',
    };
  }

  eventCache.set(key, { value: result, expiresAt: Date.now() + EVENT_CACHE_TTL_MS });
  if (eventCache.size > EVENT_CACHE_MAX) {
    const oldest = eventCache.keys().next().value;
    if (oldest) eventCache.delete(oldest);
  }
  const apna = recordTelegram(req.sessionId, result.telegram, result.rumor);
  return { ...result, apna, cached: false };
}

/* ---- Multilingual ambient background chatter (`kind: 'ambient_voices'`) ---- */
export interface AmbientVoicesRequest {
  routeId: string;
  lang: LangCode;
  coach: CoachId;
  stationName?: string;
  sessionId?: string;
}
export interface AmbientVoiceLine {
  lang: LangCode;
  npc: string;
  text: string;
}
export interface AmbientVoicesResponse {
  lines: AmbientVoiceLine[];
  cached: boolean;
  source: TurnSource;
  creditsSpent: number;
  modelUsed?: string;
}

const AMBIENT_VOICES_CACHE_MAX = 64;
const AMBIENT_VOICES_CACHE_TTL_MS = 30 * 60 * 1000;
const ambientVoiceCache = new Map<string, { value: AmbientVoicesResponse; expiresAt: number }>();

const NATIVE_BLOCKS: Partial<Record<LangCode, [number, number]>> = {
  'hi-IN': [0x0900, 0x097f], 'mr-IN': [0x0900, 0x097f], 'bn-IN': [0x0980, 0x09ff],
  'pa-IN': [0x0a00, 0x0a7f], 'gu-IN': [0x0a80, 0x0aff], 'od-IN': [0x0b00, 0x0b7f],
  'ta-IN': [0x0b80, 0x0bff], 'te-IN': [0x0c00, 0x0c7f], 'kn-IN': [0x0c80, 0x0cff],
  'ml-IN': [0x0d00, 0x0d7f],
};
const ALL_FELLOW_LANGS: readonly LangCode[] = [
  'hi-IN', 'ta-IN', 'bn-IN', 'pa-IN', 'mr-IN', 'te-IN', 'kn-IN', 'ml-IN', 'gu-IN', 'od-IN',
];
const SUPPORTED_VOICE_LANG_SET = new Set<string>([...ALL_FELLOW_LANGS, 'en-IN']);

function isPureNativeSnippet(text: string, lang: LangCode): boolean {
  const clean = text.trim();
  if (clean.length < 4 || clean.length > 96) return false;
  if (clean.split(/\s+/).length > 12) return false;
  if (lang === 'en-IN') return /[A-Za-z]/.test(clean);
  const block = NATIVE_BLOCKS[lang];
  if (!block) return false;
  let native = 0;
  for (const ch of clean) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp >= block[0] && cp <= block[1]) native++;
    else if ((cp >= 0x41 && cp <= 0x5a) || (cp >= 0x61 && cp <= 0x7a)) return false;
  }
  return native >= 3;
}

function pickFellowLangs(primary: LangCode, seedStr: string): [LangCode, LangCode] {
  const pool = ALL_FELLOW_LANGS.filter((l) => l !== primary);
  const h = hashCode(seedStr);
  const first = pool[h % pool.length] as LangCode;
  const second = pool[(h + 3) % pool.length] === first
    ? pool[(h + 4) % pool.length] as LangCode
    : pool[(h + 3) % pool.length] as LangCode;
  return [first, second];
}

const AMBIENT_NATIVE_BANK: Record<LangCode, readonly { npc: string; text: string }[]> = {
  'kn-IN': [
    { npc: 'Chai Wallah', text: 'ಬಿಸಿ ಬಿಸಿ ಚಹಾ ಕಾಫಿ! ಬನ್ನಿ ತಗೊಳ್ಳಿ!' },
    { npc: 'Ajji', text: 'ಕಿಟಕಿ ಸ್ವಲ್ಪ ಮುಚ್ಚಿ, ಗಾಳಿ ಜೋರಾಗಿದೆ.' },
    { npc: 'Card Squad', text: 'ನಮ್ಮ ಬ್ಯಾಗ್ ಮೇಲೆ ಸರಿಸಿ ಅಣ್ಣಾ.' },
    { npc: 'TTE', text: 'ಟಿಕೆಟ್ ಕೈಯಲ್ಲಿ ರೆಡಿ ಇಟ್ಟುಕೊಳ್ಳಿ!' },
  ],
  'ta-IN': [
    { npc: 'Chai Wallah', text: 'சூடான டீ காபி! வடை இருக்கு வாங்க!' },
    { npc: 'Ajji', text: 'ஜன்னலை கொஞ்சம் சாத்துங்க, மழை வருது.' },
    { npc: 'Card Squad', text: 'மேல இருக்கிற பையை கொஞ்சம் தள்ளுங்க.' },
    { npc: 'TTE', text: 'எல்லாரும் டிக்கெட் எடுத்து வைங்க!' },
  ],
  'mr-IN': [
    { npc: 'Chai Wallah', text: 'गरमागरम चहा वडापाव! या घ्या!' },
    { npc: 'Ajji', text: 'खिडकी जरा बंद करा, वारा सुटलाय.' },
    { npc: 'Card Squad', text: 'वरच्या रॅकवरची बॅग सरकवा ना.' },
    { npc: 'TTE', text: 'सगळ्यांनी तिकीट हातात तयार ठेवा!' },
  ],
  'bn-IN': [
    { npc: 'Chai Wallah', text: 'গরম চা আর ঝালমুড়ি! নিয়ে নিন!' },
    { npc: 'Ajji', text: 'জানালাটা একটু টেনে দিন, হাওয়া দিচ্ছে।' },
    { npc: 'Card Squad', text: 'ওপরের ব্যাগটা একটু সরান তো দাদা।' },
    { npc: 'TTE', text: 'সবার টিকিট হাতে বের করে রাখুন!' },
  ],
  'ml-IN': [
    { npc: 'Chai Wallah', text: 'ചൂട് ചായ പഴംപൊരി! വാങ്ങൂ!' },
    { npc: 'Ajji', text: 'ജനൽ ഒന്ന് അടക്കൂ, കാറ്റ് വരുന്നു.' },
    { npc: 'Card Squad', text: 'മുകളിലെ ബാഗ് ഒന്ന് നീക്കൂ ചേട്ടാ.' },
    { npc: 'TTE', text: 'എല്ലാവരും ടിക്കറ്റ് എടുത്ത് പിടിക്കൂ!' },
  ],
  'te-IN': [
    { npc: 'Chai Wallah', text: 'వేడి వేడి ఛాయ్ మిర్చి బజ్జీ!' },
    { npc: 'Ajji', text: 'కిటికీ కాస్త మూయండి, గాలి వస్తోంది.' },
    { npc: 'Card Squad', text: 'పైన బ్యాగ్ కొంచెం జరపండి అన్నా.' },
    { npc: 'TTE', text: 'అందరూ టికెట్ చేతిలో సిద్ధంగా ఉంచండి!' },
  ],
  'gu-IN': [
    { npc: 'Chai Wallah', text: 'ગરમાગરમ ચા અને ફાફડા! લો ભાઈ!' },
    { npc: 'Ajji', text: 'બારી થોડી બંધ કરો, પવન આવે છે.' },
    { npc: 'Card Squad', text: 'ઉપરનો સામાન જરા સરકાવજો ને.' },
    { npc: 'TTE', text: 'બધા પોતાની ટિકિટ હાથમાં રાખજો!' },
  ],
  'pa-IN': [
    { npc: 'Chai Wallah', text: 'ਗਰਮਾ ਗਰਮ ਚਾਹ ਤੇ ਸਮੋਸੇ ਲਓ!' },
    { npc: 'Ajji', text: 'ਖਿੜਕੀ ਥੋੜ੍ਹੀ ਬੰਦ ਕਰ ਦਿਓ, ਹਵਾ ਆ ਰਹੀ ਹੈ।' },
    { npc: 'Card Squad', text: 'ਉੱਪਰਲਾ ਬੈਗ ਜ਼ਰਾ ਖਿਸਕਾਓ ਵੀਰ ਜੀ।' },
    { npc: 'TTE', text: 'ਸਾਰੇ ਆਪਣੀ ਟਿਕਟ ਹੱਥ ਵਿੱਚ ਤਿਆਰ ਰੱਖੋ!' },
  ],
  'od-IN': [
    { npc: 'Chai Wallah', text: 'ଗରମ ଚା ଆଉ ବରା! ନିଅନ୍ତୁ ଭାଇ!' },
    { npc: 'Ajji', text: 'ଝରକାଟା ଟିକେ ବନ୍ଦ କର, ପବନ ଆସୁଛି।' },
    { npc: 'Card Squad', text: 'ଉପର ବ୍ୟାଗ୍‌ଟା ଟିକେ ଘୁଞ୍ଚାନ୍ତୁ ଭାଇ।' },
    { npc: 'TTE', text: 'ସମସ୍ତେ ଟିକେଟ୍ ହାତରେ ରଖନ୍ତୁ!' },
  ],
  'hi-IN': [
    { npc: 'Chai Wallah', text: 'गरमा-गरम चाय समोसा! ले लो भैया!' },
    { npc: 'Ajji', text: 'खिड़की ज़रा बंद कर दो, हवा तेज़ है।' },
    { npc: 'Card Squad', text: 'ऊपर वाला बैग थोड़ा सरकाना भाई।' },
    { npc: 'TTE', text: 'सब लोग टिकट हाथ में तैयार रखिए!' },
  ],
  'en-IN': [
    { npc: 'Chai Wallah', text: 'Hot chai and samosas coming through!' },
    { npc: 'Ajji', text: 'Please shut the window a little.' },
    { npc: 'Card Squad', text: 'Shift that bag up slightly, boss.' },
    { npc: 'TTE', text: 'Keep your tickets ready for checking!' },
  ],
};

function mockAmbientVoices(req: AmbientVoicesRequest): AmbientVoiceLine[] {
  const [f1, f2] = pickFellowLangs(req.lang, `${req.routeId}|${req.coach}|${req.stationName ?? ''}`);
  const primary = (AMBIENT_NATIVE_BANK[req.lang] ?? AMBIENT_NATIVE_BANK['hi-IN']).slice(0, 4);
  const fellowA = AMBIENT_NATIVE_BANK[f1][1] ?? AMBIENT_NATIVE_BANK[f1][0];
  const fellowB = AMBIENT_NATIVE_BANK[f2][2] ?? AMBIENT_NATIVE_BANK[f2][0];
  return [
    ...primary.map((x) => ({ lang: req.lang, npc: x.npc, text: x.text })),
    { lang: f1, npc: 'Fellow Passenger', text: fellowA.text },
    { lang: f2, npc: 'Upper Berth Traveler', text: fellowB.text },
  ];
}

export async function getAmbientVoices(input: AmbientVoicesRequest): Promise<AmbientVoicesResponse> {
  const req: AmbientVoicesRequest = {
    routeId: String(input.routeId ?? 'unknown').slice(0, 64),
    lang: input.lang,
    coach: input.coach,
    ...(input.stationName?.trim() ? { stationName: input.stationName.trim().slice(0, 64) } : {}),
    ...(input.sessionId?.trim() ? { sessionId: input.sessionId.trim().slice(0, 64) } : {}),
  };
  const mode = getSarvamMode();
  const live = mode === 'live';
  const key = shaKey('ambv', `${mode}|${req.routeId}|${req.lang}|${req.coach}|${req.stationName ?? ''}`);
  const hit = ambientVoiceCache.get(key);
  if (hit && hit.expiresAt > Date.now() && (live === (hit.value.source === 'live'))) {
    ambientVoiceCache.delete(key);
    ambientVoiceCache.set(key, hit);
    return { ...hit.value, cached: true, creditsSpent: 0 };
  }
  if (hit && hit.expiresAt <= Date.now()) ambientVoiceCache.delete(key);

  if (live && breakerOpen()) {
    throw new LiveCallFailedError('ambient_voices: circuit breaker open');
  }
  if (live && capExceeded(0.15)) {
    throw new LiveCallFailedError('ambient_voices: credit cap reached');
  }

  let result: AmbientVoicesResponse | null = null;
  if (adapterOverride?.llm105b || live) {
    const [f1, f2] = pickFellowLangs(req.lang, `${req.routeId}|${req.coach}|${req.stationName ?? ''}`);
    const model = env('SARVAM_CHAT_MODEL') ?? env('SARVAM_LLM_MODEL') ?? 'sarvam-105b-conversations';
    const system = [
      'Write ambient overheard background chatter for a bustling Indian express train.',
      `Coach: ${req.coach} (${COACH_REGISTER[req.coach]}). Route: ${req.routeId}. Station: ${req.stationName ?? 'en route'}.`,
      `Return EXACTLY 6 short spoken snippets (4–10 words each): 4 in "${req.lang}", 1 in "${f1}", and 1 in "${f2}".`,
      'HARD RULE: Each snippet "text" MUST be PURE native script of its "lang" — ZERO English words, ZERO Romanized/Latin letters, ZERO explanations.',
      'Keep it natural Indian train life: chai/snacks, luggage rack, window breeze, berth swap, ticket check, cricket score, next halt.',
      'Reply STRICT JSON ONLY: {"lines":[{"lang":"...","npc":"...","text":"..."}]}',
    ].join('\n');
    const user = `Generate 6 pure native-script overheard train lines for ${req.coach} approaching ${req.stationName ?? 'the next junction'}.`;
    const t0 = Date.now();
    try {
      const raw = adapterOverride?.llm105b
        ? await withTimeout(adapterOverride.llm105b({
            model, lang: req.lang, coach: req.coach, npc: 'ambient voices',
            routeId: req.routeId, sessionId: req.sessionId,
            playerText: user, rawPlayerText: user, system,
            messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
          }), TIMEOUTS.llm105b, 'llm105b-ambient-voices')
        : await withTimeout(sarvamPostJson('/v2/chat/completions', {
            model, temperature: 0.85, max_tokens: 450,
            response_format: { type: 'json_object' },
            messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
          }, { timeoutMs: TIMEOUTS.llm105b }), TIMEOUTS.llm105b, 'llm105b-ambient-voices');
      recordLatency('llm105b', Date.now() - t0);
      if (live && isNonLiveSource(raw)) {
        throw new LiveCallFailedError('ambient_voices: live call fell back');
      }
      const rawRec = asRecord(raw);
      const choiceText = pickString(
        asRecord(Array.isArray(rawRec.choices) ? asRecord(rawRec.choices[0]).message : undefined),
        ['content'],
      );
      const parsed = extractJsonObject(choiceText ?? pickString(raw, ['text', 'content', 'reply']) ?? '') ?? rawRec;
      const arr = Array.isArray(parsed.lines) ? parsed.lines : [];
      const cleanLines: AmbientVoiceLine[] = arr.flatMap((entry) => {
        if (!entry || typeof entry !== 'object') return [];
        const r = entry as Record<string, unknown>;
        const langCandidate = typeof r.lang === 'string' && SUPPORTED_VOICE_LANG_SET.has(r.lang.trim())
          ? (r.lang.trim() as LangCode) : undefined;
        const npc = typeof r.npc === 'string' && r.npc.trim() ? r.npc.trim().slice(0, 40) : 'Fellow Passenger';
        const text = typeof r.text === 'string' ? r.text.trim() : '';
        if (!langCandidate || !isPureNativeSnippet(text, langCandidate)) return [];
        return [{ lang: langCandidate, npc, text }];
      }).slice(0, 6);
      if (cleanLines.length < 2) {
        throw new Error(`ambient_voices: only ${cleanLines.length} valid pure native-script lines`);
      }
      const credits = live
        ? charge('llm105b', reportedCredits(raw) ?? estimateCredits.llm105b(`${system}\n${user}`, cleanLines.map((l) => l.text).join(' ')))
        : 0;
      recordSuccess();
      result = {
        lines: cleanLines,
        cached: false,
        source: live ? 'live' : 'mock',
        creditsSpent: round6(credits),
        modelUsed: live ? model : 'seed-mock',
      };
    } catch (err) {
      recordLatency('llm105b', Date.now() - t0);
      recordFailure();
      if (live) {
        throw err instanceof LiveCallFailedError
          ? err
          : new LiveCallFailedError(`ambient_voices failed: ${redact(err instanceof Error ? err.message : String(err))}`);
      }
    }
  }

  if (!result) {
    result = {
      lines: mockAmbientVoices(req),
      cached: false,
      source: 'mock',
      creditsSpent: 0,
      modelUsed: 'seed-mock',
    };
  }

  ambientVoiceCache.set(key, { value: result, expiresAt: Date.now() + AMBIENT_VOICES_CACHE_TTL_MS });
  if (ambientVoiceCache.size > AMBIENT_VOICES_CACHE_MAX) {
    const oldest = ambientVoiceCache.keys().next().value;
    if (oldest) ambientVoiceCache.delete(oldest);
  }
  return result;
}

/* ----------------------------------------------------- Khidki Mode AI */
export interface KhidkiExplainRequest {
  lang: LangCode;
  word: string;
  rom?: string;
  gloss?: string;
  songTitle?: string;
  sessionId?: string;
}
export interface KhidkiExplainResponse {
  culturalNote: string;
  exampleNative: string;
  exampleRom: string;
  exampleGloss: string;
  cached: boolean;
  source: TurnSource;
  creditsSpent: number;
  modelUsed?: string;
}
export interface KhidkiVerseRequest {
  lang: LangCode;
  songTitle?: string;
  learnedWords?: string[];
  companionName?: string;
  question?: string;
  sessionId?: string;
}
export interface KhidkiVerseResponse {
  replyText: string;
  verseNative: string;
  verseRom: string;
  verseGloss: string;
  source: TurnSource;
  creditsSpent: number;
  modelUsed?: string;
}

const khidkiExplainCache = new Map<string, { value: KhidkiExplainResponse; expiresAt: number }>();

export async function explainKhidkiWord(input: KhidkiExplainRequest): Promise<KhidkiExplainResponse> {
  const word = String(input.word ?? '').trim().slice(0, 64);
  const rom = String(input.rom ?? '').trim().slice(0, 64);
  const gloss = String(input.gloss ?? '').trim().slice(0, 120);
  const songTitle = String(input.songTitle ?? '').trim().slice(0, 80);
  const mode = getSarvamMode();
  const live = mode === 'live';
  const key = shaKey('khd', `${mode}|${input.lang}|${word}`);
  const hit = khidkiExplainCache.get(key);
  if (hit && hit.expiresAt > Date.now() && (live === (hit.value.source === 'live'))) {
    return { ...hit.value, cached: true, creditsSpent: 0 };
  }

  let out: KhidkiExplainResponse | null = null;
  if (live && !breakerOpen() && !capExceeded(0.08)) {
    const model = env('SARVAM_CHAT_MODEL') ?? env('SARVAM_LLM_MODEL') ?? 'sarvam-105b-conversations';
    const system = [
      'You are Sarvi, a warm Indian cultural language mentor sitting beside a train window.',
      `Explain the ${input.lang} lyric word "${word}" (${rom}, "${gloss}") from the train song "${songTitle}".`,
      'Return STRICT JSON ONLY: {"culturalNote":"1 vivid culturally rich sentence in clear English (max 28 words)","exampleNative":"short natural daily sentence in native script using the word","exampleRom":"romanized","exampleGloss":"short English meaning"}',
      'Keep it joyful, authentic, zero politics, zero copyrighted lyrics.',
    ].join('\n');
    const t0 = Date.now();
    try {
      const raw = await withTimeout(sarvamPostJson('/v2/chat/completions', {
        model, temperature: 0.72, max_tokens: 260,
        response_format: { type: 'json_object' },
        messages: [{ role: 'system', content: system }, { role: 'user', content: `Explain "${word}" for Amit.` }],
      }, { timeoutMs: TIMEOUTS.llm105b }), TIMEOUTS.llm105b, 'llm105b-khidki-explain');
      recordLatency('llm105b', Date.now() - t0);
      const rawRec = asRecord(raw);
      const content = pickString(
        asRecord(Array.isArray(rawRec.choices) ? asRecord(rawRec.choices[0]).message : undefined),
        ['content'],
      );
      const parsed = extractJsonObject(content ?? pickString(raw, ['text', 'content', 'reply']) ?? '') ?? rawRec;
      const culturalNote = pickString(parsed, ['culturalNote']) ?? '';
      const exampleNative = pickString(parsed, ['exampleNative']) ?? word;
      if (!culturalNote) throw new Error('khidki_explain empty');
      const credits = charge('llm105b', reportedCredits(raw) ?? estimateCredits.llm105b(system, culturalNote + exampleNative));
      recordSuccess();
      out = {
        culturalNote: culturalNote.slice(0, 260),
        exampleNative: exampleNative.slice(0, 140),
        exampleRom: (pickString(parsed, ['exampleRom']) ?? rom).slice(0, 140),
        exampleGloss: (pickString(parsed, ['exampleGloss']) ?? gloss).slice(0, 140),
        cached: false,
        source: 'live',
        creditsSpent: round6(credits),
        modelUsed: model,
      };
    } catch (err) {
      recordLatency('llm105b', Date.now() - t0);
      recordFailure();
      if (live) {
        throw err instanceof LiveCallFailedError
          ? err
          : new LiveCallFailedError(`khidki_explain failed: ${redact(err instanceof Error ? err.message : String(err))}`);
      }
    }
  }

  if (!out) {
    out = {
      culturalNote: `"${rom || word}" carries real everyday Indian train warmth — try weaving it naturally when talking to your coach companion!`,
      exampleNative: word,
      exampleRom: rom || word,
      exampleGloss: gloss || 'Heard right outside the window',
      cached: false,
      source: 'mock',
      creditsSpent: 0,
      modelUsed: 'seed-mock',
    };
  }
  khidkiExplainCache.set(key, { value: out, expiresAt: Date.now() + 30 * 60_000 });
  if (khidkiExplainCache.size > 160) {
    const oldest = khidkiExplainCache.keys().next().value;
    if (oldest) khidkiExplainCache.delete(oldest);
  }
  return out;
}

export async function generateKhidkiVerse(input: KhidkiVerseRequest): Promise<KhidkiVerseResponse> {
  const songTitle = String(input.songTitle ?? '').trim().slice(0, 80);
  const companion = String(input.companionName ?? 'Coach Friend').trim().slice(0, 48);
  const words = (Array.isArray(input.learnedWords) ? input.learnedWords : []).map((w) => String(w).slice(0, 32)).slice(0, 6);
  const question = String(input.question ?? '').trim().slice(0, 220);
  const live = getSarvamMode() === 'live';

  if (live && !breakerOpen() && !capExceeded(0.1)) {
    const model = env('SARVAM_CHAT_MODEL') ?? env('SARVAM_LLM_MODEL') ?? 'sarvam-105b-conversations';
    const system = [
      `You are ${companion}, a warm, funny Indian train companion sharing the window song "${songTitle}" (${input.lang}).`,
      question
        ? `Answer Amit's question warmly in 1-2 short conversational sentences, AND craft a playful 2-line poetic couplet (shayari/couplet) in native script of ${input.lang}.`
        : `Celebrate the words Amit just learned (${words.join(', ') || 'window magic'}) by composing a joyful 2-line original train couplet in native script of ${input.lang}.`,
      'Return STRICT JSON ONLY: {"replyText":"warm 1-2 sentence English reply mentioning culture","verseNative":"2-line original couplet in native script","verseRom":"romanized","verseGloss":"English meaning"}',
      'Zero politics, zero copyrighted lyrics.',
    ].join('\n');
    const user = question || `Write Amit a custom 2-line ${input.lang} window verse using: ${words.join(', ') || songTitle}`;
    const t0 = Date.now();
    try {
      const raw = await withTimeout(sarvamPostJson('/v2/chat/completions', {
        model, temperature: 0.85, max_tokens: 340,
        response_format: { type: 'json_object' },
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      }, { timeoutMs: TIMEOUTS.llm105b }), TIMEOUTS.llm105b, 'llm105b-khidki-verse');
      recordLatency('llm105b', Date.now() - t0);
      const rawRec = asRecord(raw);
      const content = pickString(
        asRecord(Array.isArray(rawRec.choices) ? asRecord(rawRec.choices[0]).message : undefined),
        ['content'],
      );
      const parsed = extractJsonObject(content ?? pickString(raw, ['text', 'content', 'reply']) ?? '') ?? rawRec;
      const verseNative = pickString(parsed, ['verseNative']) ?? '';
      const replyText = pickString(parsed, ['replyText']) ?? `${companion} smiles out the window!`;
      if (!verseNative) throw new Error('khidki_verse empty');
      const credits = charge('llm105b', reportedCredits(raw) ?? estimateCredits.llm105b(`${system}\n${user}`, replyText + verseNative));
      recordSuccess();
      return {
        replyText: replyText.slice(0, 320),
        verseNative: verseNative.slice(0, 260),
        verseRom: (pickString(parsed, ['verseRom']) ?? '').slice(0, 260),
        verseGloss: (pickString(parsed, ['verseGloss']) ?? '').slice(0, 260),
        source: 'live',
        creditsSpent: round6(credits),
        modelUsed: model,
      };
    } catch (err) {
      recordLatency('llm105b', Date.now() - t0);
      recordFailure();
      if (live) {
        throw err instanceof LiveCallFailedError
          ? err
          : new LiveCallFailedError(`khidki_verse failed: ${redact(err instanceof Error ? err.message : String(err))}`);
      }
    }
  }

  return {
    replyText: question
      ? `${companion} grins warmly: "${songTitle}" is pure Indian window nostalgia — connect your Sarvam API key for a live 105B cultural deep-dive!`
      : `${companion} hums a custom verse for Amit — enter a live Sarvam key to compose real-time ${input.lang} shayari!`,
    verseNative: words[0] ? `${words[0]} · ${songTitle}` : songTitle || 'Swarna Vana Express',
    verseRom: words.length ? `Amit's words: ${words.join(' · ')}` : 'Click-clack echoes across the window glass',
    verseGloss: 'Preview mode — connect your Sarvam key for live custom verses & voice!',
    source: 'mock',
    creditsSpent: 0,
    modelUsed: 'seed-mock',
  };
}

/* ----------------------------------------------------------------- health */
export interface OrchestratorHealth {
  ok: true;
  mode: SarvamMode;
  /** UI "Live Sarvam" indicator: true only when live mode + key. */
  live: boolean;
  requestedMode: SarvamMode;
  keyPresent: boolean;
  hasServerKey: boolean;
  requireKey: boolean;
  adapterLoaded: boolean;
  circuitBreakerOpen: boolean;
  ambientCacheSize: number;
  ambientVoiceCacheSize: number;
  speakCacheSize: number;
  eventCacheSize: number;
  spend: SpendLedger;
  caps: { session: number; daily: number };
}
export async function getHealth(): Promise<OrchestratorHealth> {
  const adapter = await loadAdapter();
  return {
    ok: true,
    mode: getSarvamMode(),
    live: getSarvamMode() === 'live',
    requestedMode: getRequestedMode(),
    keyPresent: !!getActiveApiKey(),
    hasServerKey: hasServerApiKey(),
    requireKey: env('SARVAM_REQUIRE_KEY')?.toLowerCase() === 'true',
    adapterLoaded: !!adapter,
    circuitBreakerOpen: breakerOpen(),
    ambientCacheSize: ambientCache.size,
    ambientVoiceCacheSize: ambientVoiceCache.size,
    speakCacheSize: speakCache.size,
    eventCacheSize: eventCache.size,
    spend: getSpendLedger(),
    caps: caps(),
  };
}
