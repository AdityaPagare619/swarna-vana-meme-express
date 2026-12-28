// Phrase ladder + aligned three-layer gloss — Adhuri Baat (CONCEPT_ROOM §3, §6, §9).
//
// Ladder: Heard → Recognised → Borrowed → Bent → Used → Carried → Kept.
// Nothing is "mastered" in one sitting: Kept requires cold, unaided recall on a
// later calendar day than the day the phrase was first heard. This module is
// pure (no DOM, no storage) and maps onto the existing wordMastery stages
// (seen/tried/spoken/owned) without changing that API — see the mapping fns.
//
// Gloss: three layers — gist / chunk meaning / use-note. The chunk layer is
// rendered ONLY when it is structurally aligned with the native sentence it claims
// to explain. Unverifiable word-by-word gloss is CUT, never guessed: a missing
// gloss is a design choice, a wrong gloss is a trust collapse (§6).
//
// Why the guard exists (playtest-proven defect): word-by-word gloss reached the
// player shifted by one word, teaching wrong mappings. The three observed
// shapes, all rejected here:
//   1. Mechanical zip — server buildBreakdown() paired native token i with
//      English gloss word i (SOV sentence, English word order => meanings
//      shifted/wrong). Detected: every chunk meaning is exactly gloss word i.
//   2. Canonical-lesson mismatch — a route+act micro-lesson attached to a
//      different NPC sentence, so its tokens are not in the sentence at all.
//   3. Partial / prepended coverage — focus word prepended to a breakdown, or
//      chunks that skip words of the catchphrase (memeCast wordByWord).
//      Detected: chunk tokens must partition the native sentence exactly, in
//      order, with nothing skipped and nothing extra.
// Honest limit: structural alignment cannot prove an authored meaning is
// semantically right — that still needs a native-speaker check (§11). It does
// prove the chunks belong to this sentence, in this order, and were not
// machine-zipped from the English gloss. When in doubt, the guard cuts.

import type { WordStage } from './wordMastery';

/* ------------------------------------------------------------------ */
/* Ladder stages                                                       */
/* ------------------------------------------------------------------ */

export type LadderStage =
  | 'heard'
  | 'recognised'
  | 'borrowed'
  | 'bent'
  | 'used'
  | 'carried'
  | 'kept';

export const LADDER_STAGES: readonly LadderStage[] = [
  'heard',
  'recognised',
  'borrowed',
  'bent',
  'used',
  'carried',
  'kept',
] as const;

export function ladderIndex(stage: LadderStage): number {
  return LADDER_STAGES.indexOf(stage);
}

export interface LadderCopy {
  label: string;
  /** Player-facing one-liner. Ladder language only — never "mastered". */
  blurb: string;
}

export const LADDER_COPY: Record<LadderStage, LadderCopy> = {
  heard: { label: 'Heard', blurb: 'It washed over you in the compartment.' },
  recognised: { label: 'Recognised', blurb: 'You know what it means when it comes round again.' },
  borrowed: { label: 'Borrowed', blurb: 'You echoed it with someone holding the other end.' },
  bent: { label: 'Bent', blurb: 'You changed a slot, a person, or the register — and it still worked.' },
  used: { label: 'Used', blurb: 'It got you something real: chai, a seat, a smile.' },
  carried: { label: 'Carried', blurb: 'You carried it to someone new, with no one prompting you.' },
  kept: { label: 'Kept', blurb: 'It came back to you on another day, unprompted. It is yours now.' },
};

export function ladderLabel(stage: LadderStage): string {
  return LADDER_COPY[stage].label;
}

/* ------------------------------------------------------------------ */
/* Scaffold fade                                                       */
/* ------------------------------------------------------------------ */

/** 3 = full support, 0 = cold. Support visibly withdraws as the ladder climbs. */
export type ScaffoldLevel = 0 | 1 | 2 | 3;

export function scaffoldForStage(stage: LadderStage): ScaffoldLevel {
  switch (stage) {
    case 'heard':
    case 'recognised':
      return 3;
    case 'borrowed':
    case 'bent':
      return 2;
    case 'used':
      return 1;
    case 'carried':
    case 'kept':
      return 0;
  }
}

export type GlossLayer = 'gist' | 'chunk' | 'use-note';

/** Which gloss layers a scaffold level still shows. Chunk meaning fades first. */
export function glossLayersForScaffold(level: ScaffoldLevel): GlossLayer[] {
  switch (level) {
    case 3:
      return ['gist', 'chunk', 'use-note'];
    case 2:
      return ['gist', 'use-note'];
    case 1:
      return ['gist'];
    case 0:
      return [];
  }
}

/* ------------------------------------------------------------------ */
/* Mapping onto existing wordMastery stages (API untouched)            */
/* ------------------------------------------------------------------ */

/**
 * Ladder → legacy wordMastery stage, for surfaces still keyed on
 * seen/tried/spoken/owned. Lossy by design; the ladder record is the truth.
 */
export function wordStageForLadder(stage: LadderStage): WordStage {
  switch (stage) {
    case 'heard':
    case 'recognised':
      return 'seen';
    case 'borrowed':
    case 'bent':
      return 'tried';
    case 'used':
      return 'spoken';
    case 'carried':
    case 'kept':
      return 'owned';
  }
}

/**
 * Legacy wordMastery stage → ladder stage. Conservative: legacy 'owned' was
 * reachable in one sitting (2 uses), so it maps to 'carried', NEVER 'kept' —
 * old data cannot prove a later-day recall it never recorded.
 */
export function ladderStageForWordStage(stage: WordStage): LadderStage {
  switch (stage) {
    case 'seen':
      return 'heard';
    case 'tried':
      return 'borrowed';
    case 'spoken':
      return 'used';
    case 'owned':
      return 'carried';
  }
}

/** Badge label for legacy stage data, in ladder language. */
export function ladderLabelForWordStage(stage: WordStage): string {
  return ladderLabel(ladderStageForWordStage(stage));
}

