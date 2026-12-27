// Lane C — phrase ladder + verified three-layer gloss.
// Fixtures mirror the playtest-proven shifted-gloss defect shapes:
// mechanical gloss zip, canonical-lesson mismatch, prepended/partial chunks.
import { describe, expect, it } from 'vitest';
import {
  advancePhrase,
  applyLadderHook,
  authoredChunksFor,
  AUTHORED_CHUNK_NATIVES,
  KEPT_MIN_ELAPSED_MS,
  legacyStageBlurb,
  scaffoldForLegacyStage,
  buildThreeLayerGloss,
  createPhraseRecord,
  glossLayersForScaffold,
  ladderLabelForWordStage,
  ladderStageForWordStage,
  LADDER_COPY,
  provenanceLine,
  scaffoldForStage,
  verifyGlossAlignment,
  wordStageForLadder,
  type GlossChunk,
  type PhraseRecord,
} from '../src/game/phraseLadder';
import { renderLessonHtml } from '../src/ui/dialogue';
import { ROUTES } from '../src/content/index';
import { MEME_LEGENDS } from '../src/content/memeCast';

const NATIVE = 'ಒಂದು ಬಿಸಿ ಕಾಫಿ ಕೊಡಿ'; // ondu bisi kāphi koḍi
const GIST = 'One hot coffee, please give';

const AUTHORED: GlossChunk[] = [
  { token: 'ಒಂದು', phonetic: 'Ondu', meaning: 'one' },
  { token: 'ಬಿಸಿ', phonetic: 'bisi', meaning: 'hot / warm' },
  { token: 'ಕಾಫಿ', phonetic: 'kāphi', meaning: 'coffee' },
  { token: 'ಕೊಡಿ', phonetic: 'koḍi', meaning: 'please give (polite)' },
];

describe('gloss alignment guard', () => {
  it('accepts authored chunks that partition the sentence in order', () => {
    const v = verifyGlossAlignment({ native: NATIVE, gist: GIST, chunks: AUTHORED });
    expect(v.verified).toBe(true);
    expect(v.reasons).toEqual([]);
  });

  it('rejects the shifted mechanical zip (native token i ↔ English gloss word i)', () => {
    // Exact shape of server buildBreakdown(): ಕೊಡಿ "please give" taught as "please",
    // and in SOV lines the mapping slides a word off. Cut, never guess.
    const zip: GlossChunk[] = [
      { token: 'ಒಂದು', phonetic: 'Ondu', meaning: 'One' },
      { token: 'ಬಿಸಿ', phonetic: 'bisi', meaning: 'hot' },
      { token: 'ಕಾಫಿ', phonetic: 'kāphi', meaning: 'coffee,' },
      { token: 'ಕೊಡಿ', phonetic: 'koḍi', meaning: 'please' },
    ];
    const v = verifyGlossAlignment({ native: NATIVE, gist: GIST, chunks: zip });
    expect(v.verified).toBe(false);
    expect(v.reasons.join(' ')).toMatch(/mechanical zip/);
  });

  it('rejects a canonical lesson attached to a different sentence', () => {
    // lessonForPhrase() returns the route+act lesson; the NPC reply is another line.
    const v = verifyGlossAlignment({
      native: 'ಅಣ್ಣಾ, ಚಾರ್ಜಿಂಗ್ ಎಲ್ಲಿದೆ?',
      gist: 'Brother, where is the charging point?',
      chunks: AUTHORED,
    });
    expect(v.verified).toBe(false);
    expect(v.reasons.join(' ')).toMatch(/do not partition/);
  });

  it('rejects a prepended focus word shifting every chunk by one', () => {
    const prepended: GlossChunk[] = [
      { token: 'ಬಿಸಿ', phonetic: 'bisi', meaning: 'hot' },
      ...AUTHORED,
    ];
    expect(verifyGlossAlignment({ native: NATIVE, gist: GIST, chunks: prepended }).verified).toBe(false);
  });

  it('rejects partial coverage that skips words (memeCast wordByWord shape)', () => {
    // Babu Bhaiya catchphrase skips "बाबू भैयाचा"; Binod's skips final "है".
    const partial: GlossChunk[] = [
      { token: 'ये', phonetic: 'ye', meaning: 'this (Bambaiya)' },
      { token: 'डब्बा', phonetic: 'dabba', meaning: 'steel tiffin box' },
      { token: 'आहे', phonetic: 'aahe', meaning: 'is' },
      { token: 'हात', phonetic: 'haat', meaning: 'hand' },
      { token: 'नको', phonetic: 'nako', meaning: 'do not / no' },
      { token: 'लाव', phonetic: 'laav', meaning: 'place / touch' },
    ];
    const v = verifyGlossAlignment({
      native: 'ये बाबू भैयाचा डब्बा आहे, हात नको लाव!',
      gist: 'This is Babu Bhaiya’s tiffin box, don’t touch it!',
      chunks: partial,
    });
    expect(v.verified).toBe(false);
  });

  it('rejects reordered chunks and chunks with missing meaning/phonetic', () => {
    const reordered = [AUTHORED[1], AUTHORED[0], AUTHORED[2], AUTHORED[3]];
    expect(verifyGlossAlignment({ native: NATIVE, gist: GIST, chunks: reordered }).verified).toBe(false);
    const hollow = AUTHORED.map((c, i) => (i === 3 ? { ...c, meaning: '' } : c));
    expect(verifyGlossAlignment({ native: NATIVE, gist: GIST, chunks: hollow }).verified).toBe(false);
  });

  it('rejects when there is no native sentence to align against', () => {
    expect(verifyGlossAlignment({ native: '', gist: GIST, chunks: AUTHORED }).verified).toBe(false);
    expect(verifyGlossAlignment({ native: NATIVE, gist: GIST, chunks: [] }).verified).toBe(false);
    expect(verifyGlossAlignment({ native: NATIVE, gist: GIST, chunks: null }).verified).toBe(false);
  });

  it('tolerates punctuation and zero-width spelling variants', () => {
    const v = verifyGlossAlignment({
      native: 'ಒಂದು ಬಿಸಿ ಕಾಫಿ ಕೊಡಿ!',
      gist: GIST,
      chunks: AUTHORED,
    });
    expect(v.verified).toBe(true);
  });
});

