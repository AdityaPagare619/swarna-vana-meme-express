// Hybrid key model caps (Aditya, 27 Dec 2026): host server key pays for
// judges with bounded burn; BYOK header bypasses caps entirely (user's
// own credits). Three ceilings on HOST-paid live calls only:
//   per-IP rate      15 live calls/min/IP   (SVE_CAP_IP_PER_MIN)
//   per-session      40 live turns/session  (SVE_CAP_SESSION_TURNS)
//   global daily     600 live turns/day     (SVE_CAP_DAILY_TURNS)
// Voice clone counts 5 turns. Session count rides a signed cookie
// (stateless across serverless instances); IP window + daily counter are
// per-instance in-memory (hackathon-acceptable, documented in
// docs/HYBRID_KEY.md — worst case multiplies ceilings by warm instances,
// still bounded; INR guard caps in guard.ts remain the hard backstop).
// Cap exceeded ≠ error wall: caller degrades to honest scripted fallback.
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

export interface CapConfig { ipPerMin: number; sessionTurns: number; dailyTurns: number }
export function capConfig(env: NodeJS.ProcessEnv = process.env): CapConfig {
  const n = (k: string, d: number) => {
    const v = Number(env[k]);
    return Number.isFinite(v) && v > 0 ? Math.floor(v) : d;
  };
  return {
    ipPerMin: n('SVE_CAP_IP_PER_MIN', 15),
    sessionTurns: n('SVE_CAP_SESSION_TURNS', 40),
    dailyTurns: n('SVE_CAP_DAILY_TURNS', 600),
  };
}

/** Turn cost by request kind. 0 = never charges (health/validate/local). */
export function capCost(kind: string | undefined): number {
  switch (kind) {
    case 'validate_key': case 'models': case 'apna_state': case 'ivc_delete':
      return 0;
    case 'ivc_clone':
      return 5;
    default:
      return 1; // turn, speak, transcribe, ambient*, khidki*, rhyme_clash, generate_event, ivc_speak
  }
}

export type CapReason = 'ip_rate' | 'session' | 'daily';
export interface CapDecision {
  allowed: boolean;
  reason?: CapReason;
  cost: number;
  sessionUsed: number;
  sessionLimit: number;
  /** Set-Cookie value to persist the signed session counter. */
  setCookie: string;
}

const COOKIE = 'sve_cap';
const secret = (env: NodeJS.ProcessEnv = process.env): string =>
  env.SVE_CAP_SECRET?.trim() || env.SARVAM_API_KEY?.trim() || 'sve-dev-cap-secret';

interface SessionState { sid: string; used: number; day: string }
const today = (now: number): string => new Date(now).toISOString().slice(0, 10);

function sign(payload: string, env?: NodeJS.ProcessEnv): string {
  return createHmac('sha256', secret(env)).update(payload).digest('base64url').slice(0, 32);
}
export function encodeSession(s: SessionState, env?: NodeJS.ProcessEnv): string {
  const payload = Buffer.from(JSON.stringify(s)).toString('base64url');
  return `${payload}.${sign(payload, env)}`;
}
export function decodeSession(cookieHeader: string | undefined, now: number, env?: NodeJS.ProcessEnv): SessionState {
  const fresh = (): SessionState => ({ sid: randomUUID(), used: 0, day: today(now) });
  if (!cookieHeader) return fresh();
  const raw = cookieHeader.split(';').map((p) => p.trim())
    .find((p) => p.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  if (!raw) return fresh();
  const [payload, sig] = raw.split('.');
  if (!payload || !sig) return fresh();
  const expected = sign(payload, env);
  const a = Buffer.from(sig); const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return fresh(); // forged → new session
  try {
    const s = JSON.parse(Buffer.from(payload, 'base64url').toString()) as SessionState;
    if (typeof s.used !== 'number' || s.day !== today(now)) return fresh();
    return { sid: String(s.sid).slice(0, 64), used: Math.max(0, Math.floor(s.used)), day: s.day };
  } catch { return fresh(); }
}

// Per-instance state: IP sliding window + global daily counter.
const ipHits = new Map<string, number[]>();
let dailyDay = '';
let dailyUsed = 0;
export function resetCapsForTests(): void { ipHits.clear(); dailyDay = ''; dailyUsed = 0; }
export function dailyUsedNow(now = Date.now()): number {
  return dailyDay === today(now) ? dailyUsed : 0;
}

/**
 * Charge one host-paid live request. BYOK requests must NOT call this.
 * On denial nothing is charged (session cookie still refreshed).
 */
export function chargeHostCall(opts: {
  kind?: string; ip: string; cookieHeader?: string; now?: number;
  config?: CapConfig; env?: NodeJS.ProcessEnv;
}): CapDecision {
  const now = opts.now ?? Date.now();
  const cfg = opts.config ?? capConfig(opts.env);
  const cost = capCost(opts.kind);
  const session = decodeSession(opts.cookieHeader, now, opts.env);
  const cookie = (used: number): string =>
    `${COOKIE}=${encodeSession({ ...session, used }, opts.env)}; Path=/; Max-Age=86400; HttpOnly; SameSite=Lax`;
  const base = { cost, sessionUsed: session.used, sessionLimit: cfg.sessionTurns, setCookie: cookie(session.used) };
  if (cost === 0) return { allowed: true, ...base };

  if (dailyDay !== today(now)) { dailyDay = today(now); dailyUsed = 0; }
  const hits = (ipHits.get(opts.ip) ?? []).filter((t) => now - t < 60_000);
  if (hits.length + cost > cfg.ipPerMin) { ipHits.set(opts.ip, hits); return { allowed: false, reason: 'ip_rate', ...base }; }
  if (session.used + cost > cfg.sessionTurns) return { allowed: false, reason: 'session', ...base };
  if (dailyUsed + cost > cfg.dailyTurns) return { allowed: false, reason: 'daily', ...base };

  for (let i = 0; i < cost; i++) hits.push(now);
  ipHits.set(opts.ip, hits);
  if (ipHits.size > 5000) ipHits.clear(); // crude bound; window is 1 min anyway
  dailyUsed += cost;
  const used = session.used + cost;
  return { allowed: true, cost, sessionUsed: used, sessionLimit: cfg.sessionTurns, setCookie: cookie(used) };
}

export const CAPPED_MESSAGE = 'Live limit reached — add your key for unlimited';
