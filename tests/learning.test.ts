// Learning engine: SM-2-lite director, mastery model, weave planner,
// register coach, curriculum tracker. Pure/deterministic — every timeline
// is pinned with explicit `now`, no fake timers, no network.
import { describe, expect, it } from 'vitest';
import type { CoachId, Phrase, SpeechAct } from '../shared/contracts';
import {
  applyReview, coachRegister, cosineSimilarity, coverageSummary,
  createCoverage, createWordMemory, deriveMasteryState, dueQueue,
  estimateRetention, explainMastery, isDue, learningSnapshot,
  mockEmbedding, normalizePrismScore, planReviews, planWeave, planWeaveSet,
  recommendNextQuest, recommendNextQuests, recordCoverage, recordEvidence,
  registerTrend, struggledWords, summarizeMastery,
} from '../server/learning';
import type { WordMemory } from '../server/learning';

const MIN = 60_000;
const T0 = 1_700_000_000_000;
const coffee = { native: 'ಕಾಫಿ', phonetic: 'kaafi', gloss: 'coffee' };

function clippedWord(now = T0): WordMemory {
  return createWordMemory(coffee, now, { clipped: true, act: 'order', coach: 'S2' });
}

function phrase(id: string, act: SpeechAct, coach: CoachId, gloss: string,
  word = { native: 'x', phonetic: 'x', gloss: 'x' }): Phrase {
  return { id, act, coach, native: gloss, phonetic: gloss, gloss, word, speaker: 'NPC' };
}

describe('mastery model: overhear → clip → use → master', () => {
  it('starts as overhear; clipping schedules the first weave in 3 minutes', () => {
    const heard = createWordMemory(coffee, T0);
    expect(heard.state).toBe('overhear');
    expect(heard.evidence.overheard).toBe(1);
    expect(isDue(heard, T0 + 60 * MIN)).toBe(false); // never clipped, never due

    const clipped = recordEvidence(heard, { kind: 'clipped' }, T0 + MIN);
    expect(clipped.state).toBe('clip');
    expect(clipped.dueAt).toBe(T0 + MIN + 3 * MIN);
    expect(isDue(clipped, T0 + 4 * MIN)).toBe(true);
    expect(heard.state).toBe('overhear'); // input untouched
  });

  it('mastery needs 3 correct uses, one spaced, across contexts', () => {
    let m = clippedWord();
    m = recordEvidence(m, { kind: 'used', coach: 'S2', act: 'order' }, T0 + 4 * MIN);
    expect(m.state).toBe('use');
    // Rapid-fire second use: correct, but not spaced.
    m = recordEvidence(m, { kind: 'used', coach: 'S2', act: 'order' }, T0 + 5 * MIN);
    expect(m.evidence.correctUses).toBe(2);
    expect(m.evidence.spacedCorrectUses).toBe(0);
    expect(m.state).toBe('use');
    expect(explainMastery(m).missing.join(' ')).toMatch(/gap|different coach/);
    // Third use, after a gap, in another coach: brass-gold moment.
    m = recordEvidence(m, { kind: 'used', coach: 'B2', act: 'order' }, T0 + 16 * MIN);
    expect(m.evidence.spacedCorrectUses).toBe(1);
    expect(m.coachesUsed).toEqual(['S2', 'B2']);
    expect(m.state).toBe('master');
    expect(explainMastery(m).score).toBeGreaterThan(0.85);
  });

  it('breadth can come from acts instead of coaches; wrong uses do not count', () => {
    let m = clippedWord();
    m = recordEvidence(m, { kind: 'used', coach: 'S2', act: 'order', correct: false }, T0 + 4 * MIN);
    expect(m.state).toBe('use');
    expect(m.evidence.correctUses).toBe(0);
    m = recordEvidence(m, { kind: 'used', coach: 'S2', act: 'order' }, T0 + 5 * MIN);
    m = recordEvidence(m, { kind: 'used', coach: 'S2', act: 'negotiate' }, T0 + 15 * MIN);
    m = recordEvidence(m, { kind: 'used', coach: 'S2', act: 'negotiate' }, T0 + 16 * MIN);
    expect(m.actsUsed).toEqual(['order', 'negotiate']);
    expect(m.state).toBe('master');
  });

  it('a review lapse demotes master → use; one clean use wins it back', () => {
    let m = clippedWord();
    m = recordEvidence(m, { kind: 'used', coach: 'S2' }, T0 + 4 * MIN);
    m = recordEvidence(m, { kind: 'used', coach: 'B2' }, T0 + 15 * MIN);
    m = recordEvidence(m, { kind: 'used', coach: 'B2' }, T0 + 16 * MIN);
    expect(m.state).toBe('master');
    const lapsed = applyReview(m, 'again', T0 + 30 * MIN).memory;
    expect(lapsed.state).toBe('use');
    expect(lapsed.masteryDemoted).toBe(true);
    const restored = recordEvidence(lapsed, { kind: 'used', coach: 'A1' }, T0 + 40 * MIN);
    expect(restored.state).toBe('master');
  });

  it('struggling pulls the weave-back closer and dents ease, never demotes', () => {
    const m = clippedWord();
    const s = recordEvidence(m, { kind: 'struggled' }, T0 + MIN);
    expect(s.evidence.struggles).toBe(1);
    expect(s.ease).toBeCloseTo(2.45);
    expect(s.dueAt).toBe(T0 + MIN + 2 * MIN);
    expect(s.state).toBe('clip');
  });

  it('summarizeMastery feeds clipped/mastered word lists for turns', () => {
    const heard = createWordMemory({ native: 'a', phonetic: 'a', gloss: 'a' }, T0);
    const summary = summarizeMastery([heard, clippedWord()]);
    expect(summary.byState).toEqual({ overhear: 1, clip: 1, use: 0, master: 0 });
    expect(summary.clippedWords).toEqual(['ಕಾಫಿ']);
    expect(summary.masteredWords).toEqual([]);
    expect(deriveMasteryState(clippedWord())).toBe('clip');
  });
});