describe('three-layer gloss', () => {
  const useNote = 'Fine with a vendor; for an elder add ದಯವಿಟ್ಟು (please).';

  it('renders gist + verified chunks + use-note at full scaffold', () => {
    const g = buildThreeLayerGloss({ native: NATIVE, gist: GIST, chunks: AUTHORED, useNote });
    expect(g.gist).toBe(GIST);
    expect(g.chunks).toHaveLength(4);
    expect(g.useNote).toBe(useNote);
    expect(g.chunkVerified).toBe(true);
    expect(g.chunkCutReason).toBeNull();
  });

  it('cuts unverifiable chunks but keeps gist and use-note', () => {
    const zip = AUTHORED.map((c, i) => ({ ...c, meaning: GIST.split(' ')[i] }));
    const g = buildThreeLayerGloss({ native: NATIVE, gist: GIST, chunks: zip, useNote });
    expect(g.chunks).toBeNull();
    expect(g.chunkVerified).toBe(false);
    expect(g.chunkCutReason).toMatch(/mechanical zip/);
    expect(g.gist).toBe(GIST);
    expect(g.useNote).toBe(useNote);
  });

  it('fades layers with scaffold: chunk first, then use-note, then gist', () => {
    const at = (scaffold: 0 | 1 | 2 | 3) =>
      buildThreeLayerGloss({ native: NATIVE, gist: GIST, chunks: AUTHORED, useNote, scaffold });
    expect(at(2).chunks).toBeNull();
    expect(at(2).gist).toBe(GIST);
    expect(at(2).useNote).toBe(useNote);
    expect(at(1).useNote).toBeNull();
    expect(at(1).gist).toBe(GIST);
    expect(at(0).gist).toBeNull();
    expect(at(0).chunks).toBeNull();
    expect(at(0).useNote).toBeNull();
  });
});

const DAY1 = '2026-12-27';
const DAY2 = '2026-12-28';
const T0 = Date.UTC(2026, 11, 27, 10, 0);

function fresh(): PhraseRecord {
  return createPhraseRecord(
    {
      id: 'kn-order-coffee',
      native: NATIVE,
      phonetic: 'Ondu bisi kāphi koḍi',
      gist: GIST,
      learnedFrom: 'Meena aunty',
      scene: 'the coffee was too hot',
      routeId: 'kannada',
    },
    T0,
    DAY1,
  );
}

