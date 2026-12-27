// Lane D round-2 — diary honesty: stamp triangulation, monotonic refresh,
// preview honesty, seed-as-demo, early-state proof, fragment redaction.
// Fixtures mirror diary-critic-1.md S1.1–S1.6 failure shapes exactly.
import { describe, expect, it } from 'vitest';
import {
  carriedCount,
  diaryPhraseFromRecord,
  emptyDiaryData,
  isPreviewUnlocked,
  isStampEarned,
  mergeDiaryData,
  previewBeatsFor,
  proofSummary,
  redactFragmentText,
  seedDiaryData,
  type DiaryData,
  type StampEvidence,
  type TriangulatedStamp,
} from '../src/ui/diary';
import { createPhraseRecord } from '../src/game/phraseLadder';

const ev = (over: Partial<StampEvidence>): StampEvidence => ({
  register: 'peer',
  withWhom: 'Arif, the chai seller',
  sentence: 'भाऊ, एक चहा देशील का?',
  sceneLabel: 'chai',
  lang: 'mr-IN',
  unaided: true,
  ...over,
});

const stamp = (evidence: StampEvidence[]): TriangulatedStamp => ({
  id: 'stamp-ask',
  skill: 'Ask kindly',
  language: 'Marathi',
  lang: 'mr-IN',
  nanaLine: 'Tone is half the language.',
  evidence,
});

const GENUINE: StampEvidence[] = [
  ev({ register: 'elder', withWhom: 'Kaka', sentence: 'काका, जागा मिळेल का?' }),
  ev({ register: 'peer', withWhom: 'Arif', sentence: 'भाऊ, चहा देशील का?' }),
  ev({ register: 'child', withWhom: 'Chintu', sentence: 'चिंटू, पुस्तक बघू का?' }),
];

describe('isStampEarned (S1.3)', () => {
  it('earns on elder+peer+child, distinct people, unaided, same language', () => {
    expect(isStampEarned(stamp(GENUINE))).toBe(true);
  });

  it('rejects empty sentences / empty people (critic node-run shape)', () => {
    const junk = (['elder', 'peer', 'child'] as const).map((register) =>
      ev({ register, sentence: '', withWhom: '' }),
    );
    expect(isStampEarned(stamp(junk))).toBe(false);
    const spaces = GENUINE.map((e) => ({ ...e, sentence: '   ' }));
    expect(isStampEarned(stamp(spaces))).toBe(false);
  });

  it('rejects one person in three register hats', () => {
    const same = (['elder', 'peer', 'child'] as const).map((register) =>
      ev({ register, withWhom: 'Arif', sentence: 'भाऊ, चहा देशील का?' }),
    );
    expect(isStampEarned(stamp(same))).toBe(false);
    // Case/whitespace variants of the same person still count as one.
    const sneaky = [
      ev({ register: 'elder', withWhom: 'Arif' }),
      ev({ register: 'peer', withWhom: ' arif ' }),
      ev({ register: 'child', withWhom: 'Chintu', sentence: 'चिंटू, पुस्तक बघू का?' }),
    ];
    expect(isStampEarned(stamp(sneaky))).toBe(false);
  });

  it('rejects wrong-language evidence (Hindi cannot stamp Marathi)', () => {
    const mixed = GENUINE.map((e) =>
      e.register === 'child' ? { ...e, lang: 'hi-IN' as const } : e,
    );
    expect(isStampEarned(stamp(mixed))).toBe(false);
  });

  it('rejects scaffolded echoes (unaided required)', () => {
    const helped = GENUINE.map((e) =>
      e.register === 'elder' ? { ...e, unaided: false } : e,
    );
    expect(isStampEarned(stamp(helped))).toBe(false);
  });

  it('accepts when a valid trio exists among extra junk rows', () => {
    const rows = [...GENUINE, ev({ register: 'elder', withWhom: '', sentence: '' })];
    expect(isStampEarned(stamp(rows))).toBe(true);
  });
});

