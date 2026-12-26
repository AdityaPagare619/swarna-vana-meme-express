// Quest evaluation on free-form turns (server/quest-eval.ts, Amendment 3).
// Pins: the 3 stamps' rubric, partial credit, warm hints, anti-gaming
// (repeats bank ~nothing), coach difficulty scaling, determinism/purity.
import { describe, expect, it } from 'vitest';
import {
  COACH_DIFFICULTY,
  QUEST_RUBRICS,
  applyEvaluation,
  emptyLedger,
  evaluateAllSteps,
  evaluateQuestTurn,
  fingerprint,
  inferStep,
  normaliseIntent,
  normalisePoliteness,
} from '../server/quest-eval';
import type { QuestEvalInput } from '../server/quest-eval';

const order = (over: Partial<QuestEvalInput> = {}): QuestEvalInput => ({
  playerText: 'Anna, please give me two chai',
  coach: 'S2',
  step: 'order',
  prism: { intent: 'order', politeness: 0.85 },
  clippedWords: ['chai'],
  ...over,
});

describe('the three stamps', () => {
  it('Stamp 1a: a specific, warm hawker order completes in S2', () => {
    const ev = evaluateQuestTurn(order());
    expect(ev.stampIndex).toBe(0);
    expect(ev.stampId).toBe('hawker-fluency');
    expect(ev.stepComplete).toBe(true);
    expect(ev.verdict).toBe('step-complete');
    expect(ev.nextStep).toBe('negotiate');
    expect(ev.usedClippedWords).toEqual(['chai']);
    expect(ev.mastery?.newlyMasterable).toBe(true);
    expect(ev.progressSlug).toBe('order-complete');
  });

  it('Stamp 1b: negotiating with a counter-number completes', () => {
    const ev = evaluateQuestTurn({
      playerText: 'Bhaiya, thirty is too much — kam karo, twenty please',
      coach: 'PC', step: 'negotiate',
      prism: { intent: 'negotiate', politeness: 0.8 },
      clippedWords: ['kam'],
    });
    expect(ev.stepComplete).toBe(true);
    expect(ev.dimensions.specificity).toBeGreaterThanOrEqual(0.8);
    expect(ev.register.detected).toBe('bazaar');
  });

  it('Stamp 2: empathetic berth diplomacy completes in B2', () => {
    const ev = evaluateQuestTurn({
      playerText: 'Ajji, sorry — please take my lower berth, I understand your knee pain, we can swap',
      coach: 'B2', step: 'dilemma',
      prism: { intent: 'polite', politeness: 0.9 },
      clippedWords: ['ajji'],
      clueKeywords: ['berth'],
    });
    expect(ev.stampIndex).toBe(1);
    expect(ev.stepComplete).toBe(true);
    expect(ev.completesStampAlone).toBe(true);
    expect(ev.register).toMatchObject({ detected: 'familial', expected: 'familial', fit: 1 });
  });

  it('Stamp 3a: TTE check completes anywhere, formal register in A1', () => {
    const ev = evaluateQuestTurn({
      playerText: 'Namaste sir, here is my ticket, berth twenty',
      coach: 'A1', step: 'tte',
      prism: { intent: 'greet', politeness: 0.9 },
      clippedWords: ['namaste'],
    });
    expect(ev.stampIndex).toBe(2);
    expect(ev.stepComplete).toBe(true);
    expect(ev.register.fit).toBe(1);
  });

  it('Stamp 3b: brisk halt-specialty buy completes on the platform', () => {
    const ev = evaluateQuestTurn({
      playerText: 'Anna, two vada please, how much?',
      coach: 'PLATFORM', step: 'halt-buy',
      prism: { intent: 'order', politeness: 0.75 },
      clippedWords: ['vada'],
      itemKeywords: ['vada'],
    });
    expect(ev.stepComplete).toBe(true);
    expect(ev.completesStampAlone).toBe(true);
  });

  it('rubric weights sum to 1 for every step', () => {
    for (const rubric of Object.values(QUEST_RUBRICS)) {
      const sum = Object.values(rubric.weights).reduce((a, b) => a + b, 0);
      expect(sum).toBeCloseTo(1, 10);
    }
  });
});

