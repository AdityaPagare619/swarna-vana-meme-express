// Quest evaluation on free-form turns — Swarna Vana Express (Amendment 3).
//
// The player may type or speak anything, in any language / romanised /
// code-mix. This module is the deterministic rubric that turns one such
// turn into quest progress for the three stamps:
//
//   Stamp 1  Hawker Fluency    order + negotiate      (S2 / PC)
//   Stamp 2  Coach Diplomacy   resolve the dilemma    (B2)
//   Stamp 3  TTE / Platform    TTE check anywhere, OR halt-specialty buy
//
// Inputs are Prism-shaped: the referee's intent + politeness (0–1 per the
// frozen contract, or the raw 2–10 Prism score — both accepted) plus the
// raw player text, coach, and clipped/mastered words. The rubric scores
// five dimensions — intent fit, politeness, clipped-word use, register fit
// for the coach, and content specificity — so a turn earns *partial credit*
// for what it did get right instead of a binary pass/fail. Zero guilt: a
// miss costs nothing and always returns a warm, specific next hint.
//
// Anti-gaming: quality (`score`) is judged on the utterance alone, so
// repeating a good line still passes (never punish a retry) — but the
// *credit* it banks (progress + word mastery) is multiplied by novelty.
// An exact or near-duplicate repeat of a prior attempt earns ~nothing new,
// keyword stuffing is capped, and a word already mastered cannot be
// farmed again. Varied attempts accumulate; echoes do not.
//
// Difficulty scales by coach register: A1 (polite/slow) holds the highest
// bar and expects formality, B2 (family) rewards warmth, S2/PC (hawker
// bustle/chaos) forgive bluntness, PLATFORM (60-second rush) rewards
// brevity and lowers the completeness bar.
//
// Pure TypeScript, deterministic: no I/O, no randomness, no Date, no
// mutation of inputs. Same input → same verdict, always.

import type { ChatTurn, CoachId } from '../shared/contracts.js';

// ---------------------------------------------------------------------------
// Vocabulary
// ---------------------------------------------------------------------------

export type QuestStepId = 'order' | 'negotiate' | 'dilemma' | 'tte' | 'halt-buy';
export type StampId = 'hawker-fluency' | 'coach-diplomacy' | 'tte-or-platform';
export type Register = 'formal' | 'familial' | 'bazaar' | 'brisk' | 'neutral';
export type Verdict = 'step-complete' | 'so-close' | 'partial' | 'warm-retry';
export type Dimension = 'intent' | 'politeness' | 'clippedWord' | 'register' | 'specificity';

/** Prism referee signals, as produced by refereeTurn / TurnResponse.prism. */
export interface PrismSignals {
  intent?: string;
  /** 0–1 (contract) or 2–10 (raw Prism score); both are normalised. */
  politeness?: number;
  masteredWord?: string;
  confidence?: number;
}

export interface PriorAttempt {
  text: string;
  step?: QuestStepId;
  clippedWord?: string;
}

export interface QuestEvalInput {
  playerText: string;
  coach: CoachId;
  /** Step being attempted; inferred from questState/coach/intent if omitted. */
  step?: QuestStepId;
  /** Free-form quest context from the client (e.g. "hawker bargain in S2"). */
  questState?: string;
  prism?: PrismSignals;
  /** Convenience aliases if the caller has not nested them under `prism`. */
  intent?: string;
  politeness?: number;
  clippedWords?: readonly string[];
  masteredWords?: readonly string[];
  /** Conversation so far; only player turns count for repeat detection. */
  history?: readonly ChatTurn[];
  /** Earlier attempts at (any) quest step, for anti-gaming novelty. */
  priorAttempts?: readonly (string | PriorAttempt)[];
  /** Route dilemma clue words (tiffin, berth, socket…) that prove listening. */
  clueKeywords?: readonly string[];
  /** Foods / halt specialty names for this route, for specificity. */
  itemKeywords?: readonly string[];
  mode?: 'voice' | 'domino' | 'type';
}

export interface MasteryCredit {
  word: string;
  /** 0–1 bankable mastery credit after novelty / repeat decay. */
  credit: number;
  /** True when this turn should flip the word to brass-gold. */
  newlyMasterable: boolean;
  alreadyMastered: boolean;
  reason: string;
}

export interface QuestEvaluation {
  step: QuestStepId;
  stampId: StampId;
  /** Index into PlayerState.stamps. */
  stampIndex: 0 | 1 | 2;
  /** True when this step alone earns its stamp (Stamp 3's either/or). */
  completesStampAlone: boolean;
  /** Utterance quality 0–1, judged on its own merits. */
  score: number;
  /** Bankable progress 0–1: score × novelty (repeats bank ~nothing). */
  credit: number;
  /** Coach-scaled bar the score had to clear. */
  threshold: number;
  verdict: Verdict;
  stepComplete: boolean;
  coachEligible: boolean;
  dimensions: Record<Dimension, number>;
  weights: Record<Dimension, number>;
  weakestDimension: Dimension;
  intent: { reported: string; normalised: string; fit: number };
  politeness: number;
  /** Coach-scaled minimum politeness to complete this step (0 = none). */
  politenessFloor: number;
  register: { detected: Register; expected: Register; fit: number };
  usedClippedWords: string[];
  mastery: MasteryCredit | null;
  /** 1 = brand-new phrasing, 0 = exact repeat of a prior attempt. */
  novelty: number;
  /** Highest token-set similarity against a prior player attempt. */
  similarity: number;
  antiGaming: { repeat: boolean; keywordStuffing: boolean; flags: string[] };
  /** Stable slug for questSignals.questProgress compatibility. */
  progressSlug: string;
  /** Warm, specific, never-scolding next hint (or the next step's nudge). */
  hint: string;
  nextStep: QuestStepId | null;
  /** Human-readable rubric receipts, strongest first. */
  reasons: string[];
  /** Deterministic fingerprint of the normalised utterance. */
  fingerprint: string;
}

