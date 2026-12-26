// Faithful mock Sarvam: same response shapes as the live wrappers, seed
// dialogue instead of network. This is what makes the whole game playable
// and testable with ZERO credits while Aditya withholds the key.
// Mock results are always labelled source:"mock" by the guard — never
// presented as live API output.
import type { LangCode } from '../../shared/contracts.js';

export interface SeedPhrase { native: string; phonetic: string; gloss: string }
export type SeedIntent = 'greet' | 'thank' | 'order' | 'ask-where' | 'numbers' | 'polite' | 'negotiate' | 'time' | 'chat';

type SeedTable = Record<LangCode, Record<'greet' | 'thank' | 'order' | 'ask-where' | 'numbers', SeedPhrase>>;

export const SEED_PHRASES: SeedTable = {
  'kn-IN': {
    greet: { native: 'ನಮಸ್ಕಾರ, ಬನ್ನಿ ಕೂತ್ಕೊಳ್ಳಿ', phonetic: 'namaskāra, banni kūtkolli', gloss: 'Hello, come, please sit' },
    thank: { native: 'ತುಂಬಾ ಧನ್ಯವಾದಗಳು', phonetic: 'tumbā dhanyavādagaḷu', gloss: 'Thank you very much' },
    order: { native: 'ಒಂದು ಚಹಾ ಕೊಡಿ', phonetic: 'ondu cahā koḍi', gloss: 'Please give me one tea' },
    'ask-where': { native: 'ಅದು ಎಲ್ಲಿದೆ?', phonetic: 'adu ellide?', gloss: 'Where is it?' },
    numbers: { native: 'ಇದು ಎಷ್ಟು?', phonetic: 'idu eṣṭu?', gloss: 'How much is this?' },
  },
  'ta-IN': {
    greet: { native: 'வணக்கம், வாங்க உட்காருங்க', phonetic: 'vaṇakkam, vāṅka uṭkāruṅka', gloss: 'Hello, come, please sit' },
    thank: { native: 'ரொம்ப நன்றி', phonetic: 'romba naṉṟi', gloss: 'Thank you very much' },
    order: { native: 'ஒரு டீ கொடுங்கள்', phonetic: 'oru ṭī koṭuṅkaḷ', gloss: 'Please give me one tea' },
    'ask-where': { native: 'அது எங்கே இருக்கிறது?', phonetic: 'atu eṅkē irukkiṟatu?', gloss: 'Where is it?' },
    numbers: { native: 'இது எவ்வளவு?', phonetic: 'itu evvaḷavu?', gloss: 'How much is this?' },
  },
  'mr-IN': {
    greet: { native: 'नमस्कार, या बसा', phonetic: 'namaskār, yā basā', gloss: 'Hello, come, please sit' },
    thank: { native: 'खूप धन्यवाद', phonetic: 'khūp dhanyavād', gloss: 'Thank you very much' },
    order: { native: 'एक चहा द्या', phonetic: 'ek cahā dyā', gloss: 'Please give me one tea' },
    'ask-where': { native: 'ते कुठे आहे?', phonetic: 'te kuṭhe āhe?', gloss: 'Where is it?' },
    numbers: { native: 'हे कितीला?', phonetic: 'he kitīlā?', gloss: 'How much is this?' },
  },
  'bn-IN': {
    greet: { native: 'নমস্কার, আসুন বসুন', phonetic: 'nomoskār, āsun bosun', gloss: 'Hello, come, please sit' },
    thank: { native: 'অনেক ধন্যবাদ', phonetic: 'onek dhonnobād', gloss: 'Thank you very much' },
    order: { native: 'একটা চা দিন', phonetic: 'ekṭā cā din', gloss: 'Please give me one tea' },
    'ask-where': { native: 'ওটা কোথায়?', phonetic: 'oṭā kothāy?', gloss: 'Where is it?' },
    numbers: { native: 'এটা কত?', phonetic: 'eṭā koto?', gloss: 'How much is this?' },
  },
  'ml-IN': {
    greet: { native: 'നമസ്കാരം, വരൂ ഇരിക്കൂ', phonetic: 'namaskāram, varū irikkū', gloss: 'Hello, come, please sit' },
    thank: { native: 'വളരെ നന്ദി', phonetic: 'vaḷare nandi', gloss: 'Thank you very much' },
    order: { native: 'ഒരു ചായ തരൂ', phonetic: 'oru cāya tarū', gloss: 'Please give me one tea' },
    'ask-where': { native: 'അത് എവിടെയാണ്?', phonetic: 'at eviṭeyāṇ?', gloss: 'Where is it?' },
    numbers: { native: 'ഇത് എത്രയാണ്?', phonetic: 'it etrayāṇ?', gloss: 'How much is this?' },
  },
  'te-IN': {
    greet: { native: 'నమస్కారం, రండి కూర్చోండి', phonetic: 'namaskāram, raṇḍi kūrcōṇḍi', gloss: 'Hello, come, please sit' },
    thank: { native: 'చాలా ధన్యవాదాలు', phonetic: 'cālā dhanyavādālu', gloss: 'Thank you very much' },
    order: { native: 'ఒక టీ ఇవ్వండి', phonetic: 'oka ṭī ivvaṇḍi', gloss: 'Please give me one tea' },
    'ask-where': { native: 'అది ఎక్కడ ఉంది?', phonetic: 'adi ekkaḍa undi?', gloss: 'Where is it?' },
    numbers: { native: 'ఇది ఎంత?', phonetic: 'idi enta?', gloss: 'How much is this?' },
  },
  'gu-IN': {
    greet: { native: 'નમસ્તે, આવો બેસો', phonetic: 'namaste, āvo beso', gloss: 'Hello, come, please sit' },
    thank: { native: 'ખૂબ આભાર', phonetic: 'khūb ābhār', gloss: 'Thank you very much' },
    order: { native: 'એક ચા આપો', phonetic: 'ek cā āpo', gloss: 'Please give me one tea' },
    'ask-where': { native: 'એ ક્યાં છે?', phonetic: 'e kyāṁ che?', gloss: 'Where is it?' },
    numbers: { native: 'આ કેટલાનું?', phonetic: 'ā keṭlānuṁ?', gloss: 'How much is this?' },
  },
  'pa-IN': {
    greet: { native: 'ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ, ਆਓ ਬੈਠੋ', phonetic: 'sati srī akāl, āo baiṭho', gloss: 'Hello, come, please sit' },
    thank: { native: 'ਬਹੁਤ ਧੰਨਵਾਦ', phonetic: 'bahut dhannavād', gloss: 'Thank you very much' },
    order: { native: 'ਇੱਕ ਚਾਹ ਦਿਓ', phonetic: 'ikk cāh dio', gloss: 'Please give me one tea' },
    'ask-where': { native: 'ਉਹ ਕਿੱਥੇ ਹੈ?', phonetic: 'uh kitthe hai?', gloss: 'Where is it?' },
    numbers: { native: 'ਇਹ ਕਿੰਨੇ ਦਾ?', phonetic: 'ih kinne dā?', gloss: 'How much is this?' },
  },
  'od-IN': {
    greet: { native: 'ନମସ୍କାର, ଆସନ୍ତୁ ବସନ୍ତୁ', phonetic: 'namaskāra, āsantu basantu', gloss: 'Hello, come, please sit' },
    thank: { native: 'ବହୁତ ଧନ୍ୟବାଦ', phonetic: 'bahuta dhanyabāda', gloss: 'Thank you very much' },
    order: { native: 'ଗୋଟେ ଚା ଦିଅନ୍ତୁ', phonetic: 'goṭe cā diantu', gloss: 'Please give me one tea' },
    'ask-where': { native: 'ସେଟା କେଉଁଠି ଅଛି?', phonetic: 'seṭā keuṁṭhi achi?', gloss: 'Where is it?' },
    numbers: { native: 'ଏଟା କେତେ?', phonetic: 'eṭā kete?', gloss: 'How much is this?' },
  },
  'hi-IN': {
    greet: { native: 'नमस्ते, आइए बैठिए', phonetic: 'namaste, āie baiṭhie', gloss: 'Hello, come, please sit' },
    thank: { native: 'बहुत धन्यवाद', phonetic: 'bahut dhanyavād', gloss: 'Thank you very much' },
    order: { native: 'एक चाय दीजिए', phonetic: 'ek cāy dījie', gloss: 'Please give me one tea' },
    'ask-where': { native: 'वह कहाँ है?', phonetic: 'vah kahāṁ hai?', gloss: 'Where is it?' },
    numbers: { native: 'यह कितने का है?', phonetic: 'yah kitne kā hai?', gloss: 'How much is this?' },
  },
  'en-IN': {
    greet: { native: 'Hello, come, please sit', phonetic: 'hello, come, please sit', gloss: 'Hello, come, please sit' },
    thank: { native: 'Thank you very much', phonetic: 'thank you very much', gloss: 'Thank you very much' },
    order: { native: 'One chai, please', phonetic: 'one chai, please', gloss: 'Please give me one tea' },
    'ask-where': { native: 'Where is it?', phonetic: 'where is it?', gloss: 'Where is it?' },
    numbers: { native: 'How much is this?', phonetic: 'how much is this?', gloss: 'How much is this?' },
  },
};