describe('partial credit + warm hints', () => {
  it('off-quest chat earns small partial credit, never zero-guilt punishment', () => {
    const ev = evaluateQuestTurn(order({
      playerText: 'nice train today',
      prism: { intent: 'chat', politeness: 0.5 },
    }));
    expect(ev.stepComplete).toBe(false);
    expect(ev.score).toBeGreaterThan(0);
    expect(ev.credit).toBeGreaterThan(0);
    expect(ev.hint.length).toBeGreaterThan(10);
    expect(ev.hint).not.toMatch(/fail|wrong|bad|stupid/i);
  });

  it('a vague order is so-close, and the hint names the missing specificity', () => {
    const ev = evaluateQuestTurn(order({
      playerText: 'please give me something',
      prism: { intent: 'order', politeness: 0.5 },
    }));
    expect(ev.verdict).toBe('so-close');
    expect(ev.stepComplete).toBe(false);
    expect(ev.weakestDimension).toBe('clippedWord');
  });

  it('hint nudges toward an unused clipped word by name', () => {
    const ev = evaluateQuestTurn(order({
      playerText: 'chai kitna',
      prism: { intent: 'numbers', politeness: 0.3 },
      clippedWords: ['dhanyavad'],
    }));
    expect(ev.weakestDimension).toBe('clippedWord');
    expect(ev.hint).toContain('dhanyavad');
  });

  it('empty turn is a warm retry, not a crash', () => {
    const ev = evaluateQuestTurn(order({ playerText: '   ', prism: { intent: 'chat' } }));
    expect(ev.verdict).toBe('warm-retry');
    expect(ev.hint.length).toBeGreaterThan(10);
  });

  it('wrong coach caps the score, halves credit, and redirects warmly', () => {
    const ev = evaluateQuestTurn(order({ coach: 'A1' }));
    expect(ev.coachEligible).toBe(false);
    expect(ev.stepComplete).toBe(false);
    expect(ev.score).toBeLessThanOrEqual(0.49);
    expect(ev.hint).toContain('S2 Sleeper');
    expect(ev.credit).toBeLessThan(evaluateQuestTurn(order()).credit);
  });

  it('diplomacy below the politeness floor cannot complete, however specific', () => {
    const ev = evaluateQuestTurn({
      playerText: 'Ajji take my lower berth swap, sorry knee pain tiffin',
      coach: 'B2', step: 'dilemma',
      prism: { intent: 'polite', politeness: 0.3 },
      clippedWords: ['ajji'],
    });
    expect(ev.score).toBeGreaterThan(ev.threshold);
    expect(ev.stepComplete).toBe(false);
    expect(ev.politenessFloor).toBeCloseTo(0.5);
    expect(ev.reasons.join(' ')).toMatch(/softer tone/);
  });

  it('strong content rescues a misread Prism intent partway', () => {
    const ev = evaluateQuestTurn(order({ prism: { intent: 'time', politeness: 0.85 } }));
    expect(ev.intent.fit).toBeGreaterThanOrEqual(0.65);
    expect(ev.stepComplete).toBe(true);
  });

  it('a clipped word dropped off-topic is practice, not mastery', () => {
    const ev = evaluateQuestTurn(order({
      playerText: 'dhanyavad is a nice word',
      prism: { intent: 'chat', politeness: 0.6 },
      clippedWords: ['dhanyavad'],
    }));
    expect(ev.usedClippedWords).toEqual(['dhanyavad']);
    expect(ev.dimensions.clippedWord).toBeLessThan(1);
    expect(ev.mastery?.newlyMasterable).toBe(false);
  });
});

describe('Prism-shaped inputs', () => {
  it('accepts raw 2–10 Prism politeness and 0–1 contract politeness identically', () => {
    const a = evaluateQuestTurn(order({ prism: { intent: 'order', politeness: 8 } }));
    const b = evaluateQuestTurn(order({ prism: { intent: 'order', politeness: 0.8 } }));
    expect(a.score).toBe(b.score);
    expect(normalisePoliteness(2, '')).toBeCloseTo(0.2);
    expect(normalisePoliteness(undefined, 'please thank you namaste')).toBeGreaterThan(0.7);
  });

  it('normalises intent aliases', () => {
    expect(normaliseIntent('bargain')).toBe('negotiate');
    expect(normaliseIntent('price')).toBe('numbers');
    expect(normaliseIntent('generic')).toBe('chat');
    expect(normaliseIntent(undefined)).toBe('chat');
    const ev = evaluateQuestTurn({
      playerText: 'Bhaiya kam karo, twenty please', coach: 'S2', step: 'negotiate',
      prism: { intent: 'haggle', politeness: 0.8 }, clippedWords: ['kam'],
    });
    expect(ev.intent.normalised).toBe('negotiate');
    expect(ev.stepComplete).toBe(true);
  });

  it('low Prism confidence does not sink a good turn', () => {
    const ev = evaluateQuestTurn(order({
      prism: { intent: 'order', politeness: 0.85, confidence: 0.2 },
    }));
    expect(ev.stepComplete).toBe(true);
  });

  it('infers the step from questState, then coach', () => {
    expect(inferStep({ playerText: 'x', coach: 'B2', questState: 'tte ticket check' })).toBe('tte');
    expect(inferStep({ playerText: 'x', coach: 'S2', questState: 'hawker bargain' })).toBe('negotiate');
    expect(inferStep({ playerText: 'x', coach: 'PLATFORM', prism: { intent: 'order' } })).toBe('halt-buy');
    expect(inferStep({ playerText: 'x', coach: 'B2' })).toBe('dilemma');
    expect(inferStep({ playerText: 'x', coach: 'A1' })).toBe('tte');
  });

  it('evaluateAllSteps ranks eligible steps first', () => {
    const all = evaluateAllSteps(order({ step: undefined }));
    expect(all).toHaveLength(5);
    expect(all[0]?.step).toBe('order');
    expect(all[0]?.coachEligible).toBe(true);
  });
});