// ---------------------------------------------------------------------------
// Rubric tables
// ---------------------------------------------------------------------------

interface StepRubric {
  stampId: StampId;
  stampIndex: 0 | 1 | 2;
  completesStampAlone: boolean;
  /** Coaches where the step counts; empty = anywhere (TTE). */
  coaches: CoachId[];
  primaryIntents: string[];
  supportingIntents: string[];
  weights: Record<Dimension, number>;
  baseThreshold: number;
  /** Minimum politeness to complete, before coach scaling. 0 = no floor. */
  politenessFloor: number;
  nextStep: QuestStepId | null;
  progressSlug: string;
}

export const QUEST_RUBRICS: Record<QuestStepId, StepRubric> = {
  order: {
    stampId: 'hawker-fluency', stampIndex: 0, completesStampAlone: false,
    coaches: ['S2', 'PC'],
    primaryIntents: ['order'],
    supportingIntents: ['numbers', 'polite', 'greet'],
    weights: { intent: 0.34, politeness: 0.14, clippedWord: 0.18, register: 0.12, specificity: 0.22 },
    baseThreshold: 0.62, politenessFloor: 0,
    nextStep: 'negotiate', progressSlug: 'hawker-order-advanced',
  },
  negotiate: {
    stampId: 'hawker-fluency', stampIndex: 0, completesStampAlone: false,
    coaches: ['S2', 'PC'],
    primaryIntents: ['negotiate'],
    supportingIntents: ['numbers', 'order', 'polite'],
    weights: { intent: 0.34, politeness: 0.16, clippedWord: 0.16, register: 0.14, specificity: 0.20 },
    baseThreshold: 0.62, politenessFloor: 0,
    nextStep: 'dilemma', progressSlug: 'hawker-negotiate-advanced',
  },
  dilemma: {
    stampId: 'coach-diplomacy', stampIndex: 1, completesStampAlone: true,
    coaches: ['B2'],
    primaryIntents: ['polite', 'ask-where', 'chat'],
    supportingIntents: ['greet', 'thank', 'negotiate'],
    weights: { intent: 0.24, politeness: 0.26, clippedWord: 0.16, register: 0.16, specificity: 0.18 },
    baseThreshold: 0.64, politenessFloor: 0.45,
    nextStep: 'tte', progressSlug: 'berth-diplomacy-advanced',
  },
  tte: {
    stampId: 'tte-or-platform', stampIndex: 2, completesStampAlone: true,
    coaches: [],
    primaryIntents: ['polite', 'greet', 'thank'],
    supportingIntents: ['chat', 'ask-where', 'numbers'],
    weights: { intent: 0.26, politeness: 0.24, clippedWord: 0.16, register: 0.14, specificity: 0.20 },
    baseThreshold: 0.62, politenessFloor: 0.40,
    nextStep: null, progressSlug: 'tte-check-advanced',
  },
  'halt-buy': {
    stampId: 'tte-or-platform', stampIndex: 2, completesStampAlone: true,
    coaches: ['PLATFORM'],
    primaryIntents: ['order'],
    supportingIntents: ['numbers', 'polite', 'negotiate'],
    weights: { intent: 0.34, politeness: 0.10, clippedWord: 0.18, register: 0.14, specificity: 0.24 },
    baseThreshold: 0.60, politenessFloor: 0,
    nextStep: null, progressSlug: 'platform-halt-advanced',
  },
};

export interface CoachDifficulty {
  /** Added to the step's base threshold. */
  thresholdDelta: number;
  /** Added to the step's politeness floor. */
  politenessFloorDelta: number;
  expectedRegister: Register;
  /** Registers that also fit this coach well. */
  friendlyRegisters: Register[];
  note: string;
}

/** Difficulty + register expectations per coach (contracts COACHES pace/register). */
export const COACH_DIFFICULTY: Record<CoachId, CoachDifficulty> = {
  A1: {
    thresholdDelta: 0.06, politenessFloorDelta: 0.10,
    expectedRegister: 'formal', friendlyRegisters: ['familial'],
    note: 'A1 2AC is polite and slow — formality is the local language.',
  },
  B2: {
    thresholdDelta: 0.02, politenessFloorDelta: 0.05,
    expectedRegister: 'familial', friendlyRegisters: ['formal'],
    note: 'B2 is family gossip — warmth and kinship words open doors.',
  },
  S2: {
    thresholdDelta: 0, politenessFloorDelta: -0.05,
    expectedRegister: 'bazaar', friendlyRegisters: ['familial', 'brisk'],
    note: 'S2 Sleeper runs on hawker banter — a grin beats grammar.',
  },
  PC: {
    thresholdDelta: -0.02, politenessFloorDelta: -0.05,
    expectedRegister: 'bazaar', friendlyRegisters: ['brisk', 'familial'],
    note: 'The Pantry Car is cheerful chaos — clarity over ceremony.',
  },
  PLATFORM: {
    thresholdDelta: -0.05, politenessFloorDelta: -0.10,
    expectedRegister: 'brisk', friendlyRegisters: ['bazaar'],
    note: 'Sixty-second halt — short, clear, and kind wins.',
  },
};

