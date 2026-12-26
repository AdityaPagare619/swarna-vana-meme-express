// Swarna Vana Express — staged streaming turn pipeline (Amendment 3).
//
// One player turn as an async generator of typed events, replacing the
// serial "wait for everything, return one JSON" shape (docs/LATENCY.md
// problem 1: Prism's reaction was computed early but delivered last):
//
//   Prism reaction ──► first event out (~50 ms target; heuristic stands
//   │                  in if Prism misses the deadline, Prism confirms
//   │                  with a second reaction event when it lands)
//   ├─ Sarvam-105B tokens (SSE) ─► sentence chunker ─┬─► Bulbul TTS queue
//   │                                                │    (audio chunks,
//   │                                                │     sentence order)
//   │                                                └─► Mayura gloss
//   │                                                     (parallel, never
//   │                                                      blocks audio)
//   └─ meta tail (phonetic / gloss / intent / quest) ─► turn.completed
//
// All four stages start together; nothing waits for a stage it does not
// need. A bounded event channel gives real backpressure: a slow consumer
// blocks producers, a full TTS queue pauses token consumption, so a
// stalled client stops upstream generation instead of buffering a turn.
//
// NO FAKE (amendment law): mock events are labelled source:'mock' with
// their deterministic scheduled delays attached; live mode is env-gated
// (SARVAM_MODE=live + SARVAM_API_KEY) and a live failure is a typed error
// event — seed dialogue is never dressed as a live reply. Degradable
// stages (Prism / Bulbul / Mayura) fail as non-fatal error events and the
// turn continues honestly (heuristic reaction, text without voice, no
// gloss); the 105B leg is fatal because there is no reply without it.
//
// Live shapes follow docs/SARVAM_RESEARCH.md (26 Dec 2026): Prism
// POST /v2/systemone (one multi-question call), 105B-Conversations
// POST /v2/chat/completions with SSE, Bulbul POST /text-to-speech/stream
// (chunked audio; WS variant behind SARVAM_BULBUL_TRANSPORT=ws), Mayura
// POST /translate. Fields the research marks UNVERIFIED are flagged at
// their call sites — resolve them in the capped smoke run, not by faith.
//
// Credit guard: this module does not spend around guard.ts. Callers plug
// the guard in via `authorize(stage, estimatedInr)` (throw to refuse a
// stage before it bills) and `onSpend(stage, estimatedInr)`; adapters are
// injectable so a guard-wrapped transport can replace the built-in fetch
// adapters wholesale. Until the coordinator wires that, do not expose
// live streaming on a public route. See docs/STREAMING.md.

import { COACHES } from '../shared/contracts.js';
import type { CoachId, LangCode, TurnRequest } from '../shared/contracts.js';
import { assertNativeScript } from './sarvam/bulbul.js';
import { SEED_PHRASES, guessIntent, hashString, mockAudioBase64, seedReply } from './sarvam/mock.js';

/* ------------------------------------------------------------- public types */

export type StreamMode = 'mock' | 'live';
export type StreamStage = 'prism' | 'llm' | 'bulbul' | 'mayura' | 'pipeline';
export type StreamSource = 'mock' | 'live' | 'heuristic';
export type Reaction = 'nod' | 'laugh' | 'lean' | 'surprise' | 'warm';

export interface StreamErrorInfo {
  stage: StreamStage;
  /** Machine code: live_not_configured | cancelled | stage_timeout |
   *  http_<status> | llm_empty | llm_contract | meta_missing |
   *  native_script | invalid_request | stage_failed. */
  code: string;
  message: string;
  retryable: boolean;
  /** Fatal = no reply will follow; non-fatal = that leg degraded. */
  fatal: boolean;
  status?: number;
  retryAfterMs?: number;
}

export class StreamStageError extends Error {
  readonly info: StreamErrorInfo;
  constructor(info: StreamErrorInfo) {
    super(info.message);
    this.name = 'StreamStageError';
    this.info = info;
  }
}

export interface TurnTimings {
  /** Consumer-visible latencies (when the event was yielded). */
  reactionMs?: number;
  firstTokenMs?: number;
  firstSentenceMs?: number;
  firstAudioMs?: number;
  firstGlossMs?: number;
  /** Stage durations (producer side). */
  prismMs?: number;
  llmTtftMs?: number;
  llmTotalMs?: number;
  bulbulTtfaMs?: number;
  mayuraMs?: number;
  totalMs: number;
}

interface EventBase {
  /** Monotonic per turn, in yield order. */
  seq: number;
  /** Milliseconds since turn start, at yield time. */
  tMs: number;
  turnId: string;
}

export type StreamEvent = EventBase & (
  | { type: 'turn.started'; mode: StreamMode; lang: LangCode; coach: CoachId; npc: string }
  | { type: 'reaction'; reaction: Reaction; intent: string; politeness: number;
      masteredWord?: string; source: StreamSource;
      /** True = heuristic stand-in; a confirming reaction event follows. */
      provisional: boolean; scheduledDelayMs?: number }
  | { type: 'token'; index: number; text: string; source: 'mock' | 'live';
      scheduledDelayMs?: number }
  | { type: 'sentence'; index: number; text: string }
  | { type: 'audio.chunk'; sentenceIndex: number; chunkIndex: number;
      codec: string; sampleRate?: number; audioBase64: string;
      /** Last chunk of this sentence. */
      final: boolean; source: 'mock' | 'live'; scheduledDelayMs?: number }
  | { type: 'gloss'; sentenceIndex: number; text: string; gloss: string;
      source: 'mock' | 'live'; scheduledDelayMs?: number }
  | { type: 'meta'; phonetic?: string; gloss?: string; intent?: string;
      masteredWord?: string; questProgress?: string; reaction?: Reaction }
  | { type: 'error'; error: StreamErrorInfo }
  | { type: 'turn.completed'; source: 'mock' | 'live'; npcNative: string;
      npcPhonetic: string; npcGloss: string; intent: string; politeness: number;
      reaction: Reaction; masteredWord?: string; questProgress?: string;
      /** Estimate only (research pricing); mock is always 0. */
      creditsEstimateInr: number;
      counts: { tokens: number; sentences: number; audioChunks: number; glosses: number };
      timings: TurnTimings; channelHighWater: number }
);

/* --------------------------------------------------------- adapter contracts
 * One interface per stage, mock and live behind the same shape. Inject
 * `adapters` to wrap the guard, a test double, or a future transport
 * (e.g. Saaras-partial-triggered Prism) without touching the pipeline. */

export interface PrismVerdict {
  intent: string;
  /** 0–1. */
  politeness: number;
  reaction: Reaction;
  masteredWord?: string;
  confidence?: number;
  scheduledDelayMs?: number;
}
export interface PrismAdapterInput {
  text: string; lang: LangCode; coach: CoachId; clippedWords: string[];
  sessionId?: string; signal: AbortSignal;
}
export type PrismAdapter = (input: PrismAdapterInput) => Promise<PrismVerdict>;

export interface LlmToken { text: string; scheduledDelayMs?: number }
export interface LlmAdapterInput {
  request: TurnRequest; sessionId?: string; signal: AbortSignal;
}
export type LlmAdapter = (input: LlmAdapterInput) => AsyncIterable<string | LlmToken>;

export interface BulbulChunk {
  bytes: Uint8Array; codec: string; sampleRate?: number; scheduledDelayMs?: number;
}
export interface BulbulAdapterInput {
  text: string; lang: LangCode; speaker?: string; pace: number; pitch: number;
  temperature?: number; dictId?: string; sessionId?: string; signal: AbortSignal;
}
export type BulbulAdapter = (input: BulbulAdapterInput) => AsyncIterable<BulbulChunk>;

export interface MayuraAdapterInput {
  text: string; lang: LangCode; sessionId?: string; signal: AbortSignal;
}
export interface MayuraResult { gloss: string; scheduledDelayMs?: number }
export type MayuraAdapter = (input: MayuraAdapterInput) => Promise<MayuraResult>;

export interface LiveAdapters {
  prism: PrismAdapter; llm: LlmAdapter; bulbul: BulbulAdapter; mayura: MayuraAdapter;
}

