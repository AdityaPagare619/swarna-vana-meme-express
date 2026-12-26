/**
 * Pure, deterministic, ₹0 pan-India Akshara / Varnamala / Barakhadi converter
 * covering ALL 11 Swarna Vana Express scripts (Devanagari Marathi/Hindi,
 * Kannada, Tamil, Telugu, Malayalam, Bengali, Gujarati, Punjabi, Odia,
 * and Assamese!).
 *
 * Powers the hovering Akshara-Mitra ("Sarvi") companion above Amit's head:
 * character-to-character breakdowns, interactive matra combiner (क + ा = का),
 * word-by-word phrase explorer, 11-language Cross-Script Root Bridges,
 * hands-on Shabd Forge syllable-tile puzzles, and Akshara Express quizzes.
 */

import type { LangCode, Phrase, RoutePack } from '../../shared/contracts';

/** Extended language tag adding Assamese (`as-IN`) without mutating frozen contracts. */
export type ScriptLangCode = LangCode | 'as-IN';

export type ScriptId = 'hi' | 'mr' | 'kn' | 'ta' | 'te' | 'ml' | 'bn' | 'gu' | 'pa' | 'od' | 'as';

export interface ScriptGlyph {
  char: string;
  roman: string;
  hint: string;
  group?: 'vowel' | 'consonant' | 'matra';
}

export interface AksharaTile {
  /** Full grapheme / akshara cluster (e.g. "का", "ಸ್ಕಾ", "கி"). */
  cluster: string;
  /** Base consonant or independent vowel. */
  base: string;
  baseRoman: string;
  /** Attached vowel sign (matra) or virama/halant if present. */
  matra?: string;
  matraRoman?: string;
  /** Secondary consonant(s) in a conjunct (e.g. ಸ್ಕ -> ಸ + ಕ). */
  conjunctNote?: string;
  /** Combined English-friendly phonetic syllable. */
  roman: string;
  /** Short pronunciation tip for beginners. */
  tip: string;
  isPunctuation?: boolean;
}

export interface StarterWord {
  native: string;
  roman: string;
  meaning: string;
  note: string;
}

export interface ScriptPack {
  id: string;
  lang: ScriptLangCode;
  scriptName: string;
  displayLabel: string;
  /** Unicode codepoint block start (0x0900 Devanagari, etc.) for algorithmic decoding. */
  blockStart: number;
  blockEnd: number;
  virama: string;
  vowels: ScriptGlyph[];
  consonants: ScriptGlyph[];
  matras: ScriptGlyph[];
  /** Compact sample for interactive Barakhadi builder (consonant × matra). */
  starterWords: StarterWord[];
}

const DEV_VOWELS: ScriptGlyph[] = [
  { char: 'अ', roman: 'a', hint: 'short "u" in but' },
  { char: 'आ', roman: 'aa', hint: 'long "a" in father' },
  { char: 'इ', roman: 'i', hint: 'short "i" in sit' },
  { char: 'ई', roman: 'ee', hint: 'long "ee" in see' },
  { char: 'उ', roman: 'u', hint: 'short "u" in put' },
  { char: 'ऊ', roman: 'oo', hint: 'long "oo" in moon' },
  { char: 'ए', roman: 'e', hint: '"ay" in play' },
  { char: 'ऐ', roman: 'ai', hint: '"ai" in rain / bat' },
  { char: 'ओ', roman: 'o', hint: '"o" in go' },
  { char: 'औ', roman: 'au', hint: '"ow" in now' },
];

const DEV_CONSONANTS: ScriptGlyph[] = [
  { char: 'क', roman: 'ka', hint: 'soft k (kite)' },
  { char: 'ख', roman: 'kha', hint: 'breathy k (back-hand)' },
  { char: 'ग', roman: 'ga', hint: 'hard g (go)' },
  { char: 'घ', roman: 'gha', hint: 'breathy g (log-hut)' },
  { char: 'च', roman: 'cha', hint: 'ch (chai)' },
  { char: 'छ', roman: 'chha', hint: 'breathy ch' },
  { char: 'ज', roman: 'ja', hint: 'j (jam)' },
  { char: 'ट', roman: 'ta', hint: 'retroflex t (tongue up)' },
  { char: 'ड', roman: 'da', hint: 'retroflex d (drum)' },
  { char: 'त', roman: 'ta', hint: 'soft dental t (teeth)' },
  { char: 'थ', roman: 'tha', hint: 'breathy dental t' },
  { char: 'द', roman: 'da', hint: 'soft dental d (the)' },
  { char: 'न', roman: 'na', hint: 'n (namaste)' },
  { char: 'प', roman: 'pa', hint: 'p (pan)' },
  { char: 'फ', roman: 'pha', hint: 'breathy p / f' },
  { char: 'ब', roman: 'ba', hint: 'b (bus)' },
  { char: 'भ', roman: 'bha', hint: 'breathy b' },
  { char: 'म', roman: 'ma', hint: 'm (mango)' },
  { char: 'य', roman: 'ya', hint: 'y (yes)' },
  { char: 'र', roman: 'ra', hint: 'rolled r (rail)' },
  { char: 'ल', roman: 'la', hint: 'l (lassi)' },
  { char: 'व', roman: 'va', hint: 'soft v/w (vada)' },
  { char: 'श', roman: 'sha', hint: 'sh (ship)' },
  { char: 'स', roman: 'sa', hint: 's (sun)' },
  { char: 'ह', roman: 'ha', hint: 'h (hello)' },
];

const DEV_MATRAS: ScriptGlyph[] = [
  { char: '', roman: 'a', hint: 'built-in "a" sound' },
  { char: 'ा', roman: 'aa', hint: 'adds long "aa" bar' },
  { char: 'ि', roman: 'i', hint: 'short "i" wraps LEFT' },
  { char: 'ी', roman: 'ee', hint: 'long "ee" wraps RIGHT' },
  { char: 'ु', roman: 'u', hint: 'tiny curl below (u)' },
  { char: 'ू', roman: 'oo', hint: 'long tail below (oo)' },
  { char: 'े', roman: 'e', hint: 'one horn above (e)' },
  { char: 'ै', roman: 'ai', hint: 'two horns above (ai)' },
  { char: 'ो', roman: 'o', hint: 'bar + horn (o)' },
  { char: 'ौ', roman: 'au', hint: 'bar + 2 horns (au)' },
];

function makeGlyphs(
  blockStart: number,
  defs: Array<[number, string, string]>,
  group: ScriptGlyph['group'],
): ScriptGlyph[] {
  return defs.map(([off, roman, hint]) => ({
    char: off < 0 ? '' : String.fromCodePoint(blockStart + off),
    roman,
    hint,
    group,
  }));
}

/** Standard Indic Unicode offset tables (relative to each script's 0x80 block!). */
const INDIC_VOWEL_OFFS: Array<[number, string, string]> = [
  [0x05, 'a', 'short "u" in but'],
  [0x06, 'aa', 'long "a" in father'],
  [0x07, 'i', 'short "i" in sit'],
  [0x08, 'ee', 'long "ee" in see'],
  [0x09, 'u', 'short "u" in put'],
  [0x0a, 'oo', 'long "oo" in moon'],
  [0x0f, 'e', '"ay" in play'],
  [0x10, 'ai', '"ai" in rain'],
  [0x13, 'o', '"o" in go'],
  [0x14, 'au', '"ow" in now'],
];

const INDIC_CONSONANT_OFFS: Array<[number, string, string]> = [
  [0x15, 'ka', 'k (kite)'],
  [0x16, 'kha', 'breathy k'],
  [0x17, 'ga', 'g (go)'],
  [0x18, 'gha', 'breathy g'],
  [0x1a, 'cha', 'ch (chai)'],
  [0x1c, 'ja', 'j (jam)'],
  [0x1f, 'ta', 'retroflex t'],
  [0x21, 'da', 'retroflex d'],
  [0x23, 'na', 'retroflex n'],
  [0x24, 'ta', 'soft dental t'],
  [0x26, 'da', 'soft dental d'],
  [0x28, 'na', 'n (name)'],
  [0x2a, 'pa', 'p (pan)'],
  [0x2c, 'ba', 'b (bus)'],
  [0x2d, 'bha', 'breathy b'],
  [0x2e, 'ma', 'm (mango)'],
  [0x2f, 'ya', 'y (yes)'],
  [0x30, 'ra', 'rolled r'],
  [0x32, 'la', 'l (lassi)'],
  [0x35, 'va', 'soft v/w'],
  [0x36, 'sha', 'sh (ship)'],
  [0x38, 'sa', 's (sun)'],
  [0x39, 'ha', 'h (hello)'],
];

const INDIC_MATRA_OFFS: Array<[number, string, string]> = [
  [-1, 'a', 'inherent "a" vowel'],
  [0x3e, 'aa', 'long "aa" sign'],
  [0x3f, 'i', 'short "i" sign'],
  [0x40, 'ee', 'long "ee" sign'],
  [0x41, 'u', 'short "u" sign'],
  [0x42, 'oo', 'long "oo" sign'],
  [0x47, 'e', '"e" vowel sign'],
  [0x48, 'ai', '"ai" vowel sign'],
  [0x4b, 'o', '"o" vowel sign'],
  [0x4c, 'au', '"au" vowel sign'],
];

