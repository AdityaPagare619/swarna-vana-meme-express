// Swarna Vana Express — learning engine (Amendment 3: backend is core).
//
// Pure, deterministic TypeScript. No network, no clock reads, no mutation of
// inputs: every function takes `now` (epoch ms) explicitly and returns fresh
// objects, so the orchestrator can persist/replay state and tests can pin
// exact timelines. Live Sarvam products plug in at the seams:
//   - EmbeddingGemma-2 vectors are injected into planWeave (mock embeddings
//     are the deterministic keyless stand-in, same shape).
//   - Prism politeness scores feed coachRegister (both the 0–1 contract
//     scale and Prism's raw 2–10 scale are accepted).
//
// The pedagogy loop, end to end:
//   overhear (lurk in gossip) → clip (ticket-punch the word) → use (say it
//   back to an NPC) → master (use it correctly, spaced, in more than one
//   context). SM-2-lite scheduling decides when a word resurfaces; the weave
//   planner picks upcoming coach phrases that naturally re-teach struggled
//   words; the curriculum tracker keeps all 8 speech acts × 5 coaches in
//   play and always knows the next-best quest.

import { ACTS, COACHES } from '../shared/contracts.js';
import type { CoachId, Phrase, SpeechAct, WordClip } from '../shared/contracts.js';

const MINUTE = 60_000;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const clamp01 = (n: number) => clamp(n, 0, 1);
const round4 = (n: number) => Math.round(n * 10_000) / 10_000;

function assertNow(now: number): void {
  if (!Number.isFinite(now)) throw new TypeError(`learning: now must be finite epoch ms (got ${now})`);
}

/* ============================================================ mastery model */

export type MasteryState = 'overhear' | 'clip' | 'use' | 'master';
export type EvidenceKind = 'overheard' | 'clipped' | 'used' | 'struggled';

export interface WordEvidence {
  /** Times the word washed over the player in gossip/ambient lines. */
  overheard: number;
  /** Times the player ticket-punched (clipped) it. */
  clipped: number;
  /** Times the player tried to say it back (right or wrong). */
  uses: number;
  /** Uses Prism/105B judged correct in context. */
  correctUses: number;
  /** Correct uses separated from the previous correct use by real spacing. */
  spacedCorrectUses: number;
  /** Times the player froze, misused it, or asked for help with it. */
  struggles: number;
  /** Spaced-repetition reviews (recognition), distinct from production. */
  reviews: number;
  passes: number;
  fails: number;
}

export interface WordMemory {
  /** Stable key: caller id, else the native form. */
  id: string;
  native: string;
  phonetic: string;
  gloss: string;
  /** Speech act the word was first clipped from, when known. */
  act?: SpeechAct;
  homeCoach?: CoachId;
  state: MasteryState;
  evidence: WordEvidence;
  /** SM-2 ease factor, 1.3 (hard word) – 2.8 (easy word). Starts 2.5. */
  ease: number;
  /** Current review interval in minutes (train-session scale, capped 7d). */
  intervalMinutes: number;
  /** Consecutive successful reviews since the last lapse. */
  repetitions: number;
  lapses: number;
  /** When the word should next resurface (epoch ms). */
  dueAt: number;
  firstSeenAt: number;
  lastSeenAt: number;
  lastReviewedAt?: number;
  lastCorrectUseAt?: number;
  /** Distinct coaches where the player has used the word correctly. */
  coachesUsed: CoachId[];
  /** Distinct speech acts the player has used the word correctly in. */
  actsUsed: SpeechAct[];
  /** True after a review lapse demoted a mastered word back to `use`. */
  masteryDemoted: boolean;
}

export const EASE_START = 2.5;
export const EASE_MIN = 1.3;
export const EASE_MAX = 2.8;
/** First weave-back after clipping: soon, while the sound is still warm. */
export const FIRST_WEAVE_MINUTES = 3;
export const RELEARN_MINUTES = 2;
export const MAX_INTERVAL_MINUTES = 7 * 24 * 60; // a week: next journey
/** Correct uses needed for mastery (plus spacing + breadth, see below). */
export const MASTER_CORRECT_USES = 3;

const emptyEvidence = (): WordEvidence => ({
  overheard: 0, clipped: 0, uses: 0, correctUses: 0, spacedCorrectUses: 0,
  struggles: 0, reviews: 0, passes: 0, fails: 0,
});

export interface CreateWordOptions {
  id?: string;
  act?: SpeechAct;
  coach?: CoachId;
  /** Player clipped it in the same beat they first heard it. */
  clipped?: boolean;
}

export function createWordMemory(
  clip: WordClip, now: number, opts: CreateWordOptions = {},
): WordMemory {
  assertNow(now);
  if (!clip.native.trim()) throw new TypeError('learning: word clip needs a native form');
  const evidence = emptyEvidence();
  evidence.overheard = 1; // you cannot clip what you never overheard
  const clipped = opts.clipped ?? false;
  if (clipped) evidence.clipped = 1;
  return {
    id: opts.id ?? clip.native,
    native: clip.native,
    phonetic: clip.phonetic,
    gloss: clip.gloss,
    ...(opts.act ? { act: opts.act } : {}),
    ...(opts.coach ? { homeCoach: opts.coach } : {}),
    state: clipped ? 'clip' : 'overhear',
    evidence,
    ease: EASE_START,
    intervalMinutes: clipped ? FIRST_WEAVE_MINUTES : 0,
    repetitions: 0,
    lapses: 0,
    dueAt: clipped ? now + FIRST_WEAVE_MINUTES * MINUTE : now,
    firstSeenAt: now,
    lastSeenAt: now,
    coachesUsed: [],
    actsUsed: [],
    masteryDemoted: false,
  };
}

