// Pan-India Jugaad Rhyme Clashes, Acoustic-Slip Comedy Dictionary,
// Zero-Spoiler Logbook Seed Clues, and Corridor Cliffhanger Telegrams.
//
// Strict authoring guardrails:
// - 100% ORIGINAL playful Indian train verse & adda couplets.
//   ZERO copyrighted Bollywood / Tollywood / film lyrics verbatim.
// - Every native-script line matches its phonetic transliteration and gloss
//   across all 10 Bulbul target languages:
//   kn-IN, ta-IN, mr-IN, bn-IN, ml-IN, te-IN, gu-IN, pa-IN, od-IN, hi-IN.
// - Zero-spoiler physical clues describe observable train scenes, NEVER
//   blurting out the English dictionary translation directly.
// - Pure data & deterministic lookup helpers (zero DOM/IO dependencies).

import type { CoachId, LangCode } from '../../shared/contracts';

export type RhymeClashNpcKey =
  | 'card-squad'
  | 'ajji'
  | 'tolly-buff'
  | 'bengali-didi'
  | 'sardarji-uncle'
  | 'chai-wallah'
  | 'tte';

export type ExpectedRegister = 'respect' | 'adda' | 'jugaad' | 'warm';

export type CorridorId = 'south' | 'east' | 'west' | 'north';

export interface AcousticSlipPair {
  id: string;
  intendedNative: string;
  intendedPhonetic: string;
  intendedMeaning: string;
  slipNative: string;
  slipPhonetic: string;
  slipMeaning: string;
  badgeTitle: string;
  badgeIcon: string;
  bungleStory: string;
  rumorLine: string;
}

export interface JugaadBluff {
  native: string;
  phonetic: string;
  gloss: string;
  reaction: string;
}

export interface RhymeClash {
  id: string;
  routeId: string;
  lang: LangCode;
  npcKey: RhymeClashNpcKey;
  npcName: string;
  coach: CoachId | 'AISLE';
  title: string;
  setupNative: string;
  setupPhonetic: string;
  setupGloss: string;
  blankLineNative: string;
  blankLinePhonetic: string;
  blankSlotHint: string;
  acceptedTerms: string[];
  expectedRegister: ExpectedRegister;
  jugaadBluff: JugaadBluff;
  winLine: { native: string; phonetic: string; gloss: string };
  slipPairs: AcousticSlipPair[];
}

export interface CoachClue {
  coach: CoachId | 'AISLE';
  npc: string;
  physicalClue: string;
}

export interface LogbookSeedWord {
  id: string;
  native: string;
  phonetic: string;
  trueMeaning: string;
  registerTag: 'respect' | 'casual' | 'universal' | 'bazaar' | 'kinship';
  coachClues: CoachClue[];
}

export interface CliffhangerTelegram {
  id: string;
  corridor: CorridorId;
  headline: string;
  body: string;
  targetCoach: CoachId | 'AISLE';
  station: string;
  sender: string;
  priority: 'URGENT' | 'RUMOR' | 'HEIST';
}

// ---------------------------------------------------------------------------
// Route & NPC normalization helpers
// ---------------------------------------------------------------------------

function canonicalRouteId(routeId: string): string {
  const s = (routeId || 'kannada').trim().toLowerCase();
  if (s.includes('tamil') || s === 'ta-in' || s === 'ta') return 'tamil';
  if (s.includes('marathi') || s.includes('deccan') || s === 'mr-in' || s === 'mr') {
    return 'marathi-deccan-queen';
  }
  if (s.includes('bengali') || s === 'bn-in' || s === 'bn') return 'bengali';
  if (s.includes('malayalam') || s === 'ml-in' || s === 'ml') return 'malayalam';
  if (s.includes('telugu') || s === 'te-in' || s === 'te') return 'telugu';
  if (s.includes('gujarati') || s === 'gu-in' || s === 'gu') return 'gujarati';
  if (s.includes('punjabi') || s === 'pa-in' || s === 'pa') return 'punjabi';
  if (s.includes('odia') || s === 'od-in' || s === 'od' || s === 'or-in') return 'odia';
  if (s.includes('hindi') || s === 'hi-in' || s === 'hi') return 'hindi';
  return 'kannada';
}

function resolveClashNpcKey(npcIdOrName: string): RhymeClashNpcKey {
  const s = (npcIdOrName || '').trim().toLowerCase();
  if (s.includes('tte') || s.includes('ticket')) return 'tte';
  if (s.includes('chai') || s.includes('kaapi') || s.includes('hawker') || s.includes('tea')) {
    return 'chai-wallah';
  }
  if (s.includes('ajji') || s.includes('paatti') || s.includes('grandmother') || s.includes('snack')) {
    return 'ajji';
  }
  if (s.includes('tolly') || s.includes('cinema') || s.includes('reel')) return 'tolly-buff';
  if (s.includes('bengali') || s.includes('didi') || s.includes('literary')) return 'bengali-didi';
  if (s.includes('sardar') || s.includes('lassi') || s.includes('punjabi')) return 'sardarji-uncle';
  return 'card-squad';
}

export function corridorForRoute(routeId: string): CorridorId {
  const id = canonicalRouteId(routeId);
  if (id === 'bengali' || id === 'odia') return 'east';
  if (id === 'marathi-deccan-queen' || id === 'gujarati') return 'west';
  if (id === 'punjabi' || id === 'hindi') return 'north';
  return 'south';
}

const NPC_META: Record<RhymeClashNpcKey, { npcName: string; coach: CoachId | 'AISLE' }> = {
  'card-squad': { npcName: 'College Card Squad', coach: 'S2' },
  ajji: { npcName: 'Ajji', coach: 'B2' },
  'tolly-buff': { npcName: 'Tolly Cinema Buff', coach: 'S2' },
  'bengali-didi': { npcName: 'Bengali Literary Didi', coach: 'A1' },
  'sardarji-uncle': { npcName: 'Sardarji Lassi Uncle', coach: 'A1' },
  'chai-wallah': { npcName: 'Chai Wallah', coach: 'AISLE' },
  tte: { npcName: 'TTE', coach: 'PC' },
};

// ---------------------------------------------------------------------------
// 1. Acoustic-Slip Comedy Dictionary (Hades Bungle-to-Subplot engine)
// ---------------------------------------------------------------------------

export const SLIP_DICTIONARY: Record<string, AcousticSlipPair[]> = {
  kannada: [
    {
      id: 'kn-slip-beku-bekku',
      intendedNative: 'ಬೇಕು',
      intendedPhonetic: 'bēku',
      intendedMeaning: 'want / need',
      slipNative: 'ಬೆಕ್ಕು',
      slipPhonetic: 'bekku',
      slipMeaning: 'cat',
      badgeTitle: 'Sleeper Cat-Smuggler',
      badgeIcon: '🐈',
      bungleStory: 'You held the middle "k" too long and asked the Head Cook for a hot cat instead of coffee.',
      rumorLine: 'Pantry whispers claim a stranger in S2 is smuggling a ginger kitten inside a brass dabba.',
    },
    {
      id: 'kn-slip-koli-goli',
      intendedNative: 'ಕೋಳಿ',
      intendedPhonetic: 'kōḷi',
      intendedMeaning: 'chicken',
      slipNative: 'ಗೋಳಿ',
      slipPhonetic: 'gōḷi',
      slipMeaning: 'glass marble',
      badgeTitle: 'Marble-Curry Chef',
      badgeIcon: '🔮',
      bungleStory: 'A soft "g" turned lunch into a bowl of rattling glass marbles.',
      rumorLine: 'Card Squad bets ten rupees you eat marbles for breakfast in Mysuru.',
    },
    {
      id: 'kn-slip-haalu-kaalu',
      intendedNative: 'ಹಾಲು',
      intendedPhonetic: 'hālu',
      intendedMeaning: 'milk',
      slipNative: 'ಕಾಲು',
      slipPhonetic: 'kālu',
      slipMeaning: 'leg / foot',
      badgeTitle: 'Leg-in-the-Kaapi',
      badgeIcon: '🦵',
      bungleStory: 'You dropped the breathy "h" and asked the Chai Wallah to pour extra leg into your tumbler.',
      rumorLine: 'Chai Wallah now keeps his sandals tucked behind the kettle whenever you walk past.',
    },
  ],
  tamil: [
    {
      id: 'ta-slip-paal-paapam',
      intendedNative: 'பால்',
      intendedPhonetic: 'paal',
      intendedMeaning: 'milk',
      slipNative: 'பாவம்',
      slipPhonetic: 'paapam',
      slipMeaning: 'poor thing / pity',
      badgeTitle: 'Pity-Pourer',
      badgeIcon: '🥛',
      bungleStory: 'Instead of asking for milk in your kaapi, you sighed about the tragic life of the tumbler.',
      rumorLine: 'Kaapi Annan tells B2 you offer emotional counselling to every brass davara.',
    },
    {
      id: 'ta-slip-machaan-elder',
      intendedNative: 'நீங்க',
      intendedPhonetic: 'neenga',
      intendedMeaning: 'you (respectful)',
      slipNative: 'மச்சான்',
      slipPhonetic: 'machaan',
      intendedMeaningAlt: undefined,
      slipMeaning: 'buddy (casual)',
      badgeTitle: 'City-Rascal',
      badgeIcon: '😎',
      bungleStory: 'You called an elder "machaan" — Paatti raised one eyebrow and instantly dubbed you City-Rascal.',
      rumorLine: 'Three bays down, aunties are debating whether you were raised by the S2 hostel crew.',
    } as AcousticSlipPair,
    {
      id: 'ta-slip-vadai-mazhai',
      intendedNative: 'வடை',
      intendedPhonetic: 'vadai',
      intendedMeaning: 'fritter',
      slipNative: 'மழை',
      slipPhonetic: 'mazhai',
      slipMeaning: 'rain',
      badgeTitle: 'Cloud-Fryer',
      badgeIcon: '🌧️',
      bungleStory: 'You ordered two crispy rainstorms from the Villupuram hawker.',
      rumorLine: 'The Pantry Cook is checking the sky before lighting the stove for your order.',
    },
  ],
  'marathi-deccan-queen': [
    {
      id: 'mr-slip-paani-paan',
      intendedNative: 'पाणी',
      intendedPhonetic: 'paani',
      intendedMeaning: 'water',
      slipNative: 'पान',
      slipPhonetic: 'paan',
      slipMeaning: 'betel leaf',
      badgeTitle: 'Paan-Hydrator',
      badgeIcon: '🍃',
      bungleStory: 'Cutting the final "ee" turned your thirsty request into an order for sweet betel leaves.',
      rumorLine: 'Ajji laughed so hard over Lonavala that she packed an extra leaf just to tease you.',
    },
    {
      id: 'mr-slip-tu-tumhi',
      intendedNative: 'तुम्ही',
      intendedPhonetic: 'tumhi',
      intendedMeaning: 'you (respectful)',
      slipNative: 'तू',
      slipPhonetic: 'tu',
      slipMeaning: 'you (casual)',
      badgeTitle: 'Ghat-Rebel',
      badgeIcon: '🚂',
      bungleStory: 'Slipping "tu" to the TTE echoed through Bhor Ghat like a missing horn blast.',
      rumorLine: 'Berth-Negotiator Uncle now greets you with mock salutes every time you pass.',
    },
    {
      id: 'mr-slip-gaadi-daadhi',
      intendedNative: 'गाडी',
      intendedPhonetic: 'gaadi',
      intendedMeaning: 'train',
      slipNative: 'दाढी',
      slipPhonetic: 'daadhi',
      slipMeaning: 'beard',
      badgeTitle: 'Shave-Express',
      badgeIcon: '🪒',
      bungleStory: 'You seriously asked the station porter when your beard leaves for Mumbai CSMT.',
      rumorLine: 'Even the Deccan Queen whistle sounded amused after that announcement.',
    },
  ],
  bengali: [
    {
      id: 'bn-slip-cha-chata',
      intendedNative: 'চা',
      intendedPhonetic: 'cha',
      intendedMeaning: 'tea',
      slipNative: 'ছাতা',
      slipPhonetic: 'chhata',
      slipMeaning: 'umbrella',
      badgeTitle: 'Umbrella-Brewer',
      badgeIcon: '☂️',
      bungleStory: 'You asked for a steaming clay cup of umbrella with less sugar.',
      rumorLine: 'Didi wrote a solemn two-line poem about your rainy-day beverage taste.',
    },
    {
      id: 'bn-slip-apni-tumi',
      intendedNative: 'আপনি',
      intendedPhonetic: 'apni',
      intendedMeaning: 'you (respectful)',
      slipNative: 'তুমি',
      slipPhonetic: 'tumi',
      slipMeaning: 'you (familiar)',
      badgeTitle: 'Adda-Outlaw',
      badgeIcon: '📚',
      bungleStory: 'Using "tumi" with a senior Howrah reader sparked an immediate ten-minute grammar adda.',
      rumorLine: 'Coach A1 has appointed Didi as your unofficial courtesy referee until Bardhaman.',
    },
    {
      id: 'bn-slip-chaal-chhaal',
      intendedNative: 'চাল',
      intendedPhonetic: 'chaal',
      intendedMeaning: 'rice',
      slipNative: 'ছাল',
      slipPhonetic: 'chhaal',
      slipMeaning: 'bark / peel',
      badgeTitle: 'Tree-Bark Diner',
      badgeIcon: '🌳',
      bungleStory: 'Adding a puff of air turned dinner into crunchy banyan bark.',
      rumorLine: 'The Head Cook insists he only serves pantry meals, not forestry projects.',
    },
  ],
  malayalam: [
    {
      id: 'ml-slip-chaaya-maala',
      intendedNative: 'ചായ',
      intendedPhonetic: 'chaaya',
      intendedMeaning: 'tea',
      slipNative: 'മാല',
      slipPhonetic: 'maala',
      slipMeaning: 'garland',
      badgeTitle: 'Garland-Sipper',
      badgeIcon: '🌼',
      bungleStory: 'You asked the wedding bay to pour you a hot jasmine garland.',
      rumorLine: 'Ammamma is half-convinced you want to join the Alappuzha ceremony.',
    },
    {
      id: 'ml-slip-ningal-nee',
      intendedNative: 'നിങ്ങൾ',
      intendedPhonetic: 'ningal',
      intendedMeaning: 'you (polite)',
      slipNative: 'നീ',
      slipPhonetic: 'nee',
      slipMeaning: 'you (familiar)',
      badgeTitle: 'Backwater-Cheeky',
      badgeIcon: '🛶',
      bungleStory: 'Using "nee" in A1 raised eyebrows from Kozhikode all the way to Alappuzha.',
      rumorLine: 'Card Squad cheered your boldness while B2 quietly tutted over pazham pori.',
    },
    {
      id: 'ml-slip-mazha-vazhi',
      intendedNative: 'മഴ',
      intendedPhonetic: 'mazha',
      intendedMeaning: 'rain',
      slipNative: 'വഴി',
      slipPhonetic: 'vazhi',
      slipMeaning: 'road / way',
      badgeTitle: 'Monsoon-Navigator',
      badgeIcon: '🌧️',
      bungleStory: 'You warned everyone to slam the window shut because "the road is pouring inside."',
      rumorLine: 'Window-Seat Philosopher quoted your line three times like classic poetry.',
    },
  ],
  telugu: [
    {
      id: 'te-slip-kaaphi-kaapi',
      intendedNative: 'కాఫీ',
      intendedPhonetic: 'kaaphi',
      intendedMeaning: 'coffee',
      slipNative: 'కాపీ',
      slipPhonetic: 'kaapi',
      slipMeaning: 'cheat-sheet / copy',
      badgeTitle: 'Interval Copy-Master',
      badgeIcon: '📝',
      bungleStory: 'Missing the "ph" puff made you ask the Chai Wallah for a hot exam cheat-sheet.',
      rumorLine: 'Exam Kid sneaked over to check if your flask hides algebra answers.',
    },
    {
      id: 'te-slip-chaalu-chaapa',
      intendedNative: 'చాలు',
      intendedPhonetic: 'chaalu',
      intendedMeaning: 'enough',
      slipNative: 'చాప',
      slipPhonetic: 'chaapa',
      slipMeaning: 'woven mat',
      badgeTitle: 'Mat-Stopper',
      badgeIcon: '🧺',
      bungleStory: 'When Ajji kept spooning gongura rice, you shouted "mat!" instead of "enough!"',
      rumorLine: 'Ajji laughed and offered you both a second scoop AND a berth mat.',
    },
    {
      id: 'te-slip-randi-raa',
      intendedNative: 'రండి',
      intendedPhonetic: 'randi',
      intendedMeaning: 'come (polite)',
      slipNative: 'రా',
      slipPhonetic: 'raa',
      slipMeaning: 'come (casual)',
      badgeTitle: 'Mass-Entry Rookie',
      badgeIcon: '🎬',
      bungleStory: 'You summoned the TTE like a childhood friend before a hero-entry whistle.',
      rumorLine: 'Tolly Cinema Buff applauded the drama — TTE adjusted his spectacles.',
    },
  ],
  gujarati: [
    {
      id: 'gu-slip-chaa-chaavi',
      intendedNative: 'ચા',
      intendedPhonetic: 'chaa',
      intendedMeaning: 'tea',
      slipNative: 'ચાવી',
      slipPhonetic: 'chaavi',
      slipMeaning: 'key',
      badgeTitle: 'Keychain-Brewer',
      badgeIcon: '🔑',
      bungleStory: 'You asked the Vadodara hawker for a cutting key with less sugar.',
      rumorLine: 'Snack Aunty keeps asking whether your thermos locks from the inside.',
    },
    {
      id: 'gu-slip-bhaadu-laadu',
      intendedNative: 'ભાડું',
      intendedPhonetic: 'bhaadu',
      intendedMeaning: 'fare / price',
      slipNative: 'લાડુ',
      slipPhonetic: 'laadu',
      slipMeaning: 'sweet laddu',
      badgeTitle: 'Laddu-Collector',
      badgeIcon: '🍬',
      bungleStory: 'Instead of asking for the fair ticket price, you demanded sweets from the TTE.',
      rumorLine: 'Whole B2 family wants to know if the Karnavati Express accepts mithai currency.',
    },
    {
      id: 'gu-slip-khaman-naman',
      intendedNative: 'ખમણ',
      intendedPhonetic: 'khaman',
      intendedMeaning: 'steamed gram snack',
      slipNative: 'નમન',
      slipPhonetic: 'naman',
      slipMeaning: 'respectful bow',
      badgeTitle: 'Bowing-Snacker',
      badgeIcon: '🙏',
      bungleStory: 'You ordered two plates of hot respectful bows with green chutney.',
      rumorLine: 'Hansaben says you may be hungry, or extraordinarily polite — possibly both.',
    },
  ],
  punjabi: [
    {
      id: 'pa-slip-lassi-rassi',
      intendedNative: 'ਲੱਸੀ',
      intendedPhonetic: 'lassi',
      intendedMeaning: 'yogurt drink',
      slipNative: 'ਰੱਸੀ',
      slipPhonetic: 'rassi',
      slipMeaning: 'rope',
      badgeTitle: 'Rope-Chugger',
      badgeIcon: '🪢',
      bungleStory: 'One rolled "r" turned Sardarji’s sweet lassi into a chilled glass of rope.',
      rumorLine: 'A1 cannot stop offering you extra cream on your jute rope.',
    },
    {
      id: 'pa-slip-chaah-raah',
      intendedNative: 'ਚਾਹ',
      intendedPhonetic: 'chaah',
      intendedMeaning: 'tea',
      slipNative: 'ਰਾਹ',
      slipPhonetic: 'raah',
      slipMeaning: 'road / path',
      badgeTitle: 'Kettle-Navigator',
      badgeIcon: '🫖',
      bungleStory: 'You asked the Pantry Cook to bring a steaming hot highway to Berth 15.',
      rumorLine: 'Ludhiana hawkers claim you drink directions with ginger and cardamom.',
    },
    {
      id: 'pa-slip-roti-chhoti',
      intendedNative: 'ਰੋਟੀ',
      intendedPhonetic: 'roti',
      intendedMeaning: 'flatbread',
      slipNative: 'ਛੋਟੀ',
      slipPhonetic: 'chhoti',
      slipMeaning: 'small / tiny',
      badgeTitle: 'Mini-Tiffin Bandit',
      badgeIcon: '🫓',
      bungleStory: 'You asked Bebe for "two hot tiny ones" instead of two flatbreads.',
      rumorLine: 'Bebe took it as a dare and packed kulchas the size of dinner plates.',
    },
  ],
  odia: [
    {
      id: 'od-slip-chaa-chhataa',
      intendedNative: 'ଚା',
      intendedPhonetic: 'chaa',
      intendedMeaning: 'tea',
      slipNative: 'ଛତା',
      slipPhonetic: 'chhataa',
      slipMeaning: 'umbrella',
      badgeTitle: 'Monsoon-Tea Baron',
      badgeIcon: '☂️',
      bungleStory: 'You ordered an umbrella in a clay cup right as the Puri sea breeze rolled in.',
      rumorLine: 'Khurda platform porters salute you as the weather-proof traveller.',
    },
    {
      id: 'od-slip-poda-potaa',
      intendedNative: 'ପୋଡ଼',
      intendedPhonetic: 'poda',
      intendedMeaning: 'roasted/baked sweet',
      slipNative: 'ପୋତା',
      slipPhonetic: 'potaa',
      slipMeaning: 'buried / covered',
      badgeTitle: 'Poda-Plotter',
      badgeIcon: '🍮',
      bungleStory: 'You dramatically requested "buried cheese" instead of beloved chhena poda.',
      rumorLine: 'Card Squad guards their dessert boxes whenever you glance toward B2.',
    },
    {
      id: 'od-slip-paani-raani',
      intendedNative: 'ପାଣି',
      intendedPhonetic: 'paani',
      intendedMeaning: 'water',
      slipNative: 'ରାଣୀ',
      slipPhonetic: 'raani',
      slipMeaning: 'queen',
      badgeTitle: 'Royal-Hydrator',
      badgeIcon: '👑',
      bungleStory: 'You asked the Pantry Cook for a cold bottle of queen.',
      rumorLine: 'Dhauli Express officially expects a palace guard beside your berth now.',
    },
  ],
  hindi: [
    {
      id: 'hi-slip-chai-chabi',
      intendedNative: 'चाय',
      intendedPhonetic: 'chai',
      intendedMeaning: 'tea',
      slipNative: 'चाबी',
      slipPhonetic: 'chabi',
      slipMeaning: 'key',
      badgeTitle: 'Key-Kettle Pandit',
      badgeIcon: '🔑',
      bungleStory: 'Adding a "-bi" made you demand a steaming hot key with extra ginger at Kanpur.',
      rumorLine: 'Chai Wallah now jingles his lockbox before pouring every kulhad.',
    },
    {
      id: 'hi-slip-kuch-kutta',
      intendedNative: 'कुछ',
      intendedPhonetic: 'kuch',
      intendedMeaning: 'some / a little',
      slipNative: 'कुत्ता',
      slipPhonetic: 'kutta',
      slipMeaning: 'dog',
      badgeTitle: 'Coach-Kennel Officer',
      badgeIcon: '🐶',
      bungleStory: 'A heavy syllable swap turned "reduce it a little" into a stray-dog alert.',
      rumorLine: 'Reels Uncle muted his video just to look under Seat 15 for a puppy.',
    },
    {
      id: 'hi-slip-gaadi-saadi',
      intendedNative: 'गाड़ी',
      intendedPhonetic: 'gaadi',
      intendedMeaning: 'train',
      slipNative: 'साड़ी',
      slipPhonetic: 'saadi',
      slipMeaning: 'sari',
      badgeTitle: 'Sari-Stationmaster',
      badgeIcon: '🧣',
      bungleStory: 'You asked the TTE what platform the six-yard sari arrives on.',
      rumorLine: 'Lucknowi Aunty applauded your silk tastes and corrected your timing.',
    },
  ],
};