describe('SM-2-lite spaced-repetition director', () => {
  it('good reviews walk 5 → 20 → ×ease minutes; ease holds at 2.5', () => {
    let m = clippedWord();
    let out = applyReview(m, 'good', T0 + 3 * MIN);
    expect(out.passed).toBe(true);
    expect(out.intervalMinutes).toBe(5);
    expect(out.memory.ease).toBe(2.5);
    expect(out.dueAt).toBe(T0 + 3 * MIN + 5 * MIN);

    out = applyReview(out.memory, 4, out.dueAt);
    expect(out.intervalMinutes).toBe(20);
    out = applyReview(out.memory, 'good', out.dueAt);
    expect(out.intervalMinutes).toBe(50); // 20 × 2.5
    expect(out.memory.repetitions).toBe(3);
    expect(out.memory.evidence).toMatchObject({ reviews: 3, passes: 3, fails: 0 });
    m = out.memory;
    expect(m.state).toBe('clip'); // recognition alone never masters a word
  });

  it('hard keeps it closer, easy pushes it out, ease moves SM-2 style', () => {
    const hard = applyReview(clippedWord(), 'hard', T0 + 3 * MIN);
    expect(hard.intervalMinutes).toBe(4); // 5 × 0.8
    expect(hard.memory.ease).toBeCloseTo(2.36);
    const easy = applyReview(clippedWord(), 'easy', T0 + 3 * MIN);
    expect(easy.intervalMinutes).toBe(6.5); // 5 × 1.3
    expect(easy.memory.ease).toBeCloseTo(2.6);
  });

  it('a lapse resets repetitions, relearns in 2 minutes, drops ease', () => {
    let m = applyReview(clippedWord(), 'good', T0 + 3 * MIN).memory;
    m = applyReview(m, 'good', T0 + 8 * MIN).memory;
    const out = applyReview(m, 1, T0 + 28 * MIN);
    expect(out.passed).toBe(false);
    expect(out.intervalMinutes).toBe(2);
    expect(out.memory.repetitions).toBe(0);
    expect(out.memory.lapses).toBe(1);
    expect(out.memory.ease).toBeCloseTo(1.96); // 2.5 + 0.1 − 4×(0.08 + 4×0.02)
    expect(out.dueAt).toBe(T0 + 30 * MIN);
  });

  it('passing late earns an overdue bonus; intervals cap at a week', () => {
    const base = { ...clippedWord(), repetitions: 2, intervalMinutes: 20, dueAt: T0 };
    const late = applyReview(base, 'good', T0 + 20 * MIN); // one interval late
    expect(late.intervalMinutes).toBe(55); // 50 × 1.1
    const huge = { ...clippedWord(), repetitions: 9, intervalMinutes: 9000, dueAt: T0 };
    expect(applyReview(huge, 'easy', T0).intervalMinutes).toBe(7 * 24 * 60);
  });

  it('reviewing an overheard-only word clips it first; grades clamp', () => {
    const heard = createWordMemory(coffee, T0);
    const out = applyReview(heard, 99, T0 + MIN);
    expect(out.grade).toBe(5);
    expect(out.memory.evidence.clipped).toBe(1);
    expect(heard.evidence.clipped).toBe(0);
  });

  it('dueQueue orders by urgency with deterministic ties; planReviews sees ahead', () => {
    const a = { ...clippedWord(), id: 'a', dueAt: T0 - 30 * MIN, intervalMinutes: 10 };
    const b = { ...clippedWord(), id: 'b', dueAt: T0 - 5 * MIN, intervalMinutes: 10, lapses: 2 };
    const soon = { ...clippedWord(), id: 'c', dueAt: T0 + 10 * MIN, intervalMinutes: 20 };
    const queue = dueQueue([b, soon, a], T0);
    expect(queue.map((p) => p.memory.id)).toEqual(['a', 'b']); // c not due yet
    expect(queue[0]?.overdueMinutes).toBe(30);
    const plan = planReviews([a, soon], T0, { horizonMinutes: 15 });
    expect(plan.map((p) => p.when)).toEqual(['overdue', 'upcoming']);
    expect(planReviews([soon], T0, { horizonMinutes: 5 })).toEqual([]);
  });

  it('struggledWords ranks the fight; retention decays with time', () => {
    let fought = clippedWord();
    fought = recordEvidence(fought, { kind: 'struggled' }, T0 + MIN);
    fought = applyReview(fought, 'again', T0 + 3 * MIN).memory;
    const calm = { ...clippedWord(), id: 'calm', native: 'calm' };
    const picks = struggledWords([calm, fought], T0 + 4 * MIN);
    expect(picks[0]?.memory.id).toBe(fought.id);
    expect(picks[0]?.reasons.join(' ')).toMatch(/froze|lapsed/);
    expect(estimateRetention(fought, T0 + 4 * MIN))
      .toBeGreaterThan(estimateRetention(fought, T0 + 400 * MIN));
  });
});