const STEP_IDS = Object.keys(QUEST_RUBRICS) as QuestStepId[];

// ---------------------------------------------------------------------------
// Text normalisation + lexical evidence (deterministic, multilingual-ish)
// ---------------------------------------------------------------------------

/** Lowercase, fold Latin diacritics, drop punctuation. Indic scripts keep
 *  their vowel signs (only the Latin combining block is stripped). */
export function normaliseText(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokens(text: string): string[] {
  const n = normaliseText(text);
  return n ? n.split(' ') : [];
}

/** FNV-1a fingerprint of the normalised utterance — stable across runs. */
export function fingerprint(text: string): string {
  const n = normaliseText(text);
  let h = 0x811c9dc5;
  for (let i = 0; i < n.length; i++) {
    h ^= n.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `q${h.toString(16).padStart(8, '0')}`;
}

function jaccard(a: readonly string[], b: readonly string[]): number {
  const sa = new Set(a), sb = new Set(b);
  if (sa.size === 0 || sb.size === 0) return 0;
  let inter = 0;
  for (const t of sa) if (sb.has(t)) inter++;
  return inter / (sa.size + sb.size - inter);
}

/** Whole-token/phrase match for Latin needles (so 'ji' does not fire inside
 *  'ajji', nor 'bhai' inside 'bhaiya'); substring for native scripts, where
 *  suffixes attach to the stem. Haystacks are space-padded normalised text. */
function matchNeedle(haystack: string, w: string): boolean {
  return /[^\x00-\x7F]/.test(w) ? haystack.includes(w) : haystack.includes(` ${w} `);
}

const has = (haystack: string, needles: readonly string[]): boolean =>
  needles.some((w) => matchNeedle(haystack, w));

const LEX = {
  food: ['chai', 'tea', 'coffee', 'vada', 'samosa', 'idli', 'dosa', 'biryani', 'roti', 'paratha',
    'pakora', 'biscuit', 'snack', 'tiffin', 'meal', 'thali', 'puri', 'upma', 'poha', 'misal',
    'चाय', 'ಕಾಫಿ', 'டீ', 'চা', 'ചായ', 'టీ', 'ચા', 'ਚਾਹ', 'ଚା', 'चहा'],
  requestVerb: ['give', 'bring', 'want', 'need', 'order', 'kodi', 'kodunga', 'dya', 'dijiye', 'dijie',
    'de do', 'ivvandi', 'aapo', 'dio', 'tara', 'thaa', 'beku', 'venum', 'chaiye', 'hava', 'kavali',
    'दिजिए', 'दीजिए', 'ಕೊಡಿ', 'கொடு', 'দিন', 'തരൂ'],
  priceAsk: ['how much', 'kitna', 'kitne', 'eshtu', 'evvalavu', 'kiti', 'koto', 'enta', 'ketla',
    'kinne', 'etra', 'price', 'rate', 'कितने', 'ಎಷ್ಟು', 'எவ்வளவு', 'কত', 'എത്ര'],
  bargain: ['less', 'discount', 'kam karo', 'kam', 'bargain', 'last price', 'too much', 'zyada',
    'jasti', 'adhigam', 'beshi', 'kuraik', 'kurai', 'swalpa adjust', 'adjust madi', 'adjust karo',
    'thoda kam', 'konjam', 'sasta', 'cheap', 'offer'],
  empathy: ['sorry', 'understand', 'help', 'no worry', 'don t worry', 'parvagilla',
    'paravala', 'kavalai', 'chinta', 'fikar', 'maaf', 'mannich', 'kshamisi', 'excuse', 'please sit',
    'rest', 'tired', 'pain', 'knee', 'माफ़', 'ಕ್ಷಮಿಸಿ', 'மன்னிக்கவும்', 'মাফ'],
  proposal: ['swap', 'exchange', 'share', 'take my', 'my seat', 'my berth', 'lower berth', 'turns',
    'turn by turn', 'five minute', '5 minute', 'both', 'together', 'sit here', 'you sit',
    'badli', 'marchi', 'maath', 'pakkam'],
  clueThing: ['tiffin', 'berth', 'seat', 'socket', 'charger', 'charging', 'suitcase', 'bag',
    'lost', 'missing', 'where', 'kahan', 'elli', 'enge', 'kuthe', 'kothay', 'evide', 'ekkada',
    'kitthe', 'कहाँ', 'ಎಲ್ಲಿ', 'எங்கே', 'কোথায়', 'എവിടെ'],
  ticketThing: ['ticket', 'pnr', 'berth', 'seat', 'coach', 'reservation', 'chart', 'id card',
    'टिकट', 'ಟಿಕೆಟ್', 'டிக்கெட்', 'টিকিট', 'ടിക്കറ്റ്'],
  presenting: ['here is', 'here you', 'this is my', 'my ticket', 'see sir', 'dekho', 'nodi',
    'paarunga', 'here sir', 'here madam', 'yeh raha', 'idhu'],
  formal: ['sir', 'madam', 'kripya', 'kripaya', 'dayavittu', 'dayavu', 'please', 'excuse me',
    'pardon', 'garu', 'ji', 'saheb', 'sahab', 'shri', 'srimati', 'कृपया', 'ದಯವಿಟ್ಟು', 'தயவு'],
  familial: ['ajji', 'amma', 'anna', 'akka', 'appa', 'paatti', 'bhai', 'bhaiya', 'dada', 'didi',
    'beta', 'bebe', 'aunty', 'uncle', 'tai', 'kaka', 'mami', 'chacha', 'nani', 'dadi', 'chetta',
    'chechi', 'bhaau', 'ಅಜ್ಜಿ', 'பாட்டி', 'আজ্জি'],
  bazaar: ['bhaiya', 'arre', 'arey', 'kam karo', 'last price', 'adjust', 'swalpa', 'konjam',
    'thoda', 'bindaas', 'mast', 'ekdum', 'fresh', 'garam', 'hot hot'],
  politeWord: ['please', 'thank', 'thanks', 'shukriya', 'dhanyavad', 'dhanyavaad', 'nandri',
    'dhonnobad', 'nanni', 'dhanyavadagalu', 'salamat', 'धन्यवाद', 'ಧನ್ಯವಾದ', 'நன்றி', 'ধন্যবাদ',
    'നന്ദി', 'ధన్యవాదాలు', 'આભાર', 'ਧੰਨਵਾਦ', 'ଧନ୍ୟବାଦ', 'धन्यवाद'],
  greetWord: ['namaste', 'namaskar', 'vanakkam', 'namaskara', 'hello', 'sat sri', 'adaab',
    'नमस्ते', 'ನಮಸ್ಕಾರ', 'வணக்கம்', 'নমস্কার', 'നമസ്കാരം', 'నమస్కారం'],
  rude: ['shut up', 'stupid', 'idiot', 'move it', 'hurry up', 'jaldi karo', 'give now',
    'bakwas', 'chup', 'bewakoof'],
} as const;

const NUMBER_WORDS = ['one', 'two', 'three', 'four', 'five', 'ten', 'twenty', 'thirty', 'forty',
  'fifty', 'ek', 'do', 'teen', 'char', 'paanch', 'ondu', 'eradu', 'oru', 'rendu', 'ekta', 'duto',
  'oru', 'randu', 'okati', 'rendu', 'ek', 'be', 'ikk', 'du', 'gote', 'duti'];

function hasNumber(text: string, toks: readonly string[]): boolean {
  return /\d/.test(text) || toks.some((t) => NUMBER_WORDS.includes(t));
}

// ---------------------------------------------------------------------------
// Signal normalisation
// ---------------------------------------------------------------------------

const INTENT_ALIASES: Record<string, string> = {
  price: 'numbers', 'ask-price': 'numbers', quantity: 'numbers',
  bargain: 'negotiate', haggle: 'negotiate',
  where: 'ask-where', directions: 'ask-where',
  buy: 'order', ordering: 'order',
  greeting: 'greet', hello: 'greet',
  thanks: 'thank', gratitude: 'thank',
  apology: 'polite', request: 'polite',
  generic: 'chat', smalltalk: 'chat', other: 'chat',
};

export function normaliseIntent(raw: string | undefined): string {
  const i = (raw ?? '').toLowerCase().trim().replace(/[\s_]+/g, '-');
  return INTENT_ALIASES[i] ?? (i || 'chat');
}

/** 0–1 stays; raw Prism 2–10 divides by 10; missing → estimated from text. */
export function normalisePoliteness(raw: number | undefined, text: string): number {
  if (raw !== undefined && Number.isFinite(raw)) {
    return clamp01(raw > 1 ? raw / 10 : raw);
  }
  const t = ` ${normaliseText(text)} `;
  let s = 0.45;
  if (has(t, LEX.politeWord)) s += 0.30;
  if (has(t, LEX.greetWord)) s += 0.15;
  if (has(t, LEX.formal) || has(t, LEX.familial)) s += 0.10;
  if (has(t, LEX.rude)) s -= 0.35;
  if (tokens(text).length >= 4) s += 0.05;
  return clamp01(s);
}

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));
const round3 = (n: number): number => Math.round(n * 1000) / 1000;