export interface StreamingTurnOptions {
  /** Default: live iff SARVAM_MODE=live, else mock. Explicit 'live'
   *  without a key (and without fully injected adapters) is a typed
   *  error event, never a silent mock. */
  mode?: StreamMode;
  /** Caller cancellation (walk-away / superseding turn). Aborting yields
   *  a typed `cancelled` error event, then the generator returns.
   *  Breaking out of `for await` cancels upstream stages too. */
  signal?: AbortSignal;
  sessionId?: string;
  /** Bulbul persona speaker id (casting table lives with content lane). */
  speaker?: string;
  pace?: number;        // default: coach pace from contracts
  pitch?: number;       // clamped to Bulbul's real −0.5…0.5 (research B6)
  temperature?: number; // Bulbul 0.01–1.0, per-NPC temperament dial
  dictId?: string;      // pronunciation dictionary (research §2.3)
  /** Fire Prism on a partial transcript (Saaras realtime) instead of the
   *  final playerText. The 105B still sees the final text. */
  prismText?: string;
  /** Reaction must be visible by this deadline or the heuristic stands
   *  in provisionally. Default 350 ms (Prism target ~50 ms, p95 ≤800). */
  reactionDeadlineMs?: number;
  /** Bounded event channel capacity — the backpressure knob. Default 24. */
  channelCapacity?: number;
  /** Sentences allowed to wait for TTS before token consumption pauses. */
  ttsQueueCapacity?: number;
  glossConcurrency?: number;
  /** Mock only: 1 = realistic stage timings, 0 = instant (scheduled
   *  delays are still reported on events). Tests use 0. */
  mockSpeed?: number;
  mockSeed?: string;
  adapters?: Partial<LiveAdapters>;
  /** Credit-guard hook: called before each live stage with its INR
   *  estimate; throw to refuse that stage (degrades or fails per stage). */
  authorize?: (stage: StreamStage, estimatedInr: number) => void | Promise<void>;
  onSpend?: (stage: StreamStage, estimatedInr: number) => void;
  timeoutsMs?: Partial<Record<'prism' | 'llm' | 'bulbul' | 'mayura', number>>;
  now?: () => number;
  latencyTracker?: LatencyTracker;
}

/* ------------------------------------------------------ latency instrumentation */

export interface StageLatency {
  count: number; lastMs: number; meanMs: number;
  p50Ms: number; p95Ms: number; maxMs: number;
}

/** Per-stage ring-buffer latency counters with nearest-rank p50/p95.
 *  One global instance (`streamingLatency`) accumulates across turns so a
 *  health endpoint can report real percentiles once live; mock samples
 *  are recorded under `mock.*` stages and never pollute live numbers. */
export class LatencyTracker {
  private samples = new Map<string, number[]>();
  constructor(private capacity = 256) {}
  record(stage: string, ms: number): void {
    if (!Number.isFinite(ms) || ms < 0) return;
    const ring = this.samples.get(stage) ?? [];
    ring.push(ms);
    if (ring.length > this.capacity) ring.splice(0, ring.length - this.capacity);
    this.samples.set(stage, ring);
  }
  snapshot(): Record<string, StageLatency> {
    const out: Record<string, StageLatency> = {};
    for (const [stage, ring] of this.samples) {
      const sorted = [...ring].sort((a, b) => a - b);
      const pct = (p: number): number =>
        sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1))] ?? 0;
      out[stage] = {
        count: ring.length,
        lastMs: Math.round(ring[ring.length - 1] ?? 0),
        meanMs: Math.round(ring.reduce((a, b) => a + b, 0) / ring.length),
        p50Ms: Math.round(pct(50)),
        p95Ms: Math.round(pct(95)),
        maxMs: Math.round(sorted[sorted.length - 1] ?? 0),
      };
    }
    return out;
  }
  reset(): void { this.samples.clear(); }
}
export const streamingLatency = new LatencyTracker();

/* ------------------------------------------------------------ bounded channel */

/** Bounded async channel: push() blocks while full (backpressure),
 *  pull() resolves undefined once closed and drained. abort() rejects
 *  every waiter so cancellation can never deadlock a producer. */
export class BoundedChannel<T> {
  private items: T[] = [];
  private pullers: Array<(v: T | undefined) => void> = [];
  private pushers: Array<{ item: T; resolve: () => void; reject: (e: Error) => void }> = [];
  private closed = false;
  private failure: Error | undefined;
  highWater = 0;
  constructor(private capacity = 24) {
    if (!Number.isFinite(capacity) || capacity < 1) throw new Error('channel capacity must be ≥1');
  }
  get size(): number { return this.items.length; }
  async push(item: T): Promise<void> {
    if (this.failure) throw this.failure;
    if (this.closed) throw new Error('push on closed channel');
    const puller = this.pullers.shift();
    if (puller) { puller(item); return; }
    if (this.items.length < this.capacity) {
      this.items.push(item);
      this.highWater = Math.max(this.highWater, this.items.length);
      return;
    }
    await new Promise<void>((resolve, reject) => {
      this.pushers.push({ item, resolve, reject });
    });
  }
  async pull(): Promise<T | undefined> {
    const item = this.items.shift();
    if (item !== undefined) {
      const pusher = this.pushers.shift();
      if (pusher) { this.items.push(pusher.item); pusher.resolve(); }
      return item;
    }
    if (this.closed || this.failure) return undefined;
    return new Promise<T | undefined>((resolve) => { this.pullers.push(resolve); });
  }
  close(): void {
    if (this.closed) return;
    this.closed = true;
    for (const puller of this.pullers.splice(0)) puller(undefined);
  }
  abort(err: Error): void {
    if (this.failure) return;
    this.failure = err;
    for (const pusher of this.pushers.splice(0)) pusher.reject(err);
    for (const puller of this.pullers.splice(0)) puller(undefined);
  }
}

/* ------------------------------------------------------------ sentence chunker */

const SENTENCE_END = new Set(['.', '!', '?', '।', '॥', '…']);
const ABBREV = new Set(['mr', 'mrs', 'ms', 'dr', 'rs', 'st', 'approx', 'no', 'platform no']);

/** Buffers streamed tokens into speakable sentences. Bulbul prosody comes
 *  from punctuation (research §2.1): chunk on sentence boundaries, never
 *  mid-sentence — but force a clause split past `maxChars` so one runaway
 *  sentence cannot stall first audio or breach Mayura's 1,000-char cap. */
export class SentenceChunker {
  private buffer = '';
  constructor(private minChars = 10, private maxChars = 220) {}
  push(text: string): string[] {
    this.buffer += text;
    const out: string[] = [];
    for (;;) {
      const sentence = this.extract();
      if (sentence === undefined) break;
      out.push(sentence);
    }
    return out;
  }
  flush(): string[] {
    const rest = this.buffer.trim();
    this.buffer = '';
    return rest ? [rest] : [];
  }
  private extract(): string | undefined {
    const buf = this.buffer;
    for (let i = 0; i < buf.length; i++) {
      const ch = buf[i] as string;
      if (ch === '\n') {
        const head = buf.slice(0, i).trim();
        if (head.length >= this.minChars) { this.buffer = buf.slice(i + 1); return head; }
        continue;
      }
      if (!SENTENCE_END.has(ch)) continue;
      // Boundary only counts once the next character is known whitespace
      // (or a closing quote then whitespace) — a token may end mid-number
      // ("platform 4." + "5") or mid-ellipsis.
      let j = i + 1;
      while (j < buf.length && (buf[j] === '"' || buf[j] === "'" || buf[j] === ')')) j++;
      if (j >= buf.length) break; // wait for more input; flush() decides
      if (!/\s/.test(buf[j] as string)) continue;
      if (ch === '.') {
        const word = (buf.slice(0, i).match(/([\p{L}]+)$/u)?.[1] ?? '').toLowerCase();
        if (ABBREV.has(word)) continue;
        if (/\d$/.test(buf.slice(0, i)) && /^\s*\d/.test(buf.slice(j))) continue;
      }
      const head = buf.slice(0, j).trim();
      if (head.length < this.minChars && buf.length - j > 0) continue; // merge short fragment
      this.buffer = buf.slice(j).replace(/^\s+/, '');
      return head;
    }
    if (buf.length > this.maxChars) {
      const window = buf.slice(0, this.maxChars);
      const clause = Math.max(window.lastIndexOf(','), window.lastIndexOf(';'),
        window.lastIndexOf('—'), window.lastIndexOf(' - '));
      const cut = clause > 80 ? clause + 1 : window.lastIndexOf(' ');
      if (cut > 80) {
        const head = buf.slice(0, cut).trim();
        this.buffer = buf.slice(cut).replace(/^\s+/, '');
        return head;
      }
    }
    return undefined;
  }
}
export function splitSentences(text: string): string[] {
  const chunker = new SentenceChunker(1);
  return [...chunker.push(text), ...chunker.flush()];
}

