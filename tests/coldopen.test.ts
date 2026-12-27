// Lane A round-2 contract: cold-open attempt classification, Marathi hard
// requirement, and stamp/provenance honesty (coldopen-critic-1 P0-2/P1-3/P2).
// The stamp must never claim what the player did not do.
import { describe, expect, it } from 'vitest';
import {
  buildColdOpenDiary,
  checkColdOpenAttempt,
  classifyColdOpenAttempt,
  langCodeForRoute,
  pickChaiPhrase,
  type ColdOpenRoute,
} from '../src/ui/coldOpen';

const marathi: ColdOpenRoute = {
  id: 'marathi-deccan-queen',
  language: 'Marathi',
  lang: 'mr-IN',
  trainName: 'Deccan Queen',
  from: 'Pune',
  to: 'Mumbai CSMT',
  phrases: [
    {
      id: 'mr-greet-1', act: 'greet',
      native: 'नमस्कार, तुम्ही कसे आहात?', phonetic: 'namaskār, tumhī kase āhāt?',
      gloss: 'Hello, how are you?',
    },
    {
      id: 'mr-order-2', act: 'order',
      native: 'एक कटिंग चहा द्या, साखर कमी.',
      phonetic: 'ek kaṭiṅg chahā dyā, sākhar kamī.',
      gloss: 'Give me one cutting chai, less sugar.',
      replyNative: 'चहा तयार आहे, कप धरा.',
      replyPhonetic: 'chahā tayār āhe, kap dharā.',
      replyGloss: 'The tea is ready — hold the cup.',
    },
  ],
};
const phrase = pickChaiPhrase(marathi);

describe('pickChaiPhrase — Marathi hard requirement', () => {
  it('picks the chai order phrase with a reply', () => {
    expect(phrase.id).toBe('mr-order-2');
  });

  it('no route → scripted Marathi fallback', () => {
    expect(pickChaiPhrase(undefined).id).toBe('mr-order-2');
    expect(pickChaiPhrase(undefined).phonetic).toContain('kaṭiṅg');
  });

  it('non-chai route throws loudly instead of narrating chai over it', () => {
    const kannadaLike: ColdOpenRoute = {
      id: 'kannada', language: 'Kannada', lang: 'kn-IN',
      phrases: [{
        id: 'kn-order-1', act: 'order', native: 'ಒಂದು ವಡೆ ಕೊಡಿ',
        phonetic: 'ondu vaḍe koḍi', gloss: 'Give me one vada.',
        replyNative: 'ಸರಿ', replyGloss: 'Okay.',
      }],
    };
    expect(() => pickChaiPhrase(kannadaLike)).toThrow(/no chai order phrase/);
  });

  it('chai phrase without a reply throws (nothing to carry back)', () => {
    const noReply: ColdOpenRoute = {
      id: 'x', language: 'Marathi',
      phrases: [{
        id: 'p', act: 'order', native: 'चहा द्या', phonetic: 'chahā dyā',
        gloss: 'Give me chai.',
      }],
    };
    expect(() => pickChaiPhrase(noReply)).toThrow(/no chai order phrase/);
  });
});