/** Walk a record up to Carried on day 1, asserting each step lands. */
function toCarried(r: PhraseRecord): PhraseRecord {
  for (const ev of [
    { kind: 'recognised' as const },
    { kind: 'borrowed' as const },
    { kind: 'bent' as const, changed: 'slot: ಎರಡು (two) for ಒಂದು (one)' },
    { kind: 'used' as const, accomplished: true },
    { kind: 'carried' as const, newPerson: true, scaffold: 0 as const },
  ]) {
    const res = advancePhrase(r, ev, T0 + 60_000, DAY1);
    expect(res.advanced, res.reason).toBe(true);
    r = res.record;
  }
  return r;
}

describe('phrase ladder transitions', () => {
  it('climbs Heard → … → Carried in order, recording history', () => {
    const r = toCarried(fresh());
    expect(r.stage).toBe('carried');
    expect(r.history.map((h) => h.stage)).toEqual([
      'heard', 'recognised', 'borrowed', 'bent', 'used', 'carried',
    ]);
    expect(r.retrievals).toBeGreaterThan(0);
  });

  it('refuses to skip rungs or go backwards, but counts the encounter', () => {
    const r = fresh();
    const skip = advancePhrase(r, { kind: 'used', accomplished: true }, T0, DAY1);
    expect(skip.advanced).toBe(false);
    expect(skip.record.stage).toBe('heard');
    expect(skip.record.encounters).toBe(r.encounters + 1);

    const carried = toCarried(fresh());
    const back = advancePhrase(carried, { kind: 'borrowed' }, T0, DAY1);
    expect(back.advanced).toBe(false);
    expect(back.record.stage).toBe('carried');
  });

  it('Bent requires a real change; Used requires a real outcome', () => {
    let r = fresh();
    r = advancePhrase(r, { kind: 'recognised' }, T0, DAY1).record;
    r = advancePhrase(r, { kind: 'borrowed' }, T0, DAY1).record;
    expect(advancePhrase(r, { kind: 'bent' }, T0, DAY1).advanced).toBe(false);
    r = advancePhrase(r, { kind: 'bent', changed: 'register: elder form' }, T0, DAY1).record;
    expect(advancePhrase(r, { kind: 'used' }, T0, DAY1).advanced).toBe(false);
    expect(advancePhrase(r, { kind: 'used', accomplished: true }, T0, DAY1).advanced).toBe(true);
  });

  it('Carried requires a new person/context at low scaffold', () => {
    let r = fresh();
    r = advancePhrase(r, { kind: 'recognised' }, T0, DAY1).record;
    r = advancePhrase(r, { kind: 'borrowed' }, T0, DAY1).record;
    r = advancePhrase(r, { kind: 'bent', changed: 'addressee: TTE' }, T0, DAY1).record;
    r = advancePhrase(r, { kind: 'used', accomplished: true }, T0, DAY1).record;
    expect(advancePhrase(r, { kind: 'carried', scaffold: 0 }, T0, DAY1).advanced).toBe(false);
    expect(
      advancePhrase(r, { kind: 'carried', newContext: true, scaffold: 3 }, T0, DAY1).advanced,
    ).toBe(false);
    expect(
      advancePhrase(r, { kind: 'carried', newContext: true, scaffold: 1 }, T0, DAY1).advanced,
    ).toBe(true);
  });

  it('is immutable: advancing never mutates the input record', () => {
    const r = fresh();
    advancePhrase(r, { kind: 'recognised' }, T0, DAY1);
    expect(r.stage).toBe('heard');
    expect(r.history).toHaveLength(1);
  });
});

describe('Kept gating — never in one sitting', () => {
  it('rejects Kept on the same calendar day, however cold the recall', () => {
    const r = toCarried(fresh());
    const res = advancePhrase(r, { kind: 'kept', scaffold: 0 }, T0 + 3_600_000, DAY1);
    expect(res.advanced).toBe(false);
    expect(res.reason).toMatch(/later day/);
    expect(res.record.stage).toBe('carried');
  });

  it('accepts Kept on a later day with zero scaffold', () => {
    const r = toCarried(fresh());
    const res = advancePhrase(r, { kind: 'kept', scaffold: 0 }, T0 + 86_400_000, DAY2);
    expect(res.advanced).toBe(true);
    expect(res.record.stage).toBe('kept');
  });

  it('rejects scaffolded recall as Kept even on a later day', () => {
    const r = toCarried(fresh());
    const res = advancePhrase(r, { kind: 'kept', scaffold: 1 }, T0 + 86_400_000, DAY2);
    expect(res.advanced).toBe(false);
    expect(res.record.stage).toBe('carried');
  });

  it('rejects Kept without Carried first, even days later', () => {
    let r = fresh();
    r = advancePhrase(r, { kind: 'recognised' }, T0, DAY1).record;
    const res = advancePhrase(r, { kind: 'kept', scaffold: 0 }, T0 + 86_400_000, DAY2);
    expect(res.advanced).toBe(false);
  });
});