describe('embeddings + weave planner', () => {
  it('cosineSimilarity: identical=1, orthogonal=0, zero vector=0, never NaN', () => {
    expect(cosineSimilarity([1, 0], [1, 0])).toBe(1);
    expect(cosineSimilarity([1, 0], [0, 1])).toBe(0);
    expect(cosineSimilarity([0, 0], [1, 1])).toBe(0);
    expect(cosineSimilarity([1, -1], [-1, 1])).toBe(-1);
  });

  it('mockEmbedding is deterministic, unit-norm, and meaning-sensitive', () => {
    const a = mockEmbedding('hot coffee please');
    expect(mockEmbedding('hot coffee please')).toEqual(a);
    expect(Math.hypot(...a)).toBeCloseTo(1);
    expect(mockEmbedding('')).toEqual(new Array(64).fill(0));
    const near = cosineSimilarity(a, mockEmbedding('coffee, hot and strong'));
    const far = cosineSimilarity(a, mockEmbedding('where is the platform'));
    expect(near).toBeGreaterThan(far);
  });

  it('planWeave ranks the phrase that says the struggled word first', () => {
    const phrases = [
      phrase('p-thank', 'thank', 'A1', 'thank you very much elder sister'),
      phrase('p-coffee', 'order', 'S2', 'one hot kaafi coffee coming right up',
        { native: 'ಕಾಫಿ', phonetic: 'kaafi', gloss: 'coffee' }),
      phrase('p-where', 'ask-where', 'B2', 'which platform for the next train'),
    ];
    const picks = planWeave({ struggled: [clippedWord()], phrases, now: T0, coach: 'S2' });
    expect(picks[0]?.phrase.id).toBe('p-coffee');
    expect(picks[0]?.matchedWords[0]?.exact).toBe(true);
    expect(picks[0]?.reasons.join(' ')).toMatch(/out loud/);
    expect(planWeave({ struggled: [], phrases })).toEqual([]);
  });

  it('injected EmbeddingGemma-2 vectors override the mock seam', () => {
    const phrases = [
      phrase('p-a', 'order', 'S2', 'alpha line'),
      phrase('p-b', 'order', 'S2', 'beta line'),
    ];
    const picks = planWeave({
      struggled: [{ native: 'w', phonetic: 'w', gloss: 'word', weight: 1 }],
      phrases,
      embeddings: { w: [1, 0], 'p-a': [0, 1], 'p-b': [1, 0] },
    });
    expect(picks.map((p) => p.phrase.id)).toEqual(['p-b']);
    expect(picks[0]?.matchedWords[0]?.similarity).toBe(1);
  });

  it('planWeaveSet covers distinct struggled words instead of repeating one', () => {
    const phrases = [
      phrase('p-coffee-1', 'order', 'S2', 'kaafi coffee hot',
        { native: 'ಕಾಫಿ', phonetic: 'kaafi', gloss: 'coffee' }),
      phrase('p-coffee-2', 'order', 'S2', 'kaafi coffee strong',
        { native: 'ಕಾಫಿ', phonetic: 'kaafi', gloss: 'coffee' }),
      phrase('p-tea', 'order', 'PC', 'chaa tea sweet',
        { native: 'ಚಾ', phonetic: 'chaa', gloss: 'tea' }),
    ];
    const set = planWeaveSet({
      struggled: [coffee, { native: 'ಚಾ', phonetic: 'chaa', gloss: 'tea' }],
      phrases, limit: 2, now: T0,
    });
    expect(set).toHaveLength(2);
    const covered = new Set(set.flatMap((p) => p.matchedWords.map((m) => m.native)));
    expect(covered).toEqual(new Set(['ಕಾಫಿ', 'ಚಾ']));
  });
});

