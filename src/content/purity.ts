// Language purity guard — one journey, one target language.
//
// Playtest defect: Tamil leaked into the Kannada journey. Route packs
// themselves are script-pure; leaks enter through shared/fallback content
// (a selector defaulting to another language, a romanized word from the
// wrong tongue in an English gloss). This module is the check every
// journey surface can run: native-script text for route lang X must
// contain no other Indic script, and romanized text must contain no
// signature words of a different target language.
//
// Intentionally multilingual surfaces are exempt BY DESIGN and must not
// be scanned: Khidki windows (6 song languages), D1 meme legends (each
// legend's own tongue), heritage bridge wall, departure-board route
// cards, akshara script packs.

export type IndicScript =
  | 'devanagari' | 'bengali' | 'gurmukhi' | 'gujarati' | 'odia'
  | 'tamil' | 'telugu' | 'kannada' | 'malayalam';

const SCRIPT_RANGES: Record<IndicScript, [number, number]> = {
  devanagari: [0x0900, 0x097f],
  bengali: [0x0980, 0x09ff],
  gurmukhi: [0x0a00, 0x0a7f],
  gujarati: [0x0a80, 0x0aff],
  odia: [0x0b00, 0x0b7f],
  tamil: [0x0b80, 0x0bff],
  telugu: [0x0c00, 0x0c7f],
  kannada: [0x0c80, 0x0cff],
  malayalam: [0x0d00, 0x0d7f],
};

/** Script a route's native text must be written in, by BCP-47 lang. */
export const SCRIPT_FOR_LANG: Record<string, IndicScript> = {
  'hi-IN': 'devanagari',
  'mr-IN': 'devanagari',
  'bn-IN': 'bengali',
  'pa-IN': 'gurmukhi',
  'gu-IN': 'gujarati',
  'od-IN': 'odia',
  'ta-IN': 'tamil',
  'te-IN': 'telugu',
  'kn-IN': 'kannada',
  'ml-IN': 'malayalam',
};

export function scriptsIn(text: string): IndicScript[] {
  const found = new Set<IndicScript>();
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    // Danda punctuation (। ॥) lives in the Devanagari block but is shared
    // sentence punctuation in Bengali/Odia/Punjabi text — not a leak.
    if (cp === 0x0964 || cp === 0x0965) continue;
    for (const [name, [lo, hi]] of Object.entries(SCRIPT_RANGES) as [IndicScript, [number, number]][]) {
      if (cp >= lo && cp <= hi) found.add(name);
    }
  }
  return [...found];
}

/** Indic scripts present in `text` that are not the route lang's own. */
export function foreignScriptsIn(text: string, lang: string): IndicScript[] {
  const own = SCRIPT_FOR_LANG[lang];
  return scriptsIn(text).filter((s) => s !== own);
}

export function isScriptPure(text: string, lang: string): boolean {
  return foreignScriptsIn(text, lang).length === 0;
}

/**
 * Signature romanized words per language — the leak you can read even
 * without the script (e.g. "paatti"/"vanakkam" inside a Kannada gloss).
 * Deliberately short and unambiguous: shared pan-Indian words (anna,
 * chai, ajji, guru, namaskara/namaskaram variants) are excluded.
 */
export const ROMAN_LEXICON: Record<string, string[]> = {
  'ta-IN': ['vanakkam', 'nandri', 'paatti', 'kaapi annan', 'sappadu', 'sāppāḍu', 'romba', 'eppadi', 'machaan', 'neenga', 'vaanga', 'konjam', 'sundal'],
  'kn-IN': ['hēgiddīri', 'hegiddiri', 'dhanyavādagaḷu', 'dhanyavadagalu', 'eṣṭu', 'estu', 'jāsti', 'jasti', 'bisi', 'svalpa', 'swalpa', 'tumba', 'chennāgiddīni'],
  'te-IN': ['namaskāram', 'dhanyavādālu', 'cheppandi', 'entha', 'bagunnara'],
  'ml-IN': ['namaskaaram', 'nanni', 'sughamano', 'ethra'],
  'bn-IN': ['nomoskar', 'dhonnobad', 'kemon', 'bhalo'],
  'mr-IN': ['namaskār', 'dhanyavād', 'kasa aahat', 'kiti'],
  'hi-IN': ['dhanyavaad', 'kaise ho', 'kitna'],
  'pa-IN': ['sat sree akaal', 'dhannvaad', 'kiddan'],
  'gu-IN': ['kem cho', 'ketla'],
  'od-IN': ['namaskaar', 'dhanyabaad', 'kemiti'],
};

/** Signature words of OTHER languages found in romanized/English text. */
export function foreignRomanWordsIn(text: string, lang: string): string[] {
  const hay = text.toLowerCase();
  const hits: string[] = [];
  for (const [otherLang, words] of Object.entries(ROMAN_LEXICON)) {
    if (otherLang === lang) continue;
    // Hindi/Marathi share Devanagari and much vocabulary — not a leak.
    if ((lang === 'hi-IN' && otherLang === 'mr-IN') || (lang === 'mr-IN' && otherLang === 'hi-IN')) continue;
    for (const w of words) {
      if (new RegExp(`(^|[^a-zā-ž])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-zā-ž]|$)`).test(hay)) {
        hits.push(`${w} (${otherLang})`);
      }
    }
  }
  return hits;
}

export interface PurityViolation {
  where: string;
  text: string;
  foreignScripts: IndicScript[];
  foreignRoman: string[];
}

/** Scan a bag of journey strings; returns every impurity found. */
export function purityViolations(
  entries: Iterable<{ where: string; text: string }>,
  lang: string,
): PurityViolation[] {
  const out: PurityViolation[] = [];
  for (const { where, text } of entries) {
    if (!text) continue;
    const foreignScripts = foreignScriptsIn(text, lang);
    const foreignRoman = foreignRomanWordsIn(text, lang);
    if (foreignScripts.length || foreignRoman.length) {
      out.push({ where, text, foreignScripts, foreignRoman });
    }
  }
  return out;
}
