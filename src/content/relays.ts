/**
 * Adhuri Baat — authored relays (Lane B). Spec: CONCEPT_ROOM §1, §3, §10.
 *
 * A relay is not a quest. Someone is carrying one unsaid thing to a person
 * they will not say it to directly; Amit carries the sentence across, in the
 * right language AND the right tone, before somebody alights. The sentence
 * is never just information — in relay 2 the apology lives in the tamarind,
 * and adding the word "sorry" is the one way to break it.
 *
 * Judge reality (Aditya, 27 Dec): relay 1 completes fully in ~4 minutes —
 * Listen → Learn → Carry → Return → payoff + diary stamp + one unfinished
 * baat left hanging (Ajji in the next coach). Relays 2–3 are for real
 * users who stay on the train. Depth (Adda / Khidki / regulars) is
 * signposted by characters in dialogue, never by hidden buttons.
 * No faking returns: an unfinished relay becomes an adhuri baat record
 * (see relayEngine.ts) and waits; nothing here pretends it came back.
 *
 * Phrase shape matches src/content/routes/kannada.ts ({native, phonetic,
 * gloss}) plus verified chunks: chunk natives/phonetics concatenate (modulo
 * punctuation) to the full phrase — mechanically tested in
 * tests/relays.test.ts, so a gloss can never drift from its words.
 * Kannada register spine: ನೀವು/-īri polite vs ನೀನು familiar; kinship
 * (ಅಣ್ಣಾ/ಅಕ್ಕಾ/ಅಜ್ಜಿ/ಅಮ್ಮ) is warmth, ಸಾರ್ is distance.
 *
 * Self-critique (builder, pre-critic): the three stakes are deliberately
 * unequal — a child's bridge-count, a two-year silence, a platform
 * triage — because equal stakes would read as generated. Weakest point:
 * relay 3's two owners both resolve through the same verb (carry), so the
 * squeeze must be staged as a real choice (order / delegate / rush) by
 * the coordinator, or it collapses into two relay-1s. Marker lists are
 * authored, not exhaustive Kannada; a native speaker judge may find a
 * valid phrasing the checker sends to repair — repair is diegetic and
 * never a fail, which is the mitigation, not a cure.
 */

export type RegisterTarget = 'elder' | 'peer' | 'child';
export type RelayKind = 'warm-up' | 'knot' | 'squeeze';
export type ToneVerdict = 'exhale' | 'cold' | 'cheeky' | 'repair';
export type RegisterFeature =
  | 'kinship'
  | 'polite-verb'
  | 'softener'
  | 'familiar-verb'
  | 'warmth';

export interface PhraseChunk {
  native: string;
  phonetic: string;
  gloss: string;
}

export interface Phrase {
  native: string;
  phonetic: string;
  gloss: string;
  /** Verified alignment: chunks join to native/phonetic (sans punctuation). */
  chunks?: PhraseChunk[];
}

export interface RelayPerson {
  id: string;
  name: string;
  age: number;
  role: string;
  coach: string;
  /** How this person stands to Amit — drives the register lesson. */
  relation: RegisterTarget;
}

export interface IntentGroup {
  id: string;
  /** What the player must get across, in plain words (repair hint). */
  label: string;
  /** Any one variant (native script or romanised) satisfies the group. */
  variants: string[];
  /** English variants: understood, but English alone never carries. */
  englishVariants?: string[];
}

export interface RegisterRequirement {
  target: RegisterTarget;
  mustHave: RegisterFeature[];
  kinshipTerms: string[];
  /** Polite VERBS only (-īri forms). Pronouns are not verbs. */
  politeMarkers: string[];
  /** Polite pronouns (ನೀವು/ನಿಮ್ಮ): register signal, never verb credit. */
  politePronouns?: string[];
  /** Familiar signals incl. pronouns/interjections (cheeky detection). */
  familiarMarkers: string[];
  /** Familiar VERBS only (ಮಾಡು/ಕೊಡು): what a child delivery must carry. */
  familiarVerbMarkers?: string[];
  formalMarkers: string[];
  softeners: string[];
  /** Child register: name / ಸರಿನಾ / ಮಗಾ warmth markers. */
  warmthMarkers?: string[];
  intentGroups: IntentGroup[];
  /** Words the giver never gave Amit. Saying them is putting words in. */
  forbiddenMarkers?: string[];
  forbiddenVerdict?: ToneVerdict;
  forbiddenHint?: string;
  /** Phrases that invert this sentence's promise (scoped per relay:
   *  ಹಾಕಿಲ್ಲ / ಓಡಿಸಬೇಡಿ / ಆಟೋ ಬೇಡ are authored content, not negation). */
  negationMarkers?: string[];
  negationHint?: string;
}

export interface ToneOutcome {
  /** Receiver's reaction line (LLM may perform around this, never decide). */
  reaction: Phrase;
  /** What the compartment does — the exhale is communal. */
  compartmentLine: string;
  /** Coach hint shown on the repair path. Never a fail screen. */
  coachHint: string;
}

export interface Relay {
  id: string;
  kind: RelayKind;
  title: string;
  routeId: 'kannada';
  language: 'Kannada';
  lang: 'kn-IN';
  estimatedMinutes: number;
  giver: RelayPerson;
  receiver: RelayPerson;
  /** The indirect confession: a story, not an instruction. Reading it IS play. */
  indirectConfession: {
    scene: string;
    line: Phrase;
    /** What is really being asked, for the diary/coordinator — not shown raw. */
    subtext: string;
    readingHint: string;
  };
  learnBeat: {
    teacher: string;
    line: Phrase;
    registerNote: string;
  };
  sentenceToCarry: Phrase;
  register: RegisterRequirement;
  toneOutcomes: Record<ToneVerdict, ToneOutcome>;
  reply: {
    /** Receiver's reply, often a counter-confession. */
    line: Phrase;
    counterConfession: string;
    /** Amit's phrasing carrying it back (register bends for the giver). */
    carryBack: Phrase;
    payoffLine: string;
  };
  alightStation: {
    name: string;
    native: string;
    /** Whose alighting closes the window. */
    who: 'giver' | 'receiver' | 'both';
    minutesFromBoarding: number;
    haltMinutes: number;
  };
  stamp: { id: string; canDo: string; diaryLine: string };
  /** One unfinished baat left hanging at the end (judge cliffhanger). */
  cliffhanger?: { line: Phrase; tease: string };
  /** Depth signposted in-story: Adda / Khidki / regulars, by characters. */
  signposts: { kind: 'adda' | 'khidki' | 'regular'; line: string }[];
  /** How this baat returns, changed, if it goes adhuri. Never guilt. */
  adhuriReturnHint: string;
  /** Squeeze only: the second owner, alighting at the same station. */
  parallel?: Relay;
  squeeze?: {
    windowMinutes: number;
    choicePrompt: string;
    delegateOption: { who: string; toneRisk: string };
  };
  /** Register requirement for the carry-back leg (checked, not clicked). */
  returnRegister: RegisterRequirement;
  /** Relay 1 only: judge flow re-budgeted against the amendment —
   *  90s cold open + relay ≤180s (incl. one repair loop) = ≤270s total. */
  judgeFlow?: {
    targetMinutes: number;
    coldOpenSeconds: number;
    beats: { phase: string; seconds: number; what: string }[];
  };
}

// Shared Kannada marker sets (native + romanised, diacritic-free roman so
// typed input matches; engine normalises both sides the same way).
const KINSHIP_ELDER = [
  'ಅಣ್ಣಾ', 'anna', 'annaa', 'annavre', 'ಅಣ್ಣಾವ್ರೆ', 'ಅಕ್ಕಾ', 'akka', 'ಅಜ್ಜಿ', 'ajji',
  'ಅಮ್ಮ', 'amma', 'ಅಪ್ಪಾ', 'appa', 'ಅಂಕಲ್', 'ankal', 'uncle',
  // NB: roman 'anti'/'mama' removed — English words, false kinship (S2.1).
];
/** Addressing Basavaraju / Prakash: elder-brother or uncle, not the giver. */
const KINSHIP_ANNA = ['ಅಣ್ಣಾ', 'anna', 'annaa', 'annavre', 'ಅಣ್ಣಾವ್ರೆ', 'ಅಂಕಲ್', 'ankal', 'uncle'];
/** Peer (Prakash, 46): ಅಣ್ಣಾ warmth without elder ceremony. */
const KINSHIP_PEER = ['ಅಣ್ಣಾ', 'anna', 'annaa', 'annavre', 'ಅಣ್ಣಾವ್ರೆ', 'ಅಕ್ಕಾ', 'akka'];
const KINSHIP_RAHIM = ['ಅಂಕಲ್', 'ankal', 'uncle', 'ಅಪ್ಪಾ', 'appa', 'ಅಜ್ಜ', 'ajja'];
const POLITE = [
  'ಕೊಡ್ತೀರಾ', 'kodtira', 'kodteera', 'kodteeraa', 'ತಿಂತೀರಾ', 'tintira', 'tinteera',
  'ಹೇಳಿ', 'heli', 'ಕೊಡಿ', 'kodi', 'ಬನ್ನಿ', 'banni', 'ಕೂತ್ಕೊಳ್ಳಿ', 'kutkolli',
  'ಓಡಿಸಬೇಡಿ', 'odisabedi', 'ಆರಾಮಾಗಿರಿ', 'aramagiri', 'ತಿನ್ನಿ', 'tinni',
  'ಮಾಡಿ', 'madi', 'maadi', 'ಕರೀರಿ', 'kariri', 'ಬಿಡ್ರಿ', 'bidri',
  'ಸರಕೊಳ್ಳಿ', 'sarakolli', 'ತಗೊಳ್ಳಿ', 'tagolli', 'adjust maadi', 'adjust madi',
  'ನೋಡಿ', 'nodi', 'ಕೇಳಿ', 'keli',
  // NB: ನೀವು/ನಿಮ್ಮ/ಧನ್ಯವಾದ removed — pronoun/thanks is not a polite verb.
];
const POLITE_PRONOUNS = ['ನೀವು', 'nivu', 'neevu', 'ನಿಮ್ಮ', 'nimma', 'ನಿಮಗೆ', 'nimage'];
const FAMILIAR_VERBS = [
  'ಕೊಡು', 'kodu', 'ಹೇಳು', 'helu', 'ಕೂತ್ಕೋ', 'kutko', 'ತಿನ್ನು', 'tinnu',
  'ಮಾಡು', 'madu', 'ಬಿಡು', 'bidu', 'ಎಣಿಸು', 'enisu', 'ಬಾ', 'ba', 'ನೋಡು', 'nodu',
  'ತಗೋ', 'tago', 'ಸರಕೋ', 'sarako',
];
const FAMILIAR = [
  ...FAMILIAR_VERBS,
  'ನೀನು', 'ninu', 'neenu', 'ನಿನ್ನ', 'ninna', 'ನಿನಗೆ', 'ninage', 'ಏಯ್', 'ey',
];
const FORMAL = [
  'ಸಾರ್', 'sir', 'ಮೇಡಂ', 'medam', 'madam', 'ಕೊಡುವಿರಾ', 'koduvira',
  'ತಾಯಿಯವರು', 'tayiyavaru', 'ಆಹಾರ', 'ahara', 'ಪುತ್ರ', 'putra',
  'ಮಾಡುವರು', 'maduvaru', 'ತಂದಿದ್ದಾರೆ', 'tandiddare',
  // NB: ಉದ್ಯೋಗ/udyoga removed — it is relay 3b job vocabulary, not distance.
];
const SOFTENERS = [
  'ಕ್ಷಮಿಸಿ', 'kshamisi', 'ದಯವಿಟ್ಟು', 'dayavittu', 'dayavitu', 'ಸ್ವಲ್ಪ', 'svalpa',
  'swalpa', 'ಪರವಾಗಿಲ್ಲ', 'paravagilla', 'ತೊಂದರೆ ಇಲ್ಲಾಂದ್ರೆ', 'tondare illandre',
];
/** Relay 2: ಕ್ಷಮಿಸಿ is the forbidden apology there, never its softener. */
const SOFTENERS_NO_APOLOGY = SOFTENERS.filter((m) => m !== 'ಕ್ಷಮಿಸಿ' && m !== 'kshamisi');
/** The apology in any form — relay 2's centrepiece leak, now closed. */
const APOLOGY_FORBIDDEN = [
  'sorry', 'saari', 'ಸಾರಿ', 'kshame', 'ಕ್ಷಮೆ', 'kshamisi', 'ಕ್ಷಮಿಸಿ',
  'forgive', 'forgiveness', 'tappu', 'ತಪ್ಪು', 'apologise', 'apologize',
  'maafi', 'ಮಾಫಿ',
];