describe('anti-gaming', () => {
  it('exact repeat: quality still passes, bankable credit ~zero, no mastery farm', () => {
    const first = evaluateQuestTurn(order());
    const repeat = evaluateQuestTurn(order({
      priorAttempts: ['Anna, please give me two chai'],
    }));
    expect(repeat.score).toBe(first.score);
    expect(repeat.stepComplete).toBe(true); // zero guilt: a retry is never punished
    expect(repeat.novelty).toBe(0);
    expect(repeat.credit).toBeLessThan(0.1);
    expect(repeat.mastery?.newlyMasterable).toBe(false);
    expect(repeat.antiGaming).toMatchObject({ repeat: true });
    expect(repeat.antiGaming.flags).toContain('exact-repeat');
  });

  it('near-duplicate phrasing is damped almost as hard', () => {
    const ev = evaluateQuestTurn(order({
      playerText: 'Anna please give me two chai please',
      priorAttempts: ['Anna, please give me two chai'],
    }));
    expect(ev.similarity).toBeGreaterThanOrEqual(0.85);
    expect(ev.credit).toBeLessThan(0.15);
    expect(ev.antiGaming.flags).toContain('near-duplicate');
  });

  it('the same word in a genuinely fresh sentence still earns mastery', () => {
    const ev = evaluateQuestTurn(order({
      priorAttempts: [{ text: 'chai kodi anna', step: 'order', clippedWord: 'chai' }],
    }));
    expect(ev.novelty).toBeGreaterThan(0.5);
    expect(ev.mastery?.newlyMasterable).toBe(true);
    expect(ev.credit).toBeGreaterThan(0.5);
  });

  it('same words aimed at a different step are not a repeat', () => {
    const ev = evaluateQuestTurn(order({
      priorAttempts: [{ text: 'Anna, please give me two chai', step: 'negotiate' }],
    }));
    expect(ev.novelty).toBe(1);
    expect(ev.antiGaming.repeat).toBe(false);
  });

  it('an already-mastered word cannot be farmed again', () => {
    const ev = evaluateQuestTurn(order({ masteredWords: ['chai'] }));
    expect(ev.mastery).toMatchObject({ alreadyMastered: true, credit: 0, newlyMasterable: false });
  });

  it('keyword stuffing is flagged and damped', () => {
    const stuffed = evaluateQuestTurn(order({
      playerText: 'chai chai chai chai chai chai please give two',
    }));
    expect(stuffed.antiGaming.keywordStuffing).toBe(true);
    expect(stuffed.credit).toBeLessThan(evaluateQuestTurn(order()).credit);
    expect(stuffed.mastery?.newlyMasterable).toBe(false);
  });

  it('only player history turns count toward repeats', () => {
    const ev = evaluateQuestTurn(order({
      history: [
        { role: 'npc', text: 'Anna, please give me two chai' },
        { role: 'player', text: 'namaste, nice train' },
      ],
    }));
    expect(ev.antiGaming.repeat).toBe(false);
    expect(ev.novelty).toBeGreaterThan(0.5);
  });
});