/* ------------------------------------------------------------------ utilities */

const env = (k: string): string | undefined => {
  const v = (globalThis as { process?: { env?: Record<string, string | undefined> } })
    .process?.env?.[k];
  return v && v.trim() ? v.trim() : undefined;
};
const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));
const abortError = (): Error => {
  const e = new Error('aborted'); e.name = 'AbortError'; return e;
};
const isAbort = (err: unknown): boolean =>
  err instanceof Error && err.name === 'AbortError';

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  if (ms <= 0) return signal.aborted ? Promise.reject(abortError()) : Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { cleanup(); resolve(); }, ms);
    const onAbort = (): void => { cleanup(); reject(abortError()); };
    const cleanup = (): void => {
      clearTimeout(timer);
      signal.removeEventListener('abort', onAbort);
    };
    if (signal.aborted) { onAbort(); return; }
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

/** Child controller linked to a parent signal plus a stage timeout. */
function stageSignal(parent: AbortSignal, timeoutMs: number): {
  signal: AbortSignal; timedOut: () => boolean; cleanup: () => void;
} {
  const ctrl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; ctrl.abort(); }, timeoutMs);
  const onParent = (): void => ctrl.abort();
  if (parent.aborted) ctrl.abort();
  else parent.addEventListener('abort', onParent, { once: true });
  return {
    signal: ctrl.signal,
    timedOut: () => timedOut,
    cleanup: () => { clearTimeout(timer); parent.removeEventListener('abort', onParent); },
  };
}

function toStageError(err: unknown, stage: StreamStage, fatal: boolean,
                      opts: { timedOut?: boolean; timeoutMs?: number } = {}): StreamErrorInfo {
  if (err instanceof StreamStageError) return { ...err.info, fatal };
  if (opts.timedOut) return {
    stage, code: 'stage_timeout', fatal, retryable: true,
    message: `${stage} timed out after ${opts.timeoutMs ?? '?'}ms`,
  };
  const message = err instanceof Error ? err.message : String(err);
  return { stage, code: 'stage_failed', message: message.slice(0, 300), retryable: true, fatal };
}