describe('register coach (Prism score × coach × act)', () => {
  it('normalizes both Prism scales', () => {
    expect(normalizePrismScore(0.5)).toBe(0.5);
    expect(normalizePrismScore(2)).toBe(0);
    expect(normalizePrismScore(10)).toBe(1);
    expect(normalizePrismScore(6)).toBe(0.5);
    expect(normalizePrismScore(0.9, 'unit')).toBe(0.9);
  });

  it('same bluntness that fails in A1 passes in the sleeper queue', () => {
    const a1 = coachRegister({ coach: 'A1', act: 'greet', prismScore: 0.4 });
    expect(a1.verdict).toBe('too-blunt');
    expect(a1.band[0]).toBe(0.75); // polite coach + greeting warmth
    expect(a1.suggestion).toMatch(/please-word|honorific/);
    const s2 = coachRegister({ coach: 'S2', act: 'order', prismScore: 0.4 });
    expect(s2.verdict).toBe('in-register');
    expect(s2.reaction).toBe('nod');
  });

  it('over-ceremony is too formal for hawkers; raw Prism 8 lands warm in B2', () => {
    expect(coachRegister({ coach: 'S2', act: 'order', prismScore: 0.95 }).verdict)
      .toBe('too-formal');
    const b2 = coachRegister({ coach: 'B2', act: 'thank', prismScore: 8 });
    expect(b2.score).toBe(0.75);
    expect(b2.verdict).toBe('in-register');
    expect(b2.warmth).toBe('warm');
  });

  it('registerTrend aggregates per coach and names the weakest act', () => {
    const trend = registerTrend([
      { coach: 'A1', act: 'greet', prismScore: 0.9 },
      { coach: 'A1', act: 'negotiate', prismScore: 0.3 },
      { coach: 'S2', act: 'order', prismScore: 0.5 },
    ]);
    expect(trend.turns).toBe(3);
    expect(trend.byCoach.A1?.turns).toBe(2);
    expect(trend.weakestAct).toBe('negotiate');
    expect(registerTrend([]).recommendation).toMatch(/A1/);
  });
});