describe('scaffold fade + provenance + legacy mapping', () => {
  it('scaffold withdraws as the ladder climbs', () => {
    expect(scaffoldForStage('heard')).toBe(3);
    expect(scaffoldForStage('borrowed')).toBe(2);
    expect(scaffoldForStage('used')).toBe(1);
    expect(scaffoldForStage('carried')).toBe(0);
    expect(scaffoldForStage('kept')).toBe(0);
    expect(glossLayersForScaffold(3)).toEqual(['gist', 'chunk', 'use-note']);
    expect(glossLayersForScaffold(0)).toEqual([]);
  });

  it('provenance remembers who and when — and invents nothing', () => {
    expect(provenanceLine(fresh())).toBe(
      'Learned from Meena aunty when the coffee was too hot.',
    );
    const bare = createPhraseRecord({ id: 'x', native: NATIVE }, T0, DAY1);
    expect(provenanceLine(bare)).toBe('Heard on the train.');
    const whoOnly = createPhraseRecord(
      { id: 'x', native: NATIVE, learnedFrom: 'Arif' }, T0, DAY1,
    );
    expect(provenanceLine(whoOnly)).toBe('Learned from Arif.');
  });

  it('maps onto wordMastery stages without breaking its API', () => {
    expect(wordStageForLadder('heard')).toBe('seen');
    expect(wordStageForLadder('bent')).toBe('tried');
    expect(wordStageForLadder('used')).toBe('spoken');
    expect(wordStageForLadder('kept')).toBe('owned');
  });

  it('legacy owned maps to Carried, never Kept — old data proves no later day', () => {
    expect(ladderStageForWordStage('owned')).toBe('carried');
    expect(ladderLabelForWordStage('owned')).toBe('Carried');
    expect(ladderLabelForWordStage('seen')).toBe('Heard');
  });

  it('ladder copy never says mastered', () => {
    for (const copy of Object.values(LADDER_COPY)) {
      expect(`${copy.label} ${copy.blurb}`.toLowerCase()).not.toContain('master');
    }
  });
});


describe('dialogue micro-lesson gloss rendering', () => {
  const line = { native: NATIVE, gloss: GIST };
  const base = {
    grammarTip: 'ಕೊಡಿ (koḍi) is the polite imperative.',
    culturalHook: 'Filter coffee, poured from a height.',
    registerNote: 'Fine with a vendor; for an elder add ದಯವಿಟ್ಟು (please).',
  };

  it('cuts shifted zip chips and puzzle, keeps gist + use-note, says why', () => {
    const zip = {
      ...base,
      breakdown: AUTHORED.map((c, i) => ({ ...c, meaning: GIST.split(' ')[i] })),
    };
    const html = renderLessonHtml(zip, undefined, undefined, 0, true, line);
    expect(html).not.toContain('sve-morpheme"');
    expect(html).not.toContain('sve-puzzle-box');
    expect(html).toContain('Gist');
    expect(html).toContain('Use it');
    expect(html).toContain("isn't checked yet");
    expect(html.toLowerCase()).not.toContain('mastered');
  });

  it('renders verified chunk chips and the SOV puzzle', () => {
    const html = renderLessonHtml(
      { ...base, breakdown: AUTHORED }, undefined, undefined, 1, true, line,
    );
    expect(html).toContain('hot / warm');
    expect(html).toContain('please give (polite)');
    expect(html).toContain('sve-puzzle-box');
    expect(html).not.toContain("isn't checked yet");
  });

  it('scaffold fade withdraws gloss layers in the card (L4 cold = none)', () => {
    const cold = renderLessonHtml(
      { ...base, breakdown: AUTHORED }, undefined, undefined, 2, true, line, 0,
    );
    expect(cold).not.toContain('sve-morpheme"');
    expect(cold).not.toContain('>Gist<');
    expect(cold).not.toContain('>Use it<');
  });
});