describe('mergeDiaryData monotonicity (S1.4)', () => {
  const earned = (): DiaryData => ({
    ...emptyDiaryData('test'),
    stamps: [stamp(GENUINE)],
  });

  it('refresh omitting an evidence row cannot un-stamp', () => {
    const next = earned();
    next.stamps = [stamp(GENUINE.slice(0, 2))];
    const merged = mergeDiaryData(earned(), next);
    expect(isStampEarned(merged.stamps[0])).toBe(true);
    expect(merged.stamps[0].evidence.length).toBe(3);
  });

  it('refresh omitting the whole stamp keeps it (permanent)', () => {
    const next = { ...emptyDiaryData('test'), stamps: [] };
    const merged = mergeDiaryData(earned(), next);
    expect(merged.stamps).toHaveLength(1);
    expect(isStampEarned(merged.stamps[0])).toBe(true);
  });

  it('evidence only grows; duplicates do not pile up', () => {
    const next = earned();
    next.stamps = [
      stamp([...GENUINE, ev({ register: 'child', withWhom: 'Meera', sentence: 'मीरा, बघ ना?' })]),
    ];
    const once = mergeDiaryData(earned(), next);
    const twice = mergeDiaryData(once, next);
    expect(once.stamps[0].evidence).toHaveLength(4);
    expect(twice.stamps[0].evidence).toHaveLength(4);
  });

  it('understood fragments never un-light; first proof never lost', () => {
    const prev: DiaryData = {
      ...emptyDiaryData('test'),
      firstProof: {
        id: 'fp', sentence: 'चहा द्या', gist: 'chai please', language: 'Marathi',
        lang: 'mr-IN', withWhom: 'the chai seller',
        headline: 'You just asked for chai without English.',
      },
      promise: {
        dateLabel: '25 January', destinationLabel: 'village',
        fragments: [{
          id: 'f1', text: 'खाना खाया?', language: 'Hindi', lang: 'hi-IN',
          understood: true, meaning: 'have you eaten?',
        }],
      },
    };
    const next: DiaryData = {
      ...emptyDiaryData('test'),
      promise: {
        dateLabel: '25 January', destinationLabel: 'village',
        fragments: [{
          id: 'f1', text: 'खाना खाया?', language: 'Hindi', lang: 'hi-IN',
          understood: false,
        }],
      },
    };
    const merged = mergeDiaryData(prev, next);
    expect(merged.promise.fragments[0].understood).toBe(true);
    expect(merged.promise.fragments[0].meaning).toBe('have you eaten?');
    expect(merged.firstProof?.id).toBe('fp');
  });

  it('remembered deletions still follow next (forgetting works)', () => {
    const prev: DiaryData = {
      ...emptyDiaryData('test'),
      remembered: [{ id: 'm1', npcName: 'Arif', fact: 'less sugar', sourceLabel: 'chai' }],
    };
    const merged = mergeDiaryData(prev, emptyDiaryData('test'));
    expect(merged.remembered).toEqual([]);
  });
});

describe('seed is demo, never proof (S1.1)', () => {
  it('seed is flagged and yields no proof-strip lines', () => {
    const seed = seedDiaryData();
    expect(seed.isSeed).toBe(true);
    expect(proofSummary(seed)).toEqual([]);
    expect(seed.journeyLabel).toMatch(/DEMO/);
  });

  it('seed preview beats name no people and assert no memories', () => {
    const seed = seedDiaryData();
    for (const which of ['day2', 'day7', 'jan25'] as const) {
      for (const beat of seed.previews[which].beats) {
        expect(typeof beat).toBe('string');
        expect(beat as string).not.toMatch(/Arif|Meera|widow|window-seat phrase/);
        expect(beat as string).toMatch(/^On a real|^On the real/);
      }
    }
  });
});