/**
 * Badge blurb for legacy stage data. Legacy 'owned' (2 uses, possibly same
 * NPC, possibly prompted) must not claim the Carried blurb's unprompted
 * new-person delivery — it only proves earlier journeys (critic S8).
 */
export function legacyStageBlurb(stage: WordStage): string {
  if (stage === 'owned') {
    return 'Carried (from earlier journeys) — bring it back on another day to keep it.';
  }
  return LADDER_COPY[ladderStageForWordStage(stage)].blurb;
}

/**
 * Scaffold implied by legacy wordMastery data alone. Legacy 'owned' caps at
 * 1, never 0: two same-sitting uses cannot prove cold recall (critic S3).
 * Scaffold 0 requires a ladder record at Carried/Kept.
 */
export function scaffoldForLegacyStage(stage: WordStage | null | undefined): ScaffoldLevel {
  switch (stage) {
    case 'owned':
    case 'spoken':
      return 1;
    case 'tried':
      return 2;
    default:
      return 3;
  }
}

/* ------------------------------------------------------------------ */
/* Phrase record + provenance                                          */
/* ------------------------------------------------------------------ */

export interface PhraseProvenance {
  /** Who it was learned from, e.g. "Meena aunty". Never invented if unknown. */
  learnedFrom?: string;
  /** The moment, e.g. "the coffee was too hot". */
  scene?: string;
  routeId?: string;
  /** Epoch ms first heard. */
  firstHeardAt: number;
  /** Local calendar day first heard, YYYY-MM-DD. Kept is gated against this. */
  firstHeardDay: string;
}

export interface LadderStep {
  stage: LadderStage;
  at: number;
  day: string;
  evidence?: string;
}

export interface PhraseRecord {
  id: string;
  native: string;
  phonetic: string;
  gist: string;
  stage: LadderStage;
  provenance: PhraseProvenance;
  encounters: number;
  retrievals: number;
  history: LadderStep[];
  lastSeenAt: number;
}