describe('checkColdOpenAttempt / classifyColdOpenAttempt', () => {
  it('produced: full phonetic, diacritic-free, chips-in-order', () => {
    expect(checkColdOpenAttempt('ek kaṭiṅg chahā dyā, sākhar kamī.', phrase)).toBe(true);
    expect(checkColdOpenAttempt('ek kating chaha dya sakhar kami', phrase)).toBe(true);
    expect(classifyColdOpenAttempt('ek kating chaha dya', phrase)).toBe('produced');
  });

  it('produced: forgiving partial phrase (two real words)', () => {
    expect(checkColdOpenAttempt('chaha dya', phrase)).toBe(true);
    expect(checkColdOpenAttempt('ek chaha', phrase)).toBe(true);
  });

  it('produced: native script', () => {
    expect(checkColdOpenAttempt('एक कटिंग चहा द्या', phrase)).toBe(true);
    expect(classifyColdOpenAttempt('चहा द्या', phrase)).toBe('produced');
  });

  it('english keyword attempts are a recast, never a pass', () => {
    // The exact critic-1 hole: "tea please" used to earn
    // "You just asked for chai without English."
    expect(checkColdOpenAttempt('tea please', phrase)).toBe(false);
    expect(classifyColdOpenAttempt('tea please', phrase)).toBe('english');
    expect(checkColdOpenAttempt('chai please', phrase)).toBe(false);
    expect(classifyColdOpenAttempt('one chai, less sugar please', phrase)).toBe('english');
    expect(classifyColdOpenAttempt('give me tea', phrase)).toBe('english');
  });

  it('partial: single word, gibberish, unrelated native fragment', () => {
    expect(classifyColdOpenAttempt('chaha', phrase)).toBe('partial');
    expect(checkColdOpenAttempt('chaha', phrase)).toBe(false);
    expect(classifyColdOpenAttempt('blah blah blah', phrase)).toBe('partial');
    // First-6-chars slice bug: a fragment of another sentence must not pass.
    expect(checkColdOpenAttempt('एक कटिंग', phrase)).toBe(true); // two real words — ok
    expect(classifyColdOpenAttempt('नमस्कार', phrase)).toBe('partial');
  });

  it('empty: blank and punctuation only', () => {
    expect(classifyColdOpenAttempt('', phrase)).toBe('empty');
    expect(classifyColdOpenAttempt('   ', phrase)).toBe('empty');
    expect(checkColdOpenAttempt('...', phrase)).toBe(false);
  });

  it('carry reply phrase checks the same way', () => {
    const reply = {
      id: 'r', act: 'reply', native: phrase.replyNative!,
      phonetic: phrase.replyPhonetic!, gloss: phrase.replyGloss!,
    };
    expect(checkColdOpenAttempt('chaha tayar ahe, kap dhara', reply)).toBe(true);
    expect(classifyColdOpenAttempt('tea is ready please', reply)).toBe('english');
    expect(checkColdOpenAttempt('', reply)).toBe(false);
  });
});

describe('buildColdOpenDiary — stamp/provenance match what happened', () => {
  const combos = [
    ['produced', 'produced'],
    ['produced', 'handed'],
    ['echoed', 'produced'],
    ['echoed', 'handed'],
    ['assisted', 'produced'],
    ['assisted', 'handed'],
  ] as const;

  it('no combination claims "without English" or mastery', () => {
    for (const [f, c] of combos) {
      const e = buildColdOpenDiary(marathi, phrase, f, c);
      expect(e.stamp).not.toMatch(/without English|master/i);
      expect(e.provenance).not.toMatch(/without English|master/i);
      expect(e.state).toBe('borrowed');
      expect(e.firstUse).toBe(f);
      expect(e.carryUse).toBe(c);
    }
  });

  it('produced + produced earns the both-ways stamp', () => {
    const e = buildColdOpenDiary(marathi, phrase, 'produced', 'produced');
    expect(e.stamp).toContain('both ways');
    expect(e.provenance).toContain("carried Ajji's sentence");
    expect(e.provenance).toContain('carried his answer back');
  });

  it('echoed + handed claims neither carry', () => {
    const e = buildColdOpenDiary(marathi, phrase, 'echoed', 'handed');
    expect(e.stamp).toContain('said it with Ajji');
    expect(e.provenance).toContain('said it along with Ajji');
    expect(e.provenance).toContain('handed her the cup');
    expect(e.provenance).not.toContain('carried');
  });

  it('assisted is honest that Ajji said it with you', () => {
    const e = buildColdOpenDiary(marathi, phrase, 'assisted', 'handed');
    expect(e.stamp).toContain('Ajji said it with you');
    expect(e.provenance).toContain('Ajji said it with you');
  });

  it('produced + handed does not claim the answer was carried', () => {
    const e = buildColdOpenDiary(marathi, phrase, 'produced', 'handed');
    expect(e.stamp).toContain('to the chai wallah');
    expect(e.provenance).not.toContain('carried his answer');
  });
});

describe('langCodeForRoute — valid BCP47, never a language name', () => {
  it('uses pack lang, else name map, else mr-IN', () => {
    expect(langCodeForRoute(marathi)).toBe('mr-IN');
    expect(langCodeForRoute({ id: 'k', language: 'Kannada' })).toBe('kn-IN');
    expect(langCodeForRoute({ id: 'k', language: 'Kannada', lang: 'Kannada' })).toBe('kn-IN');
    expect(langCodeForRoute(undefined)).toBe('mr-IN');
  });
});