function detectRegister(text: string, toks: readonly string[], coach: CoachId): Register {
  const t = ` ${normaliseText(text)} `;
  const scores: [Register, number][] = [
    ['formal', countHits(t, LEX.formal)],
    ['familial', countHits(t, LEX.familial)],
    ['bazaar', countHits(t, LEX.bazaar)],
    // Brisk = short and to the point: an item/number in few words.
    ['brisk', toks.length > 0 && toks.length <= 6 && (hasNumber(text, toks) || has(t, LEX.food)) ? 1 : 0],
  ];
  const diff = COACH_DIFFICULTY[coach];
  const pref = (r: Register): number =>
    r === diff.expectedRegister ? 0 : diff.friendlyRegisters.includes(r) ? 1 : 2;
  scores.sort((a, b) => b[1] - a[1] || pref(a[0]) - pref(b[0]));
  return (scores[0]?.[1] ?? 0) > 0 ? (scores[0] as [Register, number])[0] : 'neutral';
}

function countHits(haystack: string, needles: readonly string[]): number {
  return needles.reduce((n, w) => n + (matchNeedle(haystack, w) ? 1 : 0), 0);
}

function registerFit(detected: Register, coach: CoachId, politeness: number): number {
  const diff = COACH_DIFFICULTY[coach];
  if (detected === diff.expectedRegister) return 1;
  if (diff.friendlyRegisters.includes(detected)) return 0.8;
  if (detected === 'neutral') return 0.55; // unmarked speech is never a crime
  // A warm tone softens a register mismatch (bazaar cheer in A1, etc.).
  return politeness >= 0.7 ? 0.5 : 0.35;
}