const relay1: Relay = {
  id: 'kn-relay-1-window-seat',
  kind: 'warm-up',
  title: 'The Bridge Counter',
  routeId: 'kannada',
  language: 'Kannada',
  lang: 'kn-IN',
  estimatedMinutes: 3,
  giver: { id: 'chinnu', name: 'Chinnu', age: 8, role: 'first train journey, counting bridges for his little sister', coach: 'B2', relation: 'child' },
  receiver: { id: 'basavaraju', name: 'Basavaraju uncle', age: 62, role: 'window seat, newspaper folded to a quarter', coach: 'B2', relation: 'elder' },
  indirectConfession: {
    scene:
      'Chinnu is standing on tiptoe in the aisle, counting on his fingers through the gap between two seats. His mother Sunitha pretends to sleep. He whispers to Amit, not to the uncle — his mother has told him not to ask strangers for anything.',
    line: {
      native: 'ಅಮ್ಮ ಹೇಳಿದ್ರು, ಕೇಳಬೇಡ ಅಂತ. ಆದ್ರೆ ತಂಗಿಗೆ ಹೇಳಿದ್ದೀನಿ — ಸೇತುವೆ ಎಣಿಸ್ತೀನಿ ಅಂತ.',
      phonetic: 'Amma hēḷidru, kēḷabēḍa anta. Ādre taṅgige hēḷiddīni — sētuve eṇistīni anta.',
      gloss: "Mother said, 'Don't ask.' But I told my little sister — that I would count the bridges.",
      chunks: [
        { native: 'ಅಮ್ಮ ಹೇಳಿದ್ರು', phonetic: 'amma hēḷidru', gloss: 'Mother said' },
        { native: 'ಕೇಳಬೇಡ ಅಂತ', phonetic: 'kēḷabēḍa anta', gloss: "'don't ask'" },
        { native: 'ಆದ್ರೆ ತಂಗಿಗೆ ಹೇಳಿದ್ದೀನಿ', phonetic: 'ādre taṅgige hēḷiddīni', gloss: 'but I told my little sister' },
        { native: 'ಸೇತುವೆ ಎಣಿಸ್ತೀನಿ ಅಂತ', phonetic: 'sētuve eṇistīni anta', gloss: 'that I will count the bridges' },
      ],
    },
    subtext: 'Ask the uncle for the window — properly, so mother is not shamed and the promise to his sister survives.',
    readingHint: 'He never says "ask him". The promise to his sister is the request.',
  },
  learnBeat: {
    teacher: 'Sunitha (mother, eyes still closed)',
    line: {
      native: 'ಅಣ್ಣಾ ಅಂತ ಕರೀರಿ. ಸಾರ್ ಅಂದ್ರೆ ದೂರ ಆಗ್ತಾರೆ. ಸ್ವಲ್ಪ ಅಂತ ಹೇಳಿ — ಜಾಗ ಚಿಕ್ಕದು, ಮನಸ್ಸು ದೊಡ್ಡದು.',
      phonetic: 'Aṇṇā anta karīri. Sār andre dūra āgtāre. Svalpa anta hēḷi — jāga chikkadu, manassu doḍḍadu.',
      gloss: "Call him 'anna'. If you say 'sir', he becomes distant. Say 'a little' — the space is small, the heart is big.",
      chunks: [
        { native: 'ಅಣ್ಣಾ ಅಂತ ಕರೀರಿ', phonetic: 'aṇṇā anta karīri', gloss: "call him 'anna' (elder brother)" },
        { native: 'ಸಾರ್ ಅಂದ್ರೆ', phonetic: 'sār andre', gloss: "if you say 'sir'" },
        { native: 'ದೂರ ಆಗ್ತಾರೆ', phonetic: 'dūra āgtāre', gloss: 'he becomes distant' },
        { native: 'ಸ್ವಲ್ಪ ಅಂತ ಹೇಳಿ', phonetic: 'svalpa anta hēḷi', gloss: "say 'a little'" },
        { native: 'ಜಾಗ ಚಿಕ್ಕದು', phonetic: 'jāga chikkadu', gloss: 'the space is small' },
        { native: 'ಮನಸ್ಸು ದೊಡ್ಡದು', phonetic: 'manassu doḍḍadu', gloss: 'the heart is big' },
      ],
    },
    registerNote: 'Elder register = kinship term (ಅಣ್ಣಾ, not ಸಾರ್) + polite verb (-īri) + a softener (ಕ್ಷಮಿಸಿ / ಸ್ವಲ್ಪ).',
  },
  sentenceToCarry: {
    native: 'ಅಣ್ಣಾ, ಕ್ಷಮಿಸಿ — ಪುಟ್ಟ ಮಗುವಿಗೆ ಕಿಟಕಿ ಪಕ್ಕ ಸ್ವಲ್ಪ ಜಾಗ ಕೊಡ್ತೀರಾ? ಅವನು ಸೇತುವೆ ಎಣಿಸೋಕೆ ಆಸೆ ಪಡ್ತಿದ್ದಾನೆ.',
    phonetic: 'Aṇṇā, kṣamisi — puṭṭa maguvige kiṭaki pakka svalpa jāga koḍtīrā? Avanu sētuve eṇisōke āse paḍtiddāne.',
    gloss: 'Anna, excuse me — will you give the little child a little space beside the window? He is longing to count the bridges.',
    chunks: [
      { native: 'ಅಣ್ಣಾ ಕ್ಷಮಿಸಿ', phonetic: 'aṇṇā kṣamisi', gloss: 'Anna, excuse me' },
      { native: 'ಪುಟ್ಟ ಮಗುವಿಗೆ', phonetic: 'puṭṭa maguvige', gloss: 'for the little child' },
      { native: 'ಕಿಟಕಿ ಪಕ್ಕ', phonetic: 'kiṭaki pakka', gloss: 'beside the window' },
      { native: 'ಸ್ವಲ್ಪ ಜಾಗ ಕೊಡ್ತೀರಾ', phonetic: 'svalpa jāga koḍtīrā', gloss: 'will you give a little space' },
      { native: 'ಅವನು ಸೇತುವೆ ಎಣಿಸೋಕೆ', phonetic: 'avanu sētuve eṇisōke', gloss: 'he, to count bridges' },
      { native: 'ಆಸೆ ಪಡ್ತಿದ್ದಾನೆ', phonetic: 'āse paḍtiddāne', gloss: 'is longing' },
    ],
  },
  register: {
    target: 'elder',
    mustHave: ['kinship', 'polite-verb', 'softener'],
    kinshipTerms: KINSHIP_ANNA,
    politeMarkers: POLITE,
    politePronouns: POLITE_PRONOUNS,
    familiarMarkers: FAMILIAR,
    familiarVerbMarkers: FAMILIAR_VERBS,
    formalMarkers: FORMAL,
    softeners: SOFTENERS,
    intentGroups: [
      { id: 'window', label: 'the window / seat', variants: ['ಕಿಟಕಿ', 'kitaki', 'kitki', 'kittaki', 'ಸೀಟು', 'situ', 'seetu'], englishVariants: ['window', 'seat'] },
      { id: 'give-space', label: 'asking him to give a little space', variants: ['ಕೊಡ್ತೀರಾ', 'kodtira', 'kodteera', 'ಕೊಡಿ', 'kodi', 'ಜಾಗ', 'jaga', 'ಕೊಡು', 'kodu', 'ಬಿಡ್ರಿ', 'bidri', 'ಸರಕೊಳ್ಳಿ', 'sarakolli', 'adjust maadi', 'adjust madi'], englishVariants: ['give', 'space', 'move'] },
      { id: 'child', label: 'that the space is for the little child', variants: ['ಮಗುವಿಗೆ', 'maguvige', 'ಮಗು', 'magu', 'ಪುಟ್ಟ', 'putta', 'ಚಿನ್ನು', 'chinnu', 'ಅವನಿಗೆ', 'avanige', 'ಅವನು', 'avanu', 'ಹುಡುಗ', 'huduga'], englishVariants: ['child', 'kid', 'boy'] },
    ],
    negationMarkers: ['ಕೊಡಬೇಡಿ', 'kodabedi', 'kodbedi', 'ಕೊಡಲ್ಲ', 'kodalla', 'jaga beda', 'ಜಾಗ ಬೇಡ', 'kitaki beda', 'ಕಿಟಕಿ ಬೇಡ', 'illa andre nodu', 'ಇಲ್ಲಾಂದ್ರೆ ನೋಡು'],
    negationHint: 'That told him the opposite — not to give, or else. Ask for the little space plainly: ಅಣ್ಣಾ, ಸ್ವಲ್ಪ ಜಾಗ ಕೊಡ್ತೀರಾ, ಮಗುವಿಗೆ.',
  },
  toneOutcomes: {
    exhale: {
      reaction: { native: 'ಬಾ ಮಗಾ, ಕೂತ್ಕೋ. ಸೇತುವೆ ಬರ್ತಿದೆ.', phonetic: 'Bā magā, kūtkō. Sētuve bartide.', gloss: 'Come, child, sit. A bridge is coming.' },
      compartmentLine: 'The uncle folds his newspaper to an eighth. Chinnu climbs up. Somebody in the bay exhales like they were holding the request themselves.',
      coachHint: 'Kinship + softener + polite verb. That is the whole elder register in one breath.',
    },
    cold: {
      reaction: { native: 'ಸರಿ. ಕೂತ್ಕೊಳ್ಳಿ.', phonetic: 'Sari. Kūtkolli.', gloss: 'Fine. Sit.' },
      compartmentLine: 'He gives the seat the way a bank gives a token. Chinnu sits very straight and counts nothing.',
      coachHint: '"Sir" made him distant, exactly as Sunitha warned. Try ಅಣ್ಣಾ — make him family first, then ask.',
    },
    cheeky: {
      reaction: { native: 'ಏಯ್? ನನ್ನ ಸೀಟು ಇದು.', phonetic: 'Ēy? Nanna sīṭu idu.', gloss: 'Hey? This is my seat.' },
      compartmentLine: 'Two aunties look up. Chinnu studies the floor. The bay is suddenly very interested in Amit.',
      coachHint: 'ಕೊಡು is for friends and children. To an elder: ಕೊಡ್ತೀರಾ, with ಅಣ್ಣಾ in front and ಕ್ಷಮಿಸಿ behind it.',
    },
    repair: {
      reaction: { native: 'ಏನು ಹೇಳಿದ್ರಿ? ಮತ್ತೆ ಹೇಳಿ.', phonetic: 'Ēnu hēḷidri? Matte hēḷi.', gloss: 'What did you say? Say it again.' },
      compartmentLine: 'He cups one ear, not unkindly. The train gives Amit a second chance, the way trains do.',
      coachHint: 'He wants to help; the sentence has not landed yet. Window, a little space, ಅಣ್ಣಾ — in any order, in Kannada, even broken.',
    },
  },
  reply: {
    line: {
      native: 'ನಾನೂ ಚಿಕ್ಕವನಾಗಿದ್ದಾಗ ಹೀಗೇ ಎಣಿಸ್ತಿದ್ದೆ. ಅವನಿಗೆ ಹೇಳಿ — ದೊಡ್ಡ ಸೇತುವೆ ಮದ್ದೂರು ಹತ್ರ ಇದೆ.',
      phonetic: 'Nānū chikkavanāgiddāga hīgē eṇistidde. Avanige hēḷi — doḍḍa sētuve Maddūru hatra ide.',
      gloss: 'When I was small, I counted just like this. Tell him — the big bridge is near Maddur.',
      chunks: [
        { native: 'ನಾನೂ ಚಿಕ್ಕವನಾಗಿದ್ದಾಗ', phonetic: 'nānū chikkavanāgiddāga', gloss: 'when I too was small' },
        { native: 'ಹೀಗೇ ಎಣಿಸ್ತಿದ್ದೆ', phonetic: 'hīgē eṇistidde', gloss: 'I counted just like this' },
        { native: 'ಅವನಿಗೆ ಹೇಳಿ', phonetic: 'avanige hēḷi', gloss: 'tell him' },
        { native: 'ದೊಡ್ಡ ಸೇತುವೆ', phonetic: 'doḍḍa sētuve', gloss: 'the big bridge' },
        { native: 'ಮದ್ದೂರು ಹತ್ರ ಇದೆ', phonetic: 'Maddūru hatra ide', gloss: 'is near Maddur' },
      ],
    },
    counterConfession: 'The uncle was not guarding the window. He was waiting for somebody to ask the way he once asked.',
    carryBack: {
      native: 'ಚಿನ್ನು, ಅಣ್ಣಾ ಹೇಳಿದ್ರು — ದೊಡ್ಡ ಸೇತುವೆ ಮದ್ದೂರು ಹತ್ರ ಇದೆ. ಎಣಿಸು, ನಾನೂ ನೋಡ್ತೀನಿ.',
      phonetic: 'Chinnu, aṇṇā hēḷidru — doḍḍa sētuve Maddūru hatra ide. Eṇisu, nānū nōḍtīni.',
      gloss: 'Chinnu, anna said — the big bridge is near Maddur. Count, I will watch too.',
      chunks: [
        { native: 'ಚಿನ್ನು ಅಣ್ಣಾ ಹೇಳಿದ್ರು', phonetic: 'chinnu aṇṇā hēḷidru', gloss: 'Chinnu, anna said' },
        { native: 'ದೊಡ್ಡ ಸೇತುವೆ ಮದ್ದೂರು ಹತ್ರ ಇದೆ', phonetic: 'doḍḍa sētuve Maddūru hatra ide', gloss: 'the big bridge is near Maddur' },
        { native: 'ಎಣಿಸು', phonetic: 'eṇisu', gloss: 'count (familiar, to a child)' },
        { native: 'ನಾನೂ ನೋಡ್ತೀನಿ', phonetic: 'nānū nōḍtīni', gloss: 'I will watch too' },
      ],
    },
    payoffLine: 'Chinnu counts the big bridge out loud. Sunitha, eyes open now, mouths "thank you" at Amit over his head — in Kannada, slowly, so he can steal it.',
  },
  alightStation: { name: 'Maddur', native: 'ಮದ್ದೂರು', who: 'giver', minutesFromBoarding: 55, haltMinutes: 2 },
  stamp: {
    id: 'stamp-ask-elder-seat',
    canDo: 'Carried one sentence to an elder, once, with help — kinship and a softener, not "sir" — and brought the reply back bent down to a child.',
    diaryLine: 'Carried a bridge-count across one bay. The uncle used to count too.',
  },
  cliffhanger: {
    line: {
      native: 'ಅಜ್ಜಿ ಪಕ್ಕದ ಕೋಚ್‌ನಲ್ಲಿ ಇದ್ದಾರೆ. ಮಗನ ಹತ್ರ ಮಾತಾಡದೆ ಎರಡು ವರ್ಷ ಆಯ್ತು. ಅಡ್ಡಾದಲ್ಲಿ ಆಂಟಿಯರಿಗೆ ಗೊತ್ತು — ಆದ್ರೆ ಯಾರೂ ಹೇಳಲ್ಲ.',
      phonetic: 'Ajji pakkada kōch-nalli iddāre. Magana hatra mātāḍade eraḍu varṣa āytu. Aḍḍādalli āṇṭiyarige gottu — ādre yārū hēḷalla.',
      gloss: 'Ajji is in the next coach. Two years without speaking to her son. The aunties in the Adda know — but nobody will say it.',
      chunks: [
        { native: 'ಅಜ್ಜಿ ಪಕ್ಕದ ಕೋಚ್‌ನಲ್ಲಿ ಇದ್ದಾರೆ', phonetic: 'ajji pakkada kōch-nalli iddāre', gloss: 'Ajji is in the next coach' },
        { native: 'ಮಗನ ಹತ್ರ ಮಾತಾಡದೆ', phonetic: 'magana hatra mātāḍade', gloss: 'without speaking to her son' },
        { native: 'ಎರಡು ವರ್ಷ ಆಯ್ತು', phonetic: 'eraḍu varṣa āytu', gloss: 'two years have passed' },
        { native: 'ಅಡ್ಡಾದಲ್ಲಿ ಆಂಟಿಯರಿಗೆ ಗೊತ್ತು', phonetic: 'aḍḍādalli āṇṭiyarige gottu', gloss: 'the aunties in the Adda know' },
        { native: 'ಆದ್ರೆ ಯಾರೂ ಹೇಳಲ್ಲ', phonetic: 'ādre yārū hēḷalla', gloss: 'but nobody will say it' },
      ],
    },
    tease: 'Sunitha says it to the window, not to Amit. The dabba in the next coach is still warm. That baat is unfinished — and it is waiting on this train.',
  },
  signposts: [
    { kind: 'khidki', line: 'Basavaraju uncle, nodding at the glass: "Khidki song first, then bridges. That is the rule in this bay."' },
    { kind: 'adda', line: 'Sunitha: "The Adda aunties know every family on this route. Ask them anything — except that."' },
    { kind: 'regular', line: 'Sunitha: "Rafiuddin sir, the TT, knew your Nana. He keeps the last word of every story on this train."' },
  ],
  adhuriReturnHint: 'Chinnu will board again with his sister. The bridge count will be hers to finish, and he will ask for the window himself this time.',
  returnRegister: {
    target: 'child',
    mustHave: ['familiar-verb', 'warmth'],
    kinshipTerms: KINSHIP_ELDER,
    politeMarkers: POLITE,
    politePronouns: POLITE_PRONOUNS,
    familiarMarkers: FAMILIAR,
    familiarVerbMarkers: FAMILIAR_VERBS,
    formalMarkers: FORMAL,
    softeners: SOFTENERS,
    warmthMarkers: ['ಚಿನ್ನು', 'chinnu', 'ಮಗಾ', 'maga', 'ಸರಿನಾ', 'sarina', 'ಪುಟ್ಟ', 'putta'],
    intentGroups: [
      { id: 'bridge', label: 'the big bridge', variants: ['ಸೇತುವೆ', 'setuve', 'sethuve'], englishVariants: ['bridge'] },
      { id: 'where', label: 'near Maddur / the big one', variants: ['ಮದ್ದೂರು', 'madduru', 'maddur', 'ದೊಡ್ಡ', 'dodda'], englishVariants: ['maddur', 'big'] },
    ],
    negationMarkers: ['setuve illa', 'ಸೇತುವೆ ಇಲ್ಲ'],
  },
  judgeFlow: {
    // Amendment arithmetic: 90s cold open + relay ≤180s = ≤270s, inside
    // the 2–5 minute judge window with slack — not 90+240=330s.
    targetMinutes: 3,
    coldOpenSeconds: 90,
    beats: [
      { phase: 'listen', seconds: 25, what: 'Chinnu whispers the promise; reading the indirect ask is the first move.' },
      { phase: 'learn', seconds: 25, what: 'Sunitha teaches ಅಣ್ಣಾ not ಸಾರ್; Amit borrows the sentence with chunks.' },
      { phase: 'carry', seconds: 40, what: 'Deliver to Basavaraju uncle; tone decides cold / cheeky / exhale, repair never fails.' },
      { phase: 'repair-slack', seconds: 30, what: 'One repair loop, budgeted — typing time and a second try are inside the 180s, not beyond it.' },
      { phase: 'return', seconds: 35, what: 'Speak the big-bridge reply back to Chinnu, checked: register bent down to a child, not a click.' },
      { phase: 'payoff', seconds: 25, what: 'Bridge counted aloud, diary stamp, then Sunitha leaves Ajji unfinished.' },
    ],
  },
};