/** Byte-exact replica of the OLD server buildBreakdown zip (killed in S1). */
function oldZipBreakdown(native: string, phonetic: string, gloss: string): GlossChunk[] {
  const nToks = native.trim().split(/\s+/).filter(Boolean).slice(0, 6);
  const pToks = phonetic.trim().split(/\s+/).filter(Boolean);
  const gToks = gloss.replace(/\(Listen for:.*?\)/i, '').trim().split(/\s+/).filter(Boolean);
  return nToks.map((token, i) => ({
    token,
    phonetic: pToks[i] ?? '',
    meaning: gToks[i] ?? (i === 0 ? gloss.slice(0, 32) : ''),
  }));
}

describe('S1 regression — mechanical zip escapes (critic gloss-critic-1)', () => {
  // The three real phrases that escaped the old guard verbatim.
  const ESCAPES = [
    {
      native: 'ಚುರುಮುರಿ, ಸ್ವಲ್ಪ ಜಾಸ್ತಿ ಈರುಳ್ಳಿ ಹಾಕಿ.',
      phonetic: 'Churumuri, svalpa jāsti īruḷḷi hāki.',
      gloss: 'Churmuri — add a little extra onion.',
    },
    {
      native: 'ಥ್ಯಾಂಕ್ಸ್ ಅಣ್ಣಾ, ಕಾಫಿ ಸೂಪರಾಗಿತ್ತು!',
      phonetic: 'Thyāṅks aṇṇā, kāphi sūparāgittu!',
      gloss: 'Thanks, brother — the coffee was superb! (colloquial)',
    },
    {
      native: 'माझा बर्थ नंबर बेचाळीस आहे.',
      phonetic: 'Mājhā barth nambar bechāḷīs āhe.',
      gloss: 'My berth number is forty-two.',
    },
  ];

  it.each(ESCAPES)('cuts the zip for $native', ({ native, phonetic, gloss }) => {
    const zip = oldZipBreakdown(native, phonetic, gloss);
    const v = verifyGlossAlignment({ native, gist: gloss, phonetic, chunks: zip });
    expect(v.aligned, JSON.stringify(zip)).toBe(false);
    expect(v.reasons.join(' ')).toMatch(/mechanical zip/);
  });

  it('0/200 real route phrases escape: old zip never aligns', () => {
    const phrases = ROUTES.flatMap((r) => r.phrases);
    expect(phrases).toHaveLength(200);
    const escapes = phrases.filter((ph) =>
      verifyGlossAlignment({
        native: ph.native,
        gist: ph.gloss,
        phonetic: ph.phonetic,
        chunks: oldZipBreakdown(ph.native, ph.phonetic, ph.gloss),
      }).aligned,
    );
    expect(escapes.map((ph) => ph.native)).toEqual([]);
  });

  it('cuts zip variants: dash meaning, hyphen, apostrophe, one padded meaning', () => {
    const mk = (meanings: string[]): GlossChunk[] =>
      AUTHORED.map((c, i) => ({ ...c, meaning: meanings[i] }));
    // punctuation-only meaning disables nothing anymore
    expect(verifyGlossAlignment({
      native: NATIVE, gist: 'One — coffee please give', chunks: mk(['One', '—', 'coffee', 'please']),
    }).aligned).toBe(false);
    // intra-word punctuation
    expect(verifyGlossAlignment({
      native: NATIVE, gist: "How's the hot coffee", chunks: mk(["How's", 'the', 'hot', 'coffee']),
    }).aligned).toBe(false);
    // one meaning padded to two words (S5 adversarial)
    expect(verifyGlossAlignment({
      native: NATIVE, gist: GIST, chunks: mk(['One', 'hot', 'coffee', 'please give']),
    }).aligned).toBe(false);
    // single chunk = whole sentence, meaning = gist (S5 adversarial)
    expect(verifyGlossAlignment({
      native: NATIVE, gist: GIST,
      chunks: [{ token: NATIVE, phonetic: 'Ondu bisi kāphi koḍi', meaning: GIST }],
    }).aligned).toBe(false);
  });

  it('cuts chunks whose phonetics do not partition the line phonetic (S5)', () => {
    const badPhonetics = AUTHORED.map((c) => ({ ...c, phonetic: 'xyz' }));
    const v = verifyGlossAlignment({
      native: NATIVE, gist: GIST, phonetic: 'Ondu bisi kāphi koḍi', chunks: badPhonetics,
    });
    expect(v.aligned).toBe(false);
    expect(v.reasons.join(' ')).toMatch(/phonetics do not partition/);
    // diacritic/case variants of the same phonetic still align
    expect(verifyGlossAlignment({
      native: NATIVE, gist: GIST, phonetic: 'ondu bisi kaphi kodi', chunks: AUTHORED,
    }).aligned).toBe(true);
  });
});