// ---------------------------------------------------------------------------
// Specificity: did the turn actually engage the quest's content?
// ---------------------------------------------------------------------------

function specificity(step: QuestStepId, input: QuestEvalInput, toks: readonly string[]): number {
  const t = ` ${normaliseText(input.playerText)} `;
  const items = (input.itemKeywords ?? []).map((w) => normaliseText(w)).filter(Boolean);
  const clues = (input.clueKeywords ?? []).map((w) => normaliseText(w)).filter(Boolean);
  const itemHit = has(t, LEX.food) || (items.length > 0 && has(t, items));
  const numHit = hasNumber(input.playerText, toks);
  let s = 0;
  switch (step) {
    case 'order':
      if (itemHit) s += 0.5;
      if (has(t, LEX.requestVerb)) s += 0.3;
      if (numHit) s += 0.2;
      break;
    case 'negotiate':
      if (has(t, LEX.bargain)) s += 0.45;
      if (numHit) s += 0.35; // a counter-offer number is real bargaining
      if (has(t, LEX.priceAsk)) s += 0.2;
      break;
    case 'dilemma':
      if (has(t, LEX.empathy)) s += 0.35;
      if (has(t, LEX.proposal)) s += 0.35;
      if (has(t, LEX.clueThing) || (clues.length > 0 && has(t, clues))) s += 0.3;
      break;
    case 'tte':
      if (has(t, LEX.ticketThing)) s += 0.5;
      if (has(t, LEX.presenting)) s += 0.3;
      if (has(t, LEX.greetWord) || has(t, LEX.formal)) s += 0.2;
      break;
    case 'halt-buy':
      if (itemHit) s += 0.5;
      if (numHit) s += 0.3;
      if (has(t, LEX.requestVerb) || has(t, LEX.priceAsk)) s += 0.2;
      break;
  }
  return clamp01(s);
}

// ---------------------------------------------------------------------------
// Step inference (when the caller does not pin a step)
// ---------------------------------------------------------------------------

export function inferStep(input: QuestEvalInput): QuestStepId {
  if (input.step) return input.step;
  const quest = (input.questState ?? '').toLowerCase();
  const intent = normaliseIntent(input.prism?.intent ?? input.intent);
  if (/(tte|ticket.?check|conductor)/.test(quest)) return 'tte';
  if (/(platform|halt|specialty|speciality)/.test(quest)) return 'halt-buy';
  if (/(dilemma|diplomacy|berth|seat.?swap|tiffin|clue|gossip|family)/.test(quest)) return 'dilemma';
  if (/(negotiat|bargain|haggle)/.test(quest)) return 'negotiate';
  if (/(hawker|order|chai|food|stall|pantry)/.test(quest)) {
    return intent === 'negotiate' ? 'negotiate' : 'order';
  }
  if (input.coach === 'PLATFORM') return intent === 'order' || intent === 'numbers' ? 'halt-buy' : 'tte';
  if (input.coach === 'B2') return 'dilemma';
  if (input.coach === 'S2' || input.coach === 'PC') {
    return intent === 'negotiate' ? 'negotiate' : 'order';
  }
  return 'tte'; // A1: the TTE is the quest that can happen there
}

// ---------------------------------------------------------------------------
// Warm hints — specific, rotating deterministically, never scolding
// ---------------------------------------------------------------------------

const COACH_NAME: Record<CoachId, string> = {
  A1: 'A1 2AC', B2: 'B2 3AC', S2: 'S2 Sleeper', PC: 'the Pantry Car', PLATFORM: 'the platform',
};

const STEP_PLACE: Record<QuestStepId, CoachId[]> = {
  order: ['S2', 'PC'], negotiate: ['S2', 'PC'], dilemma: ['B2'], tte: [], 'halt-buy': ['PLATFORM'],
};