describe('curriculum coverage + next-best-quest', () => {
  it('tracks the 8×5 grid immutably and summarises gaps/mastery', () => {
    const empty = createCoverage();
    let cov = recordCoverage(empty, { act: 'greet', coach: 'A1' });
    cov = recordCoverage(cov, { act: 'greet', coach: 'B2' });
    cov = recordCoverage(cov, { act: 'greet', coach: 'B2', success: false });
    cov = recordCoverage(cov, { act: 'greet', coach: 'S2' });
    expect(empty.totalAttempts).toBe(0); // immutable
    const summary = coverageSummary(cov);
    expect(summary.cellsTotal).toBe(40);
    expect(summary.cellsCovered).toBe(3);
    expect(summary.gaps).toHaveLength(37);
    expect(summary.byAct.greet).toMatchObject({ attempts: 4, successes: 3, coachesCovered: 3 });
    expect(summary.masteredActs).toEqual(['greet']);
    expect(summary.actsCovered).toEqual(['greet']);
  });

  it('fresh journey: greet where you stand; then the next untouched act', () => {
    const empty = createCoverage();
    const first = recommendNextQuest({ coverage: empty, currentCoach: 'A1', now: T0 });
    expect(first).toMatchObject({ act: 'greet', coach: 'A1' });
    expect(first.reason).toMatch(/never tried/);
    const after = recordCoverage(empty, { act: 'greet', coach: 'A1' });
    const next = recommendNextQuest({ coverage: after, currentCoach: 'A1', now: T0 });
    expect(next).toMatchObject({ act: 'ask-where', coach: 'A1' });
  });

  it('route phrases gate the quest; due words pull their act forward', () => {
    const empty = createCoverage();
    const only = [phrase('p-neg', 'negotiate', 'S2', 'less please')];
    const gated = recommendNextQuest({ coverage: empty, availablePhrases: only, now: T0 });
    expect(gated).toMatchObject({ act: 'negotiate', coach: 'S2' });

    // Every act attempted once in A1; a due, struggled negotiate word should
    // outrank a merely-untried cell of an already-tried act.
    let cov = empty;
    for (const act of ['greet', 'ask-where', 'numbers', 'order', 'polite', 'time', 'negotiate', 'thank'] as SpeechAct[])
      cov = recordCoverage(cov, { act, coach: 'A1' });
    const hungry = recordEvidence(
      createWordMemory({ native: 'ಕಡಿಮೆ', phonetic: 'kadime', gloss: 'less' }, T0,
        { clipped: true, act: 'negotiate', coach: 'S2' }),
      { kind: 'struggled' }, T0 + MIN);
    const top = recommendNextQuests({ coverage: cov, memories: [hungry], now: T0 + 5 * MIN, limit: 3 });
    expect(top[0]?.act).toBe('negotiate');
    expect(top[0]?.reasons.join(' ')).toMatch(/due or struggling/);
  });

  it('learningSnapshot composes mastery, due, coverage and next quest', () => {
    const snap = learningSnapshot({
      memories: [clippedWord()], coverage: createCoverage(),
      now: T0 + 10 * MIN, currentCoach: 'S2',
    });
    expect(snap.mastery.clippedWords).toEqual(['ಕಾಫಿ']);
    expect(snap.due).toHaveLength(1);
    expect(snap.coverage.cellsTotal).toBe(40);
    expect(snap.nextQuest.coach).toBe('S2'); // standing bonus + untouched act
    // The due clipped word is an `order` word: its hunger pulls order ahead
    // of greet, so the next quest re-teaches the word that is waiting.
    expect(snap.nextQuest.act).toBe('order');
    expect(snap.nextQuest.reasons.join(' ')).toMatch(/due or struggling/);
  });
});