describe('S6 authored judge-path chunks — chunk layer lives', () => {
  it('every registry entry aligns against its real route phrase / hawker cry', () => {
    const lines = ROUTES.flatMap((r) => [r.hawkerCry, ...r.phrases]);
    expect(AUTHORED_CHUNK_NATIVES.length).toBeGreaterThanOrEqual(21);
    for (const native of AUTHORED_CHUNK_NATIVES) {
      const line = lines.find((l) => l.native === native);
      expect(line, `registry native not a real line: ${native}`).toBeTruthy();
      const chunks = authoredChunksFor(native);
      expect(chunks).toBeTruthy();
      const v = verifyGlossAlignment({
        native: line!.native, gist: line!.gloss, phonetic: line!.phonetic, chunks,
      });
      expect(v.aligned, `${native}: ${v.reasons.join('; ')}`).toBe(true);
    }
  });

  it('renders authored chunks when breakdown is empty (server zip killed)', () => {
    const html = renderLessonHtml(
      { grammarTip: 'ಹಾಕಿ (hāki) = put in.', culturalHook: '', registerNote: 'Vendor register.', breakdown: [] },
      undefined, undefined, 0, true,
      {
        native: 'ಚುರುಮುರಿ, ಸ್ವಲ್ಪ ಜಾಸ್ತಿ ಈರುಳ್ಳಿ ಹಾಕಿ.',
        gloss: 'Churmuri — add a little extra onion.',
        phonetic: 'Churumuri, svalpa jāsti īruḷḷi hāki.',
      },
    );
    expect(html).toContain('onion'); // ಈರುಳ್ಳಿ taught as onion, never "a"
    expect(html).toContain('sve-morpheme"');
    expect(html).not.toContain("isn't checked yet");
  });

  it('scaffold 0 is truly cold; cut note only at scaffold 3, once (S3/S6)', () => {
    const lesson = {
      grammarTip: 'GRAMMAR-TIP', culturalHook: 'HOOK', registerNote: 'USE-NOTE',
      challengePrompt: 'CHALLENGE', breakdown: AUTHORED.map((c, i) => ({ ...c, meaning: GIST.split(' ')[i] })),
    };
    const line = { native: NATIVE, gloss: GIST };
    const cold = renderLessonHtml(lesson, undefined, undefined, 0, true, line, 0);
    for (const gone of ['GRAMMAR-TIP', 'HOOK', 'USE-NOTE', 'CHALLENGE', "isn't checked yet", '>Gist<']) {
      expect(cold).not.toContain(gone);
    }
    const faded = renderLessonHtml(lesson, undefined, undefined, 0, true, line, 2);
    expect(faded).not.toContain("isn't checked yet");
    const suppressed = renderLessonHtml(lesson, undefined, undefined, 1, false, line, 3, { showCutNote: false });
    expect(suppressed).not.toContain("isn't checked yet");
  });
});