type OffsetEntry = { rom: string; kind: 'vowel' | 'cons' | 'matra' | 'sign' | 'virama'; hint: string };

/** Fast offset -> base roman lookup for ANY Brahmic Indic block (0x0900..0x0D7F). */
const OFFSET_BASE_ROMAN: Record<number, OffsetEntry> = {
  0x02: { rom: 'n', kind: 'sign', hint: 'nasal hum (anusvara)' },
  0x03: { rom: 'h', kind: 'sign', hint: 'soft breath (visarga)' },
  0x01: { rom: 'n', kind: 'sign', hint: 'moon-dot nasal' },
  0x05: { rom: 'a', kind: 'vowel', hint: 'short a' },
  0x06: { rom: 'aa', kind: 'vowel', hint: 'long aa' },
  0x07: { rom: 'i', kind: 'vowel', hint: 'short i' },
  0x08: { rom: 'ee', kind: 'vowel', hint: 'long ee' },
  0x09: { rom: 'u', kind: 'vowel', hint: 'short u' },
  0x0a: { rom: 'oo', kind: 'vowel', hint: 'long oo' },
  0x0b: { rom: 'ri', kind: 'vowel', hint: 'vocalic r' },
  0x0e: { rom: 'e', kind: 'vowel', hint: 'short e' },
  0x0f: { rom: 'ee', kind: 'vowel', hint: 'long e/ay' },
  0x10: { rom: 'ai', kind: 'vowel', hint: 'ai diphthong' },
  0x12: { rom: 'o', kind: 'vowel', hint: 'short o' },
  0x13: { rom: 'oo', kind: 'vowel', hint: 'long o' },
  0x14: { rom: 'au', kind: 'vowel', hint: 'au diphthong' },
  0x15: { rom: 'k', kind: 'cons', hint: 'k as in kite' },
  0x16: { rom: 'kh', kind: 'cons', hint: 'breathy k' },
  0x17: { rom: 'g', kind: 'cons', hint: 'g as in go' },
  0x18: { rom: 'gh', kind: 'cons', hint: 'breathy g' },
  0x19: { rom: 'ng', kind: 'cons', hint: 'ng as in sing' },
  0x1a: { rom: 'ch', kind: 'cons', hint: 'ch as in chai' },
  0x1b: { rom: 'chh', kind: 'cons', hint: 'breathy ch' },
  0x1c: { rom: 'j', kind: 'cons', hint: 'j as in jam' },
  0x1d: { rom: 'jh', kind: 'cons', hint: 'breathy j' },
  0x1e: { rom: 'ny', kind: 'cons', hint: 'ny as in canyon' },
  0x1f: { rom: 't', kind: 'cons', hint: 'curled retroflex t' },
  0x20: { rom: 'th', kind: 'cons', hint: 'breathy retroflex t' },
  0x21: { rom: 'd', kind: 'cons', hint: 'curled retroflex d' },
  0x22: { rom: 'dh', kind: 'cons', hint: 'breathy retroflex d' },
  0x23: { rom: 'n', kind: 'cons', hint: 'curled retroflex n' },
  0x24: { rom: 't', kind: 'cons', hint: 'soft dental t' },
  0x25: { rom: 'th', kind: 'cons', hint: 'breathy dental t' },
  0x26: { rom: 'd', kind: 'cons', hint: 'soft dental d' },
  0x27: { rom: 'dh', kind: 'cons', hint: 'breathy dental d' },
  0x28: { rom: 'n', kind: 'cons', hint: 'n as in namaste' },
  0x29: { rom: 'n', kind: 'cons', hint: 'alveolar n' },
  0x2a: { rom: 'p', kind: 'cons', hint: 'p as in pan' },
  0x2b: { rom: 'ph', kind: 'cons', hint: 'breathy p / f' },
  0x2c: { rom: 'b', kind: 'cons', hint: 'b as in bus' },
  0x2d: { rom: 'bh', kind: 'cons', hint: 'breathy b' },
  0x2e: { rom: 'm', kind: 'cons', hint: 'm as in mango' },
  0x2f: { rom: 'y', kind: 'cons', hint: 'y as in yes' },
  0x30: { rom: 'r', kind: 'cons', hint: 'rolled r' },
  0x31: { rom: 'r', kind: 'cons', hint: 'hard r' },
  0x32: { rom: 'l', kind: 'cons', hint: 'l as in lassi' },
  0x33: { rom: 'l', kind: 'cons', hint: 'retroflex l' },
  0x34: { rom: 'zh', kind: 'cons', hint: 'soft retroflex zh/l' },
  0x35: { rom: 'v', kind: 'cons', hint: 'soft v/w' },
  0x36: { rom: 'sh', kind: 'cons', hint: 'palatal sh' },
  0x37: { rom: 'sh', kind: 'cons', hint: 'retroflex sh' },
  0x38: { rom: 's', kind: 'cons', hint: 's as in sun' },
  0x39: { rom: 'h', kind: 'cons', hint: 'h as in hello' },
  0x3c: { rom: '', kind: 'sign', hint: 'nukta dot modifier' },
  0x3e: { rom: 'aa', kind: 'matra', hint: 'long aa' },
  0x3f: { rom: 'i', kind: 'matra', hint: 'short i' },
  0x40: { rom: 'ee', kind: 'matra', hint: 'long ee' },
  0x41: { rom: 'u', kind: 'matra', hint: 'short u' },
  0x42: { rom: 'oo', kind: 'matra', hint: 'long oo' },
  0x43: { rom: 'ri', kind: 'matra', hint: 'ri curl' },
  0x46: { rom: 'e', kind: 'matra', hint: 'short e' },
  0x47: { rom: 'e', kind: 'matra', hint: 'e/ay sign' },
  0x48: { rom: 'ai', kind: 'matra', hint: 'ai sign' },
  0x4a: { rom: 'o', kind: 'matra', hint: 'short o' },
  0x4b: { rom: 'o', kind: 'matra', hint: 'o sign' },
  0x4c: { rom: 'au', kind: 'matra', hint: 'au sign' },
  0x4d: { rom: '', kind: 'virama', hint: 'halant — kills default "a"' },
};

/** Block-specific extensions where Unicode offsets diverge across Indic scripts. */
const BLOCK_OFFSET_OVERRIDES: Record<number, Record<number, OffsetEntry>> = {
  // Bengali-Assamese (0x0980..0x09FF)
  0x0980: {
    0x4e: { rom: 't', kind: 'sign', hint: 'khanda-ta — crisp vowelless "t"' },
    0x5d: { rom: 'r', kind: 'cons', hint: 'retroflex flap rra' },
    0x5e: { rom: 'rh', kind: 'cons', hint: 'breathy flap rrha' },
    0x5f: { rom: 'y', kind: 'cons', hint: 'soft yya (Bengali/Assamese)' },
    0x70: { rom: 'r', kind: 'cons', hint: 'Assamese ৰ (ra — distinctive slash loop!)' },
    0x71: { rom: 'w', kind: 'cons', hint: 'Assamese ৱ (wa/va — unique to Assamese!)' },
  },
  // Gurmukhi / Punjabi (0x0A00..0x0A7F) — 0x70/0x71 are nasal tippi & addak!
  0x0a00: {
    0x70: { rom: 'n', kind: 'sign', hint: 'tippi — nasal hum ("n/m")' },
    0x71: { rom: '', kind: 'sign', hint: 'addak — doubles the next consonant' },
  },
};

function lookupOffset(blockStart: number, off: number): OffsetEntry | undefined {
  return BLOCK_OFFSET_OVERRIDES[blockStart]?.[off] ?? OFFSET_BASE_ROMAN[off];
}

const SCRIPT_BLOCKS: Array<{ start: number; end: number; name: string }> = [
  { start: 0x0900, end: 0x097f, name: 'Devanagari' },
  { start: 0x0980, end: 0x09ff, name: 'Bengali-Assamese' },
  { start: 0x0a00, end: 0x0a7f, name: 'Gurmukhi' },
  { start: 0x0a80, end: 0x0aff, name: 'Gujarati' },
  { start: 0x0b00, end: 0x0b7f, name: 'Odia' },
  { start: 0x0b80, end: 0x0bff, name: 'Tamil' },
  { start: 0x0c00, end: 0x0c7f, name: 'Telugu' },
  { start: 0x0c80, end: 0x0cff, name: 'Kannada' },
  { start: 0x0d00, end: 0x0d7f, name: 'Malayalam' },
];

function findBlock(cp: number): { start: number; end: number; name: string } | null {
  for (const b of SCRIPT_BLOCKS) {
    if (cp >= b.start && cp <= b.end) return b;
  }
  return null;
}

