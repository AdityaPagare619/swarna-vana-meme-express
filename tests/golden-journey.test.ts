import { beforeEach, describe, expect, it } from 'vitest';
import type { PlayerState } from '../shared/contracts';
import { pack as kannada } from '../src/content/routes/kannada';
import { pack as tamil } from '../src/content/routes/tamil';
import { QUEST_FLAGS, applyAction, createState } from '../src/game/quests';
import { getAllSrsWords } from '../src/game/spacedRepetition';
import {
  anchorWordsForRoute,
  checkRecallMatch,
  clearMasteryForTests,
  funnyMisunderstanding,
  getWordStage,
  hintLevelForStage,
  recordWordProgress,
  sarviNextStepText,
  type JourneyScene,
} from '../src/game/wordMastery';

const ALL_SCENES: JourneyScene[] = ['hawker', 'ajji', 'tte', 'halt'];

describe('Golden Journey — wordMastery', () => {
  beforeEach(() => {
    clearMasteryForTests();
  });

  it('anchorWordsForRoute(kannada) returns 8 unique Kannada anchors covering all 4 scenes', () => {
    const anchors = anchorWordsForRoute(kannada);
    expect(anchors).toHaveLength(8);

    const ids = new Set(anchors.map((a) => a.id));
    const natives = new Set(anchors.map((a) => a.native));
    expect(ids.size).toBe(8);
    expect(natives.size).toBe(8);

    const scenes = new Set(anchors.map((a) => a.scene));
    for (const scene of ALL_SCENES) {
      expect(scenes.has(scene), `missing scene ${scene}`).toBe(true);
    }

    for (const a of anchors) {
      expect(a.phraseId.trim().length).toBeGreaterThan(0);
      expect(a.native.trim().length).toBeGreaterThan(0);
      expect(a.phonetic.trim().length).toBeGreaterThan(0);
      expect(a.gloss.trim().length).toBeGreaterThan(0);
      expect(a.acceptedForms.length).toBeGreaterThan(0);
    }
  });

  it('anchorWordsForRoute(tamil) returns 8 valid unique anchors', () => {
    const anchors = anchorWordsForRoute(tamil);
    expect(anchors).toHaveLength(8);

    const ids = new Set(anchors.map((a) => a.id));
    const natives = new Set(anchors.map((a) => a.native));
    expect(ids.size).toBe(8);
    expect(natives.size).toBe(8);

    for (const a of anchors) {
      expect(a.phraseId.trim().length).toBeGreaterThan(0);
      expect(a.native.trim().length).toBeGreaterThan(0);
      expect(a.phonetic.trim().length).toBeGreaterThan(0);
      expect(a.gloss.trim().length).toBeGreaterThan(0);
      expect(ALL_SCENES).toContain(a.scene);
      expect(a.acceptedForms.length).toBeGreaterThan(0);
    }
  });

  it('recordWordProgress progresses seen → tried → spoken → owned, never downgrades, auto-promotes, works in Node, and syncs spacedRepetition', () => {
    const word = anchorWordsForRoute(kannada).find((a) => a.id === 'kn-eshtu')!;
    expect(typeof localStorage).toBe('undefined');

    const r1 = recordWordProgress({
      route: kannada,
      native: word.native,
      phonetic: word.phonetic,
      gloss: word.gloss,
      stage: 'seen',
    });
    expect(r1.stage).toBe('seen');
    expect(r1.uses).toBe(1);
    expect(r1.spokenUses).toBe(0);
    expect(getWordStage(kannada.id, word.native)).toBe('seen');

    const r2 = recordWordProgress({
      route: kannada,
      native: word.native,
      phonetic: word.phonetic,
      gloss: word.gloss,
      stage: 'tried',
    });
    expect(r2.stage).toBe('tried');
    expect(r2.uses).toBe(2);
    expect(r2.spokenUses).toBe(0);

    // Never downgrades back to 'seen'
    const rDowngrade = recordWordProgress({
      route: kannada,
      native: word.native,
      phonetic: word.phonetic,
      gloss: word.gloss,
      stage: 'seen',
    });
    expect(rDowngrade.stage).toBe('tried');
    expect(rDowngrade.uses).toBe(3);

    // Spoken use with uses >= 2 && spokenUses >= 1 auto-promotes to 'owned'
    const rAutoOwned = recordWordProgress({
      route: kannada,
      native: word.native,
      phonetic: word.phonetic,
      gloss: word.gloss,
      stage: 'spoken',
      viaVoice: true,
    });
    expect(rAutoOwned.uses).toBeGreaterThanOrEqual(2);
    expect(rAutoOwned.spokenUses).toBeGreaterThanOrEqual(1);
    expect(rAutoOwned.stage).toBe('owned');
    expect(getWordStage(kannada.id, word.native)).toBe('owned');

    // Never downgrades from 'owned'
    const rStayOwned = recordWordProgress({
      route: kannada,
      native: word.native,
      phonetic: word.phonetic,
      gloss: word.gloss,
      stage: 'tried',
    });
    expect(rStayOwned.stage).toBe('owned');

    // First-ever spoken use stays 'spoken' (uses === 1)
    const secondWord = anchorWordsForRoute(kannada).find((a) => a.id === 'kn-svalpa')!;
    const s1 = recordWordProgress({
      route: kannada,
      native: secondWord.native,
      phonetic: secondWord.phonetic,
      gloss: secondWord.gloss,
      stage: 'spoken',
      viaVoice: true,
    });
    expect(s1.uses).toBe(1);
    expect(s1.spokenUses).toBe(1);
    expect(s1.stage).toBe('spoken');

    // Second use auto-promotes to 'owned' even if passed stage is 'tried'
    const s2 = recordWordProgress({
      route: kannada,
      native: secondWord.native,
      phonetic: secondWord.phonetic,
      gloss: secondWord.gloss,
      stage: 'tried',
    });
    expect(s2.uses).toBe(2);
    expect(s2.spokenUses).toBe(1);
    expect(s2.stage).toBe('owned');

    // Populates client-side spacedRepetition deck
    const srsWords = getAllSrsWords(kannada.id);
    expect(srsWords.some((w) => w.native === word.native && w.gloss === word.gloss)).toBe(true);
    expect(srsWords.some((w) => w.native === secondWord.native && w.gloss === secondWord.gloss)).toBe(true);
  });

  it('hintLevelForStage returns 1 for null/seen, 2 for tried, 3 for spoken, 4 for owned or halt', () => {
    expect(hintLevelForStage(null)).toBe(1);
    expect(hintLevelForStage('seen')).toBe(1);
    expect(hintLevelForStage('tried')).toBe(2);
    expect(hintLevelForStage('spoken')).toBe(3);
    expect(hintLevelForStage('owned')).toBe(4);

    // Halt always forces level 4 (cold recall)
    expect(hintLevelForStage(null, 'halt')).toBe(4);
    expect(hintLevelForStage('seen', 'halt')).toBe(4);
    expect(hintLevelForStage('tried', 'halt')).toBe(4);
    expect(hintLevelForStage('spoken', 'halt')).toBe(4);
    expect(hintLevelForStage('owned', 'halt')).toBe(4);
  });

  it('checkRecallMatch accepts native text, Romanized variants, minor typos, and rejects pure English', () => {
    const anchors = anchorWordsForRoute(kannada);

    // Native Kannada text
    const nativeHit = checkRecallMatch('ಒಂದು ಕಾಫಿ ಎಷ್ಟು?', anchors);
    expect(nativeHit.matched).toBe(true);
    expect(nativeHit.englishOnly).toBe(false);
    expect(nativeHit.matchedWord?.id).toBe('kn-eshtu');

    // Romanized variants
    expect(checkRecallMatch('eshtu', anchors)).toMatchObject({
      matched: true,
      englishOnly: false,
      matchedWord: { id: 'kn-eshtu' },
    });
    expect(checkRecallMatch('swalpa', anchors)).toMatchObject({
      matched: true,
      englishOnly: false,
      matchedWord: { id: 'kn-svalpa' },
    });
    expect(checkRecallMatch('dhanyavada', anchors)).toMatchObject({
      matched: true,
      englishOnly: false,
      matchedWord: { id: 'kn-dhanyavadagalu' },
    });

    // Minor typo (edit distance 1)
    const typoHit = checkRecallMatch('dhanyavadagal', anchors);
    expect(typoHit.matched).toBe(true);
    expect(typoHit.englishOnly).toBe(false);
    expect(typoHit.matchedWord?.id).toBe('kn-dhanyavadagalu');

    // Pure English must be rejected
    const eng1 = checkRecallMatch('how much is one coffee', anchors);
    expect(eng1.matched).toBe(false);
    expect(eng1.englishOnly).toBe(true);
    expect(eng1.matchedWord).toBeNull();

    const eng2 = checkRecallMatch('thank you very much', anchors);
    expect(eng2.matched).toBe(false);
    expect(eng2.englishOnly).toBe(true);
    expect(eng2.matchedWord).toBeNull();
  });

  it('funnyMisunderstanding returns non-empty warm playful repair text for every scene', () => {
    for (const scene of ALL_SCENES) {
      const repair = funnyMisunderstanding(kannada, scene, 'how much is one coffee');
      expect(repair.scene).toBe(scene);
      expect(repair.npcLine.trim().length).toBeGreaterThan(0);
      expect(repair.npcPhonetic.trim().length).toBeGreaterThan(0);
      expect(repair.npcGloss.trim().length).toBeGreaterThan(0);
      expect(repair.retryPrompt.trim().length).toBeGreaterThan(0);
      expect(repair.targetWord.native.trim().length).toBeGreaterThan(0);
    }
  });

  it('sarviNextStepText returns concise strings (<= 75 chars) advancing as stamps are earned', () => {
    const s0 = createState(kannada.id, 'en-IN', 1_000);
    const t0 = sarviNextStepText(s0, kannada, 'A1');

    const s0Ordered = { ...s0, questStage: QUEST_FLAGS.ordered };
    const t0Ordered = sarviNextStepText(s0Ordered, kannada, 'S2');

    const s1 = { ...s0, questStage: QUEST_FLAGS.ordered | QUEST_FLAGS.negotiated, stamps: [true, false, false] };
    const t1 = sarviNextStepText(s1, kannada, 'S2');

    const s2 = {
      ...s1,
      questStage: QUEST_FLAGS.ordered | QUEST_FLAGS.negotiated | QUEST_FLAGS.dilemma,
      stamps: [true, true, false],
    };
    const t2 = sarviNextStepText(s2, kannada, 'B2');

    const s3 = {
      ...s2,
      questStage: QUEST_FLAGS.ordered | QUEST_FLAGS.negotiated | QUEST_FLAGS.dilemma | QUEST_FLAGS.tteOrHalt,
      stamps: [true, true, true],
    };
    const t3 = sarviNextStepText(s3, kannada, 'PLATFORM');

    for (const line of [t0, t0Ordered, t1, t2, t3]) {
      expect(line.trim().length).toBeGreaterThan(0);
      expect(line.length).toBeLessThanOrEqual(75);
    }

    expect(t0).not.toBe(t0Ordered);
    expect(t0Ordered).not.toBe(t1);
    expect(t1).not.toBe(t2);
    expect(t2).not.toBe(t3);
  });
});