/** Deterministic PRNG (mulberry32) — same seed, same mock schedule. */
function rng(seed: string): () => number {
  let a = hashString(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const between = (rand: () => number, lo: number, hi: number): number =>
  Math.round(lo + rand() * (hi - lo));

function bytesToBase64(bytes: Uint8Array): string {
  const buf = (globalThis as { Buffer?: typeof Buffer }).Buffer;
  if (buf) return buf.from(bytes).toString('base64');
  let bin = '';
  for (let i = 0; i < bytes.length; i += 8192)
    bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(bin);
}
function base64ToBytes(b64: string): Uint8Array {
  const buf = (globalThis as { Buffer?: typeof Buffer }).Buffer;
  if (buf) return new Uint8Array(buf.from(b64, 'base64'));
  const bin = atob(b64);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/** Research pricing (₹): Prism ₹4/1M in, 105B ₹10 in / ₹25 out per 1M
 *  (introductory, ends Dec 2026), Bulbul + Mayura ₹2/1K chars. */
const estimateInr = {
  prism: (chars: number): number => (Math.max(1, chars / 4) * 4) / 1e6,
  llm: (inChars: number, outChars = 240): number =>
    ((inChars / 4) * 10 + (outChars / 4) * 25) / 1e6,
  chars: (chars: number): number => (chars * 2) / 1000,
};
const round6 = (n: number): number => Math.round(n * 1e6) / 1e6;

/** Local heuristic reaction — the provisional stand-in while Prism is in
 *  flight, and the mock verdict's reaction. Always labelled heuristic /
 *  mock, never passed off as a Prism decision. */
export function heuristicReaction(text: string, clippedWords: string[] = []): Reaction {
  const t = text.toLowerCase();
  if (/\b(haha+|lol|joke|funny)\b/.test(t)) return 'laugh';
  if (clippedWords.some((w) => w.trim() && t.includes(w.trim().toLowerCase()))) return 'laugh';
  if (/\b(wow|really|arre|achha|oh!|seriously)\b/.test(t)) return 'surprise';
  if (/\b(thank|thanks|hello|hi|namaste|namaskar|vanakkam|shukriya|dhanyavad|nandri)\b/.test(t)) return 'nod';
  if (t.includes('?')) return 'lean';
  return 'warm';
}
function reactionFromVerdict(intent: string, politeness: number, masteredWord?: string): Reaction {
  if (masteredWord) return 'laugh';
  if (intent === 'thank' || intent === 'greet' || politeness >= 0.8) return 'nod';
  if (intent === 'ask-where' || intent === 'time' || intent === 'chat') return 'lean';
  if (politeness <= 0.3) return 'warm';
  return 'warm';
}

/* ------------------------------------------------------------- mock adapters
 * Deterministic: same request + seed ⇒ same event sequence and same
 * scheduled-delay schedule (wall-clock jitter aside). Delays mimic the
 * LATENCY.md live targets so the UI rehearses real pacing keyless:
 * Prism ~50 ms, 105B TTFT ~0.8 s then ~30 ms/token, Bulbul TTFA ~0.4 s
 * per sentence, Mayura ~0.5 s. Every mock event says source:'mock'. */

export interface MockTimingProfile {
  prismMs: [number, number]; llmTtftMs: [number, number];
  llmTokenMs: [number, number]; bulbulTtfaMs: [number, number];
  bulbulChunkMs: [number, number]; mayuraMs: [number, number];
}
export const MOCK_TIMINGS: MockTimingProfile = {
  prismMs: [38, 62], llmTtftMs: [650, 950], llmTokenMs: [18, 42],
  bulbulTtfaMs: [280, 520], bulbulChunkMs: [90, 140], mayuraMs: [320, 650],
};

interface MockContext { seed: string; speed: number; timings: MockTimingProfile }
const mockWait = (ctx: MockContext, scheduledMs: number, signal: AbortSignal): Promise<void> =>
  sleep(Math.round(scheduledMs * ctx.speed), signal);

function mockAdapters(ctx: MockContext): LiveAdapters {
  const prism: PrismAdapter = async (input) => {
    const rand = rng(`${ctx.seed}:prism`);
    const scheduledDelayMs = between(rand, ...ctx.timings.prismMs);
    await mockWait(ctx, scheduledDelayMs, input.signal);
    const intent = guessIntent(input.text);
    const lower = input.text.toLowerCase();
    const masteredWord = input.clippedWords.find(
      (w) => w.trim() && lower.includes(w.trim().toLowerCase()));
    const polite = /(please|thank|धन्यवाद|ಧನ್ಯವಾದ|நன்றி|shukriya|kripya|dayavittu|namaste|namaskar|vanakkam)/i
      .test(input.text);
    const politeness = polite ? 0.85 : input.text.trim().split(/\s+/).length >= 4 ? 0.6 : 0.45;
    return {
      intent, politeness, masteredWord, confidence: 0.8, scheduledDelayMs,
      reaction: masteredWord ? 'laugh' : reactionFromVerdict(intent, politeness, masteredWord),
    };
  };

  const llm: LlmAdapter = async function* (input) {
    const req = input.request;
    const rand = rng(`${ctx.seed}:llm`);
    const intent = req.playerText.trim() ? guessIntent(req.playerText) : 'greet';
    const primary = seedReply(req.lang, intent, req.playerText);
    const secondaryIntent = intent === 'order' ? 'thank' : intent === 'thank' ? 'greet' : 'order';
    const secondary = seedReply(req.lang, secondaryIntent, req.playerText);
    const ender = (s: string): string => (/[.!?।॥…]$/.test(s.trim()) ? s.trim() : `${s.trim()}।`);
    const native = `${ender(primary.native)} ${ender(secondary.native)}`;
    const lower = req.playerText.toLowerCase();
    const masteredWord = req.clippedWords.find(
      (w) => w.trim() && lower.includes(w.trim().toLowerCase()));
    const meta = {
      phonetic: `${primary.phonetic}. ${secondary.phonetic}.`,
      gloss: `${primary.gloss}. ${secondary.gloss}.`,
      intent, ...(masteredWord ? { masteredWord } : {}),
    };
    const full = `${native}\n${META_MARKER}\n${JSON.stringify(meta)}`;
    // Word-ish tokens, whitespace attached to the following word like SSE.
    const tokens = full.match(/\s*\S+/g) ?? [full];
    let first = true;
    for (const text of tokens) {
      const scheduledDelayMs = first
        ? between(rand, ...ctx.timings.llmTtftMs)
        : between(rand, ...ctx.timings.llmTokenMs);
      first = false;
      await mockWait(ctx, scheduledDelayMs, input.signal);
      yield { text, scheduledDelayMs };
    }
  };

  const bulbul: BulbulAdapter = async function* (input) {
    const rand = rng(`${ctx.seed}:bulbul:${input.text}`);
    const wav = base64ToBytes(mockAudioBase64()); // silent mock WAV, labelled mock
    const chunks = 3;
    for (let i = 0; i < chunks; i++) {
      const scheduledDelayMs = i === 0
        ? between(rand, ...ctx.timings.bulbulTtfaMs)
        : between(rand, ...ctx.timings.bulbulChunkMs);
      await mockWait(ctx, scheduledDelayMs, input.signal);
      const from = Math.floor((wav.length * i) / chunks);
      const to = Math.floor((wav.length * (i + 1)) / chunks);
      yield { bytes: wav.subarray(from, to), codec: 'wav', sampleRate: 8000, scheduledDelayMs };
    }
  };

  const mayura: MayuraAdapter = async (input) => {
    const rand = rng(`${ctx.seed}:mayura:${input.text}`);
    const scheduledDelayMs = between(rand, ...ctx.timings.mayuraMs);
    await mockWait(ctx, scheduledDelayMs, input.signal);
    const bare = input.text.replace(/[.!?।॥…\s]+$/u, '').trim();
    for (const table of Object.values(SEED_PHRASES))
      for (const phrase of Object.values(table))
        if (phrase.native === bare) return { gloss: phrase.gloss, scheduledDelayMs };
    return { gloss: seedReply(input.lang, 'chat', input.text).gloss, scheduledDelayMs };
  };

  return { prism, llm, bulbul, mayura };
}

/* ------------------------------------------------------------- live adapters
 * Built-in fetch transports per SARVAM_RESEARCH.md. The key is read from
 * server env at call time, sent only as `api-subscription-key`, and never
 * logged or echoed. Browser never sees it: this module is server-only. */

const SARVAM_BASE = (): string => (env('SARVAM_BASE_URL') ?? 'https://api.sarvam.ai').replace(/\/$/, '');
export const STREAMING_ENDPOINTS = {
  prism: '/v2/systemone',
  llm: '/v2/chat/completions',
  bulbulStream: '/text-to-speech/stream',
  bulbulWs: 'wss://api.sarvam.ai/text-to-speech/ws',
  mayura: '/translate',
} as const;
export const STREAMING_MODELS = {
  prism: 'sarvam-prism',
  // Conversations variant: reasoning off, voice-agent tuned (research §2.6).
  llm: (): string => env('SARVAM_LLM_MODEL') ?? 'sarvam-105b-conversations',
  bulbul: 'bulbul:v4-flash',
  mayura: 'mayura:v1',
} as const;

async function sarvamFetch(path: string, body: unknown, signal: AbortSignal,
                           stage: StreamStage): Promise<Response> {
  const key = env('SARVAM_API_KEY');
  if (!key) throw new StreamStageError({
    stage, code: 'live_not_configured', retryable: false, fatal: true,
    message: 'SARVAM_API_KEY is not set (server env only)',
  });
  let res: Response;
  try {
    res = await fetch(`${SARVAM_BASE()}${path}`, {
      method: 'POST', signal,
      headers: { 'api-subscription-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch (err) {
    if (isAbort(err)) throw err;
    throw new StreamStageError({
      stage, code: 'stage_failed', retryable: true, fatal: false,
      message: `${stage} network error: ${err instanceof Error ? err.message : String(err)}`.slice(0, 300),
    });
  }
  if (!res.ok) {
    const text = (await res.text().catch(() => '')).slice(0, 300);
    const retryAfter = Number(res.headers.get('retry-after'));
    throw new StreamStageError({
      stage, code: `http_${res.status}`, status: res.status, fatal: false,
      retryable: res.status === 429 || res.status >= 500,
      ...(Number.isFinite(retryAfter) && retryAfter > 0
        ? { retryAfterMs: retryAfter * 1000 } : {}),
      message: `Sarvam ${path} -> ${res.status}: ${text}`,
    });
  }
  return res;
}

const asRecord = (v: unknown): Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {};
const asNum = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? v : undefined;
const asStr = (v: unknown): string | undefined =>
  typeof v === 'string' && v.length > 0 ? v : undefined;

/** Prism: ONE /v2/systemone call, many typed questions, state billed once
 *  (research §2.7). Exact `criteria` payload + answer envelope are
 *  UNVERIFIED in public docs — parsing is defensive (argmax over a
 *  probabilities map, several envelope spellings) and the smoke run must
 *  pin the real shape before judges see live mode. */
const livePrism: PrismAdapter = async (input) => {
  const intents = ['greet', 'ask-where', 'numbers', 'order', 'polite',
    'time', 'negotiate', 'thank', 'chat'];
  const res = await sarvamFetch(STREAMING_ENDPOINTS.prism, {
    model: STREAMING_MODELS.prism,
    state: [
      `Indian train coach ${input.coach}. Target language ${input.lang}.`,
      input.clippedWords.length
        ? `Words the player is learning: ${input.clippedWords.join(', ')}.` : '',
      `Player says: ${input.text || '(approaches silently)'}`,
    ].filter(Boolean).join('\n'),
    questions: {
      intent: {
        type: 'choice',
        instructions: 'What speech act is the player performing?',
        criteria: intents,
      },
      politeness: {
        type: 'score',
        instructions: 'How polite and warm is this utterance for an Indian train coach? Score 2 (rude) to 10 (very warm).',
        criteria: ['2', '3', '4', '5', '6', '7', '8', '9', '10'],
      },
      used_clipped_word: {
        type: 'noul',
        instructions: 'Did the player correctly use one of the words they are learning?',
        criteria: 'yes if a learning word appears used correctly',
      },
    },
  }, input.signal, 'prism');
  const json = asRecord(await res.json().catch(() => ({})));
  const answers = asRecord(json.answers ?? json.results ?? json.questions ?? json);
  const pickAnswer = (id: string): Record<string, unknown> => asRecord(answers[id]);
  const intentAns = pickAnswer('intent');
  let intent = asStr(intentAns.choice) ?? asStr(intentAns.answer) ?? asStr(intentAns.value);
  if (!intent) {
    const probs = asRecord(intentAns.probabilities ?? intentAns.scores);
    intent = Object.entries(probs)
      .sort((a, b) => (asNum(b[1]) ?? 0) - (asNum(a[1]) ?? 0))[0]?.[0];
  }
  if (!intent || !intents.includes(intent)) throw new StreamStageError({
    stage: 'prism', code: 'stage_failed', retryable: true, fatal: false,
    message: 'prism: live answer had no usable intent (shape UNVERIFIED — see STREAMING.md)',
  });
  const scoreAns = pickAnswer('politeness');
  const rawScore = asNum(scoreAns.score) ?? asNum(scoreAns.value) ?? asNum(scoreAns.answer);
  const politeness = rawScore === undefined ? 0.55
    : rawScore > 1 ? clamp((rawScore - 2) / 8, 0, 1) : clamp(rawScore, 0, 1);
  const noulAns = pickAnswer('used_clipped_word');
  const pUsed = asNum(noulAns.probability) ?? asNum(noulAns.noul) ?? asNum(noulAns.value);
  const lower = input.text.toLowerCase();
  const masteredWord = pUsed !== undefined && pUsed >= 0.5
    ? input.clippedWords.find((w) => w.trim() && lower.includes(w.trim().toLowerCase()))
    : undefined;
  return {
    intent, politeness, masteredWord,
    confidence: asNum(intentAns.confidence) ?? asNum(intentAns.probability),
    reaction: reactionFromVerdict(intent, politeness, masteredWord),
  };
};

/** The 105B streams native text FIRST (speakable sentence by sentence),
 *  then a marker line, then one JSON meta line. Streaming strict JSON
 *  (the non-streaming contract) would make every token unspeakable until
 *  the closing brace — this protocol is what makes sentence TTS possible. */
export const META_MARKER = '@@META@@';
const COACH_REGISTER: Record<CoachId, string> = {
  A1: 'polite and slow, honorific address, full sentences, gentle corrections',
  B2: 'warm family gossip, teasing familiarity, tiffin-sharing mid-speed colloquial',
  S2: 'fast sleeper-coach colloquial, hawker banter, short punchy lines, prices called kindly',
  PC: 'pantry-car chaos but kind, steam-and-clatter energy, cook slang, a hint of mystery',
  PLATFORM: '60-second platform rush, urgent and short, price-and-go',
};
export function buildStreamingPrompt(req: TurnRequest): { system: string; user: string } {
  const coach = COACHES.find((c) => c.id === req.coach);
  const system = [
    `You are ${req.npc}, a living character in coach ${req.coach} (${coach?.label ?? req.coach}) ` +
      `on an Indian train, route ${req.routeId}. You teach ${req.lang} by living it, never by lecturing.`,
    `Register for this coach: ${COACH_REGISTER[req.coach]}. Reply in 1–2 short spoken sentences.`,
    'MEMORY: the conversation so far is real. Remember names, facts, promises and jokes from it; ' +
      'refer back naturally; do not re-greet or re-ask what was already settled.',
    'FREE TEXT: the player may write/speak any language, Romanized script, code-mix, English, ' +
      'mistakes, jokes or completely off-script questions. Understand the intent, answer in ' +
      'character in the target language, gently recast the correct phrase, zero guilt. ' +
      'Never break character, never mention being an AI or a prompt.',
    req.questState ? `Quest state (the reason to talk): ${req.questState}. Advance it when earned.` : '',
    req.inventory?.length ? `Player is carrying: ${req.inventory.join(', ')}.` : '',
    req.wallet !== undefined ? `Player wallet: ₹${req.wallet}. Prices must respect it.` : '',
    req.clippedWords.length
      ? `Words the player has clipped and is learning: ${req.clippedWords.join(', ')}. ` +
        'If they use one correctly, delight in it and name it in usedClippedWord.' : '',
    req.masteredWords?.length
      ? `Words already mastered (brass-gold): ${req.masteredWords.join(', ')}. Stretch them a little (i+1).` : '',
    `OUTPUT PROTOCOL (exact): first write ONLY your spoken reply in ${req.lang} native script ` +
      `(never Romanized), 1–2 sentences. Then a newline, the line ${META_MARKER}, then one JSON line:`,
    '{"phonetic":"roman transliteration of the reply","gloss":"plain English",' +
      '"intent":"greet|ask-where|numbers|order|polite|time|negotiate|thank|chat",' +
      '"reaction":"nod|laugh|lean|surprise|warm",' +
      '"usedClippedWord":"exact clipped word used correctly, or omit",' +
      '"questProgress":"short slug if this turn advances the quest, or omit"}',
    'Nothing before the reply. Nothing after the JSON line.',
  ].filter(Boolean).join('\n');
  const transcript = (req.history ?? []).slice(-12)
    .map((h) => `${h.role === 'player' ? 'Player' : req.npc}: ${h.text}`).join('\n');
  const said = req.playerText.trim()
    ? `Player: ${req.playerText.trim()}`
    : 'Player: (approaches, smiling, says nothing yet — open warmly, remembering any history)';
  return { system, user: [transcript, said].filter(Boolean).join('\n') };
}

/** 105B SSE token stream. Parses `data:` frames across chunk boundaries;
 *  reasoning deltas (flagship model) are ignored, never spoken. */
const liveLlm: LlmAdapter = async function* (input) {
  const prompt = buildStreamingPrompt(input.request);
  const res = await sarvamFetch(STREAMING_ENDPOINTS.llm, {
    model: STREAMING_MODELS.llm(), stream: true,
    temperature: 0.6, max_tokens: 400,
    messages: [
      { role: 'system', content: prompt.system },
      { role: 'user', content: prompt.user },
    ],
  }, input.signal, 'llm');
  if (!res.body) throw new StreamStageError({
    stage: 'llm', code: 'stage_failed', retryable: true, fatal: true,
    message: 'llm: live response had no stream body',
  });
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let nl: number;
      while ((nl = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, nl).trim();
        buffer = buffer.slice(nl + 1);
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (!data || data === '[DONE]') continue;
        let json: unknown;
        try { json = JSON.parse(data); } catch { continue; }
        const choices = asRecord(json).choices;
        const first = Array.isArray(choices) ? asRecord(choices[0]) : {};
        const delta = asRecord(first.delta ?? first.message);
        const content = asStr(delta.content);
        if (content) yield content;
      }
    }
  } finally {
    reader.releaseLock();
  }
};

/** Bulbul HTTP stream: chunked raw audio, playable before completion
 *  (research §2.1). Correct field is `language_code` (B5), pitch range
 *  −0.5…0.5 (B6), model explicit or it silently routes to v3 (B7). */
const liveBulbulHttp: BulbulAdapter = async function* (input) {
  const res = await sarvamFetch(STREAMING_ENDPOINTS.bulbulStream, {
    text: input.text,
    language_code: input.lang,
    model: STREAMING_MODELS.bulbul,
    ...(input.speaker ? { speaker: input.speaker } : {}),
    pace: clamp(input.pace, 0.5, 2),
    pitch: clamp(input.pitch, -0.5, 0.5),
    ...(input.temperature !== undefined
      ? { temperature: clamp(input.temperature, 0.01, 1) } : {}),
    enable_preprocessing: true,
    output_audio_codec: 'mp3',
    speech_sample_rate: 24000,
    ...(input.dictId ? { dict_id: input.dictId } : {}),
  }, input.signal, 'bulbul');
  if (!res.body) throw new StreamStageError({
    stage: 'bulbul', code: 'stage_failed', retryable: true, fatal: false,
    message: 'bulbul: live response had no stream body',
  });
  const reader = res.body.getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value && value.length > 0)
        yield { bytes: value, codec: 'mp3', sampleRate: 24000 };
    }
  } finally {
    reader.releaseLock();
  }
};

/** Bulbul WebSocket transport (SARVAM_BULBUL_TRANSPORT=ws): one socket per
 *  sentence here; a pooled per-NPC socket is the optimisation once the
 *  wire shape is smoke-verified. Config-then-text-then-flush, completion
 *  event on, key via subprotocol (server-side only — research §4: never
 *  ship this socket to the browser, it would expose the production key).
 *  Message envelope spellings are UNVERIFIED; parsing accepts the
 *  documented-ish variants and fails typed, never silently. */
const liveBulbulWs: BulbulAdapter = async function* (input) {
  const key = env('SARVAM_API_KEY');
  if (!key) throw new StreamStageError({
    stage: 'bulbul', code: 'live_not_configured', retryable: false, fatal: false,
    message: 'SARVAM_API_KEY is not set (server env only)',
  });
  const url = `${STREAMING_ENDPOINTS.bulbulWs}?model=${STREAMING_MODELS.bulbul}&send_completion_event=true`;
  const socket = new WebSocket(url, [`api-subscription-key.${key}`]);
  const channel = new BoundedChannel<BulbulChunk>(32);
  let failure: Error | undefined;
  const fail = (err: Error): void => { failure ??= err; channel.abort(err); };
  socket.addEventListener('open', () => {
    socket.send(JSON.stringify({ type: 'config', data: {
      language_code: input.lang,
      ...(input.speaker ? { speaker: input.speaker } : {}),
      pace: clamp(input.pace, 0.5, 2), pitch: clamp(input.pitch, -0.5, 0.5),
      ...(input.temperature !== undefined
        ? { temperature: clamp(input.temperature, 0.01, 1) } : {}),
      enable_preprocessing: true, output_audio_codec: 'mp3', speech_sample_rate: 24000,
      ...(input.dictId ? { dict_id: input.dictId } : {}),
    } }));
    socket.send(JSON.stringify({ type: 'text', data: { text: input.text } }));
    socket.send(JSON.stringify({ type: 'flush' }));
  });
  socket.addEventListener('message', (event: MessageEvent) => {
    try {
      const msg = asRecord(JSON.parse(String(event.data)));
      const data = asRecord(msg.data ?? msg);
      const audio = asStr(data.audio) ?? asStr(msg.audio);
      if (audio) {
        void channel.push({ bytes: base64ToBytes(audio), codec: 'mp3', sampleRate: 24000 })
          .catch(() => undefined);
        return;
      }
      if (msg.type === 'final' || msg.type === 'complete' || data.event === 'final') {
        channel.close();
        return;
      }
      if (msg.type === 'error') {
        fail(new StreamStageError({
          stage: 'bulbul', code: 'stage_failed', retryable: true, fatal: false,
          message: `bulbul ws error: ${JSON.stringify(msg).slice(0, 200)}`,
        }));
      }
    } catch {
      fail(new StreamStageError({
        stage: 'bulbul', code: 'stage_failed', retryable: true, fatal: false,
        message: 'bulbul ws: unparseable message (shape UNVERIFIED — see STREAMING.md)',
      }));
    }
  });
  socket.addEventListener('error', () => fail(new StreamStageError({
    stage: 'bulbul', code: 'stage_failed', retryable: true, fatal: false,
    message: 'bulbul ws: socket error',
  })));
  socket.addEventListener('close', () => channel.close());
  const onAbort = (): void => { try { socket.close(); } catch { /* already closed */ } channel.abort(abortError()); };
  if (input.signal.aborted) onAbort();
  else input.signal.addEventListener('abort', onAbort, { once: true });
  try {
    for (;;) {
      const chunk = await channel.pull();
      if (chunk === undefined) break;
      yield chunk;
    }
    if (failure && !isAbort(failure)) throw failure;
    if (input.signal.aborted) throw abortError();
  } finally {
    input.signal.removeEventListener('abort', onAbort);
    try { socket.close(); } catch { /* already closed */ }
  }
};

const liveMayura: MayuraAdapter = async (input) => {
  // Mayura cap is 1,000 chars (research §2.8); the chunker keeps
  // sentences far below it, so breaching it is a caller bug, typed.
  if (input.text.length > 1000) throw new StreamStageError({
    stage: 'mayura', code: 'invalid_request', retryable: false, fatal: false,
    message: `mayura: text ${input.text.length} chars exceeds 1000-char cap`,
  });
  const res = await sarvamFetch(STREAMING_ENDPOINTS.mayura, {
    input: input.text,
    source_language_code: input.lang,
    target_language_code: 'en-IN',
    model: STREAMING_MODELS.mayura,
    mode: 'modern-colloquial',
  }, input.signal, 'mayura');
  const json = asRecord(await res.json().catch(() => ({})));
  const gloss = asStr(json.translated_text) ?? asStr(json.translation);
  if (!gloss) throw new StreamStageError({
    stage: 'mayura', code: 'stage_failed', retryable: true, fatal: false,
    message: 'mayura: live response had no translated_text',
  });
  return { gloss };
};

function liveAdapters(): LiveAdapters {
  return {
    prism: livePrism,
    llm: liveLlm,
    bulbul: env('SARVAM_BULBUL_TRANSPORT') === 'ws' ? liveBulbulWs : liveBulbulHttp,
    mayura: liveMayura,
  };
}

/* ------------------------------------------------------------------ pipeline */

type DistributiveOmit<T, K extends keyof T> = T extends unknown ? Omit<T, K> : never;
type EventDraft = DistributiveOmit<StreamEvent, 'seq' | 'tMs' | 'turnId'>;

const LANGS: LangCode[] = ['kn-IN', 'ta-IN', 'mr-IN', 'bn-IN', 'ml-IN', 'te-IN',
  'gu-IN', 'pa-IN', 'od-IN', 'hi-IN', 'en-IN'];
const COACH_IDS: CoachId[] = ['A1', 'B2', 'S2', 'PC', 'PLATFORM'];
const DEFAULT_TIMEOUTS = { prism: 1_500, llm: 20_000, bulbul: 8_000, mayura: 8_000 };
let turnCounter = 0;

interface SentenceJob { index: number; text: string; enqueuedAt: number }

/**
 * Stream one NPC turn. Event order guarantee: `turn.started`, then a
 * `reaction` (Prism verdict, or a provisional heuristic if Prism misses
 * `reactionDeadlineMs`, later confirmed by a second reaction event),
 * then tokens / sentences / audio chunks / glosses as stages produce
 * them, then `meta`, then exactly one terminal outcome: `turn.completed`
 * or a fatal `error` event. Non-fatal error events may appear inline for
 * degraded legs. The generator never throws for stage failures — check
 * for the fatal error event (NO FAKE: it is never replaced by seed text).
 */
export async function* streamTurn(
  req: TurnRequest, opts: StreamingTurnOptions = {},
): AsyncGenerator<StreamEvent> {
  const now = opts.now ?? (() => Date.now());
  const t0 = now();
  const tracker = opts.latencyTracker ?? streamingLatency;
  const mode: StreamMode = opts.mode ?? (env('SARVAM_MODE') === 'live' ? 'live' : 'mock');
  const turnId = `turn-${(++turnCounter).toString(36)}-` +
    hashString(`${req.routeId}:${req.lang}:${req.npc}:${req.playerText}`).toString(36);
  let seq = 0;
  const timings: TurnTimings = { totalMs: 0 };
  const stamp = (draft: EventDraft): StreamEvent => {
    const tMs = Math.max(0, Math.round(now() - t0));
    if (draft.type === 'reaction' && timings.reactionMs === undefined) timings.reactionMs = tMs;
    if (draft.type === 'token' && timings.firstTokenMs === undefined) timings.firstTokenMs = tMs;
    if (draft.type === 'sentence' && timings.firstSentenceMs === undefined) timings.firstSentenceMs = tMs;
    if (draft.type === 'audio.chunk' && timings.firstAudioMs === undefined) timings.firstAudioMs = tMs;
    if (draft.type === 'gloss' && timings.firstGlossMs === undefined) timings.firstGlossMs = tMs;
    return { ...draft, seq: seq++, tMs, turnId } as StreamEvent;
  };
  const record = (stage: string, ms: number): void => tracker.record(`${mode}.${stage}`, ms);

  yield stamp({ type: 'turn.started', mode, lang: req.lang, coach: req.coach, npc: req.npc });

  const failFast = (info: StreamErrorInfo): StreamEvent => stamp({ type: 'error', error: info });
  if (!LANGS.includes(req.lang) || !COACH_IDS.includes(req.coach)) {
    yield failFast({ stage: 'pipeline', code: 'invalid_request', retryable: false, fatal: true,
      message: `lang/coach not supported: ${req.lang}/${req.coach}` });
    return;
  }
  const injectedAll = !!(opts.adapters?.prism && opts.adapters?.llm &&
    opts.adapters?.bulbul && opts.adapters?.mayura);
  if (mode === 'live' && !env('SARVAM_API_KEY') && !injectedAll) {
    yield failFast({ stage: 'pipeline', code: 'live_not_configured', retryable: false, fatal: true,
      message: 'live streaming requested but SARVAM_API_KEY is not set — refusing to fake it with mock' });
    return;
  }

  const mockSeed = opts.mockSeed ??
    `${req.routeId}:${req.lang}:${req.coach}:${req.npc}:${req.playerText}:` +
    `${(req.history ?? []).length}:${req.clippedWords.join(',')}`;
  const adapters: LiveAdapters = mode === 'mock'
    ? mockAdapters({ seed: mockSeed, speed: opts.mockSpeed ?? 1, timings: MOCK_TIMINGS })
    : { ...liveAdapters(), ...opts.adapters };
  const timeouts = { ...DEFAULT_TIMEOUTS, ...opts.timeoutsMs };
  const pace = opts.pace ?? COACHES.find((c) => c.id === req.coach)?.pace ?? 1;
  const pitch = clamp(opts.pitch ?? 0, -0.5, 0.5);
  const dictId = opts.dictId ?? env('SARVAM_PRON_DICT_ID');

  const channel = new BoundedChannel<EventDraft>(opts.channelCapacity ?? 24);
  const ttsQueue = new BoundedChannel<SentenceJob>(opts.ttsQueueCapacity ?? 3);
  const glossConcurrency = Math.max(1, opts.glossConcurrency ?? 2);
  const glossQueue = new BoundedChannel<SentenceJob>(glossConcurrency * 4);

  const stageCtrl = new AbortController();
  let cancelled = false;
  let fatalError: StreamErrorInfo | undefined;
  const hardCancel = (): void => {
    stageCtrl.abort();
    channel.abort(abortError());
    ttsQueue.abort(abortError());
    glossQueue.abort(abortError());
  };
  const onExternalAbort = (): void => { cancelled = true; hardCancel(); };
  if (opts.signal?.aborted) onExternalAbort();
  else opts.signal?.addEventListener('abort', onExternalAbort, { once: true });

  const state = {
    reactionPushed: false,
    reaction: undefined as Reaction | undefined,
    intent: undefined as string | undefined,
    politeness: undefined as number | undefined,
    masteredWord: undefined as string | undefined,
    sentences: [] as string[],
    glosses: new Map<number, string>(),
    meta: undefined as { phonetic?: string; gloss?: string; intent?: string;
      masteredWord?: string; questProgress?: string; reaction?: Reaction } | undefined,
    counts: { tokens: 0, sentences: 0, audioChunks: 0, glosses: 0 },
    credits: 0,
  };
  const push = (draft: EventDraft): Promise<void> => channel.push(draft);
  const authorize = async (stage: StreamStage, estimatedInr: number): Promise<void> => {
    if (mode !== 'live') return;
    await opts.authorize?.(stage, estimatedInr);
    state.credits += estimatedInr;
  };
  const spent = (stage: StreamStage, estimatedInr: number): void => {
    if (mode === 'live') opts.onSpend?.(stage, estimatedInr);
  };

  /* Prism + deadline race: reaction is the first thing the player sees. */
  const prismText = opts.prismText ?? req.playerText;
  const prismTask = (async (): Promise<void> => {
    const stage = stageSignal(stageCtrl.signal, timeouts.prism);
    const started = now();
    try {
      const est = estimateInr.prism(prismText.length + 200);
      await authorize('prism', est);
      const verdict = await adapters.prism({
        text: prismText, lang: req.lang, coach: req.coach,
        clippedWords: req.clippedWords, sessionId: opts.sessionId, signal: stage.signal,
      });
      timings.prismMs = Math.round(now() - started);
      record('prism', timings.prismMs);
      spent('prism', est);
      state.reaction = verdict.reaction;
      state.intent = verdict.intent;
      state.politeness = verdict.politeness;
      state.masteredWord = verdict.masteredWord ?? state.masteredWord;
      state.reactionPushed = true;
      await push({ type: 'reaction', reaction: verdict.reaction, intent: verdict.intent,
        politeness: verdict.politeness, masteredWord: verdict.masteredWord,
        source: mode, provisional: false, scheduledDelayMs: verdict.scheduledDelayMs });
    } catch (err) {
      if (cancelled || stageCtrl.signal.aborted) return;
      const info = toStageError(err, 'prism', false,
        { timedOut: stage.timedOut(), timeoutMs: timeouts.prism });
      if (!state.reactionPushed) {
        state.reactionPushed = true;
        state.reaction = heuristicReaction(prismText, req.clippedWords);
        await push({ type: 'reaction', reaction: state.reaction, intent: 'chat',
          politeness: 0.55, source: 'heuristic', provisional: false }).catch(() => undefined);
      }
      await push({ type: 'error', error: info }).catch(() => undefined);
    } finally { stage.cleanup(); }
  })();

  const deadlineCtrl = new AbortController();
  const deadlineTask = (async (): Promise<void> => {
    try {
      // Own controller: the deadline must never pad a fast turn — it is
      // aborted once the real stages settle (see allTasks below).
      await sleep(opts.reactionDeadlineMs ?? 350,
        AbortSignal.any([stageCtrl.signal, deadlineCtrl.signal]));
      if (state.reactionPushed || cancelled) return;
      state.reactionPushed = true;
      state.reaction = heuristicReaction(prismText, req.clippedWords);
      await push({ type: 'reaction', reaction: state.reaction, intent: 'chat',
        politeness: 0.55, source: 'heuristic', provisional: true });
    } catch { /* cancelled or channel aborted — nothing to announce */ }
  })();

  /* TTS worker: sentence order preserved, one synthesis at a time so
   * audio chunks can never interleave out of order. */
  const ttsTask = (async (): Promise<void> => {
    for (;;) {
      const job = await ttsQueue.pull().catch(() => undefined);
      if (!job) return;
      const stage = stageSignal(stageCtrl.signal, timeouts.bulbul);
      try {
        const est = estimateInr.chars(job.text.length);
        await authorize('bulbul', est);
        let chunkIndex = 0;
        let held: BulbulChunk | undefined;
        const emit = async (chunk: BulbulChunk, final: boolean): Promise<void> => {
          if (state.counts.audioChunks === 0) {
            timings.bulbulTtfaMs = Math.max(0, Math.round(now() - job.enqueuedAt));
            record('bulbul.ttfa', timings.bulbulTtfaMs);
          }
          state.counts.audioChunks++;
          await push({ type: 'audio.chunk', sentenceIndex: job.index,
            chunkIndex: chunkIndex++, codec: chunk.codec, sampleRate: chunk.sampleRate,
            audioBase64: bytesToBase64(chunk.bytes), final, source: mode,
            scheduledDelayMs: chunk.scheduledDelayMs });
        };
        for await (const chunk of adapters.bulbul({
          text: job.text, lang: req.lang, speaker: opts.speaker, pace, pitch,
          temperature: opts.temperature, dictId, sessionId: opts.sessionId,
          signal: stage.signal,
        })) {
          if (held) await emit(held, false);
          held = chunk;
        }
        if (!held) throw new StreamStageError({ stage: 'bulbul', code: 'stage_failed',
          retryable: true, fatal: false, message: 'bulbul: synthesis produced no audio' });
        await emit(held, true);
        spent('bulbul', est);
      } catch (err) {
        if (cancelled || stageCtrl.signal.aborted) return;
        const info = toStageError(err, 'bulbul', false,
          { timedOut: stage.timedOut(), timeoutMs: timeouts.bulbul });
        await push({ type: 'error', error: info }).catch(() => undefined);
      } finally { stage.cleanup(); }
    }
  })();

  /* Mayura gloss workers: parallel with TTS, tagged by sentence index,
   * never on the audio critical path (LATENCY.md fix 2). */
  const glossTask = async (): Promise<void> => {
    for (;;) {
      const job = await glossQueue.pull().catch(() => undefined);
      if (!job) return;
      const stage = stageSignal(stageCtrl.signal, timeouts.mayura);
      const started = now();
      try {
        const est = estimateInr.chars(job.text.length);
        await authorize('mayura', est);
        const result = await adapters.mayura({
          text: job.text, lang: req.lang, sessionId: opts.sessionId, signal: stage.signal,
        });
        const ms = Math.round(now() - started);
        timings.mayuraMs ??= ms;
        record('mayura.gloss', ms);
        spent('mayura', est);
        state.glosses.set(job.index, result.gloss);
        state.counts.glosses++;
        await push({ type: 'gloss', sentenceIndex: job.index, text: job.text,
          gloss: result.gloss, source: mode, scheduledDelayMs: result.scheduledDelayMs });
      } catch (err) {
        if (cancelled || stageCtrl.signal.aborted) return;
        const info = toStageError(err, 'mayura', false,
          { timedOut: stage.timedOut(), timeoutMs: timeouts.mayura });
        await push({ type: 'error', error: info }).catch(() => undefined);
      } finally { stage.cleanup(); }
    }
  };
  const glossTasks = Array.from({ length: glossConcurrency }, () => glossTask());

  /* 105B token stream → native tokens out, sentences to TTS + gloss. */
  const llmTask = (async (): Promise<void> => {
    const stage = stageSignal(stageCtrl.signal, timeouts.llm);
    const started = now();
    const chunker = new SentenceChunker();
    let sentenceIndex = 0;
    let tokenIndex = 0;
    let pending = '';
    let metaBuffer = '';
    let inMeta = false;

    const handleSentence = async (text: string): Promise<void> => {
      try {
        assertNativeScript(text, req.lang);
      } catch (err) {
        throw new StreamStageError({ stage: 'llm', code: 'native_script',
          retryable: false, fatal: true,
          message: err instanceof Error ? err.message.slice(0, 300) : 'native script check failed' });
      }
      const index = sentenceIndex++;
      state.sentences[index] = text;
      state.counts.sentences++;
      await push({ type: 'sentence', index, text });
      const job: SentenceJob = { index, text, enqueuedAt: now() };
      await ttsQueue.push(job); // full queue pauses token consumption
      if (req.lang !== 'en-IN') await glossQueue.push(job);
    };
    const emitNative = async (text: string, scheduledDelayMs?: number): Promise<void> => {
      if (!text) return;
      if (timings.llmTtftMs === undefined) {
        timings.llmTtftMs = Math.max(0, Math.round(now() - started));
        record('llm.ttft', timings.llmTtftMs);
      }
      state.counts.tokens++;
      await push({ type: 'token', index: tokenIndex++, text, source: mode, scheduledDelayMs });
      for (const sentence of chunker.push(text)) await handleSentence(sentence);
    };

    try {
      const historyChars = (req.history ?? []).reduce((n, h) => n + h.text.length, 0);
      const est = estimateInr.llm(1200 + req.playerText.length + historyChars);
      await authorize('llm', est);
      for await (const raw of adapters.llm({
        request: req, sessionId: opts.sessionId, signal: stage.signal,
      })) {
        const token: LlmToken = typeof raw === 'string' ? { text: raw } : raw;
        if (inMeta) { metaBuffer += token.text; continue; }
        pending += token.text;
        const markerAt = pending.indexOf(META_MARKER);
        if (markerAt >= 0) {
          const nativePart = pending.slice(0, markerAt).replace(/\n$/, '');
          metaBuffer = pending.slice(markerAt + META_MARKER.length).replace(/^\n/, '');
          pending = '';
          inMeta = true;
          await emitNative(nativePart, token.scheduledDelayMs);
          continue;
        }
        // Hold back any suffix that could still become the marker line.
        const probe = `\n${META_MARKER}`;
        let hold = 0;
        for (let k = Math.min(probe.length - 1, pending.length); k > 0; k--) {
          if (pending.endsWith(probe.slice(0, k))) { hold = k; break; }
        }
        const emit = pending.slice(0, pending.length - hold);
        pending = pending.slice(pending.length - hold);
        await emitNative(emit, token.scheduledDelayMs);
      }
      if (!inMeta && pending) await emitNative(pending);
      for (const sentence of chunker.flush()) await handleSentence(sentence);
      timings.llmTotalMs = Math.round(now() - started);
      record('llm.total', timings.llmTotalMs);
      spent('llm', est);

      if (state.sentences.length === 0) throw new StreamStageError({
        stage: 'llm', code: 'llm_empty', retryable: true, fatal: true,
        message: 'llm: stream produced no native reply text',
      });
      const metaJson = metaBuffer.match(/\{[\s\S]*\}/)?.[0];
      if (metaJson) {
        try {
          const parsed = asRecord(JSON.parse(metaJson));
          const reaction = asStr(parsed.reaction);
          state.meta = {
            phonetic: asStr(parsed.phonetic), gloss: asStr(parsed.gloss),
            intent: asStr(parsed.intent),
            masteredWord: asStr(parsed.usedClippedWord) ?? asStr(parsed.masteredWord),
            questProgress: asStr(parsed.questProgress),
            reaction: reaction && ['nod', 'laugh', 'lean', 'surprise', 'warm'].includes(reaction)
              ? reaction as Reaction : undefined,
          };
          await push({ type: 'meta', ...state.meta });
        } catch {
          await push({ type: 'error', error: { stage: 'llm', code: 'meta_missing',
            retryable: false, fatal: false,
            message: 'llm: meta tail was not valid JSON; gloss falls back to Mayura' } });
        }
      } else {
        await push({ type: 'error', error: { stage: 'llm', code: 'meta_missing',
          retryable: false, fatal: false,
          message: 'llm: no meta tail in stream; gloss falls back to Mayura' } });
      }
    } catch (err) {
      if (cancelled || (stageCtrl.signal.aborted && !stage.timedOut())) return;
      fatalError = toStageError(err, 'llm', true,
        { timedOut: stage.timedOut(), timeoutMs: timeouts.llm });
      stageCtrl.abort(); // stop degradable legs; channel stays open for the error
      await push({ type: 'error', error: fatalError }).catch(() => undefined);
    } finally {
      stage.cleanup();
      ttsQueue.close();
      glossQueue.close();
    }
  })();

  const allTasks = Promise.allSettled([prismTask, llmTask, ttsTask, ...glossTasks]);
  void allTasks.then(() => { deadlineCtrl.abort(); channel.close(); });
  void deadlineTask.catch(() => undefined);

  let finished = false;
  try {
    // Reaction-first gate: producers run concurrently, but nothing is
    // yielded ahead of the reaction event (LATENCY.md problem 1).
    const held: EventDraft[] = [];
    let reactionSeen = false;
    for (;;) {
      const draft = await channel.pull();
      if (draft === undefined) break;
      if (draft.type === 'reaction') reactionSeen = true;
      if (!reactionSeen) { held.push(draft); continue; }
      yield stamp(draft);
      while (held.length > 0) yield stamp(held.shift() as EventDraft);
    }
    while (held.length > 0) yield stamp(held.shift() as EventDraft);

    if (cancelled) {
      yield stamp({ type: 'error', error: { stage: 'pipeline', code: 'cancelled',
        retryable: false, fatal: true, message: 'turn cancelled by caller' } });
      finished = true;
      return;
    }
    if (fatalError) { finished = true; return; }

    timings.totalMs = Math.max(0, Math.round(now() - t0));
    record('turn.total', timings.totalMs);
    if (timings.reactionMs !== undefined) record('reaction.visible', timings.reactionMs);
    if (timings.firstAudioMs !== undefined) record('audio.visible', timings.firstAudioMs);
    const npcNative = state.sentences.filter(Boolean).join(' ');
    const glossFromSentences = [...state.glosses.entries()]
      .sort((a, b) => a[0] - b[0]).map(([, g]) => g).join(' ');
    yield stamp({
      type: 'turn.completed', source: mode, npcNative,
      npcPhonetic: state.meta?.phonetic ?? '',
      npcGloss: state.meta?.gloss ?? (glossFromSentences || npcNative),
      intent: state.meta?.intent ?? state.intent ?? 'chat',
      politeness: state.politeness ?? 0.55,
      reaction: state.meta?.reaction ?? state.reaction ??
        heuristicReaction(prismText, req.clippedWords),
      masteredWord: state.meta?.masteredWord ?? state.masteredWord,
      questProgress: state.meta?.questProgress,
      creditsEstimateInr: mode === 'mock' ? 0 : round6(state.credits),
      counts: state.counts, timings: { ...timings },
      channelHighWater: channel.highWater,
    });
    finished = true;
  } finally {
    opts.signal?.removeEventListener('abort', onExternalAbort);
    if (!finished) hardCancel(); // consumer broke out of for-await
    // Adapters must honour AbortSignal; never hang the consumer on one
    // that does not.
    await Promise.race([
      allTasks,
      sleep(2_000, new AbortController().signal),
    ]).catch(() => undefined);
  }
}

/* --------------------------------------------------------------- serializers */

/** NDJSON lines for an HTTP response body (one event per line). */
export async function* ndjsonLines(events: AsyncIterable<StreamEvent>): AsyncGenerator<string> {
  for await (const event of events) yield `${JSON.stringify(event)}\n`;
}
/** Server-Sent Events frames (`event:` = event type). */
export async function* sseFrames(events: AsyncIterable<StreamEvent>): AsyncGenerator<string> {
  for await (const event of events)
    yield `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
}
export const streamTurnNdjson = (
  req: TurnRequest, opts: StreamingTurnOptions = {},
): AsyncGenerator<string> => ndjsonLines(streamTurn(req, opts));

/** Drain a turn for non-streaming callers/tests. Returns every event plus
 *  the terminal completed/fatal-error event, if one arrived. */
export async function collectTurn(
  req: TurnRequest, opts: StreamingTurnOptions = {},
): Promise<{
  events: StreamEvent[];
  completed?: Extract<StreamEvent, { type: 'turn.completed' }>;
  fatalError?: StreamErrorInfo;
}> {
  const events: StreamEvent[] = [];
  let completed: Extract<StreamEvent, { type: 'turn.completed' }> | undefined;
  let fatalError: StreamErrorInfo | undefined;
  for await (const event of streamTurn(req, opts)) {
    events.push(event);
    if (event.type === 'turn.completed') completed = event;
    if (event.type === 'error' && event.error.fatal) fatalError = event.error;
  }
  return { events, completed, fatalError };
}