/** Local calendar day key. Callers in a known timezone should pass their own. */
export function dayKeyOf(at: number): string {
  const d = new Date(at);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function createPhraseRecord(
  input: {
    id: string;
    native: string;
    phonetic?: string;
    gist?: string;
    learnedFrom?: string;
    scene?: string;
    routeId?: string;
  },
  now: number = Date.now(),
  // Deprecated: firstHeardDay is derived from `now`, never caller-supplied —
  // a backdated day would pre-date Kept eligibility at creation (critic S7).
  _day?: string,
): PhraseRecord {
  const day = dayKeyOf(now);
  return {
    id: input.id,
    native: input.native,
    phonetic: input.phonetic ?? '',
    gist: input.gist ?? '',
    stage: 'heard',
    provenance: {
      learnedFrom: input.learnedFrom,
      scene: input.scene,
      routeId: input.routeId,
      firstHeardAt: now,
      firstHeardDay: day,
    },
    encounters: 1,
    retrievals: 0,
    history: [{ stage: 'heard', at: now, day }],
    lastSeenAt: now,
  };
}

/**
 * "Learned from Meena aunty when the coffee was too hot."
 * Falls back honestly — provenance is remembered, never fabricated.
 */
export function provenanceLine(record: PhraseRecord): string {
  const { learnedFrom, scene } = record.provenance;
  if (learnedFrom && scene) return `Learned from ${learnedFrom} when ${scene}.`;
  if (learnedFrom) return `Learned from ${learnedFrom}.`;
  if (scene) return `Heard on the train when ${scene}.`;
  return 'Heard on the train.';
}

/* ------------------------------------------------------------------ */
/* Ladder transitions                                                  */
/* ------------------------------------------------------------------ */

export type LadderEventKind = LadderStage; // each event claims its stage

export interface LadderEvent {
  kind: LadderEventKind;
  /** Scaffold present during the attempt. REQUIRED (explicit) for carried/kept —
   *  an omitted scaffold must never self-certify cold recall (critic S7). */
  scaffold?: ScaffoldLevel;
  /** For 'bent': what changed — slot, addressee, or register. Required. */
  changed?: string;
  /** For 'used': the phrase actually accomplished something. Required true. */
  accomplished?: boolean;
  /** For 'carried': delivered to a person/context it was not learned in. */
  newPerson?: boolean;
  newContext?: boolean;
  evidence?: string;
}

/** Kept elapsed-time floor: later calendar day AND ≥20h since first heard. */
export const KEPT_MIN_ELAPSED_MS = 20 * 60 * 60 * 1000;

export interface AdvanceResult {
  record: PhraseRecord;
  advanced: boolean;
  /** Why it did or did not advance — surfaced, never silent. */
  reason: string;
}

/**
 * Advance a phrase up the ladder. Immutable: returns a new record.
 * Rules (§3): no skipping, no regression; Bent needs a real change; Used needs
 * a real outcome; Carried needs a new person/context at low scaffold; Kept
 * needs Carried first plus unaided recall on a later calendar day than the
 * day first heard. A rejected claim still counts as an encounter.
 */
export function advancePhrase(
  record: PhraseRecord,
  event: LadderEvent,
  now: number = Date.now(),
  day: string = dayKeyOf(now),
): AdvanceResult {
  const seen: PhraseRecord = {
    ...record,
    encounters: record.encounters + 1,
    lastSeenAt: now,
  };
  const reject = (reason: string): AdvanceResult => ({ record: seen, advanced: false, reason });

  const current = ladderIndex(record.stage);
  const target = ladderIndex(event.kind);
  const scaffold = event.scaffold ?? scaffoldForStage(event.kind);
  if ((event.kind === 'carried' || event.kind === 'kept') && event.scaffold === undefined) {
    return reject(
      `${ladderLabel(event.kind)} needs explicit scaffold evidence — ` +
        'omitted scaffold never self-certifies unprompted recall.',
    );
  }

  if (event.kind === 'heard') {
    return { record: seen, advanced: false, reason: 'Heard again — encounter counted, stage unchanged.' };
  }
  if (target <= current) {
    return reject(`Already ${ladderLabel(record.stage)} — the ladder does not go backwards.`);
  }
  if (target > current + 1) {
    return reject(
      `Cannot jump from ${ladderLabel(record.stage)} to ${ladderLabel(event.kind)} — ` +
        `${ladderLabel(LADDER_STAGES[current + 1])} comes first.`,
    );
  }

  switch (event.kind) {
    case 'bent':
      if (!event.changed?.trim()) {
        return reject('Bent needs a real change: a slot, an addressee, or the register.');
      }
      break;
    case 'used':
      if (!event.accomplished) {
        return reject('Used means it accomplished something — echoing is Borrowed.');
      }
      break;
    case 'carried':
      if (!event.newPerson && !event.newContext) {
        return reject('Carried means a new person or a new context — same bay, same face is Used.');
      }
      if (scaffold > 1) {
        return reject('Carried is unprompted — full scaffold makes it Borrowed, however brave.');
      }
      break;
    case 'kept':
      if (day <= record.provenance.firstHeardDay) {
        return reject('Kept is only earned on a later day — nothing is kept in one sitting.');
      }
      if (now - record.provenance.firstHeardAt < KEPT_MIN_ELAPSED_MS) {
        return reject(
          'Kept needs real spacing: at least 20 hours since first heard, ' +
            'not just a calendar flip past midnight.',
        );
      }
      if (scaffold !== 0) {
        return reject('Kept is cold recall — any scaffold makes it Carried, not Kept.');
      }
      break;
    default:
      break;
  }

  const isRetrieval = target >= ladderIndex('borrowed');
  return {
    record: {
      ...seen,
      stage: event.kind,
      retrievals: record.retrievals + (isRetrieval ? 1 : 0),
      history: [...record.history, { stage: event.kind, at: now, day, evidence: event.evidence }],
    },
    advanced: true,
    reason: `${ladderLabel(record.stage)} → ${ladderLabel(event.kind)}.`,
  };
}

/* ------------------------------------------------------------------ */
/* Aligned three-layer gloss                                           */
/* ------------------------------------------------------------------ */

export interface GlossChunk {
  /** Native-script chunk, exactly as it appears in the sentence. */
  token: string;
  phonetic: string;
  meaning: string;
}

export interface GlossVerification {
  /** Structurally aligned (partition + not a zip). NOT semantic verification:
   *  authored meanings still need a native-speaker pass (§11, critic S5). */
  verified: boolean;
  /** Same as `verified`, named honestly. Prefer this in new code. */
  aligned: boolean;
  /** Every reason the chunk layer was cut. Empty when aligned. */
  reasons: string[];
}

/**
 * Normalize for alignment comparison: NFC, drop punctuation/symbols and
 * zero-width joiners (spelling variants, not meaning), collapse whitespace.
 * Indic combining marks (vowel signs, virama) are preserved.
 */
export function normalizeForAlignment(text: string): string {
  return String(text ?? '')
    .normalize('NFC')
    .replace(/[\u200b\u200c\u200d\ufeff]/g, '')
    .replace(/[\p{P}\p{S}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function squashed(text: string): string {
  return normalizeForAlignment(text).replace(/ /g, '');
}

/** Squash + fold Latin diacritics, for phonetic partition comparison. */
function squashedPhonetic(text: string): string {
  return squashed(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function words(text: string): string[] {
  const n = normalizeForAlignment(text);
  return n ? n.split(' ') : [];
}

/** Raw whitespace tokens, exactly as a mechanical zip would slice them. */
function rawTokens(text: string): string[] {
  return String(text ?? '')
    .replace(/\(Listen for:.*?\)/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function isPunctuationOnly(text: string): boolean {
  return !/[\p{L}\p{N}]/u.test(text);
}

/**
 * Mechanical-zip detection (critic S1). The old detector required EVERY
 * meaning to be exactly one normalized word equal to gist word i, so one
 * dirty token — a punctuation-only meaning ("—"), intra-word punctuation
 * ("forty-two.", "how's") — disabled it and 17/200 real phrases rendered
 * shifted gloss as trusted chips. Three nets now, any one cuts:
 *  A. Raw-token zip: meaning[i] (trimmed, case-insensitive) equals raw gloss
 *     token i for all i, or for ≥ n−1 of n with the remainder punctuation-only.
 *  B. Word-stream zip: the meanings' normalized words, concatenated, spell
 *     the gist's first words in order, with ≥ n−1 meanings single-word (or
 *     punctuation-only). Catches dash/hyphen/apostrophe escapes and a zip
 *     with one meaning padded to two words. A genuinely authored gloss whose
 *     meanings spell the English gist in order is indistinguishable from a
 *     zip and is cut too — safe false negative, per "cut, never guess".
 *  C. Single chunk = whole sentence with meaning = gist: not a breakdown.
 */
function zipReasons(chunks: readonly GlossChunk[], gist: string, native: string): string[] {
  const reasons: string[] = [];
  const n = chunks.length;
  const raw = rawTokens(gist);
  const gistWords = words(gist);

  if (n === 1 && words(native).length > 1 && gistWords.length > 0) {
    if (words(chunks[0].meaning).join(' ') === gistWords.join(' ')) {
      reasons.push('single chunk repeats the whole gist — not a word-by-word breakdown');
    }
  }
  if (n < 2 || raw.length < n) return reasons;

  // A. raw-token zip
  let rawMatches = 0;
  let remainderPunctuationOnly = true;
  chunks.forEach((c, i) => {
    if (c.meaning.trim().toLowerCase() === raw[i].toLowerCase()) rawMatches += 1;
    else if (!isPunctuationOnly(c.meaning)) remainderPunctuationOnly = false;
  });
  if (rawMatches === n || (rawMatches >= n - 1 && remainderPunctuationOnly)) {
    reasons.push('meanings are a mechanical zip of the English gist (shifted word-by-word)');
    return reasons;
  }

  // B. word-stream zip
  const meaningWords = chunks.flatMap((c) => words(c.meaning));
  const singleWordMeanings = chunks.filter((c) => words(c.meaning).length <= 1).length;
  if (
    meaningWords.length > 0 &&
    meaningWords.length <= gistWords.length &&
    singleWordMeanings >= n - 1 &&
    meaningWords.every((w, i) => w === gistWords[i])
  ) {
    reasons.push('meanings are a mechanical zip of the English gist (shifted word-by-word)');
  }
  return reasons;
}

/**
 * Verify that chunk gloss is aligned with the native sentence it explains.
 * Aligned iff ALL hold:
 *  - every chunk has a token, a phonetic, and a meaning;
 *  - chunk tokens partition the native sentence exactly, in order
 *    (no skipped words, no prepended/foreign tokens, no reordering);
 *  - when the line phonetic is supplied, chunk phonetics partition it too
 *    (diacritic-folded) — zipped/foreign phonetics cut the layer (S5);
 *  - the meanings are not a mechanical zip of the English gist (see above).
 * Anything else is unverifiable and the chunk layer must be cut.
 */
export function verifyGlossAlignment(input: {
  native: string;
  gist?: string;
  phonetic?: string;
  chunks: readonly GlossChunk[] | null | undefined;
}): GlossVerification {
  const reasons: string[] = [];
  const chunks = input.chunks ?? [];

  if (!input.native?.trim()) reasons.push('no native sentence to align against');
  if (chunks.length === 0) reasons.push('no chunks supplied');

  chunks.forEach((c, i) => {
    if (!c.token?.trim()) reasons.push(`chunk ${i} has no native token`);
    if (!c.phonetic?.trim()) reasons.push(`chunk ${i} (${c.token}) has no phonetic`);
    if (!c.meaning?.trim()) reasons.push(`chunk ${i} (${c.token}) has no meaning`);
  });

  if (input.native?.trim() && chunks.length > 0 && chunks.every((c) => c.token?.trim())) {
    const joined = chunks.map((c) => squashed(c.token)).join('');
    if (joined !== squashed(input.native)) {
      reasons.push(
        'chunk tokens do not partition the sentence in order (skipped, extra, or foreign words)',
      );
    }
  }

  if (
    input.phonetic?.trim() &&
    chunks.length > 0 &&
    chunks.every((c) => c.phonetic?.trim())
  ) {
    const joined = chunks.map((c) => squashedPhonetic(c.phonetic)).join('');
    if (joined !== squashedPhonetic(input.phonetic)) {
      reasons.push('chunk phonetics do not partition the line phonetic in order');
    }
  }

  if (chunks.length > 0 && chunks.every((c) => c.meaning?.trim())) {
    reasons.push(...zipReasons(chunks, input.gist ?? '', input.native ?? ''));
  }

  const aligned = reasons.length === 0;
  return { verified: aligned, aligned, reasons };
}

export interface ThreeLayerGloss {
  /** Layer 1: what the whole line means. Null when faded or unknown. */
  gist: string | null;
  /** Layer 2: chunk meanings. Null unless aligned AND not faded. */
  chunks: GlossChunk[] | null;
  /** Layer 3: register / when-to-use note. Null when faded or unknown. */
  useNote: string | null;
  /** Whether the chunk layer passed structural alignment. */
  chunkAligned: boolean;
  /** @deprecated alias of chunkAligned — alignment is not verification (S5). */
  chunkVerified: boolean;
  /** Why the chunk layer is absent, when it is. For honest UI copy/logs. */
  chunkCutReason: string | null;
}

/**
 * Build the three-layer gloss for a line. The chunk layer appears only when
 * aligned; otherwise it is cut and gist + use-note carry the line.
 * Scaffold fade then withdraws layers as the phrase climbs the ladder.
 * When the supplied breakdown is cut (or absent), authored chunks for the
 * exact native line (judge-path registry below) are tried before giving up.
 */
export function buildThreeLayerGloss(input: {
  native: string;
  gist?: string;
  phonetic?: string;
  chunks?: readonly GlossChunk[] | null;
  useNote?: string;
  scaffold?: ScaffoldLevel;
}): ThreeLayerGloss {
  const scaffold = input.scaffold ?? 3;
  const layers = glossLayersForScaffold(scaffold);
  let chunks = input.chunks ?? [];
  let verification = verifyGlossAlignment({
    native: input.native,
    gist: input.gist,
    phonetic: input.phonetic,
    chunks,
  });
  if (!verification.aligned) {
    const authored = authoredChunksFor(input.native);
    if (authored) {
      const authoredCheck = verifyGlossAlignment({
        native: input.native,
        gist: input.gist,
        phonetic: input.phonetic,
        chunks: authored,
      });
      if (authoredCheck.aligned) {
        chunks = authored;
        verification = authoredCheck;
      }
    }
  }

  const chunkShown = verification.aligned && layers.includes('chunk');
  return {
    gist: layers.includes('gist') && input.gist?.trim() ? input.gist.trim() : null,
    chunks: chunkShown ? chunks.map((c) => ({ ...c })) : null,
    useNote: layers.includes('use-note') && input.useNote?.trim() ? input.useNote.trim() : null,
    chunkAligned: verification.aligned,
    chunkVerified: verification.aligned,
    chunkCutReason: chunkShown
      ? null
      : !verification.aligned
        ? verification.reasons.join('; ')
        : 'chunk layer faded at this scaffold level',
  };
}

/* ------------------------------------------------------------------ */
/* Authored chunks — judge path (critic S6)                            */
/* ------------------------------------------------------------------ */

/**
 * Authored, alignment-checked chunks for the judge path: the Kannada route
 * (first flagship, cold-open hawker cry + all 20 route phrases; relay-1
 * lines already carry authored chunks in src/content/relays.ts). Without
 * these the chunk layer was ~dead live (canonical lessons aligned on only
 * 10/200 phrases, server zip cut) and every card apologised. Meanings are
 * written in native order, never spelling the English gist — the zip guard
 * above still re-checks every entry at render time, and tests re-check
 * every entry against its route phrase. Semantic accuracy still wants the
 * native-speaker pass (§11); structure is machine-checked.
 * Keyed by squashed native so punctuation variants of the same line hit.
 */
const AUTHORED_CHUNK_LINES: ReadonlyArray<{ native: string; chunks: GlossChunk[] }> = [
  { native: 'ಕಾಫಿ ಕಾಫಿ! ಬಿಸಿ ಬಿಸಿ ಫಿಲ್ಟರ್ ಕಾಫಿ!', chunks: [
    { token: 'ಕಾಫಿ', phonetic: 'Kāphi', meaning: 'coffee (the cry)' },
    { token: 'ಕಾಫಿ', phonetic: 'kāphi', meaning: 'coffee, again' },
    { token: 'ಬಿಸಿ ಬಿಸಿ', phonetic: 'Bisi bisi', meaning: 'piping hot, piping hot' },
    { token: 'ಫಿಲ್ಟರ್ ಕಾಫಿ', phonetic: 'filter kāphi', meaning: 'filter coffee' },
  ]},
  { native: 'ನಮಸ್ಕಾರ, ಹೇಗಿದ್ದೀರಿ?', chunks: [
    { token: 'ನಮಸ್ಕಾರ', phonetic: 'Namaskāra', meaning: 'greeting of respect' },
    { token: 'ಹೇಗಿದ್ದೀರಿ', phonetic: 'hēgiddīri', meaning: 'how are you (polite)' },
  ]},
  { native: 'ಶುಭೋದಯ! ಮೈಸೂರಿಗೆ ಹೋಗ್ತಿದ್ದೀರಾ?', chunks: [
    { token: 'ಶುಭೋದಯ', phonetic: 'Shubhōdaya', meaning: 'good morning' },
    { token: 'ಮೈಸೂರಿಗೆ', phonetic: 'Maisūrigē', meaning: 'to Mysuru' },
    { token: 'ಹೋಗ್ತಿದ್ದೀರಾ', phonetic: 'hōgtiddīrā', meaning: 'are you going (polite)' },
  ]},
  { native: 'ಏನ್ ಗುರು, ಕಾಫಿ ಬೇಕಾ?', chunks: [
    { token: 'ಏನ್ ಗುರು', phonetic: 'Ēn guru', meaning: 'hey, boss (slang)' },
    { token: 'ಕಾಫಿ', phonetic: 'kāphi', meaning: 'coffee' },
    { token: 'ಬೇಕಾ', phonetic: 'bēkā', meaning: 'do you want it?' },
  ]},
  { native: 'ಬನ್ನಿ ಬನ್ನಿ, ಬಿಸಿ ಬಿಸಿ ಊಟ ರೆಡಿ ಇದೆ!', chunks: [
    { token: 'ಬನ್ನಿ ಬನ್ನಿ', phonetic: 'Banni banni', meaning: 'come in, come in' },
    { token: 'ಬಿಸಿ ಬಿಸಿ ಊಟ', phonetic: 'bisi bisi ūṭa', meaning: 'hot, hot meal' },
    { token: 'ರೆಡಿ ಇದೆ', phonetic: 'reḍi ide', meaning: 'is ready' },
  ]},
  { native: 'ಕ್ಷಮಿಸಿ, ನನ್ನ ಸೀಟು ಎಲ್ಲಿದೆ?', chunks: [
    { token: 'ಕ್ಷಮಿಸಿ', phonetic: 'Kṣamisi', meaning: 'excuse me' },
    { token: 'ನನ್ನ ಸೀಟು', phonetic: 'nanna sīṭu', meaning: 'my seat' },
    { token: 'ಎಲ್ಲಿದೆ', phonetic: 'ellide', meaning: 'where is it?' },
  ]},
  { native: 'ಬಾತ್‌ರೂಮ್ ಯಾವ ಕಡೆ ಇದೆ?', chunks: [
    { token: 'ಬಾತ್‌ರೂಮ್', phonetic: 'Bāthrūm', meaning: 'the bathroom' },
    { token: 'ಯಾವ ಕಡೆ', phonetic: 'yāva kaḍe', meaning: 'which side' },
    { token: 'ಇದೆ', phonetic: 'ide', meaning: 'is it on' },
  ]},
  { native: 'ಅಣ್ಣಾ, ಚಾರ್ಜಿಂಗ್ ಪಾಯಿಂಟ್ ಎಲ್ಲಿದೆ?', chunks: [
    { token: 'ಅಣ್ಣಾ', phonetic: 'Aṇṇā', meaning: 'elder brother (warm address)' },
    { token: 'ಚಾರ್ಜಿಂಗ್ ಪಾಯಿಂಟ್', phonetic: 'chārjing pāyiṇṭ', meaning: 'charging point' },
    { token: 'ಎಲ್ಲಿದೆ', phonetic: 'ellide', meaning: 'where is it?' },
  ]},
  { native: 'ಮೈಸೂರು ರೈಲು ಯಾವ ಪ್ಲಾಟ್‌ಫಾರ್ಮ್‌ನಲ್ಲಿದೆ?', chunks: [
    { token: 'ಮೈಸೂರು ರೈಲು', phonetic: 'Maisūru railu', meaning: 'the Mysuru train' },
    { token: 'ಯಾವ', phonetic: 'yāva', meaning: 'which' },
    { token: 'ಪ್ಲಾಟ್‌ಫಾರ್ಮ್‌ನಲ್ಲಿದೆ', phonetic: 'plāṭphārm-nallide', meaning: 'platform is it on (-nalli = on/in)' },
  ]},
  { native: 'ಒಂದು ಕಾಫಿ ಎಷ್ಟು ರೂಪಾಯಿ?', chunks: [
    { token: 'ಒಂದು ಕಾಫಿ', phonetic: 'Ondu kāphi', meaning: 'one coffee' },
    { token: 'ಎಷ್ಟು', phonetic: 'eṣṭu', meaning: 'how many' },
    { token: 'ರೂಪಾಯಿ', phonetic: 'rūpāyi', meaning: 'rupees' },
  ]},
  { native: 'ಎರಡು ವಡೆ, ಒಂದು ಕಾಫಿ.', chunks: [
    { token: 'ಎರಡು ವಡೆ', phonetic: 'Eraḍu vaḍe', meaning: 'two vadas' },
    { token: 'ಒಂದು ಕಾಫಿ', phonetic: 'ondu kāphi', meaning: 'one coffee' },
  ]},
  { native: 'ನಾವು ನಾಲ್ಕು ಜನ ಇದ್ದೀವಿ.', chunks: [
    { token: 'ನಾವು', phonetic: 'Nāvu', meaning: 'we' },
    { token: 'ನಾಲ್ಕು ಜನ', phonetic: 'nālku jana', meaning: 'four people' },
    { token: 'ಇದ್ದೀವಿ', phonetic: 'iddīvi', meaning: 'are (there)' },
  ]},
  { native: 'ಐವತ್ತು ರೂಪಾಯಿ ಕೊಡಿ.', chunks: [
    { token: 'ಐವತ್ತು ರೂಪಾಯಿ', phonetic: 'Aivattu rūpāyi', meaning: 'fifty rupees' },
    { token: 'ಕೊಡಿ', phonetic: 'koḍi', meaning: 'please give' },
  ]},
  { native: 'ಒಂದು ಬಿಸಿ ಫಿಲ್ಟರ್ ಕಾಫಿ ಕೊಡಿ.', chunks: [
    { token: 'ಒಂದು', phonetic: 'Ondu', meaning: 'one' },
    { token: 'ಬಿಸಿ', phonetic: 'bisi', meaning: 'hot' },
    { token: 'ಫಿಲ್ಟರ್ ಕಾಫಿ', phonetic: 'filter kāphi', meaning: 'filter coffee' },
    { token: 'ಕೊಡಿ', phonetic: 'koḍi', meaning: 'please give' },
  ]},
  { native: 'ಮಸಾಲೆ ದೋಸೆ ಒಂದು, ಕಡಿಮೆ ಖಾರ.', chunks: [
    { token: 'ಮಸಾಲೆ ದೋಸೆ', phonetic: 'Masāle dōse', meaning: 'masala dose' },
    { token: 'ಒಂದು', phonetic: 'ondu', meaning: 'one' },
    { token: 'ಕಡಿಮೆ ಖಾರ', phonetic: 'kaḍime khāra', meaning: 'less spicy' },
  ]},
  { native: 'ಎರಡು ಮದ್ದೂರು ವಡೆ ಪ್ಯಾಕ್ ಮಾಡಿ.', chunks: [
    { token: 'ಎರಡು', phonetic: 'Eraḍu', meaning: 'two' },
    { token: 'ಮದ್ದೂರು ವಡೆ', phonetic: 'Maddūru vaḍe', meaning: 'Maddur vadas' },
    { token: 'ಪ್ಯಾಕ್ ಮಾಡಿ', phonetic: 'pyāk māḍi', meaning: 'pack it up, please' },
  ]},
  { native: 'ಚುರುಮುರಿ, ಸ್ವಲ್ಪ ಜಾಸ್ತಿ ಈರುಳ್ಳಿ ಹಾಕಿ.', chunks: [
    { token: 'ಚುರುಮುರಿ', phonetic: 'Churumuri', meaning: 'churmuri (puffed-rice snack)' },
    { token: 'ಸ್ವಲ್ಪ ಜಾಸ್ತಿ', phonetic: 'svalpa jāsti', meaning: 'a little extra' },
    { token: 'ಈರುಳ್ಳಿ', phonetic: 'īruḷḷi', meaning: 'onion' },
    { token: 'ಹಾಕಿ', phonetic: 'hāki', meaning: 'put in, please' },
  ]},
  { native: 'ದಯವಿಟ್ಟು ಕಿಟಕಿ ಸ್ವಲ್ಪ ತೆರೆಯಿರಿ.', chunks: [
    { token: 'ದಯವಿಟ್ಟು', phonetic: 'Dayaviṭṭu', meaning: 'please' },
    { token: 'ಕಿಟಕಿ', phonetic: 'kiṭaki', meaning: 'the window' },
    { token: 'ಸ್ವಲ್ಪ', phonetic: 'svalpa', meaning: 'a little' },
    { token: 'ತೆರೆಯಿರಿ', phonetic: 'tereyiri', meaning: 'open it (polite)' },
  ]},
  { native: 'ಕ್ಷಮಿಸಿ, ಸ್ವಲ್ಪ ಜಾಗ ಕೊಡ್ತೀರಾ?', chunks: [
    { token: 'ಕ್ಷಮಿಸಿ', phonetic: 'Kṣamisi', meaning: 'excuse me' },
    { token: 'ಸ್ವಲ್ಪ ಜಾಗ', phonetic: 'svalpa jāga', meaning: 'a little space' },
    { token: 'ಕೊಡ್ತೀರಾ', phonetic: 'koḍtīrā', meaning: 'will you give (polite)?' },
  ]},
  { native: 'ನಿಮಗೆ ತೊಂದರೆ ಇಲ್ಲ ಅಂದ್ರೆ, ಸೀಟು ಬದಲಾಯಿಸೋಣವೇ?', chunks: [
    { token: 'ನಿಮಗೆ ತೊಂದರೆ ಇಲ್ಲ ಅಂದ್ರೆ', phonetic: 'Nimage tondare illa andre', meaning: "if it's no trouble for you" },
    { token: 'ಸೀಟು', phonetic: 'sīṭu', meaning: 'seats' },
    { token: 'ಬದಲಾಯಿಸೋಣವೇ', phonetic: 'badalāyisōṇavē', meaning: 'shall we swap?' },
  ]},
  { native: 'ಮೈಸೂರು ಎಷ್ಟು ಗಂಟೆಗೆ ತಲುಪುತ್ತೆ?', chunks: [
    { token: 'ಮೈಸೂರು', phonetic: 'Maisūru', meaning: 'Mysuru' },
    { token: 'ಎಷ್ಟು ಗಂಟೆಗೆ', phonetic: 'eṣṭu gaṇṭege', meaning: "at what o'clock" },
    { token: 'ತಲುಪುತ್ತೆ', phonetic: 'taluputte', meaning: 'will we reach' },
  ]},
  { native: 'ರೈಲು ಐದು ನಿಮಿಷ ಮಾತ್ರ ನಿಲ್ಲುತ್ತೆ.', chunks: [
    { token: 'ರೈಲು', phonetic: 'Railu', meaning: 'the train' },
    { token: 'ಐದು ನಿಮಿಷ', phonetic: 'aidu nimiṣa', meaning: 'five minutes' },
    { token: 'ಮಾತ್ರ', phonetic: 'mātra', meaning: 'only' },
    { token: 'ನಿಲ್ಲುತ್ತೆ', phonetic: 'nillutte', meaning: 'stops' },
  ]},
  { native: 'ದಾವಣಗೆರೆಗೆ ಇನ್ನೂ ಎಷ್ಟು ಹೊತ್ತು?', chunks: [
    { token: 'ದಾವಣಗೆರೆಗೆ', phonetic: 'Dāvaṇagerege', meaning: 'to Davangere' },
    { token: 'ಇನ್ನೂ', phonetic: 'innū', meaning: 'still' },
    { token: 'ಎಷ್ಟು ಹೊತ್ತು', phonetic: 'eṣṭu hottu', meaning: 'how much longer' },
  ]},
  { native: 'ತುಂಬಾ ಜಾಸ್ತಿ ಆಯ್ತು, ಸ್ವಲ್ಪ ಕಡಿಮೆ ಮಾಡಿ.', chunks: [
    { token: 'ತುಂಬಾ ಜಾಸ್ತಿ ಆಯ್ತು', phonetic: 'Tumbā jāsti āytu', meaning: "that's become too much" },
    { token: 'ಸ್ವಲ್ಪ ಕಡಿಮೆ', phonetic: 'svalpa kaḍime', meaning: 'a little less' },
    { token: 'ಮಾಡಿ', phonetic: 'māḍi', meaning: 'make it, please' },
  ]},
  { native: 'ನಲವತ್ತಕ್ಕೆ ಕೊಡ್ತೀರಾ? ಇಲ್ಲಾಂದ್ರೆ ಬೇಡ.', chunks: [
    { token: 'ನಲವತ್ತಕ್ಕೆ', phonetic: 'Nalavattakke', meaning: 'for forty' },
    { token: 'ಕೊಡ್ತೀರಾ', phonetic: 'koḍtīrā', meaning: 'will you give it?' },
    { token: 'ಇಲ್ಲಾಂದ್ರೆ', phonetic: 'Illāndre', meaning: 'otherwise' },
    { token: 'ಬೇಡ', phonetic: 'bēḍa', meaning: "don't want it" },
  ]},
  { native: 'ನೀವು ಕೆಳಗಿನ ಬರ್ತ್ ತಗೊಳ್ಳಿ, ನಾನು ಮೇಲಿನದು ತಗೋತೀನಿ.', chunks: [
    { token: 'ನೀವು', phonetic: 'Nīvu', meaning: 'you (polite)' },
    { token: 'ಕೆಳಗಿನ ಬರ್ತ್', phonetic: 'keḷagina barth', meaning: 'the lower berth' },
    { token: 'ತಗೊಳ್ಳಿ', phonetic: 'tagoḷḷi', meaning: 'take it (polite)' },
    { token: 'ನಾನು', phonetic: 'nānu', meaning: 'I' },
    { token: 'ಮೇಲಿನದು', phonetic: 'mēlinadu', meaning: 'the upper one' },
    { token: 'ತಗೋತೀನಿ', phonetic: 'tagōtīni', meaning: 'will take' },
  ]},
  { native: 'ತುಂಬಾ ಧನ್ಯವಾದಗಳು, ಅಜ್ಜಿ.', chunks: [
    { token: 'ತುಂಬಾ ಧನ್ಯವಾದಗಳು', phonetic: 'Tumbā dhanyavādagaḷu', meaning: 'thank you very much' },
    { token: 'ಅಜ್ಜಿ', phonetic: 'Ajji', meaning: 'grandmother (respectful address)' },
  ]},
  { native: 'ಥ್ಯಾಂಕ್ಸ್ ಅಣ್ಣಾ, ಕಾಫಿ ಸೂಪರಾಗಿತ್ತು!', chunks: [
    { token: 'ಥ್ಯಾಂಕ್ಸ್ ಅಣ್ಣಾ', phonetic: 'Thyāṅks aṇṇā', meaning: 'thanks, brother' },
    { token: 'ಕಾಫಿ', phonetic: 'kāphi', meaning: 'the coffee' },
    { token: 'ಸೂಪರಾಗಿತ್ತು', phonetic: 'sūparāgittu', meaning: 'was superb' },
  ]},
  { native: 'ಊಟ ತುಂಬಾ ಚೆನ್ನಾಗಿತ್ತು, ಹೊಟ್ಟೆ ತುಂಬಿತು.', chunks: [
    { token: 'ಊಟ', phonetic: 'Ūṭa', meaning: 'the meal' },
    { token: 'ತುಂಬಾ ಚೆನ್ನಾಗಿತ್ತು', phonetic: 'tumbā chennāgittu', meaning: 'was very good' },
    { token: 'ಹೊಟ್ಟೆ ತುಂಬಿತು', phonetic: 'hoṭṭe tumbitu', meaning: 'my stomach is full' },
  ]},
  { native: 'ಮತ್ತೆ ಸಿಗೋಣ, ಜೋಪಾನವಾಗಿ ಹೋಗಿ ಬನ್ನಿ.', chunks: [
    { token: 'ಮತ್ತೆ ಸಿಗೋಣ', phonetic: 'Matte sigōṇa', meaning: "let's meet again" },
    { token: 'ಜೋಪಾನವಾಗಿ', phonetic: 'jōpānavāgi', meaning: 'safely, with care' },
    { token: 'ಹೋಗಿ ಬನ್ನಿ', phonetic: 'hōgi banni', meaning: 'go and come back' },
  ]},
];

const AUTHORED_BY_NATIVE = new Map(
  AUTHORED_CHUNK_LINES.map((line) => [squashed(line.native), line.chunks]),
);

/** Authored chunks for an exact native line, if the registry has them. */
export function authoredChunksFor(native: string | null | undefined): GlossChunk[] | null {
  if (!native?.trim()) return null;
  const chunks = AUTHORED_BY_NATIVE.get(squashed(native));
  return chunks ? chunks.map((c) => ({ ...c })) : null;
}

/** Registry natives, for tests/coverage reporting. */
export const AUTHORED_CHUNK_NATIVES: readonly string[] = AUTHORED_CHUNK_LINES.map((l) => l.native);

/* ------------------------------------------------------------------ */
/* Ladder hook spec + reducer (critic S2/S3)                           */
/* ------------------------------------------------------------------ */

/**
 * HOOK SPEC — coordinator wiring in src/main.ts (Lane C does not own it).
 * The reducer below is the whole integration surface; main.ts only has to
 * call it at the events it already detects and persist the result:
 *
 * 1. STORE: `let ladder: Record<string, PhraseRecord>` beside wordMastery,
 *    persisted as JSON in localStorage `sve_ladder_<routeId>` (same cadence
 *    as getJourneyProgress saves). Records are plain JSON; no migration.
 * 2. HEARD: when an NPC line is pushed to dialogue history (the `h.push`
 *    after `j.lesson ?? lessonForPhrase(...)`), call
 *    applyLadderHook(ladder, { kind:'heard', id: phrase.id, native,
 *    phonetic, gist, learnedFrom: npc.name, routeId }) and stamp the
 *    history entry `scaffold: result.scaffold` AT CREATION. dialogue.ts
 *    renders each card at its stamped scaffold — never recomputed, so old
 *    cards cannot retroactively fade (S3). Unstamped legacy entries fall
 *    back to scaffold 3 (old cards) / hint-derived capped at ≥1 (latest).
 * 3. RECOGNISED: player picks/answers correctly about a heard phrase
 *    without producing it (choice tap, recall-match on meaning).
 * 4. BORROWED: echo/recast success (onEchoRecast, domino completion).
 * 5. BENT: produced with a changed slot/addressee/register — pass
 *    `changed: '<what changed>'`; no change string, no advance.
 * 6. USED: quest/order/negotiate success using the phrase —
 *    `accomplished: true` only on a real outcome event, not on send.
 * 7. CARRIED: relay carry delivered to a different person/context than
 *    learned from — `newPerson/newContext: true` and EXPLICIT
 *    `scaffold` from the hint level at delivery (4-hint, capped ≥1 unless
 *    a record already proves Carried). Omitted scaffold is rejected.
 * 8. KEPT: cold recall (hint L4, scaffold explicitly 0) on a later day
 *    ≥20h after first heard. Same-sitting or midnight-flip claims reject
 *    with a reason — surface it, never silently drop.
 * 9. SURFACES: badge = ladderLabel(record.stage) when a record exists,
 *    else legacyStageBlurb/ladderLabelForWordStage (never Kept from
 *    legacy); diary line = provenanceLine(record); gloss scaffold =
 *    scaffoldForStage(record.stage) for NEW cards only.
 */
export interface LadderHookEvent extends LadderEvent {
  /** Phrase id (route phrase id, or squashed native for free lines). */
  id: string;
  native: string;
  phonetic?: string;
  gist?: string;
  learnedFrom?: string;
  scene?: string;
  routeId?: string;
}

export interface LadderHookResult {
  records: Record<string, PhraseRecord>;
  record: PhraseRecord;
  advanced: boolean;
  reason: string;
  /** Scaffold to stamp on the new history entry / card for this phrase. */
  scaffold: ScaffoldLevel;
}

/**
 * Pure reducer for the hook spec above: creates the record on first use
 * (kind 'heard', or any first event — heard is recorded, then the event is
 * judged against the ladder, so a first-sight 'used' claim cannot skip),
 * otherwise advances it. Input map is never mutated.
 */
export function applyLadderHook(
  records: Readonly<Record<string, PhraseRecord>>,
  event: LadderHookEvent,
  now: number = Date.now(),
): LadderHookResult {
  const existing = records[event.id];
  if (!existing) {
    const created = createPhraseRecord(
      {
        id: event.id,
        native: event.native,
        phonetic: event.phonetic,
        gist: event.gist,
        learnedFrom: event.learnedFrom,
        scene: event.scene,
        routeId: event.routeId,
      },
      now,
    );
    if (event.kind === 'heard') {
      return {
        records: { ...records, [event.id]: created },
        record: created,
        advanced: false,
        reason: 'Heard — record created.',
        scaffold: scaffoldForStage(created.stage),
      };
    }
    const res = advancePhrase(created, event, now);
    return {
      records: { ...records, [event.id]: res.record },
      record: res.record,
      advanced: res.advanced,
      reason: res.reason,
      scaffold: scaffoldForStage(res.record.stage),
    };
  }
  const res = advancePhrase(existing, event, now);
  return {
    records: { ...records, [event.id]: res.record },
    record: res.record,
    advanced: res.advanced,
    reason: res.reason,
    scaffold: scaffoldForStage(res.record.stage),
  };
}
