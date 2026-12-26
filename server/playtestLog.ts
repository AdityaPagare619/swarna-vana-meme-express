/**
 * Real persistent playtest telemetry & deterministic A/B test logger.
 * Writes append-only JSONL to `logs/playtest-events.jsonl` (gitignored).
 * NEVER writes API keys, Authorization headers, raw audio blobs, or svc- IDs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

export type AbVariant = 'A' | 'B';

export interface PlaytestEvent {
  ts: string;
  kind: 'turn' | 'ambient' | 'ambient_voices' | 'transcribe' | 'models' | 'ivc_clone' | 'ivc_speak' | 'ivc_delete' | 'speak' | 'rhyme_clash' | 'generate_event' | 'apna_state' | 'khidki_explain' | 'khidki_verse';
  sessionId: string;
  abVariant: AbVariant;
  abArmLabel: string;
  routeId?: string;
  lang?: string;
  coach?: string;
  npc?: string;
  mode?: string;
  status: number;
  totalMs: number;
  source?: string;
  modelUsed?: string;
  creditsSpent?: number;
  playerPreview?: string;
  npcNativePreview?: string;
  npcGlossPreview?: string;
  reaction?: string;
  intent?: string;
  politeness?: number;
  evalVerdict?: string;
  evalScore?: number;
  hasAudio?: boolean;
  audioBytes?: number;
  hasLesson?: boolean;
  hasRecast?: boolean;
  transcriptPreview?: string;
  error?: string;
}

const LOG_DIR = path.resolve(process.cwd(), 'logs');
export const PLAYTEST_LOG_FILE = path.join(LOG_DIR, 'playtest-events.jsonl');

const SECRET_RE = /(api-subscription-key|bearer\s+[a-z0-9._-]+|sk_[a-z0-9_-]{8,}|svc-[a-z0-9-]{4,})/gi;

function scrub(v: unknown, maxLen = 140): string | undefined {
  if (typeof v !== 'string') return undefined;
  const trimmed = v.replace(/\s+/g, ' ').trim();
  if (!trimmed) return undefined;
  return trimmed.replace(SECRET_RE, '[REDACTED]').slice(0, maxLen);
}

/** Deterministic 50/50 A/B assignment per sessionId (or explicit override). */
export function assignAbVariant(sessionId: string, override?: string): { variant: AbVariant; label: string } {
  const norm = override?.toUpperCase();
  const variant: AbVariant =
    norm === 'A' || norm === 'B'
      ? norm
      : (createHash('sha256').update(sessionId || 'anon').digest()[0] % 2 === 0 ? 'A' : 'B');
  return {
    variant,
    label: variant === 'A' ? 'concise-direct' : 'culture-hook-first',
  };
}

export function logPlaytestEvent(ev: PlaytestEvent): void {
  try {
    fs.mkdirSync(LOG_DIR, { recursive: true });
    const safe: PlaytestEvent = {
      ...ev,
      playerPreview: scrub(ev.playerPreview, 120),
      npcNativePreview: scrub(ev.npcNativePreview, 120),
      npcGlossPreview: scrub(ev.npcGlossPreview, 140),
      transcriptPreview: scrub(ev.transcriptPreview, 120),
      error: scrub(ev.error, 160),
    };
    fs.appendFileSync(PLAYTEST_LOG_FILE, `${JSON.stringify(safe)}\n`, 'utf8');
  } catch {
    // Logging must never break gameplay.
  }
}

function percentile(sorted: number[], p: number): number {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p));
  return Math.round(sorted[idx]);
}

export function summarizePlaytestLogs(): Record<string, unknown> {
  if (!fs.existsSync(PLAYTEST_LOG_FILE)) {
    return { totalEvents: 0, logFile: PLAYTEST_LOG_FILE, byKind: {}, byVariant: {}, recent: [] };
  }
  const lines = fs.readFileSync(PLAYTEST_LOG_FILE, 'utf8').split('\n').filter(Boolean);
  const events: PlaytestEvent[] = [];
  for (const line of lines) {
    try { events.push(JSON.parse(line) as PlaytestEvent); } catch { /* skip corrupt line */ }
  }
  const byKind: Record<string, number> = {};
  const bySource: Record<string, number> = {};
  const byNpc: Record<string, number> = {};
  const byCoach: Record<string, number> = {};
  const variantStats: Record<AbVariant, { turns: number; audioOk: number; credits: number; ms: number[]; scoreSum: number; scoreN: number; errors: number }> = {
    A: { turns: 0, audioOk: 0, credits: 0, ms: [], scoreSum: 0, scoreN: 0, errors: 0 },
    B: { turns: 0, audioOk: 0, credits: 0, ms: [], scoreSum: 0, scoreN: 0, errors: 0 },
  };
  let totalCredits = 0;
  let errorCount = 0;
  let voiceInputs = 0;
  let audioDelivered = 0;

  for (const e of events) {
    byKind[e.kind] = (byKind[e.kind] ?? 0) + 1;
    if (e.source) bySource[e.source] = (bySource[e.source] ?? 0) + 1;
    if (e.npc) byNpc[e.npc] = (byNpc[e.npc] ?? 0) + 1;
    if (e.coach) byCoach[e.coach] = (byCoach[e.coach] ?? 0) + 1;
    if (e.creditsSpent) totalCredits += e.creditsSpent;
    if (e.status >= 400 || e.error) errorCount++;
    if (e.kind === 'transcribe') voiceInputs++;
    if (e.kind === 'turn' && e.hasAudio) audioDelivered++;

    const vs = variantStats[e.abVariant === 'B' ? 'B' : 'A'];
    if (e.kind === 'turn') {
      vs.turns++;
      if (e.hasAudio) vs.audioOk++;
      if (e.creditsSpent) vs.credits += e.creditsSpent;
      if (Number.isFinite(e.totalMs)) vs.ms.push(e.totalMs);
      if (typeof e.evalScore === 'number') { vs.scoreSum += e.evalScore; vs.scoreN++; }
      if (e.status >= 400 || e.error) vs.errors++;
    }
  }

  const formatVariant = (v: typeof variantStats['A'], label: string) => {
    const s = [...v.ms].sort((a, b) => a - b);
    return {
      label,
      turns: v.turns,
      audioRate: v.turns ? Number((v.audioOk / v.turns).toFixed(2)) : 0,
      avgEvalScore: v.scoreN ? Number((v.scoreSum / v.scoreN).toFixed(3)) : null,
      creditsSpent: Number(v.credits.toFixed(6)),
      p50Ms: percentile(s, 0.5),
      p95Ms: percentile(s, 0.95),
      errors: v.errors,
    };
  };

  return {
    totalEvents: events.length,
    logFile: PLAYTEST_LOG_FILE,
    totalCreditsLogged: Number(totalCredits.toFixed(6)),
    errorCount,
    voiceInputs,
    audioDelivered,
    byKind,
    bySource,
    byCoach,
    byNpc,
    abComparison: {
      A: formatVariant(variantStats.A, 'concise-direct'),
      B: formatVariant(variantStats.B, 'culture-hook-first'),
    },
    recent: events.slice(-12),
  };
}