// Normalize clean slip pair properties (strip accidental undefined key)
SLIP_DICTIONARY.tamil = SLIP_DICTIONARY.tamil.map((p) => ({
  id: p.id,
  intendedNative: p.intendedNative,
  intendedPhonetic: p.intendedPhonetic,
  intendedMeaning: p.intendedMeaning,
  slipNative: p.slipNative,
  slipPhonetic: p.slipPhonetic,
  slipMeaning: p.slipMeaning,
  badgeTitle: p.badgeTitle,
  badgeIcon: p.badgeIcon,
  bungleStory: p.bungleStory,
  rumorLine: p.rumorLine,
}));

// ---------------------------------------------------------------------------
// 2. Original 2-Line Adda Rhyme Clashes (7 NPCs × 10 Routes = 70 Couplets!)
//    ZERO copyrighted lyrics verbatim — 100% original playful train verse.
// ---------------------------------------------------------------------------

interface RawClashSpec {
  npcKey: RhymeClashNpcKey;
  title: string;
  setupNative: string;
  setupPhonetic: string;
  setupGloss: string;
  blankLineNative: string;
  blankLinePhonetic: string;
  blankSlotHint: string;
  acceptedTerms: string[];
  expectedRegister: ExpectedRegister;
  jugaadBluff: JugaadBluff;
  winLine: { native: string; phonetic: string; gloss: string };
}

function buildRouteClashes(
  routeId: string,
  lang: LangCode,
  specs: RawClashSpec[],
): RhymeClash[] {
  const slipPairs = SLIP_DICTIONARY[routeId] ?? SLIP_DICTIONARY.kannada;
  return specs.map((s) => ({
    id: `${routeId}-clash-${s.npcKey}`,
    routeId,
    lang,
    npcKey: s.npcKey,
    npcName: NPC_META[s.npcKey].npcName,
    coach: NPC_META[s.npcKey].coach,
    title: s.title,
    setupNative: s.setupNative,
    setupPhonetic: s.setupPhonetic,
    setupGloss: s.setupGloss,
    blankLineNative: s.blankLineNative,
    blankLinePhonetic: s.blankLinePhonetic,
    blankSlotHint: s.blankSlotHint,
    acceptedTerms: s.acceptedTerms,
    expectedRegister: s.expectedRegister,
    jugaadBluff: s.jugaadBluff,
    winLine: s.winLine,
    slipPairs,
  }));
}