describe('early / empty state celebrates real proof (S1.2)', () => {
  it('empty diary shows no zero counts', () => {
    const lines = proofSummary(emptyDiaryData('test'));
    expect(lines.join(' ')).not.toMatch(/\b0\b/);
  });

  it('cold-open chai alone reads as 1 sentence carried — your first', () => {
    const data: DiaryData = {
      ...emptyDiaryData('test'),
      firstProof: {
        id: 'fp', sentence: 'एक चहा द्या', gist: 'one chai please',
        language: 'Marathi', lang: 'mr-IN', withWhom: 'the chai seller',
        headline: 'You just asked for chai without English.',
      },
    };
    expect(carriedCount(data)).toBe(1);
    expect(proofSummary(data)).toEqual(['1 sentence carried — your first']);
    expect(isPreviewUnlocked(data)).toBe(true);
  });

  it('first proof duplicated in ledger is not double-counted', () => {
    const data: DiaryData = {
      ...emptyDiaryData('test'),
      firstProof: {
        id: 'fp', sentence: 'एक चहा द्या', gist: 'one chai please',
        language: 'Marathi', lang: 'mr-IN', withWhom: 'the chai seller',
        headline: 'You just asked for chai without English.',
      },
      ledger: [{
        id: 'fp', fromName: 'You', toName: 'chai seller',
        fromLanguage: 'Marathi', fromLang: 'mr-IN',
        toLanguage: 'Marathi', toLang: 'mr-IN',
        intent: 'chai', amitSentence: 'एक चहा द्या', gist: 'one chai',
        station: 's', whenLabel: 'now', landedAs: 'chai arrived',
      }],
    };
    expect(carriedCount(data)).toBe(1);
  });
});

describe('preview honesty (S1.6)', () => {
  it('previews locked before any carried sentence', () => {
    expect(isPreviewUnlocked(emptyDiaryData('test'))).toBe(false);
  });

  it('generic beats never claim specific people/memories', () => {
    const data = emptyDiaryData('test');
    for (const which of ['day2', 'day7', 'jan25'] as const) {
      for (const beat of previewBeatsFor(data, which)) {
        expect(beat).toMatch(/^On a real|^On the real/);
        expect(beat).not.toMatch(/Arif|remembered\.|already pouring/);
      }
    }
  });

  it('data-driven beats reference only real entries', () => {
    const data: DiaryData = {
      ...emptyDiaryData('test'),
      ledger: [{
        id: 'l1', fromName: 'Chintu', toName: 'Kaka',
        fromLanguage: 'Kannada', fromLang: 'kn-IN',
        toLanguage: 'Kannada', toLang: 'kn-IN',
        intent: 'window seat', amitSentence: 'ಅಣ್ಣಾ, ಕಿಟಕಿ ಸೀಟು ಕೊಡ್ತೀರಾ?',
        gist: 'window seat please', station: 's', whenLabel: 'now',
        landedAs: 'he moved',
      }],
    };
    const beats = previewBeatsFor(data, 'day2');
    expect(beats[0]).toContain('Kaka');
    expect(beats[0]).toContain('ಅಣ್ಣಾ, ಕಿಟಕಿ ಸೀಟು ಕೊಡ್ತೀರಾ?');
    // No remembered facts exist, so no day7 beat may invent one.
    expect(previewBeatsFor(data, 'day7').join(' ')).not.toMatch(/still remember/);
  });

  it('function beats returning null are dropped', () => {
    const data = emptyDiaryData('test');
    data.previews.day2 = { beats: [() => null, () => 'On a real tomorrow, x.'] };
    expect(previewBeatsFor(data, 'day2')).toEqual(['On a real tomorrow, x.']);
  });
});

describe('dim fragments leak nothing (S1.5)', () => {
  it('redaction contains no readable characters from the original', () => {
    const climax = 'आता फोन ठेव. कुणाशी तरी बोल.';
    const redacted = redactFragmentText(climax);
    expect(redacted).toMatch(/^[▮ ]+$/);
    for (const ch of climax.replace(/\s/g, '')) {
      expect(redacted).not.toContain(ch);
    }
  });
});

describe('Lane C adapter (S2.2)', () => {
  it('maps PhraseRecord without inventing provenance', () => {
    const record = createPhraseRecord(
      { id: 'p1', native: 'ಧನ್ಯವಾದ', phonetic: 'dhanyavāda', gist: 'thank you' },
      0,
      '2026-12-27',
    );
    const phrase = diaryPhraseFromRecord(record, 'Kannada', 'kn-IN');
    expect(phrase.state).toBe('heard');
    expect(phrase.learnedFrom).toBe('not recorded');
    expect(phrase.lang).toBe('kn-IN');
  });
});