function warmHint(args: {
  step: QuestStepId; verdict: Verdict; weakest: Dimension; coachEligible: boolean;
  unusedClipped: string | undefined; usedClipped: string | undefined;
  attemptIndex: number; nextStep: QuestStepId | null;
}): string {
  const { step, verdict, weakest, coachEligible, unusedClipped, usedClipped, attemptIndex, nextStep } = args;
  const pick = (lines: string[]): string => lines[attemptIndex % lines.length] as string;

  if (!coachEligible) {
    const where = STEP_PLACE[step].map((c) => COACH_NAME[c]).join(' or ');
    return `Lovely try — that moment lives in ${where}. Wander over when you are ready; the train will wait.`;
  }
  if (verdict === 'step-complete') {
    const cheer = usedClipped
      ? `“${usedClipped}” landed beautifully — brass-gold energy.`
      : pick(['That landed. The coach noticed, in the good way.',
          'Smooth as a well-oiled bogie. That counted.']);
    const onward: Record<QuestStepId, string> = {
      order: 'Now bargain a little — a smile and a number go a long way.',
      negotiate: 'Stamp-worthy haggling. B2 family coach next, when you are ready.',
      dilemma: 'The B2 family has adopted you. Keep your ticket handy for the TTE.',
      tte: 'Ticket shown like a traveller, not a tourist.',
      'halt-buy': 'Got it and back aboard before the whistle. Superb dash.',
    };
    return `${cheer} ${onward[step]}`;
  }

  const clipNudge = unusedClipped
    ? ` Try weaving in your clipped word “${unusedClipped}” — it is already on your ticket.`
    : '';
  const byWeakest: Record<Dimension, string[]> = {
    intent: {
      order: ['The hawker is listening — name what you would like, and he will leap to it.',
        'Almost there: point your words at the snack itself and he is yours.'],
      negotiate: ['He heard you — now nudge the price itself, gently, with a number.',
        'A friendly “a little less?” with a number works wonders here.'],
      dilemma: ['The family is warming to you — ask about the trouble itself, kindly.',
        'You are close: name what is amiss and offer a hand.'],
      tte: ['The TTE is patient — greet him and show the ticket, and you are golden.',
        'Almost: a hello and the ticket held out is all he wants.'],
      'halt-buy': ['The stall keeper is right there — name the specialty, quick and clear.',
        'So close: say the item and how many, and it is in your hand.'],
    }[step],
    politeness: [
      'Your words were clear — soften the edges a touch and this coach will melt.',
      'Nearly there: a please, a thank-you, or a kinship word turns this into gold.',
    ],
    clippedWord: [
      'Good attempt — the words you clipped earlier are made for exactly this moment.',
      'You already own the perfect word for this; it is clipped to your ticket.',
    ],
    register: [
      'Right idea, slightly different local music — match this coach’s mood and it lands.',
      'Close! Borrow the tone of the people around you here and try once more.',
    ],
    specificity: {
      order: ['He is all ears — add the item (and how many) and the order is yours.',
        'Almost: name the snack itself and he will start wrapping it.'],
      negotiate: ['Warm bargaining — add your number and he will meet you halfway.',
        'So close: a counter-price makes it a real, friendly haggle.'],
      dilemma: ['Kind heart, noted — name the berth/tiffin/trouble and offer a fix.',
        'Nearly: say what you noticed and what you propose, and B2 will bloom.'],
      tte: ['Calm and close — mention the ticket or berth and he will nod you through.',
        'Almost there: “here is my ticket” is the whole magic trick.'],
      'halt-buy': ['Quick feet! Add the item name or a number and the deal is done.',
        'So close: name the specialty before the whistle and it is yours.'],
    }[step],
  };
  const opener = verdict === 'so-close'
    ? pick(['So close — ', 'One small nudge away — '])
    : verdict === 'partial'
      ? pick(['Good, that counted for something. ', 'Warm progress. '])
      : pick(['No rush at all. ', 'Every traveller starts here. ']);
  void nextStep;
  return `${opener}${pick(byWeakest[weakest])}${weakest === 'clippedWord' ? clipNudge : ''}`;
}

// ---------------------------------------------------------------------------
// Core evaluation
// ---------------------------------------------------------------------------