export const RHYME_CLASHES: Record<string, RhymeClash[]> = {
  // ========================= 1. KANNADA =========================
  kannada: buildRouteClashes('kannada', 'kn-IN', [
    {
      npcKey: 'card-squad',
      title: 'S2 Berth-15 Deal',
      setupNative: 'ಕಿಟಕಿ ಗಾಳಿ ಬೀಸಿದೆ, ಕಾರ್ಡ್ ಪಟ್ಟು ಜೋರಿದೆ —',
      setupPhonetic: 'Kiṭaki gāḷi bīside, kārḍ paṭṭu jōride —',
      setupGloss: 'The window breeze blows, the card stakes run high —',
      blankLineNative: 'ಗೆಲ್ಲೋ ಗುರು ನನಗೊಂದು ಕಪ್ ಕಾಫಿ ____!',
      blankLinePhonetic: 'Gellō guru nanagondu kap kāphi ____!',
      blankSlotHint: 'Word meaning "is needed / I want" (NOT cat!)',
      acceptedTerms: ['ಬೇಕು', 'beku', 'bēku', 'bekanna', 'bēkaṇṇā'],
      expectedRegister: 'adda',
      jugaadBluff: {
        native: 'ಸೂಪರ್ ಜೋಕ್ ಗುರು, ಮುಂದಿನ ಸ್ಟೇಷನ್ ನಂದು!',
        phonetic: 'Sūpar jōk guru, mundina sṭēṣan nandu!',
        gloss: 'Classic joke boss — next station round is on me!',
        reaction: 'Card Squad bursts out laughing and buys you a half-round truce.',
      },
      winLine: {
        native: 'ವಹ್ವಾ ಗುರು! ಬೆಳಗಾವಿಯಿಂದ ಮೈಸೂರಿಗೆ ನೀನೇ ಬಾಸ್!',
        phonetic: 'Vahvā guru! Beḷagāviyinda Maisūrige nīnē bās!',
        gloss: 'Wah-wah boss! You rule this sleeper bay all the way to Mysuru!',
      },
    },
    {
      npcKey: 'ajji',
      title: 'Brass Dabba Blessings',
      setupNative: 'ಉಕ್ಕಿನ ಡಬ್ಬಿ ತೆರೆದಿದೆ, ಬಿಸಿ ಘಮ ಹಬ್ಬಿದೆ —',
      setupPhonetic: 'Ukkina ḍabbi teredide, bisi ghama habbide —',
      setupGloss: 'The steel tiffin clicks open, warm aroma fills the bay —',
      blankLineNative: 'ಪ್ರೀತಿಯ ಅಜ್ಜಿಗೆ ತುಂಬಾ ____ ಹೇಳಿ!',
      blankLinePhonetic: 'Prītiya ajjige tumbā ____ hēḷi!',
      blankSlotHint: 'Polite word for "thank you"',
      acceptedTerms: ['ಧನ್ಯವಾದಗಳು', 'ಧನ್ಯವಾದ', 'dhanyavadagalu', 'dhanyavādagaḷu', 'dhanyavada', 'thanks'],
      expectedRegister: 'respect',
      jugaadBluff: {
        native: 'ಹೊಟ್ಟೆ ತುಂಬಿತು ಅಜ್ಜಿ, ನಿಮ್ಮ ಕೈ ರುಚಿ ಸೂಪರ್!',
        phonetic: 'Hoṭṭe tumbitu ajji, nimma kai ruchi sūpar!',
        gloss: 'My stomach is full, Ajji — your cooking is magic!',
        reaction: 'Ajji beams and tucks one extra vada onto your napkin anyway.',
      },
      winLine: {
        native: 'ಆಯುಷ್ಮಾನ್ ಮಗೂ! ನಿನಗೆ ಯಾವಾಗಲೂ ಬಿಸಿ ತಿಂಡಿ ಸಿಗಲಿ!',
        phonetic: 'Āyuṣmān magū! Ninage yāvāgalū bisi tiṇḍi sigali!',
        gloss: 'Bless you child! May you always find a warm tiffin!',
      },
    },
    {
      npcKey: 'tolly-buff',
      title: 'Deccan Matinee Entry',
      setupNative: 'ಹಸಿರು ಸಿಗ್ನಲ್ ಬಿತ್ತು, ಚಕ್ರಗಳ ಸದ್ದು ಎದ್ದಿತು —',
      setupPhonetic: 'Hasiru signal bittu, chakragaḷa saddu edditu —',
      setupGloss: 'Green signal drops, the iron wheels roar to life —',
      blankLineNative: 'ಮುಂದಿನ ಸ್ಟೇಷನ್, ಐದು ____ ದಲ್ಲಿ ಗ್ರ್ಯಾಂಡ್ ಎಂಟ್ರಿ!',
      blankLinePhonetic: 'Mundina sṭēṣan, aidu ____ dalli gryāṇḍ eṇṭri!',
      blankSlotHint: 'Word meaning "minute(s)"',
      acceptedTerms: ['ನಿಮಿಷ', 'nimisha', 'nimiṣa', 'nimishadalli', 'minute'],
      expectedRegister: 'adda',
      jugaadBluff: {
        native: 'ಇಂಟರ್ವಲ್ ಬ್ರೇಕ್ ಗುರು, ಟೈಟಲ್ ಕಾರ್ಡ್ ಆಮೇಲೆ!',
        phonetic: 'Iṇṭarval brēk guru, ṭaiṭal kārḍ āmēle!',
        gloss: 'Interval break boss — title card comes after the bend!',
        reaction: 'Tolly Buff whistles twice and calls it a director’s cut bluff!',
      },
      winLine: {
        native: 'ಸೂಪರ್ ಪಂಚ್ ಗುರು! ಥಿಯೇಟರ್ ಸೀಟೆಲ್ಲಾ ಶೇಕ್ ಆಯ್ತು!',
        phonetic: 'Sūpar panch guru! Thiyēṭar sīṭellā shēk āytu!',
        gloss: 'Super punchline boss! The whole coach shook like first-day show!',
      },
    },
    {
      npcKey: 'bengali-didi',
      title: 'Bridge-Over-Kaveri Verse',
      setupNative: 'ನದಿಯ ಸೇತುವೆ ಹತ್ತಿರ, ನೋಟ್‌ಬುಕ್ ತೆರೆದಿದೆ —',
      setupPhonetic: 'Nadiya sētuve hattira, nōṭbuk teredide —',
      setupGloss: 'Near the river bridge, the field notebook lies open —',
      blankLineNative: 'ಈ ರೈಲು ನಿಲ್ದಾಣ ____ ಇದೆ, ದೀದಿ?',
      blankLinePhonetic: 'Ī railu nildāṇa ____ ide, dīdi?',
      blankSlotHint: 'Question word for "where is it?"',
      acceptedTerms: ['ಎಲ್ಲಿದೆ', 'ಎಲ್ಲಿ', 'ellide', 'elli', 'yava kade'],
      expectedRegister: 'respect',
      jugaadBluff: {
        native: 'ಕವಿತೆ ಚೆನ್ನಾಗಿದೆ, ದಾರಿ ನೋಡೋಣ ಬನ್ನಿ!',
        phonetic: 'Kavita chennāgide, dāri nōḍōṇa banni!',
        gloss: 'Lovely verse — let us spot the signpost together!',
        reaction: 'Didi smiles gently and underlines the bridge name in her margin.',
      },
      winLine: {
        native: 'ಅದ್ಭುತ! ನಿಮ್ಮ ಭಾಷೆ ಕವಿತೆಯಂತೆ ಹರಿಯುತ್ತದೆ!',
        phonetic: 'Adbhuta! Nimma bhāṣe kaviteyante hariyuttade!',
        gloss: 'Wonderful! Your phrasing flows like poetry!',
      },
    },
    {
      npcKey: 'sardarji-uncle',
      title: 'Froth-High Lassi Welcome',
      setupNative: 'ತಣ್ಣನೆ ಲಸ್ಸಿ ಲೋಟ, ಬೆಳ್ಳಿ ಹೊಳಪಿನ ನಗೆ —',
      setupPhonetic: 'Taṇṇane lassi lōṭa, beḷḷi hoḷapina nage —',
      setupGloss: 'Chilled tumbler of lassi, smile bright as silver —',
      blankLineNative: '____, ಹೇಗಿದ್ದೀರಿ ಅಂಕಲ್?',
      blankLinePhonetic: '____, hēgiddīri aṅkal?',
      blankSlotHint: 'Warm respectful greeting',
      acceptedTerms: ['ನಮಸ್ಕಾರ', 'namaskara', 'namaskāra', 'namaste', 'ಶುಭೋದಯ', 'shubhodaya'],
      expectedRegister: 'warm',
      jugaadBluff: {
        native: 'ಚಿಯರ್ಸ್ ಅಂಕಲ್, ನಿಮ್ಮ ನಗೆಯೇ ಸ್ವಾಗತ!',
        phonetic: 'Chiyars aṅkal, nimma nageyē svāgata!',
        gloss: 'Cheers uncle — your grin is welcome enough!',
        reaction: 'Sardarji slaps his knee in delight and tops up the cream.',
      },
      winLine: {
        native: 'ಶಭಾಷ್ ಮಗಾ! ಈ ಲಸ್ಸಿ ನಿನ್ನದೇ, ಪೂರಾ ಕುಡಿ!',
        phonetic: 'Shabhāṣ magā! Ī lassi ninnadē, pūrā kuḍi!',
        gloss: 'Bravo youngster! This frosted glass is yours — drink it all!',
      },
    },
    {
      npcKey: 'chai-wallah',
      title: 'Aisle Kettle Haggle',
      setupNative: 'ಗಾಡಿ ಓಡೋ ವೇಗದಲ್ಲಿ ಬಿಸಿ ಕೆಟಲ್ ಝಣಝಣ —',
      setupPhonetic: 'Gāḍi ōḍō vēgadalli bisi keṭal jhaṇajhaṇa —',
      setupGloss: 'At express speed, the hot kettle clinks down the aisle —',
      blankLineNative: 'ತುಂಬಾ ____ ಆಯ್ತು, ಸ್ವಲ್ಪ ಕಡಿಮೆ ಮಾಡಿ!',
      blankLinePhonetic: 'Tumbā ____ āytu, svalpa kaḍime māḍi!',
      blankSlotHint: 'Word meaning "too much / extra"',
      acceptedTerms: ['ಜಾಸ್ತಿ', 'jasti', 'jāsti', 'kadime', 'kaḍime', 'ಸ್ವಲ್ಪ'],
      expectedRegister: 'jugaad',
      jugaadBluff: {
        native: 'ಸ್ನೇಹದ ಬೆಲೆ ಹಾಕಿ ಅಣ್ಣಾ, ಹತ್ತು ರೂಪಾಯಿ ಇಳಿಸಿ!',
        phonetic: 'Snēhada bele hāki aṇṇā, hattu rūpāyi iḷisi!',
        gloss: 'Charge me the friendship rate, brother — knock off ten!',
        reaction: 'Chai Wallah winks, pours an extra frothy splash, and drops the rate.',
      },
      winLine: {
        native: 'ಅಬ್ಬಾ! ನೀವು ಲೋಕಲ್ ಕಿಂಗ್, ನಿಮಗಾಗಿ ರಿಯಾಯಿತಿ!',
        phonetic: 'Abbā! Nīvu lōkal kiṅg, nimagāgi riyāyiti!',
        gloss: 'Whoa! You speak like a local king — special discount for you!',
      },
    },
    {
      npcKey: 'tte',
      title: 'Brass-Badge Clipboard Check',
      setupNative: 'ಪೆನ್ಸಿಲ್ ಟಿಕ್ ಆಯಿತು, ಚಾರ್ಟ್ ಕೈಯಲ್ಲಿದೆ —',
      setupPhonetic: 'Pensil ṭik āyitu, chārṭ kaiyallide —',
      setupGloss: 'Pencil ticked, reservation chart held steady —',
      blankLineNative: '____, ನನ್ನ ಸೀಟು ಎಲ್ಲಿದೆ?',
      blankLinePhonetic: '____, nanna sīṭu ellide?',
      blankSlotHint: 'Polite word for "excuse me / forgive me"',
      acceptedTerms: ['ಕ್ಷಮಿಸಿ', 'kshamisi', 'kṣamisi', 'ದಯವಿಟ್ಟು', 'dayavittu', 'dayaviṭṭu', 'ನಮಸ್ಕಾರ'],
      expectedRegister: 'respect',
      jugaadBluff: {
        native: 'ಟಿಕೆಟ್ ಹುಡುಕ್ತಿದ್ದೀನಿ ಸಾರ್, ಹಸಿರು ಚೀಲದಲ್ಲಿ!',
        phonetic: 'Ṭikeṭ huḍuktiddīni sār, hasiru chīladalli!',
        gloss: 'Fishing the ticket out right now sir, bottom of the green bag!',
        reaction: 'The TTE chuckles into his moustache and waits politely.',
      },
      winLine: {
        native: 'ವೆರಿ ಗುಡ್! ಸೀಟು ದೃಢ, ಶುಭ ಪ್ರಯಾಣ!',
        phonetic: 'Veri guḍ! Sīṭu dṛḍha, shubha prayāṇa!',
        gloss: 'Very good! Berth confirmed — pleasant journey!',
      },
    },
  ]),

  // ========================= 2. TAMIL =========================
  tamil: buildRouteClashes('tamil', 'ta-IN', [
    {
      npcKey: 'card-squad',
      title: 'Villupuram Card Bet',
      setupNative: 'தென்னை மரம் ஆடுது, சீட்டுக் கட்டு ஓடுது —',
      setupPhonetic: 'Thennai maram aadudhu, seettuk kattu odudhu —',
      setupGloss: 'Coconut palms sway outside, the card deck flies —',
      blankLineNative: 'பந்தயம் ஜெயிச்சா ஒரு ____ சுண்டல்!',
      blankLinePhonetic: 'Bandhayam jeyichaa oru ____ sundal!',
      blankSlotHint: 'Tamil word for "fifty" or "twenty" or "hot"',
      acceptedTerms: ['இருபது', 'irubadhu', 'ஐம்பது', 'aimbadhu', 'முப்பது', 'muppadhu', 'சூடான', 'soodana'],
      expectedRegister: 'adda',
      jugaadBluff: {
        native: 'கார்டு சுத்தமா போகுது மச்சான், அடுத்த ரவுண்டு என்னுது!',
        phonetic: 'Card suththamaa pogudhu machaan, adutha round ennudhu!',
        gloss: 'Wild shuffle buddy — next round is mine for sure!',
        reaction: 'Squad bursts out laughing and deals you another crisp hand.',
      },
      winLine: {
        native: 'அட போங்கப்பா! இன்னைக்கு நீதான் கோச் சாம்பியன்!',
        phonetic: 'Ada pongappa! Innaikku needhaan coach champion!',
        gloss: 'Unbelievable! Today you are the Cholan Express champion!',
      },
    },
    {
      npcKey: 'ajji',
      title: 'Paatti Steel-Tiffin Honor',
      setupNative: 'எலுமிச்சை சாதம் மணக்குது, பாட்டி சிரிக்குது —',
      setupPhonetic: 'Elumichai saadham manakkudhu, paatti sirikkudhu —',
      setupGloss: 'Lemon rice smells divine, Paatti beams warmly —',
      blankLineNative: 'ரொம்ப ____, பாட்டி!',
      blankLinePhonetic: 'Romba ____, paatti!',
      blankSlotHint: 'Respectful word for "thank you"',
      acceptedTerms: ['நன்றி', 'nandri', 'நன்றிங்க', 'nandringa'],
      expectedRegister: 'respect',
      jugaadBluff: {
        native: 'சாப்பாடு தேவாமிர்தம், இன்னொரு வாய் போதும்!',
        phonetic: 'Saappaadu dhevaamirdham, innoru vaai podhum!',
        gloss: 'Pure nectar, Paatti — just one more bite!',
        reaction: 'Paatti pats your shoulder and hands over extra pickle.',
      },
      winLine: {
        native: 'நல்லா இருப்பா! தஞ்சாவூர் வரைக்கும் பசிக்காது!',
        phonetic: 'Nalla iruppaa! Thanjavur varaikkum pasikkaadhu!',
        gloss: 'Stay blessed! You will not go hungry all the way to Thanjavur!',
      },
    },
    {
      npcKey: 'tolly-buff',
      title: 'Kaveri Delta Interval Riff',
      setupNative: 'விசில் அடிச்சுது வண்டி, ஜன்னல் முழுக்க காத்து —',
      setupPhonetic: 'Visil adichudhu vandi, jannal muzhukka kaathu —',
      setupGloss: 'The train whistle blows, breeze fills every window —',
      blankLineNative: 'தஞ்சாவூர் எத்தனை ____ வரும் பாஸ்?',
      blankLinePhonetic: 'Thanjavur ethanai ____ varum boss?',
      blankSlotHint: 'Word meaning "o\'clock / hour"',
      acceptedTerms: ['மணிக்கு', 'மணி', 'manikku', 'mani', 'எப்போ', 'eppo'],
      expectedRegister: 'adda',
      jugaadBluff: {
        native: 'கிளைமாக்ஸ் நெருங்கிடுச்சு, பாப்கார்ன் மட்டும் மிஸ்ஸிங்!',
        phonetic: 'Climax nerungiduchu, popcorn mattum missing!',
        gloss: 'Climax is right around the bend — only popcorn is missing!',
        reaction: 'He bursts into applause and throws a mock-trailer salute.',
      },
      winLine: {
        native: 'செம மாஸ் டயலாக்! அடுத்த ஸ்டேஷன்ல கொண்டாட்டம்!',
        phonetic: 'Sema mass dialogue! Adutha station-la kondaattam!',
        gloss: 'Peak mass dialogue! Celebration at the next platform!',
      },
    },
    {
      npcKey: 'bengali-didi',
      title: 'Delta Notebook Inquiry',
      setupNative: 'பச்சை வயல் ஓரத்தில், கவிதை எழுதும் நேரம் —',
      setupPhonetic: 'Pachai vayal orathil, kavidhai ezhudhum neram —',
      setupGloss: 'By the emerald paddies, time for a notebook line —',
      blankLineNative: 'இங்க தண்ணி ____ கிடைக்கும்?',
      blankLinePhonetic: 'Inga thanni ____ kidaikkum?',
      blankSlotHint: 'Question word for "where"',
      acceptedTerms: ['எங்க', 'enga', 'enge', 'எங்கே'],
      expectedRegister: 'respect',
      jugaadBluff: {
        native: 'வழி தெரியலன்னாலும், இயற்கை அழகா இருக்கு!',
        phonetic: 'Vazhi theriyalannaalum, iyarkai azhagaa irukku!',
        gloss: 'Even if we miss the platform sign, the fields look poetic!',
        reaction: 'Didi smiles and sketches a palmyra leaf in her margin.',
      },
      winLine: {
        native: 'அருமை! தெளிவான கேள்விக்கு இனிமையான பதில்!',
        phonetic: 'Arumai! Thelivaana kelvikku inimaiyaana badhil!',
        gloss: 'Splendid! A crisp question deserves a sweet answer!',
      },
    },
    {
      npcKey: 'sardarji-uncle',
      title: 'Chilled Lassi Salute',
      setupNative: 'குளிர்ந்த லஸ்ஸி கையிலே, சிரிப்பு நெஞ்சிலே —',
      setupPhonetic: 'Kulirndha lassi kaiyile, sirippu nenjile —',
      setupGloss: 'Cold lassi in hand, warm laughter in heart —',
      blankLineNative: '____, நீங்க எப்படி இருக்கீங்க?',
      blankLinePhonetic: '____, neenga eppadi irukkeenga?',
      blankSlotHint: 'Polite Tamil greeting',
      acceptedTerms: ['வணக்கம்', 'vanakkam', 'வாங்க', 'vaanga'],
      expectedRegister: 'warm',
      jugaadBluff: {
        native: 'வண்டியில நண்பர்கள் சேர்ந்தா பயணம் கொண்டாட்டம்!',
        phonetic: 'Vandiyila nanbargal serndhaa payanam kondaattam!',
        gloss: 'When friends meet on a train, every mile is a festival!',
        reaction: 'Uncle beams and raises his steel glass in salute.',
      },
      winLine: {
        native: 'பலே பலே! இதோ உங்க சிறப்பு மலை லஸ்ஸி!',
        phonetic: 'Balle balle! Idho unga sirappu malai lassi!',
        gloss: 'Balle balle! Here is your extra-creamy special lassi!',
      },
    },
    {
      npcKey: 'chai-wallah',
      title: 'Davara Froth Bargain',
      setupNative: 'தவராவில் நுரை பொங்கும், சுடச்சுட பில்டர் காபி —',
      setupPhonetic: 'Davaraavil nurai pongum, sudachuda filter kaapi —',
      setupGloss: 'Froth climbs the davara, piping-hot filter kaapi —',
      blankLineNative: '____ கொஞ்சம் குறைங்க அண்ணா!',
      blankLinePhonetic: '____ konjam kurainga anna!',
      blankSlotHint: 'Word meaning "price"',
      acceptedTerms: ['விலை', 'vilai', 'கம்மியா', 'kammiyaa', 'ரூபாய்', 'roobai'],
      expectedRegister: 'jugaad',
      jugaadBluff: {
        native: 'தினமும் வர்ற வாடிக்கையாளர், ஒரு சின்ன சலுகை!',
        phonetic: 'Dhinamum varra vaadikkaiyaalar, oru chinna salugai!',
        gloss: 'Daily commuter discount, brother — keep the froth high!',
        reaction: 'Kaapi Annan grins and slides the price down by ten.',
      },
      winLine: {
        native: 'சரிங்க! உங்களுக்காகவே நுரை தூக்கி ஊத்துறேன்!',
        phonetic: 'Saringa! Ungalukkaagave nurai thookki oothuren!',
        gloss: 'Deal! Pouring an extra-tall arc of froth just for you!',
      },
    },
    {
      npcKey: 'tte',
      title: 'Egmore Chart Inspection',
      setupNative: 'டிக்கெட் சார்ட் கையிலே, கூர்மையான பார்வை —',
      setupPhonetic: 'Ticket chart kaiyile, koormaiyaana paarvai —',
      setupGloss: 'Ticket chart steady in hand, sharp inspector gaze —',
      blankLineNative: '____, என் பெர்த் எது?',
      blankLinePhonetic: '____, en berth edhu?',
      blankSlotHint: 'Polite word for "excuse me / sorry"',
      acceptedTerms: ['மன்னிச்சுக்கோங்க', 'மன்னிக்கவும்', 'mannichukkonga', 'mannikkavum', 'தயவு', 'dhayavu', 'வணக்கம்'],
      expectedRegister: 'respect',
      jugaadBluff: {
        native: 'டிக்கெட் பையில் இருக்கு சார், ஒரு நொடி!',
        phonetic: 'Ticket paiyil irukku sir, oru nodi!',
        gloss: 'Ticket is tucked in the pouch sir, just one second!',
        reaction: 'TTE gives a brisk nod and flips cleanly to your coach page.',
      },
      winLine: {
        native: 'சபாஷ்! மரியாதையான பயணி — சுகமான பயணம்!',
        phonetic: 'Sabaash! Mariyaadhaiyaana payani — sukhamaana payanam!',
        gloss: 'Well done! Courteous traveller — have a comfortable ride!',
      },
    },
  ]),

  // ========================= 3. MARATHI =========================
  'marathi-deccan-queen': buildRouteClashes('marathi-deccan-queen', 'mr-IN', [
    {
      npcKey: 'card-squad',
      title: 'Bhor Ghat Trump Call',
      setupNative: 'घाटातून गाडी पळते, पानांची बाजी रंगते —',
      setupPhonetic: 'Ghāṭātūn gāḍī paḷte, pānānchī bājī rangte —',
      setupGloss: 'The train speeds through the ghat, the card pot heats up —',
      blankLineNative: 'अरे मित्रा, वडापाव ____ रुपये?',
      blankLinePhonetic: 'Are mitrā, vaḍāpāv ____ rupaye?',
      blankSlotHint: 'Question word for "how much / how many"',
      acceptedTerms: ['किती', 'kiti', 'kitī', 'वीस', 'vis', 'vīs'],
      expectedRegister: 'adda',
      jugaadBluff: {
        native: 'बोगदा आला रे, माझी पानं अंधारात जिंकणार!',
        phonetic: 'Bogdā ālā re, mājhī pānaṁ andhārāt jinkaṇār!',
        gloss: 'Tunnel incoming — my cards always win in the dark!',
        reaction: 'Squad erupts in cheers as the tunnel whistle cuts in.',
      },
      winLine: {
        native: 'लय भारी! तू तर डेक्कन क्वीनचा बाप निघालास!',
        phonetic: 'Lay bhārī! Tū tar Deccan Queen-chā bāp nighālās!',
        gloss: 'Super awesome! You played like a true Deccan Queen regular!',
      },
    },
    {
      npcKey: 'ajji',
      title: 'Kanda Pohe Courtesy',
      setupNative: 'डब्यातून सुगंध सुटला, कोथिंबीर वर चमकली —',
      setupPhonetic: 'Ḍabyātūn sugandha suṭlā, kothimbīr var chamaklī —',
      setupGloss: 'Aroma floats from the dabba, coriander gleams on top —',
      blankLineNative: 'आजी, तुमचे खूप ____!',
      blankLinePhonetic: 'Ājī, tumche khūp ____!',
      blankSlotHint: 'Word meaning "thank you"',
      acceptedTerms: ['धन्यवाद', 'dhanyavad', 'dhanyavād', 'आभार', 'aabhar'],
      expectedRegister: 'respect',
      jugaadBluff: {
        native: 'लोणावळ्यापर्यंत वास गेला आजी, तुमचा डबा भारी!',
        phonetic: 'Loṇāvaḷyāparyant vās gelā ājī, tumchā ḍabā bhārī!',
        gloss: 'The aroma reached Lonavala Ajji — legendary dabba!',
        reaction: 'Ajji laughs and presses a foil-wrapped chikki into your hand.',
      },
      winLine: {
        native: 'वा! किती गोड बोलतोस, खुश रहा बाळा!',
        phonetic: 'Vā! Kitī goḍ boltos, khush rahā bāḷā!',
        gloss: 'Oh how sweetly you speak — stay blessed, child!',
      },
    },
    {
      npcKey: 'tolly-buff',
      title: 'Tunnel-Shot Drama',
      setupNative: 'पावसाचे थेंब काचेवर, खिडकीबाहेर धबधबे —',
      setupPhonetic: 'Pāvsāche themb kāchevar, khiḍkībāher dhabdhabe —',
      setupGloss: 'Raindrops streak the glass, waterfalls tumble down the cliffs —',
      blankLineNative: 'गाडी कधी पोहोचेल, ____ नाही का होणार?',
      blankLinePhonetic: 'Gāḍī kadhī pohochēl, ____ nāhī kā hoṇār?',
      blankSlotHint: 'Word meaning "delay / late"',
      acceptedTerms: ['उशीर', 'ushir', 'ushīr', 'मिनिटं', 'minita', 'वेळ'],
      expectedRegister: 'adda',
      jugaadBluff: {
        native: 'स्लो-मोशन शॉट आहे भाऊ, घड्याळ पण थांबलंय!',
        phonetic: 'Slo-mo shōṭ āhe bhāū, ghaḍyāḷ paṇ thāmbalay!',
        gloss: 'It is a slow-motion hero shot bro — even the clock paused!',
        reaction: 'Tolly Buff grins wide and snaps a dramatic window photo.',
      },
      winLine: {
        native: 'कडक! एकदम सुपरहिट सीन झाला भाऊ!',
        phonetic: 'Kaḍak! Ekdam superhiṭ sīn jhālā bhāū!',
        gloss: 'Crisp! That turned into an absolute superhit scene, bro!',
      },
    },
    {
      npcKey: 'bengali-didi',
      title: 'Waterfall Sketchbook',
      setupNative: 'डोंगरातून धुके आले, वहीत अक्षरे उमटली —',
      setupPhonetic: 'Ḍongarātūn dhuke āle, vahīt akṣare umaṭlī —',
      setupGloss: 'Mist rolls from the ridges, letters bloom on the page —',
      blankLineNative: 'पुढचं स्टेशन ____ आहे?',
      blankLinePhonetic: 'Puḍhchaṁ sṭeshan ____ āhe?',
      blankSlotHint: 'Question word for "where"',
      acceptedTerms: ['कुठे', 'kuthe', 'kuṭhe', 'कोणतं', 'konata'],
      expectedRegister: 'respect',
      jugaadBluff: {
        native: 'ढगांमधून प्रवास आहे, नाव वाचायला मजा येते!',
        phonetic: 'Ḍhagānmadhūn pravās āhe, nāv vāchāylā majā yete!',
        gloss: 'Riding straight through clouds — fun spotting the signs!',
        reaction: 'Didi nods approvingly and circles "Lonavala" in neat ink.',
      },
      winLine: {
        native: 'खूप छान! तुमची मराठी मोत्यांसारखी आहे!',
        phonetic: 'Khūp chhān! Tumchī Marāṭhī motyānsārkhī āhe!',
        gloss: 'Lovely! Your Marathi rolls out like a string of pearls!',
      },
    },
    {
      npcKey: 'sardarji-uncle',
      title: 'Ghat-Side Lassi Cheer',
      setupNative: 'थंड हवा आणि मस्त लस्सी, दिलखुलास गप्पा —',
      setupPhonetic: 'Thaṇḍ havā āṇi masta lassi, dilkhulās gappā —',
      setupGloss: 'Cool breeze and sweet lassi, wide-hearted laughter —',
      blankLineNative: '____, तुम्ही कसे आहात?',
      blankLinePhonetic: '____, tumhī kase āhāt?',
      blankSlotHint: 'Respectful Marathi greeting',
      acceptedTerms: ['नमस्कार', 'namaskar', 'namaskār', 'सुप्रभात', 'suprabhat'],
      expectedRegister: 'warm',
      jugaadBluff: {
        native: 'प्रवासातली मैत्री सर्वात भारी असते काका!',
        phonetic: 'Pravāsātalī maitrī sarvāt bhārī aste kākā!',
        gloss: 'Train friendships are the finest kind, uncle!',
        reaction: 'Uncle laughs warmly and passes you a brimming steel cup.',
      },
      winLine: {
        native: 'शाब्बास मित्रा! लस्सीचा अजून एक ग्लास घे!',
        phonetic: 'Shābbās mitrā! Lassīchā ajūn ek glās ghe!',
        gloss: 'Bravo friend! Take one more frothy glass of lassi!',
      },
    },
    {
      npcKey: 'chai-wallah',
      title: 'Cutting-Chai Bargaining',
      setupNative: 'वाफाळता कटिंग चहा, खिडकीवरची घाई —',
      setupPhonetic: 'Vāphāḷtā kaṭiṅg chahā, khiḍkīvarchī ghāī —',
      setupGloss: 'Steaming cutting chai, brisk window-side rush —',
      blankLineNative: 'वीस ____ आहेत, थोडी सूट द्या ना!',
      blankLinePhonetic: 'Vīs ____ āhet, thoḍī sūṭ dyā nā!',
      blankSlotHint: 'Word meaning "too much / a lot"',
      acceptedTerms: ['खूप', 'khup', 'khūp', 'सूट', 'sut', 'sūṭ', 'कमी'],
      expectedRegister: 'jugaad',
      jugaadBluff: {
        native: 'पुणे-मुंबई डेली पॅसेंजरचा मान ठेवा दादा!',
        phonetic: 'Puṇe-Mumbaī ḍelī paiseñjarchā mān ṭhevā dādā!',
        gloss: 'Honor the Pune–Mumbai regular’s rate, brother!',
        reaction: 'Chai Wallah winks and waves five rupees off the tab.',
      },
      winLine: {
        native: 'वा वा! पक्का मुंबईकर बोललास, घे सूट!',
        phonetic: 'Vā vā! Pakkā Mumbaikar bollās, ghe sūṭ!',
        gloss: 'Wah-wah! Spoken like a true Mumbaikar — discount granted!',
      },
    },
    {
      npcKey: 'tte',
      title: 'CSMT Ticket Ledger',
      setupNative: 'जॅकेटवर ब्रँच बॅज, हातात पक्कं पेन —',
      setupPhonetic: 'Jäkeṭvar brās bāj, hātāt pakkaṁ pen —',
      setupGloss: 'Brass badge gleaming, fountain pen poised over the chart —',
      blankLineNative: '____, माझा बर्थ कुठे आहे?',
      blankLinePhonetic: '____, mājhā barth kuṭhe āhe?',
      blankSlotHint: 'Polite word for "please" or "excuse me"',
      acceptedTerms: ['कृपया', 'kripaya', 'kṛpayā', 'माफ', 'maph', 'māph', 'नमस्कार'],
      expectedRegister: 'respect',
      jugaadBluff: {
        native: 'पावती एकदम सेफ आहे साहेब, बॅगमध्ये!',
        phonetic: 'Pāvtī ekdam seph āhe sāheb, bägmadhye!',
        gloss: 'Ticket is safe and sound sir, inside the satchel!',
        reaction: 'TTE gives a brisk approving nod and stamps your slip.',
      },
      winLine: {
        native: 'शाब्बास! सभ्य प्रवास, सुरक्षित मुंबई!',
        phonetic: 'Shābbās! Sabhya pravās, surakṣit Mumbaī!',
        gloss: 'Well done! Courteous ride, safe arrival in Mumbai!',
      },
    },
  ]),

  // ========================= 4. BENGALI =========================
  bengali: buildRouteClashes('bengali', 'bn-IN', [
    {
      npcKey: 'card-squad',
      title: 'Hooghly Adda Stakes',
      setupNative: 'নদীর হাওয়া বইছে, তাসের আড্ডা জমেছে —',
      setupPhonetic: 'Nodir hawa boichhe, taser adda jomechhe —',
      setupGloss: 'River breeze drifts in, the card adda heats up —',
      blankLineNative: 'দুটো ঝালমুড়ি ____ টাকা?',
      blankLinePhonetic: 'Duto jhalmuri ____ taka?',
      blankSlotHint: 'Question word for "how much"',
      acceptedTerms: ['কত', 'koto', 'দাম', 'dam', 'ত্রিশ', 'trish'],
      expectedRegister: 'adda',
      jugaadBluff: {
        native: 'ভালো তাস পড়লে বর্ধমানে সবাইকে চা খাওয়াবো!',
        phonetic: 'Bhalo tas porle Bardhamane shobaike cha khawabo!',
        gloss: 'If a good hand lands, Bardhaman tea is on me!',
        reaction: 'The whole bay bangs the folding table cheering your spirit.',
      },
      winLine: {
        native: 'দারুণ! আড্ডার আসল রাজা তো তুমিই!',
        phonetic: 'Darun! Addar ashol raja to tumii!',
        gloss: 'Brilliant! You are the true king of this adda!',
      },
    },
    {
      npcKey: 'ajji',
      title: 'Luchi-Alur Dom Warmth',
      setupNative: 'টিফিন বাটি খুলল, গরম লুচির সুবাস —',
      setupPhonetic: 'Tifin bati khullo, gorom luchir shubash —',
      setupGloss: 'The tiffin lid pops, warm luchi fills the bay —',
      blankLineNative: 'মাসিমা, অনেক ____!',
      blankLinePhonetic: 'Mashima, onek ____!',
      blankSlotHint: 'Word meaning "thank you"',
      acceptedTerms: ['ধন্যবাদ', 'dhonnobad', 'dhanyabad', 'দারুণ', 'darun'],
      expectedRegister: 'respect',
      jugaadBluff: {
        native: 'এমন রান্না হলে লজ্জা রাখা মুশকিল!',
        phonetic: 'Emon ranna hole lojja rakha mushkil!',
        gloss: 'With cooking this good, staying shy is impossible!',
        reaction: 'Mashima beams and tucks one more puffed luchi onto your plate.',
      },
      winLine: {
        native: 'বাঃ বাঃ! আরেকটা নাও, মিষ্টি দইও আছে!',
        phonetic: 'Bah bah! Arekta nao, mishti doio achhe!',
        gloss: 'Wonderful! Have another — there is mishti doi too!',
      },
    },
    {
      npcKey: 'tolly-buff',
      title: 'Bardhaman Fast-Cut',
      setupNative: 'ইঞ্জিন ছুটছে জোরে, জানালার বাইরে ধান —',
      setupPhonetic: 'Injin chhutche jore, janalar baire dhan —',
      setupGloss: 'The engine races ahead, green paddy rushes past —',
      blankLineNative: 'ট্রেনটা শিলিগুড়ি ____ পৌঁছবে?',
      blankLinePhonetic: 'Trainta Shiliguri ____ pouchhobe?',
      blankSlotHint: 'Question word for "when"',
      acceptedTerms: ['কখন', 'kokhon', 'কটা', 'kota', 'বাজে', 'baje'],
      expectedRegister: 'adda',
      jugaadBluff: {
        native: 'সিনেমার আসল মোড় তো এখনও বাকি দাদা!',
        phonetic: 'Sinemar ashol mor to ekhono baki dada!',
        gloss: 'The real plot twist is still ahead, brother!',
        reaction: 'Cinema Buff whistles and applauds the cliffhanger timing.',
      },
      winLine: {
        native: 'ফাটাফাটি! একদম হিরো-মার্কা টাইমিং!',
        phonetic: 'Fatfati! Ekdom hiro-marka taiming!',
        gloss: 'Smashing! Pure hero-entry timing!',
      },
    },
    {
      npcKey: 'bengali-didi',
      title: 'River-Bridge Couplet',
      setupNative: 'বর্ষার মেঘ জমছে, খাতায় কলম চলছে —',
      setupPhonetic: 'Borshar megh jomchhe, khatay kolom cholchhe —',
      setupGloss: 'Monsoon clouds gather, pen glides across the diary —',
      blankLineNative: 'আমাদের পরের স্টেশন ____?',
      blankLinePhonetic: 'Amader porer steshon ____?',
      blankSlotHint: 'Question word for "where"',
      acceptedTerms: ['কোথায়', 'kothay', 'কোন দিকে', 'kon dike'],
      expectedRegister: 'respect',
      jugaadBluff: {
        native: 'আড্ডার ছলে ঠিকানা হারলেও ক্ষতি নেই দিদি!',
        phonetic: 'Addar chhole thikana harleo khoti nei didi!',
        gloss: 'Even losing track of stations inside good adda is bliss, Didi!',
        reaction: 'Didi smiles warmly and shares a sip from her Darjeeling flask.',
      },
      winLine: {
        native: 'অসাধারণ! আপনার বাংলা খুব মিষ্টি শোনাচ্ছে!',
        phonetic: 'Oshadharon! Apnar Bangla khub mishti shonachchhe!',
        gloss: 'Extraordinary! Your Bengali sounds wonderfully sweet!',
      },
    },
    {
      npcKey: 'sardarji-uncle',
      title: 'Clay-Cup & Lassi Peace',
      setupNative: 'ঠান্ডা লস্যি হাতে, হাসির রোল ডব্বায় —',
      setupPhonetic: 'Thanda lossi hate, hashir rol dobbay —',
      setupGloss: 'Chilled lassi in hand, laughter rolling down the coach —',
      blankLineNative: '____, আপনি কেমন আছেন?',
      blankLinePhonetic: '____, apni kemon achhen?',
      blankSlotHint: 'Respectful Bengali greeting',
      acceptedTerms: ['নমস্কার', 'nomoskar', 'namaskar', 'আসুন', 'ashun'],
      expectedRegister: 'warm',
      jugaadBluff: {
        native: 'লস্যির ফেনা দেখেই মনটা ভালো হয়ে গেল!',
        phonetic: 'Lossir fena dekhei monta bhalo hoye gelo!',
        gloss: 'Just seeing that lassi froth cheered up my whole trip!',
        reaction: 'Uncle laughs heartily and pours you a chilled steel glass.',
      },
      winLine: {
        native: 'সাবাশ দাদা! মন ভরে লস্যি খাও!',
        phonetic: 'Shabash dada! Mon bhore lossi khao!',
        gloss: 'Bravo brother! Drink up to your heart’s content!',
      },
    },
    {
      npcKey: 'chai-wallah',
      title: 'Bharer Cha Deal',
      setupNative: 'মাটির ভাঁড়ে গরম চা, আদার কড়া গন্ধ —',
      setupPhonetic: 'Matir bhare gorom cha, adar kora gondho —',
      setupGloss: 'Hot tea in clay cups, crisp ginger aroma —',
      blankLineNative: '____ একটু কমান না, পঞ্চাশ টাকায় দিন!',
      blankLinePhonetic: '____ ektu koman na, ponchash takay din!',
      blankSlotHint: 'Word meaning "price"',
      acceptedTerms: ['দামটা', 'দাম', 'damta', 'dam', 'কমান', 'koman'],
      expectedRegister: 'jugaad',
      jugaadBluff: {
        native: 'দাদাকে একটু ছাড় দিন, কবিতা শোনাবো!',
        phonetic: 'Dadake ektu chhar din, kobita shonabo!',
        gloss: 'Knock a bit off for a friend and I will recite a couplet!',
        reaction: 'Chai Wallah chuckles and hands over an extra crisp clay cup.',
      },
      winLine: {
        native: 'বাহ্! খাঁটি কলকাতার কায়দা — এই নিন ছাড়!',
        phonetic: 'Bah! Khanti Kolkatar kayda — ei nin chhar!',
        gloss: 'Wah! Genuine Kolkata charm — discount yours!',
      },
    },
    {
      npcKey: 'tte',
      title: 'Howrah Chart Check',
      setupNative: 'হাতে তালিকা খাতা, কপালে চশমা —',
      setupPhonetic: 'Hate talika khata, kopale choshma —',
      setupGloss: 'Chart ledger open, spectacles perched briskly —',
      blankLineNative: '____, একটু জায়গা দেবেন?',
      blankLinePhonetic: '____, ektu jayga deben?',
      blankSlotHint: 'Respectful phrase for "excuse me"',
      acceptedTerms: ['মাফ করবেন', 'মাফ', 'maf korben', 'maf', 'নমস্কার', 'nomoskar'],
      expectedRegister: 'respect',
      jugaadBluff: {
        native: 'টিকিটটা ব্যাগের কোণে লুকিয়ে আছে, বের করছি!',
        phonetic: 'Tikitta byager kone lukiye achhe, ber korchhi!',
        gloss: 'The ticket is hiding in my bag corner — pulling it out!',
        reaction: 'TTE nods wryly and ticks your berth with a crisp pencil flourish.',
      },
      winLine: {
        native: 'চমৎকার ভদ্রতা! শুভ যাত্রা হোক!',
        phonetic: 'Chomotkar bhodrota! Shubho jatra hok!',
        gloss: 'Splendid courtesy! Have a wonderful journey!',
      },
    },
  ]),

  // ========================= 5. MALAYALAM =========================
  malayalam: buildRouteClashes('malayalam', 'ml-IN', [
    {
      npcKey: 'card-squad',
      title: 'Alappuzha Boat-Race Cards',
      setupNative: 'കായൽ കാറ്റ് വീശുന്നു, ചീട്ട് കളി തകൃതി —',
      setupPhonetic: 'Kaayal kaattu veeshunnu, cheettu kali thakruthi —',
      setupGloss: 'Backwater breeze drifts in, the card game roars —',
      blankLineNative: 'പഴം പൊരിക്ക് ____ രൂപയാണ്?',
      blankLinePhonetic: 'Pazham porikku ____ roopayaanu?',
      blankSlotHint: 'Question word for "how much / how many"',
      acceptedTerms: ['എത്ര', 'ethra', 'രണ്ട്', 'randu', 'അഞ്ച്', 'anchu'],
      expectedRegister: 'adda',
      jugaadBluff: {
        native: 'അടുത്ത കളി എന്റേതാണ്, സുലൈമാനി തയ്യാറാക്കിക്കോ!',
        phonetic: 'Adutha kali entethaanu, sulaimaani thayyaaraakkikko!',
        gloss: 'Next trick is mine — keep the sulaimani ready!',
        reaction: 'Squad erupts cheering as rain taps against the window bars.',
      },
      winLine: {
        native: 'പൊളിച്ചു! നീയാണ് കോഴിക്കോടൻ മാസ്റ്റർ!',
        phonetic: 'Polichu! Neeyaanu Kozhikkodan master!',
        gloss: 'Smashed it! You are the Kozhikode card master!',
      },
    },
    {
      npcKey: 'ajji',
      title: 'Wedding-Sari Courtesy',
      setupNative: 'കസവ് സാരി തിളങ്ങുന്നു, പഴം പൊരി ചൂടോടെ —',
      setupPhonetic: 'Kasavu saari thilangunnu, pazham pori choodode —',
      setupGloss: 'Kasavu gold glints, banana fritters arrive hot —',
      blankLineNative: 'വളരെ ____, അമ്മമ്മേ!',
      blankLinePhonetic: 'Valare ____, ammamme!',
      blankSlotHint: 'Word meaning "thank you"',
      acceptedTerms: ['നന്ദി', 'nandi', 'സന്തോഷം', 'santhosham'],
      expectedRegister: 'respect',
      jugaadBluff: {
        native: 'ഇത്ര രുചി, ഒരു കല്യാണസദ്യ പോലെയുണ്ട്!',
        phonetic: 'Ithra ruchi, oru kalyaanasadhya poleyundu!',
        gloss: 'So delicious it tastes like a full wedding feast!',
        reaction: 'Ammamma laughs softly and slides two more fritters your way.',
      },
      winLine: {
        native: 'നന്നായി വരട്ടെ മോനേ! കല്യാണത്തിന് ഉറപ്പായി വരണം!',
        phonetic: 'Nannaayi varatte mone! Kalyaanaththinu urappaayi varanam!',
        gloss: 'May good things follow you! You must come to the wedding!',
      },
    },
    {
      npcKey: 'tolly-buff',
      title: 'Monsoon Interval Shot',
      setupNative: 'മഴത്തുള്ളി ജനലിൽ, വണ്ടി പാളത്തിൽ പായുന്നു —',
      setupPhonetic: 'Mazhaththulli janalil, vandi paalaththil paayunnu —',
      setupGloss: 'Rain beads on the pane, the train flies along the rail —',
      blankLineNative: 'ആലപ്പുഴയിൽ എത്ര ____ നിർത്തും?',
      blankLinePhonetic: 'Alappuzhayil ethra ____ nirththum?',
      blankSlotHint: 'Word meaning "time / duration"',
      acceptedTerms: ['നേരം', 'neram', 'എപ്പോൾ', 'eppol', 'മിനിറ്റ്', 'minittu'],
      expectedRegister: 'adda',
      jugaadBluff: {
        native: 'മഴയത്ത് സീൻ ഗംഭീരം, ബിജിഎം തുടങ്ങിക്കോളൂ!',
        phonetic: 'Mazhayathu scene gambheeram, BGM thudangikkoloo!',
        gloss: 'Rainy frame is epic — cue the background score!',
        reaction: 'He gives a dramatic thumbs-up as coconut palms blur past.',
      },
      winLine: {
        native: 'കിടുക്കൻ പഞ്ച്! സൂപ്പർഹീറോ എൻട്രി പോലെ!',
        phonetic: 'Kidukkan punch! Superhero entry pole!',
        gloss: 'Killer punchline! Pure superhero entry energy!',
      },
    },
    {
      npcKey: 'bengali-didi',
      title: 'Backwater Bridge Verse',
      setupNative: 'കണ്ണാടി പോലെ കായൽ, പനകൾ തലയാട്ടുന്നു —',
      setupPhonetic: 'Kannaadi pole kaayal, panakal thalayaattunnu —',
      setupGloss: 'Backwaters shine like mirrors, palms nod in unison —',
      blankLineNative: 'ആലപ്പുഴ സ്റ്റേഷൻ ____ ആണ്?',
      blankLinePhonetic: 'Alappuzha station ____ aanu?',
      blankSlotHint: 'Question word for "where"',
      acceptedTerms: ['എവിടെ', 'evide', 'എവിടെയാണ്', 'evideyaanu', 'ഏത്', 'ethu'],
      expectedRegister: 'respect',
      jugaadBluff: {
        native: 'യാത്ര തന്നെ കവിതയാണ്, വഴി ചോദിച്ചാൽ രസമുണ്ട്!',
        phonetic: 'Yaathra thanne kavidhayaan, vazhi chodichaal rasamundu!',
        gloss: 'The journey itself is poetry — even asking directions feels sweet!',
        reaction: 'Didi smiles gently and turns to a fresh diary page.',
      },
      winLine: {
        native: 'മനോഹരം! നിങ്ങളുടെ മലയാളം കവിത പോലെ ഒഴുകുന്നു!',
        phonetic: 'Manoharam! Ningalude Malayalam kavidha pole ozhukunnu!',
        gloss: 'Beautiful! Your Malayalam flows like a backwater poem!',
      },
    },
    {
      npcKey: 'sardarji-uncle',
      title: 'Coastal Lassi Toast',
      setupNative: 'തണുത്ത ലസ്സി കപ്പിൽ, നിറഞ്ഞ മനസ്സിൽ ചിരി —',
      setupPhonetic: 'Thanuththa lassi kappil, niranja manassil chiri —',
      setupGloss: 'Cold lassi in the cup, warm cheer in the heart —',
      blankLineNative: '____, നിങ്ങൾക്ക് സുഖമാണോ?',
      blankLinePhonetic: '____, ningalkku sukhamaano?',
      blankSlotHint: 'Polite Malayalam greeting',
      acceptedTerms: ['നമസ്കാരം', 'namaskaaram', 'namaskaram', 'സുഖം', 'sukham'],
      expectedRegister: 'warm',
      jugaadBluff: {
        native: 'ചിരിക്കുന്ന മുഖം തന്നെയാണ് വലിയ സ്വാഗതം!',
        phonetic: 'Chirikkunna mukham thanneyaanu valiya swaagatham!',
        gloss: 'A smiling face is the finest welcome on any track!',
        reaction: 'Uncle beams and hands over an extra-frothy steel glass.',
      },
      winLine: {
        native: 'അസ്സൽ! ദാ പിടിച്ചോ മധുരമുള്ള ലസ്സി!',
        phonetic: 'Assal! Daa pidicho madhuramulla lassi!',
        gloss: 'First-class! Catch this sweet chilled lassi!',
      },
    },
    {
      npcKey: 'chai-wallah',
      title: 'Sulaimani Stall Deal',
      setupNative: 'ചെറുനാരങ്ങ മണക്കുന്ന ചൂട് സുലൈമാനി —',
      setupPhonetic: 'Cherunaaranga manakkunna choodu sulaimaani —',
      setupGloss: 'Lemon-scented steam rising off hot sulaimani —',
      blankLineNative: 'മുപ്പത് രൂപയ്ക്ക് രണ്ട് പഴം പൊരി ____?',
      blankLinePhonetic: 'Muppathu roopaykku randu pazham pori ____?',
      blankSlotHint: 'Polite phrase meaning "can you give?"',
      acceptedTerms: ['തരാമോ', 'tharaamo', 'തരൂ', 'tharoo', 'വേണം', 'venam'],
      expectedRegister: 'jugaad',
      jugaadBluff: {
        native: 'പഴയ ചങ്ങാതിക്ക് ഒരു ചെറിയ സ്നേഹക്കുറവ്!',
        phonetic: 'Pazhaya changaathikku oru cheriya snehakkuravu!',
        gloss: 'A tiny friendship discount for a fellow traveller!',
        reaction: 'Chai Wallah winks and drops the rate with an extra squeeze of lime.',
      },
      winLine: {
        native: 'കൊള്ളാം! നിങ്ങൾക്കായി ഒരു സ്പെഷ്യൽ ഡിസ്കൗണ്ട്!',
        phonetic: 'Kollaam! Ningalkkaayi oru special discount!',
        gloss: 'Awesome! Special local discount just for you!',
      },
    },
    {
      npcKey: 'tte',
      title: 'Kozhikode Chart Check',
      setupNative: 'മഴ മാറിയ നേരം, ടിക്കറ്റ് ബുക്ക് തുറന്നു —',
      setupPhonetic: 'Mazha maariya neram, ticket book thurannu —',
      setupGloss: 'Rain clears briefly, the inspection ledger snaps open —',
      blankLineNative: '____, എന്റെ സീറ്റ് എവിടെയാണ്?',
      blankLinePhonetic: '____, ente seat evideyaanu?',
      blankSlotHint: 'Polite phrase for "excuse me / forgive me"',
      acceptedTerms: ['ക്ഷമിക്കണം', 'kshamikkanam', 'നമസ്കാരം', 'namaskaaram'],
      expectedRegister: 'respect',
      jugaadBluff: {
        native: 'ടിക്കറ്റ് ബാഗിലുണ്ട് സാർ, ഒറ്റ നിമിഷം!',
        phonetic: 'Ticket baagilundu sir, otta nimisham!',
        gloss: 'Ticket is right inside my bag sir — one single second!',
        reaction: 'TTE softens into a smile and waits patiently beside your berth.',
      },
      winLine: {
        native: 'നല്ലത്! സീറ്റ് ഉറപ്പിച്ചു, ശുഭയാത്ര!',
        phonetic: 'Nallathu! Seat urappichu, shubhayaathra!',
        gloss: 'Good! Seat confirmed — pleasant journey!',
      },
    },
  ]),

  // ========================= 6. TELUGU =========================
  telugu: buildRouteClashes('telugu', 'te-IN', [
    {
      npcKey: 'card-squad',
      title: 'Godavari Bridge Stakes',
      setupNative: 'బ్యారేజ్ గాలి వీస్తోంది, కార్డ్ ఆట వేడెక్కింది —',
      setupPhonetic: 'Bairēj gāli vīstōndi, kārḍ āṭa vēḍekkindi —',
      setupGloss: 'Barrage breeze sweeps in, the card pot heats up —',
      blankLineNative: 'ఇది ____ రూపాయలు, చెప్పండి బాస్!',
      blankLinePhonetic: 'Idi ____ rūpāyalu, cheppaṇḍi bās!',
      blankSlotHint: 'Question word for "how much"',
      acceptedTerms: ['ఎంత', 'enta', 'నాలుగు', 'nalugu', 'nālugu'],
      expectedRegister: 'adda',
      jugaadBluff: {
        native: 'బెటింగ్ టైమ్ బాస్, నెక్స్ట్ రౌండ్ నాదే!',
        phonetic: 'Beṭing ṭaim bās, nekṣṭ rauṇḍ nādē!',
        gloss: 'Betting time boss — next round goes to me!',
        reaction: 'Card Squad roars laughing and deals you back into the pot.',
      },
      winLine: {
        native: 'అదుర్స్! నువ్వే ఈ కోచ్ ఛాంపియన్ బాస్!',
        phonetic: 'Adurs! Nuvvē ī kōch chāmpiyan bās!',
        gloss: 'Tremendous! You are the champion of this coach, boss!',
      },
    },
    {
      npcKey: 'ajji',
      title: 'Gongura Dabba Love',
      setupNative: 'స్టీల్ టిఫిన్ తెరుచుకుంది, గోంగూర వాసన ఘుమఘుమ —',
      setupPhonetic: 'Sṭīl ṭifin teruchukundi, gōngūra vāsana ghumaghuma —',
      setupGloss: 'The steel dabba opens, gongura perfume fills the bay —',
      blankLineNative: 'అమ్మమ్మగారికి చాలా ____!',
      blankLinePhonetic: 'Ammammagāriki chālā ____!',
      blankSlotHint: 'Word meaning "thank you"',
      acceptedTerms: ['ధన్యవాదాలు', 'dhanyavadalu', 'dhanyavādālu', 'చాలా', 'chala'],
      expectedRegister: 'respect',
      jugaadBluff: {
        native: 'చాలు అనాలనిపించట్లేదు, ఇంకో స్పూన్ వేయండి!',
        phonetic: 'Chālu anālanipinchaṭlēdu, inkō spūn vēyaṇḍi!',
        gloss: 'Impossible to say enough — one more spoon please!',
        reaction: 'Lakshmamma beams and slips a jar lid of pickle toward you.',
      },
      winLine: {
        native: 'బాగుంది నాన్నా! హైదరాబాద్ దాకా కడుపు నిండుగా ఉంటుంది!',
        phonetic: 'Bāgundi nānnā! Hyderabad dākā kaḍupu niṇḍugā uṇṭundi!',
        gloss: 'So sweet dear! You will stay happily full all the way to Hyderabad!',
      },
    },
    {
      npcKey: 'tolly-buff',
      title: 'Khammam Mass-Entry Cut',
      setupNative: 'విజిల్ మోగింది, ట్రైన్ వేగం పెరిగింది —',
      setupPhonetic: 'Vijil mōgindi, ṭrain vēgam perigindi —',
      setupGloss: 'Whistle blows, the express surges forward —',
      blankLineNative: 'హైదరాబాద్ ____ చేరుకుంటాం బాస్?',
      blankLinePhonetic: 'Hyderabad ____ chērukunṭām bās?',
      blankSlotHint: 'Question word for "when"',
      acceptedTerms: ['ఎప్పుడు', 'eppudu', 'eppuḍu', 'నిమిషాలు', 'nimishalu'],
      expectedRegister: 'adda',
      jugaadBluff: {
        native: 'ఇంటర్వెల్ బ్లాక్ అయింది, సెకండ్ హాఫ్ సూపర్ హిట్!',
        phonetic: 'Iṇṭarvel blāk ayindi, sekaṇḍ hāf sūpar hiṭ!',
        gloss: 'Interval card dropped — second half is guaranteed superhit!',
        reaction: 'Tolly Buff whistles and shouts for a celebratory selfie!',
      },
      winLine: {
        native: 'బొమ్మ బ్లాక్‌బస్టర్! ఫ్యాన్స్ అంతా ఫిదా!',
        phonetic: 'Bomma blākbasṭar! Fyāns antā fidā!',
        gloss: 'Total blockbuster! The whole bogie is floored!',
      },
    },
    {
      npcKey: 'bengali-didi',
      title: 'Krishna-Bridge Diary',
      setupNative: 'నది మెరుస్తుంది, నోట్‌బుక్‌లో కొత్త పంక్తి —',
      setupPhonetic: 'Nadi merustundi, nōṭbuklō kotta pankti —',
      setupGloss: 'The river shimmers, a fresh verse lands in the diary —',
      blankLineNative: 'గోంగూర పచ్చడి ____ దొరుకుతుంది?',
      blankLinePhonetic: 'Gōngūra pachchaḍi ____ dorukutundi?',
      blankSlotHint: 'Question word for "where"',
      acceptedTerms: ['ఎక్కడ', 'ekkada', 'ekkaḍa'],
      expectedRegister: 'respect',
      jugaadBluff: {
        native: 'ఈ ప్రయాణం ఒక మంచి కథలా సాగుతోంది!',
        phonetic: 'Ī prayāṇam oka manchi kathalā sāgutōndi!',
        gloss: 'This ride reads like a lovely story already!',
        reaction: 'Didi nods warmly and scribbles a quick wave-line margin.',
      },
      winLine: {
        native: 'అద్భుతం! మీ తెలుగు చాలా మధురంగా ఉంది!',
        phonetic: 'Adbhutam! Mī Telugu chālā madhurangā undi!',
        gloss: 'Wonderful! Your Telugu sounds so warm and melodious!',
      },
    },
    {
      npcKey: 'sardarji-uncle',
      title: 'Chilled Glass Greeting',
      setupNative: 'చల్లని లస్సీ, పెద్ద మనసు నవ్వు —',
      setupPhonetic: 'Challani lassi, pedda manasu navvu —',
      setupGloss: 'Chilled lassi glass, wide-hearted smile —',
      blankLineNative: '____, బాగున్నారా అంకుల్?',
      blankLinePhonetic: '____, bāgunnārā aṅkul?',
      blankSlotHint: 'Respectful Telugu greeting',
      acceptedTerms: ['నమస్కారం', 'namaskaram', 'namaskāram'],
      expectedRegister: 'warm',
      jugaadBluff: {
        native: 'రైలు ప్రయాణంలో చిరునవ్వే పెద్ద గిఫ్ట్!',
        phonetic: 'Railu prayāṇamlō chirunavvē pedda gifṭ!',
        gloss: 'A warm smile is the biggest gift on any train!',
        reaction: 'Uncle bursts into laughter and pours a tall creamy glass.',
      },
      winLine: {
        native: 'శభాష్ బాబు! ఈ చల్లటి లస్సీ పూర్తిగా తాగు!',
        phonetic: 'Shabhāsh bābu! Ī challaṭi lassi pūrtigā tāgu!',
        gloss: 'Bravo youngster! Finish this chilled glass to the last drop!',
      },
    },
    {
      npcKey: 'chai-wallah',
      title: 'Punugulu Rate Negotiator',
      setupNative: 'వేడి వేడి పునుగులు, పక్కనే కొబ్బరి చట్నీ —',
      setupPhonetic: 'Vēḍi vēḍi punugulu, pakkanē kobbari chaṭnī —',
      setupGloss: 'Sizzling punugulu, fresh coconut chutney right beside —',
      blankLineNative: 'నలభై ____, ముప్పైకి ఇవ్వండి!',
      blankLinePhonetic: 'Nalabhai ____, muppaiki ivvaṇḍi!',
      blankSlotHint: 'Word meaning "too much / more"',
      acceptedTerms: ['ఎక్కువ', 'ekkuva', 'తగ్గిస్తారా', 'taggistara', 'taggistārā'],
      expectedRegister: 'jugaad',
      jugaadBluff: {
        native: 'రోజూ ఎక్కే పాసెంజర్‌ను, పది రూపాయలు తగ్గించండి!',
        phonetic: 'Rōjū ekkē pāsenjarnu, padi rūpāyalu tagginchaṇḍi!',
        gloss: 'Regular rider here brother — knock ten off the plate!',
        reaction: 'Srinivas laughs, drops the price, and scoops extra chutney.',
      },
      winLine: {
        native: 'సరే బాస్! మీ మాటకి తిరుగులేదు — డిస్కౌంట్!',
        phonetic: 'Sarē bās! Mī māṭaki tirugulēdu — ḍiskauṇṭ!',
        gloss: 'Done boss! No arguing with your Telugu — discount yours!',
      },
    },
    {
      npcKey: 'tte',
      title: 'Secunderabad Chart Stamp',
      setupNative: 'టికెట్ చార్టు చేతిలో, క్రమశిక్షణ చూపులో —',
      setupPhonetic: 'Ṭikeṭ chārṭu chētilō, kramashikṣaṇa chūpulō —',
      setupGloss: 'Chart steady in hand, composed inspector gaze —',
      blankLineNative: '____, నా బెర్త్ ఎక్కడ ఉంది?',
      blankLinePhonetic: '____, nā berth ekkaḍa undi?',
      blankSlotHint: 'Polite word for "please" or "excuse me"',
      acceptedTerms: ['దయచేసి', 'dayachesi', 'dayachēsi', 'క్షమించండి', 'kshaminchandi', 'నమస్కారం'],
      expectedRegister: 'respect',
      jugaadBluff: {
        native: 'టికెట్ సేఫ్ గా ఉంది సార్, ఒక్క నిమిషం!',
        phonetic: 'Ṭikeṭ sēf gā undi sār, okka nimisham!',
        gloss: 'Ticket is tucked safely sir, one tiny second!',
        reaction: 'TTE garu nods warmly and adjusts his fountain pen.',
      },
      winLine: {
        native: 'చాలా బాగుంది! శుభ ప్రయాణం!',
        phonetic: 'Chālā bāgundi! Shubha prayāṇam!',
        gloss: 'Very good! Have a wonderful journey!',
      },
    },
  ]),

  // ========================= 7. GUJARATI =========================
  gujarati: buildRouteClashes('gujarati', 'gu-IN', [
    {
      npcKey: 'card-squad',
      title: 'Vadodara Card Deal',
      setupNative: 'ખેતરોની હવા આવે, પત્તાની બાજી જામે —',
      setupPhonetic: 'Khetaronī havā āve, pattānī bājī jāme —',
      setupGloss: 'Field breeze drifts in, the card game sparks —',
      blankLineNative: 'આ ખમણ ____ રૂપિયા છે ભાઈ?',
      blankLinePhonetic: 'Ā khamaṇ ____ rupiyā chhe bhāī?',
      blankSlotHint: 'Question word for "how much"',
      acceptedTerms: ['કેટલાનું', 'ketlanum', 'કેટલા', 'ketla', 'ચાર', 'char'],
      expectedRegister: 'adda',
      jugaadBluff: {
        native: 'આજે તો ફાફડા-જલેબીની શરત પાકી છે!',
        phonetic: 'Āje to fāfḍā-jalebīnī sharat pākī chhe!',
        gloss: 'Today the fafda-jalebi bet is officially locked!',
        reaction: 'Squad bursts out laughing and shuffles for a bonus hand.',
      },
      winLine: {
        native: 'જબરદસ્ત! તું તો કર્ણાવતીનો અસલી બાદશાહ!',
        phonetic: 'Jabardast! Tuṁ to Karṇāvatīno asalī bādshāh!',
        gloss: 'Superb! You are the real king of Karnavati Express!',
      },
    },
    {
      npcKey: 'ajji',
      title: 'Methi Thepla Blessing',
      setupNative: 'ડબ્બો ખૂલ્યો ને મેથીની મસ્ત સુગંધ —',
      setupPhonetic: 'Ḍabbo khūlyo ne methīnī masta sugandha —',
      setupGloss: 'The dabba snaps open with warm fenugreek scent —',
      blankLineNative: 'ખૂબ ખૂબ ____, હંસાબેન!',
      blankLinePhonetic: 'Khūb khūb ____, Hansāben!',
      blankSlotHint: 'Word meaning "thank you"',
      acceptedTerms: ['આભાર', 'aabhar', 'ābhār', 'મજા', 'maja'],
      expectedRegister: 'respect',
      jugaadBluff: {
        native: 'થેપલા થાકતા નથી ને હું ખાતાં થાકતો નથી!',
        phonetic: 'Theplā thāktā nathī ne huṁ khātāṁ thākto nathī!',
        gloss: 'Thepla never tire, and I never tire of eating them!',
        reaction: 'Hansaben laughs loudly and packs two more rolled theplas.',
      },
      winLine: {
        native: 'વાહ દીકરા! મજા આવી ગઈ!',
        phonetic: 'Vāh dīkrā! Majā āvī gaī!',
        gloss: 'Oh wonderful dear! What a joy!',
      },
    },
    {
      npcKey: 'tolly-buff',
      title: 'Express Timing Punch',
      setupNative: 'વડોદરાનું બોર્ડ આવ્યું, ઘડિયાળ ટિક-ટિક —',
      setupPhonetic: 'Vaḍodarānuṁ borḍ āvyuṁ, ghaḍiyāḷ ṭik-ṭik —',
      setupGloss: 'Vadodara sign flashes past, clock goes tick-tock —',
      blankLineNative: 'મુંબઈ ____ પહોંચીશું?',
      blankLinePhonetic: 'Mumbaī ____ pahonchīshuṁ?',
      blankSlotHint: 'Question word for "when"',
      acceptedTerms: ['ક્યારે', 'kyare', 'kyāre', 'મિનિટ', 'minit'],
      expectedRegister: 'adda',
      jugaadBluff: {
        native: 'અરે બ્રેકની સીન છે, લોચો લઈને પાછા આવીએ!',
        phonetic: 'Are breknī sīn chhe, locho laīne pāchhā āvīe!',
        gloss: 'Quick interval break — let us return with steaming locho!',
        reaction: 'He whistles and calls it a blockbuster halt!',
      },
      winLine: {
        native: 'સુપરહિટ! એકદમ ટાઈમિંગ પંચ માર્યો!',
        phonetic: 'Superhiṭ! Ekdam ṭāiming pañch māryo!',
        gloss: 'Superhit! Nailed the timing punchline!',
      },
    },
    {
      npcKey: 'bengali-didi',
      title: 'Cotton-Plain Notebook',
      setupNative: 'કપાસના ખેતરો, બારી બહાર શાંતિ —',
      setupPhonetic: 'Kapāsnā khetaro, bārī bahār shānti —',
      setupGloss: 'Cotton fields stretch calm beyond the glass —',
      blankLineNative: 'મારી બર્થ ____ છે?',
      blankLinePhonetic: 'Mārī berth ____ chhe?',
      blankSlotHint: 'Question word for "where"',
      acceptedTerms: ['ક્યાં', 'kyam', 'kyāṁ', 'kya'],
      expectedRegister: 'respect',
      jugaadBluff: {
        native: 'આજે તો રસ્તો પણ ગીત ગાય છે!',
        phonetic: 'Āje to rasto paṇ gīt gāy chhe!',
        gloss: 'Today even the rail track hums a gentle tune!',
        reaction: 'Didi smiles softly and jots down the station name.',
      },
      winLine: {
        native: 'સરસ! તમારી ગુજરાતી સાકર જેવી મીઠી!',
        phonetic: 'Saras! Tamārī Gujarātī sākar jevī mīṭhī!',
        gloss: 'Lovely! Your Gujarati is sweet as sugar candy!',
      },
    },
    {
      npcKey: 'sardarji-uncle',
      title: 'Cool Lassi Hello',
      setupNative: 'ઠંડી લસ્સી ને દિલથી સ્વાગત —',
      setupPhonetic: 'Thaṇḍī lassī ne dilthī svāgat —',
      setupGloss: 'Cold lassi and a welcome straight from the heart —',
      blankLineNative: '____, કેમ છો ભાઈ?',
      blankLinePhonetic: '____, kem chho bhāī?',
      blankSlotHint: 'Warm Gujarati greeting',
      acceptedTerms: ['નમસ્તે', 'namaste', 'કેમ છો', 'kem chho'],
      expectedRegister: 'warm',
      jugaadBluff: {
        native: 'મજામાં રહેવું એ જ સાચી મુસાફરી!',
        phonetic: 'Majāmāṁ rahevuṁ e j sāchī musāfarī!',
        gloss: 'Staying cheerful is the real ticket to ride!',
        reaction: 'Uncle grins and tops up your glass with thick cream.',
      },
      winLine: {
        native: 'શાબાશ ભાઈ! લસ્સી પીને મજા લો!',
        phonetic: 'Shābāsh bhāī! Lassī pīne majā lo!',
        gloss: 'Bravo brother! Sip up and enjoy!',
      },
    },
    {
      npcKey: 'chai-wallah',
      title: 'Khaman Bazaar Haggle',
      setupNative: 'ગરમ ખમણ પર સેવ ને લીલી ચટણી —',
      setupPhonetic: 'Garam khamaṇ par sev ne līlī chaṭṇī —',
      setupGloss: 'Warm khaman topped with sev and green chutney —',
      blankLineNative: 'ચાળીસ ____ છે, ત્રીસમાં આપો!',
      blankLinePhonetic: 'Chāḷīs ____ chhe, trīsmāṁ āpo!',
      blankSlotHint: 'Word meaning "too much / more"',
      acceptedTerms: ['વધારે', 'vadhare', 'vadhāre', 'ભાવ', 'bhav', 'ઓછો'],
      expectedRegister: 'jugaad',
      jugaadBluff: {
        native: 'અમદાવાદી ભાવ રાખો ને ભાઈ, ખુશી ખુશી લઈ લઉં!',
        phonetic: 'Amdāvādī bhāv rākho ne bhāī, khushī khushī laī lauṁ!',
        gloss: 'Give me the Ahmedabad insider rate and I take it smiling!',
        reaction: 'Jignesh laughs hard and knocks ten rupees off on the spot.',
      },
      winLine: {
        native: 'વાહ ભાઈ! પાકો વેપારી નીકળ્યો — ડિસ્કાઉન્ટ!',
        phonetic: 'Vāh bhāī! Pāko vepārī nīkaḷyo — ḍiskāuṇṭ!',
        gloss: 'Wah brother! Sharp negotiator — discount unlocked!',
      },
    },
    {
      npcKey: 'tte',
      title: 'Karnavati Ticket Check',
      setupNative: 'પેન અને ચાર્ટ તૈયાર, બધાના નામ બરાબર —',
      setupPhonetic: 'Pen ane chārṭ taiyār, badhānā nām barābar —',
      setupGloss: 'Pen and chart ready, every name ticked neat —',
      blankLineNative: '____, આ મારી સીટ છે.',
      blankLinePhonetic: '____, ā mārī sīṭ chhe.',
      blankSlotHint: 'Polite phrase for "excuse me"',
      acceptedTerms: ['માફ કરજો', 'maf karjo', 'મહેરબાની', 'maherbani', 'નમસ્તે', 'namaste'],
      expectedRegister: 'respect',
      jugaadBluff: {
        native: 'ટિકિટ ખિસ્સામાં જ છે સાહેબ, એક સેકન્ડ!',
        phonetic: 'Ṭikiṭ khissāmāṁ j chhe sāheb, ek sekaṇḍ!',
        gloss: 'Ticket is safe in my pocket sir, one second!',
        reaction: 'TTE saheb nods with a friendly half-smile.',
      },
      winLine: {
        native: 'ખૂબ સરસ! સુખદ મુસાફરી!',
        phonetic: 'Khūb saras! Sukhad musāfarī!',
        gloss: 'Very good! Have a pleasant journey!',
      },
    },
  ]),

  // ========================= 8. PUNJABI =========================
  punjabi: buildRouteClashes('punjabi', 'pa-IN', [
    {
      npcKey: 'card-squad',
      title: 'Ludhiana Card Baazi',
      setupNative: 'ਸਰ੍ਹੋਂ ਦੇ ਖੇਤ ਲਹਿਰਾਉਂਦੇ, ਪੱਤਿਆਂ ਦੀ ਖੇਡ ਚੱਲੀ —',
      setupPhonetic: 'Sarhon de khet lahraunde, patteyaan di khed challi —',
      setupGloss: 'Mustard fields wave outside, the card game rolls —',
      blankLineNative: 'ਦੋ ਕੁਲਚੇ ____ ਦੇ ਹਨ ਭਾਅ ਜੀ?',
      blankLinePhonetic: 'Do kulche ____ de han bhaa jee?',
      blankSlotHint: 'Question word for "how much"',
      acceptedTerms: ['ਕਿੰਨੇ', 'kinne', 'ਪੰਜ', 'panj', 'ਘੱਟ', 'ghatt'],
      expectedRegister: 'adda',
      jugaadBluff: {
        native: 'ਅਗਲੀ ਬਾਜ਼ੀ ਮੇਰੀ ਏ, ਮੱਖਣ ਕੁਲਚੇ ਪੱਕੇ!',
        phonetic: 'Agli baazi meri ae, makkhan kulche pakke!',
        gloss: 'Next hand is mine — buttered kulchas guaranteed!',
        reaction: 'Whole squad erupts in a cheerful dhol-clap cheer.',
      },
      winLine: {
        native: 'ਬੱਲੇ ਬੱਲੇ! ਤੂੰ ਤਾਂ ਸ਼ਾਨ-ਏ-ਪੰਜਾਬ ਦਾ ਸ਼ੇਰ ਏਂ!',
        phonetic: 'Balle balle! Toon taan Shan-e-Punjab da sher aen!',
        gloss: 'Balle balle! You are the lion of Shan-e-Punjab!',
      },
    },
    {
      npcKey: 'ajji',
      title: 'Bebe Pinni Warmth',
      setupNative: 'ਸਟੀਲ ਦਾ ਟਿਫ਼ਨ ਖੁੱਲ੍ਹਿਆ, ਪਿੰਨੀ ਦੀ ਮਹਿਕ ਆਈ —',
      setupPhonetic: 'Steel da tiffin khulleya, pinni di mehak aayi —',
      setupGloss: 'Steel tiffin opens, sweet pinni aroma fills the coach —',
      blankLineNative: 'ਬਹੁਤ ਬਹੁਤ ____ ਜੀ, ਬੇਬੇ!',
      blankLinePhonetic: 'Bahut bahut ____ jee, bebe!',
      blankSlotHint: 'Word meaning "thank you"',
      acceptedTerms: ['ਧੰਨਵਾਦ', 'dhannvaad', 'dhanyavad', 'ਸਵਾਦ', 'swaad'],
      expectedRegister: 'respect',
      jugaadBluff: {
        native: 'ਤੁਹਾਡੇ ਹੱਥ ਦੀ ਪਿੰਨੀ ਤਾਂ ਮਿਸਾਲ ਏ ਬੇਬੇ!',
        phonetic: 'Tuhade hath di pinni taan misaal ae bebe!',
        gloss: 'Your homemade pinni is legendary, Bebe!',
        reaction: 'Bebe beams and presses an extra pinni into a clean napkin.',
      },
      winLine: {
        native: 'ਜਿਉਂਦਾ ਰਹਿ ਪੁੱਤਰ! ਖ਼ੁਸ਼ੀਆਂ ਮਾਨ!',
        phonetic: 'Jiunda reh puttar! Khushiyan maan!',
        gloss: 'Stay blessed child! Enjoy every happiness!',
      },
    },
    {
      npcKey: 'tolly-buff',
      title: 'Amritsar Entry Beat',
      setupNative: 'ਗੱਡੀ ਦੀ ਸੀਟੀ ਵੱਜੀ, ਢੋਲ ਦਾ ਤਾਲ ਜਾਗਿਆ —',
      setupPhonetic: 'Gaddi di seeti vajji, dhol da taal jaageya —',
      setupGloss: 'Engine whistle rings out, a dhol rhythm awakens —',
      blankLineNative: 'ਲੁਧਿਆਣੇ ____ ਵਜੇ ਰੁਕੇਗੀ ਬੌਸ?',
      blankLinePhonetic: 'Ludhiane ____ vaje rukegi boss?',
      blankSlotHint: 'Question word for "how many / what time"',
      acceptedTerms: ['ਕਿੰਨੇ', 'kinne', 'ਵਜੇ', 'vaje', 'ਸਮਾਂ', 'samaan'],
      expectedRegister: 'adda',
      jugaadBluff: {
        native: 'ਇੰਟਰਵਲ ਹੋ ਗਿਆ ਵੀਰੇ, ਲੱਸੀ ਬ੍ਰੇਕ ਬਣਦਾ ਏ!',
        phonetic: 'Interval ho gaya veere, lassi break banda ae!',
        gloss: 'Interval time bro — definitely calls for a lassi break!',
        reaction: 'He claps twice and hums a cheerful bhangra beat.',
      },
      winLine: {
        native: 'ਚੱਕ ਦੇ ਫੱਟੇ! ਕੀ ਕਮਾਲ ਦਾ ਪੰਚ ਏ!',
        phonetic: 'Chakk de phatte! Kee kamaal da punch ae!',
        gloss: 'Raise the roof! What a knockout punchline!',
      },
    },
    {
      npcKey: 'bengali-didi',
      title: 'Wheat-Plain Diary',
      setupNative: 'ਪੀਲੇ ਖੇਤ ਦਿਸਦੇ ਨੇ, ਕਾਪੀ ਉੱਤੇ ਸਤਰਾਂ —',
      setupPhonetic: 'Peele khet disde ne, kaapi utte satraan —',
      setupGloss: 'Golden fields stretch past, fresh lines fill the page —',
      blankLineNative: 'ਮੇਰੀ ਸੀਟ ____ ਹੈ?',
      blankLinePhonetic: 'Meri seat ____ hai?',
      blankSlotHint: 'Question word for "where"',
      acceptedTerms: ['ਕਿੱਥੇ', 'kitthe', 'kithe'],
      expectedRegister: 'respect',
      jugaadBluff: {
        native: 'ਸਫ਼ਰ ਖ਼ੂਬਸੂਰਤ ਹੋਵੇ ਤਾਂ ਮੰਜ਼ਿਲ ਆਪੇ ਮਿਲ ਜਾਂਦੀ ਏ!',
        phonetic: 'Safar khoobsurat hove taan manzil aape mil jaandi ae!',
        gloss: 'When the ride is joyful, the destination finds you!',
        reaction: 'Didi smiles warmly and pens the Ludhiana halt in cursive.',
      },
      winLine: {
        native: 'ਵਾਹ! ਤੁਹਾਡੀ ਪੰਜਾਬੀ ਬੜੀ ਮਿੱਠੀ ਹੈ!',
        phonetic: 'Wah! Tuhadi Punjabi badi mitthi hai!',
        gloss: 'Wah! Your Punjabi sounds wonderfully sweet!',
      },
    },
    {
      npcKey: 'sardarji-uncle',
      title: 'Lassi-Thermos Welcome',
      setupNative: 'ਮਲਾਈ ਵਾਲੀ ਲੱਸੀ, ਵੱਡਾ ਜਿਹਾ ਦਿਲ —',
      setupPhonetic: 'Malai waali lassi, vadda jiha dil —',
      setupGloss: 'Cream-topped lassi and an ocean-big heart —',
      blankLineNative: '____ ਜੀ, ਤੁਸੀਂ ਕਿਵੇਂ ਹੋ?',
      blankLinePhonetic: '____ jee, tuseen kivein ho?',
      blankSlotHint: 'Classic respectful Punjabi greeting',
      acceptedTerms: ['ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ', 'sat sri akaal', 'sat sree akaal', 'ਓਏ ਭਾਅ ਜੀ'],
      expectedRegister: 'warm',
      jugaadBluff: {
        native: 'ਬੱਸ ਤੁਹਾਡਾ ਪਿਆਰ ਮਿਲ ਗਿਆ, ਲੱਸੀ ਵਾਂਗ ਠੰਢਕ ਪਈ!',
        phonetic: 'Bass tuhada pyar mil gaya, lassi waang thandak payi!',
        gloss: 'Your warmth feels as cooling as sweet lassi itself!',
        reaction: 'Sardarji bursts into joyous laughter and fills your cup to the brim.',
      },
      winLine: {
        native: 'ਸ਼ਾਬਾਸ਼! ਠੰਢੀ ਲੱਸੀ ਪੀਓ ਤੇ ਬੱਲੇ ਬੱਲੇ ਕਰੋ!',
        phonetic: 'Shabaash! Thandi lassi peeo te balle balle karo!',
        gloss: 'Bravo! Sip chilled lassi and celebrate!',
      },
    },
    {
      npcKey: 'chai-wallah',
      title: 'Kulcha Stall Bargain',
      setupNative: 'ਤੰਦੂਰੀ ਕੁਲਚੇ ਗਰਮ, ਮੱਖਣ ਦੀ ਟਿੱਕੀ ਉੱਤੇ —',
      setupPhonetic: 'Tandoori kulche garm, makkhan di tikki utte —',
      setupGloss: 'Crisp tandoori kulchas crowned with melting butter —',
      blankLineNative: 'ਭਾਅ ਜੀ, ਕੁਝ ____ ਕਰੋ, ਮੈਂ ਰੋਜ਼ ਦਾ ਗਾਹਕ ਹਾਂ!',
      blankLinePhonetic: 'Bhaa jee, kujh ____ karo, main roz da gahak haan!',
      blankSlotHint: 'Word meaning "less"',
      acceptedTerms: ['ਘੱਟ', 'ghatt', 'ghat'],
      expectedRegister: 'jugaad',
      jugaadBluff: {
        native: 'ਪਿਆਰ ਵਾਲਾ ਰੇਟ ਲਾਓ ਵੀਰੇ, ਖ਼ੁਸ਼ ਹੋ ਕੇ ਖਾਵਾਂਗੇ!',
        phonetic: 'Pyar waala rate laao veere, khush ho ke khaawaange!',
        gloss: 'Give me the brotherhood rate bro — eaten with a full smile!',
        reaction: 'Hawker grins and slides ten rupees off the plate.',
      },
      winLine: {
        native: 'ਚਲੋ ਵੀਰੇ! ਤੁਹਾਡੇ ਲਈ ਖ਼ਾਸ ਪੰਜਾਹ ਵਿੱਚ!',
        phonetic: 'Chalo veere! Tuhade layi khaas panjaah vich!',
        gloss: 'Deal brother! Special rate just for you!',
      },
    },
    {
      npcKey: 'tte',
      title: 'Ludhiana Chart Check',
      setupNative: 'ਕਲਮ ਹੱਥ ਵਿੱਚ, ਚਾਰਟ ’ਤੇ ਨਜ਼ਰ ਪੱਕੀ —',
      setupPhonetic: 'Kalam hath vich, chart te nazar pakki —',
      setupGloss: 'Pen poised, sharp eye running down the sleeper chart —',
      blankLineNative: '____ ਜੀ, ਕੀ ਮੈਂ ਇੱਥੇ ਬੈਠ ਸਕਦਾ ਹਾਂ?',
      blankLinePhonetic: '____ jee, kee main itthe baith sakda haan?',
      blankSlotHint: 'Polite phrase for "excuse me / forgive me"',
      acceptedTerms: ['ਮਾਫ਼ ਕਰਨਾ', 'maaf karna', 'ਕਿਰਪਾ', 'kirpa', 'ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ'],
      expectedRegister: 'respect',
      jugaadBluff: {
        native: 'ਟਿਕਟ ਜੇਬ ਵਿੱਚ ਏ ਜੀ, ਹੁਣੇ ਕੱਢਦਾ ਹਾਂ!',
        phonetic: 'Ticket jeb vich ae jee, hune kaddhda haan!',
        gloss: 'Ticket is right in my pocket — pulling it out now!',
        reaction: 'TTE smiles politely and hums a tune while checking your berth.',
      },
      winLine: {
        native: 'ਬਹੁਤ ਵਧੀਆ! ਸਫ਼ਰ ਮੁਬਾਰਕ ਜੀ!',
        phonetic: 'Bahut vadhia! Safar mubarak jee!',
        gloss: 'Very fine! Blessed journey to you!',
      },
    },
  ]),

  // ========================= 9. ODIA =========================
  odia: buildRouteClashes('odia', 'od-IN', [
    {
      npcKey: 'card-squad',
      title: 'Khurda Card Pot',
      setupNative: 'ନଡ଼ିଆ ଗଛ ଝୁଲୁଛି, ତାସ ଖେଳ ଜମୁଛି —',
      setupPhonetic: 'Nadia gachha jhuluchhi, taasa khela jamuchhi —',
      setupGloss: 'Coconut palms sway outside, the card game warms up —',
      blankLineNative: 'ଦୁଇଟି ଦହି ବରା ____ ଟଙ୍କା?',
      blankLinePhonetic: 'Duita dahi bara ____ tankaa?',
      blankSlotHint: 'Question word for "how much"',
      acceptedTerms: ['କେତେ', 'kete', 'ପାଞ୍ଚ', 'paancha', 'କମ୍', 'kam'],
      expectedRegister: 'adda',
      jugaadBluff: {
        native: 'ଆସନ୍ତା ବାଜି ମୋର ଭାଇ, ଛେନା ପୋଡ଼ ରେଡି ରଖ!',
        phonetic: 'Aasanta baaji mora bhai, chhena poda ready rakha!',
        gloss: 'Next pot is mine bro — keep the chhena poda ready!',
        reaction: 'Squad bursts into laughter and deals another lively round.',
      },
      winLine: {
        native: 'ବାଃ ଭାଇ! ଧଉଳି ଏକ୍ସପ୍ରେସ୍‌ର ଅସଲ ଚାମ୍ପିୟନ୍!',
        phonetic: 'Bah bhai! Dhauli Express-ra asala champion!',
        gloss: 'Bravo brother! True champion of Dhauli Express!',
      },
    },
    {
      npcKey: 'ajji',
      title: 'Chhena Poda Gratitude',
      setupNative: 'ଟିଫିନ୍ ଡବା ଖୋଲିଲା, ମିଠା ବାସ୍ନା ବ୍ୟାପିଲା —',
      setupPhonetic: 'Tiffin dabaa kholilaa, mithaa baasnaa byaapilaa —',
      setupGloss: 'The tiffin clicks open, sweet roasted aroma floats out —',
      blankLineNative: 'ବହୁତ ____, ଆଈ!',
      blankLinePhonetic: 'Bahuta ____, aai!',
      blankSlotHint: 'Word meaning "thank you"',
      acceptedTerms: ['ଧନ୍ୟବାଦ', 'dhanyabaad', 'dhanyavad', 'ସ୍ୱାଦିଷ୍ଟ', 'swadishta'],
      expectedRegister: 'respect',
      jugaadBluff: {
        native: 'ପୁରୀ ପର୍ଯ୍ୟନ୍ତ ଏମିତି ମିଠା ସ୍ନେହ ଥାଉ!',
        phonetic: 'Puri parjyanta emiti mithaa sneha thaau!',
        gloss: 'May warmth this sweet last all the way to Puri!',
        reaction: 'Ajji beams and passes another warm square of chhena poda.',
      },
      winLine: {
        native: 'ଖୁସିରେ ରୁହ ଧନ! ଜଗନ୍ନାଥ ମଙ୍ଗଳ କରନ୍ତୁ!',
        phonetic: 'Khusire ruha dhana! Jagannatha mangala karantu!',
        gloss: 'Stay happy dear! May Lord Jagannath bless your path!',
      },
    },
    {
      npcKey: 'tolly-buff',
      title: 'Sea-Breeze Entry Cut',
      setupNative: 'ସମୁଦ୍ର ପବନ ଆସିଲା, ଝରକା ବାହାରେ ମନ୍ଦିର ଶିଖର —',
      setupPhonetic: 'Samudra pabana aasilaa, jharakaa baahaare mandira shikhara —',
      setupGloss: 'Sea breeze sweeps in, temple spires glide past —',
      blankLineNative: 'ପୁରୀ ପହଞ୍ଚିବାକୁ ଆଉ କେତେ ____?',
      blankLinePhonetic: 'Puri pahanchibaaku aau kete ____?',
      blankSlotHint: 'Word meaning "time"',
      acceptedTerms: ['ସମୟ', 'samaya', 'ବେଳେ', 'bele'],
      expectedRegister: 'adda',
      jugaadBluff: {
        native: 'ଇଣ୍ଟରଭାଲ୍ ସରିଲା ଭାଇ, ଏବେ ସମୁଦ୍ର କୂଳ ସିନ!',
        phonetic: 'Interval sarilaa bhai, ebe samudra kula scene!',
        gloss: 'Interval done bro — next scene is the Puri shore!',
        reaction: 'He grins widely and snaps a breezy window frame.',
      },
      winLine: {
        native: 'ସୁପର ପଞ୍ଚ୍! ଦର୍ଶକ ଖୁସି!',
        phonetic: 'Super punch! Darshaka khusi!',
        gloss: 'Super punchline! The whole bogie cheers!',
      },
    },
    {
      npcKey: 'bengali-didi',
      title: 'Coastline Margin Note',
      setupNative: 'ତାଳ ଗଛ ଓ ଧାନ କ୍ଷେତ, ଖାତାରେ ଗୀତ —',
      setupPhonetic: 'Taala gachha o dhaana ksheta, khaataare geeta —',
      setupGloss: 'Palms and paddy fields, quiet verse on paper —',
      blankLineNative: 'ମୋ ସିଟ୍ ____ ଅଛି?',
      blankLinePhonetic: 'Mo seat ____ achhi?',
      blankSlotHint: 'Question word for "where"',
      acceptedTerms: ['କେଉଁଠି', 'keunthi', 'keuthi'],
      expectedRegister: 'respect',
      jugaadBluff: {
        native: 'ଏଇ ସମୁଦ୍ର ହାୱା ହିଁ ସବୁଠୁ ଭଲ ଠିକଣା!',
        phonetic: 'Ei samudra haawaa hin sabuthu bhala thikaanaa!',
        gloss: 'This coastal breeze is already the finest address!',
        reaction: 'Didi smiles gently and underlines Khurda in her notebook.',
      },
      winLine: {
        native: 'ବହୁତ ସୁନ୍ଦର! ଆପଣଙ୍କ ଓଡ଼ିଆ ମିଠା ଶୁଣାଯାଉଛି!',
        phonetic: 'Bahuta sundara! Aapananka Odia mithaa shunaajaauchhi!',
        gloss: 'So lovely! Your Odia sounds wonderfully sweet!',
      },
    },
    {
      npcKey: 'sardarji-uncle',
      title: 'Chilled Lassi Greeting',
      setupNative: 'ଥଣ୍ଡା ଲସି ଗ୍ଲାସ୍, ମନ ଖୋଲା ହସ —',
      setupPhonetic: 'Thanda lassi glass, mana kholaa hasa —',
      setupGloss: 'Cool glass of lassi, wide-open smile —',
      blankLineNative: '____, ଆପଣ କେମିତି ଅଛନ୍ତି?',
      blankLinePhonetic: '____, aapana kemiti achhanti?',
      blankSlotHint: 'Respectful Odia greeting',
      acceptedTerms: ['ନମସ୍କାର', 'namaskaar', 'namaskar', 'ଭଲ', 'bhala'],
      expectedRegister: 'warm',
      jugaadBluff: {
        native: 'ବନ୍ଧୁତ୍ୱର ହସ ସବୁଠୁ ବଡ଼ ସ୍ୱାଗତ!',
        phonetic: 'Bandhutwara hasa sabuthu bada swaagata!',
        gloss: 'A friendly smile is the grandest welcome!',
        reaction: 'Uncle beams and hands over a creamy frosted glass.',
      },
      winLine: {
        native: 'ଶାବାସ୍ ଭାଇ! ଥଣ୍ଡା ଲସି ପିଇ ଆନନ୍ଦ ନିଅ!',
        phonetic: 'Shabaas bhai! Thanda lassi pii aananda nia!',
        gloss: 'Bravo brother! Sip cool lassi and enjoy!',
      },
    },
    {
      npcKey: 'chai-wallah',
      title: 'Khurda Stall Deal',
      setupNative: 'ଦହି ବରା ଉପରେ ଆଳୁ ଦମ୍ ଗରମ —',
      setupPhonetic: 'Dahi bara upare aalu dam garama —',
      setupGloss: 'Cool dahi bara under piping-hot aloo dum —',
      blankLineNative: 'ଭାଇ, ଟିକେ ____ କରନ୍ତୁ!',
      blankLinePhonetic: 'Bhai, tike ____ karantu!',
      blankSlotHint: 'Word meaning "less"',
      acceptedTerms: ['କମ୍', 'kam', 'ତିକେ', 'tike'],
      expectedRegister: 'jugaad',
      jugaadBluff: {
        native: 'ପ୍ରତିଦିନ ଯାତ୍ରୀ, ଟିକେ ଭଲପାଇବା ରିହାତି!',
        phonetic: 'Pratidina jaatri, tike bhalapaaibaa rihaati!',
        gloss: 'Daily rider bro — give me the friendly discount!',
        reaction: 'Stall owner winks and slips extra sev onto your leaf bowl.',
      },
      winLine: {
        native: 'ଠିକ୍ ଅଛି ଭାଇ! ଆପଣଙ୍କ ପାଇଁ ତିରିଶ ଟଙ୍କା!',
        phonetic: 'Thik achhi bhai! Aapananka paain tirisha tankaa!',
        gloss: 'All right brother! Thirty rupees just for you!',
      },
    },
    {
      npcKey: 'tte',
      title: 'Puri Line Check',
      setupNative: 'ଚାର୍ଟ ଖୋଲି କଲମ ଚାଲିଲା, ନାମ ଠିକ୍ —',
      setupPhonetic: 'Chart kholi kalama chaalilaa, naama thik —',
      setupGloss: 'Chart opens, pen ticks neatly down the coach list —',
      blankLineNative: '____, ମୁଁ ଏଠି ବସିପାରିବି କି?',
      blankLinePhonetic: '____, mun ethi basiparibi ki?',
      blankSlotHint: 'Polite phrase for "excuse me"',
      acceptedTerms: ['କ୍ଷମା କରନ୍ତୁ', 'kshamaa karantu', 'ଦୟାକରି', 'dayaakari', 'ନମସ୍କାର'],
      expectedRegister: 'respect',
      jugaadBluff: {
        native: 'ଟିକେଟ ବ୍ୟାଗ୍‌ରେ ଅଛି ସାର୍, ଏକ ସେକେଣ୍ଡ!',
        phonetic: 'Ticket bag-re achhi sir, eka second!',
        gloss: 'Ticket is tucked inside my bag sir — one second!',
        reaction: 'TTE nods warmly and waits beside Berth 15.',
      },
      winLine: {
        native: 'ବହୁତ ଭଲ! ଶୁଭ ଯାତ୍ରା!',
        phonetic: 'Bahuta bhala! Shubha yaatraa!',
        gloss: 'Very good! Have a safe and happy journey!',
      },
    },
  ]),

  // ========================= 10. HINDI =========================
  hindi: buildRouteClashes('hindi', 'hi-IN', [
    {
      npcKey: 'card-squad',
      title: 'Gomti Express Baazi',
      setupNative: 'खेतों की हवा चली, पत्तों की बाज़ी सजी —',
      setupPhonetic: 'Kheton ki hawa chali, patton ki baazi saji —',
      setupGloss: 'Field breeze rolls through, the card pot takes shape —',
      blankLineNative: 'दो बेड़मी पूरी ____ की हैं भाई?',
      blankLinePhonetic: 'Do bedmi poori ____ ki hain bhai?',
      blankSlotHint: 'Question word for "how much"',
      acceptedTerms: ['कितने', 'kitne', 'पाँच', 'paanch', 'कम', 'kam'],
      expectedRegister: 'adda',
      jugaadBluff: {
        native: 'अगला पत्ता मेरा है, कानपुर में चाय पक्की!',
        phonetic: 'Agla patta mera hai, Kanpur mein chai pakki!',
        gloss: 'Next trump card is mine — Kanpur chai round is locked!',
        reaction: 'Squad erupts laughing and deals you straight into the next round.',
      },
      winLine: {
        native: 'वाह-वाह उस्ताद! पूरा डिब्बा झूम उठा!',
        phonetic: 'Wah-wah ustaad! Poora dibba jhoom utha!',
        gloss: 'Wah-wah master! The whole coach cheered!',
      },
    },
    {
      npcKey: 'ajji',
      title: 'Lucknowi Dabba Grace',
      setupNative: 'पीतल का डिब्बा खुला, घर की खुशबू छाई —',
      setupPhonetic: 'Peetal ka dibba khula, ghar ki khushboo chhayi —',
      setupGloss: 'Brass tiffin opens, warmth of home fills the bay —',
      blankLineNative: 'बहुत-बहुत ____, आंटी जी!',
      blankLinePhonetic: 'Bahut-bahut ____, aunty jee!',
      blankSlotHint: 'Word meaning "thank you"',
      acceptedTerms: ['धन्यवाद', 'dhanyavaad', 'dhanyavad', 'शुक्रिया', 'shukriya'],
      expectedRegister: 'respect',
      jugaadBluff: {
        native: 'आपके हाथ का स्वाद तो नवाबी है जी!',
        phonetic: 'Aapke haath ka swaad to nawabi hai jee!',
        gloss: 'Your cooking tastes genuinely royal, Aunty ji!',
        reaction: 'Aunty beams warmly and packs one extra hot bedmi puri.',
      },
      winLine: {
        native: 'खुश रहो बेटा! दिल्ली तक पेट भरा रहेगा!',
        phonetic: 'Khush raho beta! Delhi tak pet bhara rahega!',
        gloss: 'Stay happy child! You will stay full right till Delhi!',
      },
    },
    {
      npcKey: 'tolly-buff',
      title: 'Kanpur Halt Punchline',
      setupNative: 'सीटी बजी, डिब्बा दौड़ा, खिड़की पे शाम —',
      setupPhonetic: 'Seeti baji, dibba dauda, khidki pe shaam —',
      setupGloss: 'Whistle rings, coach races, golden dusk at the pane —',
      blankLineNative: 'दिल्ली पहुँचने में कितना ____ लगेगा?',
      blankLinePhonetic: 'Delhi pahunchne mein kitna ____ lagega?',
      blankSlotHint: 'Word meaning "time"',
      acceptedTerms: ['समय', 'samay', 'बजे', 'baje', 'वक्त', 'waqt'],
      expectedRegister: 'adda',
      jugaadBluff: {
        native: 'इंटरवल का सस्पेंस है बॉस, क्लाइमैक्स अगले मोड़ पर!',
        phonetic: 'Interval ka suspense hai boss, climax agle mod par!',
        gloss: 'Pure interval suspense boss — climax at the next bend!',
        reaction: 'He bursts into applause and poses for a dramatic reel.',
      },
      winLine: {
        native: 'क्या डायलॉग मारा है! पूरा शो हाउसफुल!',
        phonetic: 'Kya dialogue maara hai! Poora show housefull!',
        gloss: 'What a dialogue! The whole coach is housefull!',
      },
    },
    {
      npcKey: 'bengali-didi',
      title: 'Gangetic Notebook Line',
      setupNative: 'खेत और ईंट के भट्ठे, डायरी में एक पंक्ति —',
      setupPhonetic: 'Khet aur eent ke bhatthe, diary mein ek pankti —',
      setupGloss: 'Wheat fields and brick kilns, a fresh line in the diary —',
      blankLineNative: 'मेरी सीट ____ है जी?',
      blankLinePhonetic: 'Meri seat ____ hai jee?',
      blankSlotHint: 'Question word for "where"',
      acceptedTerms: ['कहाँ', 'kahaan', 'kahan'],
      expectedRegister: 'respect',
      jugaadBluff: {
        native: 'सफ़र अच्छा हो तो रास्ता खुद बात करता है!',
        phonetic: 'Safar achha ho to raasta khud baat karta hai!',
        gloss: 'When the ride is sweet, the track itself tells stories!',
        reaction: 'Didi smiles gently and underlines Kanpur beside her sketch.',
      },
      winLine: {
        native: 'बहुत खूब! आपकी हिन्दी बिल्कुल मोतियों जैसी है!',
        phonetic: 'Bahut khoob! Aapki Hindi bilkul motiyon jaisi hai!',
        gloss: 'Splendid! Your Hindi shines clean as pearls!',
      },
    },
    {
      npcKey: 'sardarji-uncle',
      title: 'Kulhad & Lassi Cheer',
      setupNative: 'ठंडी लस्सी का गिलास, दिल से निकली मुस्कान —',
      setupPhonetic: 'Thandi lassi ka gilaas, dil se nikli muskaan —',
      setupGloss: 'Chilled glass of lassi, smile straight from the heart —',
      blankLineNative: '____ जी, आप कैसे हैं?',
      blankLinePhonetic: '____ jee, aap kaise hain?',
      blankSlotHint: 'Warm respectful Hindi greeting',
      acceptedTerms: ['नमस्ते', 'namaste', 'सत श्री अकाल', 'sat sri akaal'],
      expectedRegister: 'warm',
      jugaadBluff: {
        native: 'हँसता चेहरा ही रेल का सबसे बड़ा टिकट है!',
        phonetic: 'Hansta chehra hi rail ka sabse bada ticket hai!',
        gloss: 'A cheerful face is the grandest ticket on any train!',
        reaction: 'Uncle laughs booming with warmth and hands over chilled lassi.',
      },
      winLine: {
        native: 'शाबाश भाई! जी भर के ठंडी लस्सी पियो!',
        phonetic: 'Shabaash bhai! Jee bhar ke thandi lassi piyo!',
        gloss: 'Bravo brother! Sip chilled lassi to your heart’s fill!',
      },
    },
    {
      npcKey: 'chai-wallah',
      title: 'Kulhad-Chai Haggle',
      setupNative: 'मिट्टी के कुल्हड़ में गरम अदरक वाली चाय —',
      setupPhonetic: 'Mitti ke kulhad mein garam adrak wali chai —',
      setupGloss: 'Hot ginger chai steaming inside earthen kulhads —',
      blankLineNative: 'भाई साहब, कुछ ____ कीजिए, रोज़ का ग्राहक हूँ!',
      blankLinePhonetic: 'Bhai sahab, kuchh ____ keejiye, roz ka graahak hoon!',
      blankSlotHint: 'Word meaning "less" (do NOT say dog!)',
      acceptedTerms: ['कम', 'kam', 'कुछ', 'kuch', 'kuchh'],
      expectedRegister: 'jugaad',
      jugaadBluff: {
        native: 'दोस्ती का भाव लगाओ भाई, एक शेर भी सुनाता हूँ!',
        phonetic: 'Dosti ka bhaav lagao bhai, ek sher bhi sunaata hoon!',
        gloss: 'Give me the friendship rate bro — bonus couplet included!',
        reaction: 'Chai Wallah winks, clicks two kulhads, and drops the rate.',
      },
      winLine: {
        native: 'वाह भाई वाह! तुम्हारे लिए खास दस रुपये की छूट!',
        phonetic: 'Wah bhai wah! Tumhare liye khaas das rupaye ki chhoot!',
        gloss: 'Wah brother wah! Special ten-rupee discount just for you!',
      },
    },
    {
      npcKey: 'tte',
      title: 'Gomti Chart Stamp',
      setupNative: 'पेन हाथ में, चार्ट पर नाम साफ-साफ —',
      setupPhonetic: 'Pen haath mein, chart par naam saaf-saaf —',
      setupGloss: 'Pen in hand, passenger names crisp on the chart —',
      blankLineNative: '____, क्या मैं यहाँ बैठ सकता हूँ?',
      blankLinePhonetic: '____, kya main yahaan baith sakta hoon?',
      blankSlotHint: 'Polite phrase for "excuse me / please"',
      acceptedTerms: ['माफ़ कीजिए', 'maaf keejiye', 'maaf kijiye', 'कृपया', 'kripaya', 'नमस्ते'],
      expectedRegister: 'respect',
      jugaadBluff: {
        native: 'टिकट जेब में संभाल के रखा है सर, एक मिनट!',
        phonetic: 'Ticket jeb mein sambhaal ke rakha hai sir, ek minute!',
        gloss: 'Ticket is tucked safe in my pocket sir — one moment!',
        reaction: 'TTE gives an understanding nod and smiles over his spectacles.',
      },
      winLine: {
        native: 'बहुत अच्छा! शुभ यात्रा!',
        phonetic: 'Bahut achha! Shubh yaatra!',
        gloss: 'Very good! Have a pleasant journey!',
      },
    },
  ]),
};