/** Deterministic FNV-1a hash — stable seed picks, no Math.random in tests. */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
export function pickSeeded<T>(items: readonly T[], seed: string): T {
  return items[hashString(seed) % items.length] as T;
}

/** Warm in-character NPC reply for an intent (zero-guilt: never a buzzer). */
export function seedReply(lang: LangCode, intent: SeedIntent, seed = ''): SeedPhrase {
  const t = SEED_PHRASES[lang] ?? SEED_PHRASES['en-IN'];
  switch (intent) {
    case 'thank': return t.thank;
    case 'order': return t.order;
    case 'ask-where': return t['ask-where'];
    case 'numbers': case 'negotiate': return t.numbers;
    case 'greet': case 'polite': return t.greet;
    default: return pickSeeded([t.greet, t.order, t.thank], `${lang}:${intent}:${seed}`);
  }
}

/** Codemix-flavoured mock transcript: native script + an English sprinkle,
 *  mirroring what Saaras codemix returns for real train speech. */
export function mockTranscript(lang: LangCode, seed = ''): string {
  const t = SEED_PHRASES[lang] ?? SEED_PHRASES['en-IN'];
  return pickSeeded([
    `${t.greet.native.split(',')[0]}, ${t.order.native} please`,
    `${t['ask-where'].native} station close aa?`,
    `${t.numbers.native} last price please`,
  ], `${lang}:${seed}`);
}