export function evaluateQuestTurn(input: QuestEvalInput): QuestEvaluation {
  const step = inferStep(input);
  const rubric = QUEST_RUBRICS[step];
  const diff = COACH_DIFFICULTY[input.coach];
  const text = input.playerText ?? '';
  const toks = tokens(text);
  const norm = ` ${normaliseText(text)} `;

  const reportedIntent = input.prism?.intent ?? input.intent ?? 'chat';
  const intent = normaliseIntent(reportedIntent);
  const politeness = normalisePoliteness(input.prism?.politeness ?? input.politeness, text);

  // --- intent fit, with lexical rescue: Prism is System-1 fast, not
  // infallible; strong content evidence lifts a misread intent partway.
  const spec = specificity(step, input, toks);
  let intentFit = rubric.primaryIntents.includes(intent) ? 1
    : rubric.supportingIntents.includes(intent) ? 0.65
    : intent === 'chat' || intent === 'time' ? 0.3
    : 0.15;
  if (spec >= 0.7 && intentFit < 0.65) intentFit = 0.65;
  else if (spec >= 0.45 && intentFit < 0.45) intentFit = 0.45;
  const confidence = input.prism?.confidence;
  if (confidence !== undefined && Number.isFinite(confidence)) {
    // A low-confidence referee read should not sink an otherwise good turn.
    intentFit = clamp01(intentFit * (0.75 + 0.25 * clamp01(confidence)) + (1 - clamp01(confidence)) * 0.1);
  }

  // --- clipped-word use (exact clipped form, as typed/spoken)
  const clipped = [...new Set((input.clippedWords ?? []).map((w) => w.trim()).filter(Boolean))];
  const masteredSet = new Set((input.masteredWords ?? []).map((w) => normaliseText(w)));
  const usedClippedWords = clipped.filter((w) => norm.includes(` ${normaliseText(w)} `)
    || norm.includes(normaliseText(w)));
  const prismMastered = input.prism?.masteredWord;
  if (prismMastered && clipped.includes(prismMastered) && !usedClippedWords.includes(prismMastered)) {
    usedClippedWords.push(prismMastered);
  }
  const inContext = intentFit >= 0.65 || spec >= 0.45;
  const clippedDim = usedClippedWords.length === 0 ? (clipped.length === 0 ? 0.5 : 0.25)
    : inContext ? 1 : 0.45; // a word dropped off-topic is practice, not mastery

  // --- register
  const detected = detectRegister(text, toks, input.coach);
  const regFit = registerFit(detected, input.coach, politeness);

  const dimensions: Record<Dimension, number> = {
    intent: round3(intentFit),
    politeness: round3(politeness),
    clippedWord: round3(clippedDim),
    register: round3(regFit),
    specificity: round3(spec),
  };
  const w = rubric.weights;
  let score = w.intent * intentFit + w.politeness * politeness + w.clippedWord * clippedDim
    + w.register * regFit + w.specificity * spec;

  // --- anti-gaming: repeats, stuffing
  const priors: PriorAttempt[] = [
    ...(input.priorAttempts ?? []).map((p) => (typeof p === 'string' ? { text: p } : p)),
    ...(input.history ?? []).filter((h) => h.role === 'player').map((h) => ({ text: h.text })),
  ];
  let similarity = 0;
  for (const p of priors) {
    if (p.step && p.step !== step) continue; // same words, new quest = fresh
    similarity = Math.max(similarity, jaccard(toks, tokens(p.text)));
  }
  const exactRepeat = priors.some((p) => (!p.step || p.step === step)
    && normaliseText(p.text) === normaliseText(text) && normaliseText(text) !== '');
  const novelty = exactRepeat ? 0 : clamp01(1 - Math.max(0, similarity - 0.35) / 0.65);

  const freq = new Map<string, number>();
  for (const t of toks) freq.set(t, (freq.get(t) ?? 0) + 1);
  const maxFreq = Math.max(0, ...freq.values());
  const clippedStuffed = usedClippedWords.some(
    (word) => (freq.get(normaliseText(word)) ?? 0) >= 3);
  const keywordStuffing = clippedStuffed
    || (toks.length >= 8 && maxFreq / toks.length > 0.4);
  const flags: string[] = [];
  if (exactRepeat) flags.push('exact-repeat');
  else if (similarity >= 0.85) flags.push('near-duplicate');
  if (keywordStuffing) flags.push('keyword-stuffing');
  if (keywordStuffing) score *= 0.85; // stuffing dents quality, never zeroes it

  const coachEligible = rubric.coaches.length === 0 || rubric.coaches.includes(input.coach);
  if (!coachEligible) score = Math.min(score, 0.49);

  const threshold = round3(rubric.baseThreshold + diff.thresholdDelta);
  const politenessFloor = Math.max(0, rubric.politenessFloor + diff.politenessFloorDelta);
  score = round3(clamp01(score));

  const stepComplete = coachEligible && score >= threshold
    && intentFit >= 0.5 && politeness >= politenessFloor;
  const verdict: Verdict = stepComplete ? 'step-complete'
    : score >= threshold - 0.18 ? 'so-close'
    : score >= 0.35 ? 'partial'
    : 'warm-retry';

  // Bankable credit: quality × novelty. Exact repeats bank ~nothing.
  let credit = score * (0.05 + 0.95 * Math.pow(novelty, 1.5));
  if (keywordStuffing) credit *= 0.5;
  if (!coachEligible) credit *= 0.5; // learning still counts, half rate
  credit = round3(clamp01(credit));

  // --- mastery credit for the first used clipped word
  let mastery: MasteryCredit | null = null;
  const firstUsed = usedClippedWords[0];
  if (firstUsed) {
    const alreadyMastered = masteredSet.has(normaliseText(firstUsed));
    const priorUses = priors.filter((p) =>
      normaliseText(p.text).includes(normaliseText(firstUsed))
      || (p.clippedWord !== undefined && normaliseText(p.clippedWord) === normaliseText(firstUsed)),
    ).length;
    let mCredit = alreadyMastered ? 0
      : clippedDim * score * (0.05 + 0.95 * Math.pow(novelty, 1.5)) * Math.pow(0.5, priorUses);
    if (keywordStuffing) mCredit *= 0.5;
    mCredit = round3(clamp01(mCredit));
    const newlyMasterable = !alreadyMastered && inContext
      && mCredit >= 0.4 && score >= threshold - 0.1 && novelty >= 0.5;
    mastery = {
      word: firstUsed,
      credit: mCredit,
      newlyMasterable,
      alreadyMastered,
      reason: alreadyMastered
        ? `“${firstUsed}” is already brass-gold — smooth, but no new mastery to farm.`
        : exactRepeat || novelty < 0.5
          ? `Same phrasing as before — “${firstUsed}” needs a fresh sentence to turn brass-gold.`
          : newlyMasterable
            ? `“${firstUsed}” used in a real moment — mastery earned.`
            : `“${firstUsed}” is warming up; one more in-context use should gild it.`,
    };
  }

  const weakestDimension = (Object.entries(dimensions) as [Dimension, number][])
    .sort((a, b) => a[1] - b[1])[0]?.[0] ?? 'intent';

  const reasons: string[] = [];
  if (intentFit >= 0.65) reasons.push(`Intent “${intent}” fits the ${step} moment.`);
  if (politeness >= 0.7) reasons.push('Warm, polite delivery for this coach.');
  if (usedClippedWords.length > 0) {
    reasons.push(`Clipped word used: ${usedClippedWords.map((x) => `“${x}”`).join(', ')}.`);
  }
  if (regFit >= 0.8) reasons.push(`Register (${detected}) suits ${COACH_NAME[input.coach]}.`);
  if (spec >= 0.7) reasons.push('Specifics landed — item/number/detail named.');
  if (!coachEligible) reasons.push(`Wrong coach for this step; partial learning credit only.`);
  if (politeness < politenessFloor && politenessFloor > 0) {
    reasons.push(`This moment asks for a softer tone (politeness floor ${round3(politenessFloor)} in ${COACH_NAME[input.coach]}).`);
  }
  if (flags.length > 0) reasons.push(`Anti-gaming: ${flags.join(', ')} — credit damped, quality still judged fairly.`);

  const unusedClipped = clipped.find((word) => !usedClippedWords.includes(word)
    && !masteredSet.has(normaliseText(word)));

  return {
    step,
    stampId: rubric.stampId,
    stampIndex: rubric.stampIndex,
    completesStampAlone: rubric.completesStampAlone,
    score,
    credit,
    threshold,
    verdict,
    stepComplete,
    coachEligible,
    dimensions,
    weights: { ...w },
    weakestDimension,
    intent: { reported: reportedIntent, normalised: intent, fit: round3(intentFit) },
    politeness: round3(politeness),
    politenessFloor: round3(politenessFloor),
    register: { detected, expected: diff.expectedRegister, fit: round3(regFit) },
    usedClippedWords,
    mastery,
    novelty: round3(novelty),
    similarity: round3(similarity),
    antiGaming: { repeat: exactRepeat || similarity >= 0.85, keywordStuffing, flags },
    progressSlug: stepComplete ? `${step}-complete` : rubric.progressSlug,
    hint: warmHint({
      step, verdict, weakest: weakestDimension, coachEligible,
      unusedClipped, usedClipped: firstUsed,
      attemptIndex: priors.length, nextStep: rubric.nextStep,
    }),
    nextStep: stepComplete ? rubric.nextStep : step,
    reasons,
    fingerprint: fingerprint(text),
  };
}