function buildGenericPack(
  id: string,
  lang: ScriptLangCode,
  scriptName: string,
  displayLabel: string,
  blockStart: number,
  starterWords: StarterWord[],
  opts?: { filterMissing?: boolean },
): ScriptPack {
  const filter = (g: ScriptGlyph) => {
    if (!opts?.filterMissing || !g.char) return true;
    const off = g.char.codePointAt(0)! - blockStart;
    // Tamil omits aspirated consonants (kh, gh, chh, th, dh, ph, bh).
    if (blockStart === 0x0b80 && [0x16, 0x18, 0x1b, 0x1d, 0x20, 0x22, 0x25, 0x27, 0x2b, 0x2d].includes(off)) {
      return false;
    }
    return true;
  };
  return {
    id,
    lang,
    scriptName,
    displayLabel,
    blockStart,
    blockEnd: blockStart + 0x7f,
    virama: String.fromCodePoint(blockStart + 0x4d),
    vowels: makeGlyphs(blockStart, INDIC_VOWEL_OFFS, 'vowel').filter(filter),
    consonants: makeGlyphs(blockStart, INDIC_CONSONANT_OFFS, 'consonant').filter(filter),
    matras: makeGlyphs(blockStart, INDIC_MATRA_OFFS, 'matra'),
    starterWords,
  };
}

export const SCRIPT_PACKS: Record<string, ScriptPack> = {
  marathi: {
    id: 'marathi',
    lang: 'mr-IN',
    scriptName: 'Devanagari',
    displayLabel: 'Marathi · क-ख-ग → ABCD',
    blockStart: 0x0900,
    blockEnd: 0x097f,
    virama: '्',
    vowels: DEV_VOWELS,
    consonants: DEV_CONSONANTS,
    matras: DEV_MATRAS,
    starterWords: [
      { native: 'नमस्कार', roman: 'na-ma-skaa-r', meaning: 'Hello (respectful)', note: 'Base greeting across Maharashtra' },
      { native: 'चहा', roman: 'cha-haa', meaning: 'Tea (chai)', note: 'Add ा bar to ह for long "haa"' },
      { native: 'वडापाव', roman: 'va-daa-paa-v', meaning: 'Vada pav', note: 'Iconic Mumbai train bite' },
      { native: 'पाणी', roman: 'paa-nee', meaning: 'Water', note: 'Note retroflex ण + long ी!' },
      { native: 'तिकीट', roman: 'ti-kee-t', meaning: 'Ticket', note: 'ि wraps LEFT, ी wraps RIGHT!' },
      { native: 'मित्र', roman: 'mi-tra', meaning: 'Friend', note: 'त्र = त + ् + र conjunct' },
    ],
  },
  hindi: {
    id: 'hindi',
    lang: 'hi-IN',
    scriptName: 'Devanagari',
    displayLabel: 'Hindi · क-ख-ग → ABCD',
    blockStart: 0x0900,
    blockEnd: 0x097f,
    virama: '्',
    vowels: DEV_VOWELS,
    consonants: DEV_CONSONANTS,
    matras: DEV_MATRAS,
    starterWords: [
      { native: 'नमस्ते', roman: 'na-ma-ste', meaning: 'Hello', note: 'स + ् + त blends into "st"' },
      { native: 'चाय', roman: 'chaa-y', meaning: 'Tea', note: 'Most famous word on Indian rails' },
      { native: 'पानी', roman: 'paa-nee', meaning: 'Water', note: 'Don’t confuse with paan!' },
      { native: 'समोसा', roman: 'sa-mo-saa', meaning: 'Samosa', note: 'म + ो makes "mo"' },
      { native: 'दोस्त', roman: 'do-st', meaning: 'Friend', note: 'Train buddy magic word' },
      { native: 'टिकट', roman: 'ti-ka-t', meaning: 'Ticket', note: 'Keep handy for the TTE!' },
    ],
  },
  kannada: buildGenericPack('kannada', 'kn-IN', 'Kannada', 'Kannada · ಕ-ಖ-ಗ → ABCD', 0x0c80, [
    { native: 'ನಮಸ್ಕಾರ', roman: 'na-ma-skaa-ra', meaning: 'Hello', note: 'Polite opener for Ajji & TTE' },
    { native: 'ಕಾಫಿ', roman: 'kaa-phi', meaning: 'Coffee', note: 'Filter kaapi fuels Kaveri Express' },
    { native: 'ಚಹಾ', roman: 'cha-haa', meaning: 'Tea', note: 'Shouted down every S2 aisle' },
    { native: 'ಬಿಸಿ', roman: 'bi-si', meaning: 'Hot / warm', note: 'Two short "i" signs in a row!' },
    { native: 'ಬೇಕು', roman: 'be-ku', meaning: 'Want / need', note: 'Say "bēku", NOT "bekku" (cat)!' },
    { native: 'ಧನ್ಯವಾದ', roman: 'dha-nya-vaa-da', meaning: 'Thank you', note: 'Earns instant Ajji warmth' },
  ]),
  tamil: buildGenericPack('tamil', 'ta-IN', 'Tamil', 'Tamil · க-ங-ச → ABCD', 0x0b80, [
    { native: 'வணக்கம்', roman: 'va-na-kka-m', meaning: 'Hello', note: 'Timeless respectful greeting' },
    { native: 'காபி', roman: 'kaa-pi', meaning: 'Coffee', note: 'Kumbakonam degree kaapi!' },
    { native: 'தண்ணீர்', roman: 'tha-nnee-r', meaning: 'Water', note: 'Double ண்ண gives crisp sound' },
    { native: 'நன்றி', roman: 'na-n-ri', meaning: 'Thank you', note: 'Say to Ajji & Chai Wallah' },
    { native: 'சூடு', roman: 'soo-du', meaning: 'Hot', note: 'Fresh off the pantry stove' },
    { native: 'டிக்கெட்', roman: 'ti-kke-t', meaning: 'Ticket', note: 'For Coach PC inspection' },
  ], { filterMissing: true }),
  telugu: buildGenericPack('telugu', 'te-IN', 'Telugu', 'Telugu · క-ఖ-గ → ABCD', 0x0c00, [
    { native: 'నమస్కారం', roman: 'na-ma-skaa-ra-m', meaning: 'Hello', note: 'Crisp & respectful' },
    { native: 'చాయ్', roman: 'chaa-y', meaning: 'Tea', note: 'Virama on య్ makes final "y"' },
    { native: 'నీళ్ళు', roman: 'nee-llu', meaning: 'Water', note: 'Essential summer train word' },
    { native: 'వేడి', roman: 've-di', meaning: 'Hot', note: 'Hot mirchi bajji or coffee' },
    { native: 'ధన్యవాదాలు', roman: 'dha-nya-vaa-daa-lu', meaning: 'Thank you', note: 'Plural polite thanks' },
    { native: 'టికెట్', roman: 'ti-ke-t', meaning: 'Ticket', note: 'Show cleanly to the TTE' },
  ]),
  malayalam: buildGenericPack('malayalam', 'ml-IN', 'Malayalam', 'Malayalam · ക-ഖ-ഗ → ABCD', 0x0d00, [
    { native: 'നമസ്കാരം', roman: 'na-ma-skaa-ra-m', meaning: 'Hello', note: 'Universal respectful opener' },
    { native: 'ചായ', roman: 'chaa-ya', meaning: 'Tea', note: 'Pairs with hot pazham pori' },
    { native: 'വെള്ളം', roman: 've-lla-m', meaning: 'Water', note: 'Classic rounded Malayalam script' },
    { native: 'ചൂട്', roman: 'choo-du', meaning: 'Hot', note: 'Long oo curl under ച' },
    { native: 'നന്ദി', roman: 'na-ndi', meaning: 'Thank you', note: 'Short, warm, instant smile' },
    { native: 'സുഖം', roman: 'su-kha-m', meaning: 'Well / fine', note: 'Ask "sukham-aano?"' },
  ]),
  bengali: buildGenericPack('bengali', 'bn-IN', 'Bengali', 'Bengali · ক-খ-গ → ABCD', 0x0980, [
    { native: 'নমস্কার', roman: 'na-ma-skaa-r', meaning: 'Hello', note: 'Warm B2 adda greeting' },
    { native: 'চা', roman: 'chaa', meaning: 'Tea', note: 'Clay-cup bharer cha!' },
    { native: 'জল', roman: 'ja-l', meaning: 'Water', note: 'In Bengal say jol, not paani!' },
    { native: 'গরম', roman: 'ga-ra-m', meaning: 'Hot', note: 'Hot singara & jhalmuri' },
    { native: 'ধন্যবাদ', roman: 'dha-nya-baa-d', meaning: 'Thank you', note: 'Notice ব sounds like "b"' },
    { native: 'টিকিট', roman: 'ti-ki-t', meaning: 'Ticket', note: 'Two short "i" hooks left!' },
  ]),
  gujarati: buildGenericPack('gujarati', 'gu-IN', 'Gujarati', 'Gujarati · ક-ખ-ગ → ABCD', 0x0a80, [
    { native: 'નમસ્તે', roman: 'na-ma-ste', meaning: 'Hello', note: 'No top bar (shirorekha)!' },
    { native: 'ચા', roman: 'chaa', meaning: 'Tea', note: 'Masala cutting chai!' },
    { native: 'પાણી', roman: 'paa-nee', meaning: 'Water', note: 'Retroflex ણ + long ી' },
    { native: 'ગરમ', roman: 'ga-ra-m', meaning: 'Hot', note: 'Fresh khaman & fafda' },
    { native: 'આભાર', roman: 'aa-bhaa-r', meaning: 'Thank you', note: 'Gracious snack-aunty magic' },
    { native: 'ટિકિટ', roman: 'ti-ki-t', meaning: 'Ticket', note: 'Show cleanly to TTE' },
  ]),
  punjabi: buildGenericPack('punjabi', 'pa-IN', 'Gurmukhi', 'Punjabi · ਕ-ਖ-ਗ → ABCD', 0x0a00, [
    { native: 'ਨਮਸਤੇ', roman: 'na-ma-ste', meaning: 'Hello', note: 'Gurmukhi top line style' },
    { native: 'ਚਾਹ', roman: 'chaa-h', meaning: 'Tea', note: 'Warm kulhad chai' },
    { native: 'ਪਾਣੀ', roman: 'paa-nee', meaning: 'Water', note: 'Shared root with Hindi/Marathi' },
    { native: 'ਲੱਸੀ', roman: 'la-ssee', meaning: 'Lassi', note: 'Sardarji uncle favorite!' },
    { native: 'ਧੰਨਵਾਦ', roman: 'dha-n-vaa-d', meaning: 'Thank you', note: 'Respectful gratitude' },
    { native: 'ਟਿਕਟ', roman: 'ti-ka-t', meaning: 'Ticket', note: 'For the Grand Trunk TTE' },
  ]),
  odia: buildGenericPack('odia', 'od-IN', 'Odia', 'Odia · କ-ଖ-ଗ → ABCD', 0x0b00, [
    { native: 'ନମସ୍କାର', roman: 'na-ma-skaa-r', meaning: 'Hello', note: 'Graceful rounded curves!' },
    { native: 'ଚା', roman: 'chaa', meaning: 'Tea', note: 'Classic platform cup' },
    { native: 'ପାଣି', roman: 'paa-nee', meaning: 'Water', note: 'Always good to ask politely' },
    { native: 'ଗରମ', roman: 'ga-ra-m', meaning: 'Hot', note: 'Fresh dahi bara & aloo dum' },
    { native: 'ଧନ୍ୟବାଦ', roman: 'dha-nya-baa-d', meaning: 'Thank you', note: 'Sweet coastal courtesy' },
    { native: 'ଟିକେଟ', roman: 'ti-ke-t', meaning: 'Ticket', note: 'Ready at Coach PC' },
  ]),
  assamese: {
    ...buildGenericPack('assamese', 'as-IN', 'Assamese', 'Assamese · ক-খ-গ-ৰ-ৱ → ABCD', 0x0980, [
      { native: 'নমস্কাৰ', roman: 'na-ma-skaa-r', meaning: 'Hello', note: 'Uses unique Assamese ৰ (U+09F0) instead of Bengali র!' },
      { native: 'চাহ', roman: 'saa-h', meaning: 'Tea', note: 'In Assamese, চ softens toward "s" — world-famous Assam tea!' },
      { native: 'পানী', roman: 'paa-nee', meaning: 'Water', note: 'Shares the "pānī" root with North & West India!' },
      { native: 'বিহু', roman: 'bi-hu', meaning: 'Bihu festival', note: 'Joyous harvest dance, dhol & red-white gamosa!' },
      { native: 'ধন্যবাদ', roman: 'dha-nya-baa-d', meaning: 'Thank you', note: 'Notice ব sounds like "b" while ৱ handles "w"!' },
      { native: 'টিকিট', roman: 'ti-ki-t', meaning: 'Ticket', note: 'Two short "i" signs wrap left of ট and ক' },
    ]),
    consonants: [
      ...makeGlyphs(0x0980, INDIC_CONSONANT_OFFS.filter(([off]) => off !== 0x30 && off !== 0x35), 'consonant'),
      { char: 'ৰ', roman: 'ra', hint: 'Distinctive Assamese ৰ (diagonal slash inside loop!)', group: 'consonant' },
      { char: 'ৱ', roman: 'wa', hint: 'Distinctive Assamese ৱ (soft "w/v" with dot underneath!)', group: 'consonant' },
    ],
  },
};

