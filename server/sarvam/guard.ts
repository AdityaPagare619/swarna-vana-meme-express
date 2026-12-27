// Credit guard + transport for every Sarvam product.
//
// KEYLESS-FIRST (Aditya's constraint): SARVAM_MODE defaults to "mock".
// Live mode is an env-only flip:  SARVAM_MODE=live  +  SARVAM_API_KEY=<key>
// The key is read from process.env at call time, sent only as the
// `api-subscription-key` header, and never logged, cached, or returned.
// If live is requested without a key we stay in mock (game never crashes)
// and flag it on the spend meter; assertLiveReady() is the strict check
// for the capped smoke script.
//
// Guard layers, in order, for every live call:
//   LRU cache -> in-flight dedupe -> cap reservation (session+daily)
//   -> per-product circuit breaker -> fetch (per-product timeout)
// Only genuine live failures (5xx / network / timeout / auth) count toward
// the breaker; cap breaches and breaker-open rejections never refresh its
// cooldown. 429 opens that product's breaker for Retry-After. The caller
// falls back to the seed/mock shape with source:"seed-fallback", ₹0 —
// orchestrator treats that as failure in live mode (NO FAKE, docs/LATENCY.md).
import { AsyncLocalStorage } from 'node:async_hooks';
import type { SarvamProduct } from '../../shared/contracts.js';

export type KeyPayer = 'byok' | 'host' | 'none';
interface RequestKeyContext { key?: string; payer: KeyPayer; forceMock: boolean }
const requestApiKeyStore = new AsyncLocalStorage<RequestKeyContext>();