/**
 * The mastery gate, in one place. `master` is earned, never granted by a
 * single good moment: ≥3 correct uses, at least one of them spaced away
 * from the previous, and breadth — correct use in ≥2 coaches or ≥2 acts.
 * A lapse demotes master → use until the next correct use/review.
 */
export function deriveMasteryState(m: WordMemory): MasteryState {
  const e = m.evidence;
  const breadth = m.coachesUsed.length >= 2 || m.actsUsed.length >= 2;
  if (!m.masteryDemoted && e.correctUses >= MASTER_CORRECT_USES &&
      e.spacedCorrectUses >= 1 && breadth) return 'master';
  if (e.uses > 0) return 'use';
  if (e.clipped > 0) return 'clip';
  return 'overhear';
}

/** 0–1 progress score for UI (ticket stub filling with brass). */
export function masteryScore(m: WordMemory): number {
  const base: Record<MasteryState, number> = { overhear: 0.1, clip: 0.3, use: 0.55, master: 0.9 };
  const e = m.evidence;
  const bonus =
    Math.min(0.05, e.overheard * 0.01) +
    Math.min(0.05, (e.correctUses / MASTER_CORRECT_USES) * 0.05) +
    (e.spacedCorrectUses > 0 ? 0.03 : 0) +
    (m.coachesUsed.length >= 2 || m.actsUsed.length >= 2 ? 0.02 : 0);
  const penalty = Math.min(0.1, e.struggles * 0.02 + m.lapses * 0.03);
  return round4(clamp01(base[m.state] + bonus - penalty));
}

/** Human-readable "what's missing" — the quest hint under a word card. */
export function explainMastery(m: WordMemory): {
  state: MasteryState; score: number; missing: string[];
} {
  const e = m.evidence;
  const missing: string[] = [];
  if (m.state === 'overhear') missing.push('clip it when you hear it again');
  if (e.clipped > 0 && e.uses === 0) missing.push('say it back to someone');
  if (e.correctUses < MASTER_CORRECT_USES)
    missing.push(`use it correctly ${MASTER_CORRECT_USES - e.correctUses} more time(s)`);
  if (e.spacedCorrectUses < 1 && e.correctUses > 0)
    missing.push('use it again after a gap, not back-to-back');
  if (m.coachesUsed.length < 2 && m.actsUsed.length < 2 && e.correctUses > 0)
    missing.push('use it in a different coach or a different kind of moment');
  if (m.masteryDemoted) missing.push('one clean use or review to win mastery back');
  return { state: m.state, score: masteryScore(m), missing };
}

export interface EvidenceEvent {
  kind: EvidenceKind;
  coach?: CoachId;
  act?: SpeechAct;
  /** For `used`: did Prism/105B judge it correct? Defaults true. */
  correct?: boolean;
}

/** Fold one learning event into a word. Returns a new memory; input intact. */
export function recordEvidence(m: WordMemory, event: EvidenceEvent, now: number): WordMemory {
  assertNow(now);
  const next: WordMemory = {
    ...m,
    evidence: { ...m.evidence },
    coachesUsed: [...m.coachesUsed],
    actsUsed: [...m.actsUsed],
    lastSeenAt: now,
  };
  const e = next.evidence;
  switch (event.kind) {
    case 'overheard':
      e.overheard += 1;
      break;
    case 'clipped':
      e.clipped += 1;
      if (e.clipped === 1) {
        next.intervalMinutes = Math.max(next.intervalMinutes, FIRST_WEAVE_MINUTES);
        next.dueAt = now + FIRST_WEAVE_MINUTES * MINUTE;
      }
      break;
    case 'used': {
      e.uses += 1;
      if (event.correct ?? true) {
        // Spacing is measured between correct uses, not from dueAt — three
        // rapid-fire uses in one bay must not fake a spaced repetition.
        const gapNeeded = Math.max(5, next.intervalMinutes * 0.5) * MINUTE;
        if (next.lastCorrectUseAt !== undefined && now - next.lastCorrectUseAt >= gapNeeded)
          e.spacedCorrectUses += 1;
        e.correctUses += 1;
        next.lastCorrectUseAt = now;
        next.masteryDemoted = false;
        if (event.coach && !next.coachesUsed.includes(event.coach))
          next.coachesUsed.push(event.coach);
        const act = event.act ?? next.act;
        if (act && !next.actsUsed.includes(act)) next.actsUsed.push(act);
      }
      break;
    }
    case 'struggled':
      e.struggles += 1;
      next.ease = clamp(round4(next.ease - 0.05), EASE_MIN, EASE_MAX);
      // Bring the weave-back closer; one stumble never demotes mastery.
      if (e.clipped > 0)
        next.dueAt = Math.min(next.dueAt, now + RELEARN_MINUTES * MINUTE);
      break;
  }
  next.state = deriveMasteryState(next);
  return next;
}

/* ============================================ spaced-repetition director */

export type ReviewGradeLabel = 'again' | 'hard' | 'good' | 'easy';
/** SM-2 quality 0–5, or a friendly label (again=1, hard=3, good=4, easy=5). */
export type ReviewGrade = number | ReviewGradeLabel;

const GRADE_LABELS: Record<ReviewGradeLabel, number> = { again: 1, hard: 3, good: 4, easy: 5 };

export function normaliseGrade(grade: ReviewGrade): number {
  const q = typeof grade === 'string' ? GRADE_LABELS[grade] : grade;
  if (!Number.isFinite(q)) throw new TypeError(`learning: bad review grade ${String(grade)}`);
  return clamp(Math.round(q), 0, 5);
}

export interface ReviewOutcome {
  memory: WordMemory;
  grade: number;
  passed: boolean;
  /** Interval before → after, minutes. */
  previousIntervalMinutes: number;
  intervalMinutes: number;
  dueAt: number;
}