export function scriptPackForRoute(routeIdOrLang?: string): ScriptPack {
  const s = (routeIdOrLang || 'kannada').toLowerCase();
  if (s.includes('assamese') || s.includes('as-in') || s.includes('bihu')) return SCRIPT_PACKS.assamese;
  if (s.includes('marathi') || s.includes('deccan') || s.includes('mr-in')) return SCRIPT_PACKS.marathi;
  if (s.includes('hindi') || s.includes('hi-in')) return SCRIPT_PACKS.hindi;
  if (s.includes('tamil') || s.includes('ta-in')) return SCRIPT_PACKS.tamil;
  if (s.includes('telugu') || s.includes('te-in')) return SCRIPT_PACKS.telugu;
  if (s.includes('malayalam') || s.includes('ml-in')) return SCRIPT_PACKS.malayalam;
  if (s.includes('bengali') || s.includes('bn-in')) return SCRIPT_PACKS.bengali;
  if (s.includes('gujarati') || s.includes('gu-in')) return SCRIPT_PACKS.gujarati;
  if (s.includes('punjabi') || s.includes('pa-in')) return SCRIPT_PACKS.punjabi;
  if (s.includes('odia') || s.includes('od-in') || s.includes('or-in')) return SCRIPT_PACKS.odia;
  return SCRIPT_PACKS.kannada;
}

/**
 * Deterministic Indic Akshara / Syllable cluster splitter.
 * Splits ANY Indic phrase (e.g. "नमस्कार", "ನಮಸ್ಕಾರ", "வணக்கம்") into readable
 * consonant+conjunct+matra tiles with exact Romanized breakdown & beginner tips!
 */
export function splitAksharas(text: string): AksharaTile[] {
  const chars = Array.from((text ?? '').trim());
  const tiles: AksharaTile[] = [];

  let i = 0;
  while (i < chars.length) {
    const ch = chars[i];
    const cp = ch.codePointAt(0) ?? 0;

    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    const block = findBlock(cp);
    if (!block) {
      tiles.push({
        cluster: ch,
        base: ch,
        baseRoman: ch,
        roman: ch,
        tip: /[a-zA-Z]/.test(ch) ? 'Latin letter' : 'Punctuation / symbol',
        isPunctuation: !/[a-zA-Z0-9]/.test(ch),
      });
      i++;
      continue;
    }

    const off = cp - block.start;
    const entry = lookupOffset(block.start, off);

    // Independent vowel start
    if (entry?.kind === 'vowel') {
      let cluster = ch;
      let roman = entry.rom;
      let matra: string | undefined;
      let matraRoman: string | undefined;
      if (i + 1 < chars.length) {
        const nextCp = chars[i + 1].codePointAt(0) ?? 0;
        const nextOff = nextCp - block.start;
        if (lookupOffset(block.start, nextOff)?.kind === 'sign') {
          cluster += chars[i + 1];
          matra = chars[i + 1];
          matraRoman = lookupOffset(block.start, nextOff)!.rom;
          roman += matraRoman;
          i++;
        }
      }
      tiles.push({
        cluster,
        base: ch,
        baseRoman: entry.rom,
        matra,
        matraRoman,
        roman,
        tip: `Standalone vowel "${entry.rom}" (${entry.hint})`,
      });
      i++;
      continue;
    }

    // Consonant cluster (handles virama conjuncts like स्का, त्र, ಕ್ಕ!)
    if (entry?.kind === 'cons') {
      let cluster = ch;
      const consParts: string[] = [ch];
      const consRomans: string[] = [entry.rom];
      let killedByVirama = false;

      while (i + 1 < chars.length) {
        const nextCh = chars[i + 1];
        const nextOff = (nextCh.codePointAt(0) ?? 0) - block.start;
        if (nextOff === 0x3c) {
          // nukta dot modifier
          cluster += nextCh;
          i++;
          continue;
        }
        if (nextOff === 0x4d) {
          cluster += nextCh;
          i++;
          const afterCh = chars[i + 1];
          const afterOff = afterCh ? (afterCh.codePointAt(0) ?? 0) - block.start : -1;
          if (afterCh && lookupOffset(block.start, afterOff)?.kind === 'cons') {
            cluster += afterCh;
            consParts.push(afterCh);
            consRomans.push(lookupOffset(block.start, afterOff)!.rom);
            i++;
            continue;
          }
          killedByVirama = true;
          break;
        }
        break;
      }

      let matra: string | undefined;
      let matraRoman: string | undefined;
      let trailingSign = '';
      if (!killedByVirama && i + 1 < chars.length) {
        const nextCh = chars[i + 1];
        const nextOff = (nextCh.codePointAt(0) ?? 0) - block.start;
        const mEntry = lookupOffset(block.start, nextOff);
        if (mEntry?.kind === 'matra') {
          cluster += nextCh;
          matra = nextCh;
          matraRoman = mEntry.rom;
          i++;
        }
      }
      if (i + 1 < chars.length) {
        const nextCh = chars[i + 1];
        const nextOff = (nextCh.codePointAt(0) ?? 0) - block.start;
        const sEntry = lookupOffset(block.start, nextOff);
        if (sEntry?.kind === 'sign') {
          cluster += nextCh;
          trailingSign = sEntry.rom;
          i++;
        }
      }

      const stem = consRomans.join('');
      const roman = killedByVirama
        ? `${stem}${trailingSign}`
        : `${stem}${matraRoman ?? 'a'}${trailingSign}`;

      const conjunctNote =
        consParts.length > 1
          ? `Blends ${consParts.join(' + ')} → "${stem}"`
          : undefined;

      const tip = killedByVirama
        ? `Halant stops the default "a" → pure "${roman}"`
        : matra
          ? `"${stem}" + vowel sign ${matra} ("${matraRoman}") → "${roman}"`
          : conjunctNote
            ? `${conjunctNote} with default "a"`
            : `"${entry.rom}" (${entry.hint}) + default "a"`;

      tiles.push({
        cluster,
        base: consParts.join(String.fromCodePoint(block.start + 0x4d)),
        baseRoman: stem,
        matra,
        matraRoman,
        conjunctNote,
        roman,
        tip,
      });
      i++;
      continue;
    }

    // Standalone sign or unknown block char
    tiles.push({
      cluster: ch,
      base: ch,
      baseRoman: entry?.rom ?? '',
      roman: entry?.rom ?? ch,
      tip: entry?.hint ?? `${block.name} mark`,
    });
    i++;
  }

  return tiles;
}