/** Tiny valid silent WAV (8 kHz mono, ~0.25 s) as base64 — playable shape
 *  for Bulbul/IVC mock audio so client audio code runs keyless. */
export function mockAudioBase64(): string {
  const sampleRate = 8000, samples = 2000, dataBytes = samples * 2;
  const buf = new ArrayBuffer(44 + dataBytes);
  const v = new DataView(buf);
  const str = (off: number, s: string): void => { for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + dataBytes, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
  v.setUint16(22, 1, true); v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, dataBytes, true);
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 8192)
    bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return typeof btoa === 'function' ? btoa(bin) : Buffer.from(bytes).toString('base64');
}

/** 768 to match live EmbeddingGemma-2 vectors (research B13, receipt:
 *  https://docs.sarvam.ai/api/token-factory/models/embeddinggemma-2) —
 *  mock and live shapes must be contract-identical. */
export const MOCK_EMBEDDING_DIM = 768;
/** Deterministic bag-of-ngrams embedding, L2-normalised. Similar texts
 *  (shared words/chars) get genuinely higher cosine — good enough for the
 *  spaced-repetition director to behave sensibly keyless. */
export function mockEmbedding(text: string, dim = MOCK_EMBEDDING_DIM): number[] {
  const vec = new Array<number>(dim).fill(0);
  const norm = text.toLowerCase().normalize('NFC');
  const grams: string[] = [];
  for (const w of norm.split(/[^\p{L}\p{N}]+/u).filter(Boolean)) {
    grams.push(`w:${w}`);
    for (let i = 0; i + 3 <= w.length; i++) grams.push(`t:${w.slice(i, i + 3)}`);
  }
  for (const g of grams) vec[hashString(g) % dim] = (vec[hashString(g) % dim] ?? 0) + 1;
  const len = Math.hypot(...vec) || 1;
  return vec.map((x) => x / len);
}

/** Keyword intent guess shared by mock Prism + mock 105B (EN + romanised
 *  Indic + native seed words). Live mode replaces this with real Prism. */
export function guessIntent(text: string): SeedIntent {
  const t = ` ${text.toLowerCase()} `;
  const has = (...ws: string[]): boolean => ws.some((w) => t.includes(w));
  if (has('thank', 'धन्यवाद', 'ಧನ್ಯವಾದ', 'நன்றி', 'নന്ദി', 'shukriya', 'dhanyavad', 'nandri', 'dhonnobad')) return 'thank';
  if (has('where', 'kahan', 'kaha', 'elli', 'enge', 'kuthe', 'kothay', 'evide', 'ekkada', 'kyan', 'kitthe', 'कहाँ', 'ಎಲ್ಲಿ', 'எங்கே', 'কোথায়')) return 'ask-where';
  if (has('how much', 'price', 'kitna', 'kitne', 'eshtu', 'evvalavu', 'kiti', 'koto', 'etra', 'enta', 'ketla', 'kinne', 'कितने', 'ಎಷ್ಟು', 'எவ்வளவு', 'কত')) return 'numbers';
  if (has('less', 'discount', 'kam karo', 'bargain', 'last price', 'too much', 'zyada')) return 'negotiate';
  if (has('chai', 'tea', 'coffee', 'vada', 'order', 'give me', 'kodi', 'kodunga', 'dya', 'din', 'taru', 'ivvandi', 'aapo', 'dio', 'दिजिए', 'दीजिए', 'ಕೊಡಿ', 'கொடு')) return 'order';
  if (has('please', 'sorry', 'excuse', 'kripya', 'dayavittu', 'dayavu')) return 'polite';
  if (has('hello', 'hi ', 'namaste', 'namaskar', 'vanakkam', 'sat sri', 'नमस्ते', 'ನಮಸ್ಕಾರ', 'வணக்கம்', 'নমস্কার')) return 'greet';
  if (has('when', 'time', 'kab', 'yavaga', 'eppo', 'kevha', 'kokhon')) return 'time';
  return 'chat';
}