// ---------------------------------------------------------------------------
// 3. Zero-Spoiler Logbook Seed Words (8–10 everyday words per route)
//    Physical clues describe observable bogie moments — NO dictionary leaks!
// ---------------------------------------------------------------------------

export const LOGBOOK_SEED_WORDS: Record<string, LogbookSeedWord[]> = {
  kannada: [
    {
      id: 'kn-w-bisi',
      native: 'ಬಿಸಿ',
      phonetic: 'bisi',
      trueMeaning: 'hot / warm',
      registerTag: 'universal',
      coachClues: [
        { coach: 'AISLE', npc: 'Chai Wallah', physicalClue: 'Steam curls off his brass kettle every time he chants this word.' },
        { coach: 'B2', npc: 'Ajji', physicalClue: 'She fans a freshly opened steel dabba lid with her sari edge while offering it.' },
      ],
    },
    {
      id: 'kn-w-beku',
      native: 'ಬೇಕು',
      phonetic: 'bēku',
      trueMeaning: 'want / need',
      registerTag: 'universal',
      coachClues: [
        { coach: 'AISLE', npc: 'Chai Wallah', physicalClue: 'He lifts a poised paper cup toward you and waits for your nod.' },
        { coach: 'PC', npc: 'Pantry Head Cook', physicalClue: 'Careful — hold the middle consonant too long and he glances under the berth for a cat!' },
      ],
    },
    {
      id: 'kn-w-jasti',
      native: 'ಜಾಸ್ತಿ',
      phonetic: 'jāsti',
      trueMeaning: 'too much / extra',
      registerTag: 'bazaar',
      coachClues: [
        { coach: 'S2', npc: 'Card Squad', physicalClue: 'They raise both palms and slide a crumpled note back when a bid feels steep.' },
        { coach: 'PC', npc: 'Pantry Head Cook', physicalClue: 'The Davangere vendor scoops a double pat of butter when passengers ask for this.' },
      ],
    },
    {
      id: 'kn-w-kadime',
      native: 'ಕಡಿಮೆ',
      phonetic: 'kaḍime',
      trueMeaning: 'less / lower',
      registerTag: 'bazaar',
      coachClues: [
        { coach: 'AISLE', npc: 'Chai Wallah', physicalClue: 'He taps the sugar spoon half-empty against the rim whenever a passenger whispers this.' },
        { coach: 'S2', npc: 'Berth-Negotiator Uncle', physicalClue: 'Pinches his thumb and forefinger close together while waving down a steep fare.' },
      ],
    },
    {
      id: 'kn-w-ellide',
      native: 'ಎಲ್ಲಿದೆ',
      phonetic: 'ellide',
      trueMeaning: 'where is it?',
      registerTag: 'universal',
      coachClues: [
        { coach: 'S2', npc: 'Charging-Point Raja', physicalClue: 'Passengers crane their necks scanning the blue panel above each seat when saying it.' },
        { coach: 'PC', npc: 'TTE', physicalClue: 'New boarders hold up a paper slip and squint down the vestibule row.' },
      ],
    },
    {
      id: 'kn-w-dayavittu',
      native: 'ದಯವಿಟ್ಟು',
      phonetic: 'dayaviṭṭu',
      trueMeaning: 'please',
      registerTag: 'respect',
      coachClues: [
        { coach: 'A1', npc: 'Bengali Literary Didi', physicalClue: 'Voices drop softer and shoulders relax the moment this word opens a request.' },
        { coach: 'PC', npc: 'TTE', physicalClue: 'His clipboard frown melts half an inch faster when you open with it.' },
      ],
    },
    {
      id: 'kn-w-svalpa',
      native: 'ಸ್ವಲ್ಪ',
      phonetic: 'svalpa',
      trueMeaning: 'a little',
      registerTag: 'universal',
      coachClues: [
        { coach: 'B2', npc: 'Snack Aunty', physicalClue: 'People tilt their palms barely an inch apart so she does not heap the whole box.' },
        { coach: 'A1', npc: 'Window-Seat Philosopher', physicalClue: 'He lifts the shutter only two notches to let in a narrow ribbon of breeze.' },
      ],
    },
    {
      id: 'kn-w-nimisha',
      native: 'ನಿಮಿಷ',
      phonetic: 'nimiṣa',
      trueMeaning: 'minute',
      registerTag: 'universal',
      coachClues: [
        { coach: 'PC', npc: 'TTE', physicalClue: 'He taps the small hand on his wristwatch urgently as the platform bell chimes.' },
        { coach: 'S2', npc: 'Tolly Cinema Buff', physicalClue: 'Counts down on his fingers before every tunnel blast.' },
      ],
    },
    {
      id: 'kn-w-anna',
      native: 'ಅಣ್ಣಾ',
      phonetic: 'aṇṇā',
      trueMeaning: 'elder brother (warm address)',
      registerTag: 'kinship',
      coachClues: [
        { coach: 'AISLE', npc: 'Chai Wallah', physicalClue: 'He turns around with an instant grin even in the loudest vestibule rush.' },
        { coach: 'S2', npc: 'Card Squad', physicalClue: 'Used with a wave toward anyone older who might share a socket or lighter.' },
      ],
    },
    {
      id: 'kn-w-dhanyavada',
      native: 'ಧನ್ಯವಾದಗಳು',
      phonetic: 'dhanyavādagaḷu',
      trueMeaning: 'thank you (polite)',
      registerTag: 'respect',
      coachClues: [
        { coach: 'B2', npc: 'Ajji', physicalClue: 'Palms press lightly together right after receiving a steaming brass bowl.' },
        { coach: 'A1', npc: 'Sardarji Lassi Uncle', physicalClue: 'He pats his chest warmly whenever a traveller offers this after a glass.' },
      ],
    },
  ],

  tamil: [
    {
      id: 'ta-w-neenga',
      native: 'நீங்க',
      phonetic: 'neenga',
      trueMeaning: 'you (respectful)',
      registerTag: 'respect',
      coachClues: [
        { coach: 'A1', npc: 'Ajji', physicalClue: 'Elders immediately soften their posture and gesture you to sit when this opens a line.' },
        { coach: 'PC', npc: 'TTE', physicalClue: 'Never swap it for the short S2 syllable when speaking to a brass badge!' },
      ],
    },
    {
      id: 'ta-w-vanakkam',
      native: 'வணக்கம்',
      phonetic: 'vanakkam',
      trueMeaning: 'hello / greetings',
      registerTag: 'respect',
      coachClues: [
        { coach: 'A1', npc: 'Sardarji Lassi Uncle', physicalClue: 'Paired with a slight smile and folded palms as the train glides out of Egmore.' },
      ],
    },
    {
      id: 'ta-w-enga',
      native: 'எங்க',
      phonetic: 'enga',
      trueMeaning: 'where',
      registerTag: 'universal',
      coachClues: [
        { coach: 'S2', npc: 'Charging-Point Raja', physicalClue: 'Heard whenever a traveller hunts around peering behind luggage bags.' },
      ],
    },
    {
      id: 'ta-w-nandri',
      native: 'நன்றி',
      phonetic: 'nandri',
      trueMeaning: 'thank you',
      registerTag: 'respect',
      coachClues: [
        { coach: 'PC', npc: 'Pantry Head Cook', physicalClue: 'Word says he sets aside one extra crisp vadai for anyone who means it.' },
        { coach: 'B2', npc: 'Ajji', physicalClue: 'Spoken warmly while closing the steel tiffin lid with both hands.' },
      ],
    },
    {
      id: 'ta-w-kammiyaa',
      native: 'கம்மியா',
      phonetic: 'kammiyaa',
      trueMeaning: 'a little less',
      registerTag: 'bazaar',
      coachClues: [
        { coach: 'AISLE', npc: 'Chai Wallah', physicalClue: 'He reaches for a smaller pinch of sugar as soon as this lands.' },
      ],
    },
    {
      id: 'ta-w-kaaram',
      native: 'காரம்',
      phonetic: 'kaaram',
      trueMeaning: 'spice / chilli heat',
      registerTag: 'universal',
      coachClues: [
        { coach: 'PC', npc: 'Pantry Head Cook', physicalClue: 'People wave a hand near their mouth fanning the air while requesting more or less of this.' },
      ],
    },
    {
      id: 'ta-w-vilai',
      native: 'விலை',
      phonetic: 'vilai',
      trueMeaning: 'price',
      registerTag: 'bazaar',
      coachClues: [
        { coach: 'S2', npc: 'Card Squad', physicalClue: 'Eyebrows go up and coins jingle in pockets whenever this enters the aisle.' },
      ],
    },
    {
      id: 'ta-w-eppo',
      native: 'எப்போ',
      phonetic: 'eppo',
      trueMeaning: 'when',
      registerTag: 'universal',
      coachClues: [
        { coach: 'S2', npc: 'Tolly Cinema Buff', physicalClue: 'Glances dramatically at the hanging station clock before asking this.' },
      ],
    },
    {
      id: 'ta-w-machaan',
      native: 'மச்சான்',
      phonetic: 'machaan',
      trueMeaning: 'buddy (casual — friends only)',
      registerTag: 'casual',
      coachClues: [
        { coach: 'S2', npc: 'Card Squad', physicalClue: 'High-fives erupt across Berth 15 when shouted — causes an instant eyebrow raise in A1!' },
      ],
    },
    {
      id: 'ta-w-paal',
      native: 'பால்',
      phonetic: 'paal',
      trueMeaning: 'milk',
      registerTag: 'universal',
      coachClues: [
        { coach: 'AISLE', npc: 'Chai Wallah', physicalClue: 'Poured foaming white into the brass davara alongside dark coffee decoction.' },
      ],
    },
  ],

  'marathi-deccan-queen': [
    {
      id: 'mr-w-tumhi',
      native: 'तुम्ही',
      phonetic: 'tumhī',
      trueMeaning: 'you (respectful)',
      registerTag: 'respect',
      coachClues: [
        { coach: 'A1', npc: 'Ajji', physicalClue: 'The golden coach key — use this for elders and B2 doors open effortlessly.' },
      ],
    },
    {
      id: 'mr-w-tu',
      native: 'तू',
      phonetic: 'tū',
      trueMeaning: 'you (informal — friends)',
      registerTag: 'casual',
      coachClues: [
        { coach: 'S2', npc: 'Card Squad', physicalClue: 'Tossed freely over shuffled cards, never toward the TTE’s brass badge.' },
      ],
    },
    {
      id: 'mr-w-kuthe',
      native: 'कुठे',
      phonetic: 'kuṭhe',
      trueMeaning: 'where',
      registerTag: 'universal',
      coachClues: [
        { coach: 'PC', npc: 'TTE', physicalClue: 'Passengers point down the vestibule holding their berth slip as they ask.' },
      ],
    },
    {
      id: 'mr-w-kiti',
      native: 'किती',
      phonetic: 'kitī',
      trueMeaning: 'how much / how many',
      registerTag: 'bazaar',
      coachClues: [
        { coach: 'AISLE', npc: 'Chai Wallah', physicalClue: 'Two fingers go up over the vada pav tray right before coins change hands.' },
      ],
    },
    {
      id: 'mr-w-tikhat',
      native: 'तिखट',
      phonetic: 'tikhaṭ',
      trueMeaning: 'spicy-hot',
      registerTag: 'universal',
      coachClues: [
        { coach: 'PC', npc: 'Pantry Head Cook', physicalClue: 'He hovers over the green chilli chutney spoon waiting to hear this.' },
      ],
    },
    {
      id: 'mr-w-sakhar',
      native: 'साखर',
      phonetic: 'sākhar',
      trueMeaning: 'sugar',
      registerTag: 'universal',
      coachClues: [
        { coach: 'AISLE', npc: 'Chai Wallah', physicalClue: 'Sprinkled generously into the simmering cutting-chai pot.' },
      ],
    },
    {
      id: 'mr-w-sut',
      native: 'सूट',
      phonetic: 'sūṭ',
      trueMeaning: 'discount',
      registerTag: 'bazaar',
      coachClues: [
        { coach: 'S2', npc: 'Card Squad', physicalClue: 'Whispered with a cheeky grin over two packets of Lonavala chikki.' },
      ],
    },
    {
      id: 'mr-w-ushir',
      native: 'उशीर',
      phonetic: 'ushīr',
      trueMeaning: 'delay / lateness',
      registerTag: 'universal',
      coachClues: [
        { coach: 'S2', npc: 'Tolly Cinema Buff', physicalClue: 'Everyone checks their wristwatches whenever the train crawls through a ghat tunnel.' },
      ],
    },
    {
      id: 'mr-w-kripaya',
      native: 'कृपया',
      phonetic: 'kṛpayā',
      trueMeaning: 'please',
      registerTag: 'respect',
      coachClues: [
        { coach: 'A1', npc: 'TTE', physicalClue: 'Reels Uncle instantly lowered his speaker volume the moment this word landed.' },
      ],
    },
    {
      id: 'mr-w-bhari',
      native: 'भारी',
      phonetic: 'bhārī',
      trueMeaning: 'superb / awesome',
      registerTag: 'casual',
      coachClues: [
        { coach: 'PC', npc: 'Pantry Head Cook', physicalClue: 'The chef’s proudest grin spreads wide when diners call the misal this.' },
      ],
    },
  ],

  bengali: [
    {
      id: 'bn-w-apni',
      native: 'আপনি',
      phonetic: 'apni',
      trueMeaning: 'you (respectful)',
      registerTag: 'respect',
      coachClues: [
        { coach: 'A1', npc: 'Bengali Literary Didi', physicalClue: 'The courteous default with strangers and senior readers across Howrah Mail.' },
      ],
    },
    {
      id: 'bn-w-kothay',
      native: 'কোথায়',
      phonetic: 'kothay',
      trueMeaning: 'where',
      registerTag: 'universal',
      coachClues: [
        { coach: 'PC', npc: 'TTE', physicalClue: 'Heard from new passengers scanning bay numbers by the door.' },
      ],
    },
    {
      id: 'bn-w-koto',
      native: 'কত',
      phonetic: 'koto',
      trueMeaning: 'how much / how many',
      registerTag: 'bazaar',
      coachClues: [
        { coach: 'AISLE', npc: 'Chai Wallah', physicalClue: 'Tossed down the aisle right as paper cones of jhalmuri get folded.' },
      ],
    },
    {
      id: 'bn-w-bhar',
      native: 'ভাঁড়',
      phonetic: 'bhar',
      trueMeaning: 'small earthen clay cup',
      registerTag: 'universal',
      coachClues: [
        { coach: 'AISLE', npc: 'Chai Wallah', physicalClue: 'Warm terracotta rims clink inside his wire carrier.' },
      ],
    },
    {
      id: 'bn-w-mishti',
      native: 'মিষ্টি',
      phonetic: 'mishti',
      trueMeaning: 'sweet',
      registerTag: 'universal',
      coachClues: [
        { coach: 'B2', npc: 'Snack Aunty', physicalClue: 'Eyes light up across the family bay when clay pots of curd open.' },
      ],
    },
    {
      id: 'bn-w-kokhon',
      native: 'কখন',
      phonetic: 'kokhon',
      trueMeaning: 'when',
      registerTag: 'universal',
      coachClues: [
        { coach: 'S2', npc: 'Tolly Cinema Buff', physicalClue: 'Asked while glancing eagerly toward the Bardhaman timetable board.' },
      ],
    },
    {
      id: 'bn-w-dam',
      native: 'দাম',
      phonetic: 'dam',
      trueMeaning: 'price',
      registerTag: 'bazaar',
      coachClues: [
        { coach: 'S2', npc: 'Card Squad', physicalClue: 'Leads every friendly platform bargain before fifty-rupee notes change hands.' },
      ],
    },
    {
      id: 'bn-w-dhonnobad',
      native: 'ধন্যবাদ',
      phonetic: 'dhonnobad',
      trueMeaning: 'thank you',
      registerTag: 'respect',
      coachClues: [
        { coach: 'A1', npc: 'Sardarji Lassi Uncle', physicalClue: 'Accompanies a warm nod whenever a stranger slides over to make space.' },
      ],
    },
    {
      id: 'bn-w-darun',
      native: 'দারুণ',
      phonetic: 'darun',
      trueMeaning: 'wonderful / great',
      registerTag: 'universal',
      coachClues: [
        { coach: 'B2', npc: 'Ajji', physicalClue: 'Spoken after the very first bite of warm luchi-alur dom.' },
      ],
    },
    {
      id: 'bn-w-bhangani',
      native: 'ভাঙানি',
      phonetic: 'bhangani',
      trueMeaning: 'small change',
      registerTag: 'bazaar',
      coachClues: [
        { coach: 'PC', npc: 'Pantry Head Cook', physicalClue: 'He rummages through his rattling coin pouch as soon as someone waves a hundred.' },
      ],
    },
  ],

  malayalam: [
    {
      id: 'ml-w-ningal',
      native: 'നിങ്ങൾ',
      phonetic: 'ningal',
      trueMeaning: 'you (polite)',
      registerTag: 'respect',
      coachClues: [
        { coach: 'A1', npc: 'Ajji', physicalClue: 'Ammamma’s posture brightens instantly when addressed this way by strangers.' },
      ],
    },
    {
      id: 'ml-w-evide',
      native: 'എവിടെ',
      phonetic: 'evide',
      trueMeaning: 'where',
      registerTag: 'universal',
      coachClues: [
        { coach: 'PC', npc: 'TTE', physicalClue: 'Passengers glance left and right past the luggage rack holding tickets.' },
      ],
    },
    {
      id: 'ml-w-ethra',
      native: 'എത്ര',
      phonetic: 'ethra',
      trueMeaning: 'how much / how many',
      registerTag: 'bazaar',
      coachClues: [
        { coach: 'PC', npc: 'Pantry Head Cook', physicalClue: 'Heard over golden trays of pazham pori right before pulling out notes.' },
      ],
    },
    {
      id: 'ml-w-venam',
      native: 'വേണം',
      phonetic: 'venam',
      trueMeaning: 'want / need',
      registerTag: 'universal',
      coachClues: [
        { coach: 'AISLE', npc: 'Chai Wallah', physicalClue: 'Nods vigorously and pours sulaimani as soon as you end your phrase with it.' },
      ],
    },
    {
      id: 'ml-w-mazha',
      native: 'മഴ',
      phonetic: 'mazha',
      trueMeaning: 'rain',
      registerTag: 'universal',
      coachClues: [
        { coach: 'B2', npc: 'Snack Aunty', physicalClue: 'Everyone lunges to yank down window shutters whenever this word echoes.' },
      ],
    },
    {
      id: 'ml-w-eppol',
      native: 'എപ്പോൾ',
      phonetic: 'eppol',
      trueMeaning: 'when',
      registerTag: 'universal',
      coachClues: [
        { coach: 'S2', npc: 'Tolly Cinema Buff', physicalClue: 'Eyes flick toward the platform timetable before asking about Alappuzha.' },
      ],
    },
    {
      id: 'ml-w-neram',
      native: 'നേരം',
      phonetic: 'neram',
      trueMeaning: 'time / duration',
      registerTag: 'universal',
      coachClues: [
        { coach: 'B2', npc: 'Ajji', physicalClue: 'Taps her wrist watch wondering how long the halt whistle will wait.' },
      ],
    },
    {
      id: 'ml-w-nandi',
      native: 'നന്ദി',
      phonetic: 'nandi',
      trueMeaning: 'thank you',
      registerTag: 'respect',
      coachClues: [
        { coach: 'PC', npc: 'Pantry Head Cook', physicalClue: 'Pairs with a contented sigh after finishing hot biryani.' },
      ],
    },
    {
      id: 'ml-w-sukham',
      native: 'സുഖം',
      phonetic: 'sukham',
      trueMeaning: 'well-being / comfort',
      registerTag: 'universal',
      coachClues: [
        { coach: 'A1', npc: 'Sardarji Lassi Uncle', physicalClue: 'Exchanged warmly alongside a smile across coastal bays.' },
      ],
    },
    {
      id: 'ml-w-ruchi',
      native: 'രുചി',
      phonetic: 'ruchi',
      trueMeaning: 'taste / flavour',
      registerTag: 'universal',
      coachClues: [
        { coach: 'PC', npc: 'Pantry Head Cook', physicalClue: 'Makes the chef beam behind the steaming fish-curry pot.' },
      ],
    },
  ],

  telugu: [
    {
      id: 'te-w-ekkada',
      native: 'ఎక్కడ',
      phonetic: 'ekkaḍa',
      trueMeaning: 'where',
      registerTag: 'universal',
      coachClues: [
        { coach: 'PC', npc: 'TTE', physicalClue: 'Passengers squint down the coach row clutching their chart slip.' },
      ],
    },
    {
      id: 'te-w-enta',
      native: 'ఎంత',
      phonetic: 'enta',
      trueMeaning: 'how much',
      registerTag: 'bazaar',
      coachClues: [
        { coach: 'AISLE', npc: 'Chai Wallah', physicalClue: 'Coins come out of shirt pockets right as Srinivas pauses beside the bay.' },
      ],
    },
    {
      id: 'te-w-kavali',
      native: 'కావాలి',
      phonetic: 'kāvāli',
      trueMeaning: 'want / need',
      registerTag: 'universal',
      coachClues: [
        { coach: 'PC', npc: 'Pantry Head Cook', physicalClue: 'He reaches for a fresh steel plate of punugulu the second he hears it.' },
      ],
    },
    {
      id: 'te-w-dayachesi',
      native: 'దయచేసి',
      phonetic: 'dayachēsi',
      trueMeaning: 'please',
      registerTag: 'respect',
      coachClues: [
        { coach: 'A1', npc: 'Bengali Literary Didi', physicalClue: 'Immediately makes fellow passengers slide bags aside with a smile.' },
      ],
    },
    {
      id: 'te-w-ekkuva',
      native: 'ఎక్కువ',
      phonetic: 'ekkuva',
      trueMeaning: 'too much / more',
      registerTag: 'bazaar',
      coachClues: [
        { coach: 'S2', npc: 'Card Squad', physicalClue: 'Hands wave back playfully whenever forty rupees feels steep.' },
      ],
    },
    {
      id: 'te-w-takkuva',
      native: 'తక్కువ',
      phonetic: 'takkuva',
      trueMeaning: 'less',
      registerTag: 'universal',
      coachClues: [
        { coach: 'PC', npc: 'Pantry Head Cook', physicalClue: 'He shakes half the sugar spoon back into the tin.' },
      ],
    },
    {
      id: 'te-w-eppudu',
      native: 'ఎప్పుడు',
      phonetic: 'eppuḍu',
      trueMeaning: 'when',
      registerTag: 'universal',
      coachClues: [
        { coach: 'S2', npc: 'Tolly Cinema Buff', physicalClue: 'Asked while eyeing the glowing station board outside.' },
      ],
    },
    {
      id: 'te-w-dhanyavadalu',
      native: 'ధన్యవాదాలు',
      phonetic: 'dhanyavādālu',
      trueMeaning: 'thank you',
      registerTag: 'respect',
      coachClues: [
        { coach: 'B2', npc: 'Ajji', physicalClue: 'Spoken warmly after accepting her fragrant gongura rice.' },
      ],
    },
    {
      id: 'te-w-babu',
      native: 'బాబు',
      phonetic: 'bābu',
      trueMeaning: 'dear / kid (affectionate)',
      registerTag: 'kinship',
      coachClues: [
        { coach: 'S2', npc: 'Card Squad', physicalClue: 'Warmly tossed out by smiling uncles shuffling cards.' },
      ],
    },
  ],

  gujarati: [
    {
      id: 'gu-w-kyam',
      native: 'ક્યાં',
      phonetic: 'kyāṁ',
      trueMeaning: 'where',
      registerTag: 'universal',
      coachClues: [
        { coach: 'PC', npc: 'TTE', physicalClue: 'Used while tracing finger down the berth number line.' },
      ],
    },
    {
      id: 'gu-w-ketlanum',
      native: 'કેટલાનું',
      phonetic: 'keṭlānuṁ',
      trueMeaning: 'how much (price)',
      registerTag: 'bazaar',
      coachClues: [
        { coach: 'AISLE', npc: 'Chai Wallah', physicalClue: 'Heard every time the khaman tray glides past Seat 15.' },
      ],
    },
    {
      id: 'gu-w-aapo',
      native: 'આપો',
      phonetic: 'āpo',
      trueMeaning: 'please give',
      registerTag: 'respect',
      coachClues: [
        { coach: 'PC', npc: 'Pantry Head Cook', physicalClue: 'Open palm waits for a steaming leaf-plate right after this word.' },
      ],
    },
    {
      id: 'gu-w-vadhare',
      native: 'વધારે',
      phonetic: 'vadhāre',
      trueMeaning: 'too much / more',
      registerTag: 'bazaar',
      coachClues: [
        { coach: 'S2', npc: 'Card Squad', physicalClue: 'Shakes head grinning before countering with a lower note.' },
      ],
    },
    {
      id: 'gu-w-ochhi',
      native: 'ઓછી',
      phonetic: 'ochhī',
      trueMeaning: 'less',
      registerTag: 'universal',
      coachClues: [
        { coach: 'PC', npc: 'Pantry Head Cook', physicalClue: 'Pantry master sets the sugar jar lid down halfway.' },
      ],
    },
    {
      id: 'gu-w-kyare',
      native: 'ક્યારે',
      phonetic: 'kyāre',
      trueMeaning: 'when',
      registerTag: 'universal',
      coachClues: [
        { coach: 'S2', npc: 'Tolly Cinema Buff', physicalClue: 'Eyes check the railway clock above the vestibule door.' },
      ],
    },
    {
      id: 'gu-w-aabhar',
      native: 'આભાર',
      phonetic: 'ābhār',
      trueMeaning: 'thanks',
      registerTag: 'respect',
      coachClues: [
        { coach: 'B2', npc: 'Ajji', physicalClue: 'Accompanies a cheerful nod over warm methi thepla.' },
      ],
    },
    {
      id: 'gu-w-bhav',
      native: 'ભાવ',
      phonetic: 'bhāv',
      trueMeaning: 'price / rate',
      registerTag: 'bazaar',
      coachClues: [
        { coach: 'B2', npc: 'Snack Aunty', physicalClue: 'Her bazaar grin widens the second someone opens negotiations with this.' },
      ],
    },
  ],

  punjabi: [
    {
      id: 'pa-w-kitthe',
      native: 'ਕਿੱਥੇ',
      phonetic: 'kitthe',
      trueMeaning: 'where',
      registerTag: 'universal',
      coachClues: [
        { coach: 'PC', npc: 'TTE', physicalClue: 'Travelers point down the aisle glancing at window numbers.' },
      ],
    },
    {
      id: 'pa-w-kinne',
      native: 'ਕਿੰਨੇ',
      phonetic: 'kinne',
      trueMeaning: 'how much / how many',
      registerTag: 'bazaar',
      coachClues: [
        { coach: 'AISLE', npc: 'Chai Wallah', physicalClue: 'Asked loudly over sizzling kulchas on Ludhiana platform.' },
      ],
    },
    {
      id: 'pa-w-chahida',
      native: 'ਚਾਹੀਦਾ',
      phonetic: 'chahida',
      trueMeaning: 'wanted / needed',
      registerTag: 'universal',
      coachClues: [
        { coach: 'PC', npc: 'Pantry Head Cook', physicalClue: 'Reaches straight for buttered parchment once he hears it.' },
      ],
    },
    {
      id: 'pa-w-ghatt',
      native: 'ਘੱਟ',
      phonetic: 'ghatt',
      trueMeaning: 'less',
      registerTag: 'bazaar',
      coachClues: [
        { coach: 'S2', npc: 'Card Squad', physicalClue: 'Patted downward playfully when haggling for a lower rate.' },
      ],
    },
    {
      id: 'pa-w-thandi',
      native: 'ਠੰਢੀ',
      phonetic: 'thandi',
      trueMeaning: 'cold / chilled',
      registerTag: 'universal',
      coachClues: [
        { coach: 'A1', npc: 'Sardarji Lassi Uncle', physicalClue: 'Condensation beads down the steel thermos whenever he calls this.' },
      ],
    },
    {
      id: 'pa-w-samaan',
      native: 'ਸਮਾਂ',
      phonetic: 'samaan',
      trueMeaning: 'time',
      registerTag: 'universal',
      coachClues: [
        { coach: 'S2', npc: 'Tolly Cinema Buff', physicalClue: 'Spoken while squinting out at yellow milestone posts.' },
      ],
    },
    {
      id: 'pa-w-dhannvaad',
      native: 'ਧੰਨਵਾਦ',
      phonetic: 'dhannvaad',
      trueMeaning: 'thank you',
      registerTag: 'respect',
      coachClues: [
        { coach: 'B2', npc: 'Ajji', physicalClue: 'Bebe beams warmly when a passenger says this after pinni.' },
      ],
    },
    {
      id: 'pa-w-bhaajee',
      native: 'ਭਾਅ ਜੀ',
      phonetic: 'bhaa jee',
      trueMeaning: 'elder brother / mate',
      registerTag: 'kinship',
      coachClues: [
        { coach: 'S2', npc: 'Card Squad', physicalClue: 'Instant brotherhood — everyone leans in with a grin.' },
      ],
    },
  ],

  odia: [
    {
      id: 'od-w-keunthi',
      native: 'କେଉଁଠି',
      phonetic: 'keunthi',
      trueMeaning: 'where',
      registerTag: 'universal',
      coachClues: [
        { coach: 'PC', npc: 'TTE', physicalClue: 'Passengers check overhead berth tags while repeating this word.' },
      ],
    },
    {
      id: 'od-w-kete',
      native: 'କେତେ',
      phonetic: 'kete',
      trueMeaning: 'how much',
      registerTag: 'bazaar',
      coachClues: [
        { coach: 'AISLE', npc: 'Chai Wallah', physicalClue: 'Asked while pointing at leaf bowls of dahi bara.' },
      ],
    },
    {
      id: 'od-w-mote',
      native: 'ମୋତେ',
      phonetic: 'mote',
      trueMeaning: 'to me (give me)',
      registerTag: 'universal',
      coachClues: [
        { coach: 'PC', npc: 'Pantry Head Cook', physicalClue: 'Hand taps chest lightly when requesting a warm sweet slice.' },
      ],
    },
    {
      id: 'od-w-kam',
      native: 'କମ୍',
      phonetic: 'kam',
      trueMeaning: 'less',
      registerTag: 'bazaar',
      coachClues: [
        { coach: 'S2', npc: 'Card Squad', physicalClue: 'Used with a gentle palm dip while trimming a platform fare.' },
      ],
    },
    {
      id: 'od-w-samaya',
      native: 'ସମୟ',
      phonetic: 'samaya',
      trueMeaning: 'time',
      registerTag: 'universal',
      coachClues: [
        { coach: 'S2', npc: 'Charging-Point Raja', physicalClue: 'Points straight at his phone battery countdown when invoking this.' },
      ],
    },
    {
      id: 'od-w-dayaakari',
      native: 'ଦୟାକରି',
      phonetic: 'dayaakari',
      trueMeaning: 'please',
      registerTag: 'respect',
      coachClues: [
        { coach: 'A1', npc: 'Bengali Literary Didi', physicalClue: 'Softens any request for a window shutter or charging turn.' },
      ],
    },
    {
      id: 'od-w-dhanyabaad',
      native: 'ଧନ୍ୟବାଦ',
      phonetic: 'dhanyabaad',
      trueMeaning: 'thank you',
      registerTag: 'respect',
      coachClues: [
        { coach: 'B2', npc: 'Ajji', physicalClue: 'Followed by a proud nod after tasting baked chhena poda.' },
      ],
    },
    {
      id: 'od-w-bhai',
      native: 'ଭାଇ',
      phonetic: 'bhai',
      trueMeaning: 'brother',
      registerTag: 'kinship',
      coachClues: [
        { coach: 'S2', npc: 'Charging-Point Raja', physicalClue: 'Even Raja relaxes his grip on the plug when greeted like this!' },
      ],
    },
  ],

  hindi: [
    {
      id: 'hi-w-kahaan',
      native: 'कहाँ',
      phonetic: 'kahaan',
      trueMeaning: 'where',
      registerTag: 'universal',
      coachClues: [
        { coach: 'PC', npc: 'TTE', physicalClue: 'New boarders lift their slip scanning the coach bay plaques.' },
      ],
    },
    {
      id: 'hi-w-kitne',
      native: 'कितने',
      phonetic: 'kitne',
      trueMeaning: 'how much / how many',
      registerTag: 'bazaar',
      coachClues: [
        { coach: 'AISLE', npc: 'Chai Wallah', physicalClue: 'Called out across the bustling doorway beside hot bedmi puri.' },
      ],
    },
    {
      id: 'hi-w-chahiye',
      native: 'चाहिए',
      phonetic: 'chahiye',
      trueMeaning: 'want / need',
      registerTag: 'universal',
      coachClues: [
        { coach: 'PC', npc: 'Pantry Head Cook', physicalClue: 'He grabs a clay kulhad the moment a passenger ends a line with it.' },
      ],
    },
    {
      id: 'hi-w-kam',
      native: 'कम',
      phonetic: 'kam',
      trueMeaning: 'less',
      registerTag: 'bazaar',
      coachClues: [
        { coach: 'S2', npc: 'Card Squad', physicalClue: 'Lowers voices and palms alike during playful Kanpur bargaining.' },
      ],
    },
    {
      id: 'hi-w-samay',
      native: 'समय',
      phonetic: 'samay',
      trueMeaning: 'time',
      registerTag: 'universal',
      coachClues: [
        { coach: 'S2', npc: 'Tolly Cinema Buff', physicalClue: 'Eyes leap to the compartment clock while counting down to Delhi.' },
      ],
    },
    {
      id: 'hi-w-kripaya',
      native: 'कृपया',
      phonetic: 'kripaya',
      trueMeaning: 'please',
      registerTag: 'respect',
      coachClues: [
        { coach: 'A1', npc: 'Bengali Literary Didi', physicalClue: 'Even Reels Uncle slips on earphones faster when you lead with it.' },
      ],
    },
    {
      id: 'hi-w-dhanyavaad',
      native: 'धन्यवाद',
      phonetic: 'dhanyavaad',
      trueMeaning: 'thank you',
      registerTag: 'respect',
      coachClues: [
        { coach: 'B2', npc: 'Ajji', physicalClue: 'Warmly exchanged over steaming ginger kulhad chai.' },
      ],
    },
    {
      id: 'hi-w-kulhad',
      native: 'कुल्हड़',
      phonetic: 'kulhad',
      trueMeaning: 'earthen clay cup',
      registerTag: 'universal',
      coachClues: [
        { coach: 'AISLE', npc: 'Chai Wallah', physicalClue: 'Rattles gently in paper sleeves giving off an earthy rain scent.' },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// 4. Fallback Cliffhanger Telegrams per Corridor (South / East / West / North)
// ---------------------------------------------------------------------------

export const DEFAULT_TELEGRAMS: Record<CorridorId, CliffhangerTelegram[]> = {
  south: [
    {
      id: 'tg-south-1',
      corridor: 'south',
      headline: 'PASS CONFISCATED IN S2 STOP',
      body: 'TTE pocketed Card Squad’s platform pass after a wild bid STOP Crack the Pantry Head Cook’s polite password before Mysuru Jn STOP',
      targetCoach: 'PC',
      station: 'Mysuru Jn',
      sender: 'STATION DESK · S2',
      priority: 'HEIST',
    },
    {
      id: 'tg-south-2',
      corridor: 'south',
      headline: 'AJJI BRASS DABBA SIGHTING STOP',
      body: 'Gleaming three-tier steel tiffin spotted humming behind the galley counter STOP Use respectful register or cook keeps the pickle clue STOP',
      targetCoach: 'B2',
      station: 'Davangere',
      sender: 'PANTRY WATCH',
      priority: 'URGENT',
    },
    {
      id: 'tg-south-3',
      corridor: 'south',
      headline: 'CAT-SMUGGLER GOSSIP ALERT STOP',
      body: 'Rumour spreading from A1 to S2 about a kitten hiding near Berth 15 STOP Out-rhyme Tolly Cinema Buff to clear your good name STOP',
      targetCoach: 'S2',
      station: 'Villupuram',
      sender: 'ADDA WIRE',
      priority: 'RUMOR',
    },
  ],
  east: [
    {
      id: 'tg-east-1',
      corridor: 'east',
      headline: 'CHARGING-POINT COUP IN S2 STOP',
      body: 'Charging-Point Raja annexed the sole working plug for three phones STOP Bribe him with an adda couplet and mishti doi before Bardhaman STOP',
      targetCoach: 'S2',
      station: 'Bardhaman',
      sender: 'HOWRAH DESK',
      priority: 'HEIST',
    },
    {
      id: 'tg-east-2',
      corridor: 'east',
      headline: 'NOTEBOOK CIPHER MISSING STOP',
      body: 'Bengali Literary Didi left a two-line river bridge clue inside A1 STOP Answer her respectful question before the delta mist clears STOP',
      targetCoach: 'A1',
      station: 'Khurda',
      sender: 'A1 READERS CLUB',
      priority: 'URGENT',
    },
    {
      id: 'tg-east-3',
      corridor: 'east',
      headline: 'DESSERT RIVALRY ESCALATES STOP',
      body: 'Khurda vs Cuttack dahi bara debate nearly woke the guard van STOP Win over the Chai Wallah with a street-smart bargain STOP',
      targetCoach: 'AISLE',
      station: 'Puri',
      sender: 'COAST WIRE',
      priority: 'RUMOR',
    },
  ],
  west: [
    {
      id: 'tg-west-1',
      corridor: 'west',
      headline: 'LONAVALA MONKEY HEIST WARNING STOP',
      body: 'Platform scouts spot bold monkeys eyeing unguarded vada pav trays STOP Secure Snack Aunty’s chikki rate before the tunnel whistle STOP',
      targetCoach: 'B2',
      station: 'Lonavala',
      sender: 'GHAT SIGNAL BOX',
      priority: 'URGENT',
    },
    {
      id: 'tg-west-2',
      corridor: 'west',
      headline: 'WINDOW-SEAT TRIBUNAL IN B2 STOP',
      body: 'Reels Uncle refuses earphones until someone asks cleanly with respectful form STOP Win Ajji’s nod to broker peace before Karjat STOP',
      targetCoach: 'B2',
      station: 'Vadodara',
      sender: 'QUEEN CHRONICLE',
      priority: 'HEIST',
    },
    {
      id: 'tg-west-3',
      corridor: 'west',
      headline: 'LOCHO RUMOUR ON PLATFORM 2 STOP',
      body: 'Secret Surat-style chutney jar carried aboard near PC galley STOP Deploy polite bargaining line before guard flags green STOP',
      targetCoach: 'PC',
      station: 'Mumbai CSMT',
      sender: 'BAZAAR TELEGRAPH',
      priority: 'RUMOR',
    },
  ],
  north: [
    {
      id: 'tg-north-1',
      corridor: 'north',
      headline: 'PINNI MYSTERY AT LUDHIANA STOP',
      body: 'Bebe’s steel tiffin vanished right as Card Squad turned suspiciously quiet STOP Question Berth 15 politely before Amritsar Jn STOP',
      targetCoach: 'S2',
      station: 'Ludhiana',
      sender: 'PUNJAB WIRE',
      priority: 'HEIST',
    },
    {
      id: 'tg-north-2',
      corridor: 'north',
      headline: 'KULHAD CHAI SHOWDOWN STOP',
      body: 'Chai Wallah vows to halve the ginger rate only for a razor-sharp rhyme STOP Dodge acoustic slips or wear the Key-Kettle badge STOP',
      targetCoach: 'AISLE',
      station: 'Kanpur',
      sender: 'GOMTI DISPATCH',
      priority: 'URGENT',
    },
    {
      id: 'tg-north-3',
      corridor: 'north',
      headline: 'LASSI MOUSTACHE RECORD BROKEN STOP',
      body: 'Sardarji Uncle swears Coach A1 set a two-station froth record STOP Greet him warmly to claim your creamy seat in legend STOP',
      targetCoach: 'A1',
      station: 'Amritsar',
      sender: 'NORTHERN ADDA',
      priority: 'RUMOR',
    },
  ],
};

// ---------------------------------------------------------------------------
// Public lookup helpers (handle aliases like 'marathi' & BCP-47 codes)
// ---------------------------------------------------------------------------

export function rhymeClashesForRoute(routeId: string): RhymeClash[] {
  const id = canonicalRouteId(routeId);
  return RHYME_CLASHES[id] ?? RHYME_CLASHES.kannada;
}

export function rhymeClashForNpc(routeId: string, npcIdOrName: string): RhymeClash {
  const clashes = rhymeClashesForRoute(routeId);
  const key = resolveClashNpcKey(npcIdOrName);
  return clashes.find((c) => c.npcKey === key) ?? clashes[0];
}

export function logbookWordsForRoute(routeId: string): LogbookSeedWord[] {
  const id = canonicalRouteId(routeId);
  return LOGBOOK_SEED_WORDS[id] ?? LOGBOOK_SEED_WORDS.kannada;
}

export function slipsForRoute(routeId: string): AcousticSlipPair[] {
  const id = canonicalRouteId(routeId);
  return SLIP_DICTIONARY[id] ?? SLIP_DICTIONARY.kannada;
}

export function telegramsForRoute(routeId: string): CliffhangerTelegram[] {
  const corridor = corridorForRoute(routeId);
  return DEFAULT_TELEGRAMS[corridor] ?? DEFAULT_TELEGRAMS.south;
}