const relay2: Relay = {
  id: 'kn-relay-2-ajji-puliyogare',
  kind: 'knot',
  title: 'The Tamarind Is Right',
  routeId: 'kannada',
  language: 'Kannada',
  lang: 'kn-IN',
  estimatedMinutes: 15,
  giver: { id: 'kamala-ajji', name: 'Kamala ajji', age: 74, role: 'steel dabba still warm, two coaches from her son', coach: 'B2', relation: 'elder' },
  receiver: { id: 'prakash', name: 'Prakash', age: 46, role: 'her son; alights at Mandya; has not called in two years', coach: 'S2', relation: 'peer' },
  indirectConfession: {
    scene:
      'At her husband\'s funeral, in front of the relatives, Kamala ajji told Prakash he had come only to sell the house. He left before the coffee. She has packed his favourite puliyogare anyway — she tells Amit about the tamarind, because the other sentence will not come out of her mouth.',
    line: {
      native: 'ಅವನಿಗೆ ಹೇಳಿ — ಪುಳಿಯೋಗರೆ ಮಾಡಿದ್ದೀನಿ. ಹುಣಸೆ ಜಾಸ್ತಿ ಹಾಕಿಲ್ಲ. ಅವನಿಗೆ ಖಾರ ಇಷ್ಟ ಇಲ್ಲ ಅಂತ ನನಗೆ ಗೊತ್ತು.',
      phonetic: 'Avanige hēḷi — puḷiyōgare māḍiddīni. Huṇase jāsti hākilla. Avanige khāra iṣṭa illa anta nanage gottu.',
      gloss: "Tell him — I have made puliyogare. I haven't put extra tamarind. I know he doesn't like spice.",
      chunks: [
        { native: 'ಅವನಿಗೆ ಹೇಳಿ', phonetic: 'avanige hēḷi', gloss: 'tell him' },
        { native: 'ಪುಳಿಯೋಗರೆ ಮಾಡಿದ್ದೀನಿ', phonetic: 'puḷiyōgare māḍiddīni', gloss: 'I have made puliyogare' },
        { native: 'ಹುಣಸೆ ಜಾಸ್ತಿ ಹಾಕಿಲ್ಲ', phonetic: 'huṇase jāsti hākilla', gloss: "I haven't put extra tamarind" },
        { native: 'ಅವನಿಗೆ ಖಾರ ಇಷ್ಟ ಇಲ್ಲ ಅಂತ', phonetic: 'avanige khāra iṣṭa illa anta', gloss: "that he doesn't like spice" },
        { native: 'ನನಗೆ ಗೊತ್ತು', phonetic: 'nanage gottu', gloss: 'I know' },
      ],
    },
    subtext: 'I am sorry, I remember exactly how you like it, please eat. None of those words are in the sentence. All of them are in the dabba.',
    readingHint: 'She talks about tamarind for a full minute. Nobody talks about tamarind for a full minute.',
  },
  learnBeat: {
    teacher: 'Meenakshi aunty (Adda regular, next berth)',
    line: {
      native: 'ಕ್ಷಮೆ ಅಂತ ಹೇಳಬೇಡಿ. ಅಜ್ಜಿ ಆ ಮಾತು ಕೊಟ್ಟಿಲ್ಲ. ಪುಳಿಯೋಗರೆ ಮಾತ್ರ ಕೊಟ್ಟಿದ್ದಾರೆ.',
      phonetic: 'Kṣame anta hēḷabēḍi. Ajji ā mātu koṭṭilla. Puḷiyōgare mātra koṭṭiddāre.',
      gloss: "Don't say the word 'forgiveness'. Ajji didn't give you that word. She gave only puliyogare.",
      chunks: [
        { native: 'ಕ್ಷಮೆ ಅಂತ ಹೇಳಬೇಡಿ', phonetic: 'kṣame anta hēḷabēḍi', gloss: "don't say the word 'forgiveness'" },
        { native: 'ಅಜ್ಜಿ ಆ ಮಾತು ಕೊಟ್ಟಿಲ್ಲ', phonetic: 'ajji ā mātu koṭṭilla', gloss: "Ajji didn't give you that word" },
        { native: 'ಪುಳಿಯೋಗರೆ ಮಾತ್ರ ಕೊಟ್ಟಿದ್ದಾರೆ', phonetic: 'puḷiyōgare mātra koṭṭiddāre', gloss: 'she gave only puliyogare' },
      ],
    },
    registerNote: 'Peer-elder register: ಅಣ್ಣಾ + polite verb + ಸ್ವಲ್ಪ softener. And carry only the words you were given — adding "sorry" puts words in her mouth.',
  },
  sentenceToCarry: {
    native: 'ಅಣ್ಣಾ, ಅಜ್ಜಿ ಪುಳಿಯೋಗರೆ ಮಾಡಿದ್ದಾರೆ. ಹುಣಸೆ ಜಾಸ್ತಿ ಹಾಕಿಲ್ಲ — ನಿಮಗೆ ಖಾರ ಇಷ್ಟ ಇಲ್ಲ ಅಂತ ಅವರಿಗೆ ಗೊತ್ತು. ಸ್ವಲ್ಪ ತಿಂತೀರಾ?',
    phonetic: 'Aṇṇā, ajji puḷiyōgare māḍiddāre. Huṇase jāsti hākilla — nimage khāra iṣṭa illa anta avarige gottu. Svalpa tintīrā?',
    gloss: "Anna, Ajji has made puliyogare. No extra tamarind — she knows you don't like spice. Will you eat a little?",
    chunks: [
      { native: 'ಅಣ್ಣಾ', phonetic: 'aṇṇā', gloss: 'Anna (elder brother)' },
      { native: 'ಅಜ್ಜಿ ಪುಳಿಯೋಗರೆ ಮಾಡಿದ್ದಾರೆ', phonetic: 'ajji puḷiyōgare māḍiddāre', gloss: 'Ajji has made puliyogare' },
      { native: 'ಹುಣಸೆ ಜಾಸ್ತಿ ಹಾಕಿಲ್ಲ', phonetic: 'huṇase jāsti hākilla', gloss: 'no extra tamarind' },
      { native: 'ನಿಮಗೆ ಖಾರ ಇಷ್ಟ ಇಲ್ಲ ಅಂತ', phonetic: 'nimage khāra iṣṭa illa anta', gloss: "that you don't like spice" },
      { native: 'ಅವರಿಗೆ ಗೊತ್ತು', phonetic: 'avarige gottu', gloss: 'she knows' },
      { native: 'ಸ್ವಲ್ಪ ತಿಂತೀರಾ', phonetic: 'svalpa tintīrā', gloss: 'will you eat a little' },
    ],
  },
  register: {
    target: 'peer',
    mustHave: ['kinship', 'polite-verb', 'softener'],
    kinshipTerms: KINSHIP_PEER,
    politeMarkers: POLITE,
    politePronouns: POLITE_PRONOUNS,
    familiarMarkers: FAMILIAR,
    familiarVerbMarkers: FAMILIAR_VERBS,
    formalMarkers: FORMAL,
    // ಕ್ಷಮಿಸಿ/kshamisi is NOT a softener here — it is the forbidden apology.
    softeners: SOFTENERS_NO_APOLOGY,
    intentGroups: [
      { id: 'giver', label: 'that his mother / Ajji made it', variants: ['ಅಜ್ಜಿ', 'ajji', 'ನಿಮ್ಮ ಅಮ್ಮ', 'nimma amma', 'ಅಮ್ಮ ಮಾಡಿದ್ದಾರೆ', 'amma madiddare'], englishVariants: ['ajji', 'mother', 'mom'] },
      { id: 'puliyogare', label: 'the puliyogare she made', variants: ['ಪುಳಿಯೋಗರೆ', 'puliyogare', 'puliyogre'], englishVariants: ['puliyogare', 'tamarind rice'] },
      { id: 'tamarind', label: 'no extra tamarind / she remembered the spice', variants: ['ಹುಣಸೆ', 'hunase', 'ಖಾರ', 'khara'], englishVariants: ['tamarind', 'spice', 'spicy'] },
      { id: 'eat', label: 'asking him to eat a little', variants: ['ತಿಂತೀರಾ', 'tintira', 'tinteera', 'ತಿನ್ನಿ', 'tinni', 'ತಿನ್ನು', 'tinnu', 'ಊಟ', 'uta'], englishVariants: ['eat', 'taste'] },
    ],
    forbiddenMarkers: APOLOGY_FORBIDDEN,
    forbiddenVerdict: 'repair',
    forbiddenHint: 'You added a word she never gave you. Ajji gave puliyogare, not "sorry" — in any form, in either script. Carry only what she packed.',
    negationMarkers: ['tintira beda', 'ತಿಂತೀರಾ ಬೇಡ', 'beda tintira', 'tinnabedi', 'ತಿನ್ನಬೇಡಿ', 'jasti hakiddare', 'ಜಾಸ್ತಿ ಹಾಕಿದ್ದಾರೆ', 'jasti hakidare', 'nanu puliyogare madiddini', 'naanu puliyogare madiddini', 'nanu madiddini', 'ನಾನು ಮಾಡಿದ್ದೀನಿ', 'illa andre nodu', 'ಇಲ್ಲಾಂದ್ರೆ ನೋಡು'],
    negationHint: 'That inverted her sentence — extra tamarind, do not eat, or you made it yourself. She made it, no extra tamarind, and the ask is: ಸ್ವಲ್ಪ ತಿಂತೀರಾ?',
  },
  toneOutcomes: {
    exhale: {
      reaction: { native: 'ಹುಣಸೆ... ಸರಿ ಇದೆ.', phonetic: 'Huṇase... sari ide.', gloss: 'The tamarind... is right.' },
      compartmentLine: 'Prakash takes the dabba with both hands and eats standing in the aisle. The card squad, for once, says nothing at all.',
      coachHint: 'You carried the tamarind and left the sorry where she left it — inside it.',
    },
    cold: {
      reaction: { native: 'ಸರಿ, ಇಡಿ ಅಲ್ಲಿ.', phonetic: 'Sari, iḍi alli.', gloss: 'Fine, keep it there.' },
      compartmentLine: 'Delivered like a parcel, received like a parcel. The dabba cools on the berth between them.',
      coachHint: '"Sir" and textbook words turned a mother into a catering service. ಅಣ್ಣಾ, ಸ್ವಲ್ಪ, and the tamarind detail — that is the warmth.',
    },
    cheeky: {
      reaction: { native: 'ನೀನು ಯಾರು? ಅಜ್ಜಿ ಕಳಿಸಿದ್ರಾ?', phonetic: 'Nīnu yāru? Ajji kaḷisidrā?', gloss: 'Who are you? Did Ajji send you?' },
      compartmentLine: 'He is not angry at Amit. He is angry that a stranger is standing where his mother should be, talking like a friend.',
      coachHint: 'He is 46 and grieving sideways. Familiar verbs make you a peer; you are a messenger. ಅಣ್ಣಾ and -īri keep the road open.',
    },
    repair: {
      reaction: { native: 'ಅವಳು ಹಾಗೆ ಹೇಳಿದ್ರಾ? ನಿಜವಾಗ್ಲೂ?', phonetic: 'Avaḷu hāge hēḷidrā? Nijavāglū?', gloss: 'Did she say that? Really?' },
      compartmentLine: 'Hope and suspicion in the same breath. Whatever Amit answers next decides whether the dabba opens.',
      coachHint: 'Answer honestly: she said puliyogare, tamarind, no extra spice. Nothing more — and that is not nothing.',
    },
  },
  reply: {
    line: {
      native: 'ನಾನೂ ಕಾಯ್ತಿದ್ದೆ — ಅವಳು ಕರೀತಾಳೆ ಅಂತ. ಫೋನ್ ನೋಡ್ತಾನೇ ಇದ್ದೆ. ಅವಳಿಗೆ ಹೇಳಿ, ಮಂಡ್ಯದಲ್ಲಿ ಇಳೀತೀನಿ, ಆದ್ರೆ ಸಂಜೆ ಕರೆ ಮಾಡ್ತೀನಿ.',
      phonetic: 'Nānū kāytidde — avaḷu karītāḷe anta. Phōn nōḍtānē idde. Avaḷige hēḷi, Maṇḍyadalli iḷītīni, ādre sanje kare māḍtīni.',
      gloss: 'I too was waiting — for her to call. I kept looking at the phone. Tell her, I alight at Mandya, but I will call in the evening.',
      chunks: [
        { native: 'ನಾನೂ ಕಾಯ್ತಿದ್ದೆ', phonetic: 'nānū kāytidde', gloss: 'I too was waiting' },
        { native: 'ಅವಳು ಕರೀತಾಳೆ ಅಂತ', phonetic: 'avaḷu karītāḷe anta', gloss: 'for her to call' },
        { native: 'ಫೋನ್ ನೋಡ್ತಾನೇ ಇದ್ದೆ', phonetic: 'phōn nōḍtānē idde', gloss: 'I kept looking at the phone' },
        { native: 'ಅವಳಿಗೆ ಹೇಳಿ', phonetic: 'avaḷige hēḷi', gloss: 'tell her' },
        { native: 'ಮಂಡ್ಯದಲ್ಲಿ ಇಳೀತೀನಿ', phonetic: 'Maṇḍyadalli iḷītīni', gloss: 'I alight at Mandya' },
        { native: 'ಆದ್ರೆ ಸಂಜೆ ಕರೆ ಮಾಡ್ತೀನಿ', phonetic: 'ādre sanje kare māḍtīni', gloss: 'but I will call in the evening' },
      ],
    },
    counterConfession: 'Two years of silence, and both of them were waiting for the other to call first. The phone was looked at. The dabba was packed.',
    carryBack: {
      native: 'ಅಜ್ಜಿ, ಅಣ್ಣಾ ತಿಂದ್ರು. "ನಾನೂ ಕಾಯ್ತಿದ್ದೆ" ಅಂದ್ರು. ಸಂಜೆ ಕರೆ ಮಾಡ್ತಾರಂತೆ.',
      phonetic: 'Ajji, aṇṇā tindru. "Nānū kāytidde" andru. Sanje kare māḍtārante.',
      gloss: "Ajji, anna ate. He said, 'I too was waiting.' He says he will call in the evening.",
      chunks: [
        { native: 'ಅಜ್ಜಿ ಅಣ್ಣಾ ತಿಂದ್ರು', phonetic: 'ajji aṇṇā tindru', gloss: 'Ajji, anna ate' },
        { native: 'ನಾನೂ ಕಾಯ್ತಿದ್ದೆ ಅಂದ್ರು', phonetic: 'nānū kāytidde andru', gloss: "he said 'I too was waiting'" },
        { native: 'ಸಂಜೆ ಕರೆ ಮಾಡ್ತಾರಂತೆ', phonetic: 'sanje kare māḍtārante', gloss: 'he says he will call in the evening' },
      ],
    },
    payoffLine: 'Ajji does not cry. She asks, "ಹುಣಸೆ ಸರಿ ಇತ್ತಾ?" — was the tamarind right? — and starts planning what to pack for the phone call, as if a call could be fed.',
  },
  alightStation: { name: 'Mandya', native: 'ಮಂಡ್ಯ', who: 'receiver', minutesFromBoarding: 105, haltMinutes: 2 },
  stamp: {
    id: 'stamp-carry-without-adding',
    canDo: 'Carried one sentence without adding words that were never given to me, once, with help — and brought his reply back to her.',
    diaryLine: 'Two years, one dabba. The apology was in the tamarind, where she put it.',
  },
  returnRegister: {
    target: 'elder',
    mustHave: ['kinship', 'polite-verb'],
    kinshipTerms: KINSHIP_ELDER,
    // Respectful third-person report forms count as the polite verb here:
    // he ate / he said / he will call, said of a son to his mother.
    politeMarkers: [...POLITE, 'ತಿಂದ್ರು', 'tindru', 'ಅಂದ್ರು', 'andru', 'ಮಾಡ್ತಾರಂತೆ', 'madtarante', 'ಹೇಳಿದ್ರು', 'helidru'],
    politePronouns: POLITE_PRONOUNS,
    familiarMarkers: FAMILIAR,
    familiarVerbMarkers: FAMILIAR_VERBS,
    formalMarkers: FORMAL,
    softeners: SOFTENERS_NO_APOLOGY,
    intentGroups: [
      { id: 'ate', label: 'that he ate', variants: ['ತಿಂದ್ರು', 'tindru', 'ತಿಂದ', 'tinda'], englishVariants: ['ate'] },
      { id: 'evening', label: 'the evening', variants: ['ಸಂಜೆ', 'sanje'], englishVariants: ['evening'] },
      { id: 'call', label: 'that he will call', variants: ['ಕರೆ', 'kare', 'ಫೋನ್', 'phone', 'fonu'], englishVariants: ['call', 'phone'] },
    ],
    forbiddenMarkers: APOLOGY_FORBIDDEN,
    forbiddenVerdict: 'repair',
    forbiddenHint: 'Do not carry an apology back either — he gave you "I too was waiting" and an evening call. Carry those.',
    negationMarkers: ['kare madalla', 'ಕರೆ ಮಾಡಲ್ಲ', 'madalla', 'ಮಾಡಲ್ಲ', 'tindilla', 'ತಿಂದಿಲ್ಲ'],
  },
  signposts: [
    { kind: 'adda', line: 'Meenakshi aunty: "In the Adda we have known about the dabba for two years. Knowing is not carrying."' },
    { kind: 'regular', line: 'The chai anna, refilling without being asked: "Prakash anna takes coffee with less sugar. Ajji knows. I know. Now you know."' },
    { kind: 'khidki', line: 'Ajji, to the window: "When the Khidki song plays, even your Nana stopped talking. Some sentences need music first."' },
  ],
  adhuriReturnHint: 'The dabba will travel again next month, same train. Prakash will be looking at his phone — but this time he may be the one who packed something.',
};