/**
 * SM-2-lite, tuned to a train journey instead of a calendar: intervals are
 * minutes (5 → 20 → ×ease, capped at a week for the next journey), a lapse
 * drops the word back into gossip within 2 minutes, and passing a review
 * late earns an overdue bonus — remembering after a long gap is stronger
 * evidence than remembering on schedule. Reviewing an overheard-only word
 * clips it first (you cannot review what was never punched).
 */
export function applyReview(m: WordMemory, grade: ReviewGrade, now: number): ReviewOutcome {
  assertNow(now);
  const q = normaliseGrade(grade);
  const passed = q >= 3;
  let base = m;
  if (m.evidence.clipped === 0) base = recordEvidence(m, { kind: 'clipped' }, now);

  const previousIntervalMinutes = base.intervalMinutes;
  // Classic SM-2 ease update, clamped to our band.
  const ease = clamp(
    round4(base.ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))),
    EASE_MIN, EASE_MAX,
  );

  let intervalMinutes: number;
  let repetitions: number;
  let lapses = base.lapses;
  let masteryDemoted = base.masteryDemoted;
  if (passed) {
    repetitions = base.repetitions + 1;
    if (repetitions === 1) intervalMinutes = 5;
    else if (repetitions === 2) intervalMinutes = 20;
    else intervalMinutes = Math.max(20, previousIntervalMinutes) * ease;
    if (q === 3) intervalMinutes *= 0.8;       // hard: keep it closer
    if (q === 5) intervalMinutes *= 1.3;       // easy: push it out
    if (q >= 4 && now > base.dueAt) {          // overdue bonus, capped +50%
      const overdueRatio = (now - base.dueAt) / MINUTE / Math.max(previousIntervalMinutes, 1);
      intervalMinutes *= 1 + Math.min(0.5, overdueRatio * 0.1);
    }
    masteryDemoted = false;
  } else {
    repetitions = 0;
    lapses += 1;
    intervalMinutes = RELEARN_MINUTES;
    if (base.state === 'master') masteryDemoted = true;
  }
  intervalMinutes = round4(clamp(intervalMinutes, RELEARN_MINUTES, MAX_INTERVAL_MINUTES));

  const memory: WordMemory = {
    ...base,
    evidence: {
      ...base.evidence,
      reviews: base.evidence.reviews + 1,
      passes: base.evidence.passes + (passed ? 1 : 0),
      fails: base.evidence.fails + (passed ? 0 : 1),
    },
    coachesUsed: [...base.coachesUsed],
    actsUsed: [...base.actsUsed],
    ease,
    intervalMinutes,
    repetitions,
    lapses,
    masteryDemoted,
    dueAt: now + intervalMinutes * MINUTE,
    lastSeenAt: now,
    lastReviewedAt: now,
    state: 'clip', // placeholder, derived below
  };
  memory.state = deriveMasteryState(memory);
  return { memory, grade: q, passed, previousIntervalMinutes, intervalMinutes, dueAt: memory.dueAt };
}

export const isDue = (m: WordMemory, now: number): boolean =>
  m.evidence.clipped > 0 && m.dueAt <= now;

/** Heuristic recall probability now: decays with time since last contact,
 *  slower for words on long intervals. For UI warmth, not grading. */
export function estimateRetention(m: WordMemory, now: number): number {
  assertNow(now);
  const stability = Math.max(m.intervalMinutes, FIRST_WEAVE_MINUTES);
  const elapsed = Math.max(0, (now - m.lastSeenAt) / MINUTE);
  return round4(clamp(Math.exp(-elapsed / (stability * 3)), 0.02, 1));
}

export interface DuePick {
  memory: WordMemory;
  overdueMinutes: number;
  /** Higher = weave sooner: overdue ratio + hardness + lapse history. */
  urgency: number;
  reason: string;
}

const urgencyOf = (m: WordMemory, now: number): number =>
  Math.max(0, (now - m.dueAt) / MINUTE) / Math.max(m.intervalMinutes, 1) +
  Math.max(0, EASE_START - m.ease) + m.lapses * 0.25 + m.evidence.struggles * 0.1;

const byUrgencyThenId = (a: DuePick, b: DuePick): number =>
  b.urgency - a.urgency || a.memory.id.localeCompare(b.memory.id);

/** Words due for resurfacing now, most urgent first. Deterministic ties. */
export function dueQueue(memories: WordMemory[], now: number, limit = 5): DuePick[] {
  assertNow(now);
  return memories
    .filter((m) => isDue(m, now))
    .map((memory) => ({
      memory,
      overdueMinutes: round4((now - memory.dueAt) / MINUTE),
      urgency: round4(urgencyOf(memory, now)),
      reason: memory.lapses > 0 ? 'lapsed before — catch it in gossip soon'
        : memory.evidence.struggles > 0 ? 'struggled with it — weave it back gently'
        : 'due for its next hearing',
    }))
    .sort(byUrgencyThenId)
    .slice(0, Math.max(0, limit));
}

export interface ReviewPlanPick extends DuePick {
  dueInMinutes: number;
  when: 'overdue' | 'due' | 'upcoming';
}

/** Director's plan for the next stretch of journey: due words plus those
 *  coming due within the horizon, so gossip can be seeded ahead of time. */
export function planReviews(
  memories: WordMemory[], now: number,
  opts: { limit?: number; horizonMinutes?: number } = {},
): ReviewPlanPick[] {
  assertNow(now);
  const horizon = (opts.horizonMinutes ?? 15) * MINUTE;
  return memories
    .filter((m) => m.evidence.clipped > 0 && m.dueAt <= now + horizon)
    .map((memory) => {
      const dueInMinutes = round4((memory.dueAt - now) / MINUTE);
      return {
        memory,
        overdueMinutes: round4(Math.max(0, -dueInMinutes)),
        dueInMinutes,
        urgency: round4(urgencyOf(memory, now)),
        when: (dueInMinutes < -1 ? 'overdue' : dueInMinutes <= 1 ? 'due' : 'upcoming') as
          ReviewPlanPick['when'],
        reason: dueInMinutes > 1 ? `comes due in ${Math.ceil(dueInMinutes)} min — seed it in gossip`
          : memory.lapses > 0 ? 'lapsed before — catch it in gossip soon'
          : 'due for its next hearing',
      };
    })
    .sort(byUrgencyThenId)
    .slice(0, Math.max(0, opts.limit ?? 5));
}