/** Run an async request handler scoped to a caller-supplied BYOK Sarvam API key. */
export function runWithApiKey<T>(apiKey: string | undefined, fn: () => Promise<T>): Promise<T> {
  const clean = apiKey?.replace(/^["']|["']$/g, '').trim() || undefined;
  const payer: KeyPayer = clean ? 'byok' : hasServerApiKey() ? 'host' : 'none';
  return requestApiKeyStore.run({ key: clean, payer, forceMock: false }, fn);
}
/** Whose credits this request spends. BYOK bypasses host caps entirely. */
export function keyPayer(): KeyPayer {
  return requestApiKeyStore.getStore()?.payer
    ?? (hasServerApiKey() ? 'host' : 'none');
}
/** Cap exceeded on host key: degrade THIS request to honest scripted/mock. */
export function forceMockForRequest(): void {
  const ctx = requestApiKeyStore.getStore();
  if (ctx) ctx.forceMock = true;
}
export function isForceMock(): boolean {
  return requestApiKeyStore.getStore()?.forceMock === true;
}

/** True when a server-level SARVAM_API_KEY env var is configured. */
export function hasServerApiKey(): boolean {
  return !!env('SARVAM_API_KEY')?.trim();
}

/** Active key for the current async request context (BYOK header wins over server env). */
export function getActiveApiKey(): string | undefined {
  const reqKey = requestApiKeyStore.getStore()?.key?.trim();
  if (reqKey) return reqKey;
  return env('SARVAM_API_KEY')?.replace(/^["']|["']$/g, '').trim() || undefined;
}

export type SarvamMode = 'mock' | 'live';
export type CallSource = 'mock' | 'live' | 'seed-fallback';

export interface CallMeta {
  product: SarvamProduct;
  source: CallSource;
  /** Estimated INR (≈ Indus credits). 0 for mock / cache / fallback. */
  creditsSpent: number;
  cached: boolean;
  model?: string;
  latencyMs: number;
  /** True when this caller shared an identical in-flight call (₹0 extra). */
  deduped?: boolean;
  /** Sanitized live-failure detail when source is seed-fallback. */
  error?: SarvamErrorDetail;
}

export class SarvamConfigError extends Error {}
export class CreditCapError extends Error {
  constructor(public scope: 'session' | 'daily', message: string) { super(message); }
}
export interface SarvamErrorDetail {
  status: number; code?: string;
  failureReasons?: string[]; failedChecks?: string[];
  message: string;
}
export class SarvamApiError extends Error {
  /** Parsed Retry-After (429), milliseconds, when the API sent one. */
  retryAfterMs?: number;
  /** Sanitized structured detail (422 failure_reasons/failed_checks). */
  detail?: SarvamErrorDetail;
  constructor(public status: number, message: string) { super(redact(message)); }
}
/** Extract safe fields from a Sarvam error body — never keys/svc ids. */
export function parseSarvamErrorDetail(status: number, body: unknown): SarvamErrorDetail {
  const rec = (body && typeof body === 'object') ? body as Record<string, unknown> : {};
  const inner = (rec.error && typeof rec.error === 'object') ? rec.error as Record<string, unknown> : rec;
  const strs = (v: unknown): string[] | undefined =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string')
      .map((x) => redact(x).slice(0, 200)).slice(0, 8) : undefined;
  const str = (v: unknown) => typeof v === 'string' ? redact(v).slice(0, 300) : undefined;
  return {
    status,
    code: str(inner.code) ?? str(inner.error_code) ?? str(rec.code),
    failureReasons: strs(inner.failure_reasons) ?? strs(rec.failure_reasons),
    failedChecks: strs(inner.failed_checks) ?? strs(rec.failed_checks),
    message: str(inner.message) ?? str(rec.message) ?? `Sarvam returned HTTP ${status}`,
  };
}
export class SarvamValidationError extends Error {}
/** Live call exceeded its per-product timeout; underlying fetch is aborted
 *  when the wrapper forwards the signal guarded() passes to live(). */
export class SarvamTimeoutError extends Error {
  constructor(public product: string, public timeoutMs: number) {
    super(`${product} timed out after ${timeoutMs}ms`);
  }
}

/** Strip anything that must never reach logs/clients: svc- voice ids, keys. */
export function redact(text: string): string {
  return text
    .replace(/svc-[A-Za-z0-9_-]+/g, 'svc-[redacted]')
    .replace(/(api-subscription-key|x-sarvam-api-key)["':\s]+[^\s"',}]+/gi, '$1:[redacted]');
}

// ------------------------------------------------------------------ config
const env = (k: string): string | undefined =>
  typeof process !== 'undefined' ? process.env?.[k] : undefined;
const envNum = (k: string, dflt: number): number => {
  const n = Number(env(k));
  return Number.isFinite(n) && n > 0 ? n : dflt;
};

export const SARVAM_BASE_URL = (): string =>
  (env('SARVAM_BASE_URL') ?? 'https://api.sarvam.ai').replace(/\/$/, '');

export function sarvamMode(): SarvamMode {
  if (isForceMock()) return 'mock'; // host cap reached → scripted, never fake live
  return env('SARVAM_MODE') === 'live' && !!getActiveApiKey() ? 'live' : 'mock';
}
export function liveRequestedWithoutKey(): boolean {
  return env('SARVAM_MODE') === 'live' && !getActiveApiKey();
}
export function assertLiveReady(): void {
  if (env('SARVAM_MODE') !== 'live') throw new SarvamConfigError('SARVAM_MODE is not "live"');
  if (!getActiveApiKey()) throw new SarvamConfigError('SARVAM_API_KEY is not set (provide X-Sarvam-Api-Key or server env)');
}

// ------------------------------------------------- pricing (verified brief)
// INR estimates from inputs/sarvam_year_end_hackathon_context.md §3.
export const PRICING = {
  bulbulPer1kChars: 2, mayuraPer1kChars: 2, ivcPer1kChars: 2,
  saarasPerMin: 0.49, dictatePerMin: 0.5,
  prismPer1mTokens: 4, embeddingPer1mTokens: 2,
  llmInPer1mTokens: 10, llmOutPer1mTokens: 25,
} as const;
const tokens = (chars: number): number => Math.max(1, Math.ceil(chars / 4));
export const estimate = {
  chars: (per1k: number, chars: number): number => (per1k * chars) / 1000,
  minutes: (perMin: number, seconds: number): number => (perMin * Math.max(seconds, 1)) / 60,
  tokens: (per1m: number, chars: number): number => (per1m * tokens(chars)) / 1_000_000,
  llm: (inChars: number, outChars = 600): number =>
    (PRICING.llmInPer1mTokens * tokens(inChars) + PRICING.llmOutPer1mTokens * tokens(outChars)) / 1_000_000,
};

// ---------------------------------------------------------------- LRU cache
export class LruCache<V> {
  private map = new Map<string, { v: V; exp: number }>();
  hits = 0; misses = 0;
  constructor(private max = 256, private ttlMs = 30 * 60_000) {}
  get(key: string): V | undefined {
    const e = this.map.get(key);
    if (!e) { this.misses++; return undefined; }
    if (Date.now() > e.exp) { this.map.delete(key); this.misses++; return undefined; }
    this.map.delete(key); this.map.set(key, e); // refresh recency
    this.hits++;
    return e.v;
  }
  set(key: string, v: V): void {
    this.map.delete(key);
    this.map.set(key, { v, exp: Date.now() + this.ttlMs });
    while (this.map.size > this.max) {
      const oldest = this.map.keys().next().value;
      if (oldest === undefined) break;
      this.map.delete(oldest);
    }
  }
  get size(): number { return this.map.size; }
  clear(): void { this.map.clear(); this.hits = 0; this.misses = 0; }
}
export const responseCache = new LruCache<unknown>(
  envNum('SARVAM_CACHE_MAX', 256), envNum('SARVAM_CACHE_TTL_MS', 30 * 60_000));

/** Cache keys embed raw player/NPC text (bulbul/mayura/prism). Hash before
 *  storage so the cache never holds verbatim text and key size is bounded.
 *  cyrb53 ×2 seeds + length; collision would serve a wrong cached line, so
 *  keys keep their product prefix in cleartext for debuggability. */
export function hashCacheKey(key: string): string {
  const cyrb = (seed: number): number => {
    let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
    for (let i = 0; i < key.length; i++) {
      const ch = key.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return 4294967296 * (2097151 & h2) + (h1 >>> 0);
  };
  const prefix = key.slice(0, key.indexOf(':') + 1) || 'k:';
  return `${prefix}${key.length}:${cyrb(0).toString(36)}.${cyrb(1).toString(36)}`;
}

// ------------------------------------------------------------ circuit breaker
export class CircuitBreaker {
  private failures = 0;
  private openedAt = 0;
  private openForMs = 0; // explicit open window (429 Retry-After)
  private probeInFlight = false;
  constructor(private threshold = 3, private cooldownMs = 30_000) {}
  get state(): 'closed' | 'open' | 'half-open' {
    if (this.openForMs > 0)
      return Date.now() - this.openedAt >= this.openForMs ? 'half-open' : 'open';
    if (this.failures < this.threshold) return 'closed';
    return Date.now() - this.openedAt >= this.cooldownMs ? 'half-open' : 'open';
  }
  canCall(): boolean { return this.state !== 'open'; }
  /** Claim the right to make a live call. Half-open admits exactly ONE
   *  probe; concurrent callers fail fast instead of stampeding a possibly
   *  still-down API. Pair every true with recordSuccess/recordFailure. */
  tryAcquire(): boolean {
    const s = this.state;
    if (s === 'open') return false;
    if (s === 'half-open') {
      if (this.probeInFlight) return false;
      this.probeInFlight = true;
    }
    return true;
  }
  /** Release a half-open probe slot without judging API health (abort). */
  releaseProbe(): void { this.probeInFlight = false; }
  /** Open immediately for `ms` (429 + Retry-After), regardless of count. */
  openFor(ms: number): void {
    this.openedAt = Date.now();
    this.openForMs = Math.min(60_000, Math.max(1_000, ms));
    this.probeInFlight = false;
  }
  recordSuccess(): void {
    this.failures = 0; this.openedAt = 0; this.openForMs = 0; this.probeInFlight = false;
  }
  recordFailure(): void {
    const wasProbe = this.probeInFlight;
    this.probeInFlight = false;
    this.failures++;
    // Stamp openedAt only on the crossing failure or a failed probe.
    // Rejections while open never reach here, so the cooldown cannot be
    // refreshed by load (the old never-half-opens bug).
    if (this.failures === this.threshold || wasProbe) {
      this.openedAt = Date.now();
      if (wasProbe) this.openForMs = 0; // fall back to standard cooldown
    }
  }
  reset(): void {
    this.failures = 0; this.openedAt = 0; this.openForMs = 0; this.probeInFlight = false;
  }
}
/** Legacy aggregate handle (kept for compat); guarded() uses one breaker
 *  PER PRODUCT so a Bulbul outage cannot block Prism/105B conversation. */
export const breaker = new CircuitBreaker(
  envNum('SARVAM_BREAKER_THRESHOLD', 3), envNum('SARVAM_BREAKER_COOLDOWN_MS', 30_000));
const productBreakers = new Map<SarvamProduct, CircuitBreaker>();
export function breakerFor(product: SarvamProduct): CircuitBreaker {
  let b = productBreakers.get(product);
  if (!b) {
    b = new CircuitBreaker(
      envNum('SARVAM_BREAKER_THRESHOLD', 3), envNum('SARVAM_BREAKER_COOLDOWN_MS', 30_000));
    productBreakers.set(product, b);
  }
  return b;
}
function worstBreakerState(): 'closed' | 'open' | 'half-open' {
  let worst: 'closed' | 'open' | 'half-open' = breaker.state;
  for (const b of productBreakers.values()) {
    if (b.state === 'open') return 'open';
    if (b.state === 'half-open') worst = 'half-open';
  }
  return worst;
}

// --------------------------------------------------------------- spend meter
export interface SpendMeter {
  mode: SarvamMode;
  liveRequestedWithoutKey: boolean;
  day: string;
  dailySpentInr: number;
  dailyCapInr: number;
  sessionCapInr: number;
  sessions: Record<string, number>;
  byProduct: Partial<Record<SarvamProduct, { calls: number; spentInr: number }>>;
  cache: { size: number; hits: number; misses: number };
  breakerState: 'closed' | 'open' | 'half-open';
  fallbacks: number;
  /** ₹ held by in-flight live calls (reserved, not yet spent/released). */
  reservedInr: number;
  breakersByProduct: Partial<Record<SarvamProduct, 'closed' | 'open' | 'half-open'>>;
  /** Live-call latency per product (ms): the budget evidence in LATENCY.md. */
  latencyByProduct: Partial<Record<SarvamProduct,
    { calls: number; lastMs: number; avgMs: number; maxMs: number }>>;
}
const meterState = {
  day: new Date().toISOString().slice(0, 10),
  dailySpent: 0,
  sessions: new Map<string, number>(),
  byProduct: new Map<SarvamProduct, { calls: number; spentInr: number }>(),
  fallbacks: 0,
  reservedDaily: 0,
  reservedSessions: new Map<string, number>(),
  latency: new Map<SarvamProduct, { calls: number; totalMs: number; lastMs: number; maxMs: number }>(),
};
const sessionCap = (): number => envNum('SARVAM_SESSION_CAP_INR', 15);
const dailyCap = (): number => envNum('SARVAM_DAILY_CAP_INR', 150);
function rollDay(): void {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== meterState.day) {
    meterState.day = today;
    meterState.dailySpent = 0;
    meterState.sessions.clear();
    meterState.byProduct.clear();
    meterState.reservedDaily = 0;
    meterState.reservedSessions.clear();
  }
}
export function getSpendMeter(): SpendMeter {
  rollDay();
  return {
    mode: sarvamMode(),
    liveRequestedWithoutKey: liveRequestedWithoutKey(),
    day: meterState.day,
    dailySpentInr: round(meterState.dailySpent),
    dailyCapInr: dailyCap(),
    sessionCapInr: sessionCap(),
    sessions: Object.fromEntries([...meterState.sessions].map(([k, v]) => [k, round(v)])),
    byProduct: Object.fromEntries([...meterState.byProduct].map(([k, v]) =>
      [k, { calls: v.calls, spentInr: round(v.spentInr) }])),
    cache: { size: responseCache.size, hits: responseCache.hits, misses: responseCache.misses },
    breakerState: worstBreakerState(),
    fallbacks: meterState.fallbacks,
    reservedInr: round(meterState.reservedDaily),
    breakersByProduct: Object.fromEntries(
      [...productBreakers].map(([k, b]) => [k, b.state])),
    latencyByProduct: Object.fromEntries([...meterState.latency].map(([k, v]) =>
      [k, { calls: v.calls, lastMs: Math.round(v.lastMs),
            avgMs: Math.round(v.totalMs / Math.max(1, v.calls)), maxMs: Math.round(v.maxMs) }])),
  };
}
function recordLatency(product: SarvamProduct, ms: number): void {
  const v = meterState.latency.get(product) ?? { calls: 0, totalMs: 0, lastMs: 0, maxMs: 0 };
  v.calls++; v.totalMs += ms; v.lastMs = ms; v.maxMs = Math.max(v.maxMs, ms);
  meterState.latency.set(product, v);
}
const round = (n: number): number => Math.round(n * 1e6) / 1e6;

/** Throws CreditCapError if this estimate would breach session/daily caps.
 *  In-flight reservations count against the caps, so parallel stage calls
 *  (Mayura+Bulbul, prefetch+turn) cannot race past a ceiling. */
export function checkCaps(sessionId: string, estimatedInr: number): void {
  if (keyPayer() === 'byok') return; // user's own credits: host INR caps don't apply
  rollDay();
  const s = (meterState.sessions.get(sessionId) ?? 0)
    + (meterState.reservedSessions.get(sessionId) ?? 0);
  if (s + estimatedInr > sessionCap())
    throw new CreditCapError('session',
      `session cap ₹${sessionCap()} would be exceeded (spent+reserved ₹${round(s)}, next ≈₹${round(estimatedInr)})`);
  const d = meterState.dailySpent + meterState.reservedDaily;
  if (d + estimatedInr > dailyCap())
    throw new CreditCapError('daily',
      `daily cap ₹${dailyCap()} would be exceeded (spent+reserved ₹${round(d)})`);
}
/** Hold `inr` against the caps while a live call is in flight. Release on
 *  failure; on success release + recordSpend. Held until the underlying
 *  call settles even if the caller timed out / aborted — it may still bill. */
function reserve(sessionId: string, inr: number): void {
  meterState.reservedDaily += inr;
  meterState.reservedSessions.set(sessionId,
    (meterState.reservedSessions.get(sessionId) ?? 0) + inr);
}
function releaseReservation(sessionId: string, inr: number): void {
  meterState.reservedDaily = Math.max(0, meterState.reservedDaily - inr);
  const left = (meterState.reservedSessions.get(sessionId) ?? 0) - inr;
  if (left <= 1e-9) meterState.reservedSessions.delete(sessionId);
  else meterState.reservedSessions.set(sessionId, left);
}
function recordSpend(product: SarvamProduct, sessionId: string, inr: number): void {
  rollDay();
  meterState.dailySpent += inr;
  meterState.sessions.set(sessionId, (meterState.sessions.get(sessionId) ?? 0) + inr);
  const p = meterState.byProduct.get(product) ?? { calls: 0, spentInr: 0 };
  p.calls++; p.spentInr += inr;
  meterState.byProduct.set(product, p);
}

// ---------------------------------------------------------------- transport
/** Per-product live timeouts (ms), mirroring orchestrator TIMEOUTS so the
 *  fetch itself aborts instead of billing on after the caller gave up.
 *  Prism is the reaction budget; 105B gets generation room; ASR uploads. */
export const PRODUCT_TIMEOUT_MS: Record<SarvamProduct, number> = {
  prism: 1_500, llm105b: 12_000, mayura: 8_000, bulbul: 8_000,
  dictate: 15_000, saaras: 15_000, embedding: 5_000, ivc: 30_000,
};
export interface SarvamFetchInit extends RequestInit {
  /** Overrides SARVAM_TIMEOUT_MS (default 15s) for this call. */
  timeoutMs?: number;
}
export async function sarvamFetch(path: string, init: SarvamFetchInit = {}): Promise<unknown> {
  assertLiveReady();
  const { timeoutMs, signal: callerSignal, ...rest } = init;
  const ctrl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; ctrl.abort(); },
    timeoutMs ?? envNum('SARVAM_TIMEOUT_MS', 15_000));
  const onCallerAbort = (): void => ctrl.abort();
  if (callerSignal?.aborted) ctrl.abort();
  else callerSignal?.addEventListener('abort', onCallerAbort, { once: true });
  try {
    const res = await fetch(`${SARVAM_BASE_URL()}${path}`, {
      ...rest,
      signal: ctrl.signal,
      headers: {
        'api-subscription-key': getActiveApiKey() as string,
        ...(rest.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
        ...(rest.headers ?? {}),
      },
    });
    const text = await res.text();
    let json: unknown;
    try { json = JSON.parse(text); } catch { json = { raw: text }; }
    if (!res.ok) {
      const err = new SarvamApiError(res.status, `Sarvam ${path} -> ${res.status}: ${text.slice(0, 300)}`);
      err.detail = parseSarvamErrorDetail(res.status, json);
      const retryAfter = Number(res.headers.get('retry-after'));
      if (Number.isFinite(retryAfter) && retryAfter > 0) err.retryAfterMs = retryAfter * 1000;
      throw err;
    }
    return json;
  } catch (err) {
    if (timedOut && !(err instanceof SarvamApiError))
      throw new SarvamTimeoutError(path, timeoutMs ?? envNum('SARVAM_TIMEOUT_MS', 15_000));
    throw err;
  } finally {
    clearTimeout(timer);
    callerSignal?.removeEventListener('abort', onCallerAbort);
  }
}
export const sarvamPostJson = (
  path: string, body: unknown, opts?: { timeoutMs?: number; signal?: AbortSignal },
): Promise<unknown> =>
  sarvamFetch(path, { method: 'POST', body: JSON.stringify(body), ...opts });

/** Defensive field pick from an unknown JSON payload (live shapes may nest). */
export function pick(obj: unknown, ...keys: string[]): unknown {
  let cur: unknown = obj;
  for (const k of keys) {
    if (cur === null || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[k];
  }
  return cur;
}
export const asString = (v: unknown): string | undefined =>
  typeof v === 'string' && v.length > 0 ? v : undefined;
export const asNumber = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? v : undefined;

// ------------------------------------------------------------ guarded runner
export interface GuardedOptions<T> {
  product: SarvamProduct;
  sessionId?: string;
  model?: string;
  estimatedInr: number;
  /** Cache key (ambient gossip / hawker cries / glosses). Omit = no cache.
   *  Also the in-flight dedupe key: concurrent identical calls share one
   *  live call (vestibule prefetch + arrival, double-tap, retry overlap). */
  cacheKey?: string;
  /** Receives an AbortSignal (caller abort + per-product timeout). Forward
   *  it to sarvamFetch/sarvamPostJson so cancellation stops the billing. */
  live: (signal: AbortSignal) => Promise<T>;
  /** Seed/mock implementation returning the same shape as live. */
  fallback: () => T | Promise<T>;
  /** Caller cancellation (player walked away / new turn superseded). An
   *  aborted caller gets an AbortError, never a seed line dressed as live. */
  signal?: AbortSignal;
  /** Overrides PRODUCT_TIMEOUT_MS[product] for this call. */
  timeoutMs?: number;
}

const inflight = new Map<string, Promise<{ data: unknown; meta: CallMeta }>>();
const abortError = (): Error => {
  const e = new Error('aborted by caller'); e.name = 'AbortError'; return e;
};

/**
 * Runs one product call under the guard. Mock mode never touches the
 * network or the meter. Live failures / open breaker / cap breach degrade
 * to the seed fallback (source:"seed-fallback", ₹0) instead of crashing
 * the game — the caller can surface meter.fallbacks in the dev panel.
 * In live mode the orchestrator treats seed-fallback as failure (NO FAKE).
 */
export async function guarded<T>(o: GuardedOptions<T>): Promise<{ data: T; meta: CallMeta }> {
  if (sarvamMode() === 'mock' || !o.cacheKey) return runGuarded(o);
  const key = hashCacheKey(o.cacheKey);
  const pending = inflight.get(key);
  if (pending) {
    // Follower: share the leader's result; own abort only detaches us.
    const shared = pending as Promise<{ data: T; meta: CallMeta }>;
    try {
      const r = o.signal
        ? await Promise.race([shared, new Promise<never>((_, rej) => {
            if (o.signal!.aborted) rej(abortError());
            else o.signal!.addEventListener('abort', () => rej(abortError()), { once: true });
          })])
        : await shared;
      return { data: r.data, meta: { ...r.meta, creditsSpent: 0, cached: true, deduped: true } };
    } catch (err) {
      if ((err as Error)?.name === 'AbortError' && !o.signal?.aborted) {
        // Leader's caller walked away; we did not. Degrade honestly.
        meterState.fallbacks++;
        return { data: await o.fallback(), meta: {
          product: o.product, source: 'seed-fallback', creditsSpent: 0,
          cached: false, model: o.model, latencyMs: 0, deduped: true } };
      }
      throw err;
    }
  }
  const leader = runGuarded(o);
  inflight.set(key, leader as Promise<{ data: unknown; meta: CallMeta }>);
  try { return await leader; }
  finally { if (inflight.get(key) === (leader as unknown)) inflight.delete(key); }
}

async function runGuarded<T>(o: GuardedOptions<T>): Promise<{ data: T; meta: CallMeta }> {
  const t0 = Date.now();
  const sessionId = o.sessionId ?? 'default-session';
  const done = (data: T, source: CallSource, creditsSpent: number, cached = false): { data: T; meta: CallMeta } =>
    ({ data, meta: { product: o.product, source, creditsSpent: round(creditsSpent),
       cached, model: o.model, latencyMs: Date.now() - t0 } satisfies CallMeta });

  if (sarvamMode() === 'mock') return done(await o.fallback(), 'mock', 0);
  if (o.signal?.aborted) throw abortError();
  // A NaN/negative estimate would silently bypass every cap comparison.
  if (!Number.isFinite(o.estimatedInr) || o.estimatedInr < 0) {
    meterState.fallbacks++;
    return done(await o.fallback(), 'seed-fallback', 0);
  }

  const cacheKey = o.cacheKey ? hashCacheKey(o.cacheKey) : undefined;
  if (cacheKey) {
    const hit = responseCache.get(cacheKey);
    if (hit !== undefined) return done(hit as T, 'live', 0, true);
  }

  const productBreaker = breakerFor(o.product);
  try {
    checkCaps(sessionId, o.estimatedInr); // cap breach ≠ API failure: no breaker trip
  } catch (err) {
    if (err instanceof CreditCapError) {
      meterState.fallbacks++;
      return done(await o.fallback(), 'seed-fallback', 0);
    }
    throw err;
  }
  if (!productBreaker.tryAcquire()) { // open, or half-open probe taken
    meterState.fallbacks++;
    return done(await o.fallback(), 'seed-fallback', 0);
  }

  reserve(sessionId, o.estimatedInr);
  const timeoutMs = o.timeoutMs ?? PRODUCT_TIMEOUT_MS[o.product];
  const ctrl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; ctrl.abort(); }, timeoutMs);
  const onCallerAbort = (): void => ctrl.abort();
  o.signal?.addEventListener('abort', onCallerAbort, { once: true });

  const livePromise = (async () => o.live(ctrl.signal))();
  // Reservation + spend reconcile when the UNDERLYING call settles, even if
  // this caller already timed out/aborted — Sarvam may still bill it.
  let settled = false;
  const reconcile = (ok: boolean): void => {
    if (settled) return; settled = true;
    releaseReservation(sessionId, o.estimatedInr);
    if (ok) recordSpend(o.product, sessionId, o.estimatedInr);
  };
  livePromise.then((data) => {
    reconcile(true);
    // A call that lands after caller timeout/abort still paid: cache it,
    // so the retry/prefetch that follows is free instead of double-billing.
    if (cacheKey) responseCache.set(cacheKey, data);
  }, () => reconcile(false));

  try {
    const data = await Promise.race([
      livePromise,
      new Promise<never>((_, rej) => {
        ctrl.signal.addEventListener('abort', () => rej(
          timedOut ? new SarvamTimeoutError(o.product, timeoutMs) : abortError(),
        ), { once: true });
      }),
    ]);
    productBreaker.recordSuccess();
    recordLatency(o.product, Date.now() - t0);
    if (cacheKey) responseCache.set(cacheKey, data);
    return done(data, 'live', o.estimatedInr);
  } catch (err) {
    if ((err as Error)?.name === 'AbortError' && !timedOut) {
      // Caller walked away: not an API failure, no fallback theatre.
      // Release the half-open probe slot if we held it.
      productBreaker.releaseProbe();
      throw err;
    }
    recordLatency(o.product, Date.now() - t0);
    if (err instanceof SarvamApiError && err.status === 429) {
      productBreaker.openFor(err.retryAfterMs ?? 5_000); // honour Retry-After
    } else if (err instanceof SarvamValidationError || err instanceof SarvamConfigError) {
      // Our bug, not Sarvam's health — release any half-open probe slot
      // without resetting failure count or masking an ongoing outage.
      productBreaker.releaseProbe();
    } else {
      productBreaker.recordFailure(); // 5xx / auth / network / timeout
    }
    meterState.fallbacks++;
    const fb = done(await o.fallback(), 'seed-fallback', 0);
    if (err instanceof SarvamApiError) fb.meta.error = err.detail ?? parseSarvamErrorDetail(err.status, null);
    else if (err instanceof SarvamTimeoutError) fb.meta.error = { status: 504, code: 'TIMEOUT', message: err.message };
    else if (err instanceof CreditCapError) fb.meta.error = { status: 402, code: 'CREDIT_CAP', message: redact(err.message) };
    return fb;
  } finally {
    clearTimeout(timer);
    o.signal?.removeEventListener('abort', onCallerAbort);
  }
}

/** Test/dev helper: wipe meter, cache, breakers, reservations, in-flight. */
export function resetGuardForTests(): void {
  meterState.dailySpent = 0;
  meterState.sessions.clear();
  meterState.byProduct.clear();
  meterState.fallbacks = 0;
  meterState.reservedDaily = 0;
  meterState.reservedSessions.clear();
  meterState.latency.clear();
  inflight.clear();
  responseCache.clear();
  breaker.reset();
  for (const b of productBreakers.values()) b.reset();
  productBreakers.clear();
}