const relay3b: Relay = {
  id: 'kn-relay-3b-imran-job',
  kind: 'squeeze',
  title: 'The Auto Is My Friend',
  routeId: 'kannada',
  language: 'Kannada',
  lang: 'kn-IN',
  estimatedMinutes: 4,
  giver: { id: 'imran', name: 'Imran', age: 31, role: 'offer letter folded in his shirt pocket; alights at Srirangapatna', coach: 'S2', relation: 'peer' },
  receiver: { id: 'rahim', name: 'Rahim uncle', age: 67, role: 'his father; drives an auto; will not take money from his son', coach: 'B2', relation: 'elder' },
  indirectConfession: {
    scene:
      'Imran has read the offer letter eleven times. His father is two coaches away and will not take a rupee from him directly — pride runs in the family like a route number. So the news has to arrive sideways, from a stranger, before Imran alights.',
    line: {
      native: 'ಅಪ್ಪ ನನ್ನ ಹತ್ರ ದುಡ್ಡು ತಗೊಳ್ಳಲ್ಲ. ಆದ್ರೆ ನಾನು ಹೇಳಿದ್ರೆ ಕೇಳ್ತಾರೆ. ಅವರಿಗೆ ಹೇಳಿ — ಕೆಲಸ ಸಿಕ್ತು ಅಂತ.',
      phonetic: 'Appa nanna hatra duḍḍu tagoḷḷalla. Ādre nānu hēḷidre kēḷtāre. Avarige hēḷi — kelasa siktu anta.',
      gloss: "Father won't take money from me. But if I say it, he listens. Tell him — that I got the job.",
      chunks: [
        { native: 'ಅಪ್ಪ ನನ್ನ ಹತ್ರ ದುಡ್ಡು ತಗೊಳ್ಳಲ್ಲ', phonetic: 'appa nanna hatra duḍḍu tagoḷḷalla', gloss: "Father won't take money from me" },
        { native: 'ಆದ್ರೆ ನಾನು ಹೇಳಿದ್ರೆ ಕೇಳ್ತಾರೆ', phonetic: 'ādre nānu hēḷidre kēḷtāre', gloss: 'but if I say it, he listens' },
        { native: 'ಅವರಿಗೆ ಹೇಳಿ', phonetic: 'avarige hēḷi', gloss: 'tell him (respectful)' },
        { native: 'ಕೆಲಸ ಸಿಕ್ತು ಅಂತ', phonetic: 'kelasa siktu anta', gloss: 'that I got the job' },
      ],
    },
    subtext: 'Tell my father he can rest, in a way that does not make rest sound like retirement, or love sound like charity.',
    readingHint: 'The job is the news. The auto is the argument. Both have to arrive.',
  },
  learnBeat: {
    teacher: 'Imran',
    line: {
      native: 'ಅಂಕಲ್ ಅಂತ ಕರೀರಿ, ಸಾರ್ ಬೇಡ. ಅಪ್ಪನಿಗೆ ಸಾರ್ ಅಂದ್ರೆ ನಗ್ತಾರೆ.',
      phonetic: 'Aṅkal anta karīri, sār bēḍa. Appanige sār andre nagtāre.',
      gloss: "Call him 'uncle', not 'sir'. If you call my father 'sir', he will laugh.",
      chunks: [
        { native: 'ಅಂಕಲ್ ಅಂತ ಕರೀರಿ', phonetic: 'aṅkal anta karīri', gloss: "call him 'uncle'" },
        { native: 'ಸಾರ್ ಬೇಡ', phonetic: 'sār bēḍa', gloss: "not 'sir'" },
        { native: 'ಅಪ್ಪನಿಗೆ ಸಾರ್ ಅಂದ್ರೆ', phonetic: 'appanige sār andre', gloss: "if you call father 'sir'" },
        { native: 'ನಗ್ತಾರೆ', phonetic: 'nagtāre', gloss: 'he will laugh' },
      ],
    },
    registerNote: 'Elder register again — but the softener here is the quoted son: "ಅಪ್ಪಾ" inside the message does the softening.',
  },
  sentenceToCarry: {
    native: 'ಅಂಕಲ್, ಇಮ್ರಾನ್‌ಗೆ ಬೆಂಗಳೂರಿನಲ್ಲಿ ಕೆಲಸ ಸಿಕ್ತು. "ಅಪ್ಪಾ, ಇನ್ನು ಆಟೋ ಓಡಿಸಬೇಡಿ, ಮನೇಲಿ ಆರಾಮಾಗಿರಿ" ಅಂತ ಅವರು ಹೇಳಿದ್ರು.',
    phonetic: 'Aṅkal, Imrān-ge Beṅgaḷūrinalli kelasa siktu. "Appā, innu āṭō ōḍisabēḍi, manēli ārāmāgiri" anta avaru hēḷidru.',
    gloss: "Uncle, Imran got a job in Bengaluru. 'Appa, don't drive the auto anymore, rest at home' — that is what he said.",
    chunks: [
      { native: 'ಅಂಕಲ್', phonetic: 'aṅkal', gloss: 'Uncle' },
      { native: 'ಇಮ್ರಾನ್‌ಗೆ ಬೆಂಗಳೂರಿನಲ್ಲಿ', phonetic: 'Imrān-ge Beṅgaḷūrinalli', gloss: 'to Imran, in Bengaluru' },
      { native: 'ಕೆಲಸ ಸಿಕ್ತು', phonetic: 'kelasa siktu', gloss: 'got a job' },
      { native: 'ಅಪ್ಪಾ ಇನ್ನು ಆಟೋ ಓಡಿಸಬೇಡಿ', phonetic: 'appā innu āṭō ōḍisabēḍi', gloss: "Appa, don't drive the auto anymore" },
      { native: 'ಮನೇಲಿ ಆರಾಮಾಗಿರಿ', phonetic: 'manēli ārāmāgiri', gloss: 'rest at home' },
      { native: 'ಅಂತ ಅವರು ಹೇಳಿದ್ರು', phonetic: 'anta avaru hēḷidru', gloss: 'is what he said' },
    ],
  },
  register: {
    target: 'elder',
    mustHave: ['kinship', 'polite-verb'],
    kinshipTerms: KINSHIP_RAHIM,
    politeMarkers: POLITE,
    politePronouns: POLITE_PRONOUNS,
    familiarMarkers: FAMILIAR,
    familiarVerbMarkers: FAMILIAR_VERBS,
    formalMarkers: FORMAL,
    softeners: SOFTENERS,
    intentGroups: [
      { id: 'job', label: 'the job', variants: ['ಕೆಲಸ', 'kelasa', 'ಉದ್ಯೋಗ', 'udyoga'], englishVariants: ['job', 'work'] },
      { id: 'got-it', label: 'that he got it', variants: ['ಸಿಕ್ತು', 'siktu', 'ಸಿಕ್ಕಿದೆ', 'sikkide', 'ಸಿಕ್ಕಿತು', 'sikkitu'], englishVariants: ['got'] },
      { id: 'auto', label: 'the auto', variants: ['ಆಟೋ', 'ato', 'auto'], englishVariants: ['auto'] },
      { id: 'rest', label: 'rest / no more driving', variants: ['ಓಡಿಸಬೇಡಿ', 'odisabedi', 'ಆರಾಮ', 'arama', 'ವಿಶ್ರಾಂತಿ', 'vishranti', 'ಬೇಡ', 'beda', 'ತಗೊಳ್ಳಿ', 'tagolli'], englishVariants: ['rest', 'stop driving'] },
    ],
    negationMarkers: ['sikkilla', 'ಸಿಕ್ಕಿಲ್ಲ', 'kelasa sikkilla', 'ಕೆಲಸ ಸಿಕ್ಕಿಲ್ಲ'],
    negationHint: 'That said he did NOT get the job — the promise inverted. ಕೆಲಸ ಸಿಕ್ತು, plainly: he got it.',
  },
  toneOutcomes: {
    exhale: {
      reaction: { native: 'ಕೆಲಸ ಸಿಕ್ತಾ? ಸರಿ. ಸಂಜೆ ಬೇಗ ಬರ್ತೀನಿ.', phonetic: 'Kelasa siktā? Sari. Sanje bēga bartīni.', gloss: 'He got the job? Alright. I will come home early in the evening.' },
      compartmentLine: 'Rahim uncle repeats "kelasa siktu" to the window, testing how it sounds as a fact about his family.',
      coachHint: 'Quoting the son ("ಅಪ್ಪಾ...") let the father hear love without being cornered by it.',
    },
    cold: {
      reaction: { native: 'ಸರಿ, ಹೇಳಿ ಅವನಿಗೆ — ನಾನು ನೋಡ್ಕೋತೀನಿ.', phonetic: 'Sari, hēḷi avanige — nānu nōḍkōtīni.', gloss: 'Fine, tell him — I will manage.' },
      compartmentLine: 'News received, pride intact, nothing moved. The auto will run tomorrow exactly as long as today.',
      coachHint: 'Textbook words made it an announcement. ಅಂಕಲ್ and the son\'s own "ಅಪ್ಪಾ" make it a family sentence.',
    },
    cheeky: {
      reaction: { native: 'ಏಯ್, ನೀನು ಯಾರು ಹೇಳೋಕೆ?', phonetic: 'Ēy, nīnu yāru hēḷōke?', gloss: 'Hey, who are you to tell me?' },
      compartmentLine: 'Forty years of auto routes look at Amit over the newspaper. The bay waits to see if he knows how to apologise in Kannada.',
      coachHint: 'ಬಿಡು to a 67-year-old is an order. ಓಡಿಸಬೇಡಿ is a request. Same meaning, different relationship.',
    },
    repair: {
      reaction: { native: 'ಏನು? ಕೆಲಸ ಏನು ಅಂದ್ರಿ?', phonetic: 'Ēnu? Kelasa ēnu andri?', gloss: 'What? What job did you say?' },
      compartmentLine: 'He is asking because he wants it to be true. Amit gets to say it again, slower.',
      coachHint: 'Job first, auto second, ಅಂಕಲ್ in front. He is already listening — meet him halfway.',
    },
  },
  reply: {
    line: {
      native: 'ಅವನಿಗೆ ಹೇಳಿ — ಆಟೋ ನನ್ನ ಸ್ನೇಹಿತ. ಆದ್ರೆ ಸಂಜೆ ಬೇಗ ಮನೆಗೆ ಬರ್ತೀನಿ. ಅವನು ಊಟ ಮಾಡ್ಲಿ.',
      phonetic: 'Avanige hēḷi — āṭō nanna snēhita. Ādre sanje bēga manege bartīni. Avanu ūṭa māḍli.',
      gloss: 'Tell him — the auto is my friend. But I will come home early in the evening. Let him eat.',
      chunks: [
        { native: 'ಅವನಿಗೆ ಹೇಳಿ', phonetic: 'avanige hēḷi', gloss: 'tell him' },
        { native: 'ಆಟೋ ನನ್ನ ಸ್ನೇಹಿತ', phonetic: 'āṭō nanna snēhita', gloss: 'the auto is my friend' },
        { native: 'ಆದ್ರೆ ಸಂಜೆ ಬೇಗ', phonetic: 'ādre sanje bēga', gloss: 'but early in the evening' },
        { native: 'ಮನೆಗೆ ಬರ್ತೀನಿ', phonetic: 'manege bartīni', gloss: 'I will come home' },
        { native: 'ಅವನು ಊಟ ಮಾಡ್ಲಿ', phonetic: 'avanu ūṭa māḍli', gloss: 'let him eat' },
      ],
    },
    counterConfession: 'He will not surrender the auto — it is his friend, his forty years. But evenings, he can give. That is not a defeat; that is the negotiation of a lifetime, concluded in one sentence.',
    carryBack: {
      native: 'ಇಮ್ರಾನ್, ಅಂಕಲ್ ಹೇಳಿದ್ರು — ಆಟೋ ಅವರ ಸ್ನೇಹಿತ. ಆದ್ರೆ ಸಂಜೆ ಬೇಗ ಮನೆಗೆ ಬರ್ತಾರಂತೆ.',
      phonetic: 'Imrān, aṅkal hēḷidru — āṭō avara snēhita. Ādre sanje bēga manege bartārante.',
      gloss: 'Imran, uncle said — the auto is his friend. But he says he will come home early in the evening.',
      chunks: [
        { native: 'ಇಮ್ರಾನ್ ಅಂಕಲ್ ಹೇಳಿದ್ರು', phonetic: 'Imrān aṅkal hēḷidru', gloss: 'Imran, uncle said' },
        { native: 'ಆಟೋ ಅವರ ಸ್ನೇಹಿತ', phonetic: 'āṭō avara snēhita', gloss: 'the auto is his friend' },
        { native: 'ಆದ್ರೆ ಸಂಜೆ ಬೇಗ', phonetic: 'ādre sanje bēga', gloss: 'but early in the evening' },
        { native: 'ಮನೆಗೆ ಬರ್ತಾರಂತೆ', phonetic: 'manege bartārante', gloss: 'he says he will come home' },
      ],
    },
    payoffLine: 'Imran laughs once, loudly, on the platform edge — "friend, he says" — and boards his bus still smiling. Evenings. It is enough to start.',
  },
  alightStation: { name: 'Srirangapatna', native: 'ಶ್ರೀರಂಗಪಟ್ಟಣ', who: 'giver', minutesFromBoarding: 140, haltMinutes: 2 },
  stamp: {
    id: 'stamp-quote-the-son',
    canDo: 'Carried a son\'s news to his father once, with help, without cornering his pride — and brought the evenings answer back.',
    diaryLine: 'The auto is his friend. Evenings are the family\'s. Both sentences survived the journey.',
  },
  returnRegister: {
    target: 'peer',
    mustHave: ['warmth'],
    kinshipTerms: KINSHIP_PEER,
    politeMarkers: POLITE,
    politePronouns: POLITE_PRONOUNS,
    familiarMarkers: FAMILIAR,
    familiarVerbMarkers: FAMILIAR_VERBS,
    formalMarkers: FORMAL,
    softeners: SOFTENERS,
    warmthMarkers: ['ಇಮ್ರಾನ್', 'imran', 'ಅಣ್ಣಾ', 'anna', 'annaa'],
    intentGroups: [
      { id: 'auto', label: 'the auto', variants: ['ಆಟೋ', 'ato', 'auto'], englishVariants: ['auto'] },
      { id: 'evenings', label: 'evenings / coming home early', variants: ['ಸಂಜೆ', 'sanje', 'ಸ್ನೇಹಿತ', 'snehita'], englishVariants: ['evening', 'friend'] },
    ],
    negationMarkers: ['baralla', 'ಬರಲ್ಲ', 'manege baralla'],
  },
  signposts: [
    { kind: 'regular', line: 'Imran: "Rafiuddin sir has heard every version of this fight. Ask him — no, don\'t. He will make me say it myself."' },
  ],
  adhuriReturnHint: 'Imran will ride again on his first salary day. The auto will still be running — but maybe only mornings, and he will want to hear it from his father\'s mouth.',
};