/** Score the turn against every step, best eligible match first — for
 *  free-form turns where the player may be attempting any quest. */
export function evaluateAllSteps(input: QuestEvalInput): QuestEvaluation[] {
  return STEP_IDS
    .map((step) => evaluateQuestTurn({ ...input, step }))
    .sort((a, b) => Number(b.coachEligible) - Number(a.coachEligible) || b.score - a.score);
}

// ---------------------------------------------------------------------------
// Progress ledger — varied partial attempts accumulate, echoes do not
// ---------------------------------------------------------------------------

export interface QuestLedger {
  stepCredit: Record<QuestStepId, number>;
  completedSteps: QuestStepId[];
  stamps: [boolean, boolean, boolean];
  masteredWords: string[];
  fingerprints: string[];
}

export function emptyLedger(): QuestLedger {
  return {
    stepCredit: { order: 0, negotiate: 0, dilemma: 0, tte: 0, 'halt-buy': 0 },
    completedSteps: [],
    stamps: [false, false, false],
    masteredWords: [],
    fingerprints: [],
  };
}

/**
 * Fold one evaluation into the ledger (pure — returns a new ledger).
 * A step completes on a step-complete verdict, or when varied partial
 * attempts accumulate ≥0.85 credit across ≥2 distinct phrasings.
 * Re-applying the same fingerprint banks nothing (double-spend guard).
 */
export function applyEvaluation(ledger: QuestLedger, ev: QuestEvaluation): QuestLedger {
  const next: QuestLedger = {
    stepCredit: { ...ledger.stepCredit },
    completedSteps: [...ledger.completedSteps],
    stamps: [...ledger.stamps] as [boolean, boolean, boolean],
    masteredWords: [...ledger.masteredWords],
    fingerprints: [...ledger.fingerprints],
  };
  const seen = next.fingerprints.includes(ev.fingerprint);
  if (!seen) {
    next.fingerprints.push(ev.fingerprint);
    const prior = next.stepCredit[ev.step];
    next.stepCredit[ev.step] = round3(clamp01(prior + (1 - prior) * ev.credit));
  }
  const distinctPhrasings = next.fingerprints.length;
  const accumulated = next.stepCredit[ev.step] >= 0.85 && distinctPhrasings >= 2 && !seen
    && ev.coachEligible && ev.intent.fit >= 0.4 && ev.politeness >= ev.politenessFloor;
  if ((ev.stepComplete || accumulated) && !next.completedSteps.includes(ev.step)) {
    next.completedSteps.push(ev.step);
  }
  if (ev.mastery?.newlyMasterable && !next.masteredWords.includes(ev.mastery.word)) {
    next.masteredWords.push(ev.mastery.word);
  }
  const done = (s: QuestStepId): boolean => next.completedSteps.includes(s);
  next.stamps = [
    done('order') && done('negotiate'),
    done('dilemma'),
    done('tte') || done('halt-buy'),
  ];
  return next;
}