export interface StruggledPick {
  memory: WordMemory;
  struggleScore: number;
  reasons: string[];
}

/** Which clipped words is the player actually fighting? Feeds the weave. */
export function struggledWords(memories: WordMemory[], now: number, limit = 5): StruggledPick[] {
  assertNow(now);
  return memories
    .filter((m) => m.evidence.clipped > 0 && m.state !== 'master')
    .map((memory) => {
      const e = memory.evidence;
      const reasons: string[] = [];
      if (e.struggles > 0) reasons.push(`froze on it ${e.struggles}×`);
      if (memory.lapses > 0) reasons.push(`lapsed ${memory.lapses}× in review`);
      if (e.fails > 0) reasons.push(`${e.fails} failed review(s)`);
      if (memory.ease < 2.1) reasons.push('ease has dropped — it is not sticking');
      if (memory.state === 'clip' && e.uses === 0) reasons.push('clipped but never dared to say it');
      if (isDue(memory, now)) reasons.push('overdue for a rehearing');
      const struggleScore = round4(
        e.struggles * 2 + memory.lapses * 3 + e.fails +
        Math.max(0, EASE_START - memory.ease) * 2 +
        (memory.state === 'clip' && e.uses === 0 ? 1 : 0) +
        (isDue(memory, now) ? 0.5 : 0) -
        e.correctUses * 0.5,
      );
      return { memory, struggleScore, reasons };
    })
    .filter((p) => p.struggleScore > 0)
    .sort((a, b) => b.struggleScore - a.struggleScore || a.memory.id.localeCompare(b.memory.id))
    .slice(0, Math.max(0, limit));
}

export interface MasterySummary {
  total: number;
  byState: Record<MasteryState, number>;
  averageScore: number;
  /** Native forms, for TurnRequest.clippedWords / masteredWords. */
  clippedWords: string[];
  masteredWords: string[];
}

export function summarizeMastery(memories: WordMemory[]): MasterySummary {
  const byState: Record<MasteryState, number> = { overhear: 0, clip: 0, use: 0, master: 0 };
  for (const m of memories) byState[m.state] += 1;
  return {
    total: memories.length,
    byState,
    averageScore: memories.length
      ? round4(memories.reduce((s, m) => s + masteryScore(m), 0) / memories.length) : 0,
    clippedWords: memories.filter((m) => m.evidence.clipped > 0).map((m) => m.native),
    masteredWords: memories.filter((m) => m.state === 'master').map((m) => m.native),
  };
}

/* ====================================== EmbeddingGemma-2 weave planner */

/** Cosine similarity in [-1, 1]. Zero vectors score 0, never NaN.
 *  Length mismatch compares the shared prefix (live vectors are uniform;
 *  this keeps a stray mock vector from crashing a turn). */
export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  const n = Math.min(a.length, b.length);
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < n; i++) {
    const x = a[i] ?? 0, y = b[i] ?? 0;
    if (!Number.isFinite(x) || !Number.isFinite(y))
      throw new TypeError('learning: embedding contains a non-finite value');
    dot += x * y; na += x * x; nb += y * y;
  }
  if (na === 0 || nb === 0) return 0;
  return round4(clamp(dot / (Math.sqrt(na) * Math.sqrt(nb)), -1, 1));
}