const relay3: Relay = {
  id: 'kn-relay-3-squeeze-srirangapatna',
  kind: 'squeeze',
  title: 'Two Owners, One Station',
  routeId: 'kannada',
  language: 'Kannada',
  lang: 'kn-IN',
  estimatedMinutes: 4,
  giver: { id: 'lakshmi', name: 'Lakshmi', age: 34, role: 'night-shift nurse; alights at Srirangapatna for work', coach: 'B2', relation: 'peer' },
  receiver: { id: 'arjun', name: 'Arjun', age: 9, role: 'her son, travelling on to Mysuru with his ajji', coach: 'B2', relation: 'child' },
  indirectConfession: {
    scene:
      'Lakshmi packs Arjun\'s tiffin with an extra banana he did not ask for, twice. She alights at Srirangapatna for the night shift; he rides on with his ajji. She tells Amit about the crying before it happens, the way mothers rehearse weather.',
    line: {
      native: 'ಅವನು ಅಳ್ತಾನೆ ಅಂತ ಗೊತ್ತು. ಆದ್ರೆ ಕೆಲಸ ಬಿಡೋಕೆ ಆಗಲ್ಲ. ಅವನಿಗೆ ಹೇಳಿ — ಅಮ್ಮ ಸಂಜೆ ಕರೆ ಮಾಡ್ತಾಳೆ ಅಂತ.',
      phonetic: 'Avanu aḷtāne anta gottu. Ādre kelasa biḍōke āgalla. Avanige hēḷi — amma sanje kare māḍtāḷe anta.',
      gloss: 'I know he will cry. But I cannot leave work. Tell him — that mother will call in the evening.',
      chunks: [
        { native: 'ಅವನು ಅಳ್ತಾನೆ ಅಂತ ಗೊತ್ತು', phonetic: 'avanu aḷtāne anta gottu', gloss: 'I know he will cry' },
        { native: 'ಆದ್ರೆ ಕೆಲಸ ಬಿಡೋಕೆ ಆಗಲ್ಲ', phonetic: 'ādre kelasa biḍōke āgalla', gloss: 'but I cannot leave work' },
        { native: 'ಅವನಿಗೆ ಹೇಳಿ', phonetic: 'avanige hēḷi', gloss: 'tell him' },
        { native: 'ಅಮ್ಮ ಸಂಜೆ ಕರೆ ಮಾಡ್ತಾಳೆ ಅಂತ', phonetic: 'amma sanje kare māḍtāḷe anta', gloss: 'that mother will call in the evening' },
      ],
    },
    subtext: 'Promise him the evening call in words a nine-year-old can hold. Do not promise what the shift may not allow beyond that.',
    readingHint: 'The extra banana is the confession. The call is the sentence.',
  },
  learnBeat: {
    teacher: 'Chai anna (passing, kettle in hand)',
    line: {
      native: 'ಮಗುವಿಗೆ "ನೀವು" ಅಂದ್ರೆ ದೂರ. "ನೀನು" ಅಂತ ಹೇಳು, ಹತ್ರ ಆಗ್ತಾನೆ.',
      phonetic: 'Maguvige "nīvu" andre dūra. "Nīnu" anta hēḷu, hatra āgtāne.',
      gloss: "To a child, 'neevu' (polite you) is distance. Say 'neenu' (familiar you) — he will come close.",
      chunks: [
        { native: 'ಮಗುವಿಗೆ ನೀವು ಅಂದ್ರೆ ದೂರ', phonetic: 'maguvige nīvu andre dūra', gloss: "to a child, 'neevu' is distance" },
        { native: 'ನೀನು ಅಂತ ಹೇಳು', phonetic: 'nīnu anta hēḷu', gloss: "say 'neenu'" },
        { native: 'ಹತ್ರ ಆಗ್ತಾನೆ', phonetic: 'hatra āgtāne', gloss: 'he will come close' },
      ],
    },
    registerNote: 'Child register inverts the elder rule: familiar ನೀನು + name + ಸರಿನಾ warmth. Polite -īri to a child reads as a stranger, or a scolding coming.',
  },
  sentenceToCarry: {
    native: 'ಅರ್ಜುನ್, ಅಮ್ಮ ಸಂಜೆ ಕರೆ ಮಾಡ್ತಾಳೆ. ನೀನು ಅಜ್ಜಿ ಹತ್ರ ಊಟ ಮಾಡು, ಸರಿನಾ? ಅಮ್ಮ ನಿನ್ನ ಫೋಟೋ ನೋಡ್ತಾಳೆ.',
    phonetic: 'Arjun, amma sanje kare māḍtāḷe. Nīnu ajji hatra ūṭa māḍu, sarinā? Amma ninna phōṭō nōḍtāḷe.',
    gloss: 'Arjun, mother will call in the evening. You eat with ajji, okay? Mother will look at your photo.',
    chunks: [
      { native: 'ಅರ್ಜುನ್', phonetic: 'Arjun', gloss: 'Arjun' },
      { native: 'ಅಮ್ಮ ಸಂಜೆ ಕರೆ ಮಾಡ್ತಾಳೆ', phonetic: 'amma sanje kare māḍtāḷe', gloss: 'mother will call in the evening' },
      { native: 'ನೀನು ಅಜ್ಜಿ ಹತ್ರ', phonetic: 'nīnu ajji hatra', gloss: 'you, with ajji' },
      { native: 'ಊಟ ಮಾಡು ಸರಿನಾ', phonetic: 'ūṭa māḍu sarinā', gloss: 'eat, okay' },
      { native: 'ಅಮ್ಮ ನಿನ್ನ ಫೋಟೋ ನೋಡ್ತಾಳೆ', phonetic: 'amma ninna phōṭō nōḍtāḷe', gloss: 'mother will look at your photo' },
    ],
  },
  register: {
    target: 'child',
    mustHave: ['familiar-verb', 'warmth'],
    kinshipTerms: KINSHIP_ELDER,
    politeMarkers: POLITE,
    politePronouns: POLITE_PRONOUNS,
    familiarMarkers: FAMILIAR,
    familiarVerbMarkers: FAMILIAR_VERBS,
    formalMarkers: FORMAL,
    softeners: SOFTENERS,
    warmthMarkers: ['ಅರ್ಜುನ್', 'arjun', 'ಸರಿನಾ', 'sarina', 'ಮಗಾ', 'maga', 'ಪುಟ್ಟ', 'putta'],
    intentGroups: [
      { id: 'mother', label: 'mother / amma', variants: ['ಅಮ್ಮ', 'amma', 'ತಾಯಿ', 'tayi'], englishVariants: ['mother', 'mom'] },
      // The promise is a conjunction: evening AND call. ಸಂಜೆ alone is weather.
      { id: 'evening', label: 'the evening', variants: ['ಸಂಜೆ', 'sanje'], englishVariants: ['evening'] },
      { id: 'call', label: 'that mother will call', variants: ['ಕರೆ', 'kare', 'ಫೋನ್', 'phone', 'fonu'], englishVariants: ['call', 'phone'] },
      { id: 'eat', label: 'eat with ajji', variants: ['ಊಟ', 'uta', 'ತಿನ್ನು', 'tinnu'], englishVariants: ['eat', 'food'] },
    ],
    forbiddenMarkers: ['ಓಡಿಹೋದ್ಲು', 'odihodlu', 'ಬರಲ್ಲ', 'baralla'],
    forbiddenVerdict: 'cheeky',
    forbiddenHint: 'Teasing a child about his mother leaving is not warmth. Promise the call; keep the joke for the card squad.',
    negationMarkers: ['kare madalla', 'ಕರೆ ಮಾಡಲ್ಲ', 'madalla', 'ಮಾಡಲ್ಲ', 'kare illa', 'ಕರೆ ಇಲ್ಲ', 'sanje kare illa'],
    negationHint: 'That promised the opposite — that mother will NOT call. The sentence he can hold is: ಅಮ್ಮ ಸಂಜೆ ಕರೆ ಮಾಡ್ತಾಳೆ.',
  },
  toneOutcomes: {
    exhale: {
      reaction: { native: 'ಸರಿ. ಅಮ್ಮನಿಗೆ ಹೇಳಿ, ನಾನು ಅಳಲ್ಲ.', phonetic: 'Sari. Ammanige hēḷi, nānu aḷalla.', gloss: "Okay. Tell mother, I won't cry." },
      compartmentLine: 'Arjun nods like a small station master accepting a schedule. His ajji\'s hand finds his shoulder. The bay relaxes.',
      coachHint: 'Name + ನೀನು + ಸರಿನಾ: the child register is closeness, offered plainly.',
    },
    cold: {
      reaction: { native: 'ಅಜ್ಜಿ, ಇವರು ಯಾರು?', phonetic: 'Ajji, ivaru yāru?', gloss: 'Ajji, who is this person?' },
      compartmentLine: 'Polite words from a stranger sound like an official notice. Arjun goes behind his ajji, banana and all.',
      coachHint: 'ನೀವು to a nine-year-old is a wall. ನೀನು, his name, ಸರಿನಾ — come down to his height.',
    },
    cheeky: {
      reaction: { native: 'ಅಮ್ಮ ಬರಲ್ಲ ಅಂದ್ರೆ?', phonetic: 'Amma baralla andre?', gloss: "What if mother doesn't come?" },
      compartmentLine: 'The joke landed where the fear lives. His ajji glares at Amit with forty years of practice.',
      coachHint: 'Never tease the exact thing a child is afraid of. Promise the evening call, plainly, twice if needed.',
    },
    repair: {
      reaction: { native: 'ಏನು ಹೇಳಿದ್ರಿ?', phonetic: 'Ēnu hēḷidri?', gloss: 'What did you say?' },
      compartmentLine: 'He is listening with his whole face. The sentence just has not arrived yet.',
      coachHint: 'Amma, evening call, eat with ajji. Three small pieces, his name first.',
    },
  },
  reply: {
    line: {
      native: 'ಅಮ್ಮನಿಗೆ ಹೇಳಿ — ನಾನು ಅಳಲ್ಲ. ಅಜ್ಜಿ ಹತ್ರ ಊಟ ಮಾಡ್ತೀನಿ. ಫೋಟೋ ಕಳಿಸ್ತೀನಿ.',
      phonetic: 'Ammanige hēḷi — nānu aḷalla. Ajji hatra ūṭa māḍtīni. Phōṭō kaḷistīni.',
      gloss: "Tell mother — I won't cry. I will eat with ajji. I will send a photo.",
      chunks: [
        { native: 'ಅಮ್ಮನಿಗೆ ಹೇಳಿ', phonetic: 'ammanige hēḷi', gloss: 'tell mother' },
        { native: 'ನಾನು ಅಳಲ್ಲ', phonetic: 'nānu aḷalla', gloss: "I won't cry" },
        { native: 'ಅಜ್ಜಿ ಹತ್ರ ಊಟ ಮಾಡ್ತೀನಿ', phonetic: 'ajji hatra ūṭa māḍtīni', gloss: 'I will eat with ajji' },
        { native: 'ಫೋಟೋ ಕಳಿಸ್ತೀನಿ', phonetic: 'phōṭō kaḷistīni', gloss: 'I will send a photo' },
      ],
    },
    counterConfession: 'He is performing bravery for his mother, exactly as she performed calm for him. Both of them know. Both of them accept the performance as love.',
    carryBack: {
      native: 'ಅಕ್ಕಾ, ಅವನು ಅಳಲ್ಲ ಅಂದ. ಊಟ ಮಾಡ್ತಾನೆ, ಫೋಟೋ ಕಳಿಸ್ತಾನೆ.',
      phonetic: 'Akkā, avanu aḷalla anda. Ūṭa māḍtāne, phōṭō kaḷistāne.',
      gloss: "Akka, he said he won't cry. He will eat, he will send a photo.",
      chunks: [
        { native: 'ಅಕ್ಕಾ ಅವನು ಅಳಲ್ಲ ಅಂದ', phonetic: 'akkā avanu aḷalla anda', gloss: "Akka, he said he won't cry" },
        { native: 'ಊಟ ಮಾಡ್ತಾನೆ', phonetic: 'ūṭa māḍtāne', gloss: 'he will eat' },
        { native: 'ಫೋಟೋ ಕಳಿಸ್ತಾನೆ', phonetic: 'phōṭō kaḷistāne', gloss: 'he will send a photo' },
      ],
    },
    payoffLine: 'Lakshmi steps down at Srirangapatna already dialling nobody, just holding the phone. "Photo," she says to herself, like a station name she has to remember.',
  },
  alightStation: { name: 'Srirangapatna', native: 'ಶ್ರೀರಂಗಪಟ್ಟಣ', who: 'giver', minutesFromBoarding: 140, haltMinutes: 2 },
  stamp: {
    id: 'stamp-child-register',
    canDo: 'Spoke down to a child\'s height once, with help — name, ನೀನು, a promise he can hold — and carried his brave answer back.',
    diaryLine: 'Two owners, one station. One sentence promised an evening; the other negotiated forty years.',
  },
  returnRegister: {
    target: 'peer',
    mustHave: ['kinship'],
    kinshipTerms: KINSHIP_PEER,
    politeMarkers: POLITE,
    politePronouns: POLITE_PRONOUNS,
    familiarMarkers: FAMILIAR,
    familiarVerbMarkers: FAMILIAR_VERBS,
    formalMarkers: FORMAL,
    softeners: SOFTENERS,
    intentGroups: [
      { id: 'brave', label: 'that he will not cry', variants: ['ಅಳಲ್ಲ', 'alalla', 'allalla'], englishVariants: ['cry'] },
      { id: 'eat-photo', label: 'eat / send a photo', variants: ['ಊಟ', 'uta', 'ಫೋಟೋ', 'photo', 'foto'], englishVariants: ['eat', 'photo'] },
    ],
    negationMarkers: ['uta madalla', 'ಊಟ ಮಾಡಲ್ಲ'],
  },
  signposts: [
    { kind: 'adda', line: 'Meenakshi aunty, watching Amit look between two coaches: "Adda rule — you cannot carry two dabbas with one pair of hands. Choose, delegate, or run."' },
    { kind: 'khidki', line: 'Arjun, to the window: "When the Khidki song comes, amma calls. That is how I know evening."' },
    { kind: 'regular', line: 'The chai anna: "Lakshmi akka, night shift, same station every week. Imran anna, first job. This train keeps both their stories."' },
  ],
  adhuriReturnHint: 'Lakshmi rides this train every week. If the promise went adhuri, Arjun will be a week older and the sentence will have to be braver — his, this time.',
  parallel: relay3b,
  squeeze: {
    windowMinutes: 9,
    choicePrompt:
      'Srirangapatna in nine minutes. Lakshmi and Imran both alight there; Arjun and Rahim uncle ride on. One Amit, two sentences, two coaches.',
    delegateOption: {
      // Not Sunitha: she alights at Maddur, 85 in-fiction minutes earlier.
      who: 'Meenakshi aunty (Adda regular, riding to Mysuru)',
      toneRisk: 'Meenakshi carries warmly but adds her own softeners — safe for a child, risky for Rahim uncle, who may hear a stranger\'s pity where his son sent pride.',
    },
  },
};

/** The three authored relays, in journey order. Relay 3 carries its parallel owner. */
export const KANNADA_RELAYS: Relay[] = [relay1, relay2, relay3];

/** Every carryable leg: 3 relays, 4 legs (the squeeze has two owners). */
export function allRelayLegs(relays: Relay[] = KANNADA_RELAYS): Relay[] {
  return relays.flatMap((r) => (r.parallel ? [r, r.parallel] : [r]));
}

export function relayById(id: string, relays: Relay[] = KANNADA_RELAYS): Relay | null {
  return allRelayLegs(relays).find((r) => r.id === id) ?? null;
}