describe('difficulty scaling by coach', () => {
  it('thresholds descend A1 > B2 > S2 > PC > PLATFORM', () => {
    const deltas = (['A1', 'B2', 'S2', 'PC', 'PLATFORM'] as const)
      .map((c) => COACH_DIFFICULTY[c].thresholdDelta);
    expect(deltas).toEqual([...deltas].sort((a, b) => b - a));
    expect(new Set(deltas).size).toBe(5);
  });

  it('the same middling TTE turn passes the rush but not polite A1', () => {
    const base: QuestEvalInput = {
      playerText: 'ticket here', step: 'tte', coach: 'PLATFORM',
      prism: { intent: 'polite', politeness: 0.55 }, clippedWords: [],
    };
    const rush = evaluateQuestTurn(base);
    const a1 = evaluateQuestTurn({ ...base, coach: 'A1' });
    expect(rush.score).toBe(a1.score); // same utterance quality…
    expect(rush.threshold).toBeLessThan(a1.threshold); // …different bar
    expect(rush.stepComplete).toBe(true);
    expect(a1.stepComplete).toBe(false);
    expect(a1.verdict).toBe('so-close');
  });

  it('register fit rewards the coach’s own music', () => {
    const formal = evaluateQuestTurn({
      playerText: 'Namaste sir, here is my ticket', coach: 'A1', step: 'tte',
      prism: { intent: 'greet', politeness: 0.9 },
    });
    const bazaarInA1 = evaluateQuestTurn({
      playerText: 'Arre bhaiya, ticket adjust karo', coach: 'A1', step: 'tte',
      prism: { intent: 'chat', politeness: 0.5 },
    });
    expect(formal.dimensions.register).toBe(1);
    expect(bazaarInA1.dimensions.register).toBeLessThan(formal.dimensions.register);
  });
});

describe('ledger: varied partials accumulate, echoes do not', () => {
  it('two varied partial attempts can complete a step together', () => {
    const a = evaluateQuestTurn(order({
      playerText: 'chai please', prism: { intent: 'time', politeness: 0.9 },
    }));
    const b = evaluateQuestTurn(order({
      playerText: 'anna chai', prism: { intent: 'time', politeness: 0.9 },
      priorAttempts: ['chai please'],
    }));
    expect(a.stepComplete).toBe(false);
    expect(b.stepComplete).toBe(false);
    let ledger = applyEvaluation(emptyLedger(), a);
    expect(ledger.completedSteps).not.toContain('order');
    ledger = applyEvaluation(ledger, b);
    expect(ledger.completedSteps).toContain('order');
    expect(ledger.stamps[0]).toBe(false); // negotiate still owed
  });

  it('re-applying the same fingerprint banks nothing (double-spend guard)', () => {
    const ev = evaluateQuestTurn(order());
    const once = applyEvaluation(emptyLedger(), ev);
    const twice = applyEvaluation(once, ev);
    expect(twice.stepCredit.order).toBe(once.stepCredit.order);
    expect(twice.masteredWords).toEqual(['chai']);
  });

  it('stamps flip only when their steps are truly done', () => {
    let ledger = emptyLedger();
    ledger = applyEvaluation(ledger, evaluateQuestTurn(order()));
    expect(ledger.stamps).toEqual([false, false, false]);
    ledger = applyEvaluation(ledger, evaluateQuestTurn({
      playerText: 'Bhaiya, thirty is too much — kam karo, twenty please',
      coach: 'S2', step: 'negotiate',
      prism: { intent: 'negotiate', politeness: 0.8 }, clippedWords: ['kam'],
    }));
    expect(ledger.stamps[0]).toBe(true);
    ledger = applyEvaluation(ledger, evaluateQuestTurn({
      playerText: 'Namaste sir, here is my ticket, berth twenty',
      coach: 'B2', step: 'tte',
      prism: { intent: 'greet', politeness: 0.9 }, clippedWords: ['namaste'],
    }));
    expect(ledger.stamps[2]).toBe(true);
    expect(ledger.stamps[1]).toBe(false);
  });

  it('applyEvaluation is pure — the input ledger is untouched', () => {
    const before = emptyLedger();
    const snapshot = JSON.stringify(before);
    applyEvaluation(before, evaluateQuestTurn(order()));
    expect(JSON.stringify(before)).toBe(snapshot);
  });
});

describe('determinism + purity', () => {
  it('same input → identical evaluation, input unmutated', () => {
    const input = order({ priorAttempts: ['chai kodi'] });
    const snapshot = JSON.stringify(input);
    const a = evaluateQuestTurn(input);
    const b = evaluateQuestTurn(input);
    expect(a).toEqual(b);
    expect(JSON.stringify(input)).toBe(snapshot);
  });

  it('fingerprints ignore case/punctuation but distinguish phrasing', () => {
    expect(fingerprint('Anna, please give me two chai!'))
      .toBe(fingerprint('anna please give me two chai'));
    expect(fingerprint('anna chai kodi')).not.toBe(fingerprint('anna please give me two chai'));
  });

  it('every verdict carries reasons and a hint', () => {
    for (const ev of evaluateAllSteps(order({ step: undefined }))) {
      expect(ev.reasons.length).toBeGreaterThan(0);
      expect(ev.hint.length).toBeGreaterThan(10);
      expect(ev.score).toBeGreaterThanOrEqual(0);
      expect(ev.score).toBeLessThanOrEqual(1);
      expect(ev.credit).toBeLessThanOrEqual(ev.score + 0.001);
    }
  });
});