/** Combine a consonant + vowel matra into its Barakhadi syllable + phonetic. */
export function combineBarakhadi(
  consonant: ScriptGlyph,
  matra: ScriptGlyph,
): { syllable: string; roman: string; formula: string } {
  const stem = consonant.roman.replace(/a$/, '');
  const roman = `${stem}${matra.roman}`;
  const syllable = `${consonant.char}${matra.char}`;
  const formula = matra.char
    ? `${consonant.char} + ${matra.char} → ${syllable} (${roman})`
    : `${consonant.char} (default vowel) → ${syllable} (${roman})`;
  return { syllable, roman, formula };
}

/** Word-by-word tokens pairing native words with Akshara tiles & route gloss. */
export function wordBreakdownForPhrase(phrase: Phrase): Array<{
  word: string;
  tiles: AksharaTile[];
  roman: string;
}> {
  const words = phrase.native
    .split(/\s+/)
    .map((w) => w.replace(/[।,.!?"'()]+$/g, '').trim())
    .filter(Boolean);
  return words.map((word) => {
    const tiles = splitAksharas(word);
    return {
      word,
      tiles,
      roman: tiles.filter((t) => !t.isPunctuation).map((t) => t.roman).join('-'),
    };
  });
}

export interface AksharaQuizQuestion {
  promptNative: string;
  promptHint: string;
  correctRoman: string;
  options: string[];
  revealTip: string;
}

/** Build a crisp 5-question Akshara-to-ABCD conversion quiz from a script pack + route! */
export function buildAksharaQuiz(pack: ScriptPack, route?: RoutePack): AksharaQuizQuestion[] {
  const pool: Array<{ char: string; roman: string; tip: string }> = [
    ...pack.consonants.slice(0, 12).map((c) => ({ char: c.char, roman: c.roman, tip: c.hint })),
    ...pack.vowels.slice(0, 6).map((v) => ({ char: v.char, roman: v.roman, tip: v.hint })),
    ...pack.starterWords.slice(0, 4).map((w) => ({ char: w.native, roman: w.roman, tip: w.meaning })),
  ];
  // Add a Barakhadi combo!
  if (pack.consonants[0] && pack.matras[1]) {
    const combo = combineBarakhadi(pack.consonants[0], pack.matras[1]);
    pool.push({ char: combo.syllable, roman: combo.roman, tip: combo.formula });
  }
  if (pack.consonants[4] && pack.matras[3]) {
    const combo = combineBarakhadi(pack.consonants[4], pack.matras[3]);
    pool.push({ char: combo.syllable, roman: combo.roman, tip: combo.formula });
  }
  if (route?.foods?.[0]) {
    const f = route.foods[0];
    pool.push({ char: f.native, roman: f.name, tip: `Train snack: ${f.name}` });
  }

  const pickStart = Math.abs((route?.id ?? pack.id).length * 3) % Math.max(1, pool.length - 5);
  const selected = [
    pack.consonants[0],
    pack.consonants[4] ?? pack.consonants[1],
    pack.vowels[1] ?? pack.vowels[0],
  ].filter(Boolean).map((g) => ({ char: g.char, roman: g.roman, tip: g.hint }));

  if (pack.consonants[0] && pack.matras[1]) {
    const b1 = combineBarakhadi(pack.consonants[0], pack.matras[1]);
    selected.push({ char: b1.syllable, roman: b1.roman, tip: b1.formula });
  }
  if (pack.starterWords[1]) {
    selected.push({ char: pack.starterWords[1].native, roman: pack.starterWords[1].roman, tip: pack.starterWords[1].meaning });
  } else if (pool[pickStart]) {
    selected.push(pool[pickStart]);
  }

  const allRomans = Array.from(new Set(pool.map((x) => x.roman)));

  return selected.slice(0, 5).map((q, idx) => {
    const distractors: string[] = [];
    for (let k = 1; k < allRomans.length && distractors.length < 3; k++) {
      const cand = allRomans[(idx * 5 + k * 3) % allRomans.length];
      if (cand !== q.roman && !distractors.includes(cand)) {
        distractors.push(cand);
      }
    }
    const rawOpts = [q.roman, ...distractors];
    const shift = idx % rawOpts.length;
    const options = [...rawOpts.slice(shift), ...rawOpts.slice(0, shift)];
    return {
      promptNative: q.char,
      promptHint: q.char.length > 2 ? 'Decode this word into English sound!' : `Convert this ${pack.scriptName} akshara to ABCD sound!`,
      correctRoman: q.roman,
      options,
      revealTip: q.tip,
    };
  });
}

/* -------------------------------------------------------------------------- */
/*  V5 ADDITIONS: 11-Language Cross-Script Root Bridges & Shabd Forge Puzzles */
/* -------------------------------------------------------------------------- */

export interface CrossScriptEntry {
  native: string;
  roman: string;
  note?: string;
}

export interface CrossScriptBridge {
  id: string;
  concept: string;
  icon: string;
  /** Short insight highlighting shared sound/root DNA across India. */
  familyNote: string;
  scripts: Record<ScriptId, CrossScriptEntry>;
}

/** 10 high-value everyday train concepts across ALL 11 languages (incl. Assamese!). */
export const CROSS_SCRIPT_BRIDGES: CrossScriptBridge[] = [
  {
    id: 'hello',
    concept: 'Hello',
    icon: '🙏',
    familyNote: '10 of 11 share Sanskrit namas-kāra/te ("I bow to you"), while Tamil shines with ancient Dravidian vaṇakkam!',
    scripts: {
      hi: { native: 'नमस्ते', roman: 'na-ma-ste' },
      mr: { native: 'नमस्कार', roman: 'na-ma-skaa-r' },
      kn: { native: 'ನಮಸ್ಕಾರ', roman: 'na-ma-skaa-ra' },
      ta: { native: 'வணக்கம்', roman: 'va-na-kka-m', note: 'Dravidian classic' },
      te: { native: 'నమస్కారం', roman: 'na-ma-skaa-ra-m' },
      ml: { native: 'നമസ്കാരം', roman: 'na-ma-skaa-ra-m' },
      bn: { native: 'নমস্কার', roman: 'na-ma-skaa-r' },
      gu: { native: 'નમસ્તે', roman: 'na-ma-ste', note: 'No top bar!' },
      pa: { native: 'ਨਮਸਤੇ', roman: 'na-ma-ste', note: 'Also Sat Sri Akal!' },
      od: { native: 'ନମସ୍କାର', roman: 'na-ma-skaa-r' },
      as: { native: 'নমস্কাৰ', roman: 'na-ma-skaa-r', note: 'Uses Assamese ৰ!' },
    },
  },
  {
    id: 'tea',
    concept: 'Tea (Chai)',
    icon: '🍵',
    familyNote: 'One Silk-Road sound ("chá") unites every railway platform from Amritsar to Upper Assam!',
    scripts: {
      hi: { native: 'चाय', roman: 'chaa-y' },
      mr: { native: 'चहा', roman: 'cha-haa' },
      kn: { native: 'ಚಹಾ', roman: 'cha-haa' },
      ta: { native: 'தேநீர்', roman: 'the-nee-r', note: 'Lit. tea-water' },
      te: { native: 'చాయ్', roman: 'chaa-y' },
      ml: { native: 'ചായ', roman: 'chaa-ya' },
      bn: { native: 'চা', roman: 'chaa' },
      gu: { native: 'ચા', roman: 'chaa' },
      pa: { native: 'ਚਾਹ', roman: 'chaa-h' },
      od: { native: 'ଚା', roman: 'chaa' },
      as: { native: 'চাহ', roman: 'saa-h', note: 'চ sounds soft "s"!' },
    },
  },
  {
    id: 'water',
    concept: 'Water',
    icon: '💧',
    familyNote: 'Three river families: pānī (North/West/Odisha/Assam), jol (Bengal), and nīr / veḷḷam (South India)!',
    scripts: {
      hi: { native: 'पानी', roman: 'paa-nee' },
      mr: { native: 'पाणी', roman: 'paa-nee', note: 'Retroflex ण' },
      kn: { native: 'ನೀರು', roman: 'nee-ru' },
      ta: { native: 'தண்ணீர்', roman: 'tha-nnee-r' },
      te: { native: 'నీళ్ళు', roman: 'nee-llu' },
      ml: { native: 'വെള്ളം', roman: 've-lla-m' },
      bn: { native: 'জল', roman: 'ja-l' },
      gu: { native: 'પાણી', roman: 'paa-nee' },
      pa: { native: 'ਪਾਣੀ', roman: 'paa-nee' },
      od: { native: 'ପାଣି', roman: 'paa-nee' },
      as: { native: 'পানী', roman: 'paa-nee' },
    },
  },
  {
    id: 'hot',
    concept: 'Hot / Warm',
    icon: '🔥',
    familyNote: '7 languages share "garam", while Tamil & Malayalam share Dravidian sūḍu / chūḍu!',
    scripts: {
      hi: { native: 'गरम', roman: 'ga-ra-m' },
      mr: { native: 'गरम', roman: 'ga-ra-m' },
      kn: { native: 'ಬಿಸಿ', roman: 'bi-si' },
      ta: { native: 'சூடு', roman: 'soo-du' },
      te: { native: 'వేడి', roman: 've-di' },
      ml: { native: 'ചൂട്', roman: 'choo-du' },
      bn: { native: 'গরম', roman: 'ga-ra-m' },
      gu: { native: 'ગરમ', roman: 'ga-ra-m' },
      pa: { native: 'ਗਰਮ', roman: 'ga-ra-m' },
      od: { native: 'ଗରମ', roman: 'ga-ra-m' },
      as: { native: 'গৰম', roman: 'ga-ra-m', note: 'Uses Assamese ৰ!' },
    },
  },
  {
    id: 'friend',
    concept: 'Friend',
    icon: '🤝',
    familyNote: 'Three golden roots: dost (Hindi/Punjabi), mitra (Marathi/Gujarati/Telugu), and bandhu (Bengal/Odisha/Assam)!',
    scripts: {
      hi: { native: 'दोस्त', roman: 'do-st' },
      mr: { native: 'मित्र', roman: 'mi-tra' },
      kn: { native: 'ಸ್ನೇಹಿತ', roman: 'sne-hi-ta' },
      ta: { native: 'நண்பன்', roman: 'na-n-ba-n' },
      te: { native: 'మిత్రుడు', roman: 'mi-tru-du' },
      ml: { native: 'കൂട്ടുകാരൻ', roman: 'koo-ttu-kaa-ran' },
      bn: { native: 'বন্ধু', roman: 'ba-n-dhu' },
      gu: { native: 'મિત્ર', roman: 'mi-tra' },
      pa: { native: 'ਦੋਸਤ', roman: 'do-st' },
      od: { native: 'ବନ୍ଧୁ', roman: 'ba-n-dhu' },
      as: { native: 'বন্ধু', roman: 'ba-n-dhu', note: 'Eastern bondhu!' },
    },
  },
  {
    id: 'thanks',
    concept: 'Thank You',
    icon: '🌟',
    familyNote: 'Dhanyavād bridges 8 languages (with ব→b in the East), while Tamil & Malayalam share nanri / nandi!',
    scripts: {
      hi: { native: 'धन्यवाद', roman: 'dha-nya-vaa-d' },
      mr: { native: 'धन्यवाद', roman: 'dha-nya-vaa-d' },
      kn: { native: 'ಧನ್ಯವಾದ', roman: 'dha-nya-vaa-da' },
      ta: { native: 'நன்றி', roman: 'na-n-ri' },
      te: { native: 'ధన్యవాదాలు', roman: 'dha-nya-vaa-daa-lu' },
      ml: { native: 'നന്ദി', roman: 'na-n-di' },
      bn: { native: 'ধন্যবাদ', roman: 'dha-nya-baa-d' },
      gu: { native: 'આભાર', roman: 'aa-bhaa-r', note: 'Gracious classic' },
      pa: { native: 'ਧੰਨਵਾਦ', roman: 'dha-n-vaa-d' },
      od: { native: 'ଧନ୍ୟବାଦ', roman: 'dha-nya-baa-d' },
      as: { native: 'ধন্যবাদ', roman: 'dha-nya-baa-d', note: 'ব sounds like "b"!' },
    },
  },
  {
    id: 'ticket',
    concept: 'Ticket',
    icon: '🎫',
    familyNote: 'One railway word dressed in 11 distinct scripts — compare how every region shapes "ṭa", "ka", and "i"!',
    scripts: {
      hi: { native: 'टिकट', roman: 'ti-ka-t' },
      mr: { native: 'तिकीट', roman: 'ti-kee-t' },
      kn: { native: 'ಟಿಕೆಟ್', roman: 'ti-ke-t' },
      ta: { native: 'டிக்கெட்', roman: 'ti-kke-t' },
      te: { native: 'టికెట్', roman: 'ti-ke-t' },
      ml: { native: 'ടിക്കറ്റ്', roman: 'ti-kka-tt' },
      bn: { native: 'টিকিট', roman: 'ti-ki-t' },
      gu: { native: 'ટિકિટ', roman: 'ti-ki-t' },
      pa: { native: 'ਟਿਕਟ', roman: 'ti-ka-t' },
      od: { native: 'ଟିକେଟ', roman: 'ti-ke-t' },
      as: { native: 'টিকিট', roman: 'ti-ki-t' },
    },
  },
  {
    id: 'food',
    concept: 'Food / Meal',
    icon: '🍱',
    familyNote: 'Watch khā- link Hindi, Punjabi, Bengali, Odia & Assamese, while jēv / jam links Marathi & Gujarati!',
    scripts: {
      hi: { native: 'खाना', roman: 'khaa-naa' },
      mr: { native: 'जेवण', roman: 'je-va-n' },
      kn: { native: 'ಊಟ', roman: 'oo-ta' },
      ta: { native: 'சாப்பாடு', roman: 'saa-ppaa-du' },
      te: { native: 'భోజనం', roman: 'bho-ja-na-m' },
      ml: { native: 'ഭക്ഷണം', roman: 'bha-ksha-na-m' },
      bn: { native: 'খাবার', roman: 'khaa-baa-r' },
      gu: { native: 'જમવાનું', roman: 'ja-m-vaa-noo' },
      pa: { native: 'ਖਾਣਾ', roman: 'khaa-naa' },
      od: { native: 'ଖାଇବା', roman: 'khaa-i-baa' },
      as: { native: 'খাদ্য', roman: 'khaa-dya', note: 'Also bhaat / khowa!' },
    },
  },
  {
    id: 'good',
    concept: 'Good / Awesome',
    icon: '✨',
    familyNote: 'Spot the East-India trio (ভালো / ଭଲ / ভাল) and South India’s sweet nallā / nallath!',
    scripts: {
      hi: { native: 'अच्छा', roman: 'a-chhaa' },
      mr: { native: 'छान', roman: 'chhaa-n' },
      kn: { native: 'ಚೆನ್ನಾಗಿದೆ', roman: 'che-nnaa-gi-de' },
      ta: { native: 'நல்லா', roman: 'na-llaa' },
      te: { native: 'బాగుంది', roman: 'baa-gu-ndi' },
      ml: { native: 'നല്ലത്', roman: 'na-lla-th' },
      bn: { native: 'ভালো', roman: 'bhaa-lo' },
      gu: { native: 'સરસ', roman: 'sa-ra-s' },
      pa: { native: 'ਵਧੀਆ', roman: 'va-dhee-aa' },
      od: { native: 'ଭଲ', roman: 'bha-la' },
      as: { native: 'ভাল', roman: 'bhaa-l', note: 'Twin of Bengali bhalo!' },
    },
  },
  {
    id: 'come',
    concept: 'Come!',
    icon: '👋',
    familyNote: 'Welcoming ā- opens doors across North/West/East (āiye, āvo, āo, āsun, āhak), mirrored by banni / vāṅga / varū / raṇḍi in the South!',
    scripts: {
      hi: { native: 'आइए', roman: 'aa-i-ye' },
      mr: { native: 'या', roman: 'yaa' },
      kn: { native: 'ಬನ್ನಿ', roman: 'ba-nni' },
      ta: { native: 'வாங்க', roman: 'vaa-nga' },
      te: { native: 'రండి', roman: 'ra-ndi' },
      ml: { native: 'വരൂ', roman: 'va-roo' },
      bn: { native: 'আসুন', roman: 'aa-su-n' },
      gu: { native: 'આવો', roman: 'aa-vo' },
      pa: { native: 'ਆਓ', roman: 'aa-o' },
      od: { native: 'ଆସନ୍ତୁ', roman: 'aa-sa-ntu' },
      as: { native: 'আহক', roman: 'aa-ha-k', note: 'Warm Assamese welcome!' },
    },
  },
];

export interface ShabdForgePuzzle {
  id: string;
  scriptKey: string;
  lang: ScriptLangCode;
  targetNative: string;
  targetPhonetic: string;
  meaningEn: string;
  hint: string;
  /** Exact ordered Akshara tiles (produced deterministically via `splitAksharas`). */
  answerTiles: string[];
  /** Two genuine same-script decoy tiles not present in `answerTiles`. */
  distractorTiles: [string, string];
  /** Deterministically scrambled union of `answerTiles` + `distractorTiles`. */
  poolTiles: string[];
}

type ForgeSeed = [native: string, phonetic: string, meaningEn: string, hint: string, d1: string, d2: string];

function scrambleTiles(items: string[], seedStr: string): string[] {
  const out = [...items];
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let i = out.length - 1; i > 0; i--) {
    hash ^= i * 37;
    hash = Math.imul(hash, 16777619);
    const j = Math.abs(hash) % (i + 1);
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  // Guarantee pool never starts identically to answerTiles order.
  if (out.slice(0, items.length - 2).every((t, i) => t === items[i]) && out.length >= 2) {
    const tmp = out[0];
    out[0] = out[out.length - 1];
    out[out.length - 1] = tmp;
  }
  return out;
}

function makeForgeList(scriptKey: string, lang: ScriptLangCode, seeds: ForgeSeed[]): ShabdForgePuzzle[] {
  return seeds.map(([targetNative, targetPhonetic, meaningEn, hint, d1, d2], idx) => {
    const answerTiles = splitAksharas(targetNative).map((t) => t.cluster);
    const distractorTiles: [string, string] = [d1, d2];
    const poolTiles = scrambleTiles([...answerTiles, d1, d2], `${scriptKey}:${idx}:${targetNative}`);
    return {
      id: `${scriptKey}_forge_${idx + 1}`,
      scriptKey,
      lang,
      targetNative,
      targetPhonetic,
      meaningEn,
      hint,
      answerTiles,
      distractorTiles,
      poolTiles,
    };
  });
}

/** 10 hands-on syllable-tile builder puzzles for EVERY ONE of all 11 languages (110 puzzles!). */
export const SHABD_FORGE_PUZZLES: Record<string, ShabdForgePuzzle[]> = {
  hindi: makeForgeList('hindi', 'hi-IN', [
    ['चाय', 'chaa-y', 'Tea', 'First tile adds the long ा bar!', 'मा', 'रो'],
    ['पानी', 'paa-nee', 'Water', 'Short/long vowel difference: पा + नी', 'का', 'तु'],
    ['गरम', 'ga-ra-m', 'Hot / Warm', 'Three crisp plain letters!', 'प', 'ल'],
    ['दोस्त', 'do-st', 'Friend', 'स्त blends स + ् + त together', 'ने', 'भा'],
    ['टिकट', 'ti-ka-t', 'Ticket', 'ि wraps left of ट', 'पे', 'लू'],
    ['समोसा', 'sa-mo-saa', 'Samosa', 'म + ो builds "mo" in the middle!', 'की', 'र'],
    ['नमस्ते', 'na-ma-ste', 'Hello', 'End with the conjunct स्ते', 'बा', 'जो'],
    ['अच्छा', 'a-chhaa', 'Good / Nice', 'Start with standalone vowel अ', 'इ', 'पा'],
    ['खाना', 'khaa-naa', 'Food / Meal', 'Both tiles carry the long ा bar', 'गे', 'सू'],
    ['धन्यवाद', 'dha-nya-vaa-d', 'Thank you', 'Blend न्य in the second slot!', 'पि', 'रो'],
  ]),
  marathi: makeForgeList('marathi', 'mr-IN', [
    ['चहा', 'cha-haa', 'Tea (chai)', 'Plain च + long हा', 'मो', 'की'],
    ['पाणी', 'paa-nee', 'Water', 'Spot Marathi retroflex णी!', 'स', 'ते'],
    ['छान', 'chhaa-n', 'Lovely / Good', 'Long ा on छा + plain न', 'प', 'रे'],
    ['मित्र', 'mi-tra', 'Friend', 'त्र is a त + ् + र conjunct', 'का', 'हो'],
    ['वडापाव', 'va-daa-paa-v', 'Vada pav', 'Build vada first, then paav!', 'की', 'सु'],
    ['तिकीट', 'ti-kee-t', 'Ticket', 'ि wraps left, ी wraps right!', 'बो', 'रा'],
    ['जेवण', 'je-va-n', 'Meal / Dinner', 'Notice retroflex ण at the end', 'का', 'ती'],
    ['नमस्कार', 'na-ma-skaa-r', 'Hello', 'स्का blends स + क + ा', 'दु', 'पो'],
    ['गरम', 'ga-ra-m', 'Hot', 'Three plain Devanagari consonants', 'फ', 'ले'],
    ['आभार', 'aa-bhaa-r', 'Gratitude', 'Starts with independent vowel आ', 'ई', 'ने'],
  ]),
  kannada: makeForgeList('kannada', 'kn-IN', [
    ['ಚಹಾ', 'cha-haa', 'Tea', 'Pair ಚ with long ಹಾ!', 'ಕು', 'ಮೊ'],
    ['ಬಿಸಿ', 'bi-si', 'Hot / Warm', 'Two short "i" vowel curls!', 'ರಾ', 'ನೆ'],
    ['ಕಾಫಿ', 'kaa-phi', 'Coffee', 'Long ಕಾ followed by short ಫಿ', 'ತ', 'ಮು'],
    ['ಬೇಕು', 'be-ku', 'Want / Need', 'Long "e" curl makes ಬೇ!', 'ಸಾ', 'ರಿ'],
    ['ಬನ್ನಿ', 'ba-nni', 'Please come', 'Double ನ್ನಿ gives crisp bounce', 'ಪೊ', 'ಳ'],
    ['ನೀರು', 'nee-ru', 'Water', 'Long ನೀ + curled ರು', 'ಕಾ', 'ಚೆ'],
    ['ಊಟ', 'oo-ta', 'Meal / Lunch', 'Starts with standalone long ಊ!', 'ಅ', 'ಸಿ'],
    ['ನಮಸ್ಕಾರ', 'na-ma-skaa-ra', 'Hello', 'Remember the conjunct ಸ್ಕಾ!', 'ಪೆ', 'ಧು'],
    ['ಧನ್ಯವಾದ', 'dha-nya-vaa-da', 'Thank you', 'Place ನ್ಯ right after ಧ', 'ಸಿ', 'ಪ'],
    ['ಟಿಕೆಟ್', 'ti-ke-t', 'Ticket', 'Ends with vowelless halant ಟ್', 'ನಾ', 'ಮೊ'],
  ]),
  tamil: makeForgeList('tamil', 'ta-IN', [
    ['சூடு', 'soo-du', 'Hot', 'Long ū curl on சூ + டு', 'கா', 'நி'],
    ['காபி', 'kaa-pi', 'Coffee', 'Long கா + short பி', 'மெ', 'து'],
    ['நன்றி', 'na-n-ri', 'Thank you', 'Middle ன் holds pure "n"', 'சு', 'பா'],
    ['வாங்க', 'vaa-nga', 'Please come', 'Open with long வா!', 'தி', 'பொ'],
    ['தண்ணீர்', 'tha-nnee-r', 'Water', 'Spot double-n ண்ணீ!', 'க', 'மோ'],
    ['டிக்கெட்', 'ti-kke-t', 'Ticket', 'Doubled kk sound needs க்!', 'பா', 'நு'],
    ['நல்லா', 'na-llaa', 'Good / Well', 'Double l builds warmth!', 'சி', 'வே'],
    ['வணக்கம்', 'va-na-kka-m', 'Hello', 'Classic Dravidian greeting!', 'து', 'ப'],
    ['தேநீர்', 'the-nee-r', 'Tea', 'Literally tea-water!', 'கா', 'மு'],
    ['நண்பன்', 'na-n-ba-n', 'Friend', 'Ends in crisp pure ன்', 'லொ', 'டி'],
  ]),
  telugu: makeForgeList('telugu', 'te-IN', [
    ['వేడి', 've-di', 'Hot', 'First tile carries long "e" వే', 'ము', 'కా'],
    ['చాయ్', 'chaa-y', 'Tea', 'End with halant య్ for crisp "y"', 'రో', 'ను'],
    ['రండి', 'ra-ndi', 'Please come', 'Nasal dot ం joins the first tile!', 'పా', 'సు'],
    ['నీళ్ళు', 'nee-llu', 'Water', 'Long నీ + retroflex double ళ్ళు', 'కా', 'తె'],
    ['టికెట్', 'ti-ke-t', 'Ticket', 'Crisp end with vowelless ట్', 'న', 'ము'],
    ['భోజనం', 'bho-ja-na-m', 'Meal', 'Opens with aspirated భో', 'పీ', 'కు'],
    ['బాగుంది', 'baa-gu-ndi', 'It is good', 'Middle nasal ం joins గుం', 'నే', 'ల'],
    ['మిత్రుడు', 'mi-tru-du', 'Friend', 'Shared Sanskrit mitra root!', 'పా', 'చో'],
    ['నమస్కారం', 'na-ma-skaa-ra-m', 'Hello', 'Place conjunct స్కా in slot 3', 'టి', 'దు'],
    ['ధన్యవాదాలు', 'dha-nya-vaa-daa-lu', 'Thank you', 'Ends with polite plural లు', 'పో', 'చ'],
  ]),
  malayalam: makeForgeList('malayalam', 'ml-IN', [
    ['ചായ', 'chaa-ya', 'Tea', 'Long ചാ + gentle യ', 'കു', 'നോ'],
    ['ചൂട്', 'choo-du', 'Hot', 'Rounded long-u curl on ചൂ', 'പാ', 'നി'],
    ['നന്ദി', 'na-n-di', 'Thank you', 'Classic crisp two-tile thanks!', 'കോ', 'മു'],
    ['വരൂ', 'va-roo', 'Please come', 'Inviting long ൂ on രൂ', 'തി', 'പ'],
    ['വെള്ളം', 've-lla-m', 'Water', 'Twin ള്ള makes smooth "ll"', 'കു', 'ന'],
    ['സുഖം', 'su-kha-m', 'Well / Fine', 'Ask sukham-aano with this!', 'തി', 'പോ'],
    ['നല്ലത്', 'na-lla-th', 'Good', 'Middle double ല്ല makes "lla"', 'കാ', 'ചു'],
    ['ടിക്കറ്റ്', 'ti-kka-tt', 'Ticket', 'Twin consonant endings!', 'പോ', 'മ'],
    ['നമസ്കാരം', 'na-ma-skaa-ra-m', 'Hello', 'Spot conjunct സ്കാ in the center', 'ജു', 'തേ'],
    ['ഭക്ഷണം', 'bha-ksha-na-m', 'Meal / Food', 'Classic ksh conjunct ക്ഷ!', 'നീ', 'പു'],
  ]),
  bengali: makeForgeList('bengali', 'bn-IN', [
    ['জল', 'ja-l', 'Water', 'In Bengal, water is crisp jol!', 'পা', 'মো'],
    ['গরম', 'ga-ra-m', 'Hot', 'Three plain rounded letters', 'তু', 'বি'],
    ['ভালো', 'bhaa-lo', 'Good / Well', 'Opens with long ভা + লো', 'পি', 'স'],
    ['বন্ধু', 'ba-n-dhu', 'Friend', 'Ends with aspirated ধু', 'তা', 'রো'],
    ['আসুন', 'aa-su-n', 'Please come', 'Starts with independent vowel আ', 'ঈ', 'কি'],
    ['টিকিট', 'ti-ki-t', 'Ticket', 'Two short "i" hooks wrap left', 'মা', 'রো'],
    ['খাবার', 'khaa-baa-r', 'Food / Meal', 'Starts with long খা', 'চো', 'নি'],
    ['নমস্কার', 'na-ma-skaa-r', 'Hello', 'Notice Bengali র at the end', 'তি', 'পু'],
    ['ধন্যবাদ', 'dha-nya-baa-d', 'Thank you', 'Here ব reads as "b"!', 'চু', 'প'],
    ['তর্ক', 'ta-r-ka', 'Debate (Adda!)', 'Conjunct র্ক gives sharp "rk"', 'পা', 'লো'],
  ]),
  gujarati: makeForgeList('gujarati', 'gu-IN', [
    ['ગરમ', 'ga-ra-m', 'Hot', 'Notice NO top bar (shirorekha)!', 'પા', 'લુ'],
    ['પાણી', 'paa-nee', 'Water', 'Retroflex ણ + long ી', 'ત', 'મો'],
    ['આવો', 'aa-vo', 'Please come', 'Standalone vowel આ opens warmly', 'ઇ', 'ક'],
    ['સરસ', 'sa-ra-s', 'Good / Superb', 'Mirror-symmetric સ around ર!', 'પ', 'ની'],
    ['મિત્ર', 'mi-tra', 'Friend', 'Ends with conjunct ત્ર', 'કો', 'લ'],
    ['આભાર', 'aa-bhaa-r', 'Thank you', 'Gracious Gujarati gratitude!', 'સુ', 'ટે'],
    ['ટિકિટ', 'ti-ki-t', 'Ticket', 'Two short "i" hooks wrap left', 'મા', 'લો'],
    ['નમસ્તે', 'na-ma-ste', 'Hello', 'Ends with conjunct સ્તે', 'જો', 'પા'],
    ['ફાફડા', 'faa-f-daa', 'Fafda snack', 'Long ા signs frame the snack!', 'ની', 'ચો'],
    ['જમવાનું', 'ja-m-vaa-noo', 'Food / Meal', 'Ends with nasalized નું', 'પિ', 'રો'],
  ]),
  punjabi: makeForgeList('punjabi', 'pa-IN', [
    ['ਚਾਹ', 'chaa-h', 'Tea', 'Long ਾ bar gives "chaa"', 'ਪ', 'ਰੋ'],
    ['ਪਾਣੀ', 'paa-nee', 'Water', 'Retroflex ਣੀ wraps right', 'ਕ', 'ਤੇ'],
    ['ਗਰਮ', 'ga-ra-m', 'Hot', 'Three plain Gurmukhi letters', 'ਨ', 'ਬ'],
    ['ਲੱਸੀ', 'la-ssee', 'Lassi', 'Addak stress boosts the "ss"!', 'ਕ', 'ਮੋ'],
    ['ਦੋਸਤ', 'do-st', 'Friend', 'Starts with "do" (ਦ + ੋ)', 'ਮਾ', 'ਲੀ'],
    ['ਟਿਕਟ', 'ti-ka-t', 'Ticket', 'Short "i" sits left of ਟ', 'ਪੇ', 'ਲੂ'],
    ['ਵਧੀਆ', 'va-dhee-aa', 'Awesome / Good', 'Ends with independent ਆ', 'ਚ', 'ਸੋ'],
    ['ਨਮਸਤੇ', 'na-ma-ste', 'Hello', 'Plain Gurmukhi greeting root', 'ਬ', 'ਜੋ'],
    ['ਖਾਣਾ', 'khaa-naa', 'Food / Meal', 'Both tiles carry long ਾ bar!', 'ਸੁ', 'ਪੇ'],
    ['ਧੰਨਵਾਦ', 'dha-n-vaa-d', 'Thank you', 'Opens with nasalized ਧੰ', 'ਚਿ', 'ਰੋ'],
  ]),
  odia: makeForgeList('odia', 'od-IN', [
    ['ପାଣି', 'paa-nee', 'Water', 'Graceful round curves + ଣି!', 'କୁ', 'ମେ'],
    ['ଗରମ', 'ga-ra-m', 'Hot', 'Three plain Odia consonants', 'ପ', 'ଲି'],
    ['ଭଲ', 'bha-la', 'Good / Well', 'Twin of Bengali bhalo!', 'ତ', 'କୁ'],
    ['ବନ୍ଧୁ', 'ba-n-dhu', 'Friend', 'Shared East-India root!', 'ପା', 'ରି'],
    ['ଟିକେଟ', 'ti-ke-t', 'Ticket', 'Place ଟି first, then କେ!', 'ମ', 'ଲୋ'],
    ['ଆସନ୍ତୁ', 'aa-sa-ntu', 'Please come', 'Opens with independent ଆ', 'ଇ', 'ପ'],
    ['ଖାଇବା', 'khaa-i-baa', 'Food / Eat', 'Standalone vowel ଇ in slot 2!', 'ଚ', 'ନୋ'],
    ['ନମସ୍କାର', 'na-ma-skaa-r', 'Hello', 'Spot conjunct ସ୍କା in slot 3', 'ତୁ', 'ବ'],
    ['ଧନ୍ୟବାଦ', 'dha-nya-baa-d', 'Thank you', 'Ends with crisp ଦ', 'ପି', 'ରୋ'],
    ['କଟକ', 'ka-ta-ka', 'Cuttack city', 'Symmetric Odia rail hub!', 'ସ', 'ଲ'],
  ]),
  assamese: makeForgeList('assamese', 'as-IN', [
    ['চাহ', 'saa-h', 'Tea (Assam!)', 'চ softens to "s" in Assamese!', 'প', 'ৰো'],
    ['পানী', 'paa-nee', 'Water', 'Twin of North & West "pānī"', 'ক', 'মু'],
    ['বিহু', 'bi-hu', 'Bihu festival', 'Joyous Assam harvest rhythm!', 'ৰা', 'ন'],
    ['গৰম', 'ga-ra-m', 'Hot', 'Spot unique Assamese ৰ (U+09F0)!', 'ত', 'লি'],
    ['ভাল', 'bhaa-l', 'Good / Well', 'Sibling of Bengali bhalo & Odia bhala!', 'ক', 'পি'],
    ['বন্ধু', 'ba-n-dhu', 'Friend', 'Ends with aspirated ধু', 'তা', 'ৰো'],
    ['আহক', 'aa-ha-k', 'Please come', 'Warm Assamese welcome!', 'ই', 'ন'],
    ['টিকিট', 'ti-ki-t', 'Ticket', 'Two short "i" hooks wrap left', 'মা', 'লো'],
    ['নমস্কাৰ', 'na-ma-skaa-r', 'Hello', 'Ends with Assamese ৰ (ra)!', 'তি', 'প'],
    ['ধন্যবাদ', 'dha-nya-baa-d', 'Thank you', 'ব sounds like "b" while ৱ is "w"!', 'চু', 'প'],
  ]),
};

/** Ergonomic lookup for Shabd Forge puzzles matching any route ID or lang code. */
export function shabdForgeForScript(routeIdOrLang?: string): ShabdForgePuzzle[] {
  const pack = scriptPackForRoute(routeIdOrLang);
  return SHABD_FORGE_PUZZLES[pack.id] ?? SHABD_FORGE_PUZZLES.kannada;
}