describe('Golden Journey — quests strictRecall gate', () => {
  it('blocks progression with a warm [hint] when strictRecall is true and recalled is false/missing', () => {
    const cases = [
      { coach: 'S2' as const, action: { type: 'order' as const, coach: 'S2' as const, price: 20, item: 'Filter coffee', strictRecall: true, recalled: false }, flag: QUEST_FLAGS.ordered },
      { coach: 'S2' as const, action: { type: 'negotiate' as const, coach: 'S2' as const, saved: 5, strictRecall: true }, flag: QUEST_FLAGS.negotiated },
      { coach: 'B2' as const, action: { type: 'dilemma' as const, coach: 'B2' as const, strictRecall: true, recalled: false }, flag: QUEST_FLAGS.dilemma },
      { coach: 'A1' as const, action: { type: 'tte' as const, coach: 'A1' as const, strictRecall: true, recalled: false }, flag: QUEST_FLAGS.tteOrHalt },
      { coach: 'PLATFORM' as const, action: { type: 'halt-buy' as const, coach: 'PLATFORM' as const, price: 40, item: 'Benne dose', strictRecall: true, recalled: false }, flag: QUEST_FLAGS.tteOrHalt },
    ];

    for (const c of cases) {
      const start = { ...createState(kannada.id, 'en-IN', 1_000), coach: c.coach };
      const res = applyAction(start, c.action);
      expect(res.state.questStage & c.flag, `${c.action.type} should stay blocked`).toBe(0);
      expect(res.state.stamps).toEqual([false, false, false]);
      expect(res.state.wallet).toBe(start.wallet);
      expect(res.events.some((e) => e.startsWith('[hint]')), `${c.action.type} should emit [hint]`).toBe(true);
    }
  });

  it('awards flags and stamps when strictRecall is true and recalled is true', () => {
    let state: PlayerState = { ...createState(kannada.id, 'en-IN', 1_000), coach: 'S2' };
    state = applyAction(state, { type: 'order', coach: 'S2', item: 'Filter coffee', price: 20, strictRecall: true, recalled: true }).state;
    expect(state.questStage & QUEST_FLAGS.ordered).toBeTruthy();

    state = applyAction(state, { type: 'negotiate', coach: 'S2', saved: 5, strictRecall: true, recalled: true }).state;
    expect(state.questStage & QUEST_FLAGS.negotiated).toBeTruthy();
    expect(state.stamps[0]).toBe(true);

    state = applyAction({ ...state, coach: 'B2' }, { type: 'dilemma', coach: 'B2', strictRecall: true, recalled: true }).state;
    expect(state.questStage & QUEST_FLAGS.dilemma).toBeTruthy();
    expect(state.stamps[1]).toBe(true);

    state = applyAction({ ...state, coach: 'A1' }, { type: 'tte', coach: 'A1', strictRecall: true, recalled: true }).state;
    expect(state.questStage & QUEST_FLAGS.tteOrHalt).toBeTruthy();
    expect(state.stamps[2]).toBe(true);
  });

  it('preserves legacy behavior when strictRecall is omitted', () => {
    let state: PlayerState = { ...createState(kannada.id, 'en-IN', 1_000), coach: 'S2' };
    state = applyAction(state, { type: 'order', coach: 'S2', item: 'Filter coffee', price: 20 }).state;
    state = applyAction(state, { type: 'negotiate', coach: 'S2' }).state;
    expect(state.stamps[0]).toBe(true);

    state = applyAction({ ...state, coach: 'B2' }, { type: 'dilemma', coach: 'B2' }).state;
    expect(state.stamps[1]).toBe(true);

    state = applyAction({ ...state, coach: 'PLATFORM' }, { type: 'halt-buy', coach: 'PLATFORM', item: 'Benne dose', price: 90 }).state;
    expect(state.stamps[2]).toBe(true);
  });
});