describe('S7 Kept floor + explicit scaffold evidence', () => {
  it('midnight flip is not spacing: heard 23:59, Kept 00:00:30 next day rejects', () => {
    const heardAt = new Date(2026, 11, 27, 23, 59, 0).getTime();
    let r = createPhraseRecord({ id: 'x', native: NATIVE }, heardAt);
    r = toCarriedAt(r, heardAt);
    const res = advancePhrase(
      r, { kind: 'kept', scaffold: 0 }, heardAt + 90_000, '2026-12-28',
    );
    expect(res.advanced).toBe(false);
    expect(res.reason).toMatch(/20 hours/);
  });

  it('Kept needs ≥20h elapsed even on a later day; 20h+ later day passes', () => {
    const r = toCarried(fresh());
    const early = advancePhrase(r, { kind: 'kept', scaffold: 0 }, T0 + KEPT_MIN_ELAPSED_MS - 1, DAY2);
    expect(early.advanced).toBe(false);
    const ok = advancePhrase(r, { kind: 'kept', scaffold: 0 }, T0 + KEPT_MIN_ELAPSED_MS, DAY2);
    expect(ok.advanced, ok.reason).toBe(true);
  });

  it('carried/kept without explicit scaffold never self-certify', () => {
    let r = fresh();
    r = advancePhrase(r, { kind: 'recognised' }, T0, DAY1).record;
    r = advancePhrase(r, { kind: 'borrowed' }, T0, DAY1).record;
    r = advancePhrase(r, { kind: 'bent', changed: 'slot' }, T0, DAY1).record;
    r = advancePhrase(r, { kind: 'used', accomplished: true }, T0, DAY1).record;
    const noScaffold = advancePhrase(r, { kind: 'carried', newPerson: true }, T0, DAY1);
    expect(noScaffold.advanced).toBe(false);
    expect(noScaffold.reason).toMatch(/explicit scaffold/);
    const carried = toCarried(fresh());
    expect(advancePhrase(carried, { kind: 'kept' }, T0 + 86_400_000, DAY2).advanced).toBe(false);
  });

  it('createPhraseRecord derives firstHeardDay from now, ignoring backdating', () => {
    const r = createPhraseRecord({ id: 'x', native: NATIVE }, T0, '2020-01-01');
    expect(r.provenance.firstHeardDay).not.toBe('2020-01-01');
    expect(r.provenance.firstHeardAt).toBe(T0);
  });
});

function toCarriedAt(r: PhraseRecord, at: number): PhraseRecord {
  for (const ev of [
    { kind: 'recognised' as const },
    { kind: 'borrowed' as const },
    { kind: 'bent' as const, changed: 'slot' },
    { kind: 'used' as const, accomplished: true },
    { kind: 'carried' as const, newPerson: true, scaffold: 0 as const },
  ]) {
    const res = advancePhrase(r, ev, at + 1000);
    expect(res.advanced, res.reason).toBe(true);
    r = res.record;
  }
  return r;
}

describe('S2/S3/S8 hook reducer + legacy honesty', () => {
  it('heard creates a record and stamps scaffold 3; first-sight used cannot skip', () => {
    const heard = applyLadderHook({}, {
      kind: 'heard', id: 'kn-order-coffee', native: NATIVE, learnedFrom: 'Meena aunty',
    }, T0);
    expect(heard.record.stage).toBe('heard');
    expect(heard.scaffold).toBe(3);
    expect(provenanceLine(heard.record)).toBe('Learned from Meena aunty.');

    const skip = applyLadderHook({}, {
      kind: 'used', id: 'y', native: NATIVE, accomplished: true,
    }, T0);
    expect(skip.advanced).toBe(false);
    expect(skip.record.stage).toBe('heard');
  });

  it('hook advances an existing record without mutating the input map', () => {
    const first = applyLadderHook({}, { kind: 'heard', id: 'a', native: NATIVE }, T0);
    const second = applyLadderHook(first.records, { kind: 'recognised', id: 'a', native: NATIVE }, T0);
    expect(second.advanced).toBe(true);
    expect(second.record.stage).toBe('recognised');
    expect(first.records['a'].stage).toBe('heard');
  });

  it('legacy owned caps scaffold at 1 and blurb claims no unprompted carry', () => {
    expect(scaffoldForLegacyStage('owned')).toBe(1);
    expect(scaffoldForLegacyStage('seen')).toBe(3);
    expect(legacyStageBlurb('owned')).toMatch(/earlier journeys/);
    expect(legacyStageBlurb('owned')).not.toMatch(/no one prompting/);
  });

  it('S4: Adda word-by-word guard — only aligned legends render the X-ray', () => {
    const aligned = MEME_LEGENDS.filter((m) =>
      verifyGlossAlignment({
        native: m.catchphraseNative,
        gist: m.catchphraseGloss,
        phonetic: m.catchphrasePhonetic,
        chunks: m.wordByWord.map((w) => ({ token: w.native, phonetic: w.roman, meaning: w.literal })),
      }).aligned,
    );
    // Critic measured 5/12 partitioning; guard must cut the rest, keep some.
    expect(aligned.length).toBeGreaterThan(0);
    expect(aligned.length).toBeLessThan(MEME_LEGENDS.length);
  });
});