function fnv1a(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

const tokenise = (text: string): string[] =>
  text.toLowerCase().normalize('NFC').split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/**
 * Deterministic keyless embedding: signed feature hashing over word tokens
 * (weight 1) and character trigrams (weight 0.5), L2-normalised. Same text
 * → same vector, forever; shared vocabulary/trigrams → positive cosine, so
 * the weave planner behaves sensibly before a Sarvam key exists. Live mode
 * swaps in real EmbeddingGemma-2 vectors via planWeave's injection seams.
 */
export function mockEmbedding(text: string, dim = 64): number[] {
  if (!Number.isInteger(dim) || dim < 8) throw new TypeError(`learning: embedding dim must be ≥8 (got ${dim})`);
  const vec = new Array<number>(dim).fill(0);
  const add = (feature: string, weight: number) => {
    const h = fnv1a(feature);
    const idx = h % dim;
    vec[idx] = (vec[idx] ?? 0) + ((h >>> 16) & 1 ? -weight : weight);
  };
  for (const token of tokenise(text)) {
    add(`w:${token}`, 1);
    for (let i = 0; i + 3 <= token.length; i++) add(`t:${token.slice(i, i + 3)}`, 0.5);
  }
  const norm = Math.hypot(...vec);
  return norm === 0 ? vec : vec.map((x) => x / norm);
}

export type StruggledInput =
  | WordMemory
  | (WordClip & { id?: string; weight?: number });

interface NormalisedStruggled {
  id: string; native: string; phonetic: string; gloss: string; weight: number;
}

function normaliseStruggled(input: StruggledInput, now: number): NormalisedStruggled {
  if ('evidence' in input) {
    const pick = struggledWords([input], now, 1)[0];
    return {
      id: input.id, native: input.native, phonetic: input.phonetic, gloss: input.gloss,
      weight: clamp(1 + (pick?.struggleScore ?? 0) / 4, 1, 3),
    };
  }
  return {
    id: input.id ?? input.native, native: input.native, phonetic: input.phonetic,
    gloss: input.gloss, weight: clamp(input.weight ?? 1, 0.1, 5),
  };
}

export interface WeaveMatch {
  wordId: string;
  native: string;
  similarity: number;
  /** The phrase literally contains the word (native or phonetic form). */
  exact: boolean;
  contribution: number;
}

export interface WeavePick {
  phrase: Phrase;
  score: number;
  matchedWords: WeaveMatch[];
  reasons: string[];
}

export interface WeaveInput {
  struggled: StruggledInput[];
  /** Upcoming coach phrases the director may seed into gossip/quests. */
  phrases: Phrase[];
  now?: number;
  limit?: number;
  /** Player's current coach: phrases from here get a small home bonus. */
  coach?: CoachId;
  /** Acts the curriculum wants next: matching phrases get a small bonus. */
  preferActs?: SpeechAct[];
  minScore?: number;
  /** Real EmbeddingGemma-2 vectors, keyed by word id/native and phrase id. */
  embeddings?: Record<string, number[]>;
  /** Or an embed function (live adapter); defaults to mockEmbedding. */
  embed?: (text: string) => number[];
}

const phraseText = (p: Phrase): string =>
  `${p.native} ${p.phonetic} ${p.gloss} ${p.word.native} ${p.word.phonetic} ${p.word.gloss}`;

/**
 * Rank upcoming phrases by how naturally they re-teach struggled words:
 * embedding cosine (semantic neighbourhood) + exact-presence boost (the
 * word itself is in the line) + gloss-token overlap, weighted by how hard
 * the player is fighting each word. Covering a second struggled word adds
 * a discounted bonus, so one rich gossip line can heal two words.
 */
export function planWeave(input: WeaveInput): WeavePick[] {
  const now = input.now ?? 0;
  const embed = input.embed ?? ((t: string) => mockEmbedding(t));
  const words = input.struggled.map((s) => normaliseStruggled(s, now));
  if (!words.length || !input.phrases.length) return [];
  const wordVecs = words.map((w) =>
    input.embeddings?.[w.id] ?? input.embeddings?.[w.native] ??
    embed(`${w.native} ${w.phonetic} ${w.gloss}`));

  const picks = input.phrases.map((phrase) => {
    const vec = input.embeddings?.[phrase.id] ?? embed(phraseText(phrase));
    const haystack = ` ${phraseText(phrase).toLowerCase()} `;
    const glossTokens = new Set(tokenise(phrase.gloss));
    const matches: WeaveMatch[] = words.map((w, i) => {
      const similarity = cosineSimilarity(wordVecs[i] ?? [], vec);
      const exact = [w.native, w.phonetic]
        .some((f) => f.trim().length >= 2 && haystack.includes(f.trim().toLowerCase()));
      const glossHit = tokenise(w.gloss).some((t) => t.length >= 3 && glossTokens.has(t));
      const contribution = round4(w.weight *
        (Math.max(0, similarity) + (exact ? 0.6 : 0) + (glossHit ? 0.15 : 0)));
      return { wordId: w.id, native: w.native, similarity, exact, contribution };
    }).filter((m) => m.contribution > 0.02)
      .sort((a, b) => b.contribution - a.contribution || a.wordId.localeCompare(b.wordId));

    const [top, ...rest] = matches;
    let score = (top?.contribution ?? 0) +
      0.3 * rest.reduce((s, m) => s + m.contribution, 0);
    const reasons: string[] = [];
    if (top?.exact) reasons.push(`says “${top.native}” out loud`);
    else if (top) reasons.push(`lives near “${top.native}” in meaning`);
    if (rest.length) reasons.push(`also re-teaches ${rest.map((m) => `“${m.native}”`).join(', ')}`);
    if (input.coach && phrase.coach === input.coach) { score += 0.05; reasons.push('already in this coach'); }
    if (input.preferActs?.includes(phrase.act)) { score += 0.08; reasons.push(`covers the ${phrase.act} act you need`); }
    return { phrase, score: round4(score), matchedWords: matches, reasons };
  });

  return picks
    .filter((p) => p.score > (input.minScore ?? 0.05))
    .sort((a, b) => b.score - a.score || a.phrase.id.localeCompare(b.phrase.id))
    .slice(0, Math.max(0, input.limit ?? 3));
}

/**
 * Greedy set version: pick a small *set* of lines that together cover the
 * most struggled words, penalising repeated acts/coaches so the gossip
 * does not turn into a drill. Deterministic; ties break by phrase id.
 */
export function planWeaveSet(input: WeaveInput): Array<WeavePick & { marginalScore: number }> {
  const ranked = planWeave({ ...input, limit: input.phrases.length });
  const limit = Math.max(0, input.limit ?? 3);
  const covered = new Set<string>();
  const usedActs = new Map<SpeechAct, number>();
  const usedCoaches = new Map<CoachId, number>();
  const chosen: Array<WeavePick & { marginalScore: number }> = [];
  const pool = [...ranked];
  while (chosen.length < limit && pool.length) {
    let bestIdx = 0;
    let bestMarginal = -Infinity;
    pool.forEach((pick, idx) => {
      const fresh = pick.matchedWords.filter((m) => !covered.has(m.wordId)).length;
      const marginal = pick.score + 0.35 * fresh -
        0.15 * (usedActs.get(pick.phrase.act) ?? 0) -
        0.1 * (usedCoaches.get(pick.phrase.coach) ?? 0);
      if (marginal > bestMarginal ||
          (marginal === bestMarginal && pick.phrase.id < (pool[bestIdx]?.phrase.id ?? ''))) {
        bestMarginal = marginal; bestIdx = idx;
      }
    });
    const [pick] = pool.splice(bestIdx, 1);
    if (!pick) break;
    pick.matchedWords.forEach((m) => covered.add(m.wordId));
    usedActs.set(pick.phrase.act, (usedActs.get(pick.phrase.act) ?? 0) + 1);
    usedCoaches.set(pick.phrase.coach, (usedCoaches.get(pick.phrase.coach) ?? 0) + 1);
    chosen.push({ ...pick, marginalScore: round4(bestMarginal) });
  }
  return chosen;
}

/* ========================================================= register coach */

export interface CoachRegisterProfile {
  coach: CoachId;
  label: string;
  register: string;
  pace: number;
  /** Politeness band (0–1) that sounds native in this coach. */
  band: [number, number];
  voice: string;
}

const paceOf = (coach: CoachId): number => COACHES.find((c) => c.id === coach)?.pace ?? 1;
const labelOf = (coach: CoachId): string => COACHES.find((c) => c.id === coach)?.label ?? coach;

/** Each coach is a register classroom: A1 rewards ceremony, S2 rewards
 *  cheerful directness, the platform rewards brevity with a smile. */
export const COACH_REGISTER: Record<CoachId, CoachRegisterProfile> = {
  A1: { coach: 'A1', label: labelOf('A1'), register: 'Polite / Slow', pace: paceOf('A1'),
    band: [0.65, 1], voice: '2AC runs on courtesy — full sentences, honorifics, unhurried.' },
  B2: { coach: 'B2', label: labelOf('B2'), register: 'Family Gossip', pace: paceOf('B2'),
    band: [0.45, 0.9], voice: '3AC is family: warm and chatty beats formal.' },
  S2: { coach: 'S2', label: labelOf('S2'), register: 'Hawkers / Fast', pace: paceOf('S2'),
    band: [0.3, 0.8], voice: 'Sleeper moves fast — friendly and direct wins the queue.' },
  PC: { coach: 'PC', label: labelOf('PC'), register: 'Chaos / Mystery', pace: paceOf('PC'),
    band: [0.35, 0.85], voice: 'Pantry car: kind, quick, a little playful amid the steam.' },
  PLATFORM: { coach: 'PLATFORM', label: labelOf('PLATFORM'), register: '60-second rush', pace: paceOf('PLATFORM'),
    band: [0.35, 0.85], voice: 'Sixty seconds: short, clear, smiling — ceremony can wait.' },
};

/** Act nudges on the band: thanking/greeting want warmth everywhere;
 *  ordering/numbers/negotiating tolerate (even reward) directness. */
const ACT_BAND_ADJUST: Record<SpeechAct, [number, number]> = {
  greet: [0.1, 0], polite: [0.1, 0], thank: [0.1, 0],
  'ask-where': [0, 0], time: [0, 0],
  numbers: [0, -0.05], order: [0, -0.05], negotiate: [-0.05, -0.05],
};

const ACT_TIPS: Record<SpeechAct, string> = {
  greet: 'Open with the greeting word itself, then a smile in the voice.',
  'ask-where': 'Name the place, add the question word, keep it one breath.',
  numbers: 'Say the number slowly once — clarity is politeness here.',
  order: 'Dish + quantity + the please-word: that trio never fails.',
  polite: 'Honorific first, request second, thanks ready at the end.',
  time: 'Ask, then repeat the answer back — it shows you listened.',
  negotiate: 'Smile, name your price once, then let silence bargain for you.',
  thank: 'Thank + their name or role lands warmer than thank alone.',
};

export type PrismScale = 'auto' | 'unit' | 'prism-2-10';

/**
 * Normalise a Prism politeness score to 0–1. The frozen contract carries
 * 0–1; raw Prism scores run 2–10. `auto` treats ≤1 as unit, above as raw.
 */
export function normalizePrismScore(score: number, scale: PrismScale = 'auto'): number {
  if (!Number.isFinite(score)) throw new TypeError(`learning: bad Prism score ${score}`);
  const raw = scale === 'prism-2-10' || (scale === 'auto' && score > 1);
  return round4(raw ? clamp01((score - 2) / 8) : clamp01(score));
}

export type RegisterVerdict = 'too-blunt' | 'in-register' | 'too-formal';

export interface RegisterFeedback {
  coach: CoachId;
  act: SpeechAct;
  /** Normalised 0–1 politeness. */
  score: number;
  band: [number, number];
  verdict: RegisterVerdict;
  warmth: 'cold' | 'warm' | 'glowing';
  /** Score minus band midpoint: negative = blunt side, positive = formal. */
  delta: number;
  feedback: string;
  suggestion: string;
  reaction: 'nod' | 'laugh' | 'lean' | 'warm';
}

/** Judge one utterance's register for its coach + speech act. */
export function coachRegister(input: {
  coach: CoachId; act: SpeechAct; prismScore: number; scale?: PrismScale;
}): RegisterFeedback {
  const profile = COACH_REGISTER[input.coach];
  const [floorAdj, ceilAdj] = ACT_BAND_ADJUST[input.act];
  const band: [number, number] = [
    round4(clamp01(profile.band[0] + floorAdj)),
    round4(clamp01(profile.band[1] + ceilAdj)),
  ];
  const score = normalizePrismScore(input.prismScore, input.scale ?? 'auto');
  const verdict: RegisterVerdict =
    score < band[0] ? 'too-blunt' : score > band[1] ? 'too-formal' : 'in-register';
  const warmth = score >= 0.8 ? 'glowing' : score >= 0.5 ? 'warm' : 'cold';
  const feedback =
    verdict === 'too-blunt'
      ? `A touch blunt for ${profile.label}. ${profile.voice}`
      : verdict === 'too-formal'
        ? `Beautifully polite — almost too formal for ${profile.label}. ${profile.voice}`
        : `That lands exactly right in ${profile.label}. ${profile.voice}`;
  const suggestion =
    verdict === 'too-blunt'
      ? `Soften the edges: add the please-word or an honorific. ${ACT_TIPS[input.act]}`
      : verdict === 'too-formal'
        ? `Loosen up a notch — drop one layer of ceremony. ${ACT_TIPS[input.act]}`
        : ACT_TIPS[input.act];
  return {
    coach: input.coach, act: input.act, score, band, verdict, warmth,
    delta: round4(score - (band[0] + band[1]) / 2),
    feedback, suggestion,
    reaction: verdict === 'in-register' ? (warmth === 'glowing' ? 'laugh' : 'nod')
      : verdict === 'too-blunt' ? 'lean' : 'warm',
  };
}

export interface RegisterTrendEntry {
  coach: CoachId; act: SpeechAct; prismScore: number; scale?: PrismScale; at?: number;
}

export interface RegisterTrend {
  turns: number;
  inRegisterRate: number;
  byCoach: Partial<Record<CoachId, { turns: number; averageScore: number; inRegisterRate: number }>>;
  weakestAct?: SpeechAct;
  recommendation: string;
}

/** Aggregate register feedback over a journey: where does the player sound
 *  native, and which act keeps tripping the register? */
export function registerTrend(entries: RegisterTrendEntry[]): RegisterTrend {
  if (!entries.length)
    return { turns: 0, inRegisterRate: 0, byCoach: {},
      recommendation: 'Start in A1 with a greeting — slow, polite, forgiving.' };
  const judged = entries.map((e) => coachRegister(e));
  const byCoach: RegisterTrend['byCoach'] = {};
  for (const coach of Object.keys(COACH_REGISTER) as CoachId[]) {
    const rows = judged.filter((j) => j.coach === coach);
    if (!rows.length) continue;
    byCoach[coach] = {
      turns: rows.length,
      averageScore: round4(rows.reduce((s, r) => s + r.score, 0) / rows.length),
      inRegisterRate: round4(rows.filter((r) => r.verdict === 'in-register').length / rows.length),
    };
  }
  const actScores = new Map<SpeechAct, number[]>();
  judged.forEach((j) => actScores.set(j.act, [...(actScores.get(j.act) ?? []), j.score]));
  const weakestAct = [...actScores.entries()]
    .map(([act, scores]) => ({ act, avg: scores.reduce((s, x) => s + x, 0) / scores.length }))
    .sort((a, b) => a.avg - b.avg || ACTS.indexOf(a.act) - ACTS.indexOf(b.act))[0]?.act;
  const inRegisterRate = round4(
    judged.filter((j) => j.verdict === 'in-register').length / judged.length);
  return {
    turns: judged.length, inRegisterRate, byCoach,
    ...(weakestAct ? { weakestAct } : {}),
    recommendation: inRegisterRate >= 0.75
      ? `Register is settling in. Stretch it: try ${weakestAct ?? 'negotiate'} in a faster coach.`
      : `Your ${weakestAct ?? 'greet'} moments run bluntest — ${weakestAct ? ACT_TIPS[weakestAct] : ''}`,
  };
}

/* ============================================ curriculum coverage tracker */

export const COACH_ORDER: CoachId[] = ['A1', 'B2', 'S2', 'PC', 'PLATFORM'];

export interface CoverageCell { attempts: number; successes: number }
export interface CoverageState {
  cells: Record<CoachId, Record<SpeechAct, CoverageCell>>;
  totalAttempts: number;
  totalSuccesses: number;
  lastAct?: SpeechAct;
  lastCoach?: CoachId;
}

export function createCoverage(): CoverageState {
  const cells = {} as CoverageState['cells'];
  for (const coach of COACH_ORDER) {
    cells[coach] = {} as Record<SpeechAct, CoverageCell>;
    for (const act of ACTS) cells[coach][act] = { attempts: 0, successes: 0 };
  }
  return { cells, totalAttempts: 0, totalSuccesses: 0 };
}

/** Record one performed speech act. Immutable: returns a fresh state. */
export function recordCoverage(
  state: CoverageState,
  event: { act: SpeechAct; coach: CoachId; success?: boolean },
): CoverageState {
  const success = event.success ?? true;
  const cells = {} as CoverageState['cells'];
  for (const coach of COACH_ORDER) {
    cells[coach] = {} as Record<SpeechAct, CoverageCell>;
    for (const act of ACTS) cells[coach][act] = { ...state.cells[coach][act] };
  }
  const cell = cells[event.coach][event.act];
  cell.attempts += 1;
  if (success) cell.successes += 1;
  return {
    cells,
    totalAttempts: state.totalAttempts + 1,
    totalSuccesses: state.totalSuccesses + (success ? 1 : 0),
    lastAct: event.act,
    lastCoach: event.coach,
  };
}

export interface CoverageSummary {
  cellsCovered: number;
  cellsTotal: number;
  coverageRatio: number;
  actsCovered: SpeechAct[];
  /** ≥3 successes across ≥2 coaches: the act survives register changes. */
  masteredActs: SpeechAct[];
  gaps: Array<{ act: SpeechAct; coach: CoachId }>;
  byAct: Record<SpeechAct, { attempts: number; successes: number; coachesCovered: number; successRate: number }>;
  byCoach: Record<CoachId, { attempts: number; successes: number; actsCovered: number }>;
}

export function coverageSummary(state: CoverageState): CoverageSummary {
  const byAct = {} as CoverageSummary['byAct'];
  const byCoach = {} as CoverageSummary['byCoach'];
  const gaps: CoverageSummary['gaps'] = [];
  let cellsCovered = 0;
  for (const act of ACTS) {
    let attempts = 0, successes = 0, coachesCovered = 0;
    for (const coach of COACH_ORDER) {
      const cell = state.cells[coach][act];
      attempts += cell.attempts; successes += cell.successes;
      if (cell.attempts > 0) coachesCovered += 1;
    }
    byAct[act] = { attempts, successes, coachesCovered,
      successRate: attempts ? round4(successes / attempts) : 0 };
  }
  for (const coach of COACH_ORDER) {
    let attempts = 0, successes = 0, actsCovered = 0;
    for (const act of ACTS) {
      const cell = state.cells[coach][act];
      attempts += cell.attempts; successes += cell.successes;
      if (cell.attempts > 0) { actsCovered += 1; cellsCovered += 1; }
      else gaps.push({ act, coach });
    }
    byCoach[coach] = { attempts, successes, actsCovered };
  }
  const cellsTotal = ACTS.length * COACH_ORDER.length;
  return {
    cellsCovered, cellsTotal,
    coverageRatio: round4(cellsCovered / cellsTotal),
    actsCovered: ACTS.filter((a) => byAct[a].attempts > 0),
    masteredActs: ACTS.filter((a) => byAct[a].successes >= 3 && byAct[a].coachesCovered >= 2),
    gaps, byAct, byCoach,
  };
}

const QUEST_TITLES: Record<SpeechAct, string> = {
  greet: 'Greet a stranger like a neighbour',
  'ask-where': 'Ask where the world is going',
  numbers: 'Count it out loud, rupees and all',
  order: 'Order like you belong here',
  polite: 'The courtesy gambit',
  time: 'Ask the train what time it keeps',
  negotiate: 'Bargain with a smile',
  thank: 'Thank them like family',
};

export interface QuestRecommendation {
  act: SpeechAct;
  coach: CoachId;
  score: number;
  title: string;
  reason: string;
  reasons: string[];
}

/**
 * Next-best-quest: score every act × coach cell on curriculum hunger
 * (untouched acts first), shaky success rates, due/struggled words waiting
 * in that act, walking distance from the player's coach, and whether the
 * route actually has a phrase to quest with. Deterministic tie-breaks by
 * curriculum order, then coach order.
 */
export function recommendNextQuests(input: {
  coverage: CoverageState;
  memories?: WordMemory[];
  now?: number;
  currentCoach?: CoachId;
  availablePhrases?: Phrase[];
  limit?: number;
}): QuestRecommendation[] {
  const summary = coverageSummary(input.coverage);
  const now = input.now ?? 0;
  const hungryByAct = new Map<SpeechAct, number>();
  for (const m of input.memories ?? []) {
    if (!m.act || m.state === 'master') continue;
    const hungry = isDue(m, now) || m.evidence.struggles > 0 || m.lapses > 0;
    if (hungry) hungryByAct.set(m.act, (hungryByAct.get(m.act) ?? 0) + 1);
  }
  const phraseCells = input.availablePhrases
    ? new Set(input.availablePhrases.map((p) => `${p.coach}:${p.act}`)) : null;
  const currentIdx = input.currentCoach ? COACH_ORDER.indexOf(input.currentCoach) : -1;

  const scored: QuestRecommendation[] = [];
  for (const act of ACTS) {
    for (const coach of COACH_ORDER) {
      const cell = input.coverage.cells[coach][act];
      const actStats = summary.byAct[act];
      const reasons: string[] = [];
      let score = 0;
      if (actStats.attempts === 0) { score += 50; reasons.push(`you have never tried to ${act} yet`); }
      if (cell.attempts === 0) { score += 30; reasons.push(`untried in ${labelOf(coach)}`); }
      if (actStats.attempts > 0 && actStats.successRate < 1) {
        score += (1 - actStats.successRate) * 15;
        reasons.push(`${act} is still shaky (${Math.round(actStats.successRate * 100)}% landing)`);
      }
      if (summary.masteredActs.includes(act)) { score -= 25; reasons.push(`${act} is already yours`); }
      if (cell.successes >= 2) score -= 10 * (cell.successes - 1);
      const hungry = hungryByAct.get(act) ?? 0;
      if (hungry > 0) {
        score += Math.min(20, hungry * 6);
        reasons.push(`${hungry} word(s) from ${act} are due or struggling`);
      }
      if (currentIdx >= 0) {
        const distance = Math.abs(COACH_ORDER.indexOf(coach) - currentIdx);
        if (distance === 0) { score += 8; reasons.push('right where you are standing'); }
        else if (distance === 1) score += 3;
      }
      if (phraseCells) {
        if (phraseCells.has(`${coach}:${act}`)) score += 5;
        else { score -= 40; reasons.push('no phrase on this route for that cell'); }
      }
      scored.push({
        act, coach, score: round4(score),
        title: `${QUEST_TITLES[act]} — ${labelOf(coach)}`,
        reason: reasons[0] ?? 'a good next stretch',
        reasons,
      });
    }
  }
  return scored
    .sort((a, b) => b.score - a.score ||
      ACTS.indexOf(a.act) - ACTS.indexOf(b.act) ||
      COACH_ORDER.indexOf(a.coach) - COACH_ORDER.indexOf(b.coach))
    .slice(0, Math.max(0, input.limit ?? 3));
}

export function recommendNextQuest(
  input: Parameters<typeof recommendNextQuests>[0],
): QuestRecommendation {
  const [top] = recommendNextQuests({ ...input, limit: 1 });
  if (!top) throw new Error('learning: no quest cell available'); // unreachable: 40 cells
  return top;
}

/* ============================================================ one-call view */

export interface LearningSnapshot {
  mastery: MasterySummary;
  due: DuePick[];
  struggled: StruggledPick[];
  coverage: CoverageSummary;
  nextQuest: QuestRecommendation;
}

/** Everything the orchestrator/UI needs for a turn, in one pure call. */
export function learningSnapshot(input: {
  memories: WordMemory[];
  coverage: CoverageState;
  now: number;
  currentCoach?: CoachId;
  availablePhrases?: Phrase[];
}): LearningSnapshot {
  return {
    mastery: summarizeMastery(input.memories),
    due: dueQueue(input.memories, input.now),
    struggled: struggledWords(input.memories, input.now),
    coverage: coverageSummary(input.coverage),
    nextQuest: recommendNextQuest({
      coverage: input.coverage, memories: input.memories, now: input.now,
      ...(input.currentCoach ? { currentCoach: input.currentCoach } : {}),
      ...(input.availablePhrases ? { availablePhrases: input.availablePhrases } : {}),
    }),
  };
}
