// Pure data & deterministic gameplay builders for Swarna Vana Express.
// Zero DOM/IO dependencies — safe to import from UI, engine, or tests.

import type { CoachId, FoodItem, Phrase, RoutePack, SpeechAct } from '../../shared/contracts';

export type MiniGameKind = 'card-duel' | 'tiffin' | 'chai-rush' | 'tte-check';

export type NpcRole =
  | 'tte'
  | 'chai-wallah'
  | 'head-cook'
  | 'card-squad'
  | 'ajji'
  | 'snack-aunty'
  | 'berth-negotiator-uncle'
  | 'tolly-buff'
  | 'bengali-didi'
  | 'sardarji-uncle'
  | 'general';

export interface JourneyObjective {
  id: string;
  stepNo: 1 | 2 | 3 | 4;
  coach: CoachId | 'AISLE';
  npcMatch: string[];
  npcName: string;
  gameKind: MiniGameKind;
  /** Stamp this objective earns (index into PlayerState.stamps); null = bonus, earns no stamp. */
  stampIndex: 0 | 1 | 2 | null;
  shortTitle: string;
  actionLabel: string;
  rewardSummary: string;
}

/**
 * Mini-game journey in STAMP order (chai=Stamp 1, tiffin=Stamp 2,
 * tte=Stamp 3, card-duel=bonus). This list is a signpost only: the
 * authoritative "next objective" is currentObjective(state) in
 * src/game/quests.ts, derived from stamps — a stamp earned by dialogue
 * (no mini-game) must still advance every HUD surface.
 */
export const JOURNEY_OBJECTIVES: readonly JourneyObjective[] = [
  {
    id: 'step-1-chai-rush',
    stepNo: 1,
    coach: 'AISLE',
    npcMatch: ['chai-wallah', 'chai wallah', 'kaapi annan', 'chai', 'hawker'],
    npcName: 'Chai Wallah',
    gameKind: 'chai-rush',
    stampIndex: 0,
    // Drink-neutral: coffee/kaapi routes pour filter coffee, not chai —
    // buildChaiRush titles the game after the route's actual drink.
    shortTitle: 'Stamp 1 · Hawker Fluency — Hawker Haggle (S2/PC)',
    actionLabel: 'Order & Haggle',
    rewardSummary: 'Stamp 1: Hawker Fluency + ₹10 discount',
  },
  {
    id: 'step-2-tiffin',
    stepNo: 2,
    coach: 'B2',
    npcMatch: ['ajji', 'paatti', 'tiffin-sharing aunty', 'snack-aunty'],
    npcName: 'Ajji',
    gameKind: 'tiffin',
    stampIndex: 1,
    shortTitle: "Stamp 2 · Coach Diplomacy — Ajji's Tiffin (B2)",
    actionLabel: 'Play Tiffin Feast',
    rewardSummary: 'Stamp 2: Coach Diplomacy + Warmth Heart + Brass Pickle Clue',
  },
  {
    id: 'step-3-tte-check',
    stepNo: 3,
    coach: 'PC',
    npcMatch: ['tte', 'ticket examiner', 'ticket'],
    npcName: 'TTE',
    gameKind: 'tte-check',
    stampIndex: 2,
    shortTitle: 'Stamp 3 · TTE Check / Platform Specialty (PC)',
    actionLabel: 'Pass 3-Gate Check',
    rewardSummary: 'Stamp 3: Verified Traveler!',
  },
  {
    id: 'step-4-card-duel',
    stepNo: 4,
    coach: 'S2',
    npcMatch: ['card-squad', 'college-card-squad', 'card squad', 'squad'],
    npcName: 'College Card Squad',
    gameKind: 'card-duel',
    stampIndex: null,
    shortTitle: 'Bonus · Beat Card Squad (S2) — no stamp',
    actionLabel: 'Play Word-Patta Duel',
    rewardSummary: 'Deck Charge + ₹20 + Squad Respect',
  },
] as const;

// ---------------------------------------------------------------------------
// Strict role-to-SpeechAct mapping & keyword guards
// ---------------------------------------------------------------------------

const ROLE_ACTS: Record<NpcRole, SpeechAct[]> = {
  tte: ['polite', 'ask-where', 'time'],
  'chai-wallah': ['order', 'numbers'],
  'head-cook': ['order', 'numbers'],
  'card-squad': ['numbers', 'negotiate', 'greet'],
  ajji: ['thank', 'polite', 'order'],
  'snack-aunty': ['thank', 'polite', 'order'],
  'berth-negotiator-uncle': ['negotiate', 'polite'],
  'tolly-buff': ['greet', 'thank', 'polite'],
  'bengali-didi': ['greet', 'thank', 'polite'],
  'sardarji-uncle': ['greet', 'thank', 'polite'],
  general: ['greet', 'polite', 'ask-where', 'thank'],
};

// Phrases matching these keywords must NEVER be served by the TTE.
const TTE_FORBIDDEN_RE =
  /\b(coffee|kaapi|kāphi|chai|chahā|tea|rupee|rupees|rūpāyi|roobaai|rupaye|taka|price|cost|vada|vadai|dose|dosa|pongal|sundal|jhalmuri|pohe|misal|sabzi|puri|chikki|pack|spicy|sugar|butter|chutney|onion|lemon|hungry|meal|food|stomach)\b/i;

const TTE_PREFERRED_RE =
  /\b(ticket|berth|seat|station|platform|halt|minutes|hour|reach|arrive|stop|time|excuse|please|polite|sorry|quiet|mobile)\b/i;

const HAWKER_PREFERRED_RE =
  /\b(coffee|kaapi|chai|tea|vada|vadai|dose|dosa|pongal|sundal|jhalmuri|pohe|misal|puri|hot|sugar|spicy|cup|pack|rupee|price|how much)\b/i;

const BERTH_PREFERRED_RE =
  /\b(berth|seat|window|lower|upper|swap|side|adjust|space|please|trouble)\b/i;

const AJJI_FORBIDDEN_RE = /\b(ticket|platform|counter|berth\s*swap|swap seats)\b/i;

const CARD_SQUAD_FORBIDDEN_RE = /\b(tiffin|brass|berth\s*swap|ticket counter)\b/i;

const ACT_LABELS: Record<SpeechAct, string> = {
  greet: 'GREET',
  'ask-where': 'WHERE / BERTH',
  numbers: 'NUMBER',
  order: 'ORDER',
  polite: 'POLITE',
  time: 'TIME / HALT',
  negotiate: 'NEGOTIATE',
  thank: 'THANK',
};

export function resolveNpcRole(npcIdOrName: string): NpcRole {
  const s = (npcIdOrName || '').trim().toLowerCase();
  if (!s) return 'general';
  if (s.includes('tte') || s.includes('ticket')) return 'tte';
  if (s.includes('chai') || s.includes('kaapi') || s.includes('hawker') || s.includes('tea')) {
    return 'chai-wallah';
  }
  if (s.includes('cook') || s.includes('pantry')) return 'head-cook';
  if (s.includes('card') || s.includes('squad')) return 'card-squad';
  if (s.includes('berth') || s.includes('negotiator')) return 'berth-negotiator-uncle';
  if (s.includes('snack') || s.includes('aunty')) return 'snack-aunty';
  if (s.includes('ajji') || s.includes('paatti') || s.includes('grandmother')) return 'ajji';
  if (s.includes('tolly') || s.includes('cinema')) return 'tolly-buff';
  if (s.includes('bengali') || s.includes('didi') || s.includes('literary')) return 'bengali-didi';
  if (s.includes('sardar') || s.includes('lassi')) return 'sardarji-uncle';
  return 'general';
}

function phraseText(p: Phrase): string {
  return `${p.id} ${p.gloss} ${p.phonetic} ${p.speaker} ${p.word?.gloss ?? ''}`.toLowerCase();
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function isForbiddenForRole(role: NpcRole, p: Phrase): boolean {
  const text = phraseText(p);
  if (role === 'tte') {
    return p.act === 'order' || p.act === 'numbers' || TTE_FORBIDDEN_RE.test(text);
  }
  if (role === 'ajji' || role === 'snack-aunty') {
    return AJJI_FORBIDDEN_RE.test(text);
  }
  if (role === 'card-squad') {
    return CARD_SQUAD_FORBIDDEN_RE.test(text);
  }
  return false;
}

function scorePhraseForRole(role: NpcRole, p: Phrase): number {
  const allowedActs = ROLE_ACTS[role];
  const actIdx = allowedActs.indexOf(p.act);
  const text = phraseText(p);

  let score = actIdx >= 0 ? 100 - actIdx * 15 : 0;

  if (isForbiddenForRole(role, p)) score -= 500;

  if (role === 'tte' && TTE_PREFERRED_RE.test(text)) score += 45;
  if ((role === 'chai-wallah' || role === 'head-cook') && HAWKER_PREFERRED_RE.test(text)) {
    score += 40;
  }
  if (role === 'berth-negotiator-uncle' && BERTH_PREFERRED_RE.test(text)) score += 45;
  if (role === 'ajji' && (text.includes('ajji') || text.includes('paatti') || p.act === 'thank')) {
    score += 25;
  }
  if (role === 'card-squad' && (text.includes('card') || text.includes('squad'))) {
    score += 25;
  }

  // Slight bonus if the phrase's authored speaker aligns with the role
  const sp = p.speaker.toLowerCase();
  if (role === 'tte' && sp.includes('tte')) score += 30;
  if (role === 'chai-wallah' && (sp.includes('chai') || sp.includes('kaapi'))) score += 30;
  if (role === 'head-cook' && sp.includes('cook')) score += 30;
  if (role === 'card-squad' && sp.includes('card')) score += 30;
  if (role === 'ajji' && (sp.includes('ajji') || sp.includes('paatti'))) score += 30;
  if (role === 'berth-negotiator-uncle' && sp.includes('berth')) score += 30;

  return score;
}

function rankPhrasesForRole(route: RoutePack, role: NpcRole): Phrase[] {
  const scored = route.phrases.map((p, idx) => ({
    p,
    idx,
    score: scorePhraseForRole(role, p),
  }));
  scored.sort((a, b) => b.score - a.score || a.idx - b.idx);
  return scored.map((entry) => entry.p);
}

// ---------------------------------------------------------------------------
// Authentic NPC / Officer Live Chat Openers (never echo passenger lines!)
// ---------------------------------------------------------------------------

interface OfficerLine {
  native: string;
  phonetic: string;
  gloss: string;
  word: { native: string; phonetic: string; gloss: string };
}

type LangKey =
  | 'kannada'
  | 'tamil'
  | 'marathi'
  | 'bengali'
  | 'malayalam'
  | 'telugu'
  | 'gujarati'
  | 'punjabi'
  | 'odia'
  | 'hindi';

function resolveLangKey(route: RoutePack): LangKey {
  const s = `${route.id} ${route.lang} ${route.language}`.toLowerCase();
  if (s.includes('tamil') || s.includes('ta-in')) return 'tamil';
  if (s.includes('marathi') || s.includes('deccan') || s.includes('mr-in')) return 'marathi';
  if (s.includes('bengali') || s.includes('bn-in')) return 'bengali';
  if (s.includes('malayalam') || s.includes('ml-in')) return 'malayalam';
  if (s.includes('telugu') || s.includes('te-in')) return 'telugu';
  if (s.includes('gujarati') || s.includes('gu-in')) return 'gujarati';
  if (s.includes('punjabi') || s.includes('pa-in')) return 'punjabi';
  if (s.includes('odia') || s.includes('od-in')) return 'odia';
  if (s.includes('hindi') || s.includes('hi-in')) return 'hindi';
  return 'kannada';
}

const TTE_GATE_OFFICER_PROMPTS: Record<LangKey, { greet: OfficerLine; berth: OfficerLine; halt: OfficerLine }> = {
  kannada: {
    greet: {
      native: 'ನಮಸ್ಕಾರ, ದಯವಿಟ್ಟು ನಿಮ್ಮ ಟಿಕೆಟ್ ತೋರಿಸಿ.',
      phonetic: 'Namaskāra, dayaviṭṭu nimma ṭikeṭ tōrisi.',
      gloss: 'Hello, please show your ticket.',
      word: { native: 'ಟಿಕೆಟ್', phonetic: 'ṭikeṭ', gloss: 'ticket' },
    },
    berth: {
      native: 'ನಿಮ್ಮ ಹೆಸರು ಮತ್ತು ಬರ್ತ್ ನಂಬರ್ ಹೇಳಿ.',
      phonetic: 'Nimma hesaru mattu barth nambar hēḷi.',
      gloss: 'Please tell me your name and berth number.',
      word: { native: 'ಬರ್ತ್', phonetic: 'barth', gloss: 'berth / seat' },
    },
    halt: {
      native: 'ನೀವು ಯಾವ ನಿಲ್ದಾಣಕ್ಕೆ ಹೋಗುತ್ತಿದ್ದೀರಿ?',
      phonetic: 'Nīvu yāva nildāṇakke hōguttiddīri?',
      gloss: 'Which station are you travelling to?',
      word: { native: 'ನಿಲ್ದಾಣ', phonetic: 'nildāṇa', gloss: 'station' },
    },
  },
  tamil: {
    greet: {
      native: 'வணக்கம், தயவு செய்து உங்கள் டிக்கெட்டைக் காட்டுங்கள்.',
      phonetic: 'Vanakkam, dhayavu seidhu ungal ṭikkeṭṭaik kaaṭṭungal.',
      gloss: 'Hello, please show your ticket.',
      word: { native: 'டிக்கெட்', phonetic: 'ṭikkeṭ', gloss: 'ticket' },
    },
    berth: {
      native: 'உங்கள் பெயரும் பெர்த் எண்ணும் சொல்லுங்கள்.',
      phonetic: 'Ungal peyarum berth eṇṇum sollungal.',
      gloss: 'Please state your name and berth number.',
      word: { native: 'பெர்த்', phonetic: 'berth', gloss: 'berth / seat' },
    },
    halt: {
      native: 'நீங்கள் எந்த ரயில் நிலையத்திற்குப் போகிறீர்கள்?',
      phonetic: 'Neengal endha rayil nilaiyaththirkkup pogireergal?',
      gloss: 'Which railway station are you travelling to?',
      word: { native: 'நிலையம்', phonetic: 'nilaiyam', gloss: 'station' },
    },
  },
  marathi: {
    greet: {
      native: 'नमस्कार, कृपया तुमचे तिकीट दाखवा.',
      phonetic: 'Namaskār, kṛpayā tumche tikīṭ dākhavā.',
      gloss: 'Hello, please show your ticket.',
      word: { native: 'तिकीट', phonetic: 'tikīṭ', gloss: 'ticket' },
    },
    berth: {
      native: 'तुमचे नाव आणि बर्थ नंबर सांगा.',
      phonetic: 'Tumche nāv āṇi barth nambar sāngā.',
      gloss: 'Please tell me your name and berth number.',
      word: { native: 'बर्थ', phonetic: 'barth', gloss: 'berth / seat' },
    },
    halt: {
      native: 'तुम्ही कोणत्या स्टेशनला जात आहात?',
      phonetic: 'Tumhī koṇtyā sṭeshanlā jāt āhāt?',
      gloss: 'Which station are you travelling to?',
      word: { native: 'स्टेशन', phonetic: 'sṭeshan', gloss: 'station' },
    },
  },
  bengali: {
    greet: {
      native: 'নমস্কার, দয়া করে আপনার টিকিট দেখান।',
      phonetic: 'Nomoskar, doya kore apnar tikit dekhan.',
      gloss: 'Hello, please show your ticket.',
      word: { native: 'টিকিট', phonetic: 'tikit', gloss: 'ticket' },
    },
    berth: {
      native: 'আপনার নাম আর বার্থ নম্বর বলুন।',
      phonetic: 'Apnar nam ar berth nombor bolun.',
      gloss: 'Please state your name and berth number.',
      word: { native: 'বার্থ', phonetic: 'berth', gloss: 'berth / seat' },
    },
    halt: {
      native: 'আপনি কোন স্টেশনে নামবেন?',
      phonetic: 'Apni kon steshone namben?',
      gloss: 'Which station will you get down at?',
      word: { native: 'স্টেশন', phonetic: 'steshon', gloss: 'station' },
    },
  },
  malayalam: {
    greet: {
      native: 'നമസ്കാരം, ദയവായി നിങ്ങളുടെ ടിക്കറ്റ് കാണിക്കൂ.',
      phonetic: 'Namaskaaram, dayavaayi ningalude ṭikkaṭṭu kaaṇikkoo.',
      gloss: 'Hello, please show your ticket.',
      word: { native: 'ടിക്കറ്റ്', phonetic: 'ṭikkaṭṭu', gloss: 'ticket' },
    },
    berth: {
      native: 'നിങ്ങളുടെ പേരും ബെർത്ത് നമ്പറും പറയൂ.',
      phonetic: 'Ningalude perum berththu nambarum parayoo.',
      gloss: 'Please tell me your name and berth number.',
      word: { native: 'ബെർത്ത്', phonetic: 'berththu', gloss: 'berth / seat' },
    },
    halt: {
      native: 'നിങ്ങൾ ഏത് സ്റ്റേഷനിലേക്കാണ് യാത്ര ചെയ്യുന്നത്?',
      phonetic: 'Ningal ethu sṭeshanilekkaanu yaathra cheyyunnathu?',
      gloss: 'Which station are you travelling to?',
      word: { native: 'സ്റ്റേഷൻ', phonetic: 'sṭeshan', gloss: 'station' },
    },
  },
  telugu: {
    greet: {
      native: 'నమస్కారం, దయచేసి మీ టికెట్ చూపించండి.',
      phonetic: 'Namaskāram, dayachēsi mī ṭikeṭ chūpinchaṇḍi.',
      gloss: 'Hello, please show your ticket.',
      word: { native: 'టికెట్', phonetic: 'ṭikeṭ', gloss: 'ticket' },
    },
    berth: {
      native: 'మీ పేరు, బెర్త్ నంబర్ చెప్పండి.',
      phonetic: 'Mī pēru, berth nambar cheppaṇḍi.',
      gloss: 'Please tell me your name and berth number.',
      word: { native: 'బెర్త్', phonetic: 'berth', gloss: 'berth / seat' },
    },
    halt: {
      native: 'మీరు ఏ స్టేషన్‌కు వెళ్తున్నారు?',
      phonetic: 'Mīru ē sṭēṣanku veḷtunnāru?',
      gloss: 'Which station are you travelling to?',
      word: { native: 'స్టేషన్', phonetic: 'sṭēṣan', gloss: 'station' },
    },
  },
  gujarati: {
    greet: {
      native: 'નમસ્તે, કૃપા કરીને તમારી ટિકિટ બતાવો.',
      phonetic: 'Namaste, kṛpā karīne tamārī ṭikiṭ batāvo.',
      gloss: 'Hello, please show your ticket.',
      word: { native: 'ટિકિટ', phonetic: 'ṭikiṭ', gloss: 'ticket' },
    },
    berth: {
      native: 'તમારું નામ અને બર્થ નંબર કહો.',
      phonetic: 'Tamāruṁ nām ane barth nambar kaho.',
      gloss: 'Please tell me your name and berth number.',
      word: { native: 'બર્થ', phonetic: 'barth', gloss: 'berth / seat' },
    },
    halt: {
      native: 'તમે કયા સ્ટેશને જવાના છો?',
      phonetic: 'Tame kayā sṭeshane javānā chho?',
      gloss: 'Which station are you heading to?',
      word: { native: 'સ્ટેશન', phonetic: 'sṭeshan', gloss: 'station' },
    },
  },
  punjabi: {
    greet: {
      native: 'ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ ਜੀ, ਕਿਰਪਾ ਕਰਕੇ ਆਪਣੀ ਟਿਕਟ ਦਿਖਾਓ।',
      phonetic: 'Sat sree akaal jee, kirpa karke aapni ṭikaṭ dikhao.',
      gloss: 'Hello, please show your ticket.',
      word: { native: 'ਟਿਕਟ', phonetic: 'ṭikaṭ', gloss: 'ticket' },
    },
    berth: {
      native: 'ਆਪਣਾ ਨਾਮ ਅਤੇ ਬਰਥ ਨੰਬਰ ਦੱਸੋ ਜੀ।',
      phonetic: 'Aapna naam ate barth nambar dasso jee.',
      gloss: 'Please tell me your name and berth number.',
      word: { native: 'ਬਰਥ', phonetic: 'barth', gloss: 'berth / seat' },
    },
    halt: {
      native: 'ਤੁਸੀਂ ਕਿਸ ਸਟੇਸ਼ਨ ’ਤੇ ਉਤਰੋਗੇ ਜੀ?',
      phonetic: 'Tuseen kis sṭeshan te utroge jee?',
      gloss: 'Which station will you get off at?',
      word: { native: 'ਸਟੇਸ਼ਨ', phonetic: 'sṭeshan', gloss: 'station' },
    },
  },
  odia: {
    greet: {
      native: 'ନମସ୍କାର, ଦୟାକରି ଆପଣଙ୍କ ଟିକେଟ ଦେଖାନ୍ତୁ।',
      phonetic: 'Namaskaar, dayaakari aapananka ṭikeṭ dekhantu.',
      gloss: 'Hello, please show your ticket.',
      word: { native: 'ଟିକେଟ', phonetic: 'ṭikeṭ', gloss: 'ticket' },
    },
    berth: {
      native: 'ଆପଣଙ୍କ ନାମ ଏବଂ ବର୍ଥ ନମ୍ବର କୁହନ୍ତୁ।',
      phonetic: 'Aapananka naama ebam barth nambar kuhantu.',
      gloss: 'Please tell me your name and berth number.',
      word: { native: 'ବର୍ଥ', phonetic: 'barth', gloss: 'berth / seat' },
    },
    halt: {
      native: 'ଆପଣ କେଉଁ ଷ୍ଟେସନ୍‌ରେ ଓହ୍ଲାଇବେ?',
      phonetic: 'Aapana keun sṭeshanre ohlaaibe?',
      gloss: 'Which station will you get off at?',
      word: { native: 'ଷ୍ଟେସନ୍', phonetic: 'sṭeshan', gloss: 'station' },
    },
  },
  hindi: {
    greet: {
      native: 'नमस्ते, कृपया अपना टिकट दिखाइए।',
      phonetic: 'Namaste, kṛpayā apnā ṭikaṭ dikhāiye.',
      gloss: 'Hello, please show your ticket.',
      word: { native: 'टिकट', phonetic: 'ṭikaṭ', gloss: 'ticket' },
    },
    berth: {
      native: 'अपना नाम और बर्थ नंबर बताइए।',
      phonetic: 'Apnā nām aur barth nambar batāiye.',
      gloss: 'Please tell me your name and berth number.',
      word: { native: 'बर्थ', phonetic: 'barth', gloss: 'berth / seat' },
    },
    halt: {
      native: 'आप किस स्टेशन तक जा रहे हैं?',
      phonetic: 'Āp kis sṭeshan tak jā rahe hain?',
      gloss: 'Which station are you travelling to?',
      word: { native: 'स्टेशन', phonetic: 'sṭeshan', gloss: 'station' },
    },
  },
};

const AJJI_TIFFIN_ASK_TEMPLATE: Record<LangKey, (dishNative: string) => { native: string; phonetic: string }> = {
  kannada: (d) => ({
    native: `ಬಿಸಿ ${d} ತಗೋ, ಮಗೂ!`,
    phonetic: 'Bisi ... tagō, magū!',
  }),
  tamil: (d) => ({
    native: `சூடான ${d} சாப்பிடு, கண்ணா!`,
    phonetic: 'Sūḍāna ... sāppiḍu, kaṇṇā!',
  }),
  marathi: (d) => ({
    native: `गरम ${d} खा रे, बाळा!`,
    phonetic: 'Garam ... khā re, bāḷā!',
  }),
  bengali: (d) => ({
    native: `গরম ${d} নাও, সোনা!`,
    phonetic: 'Gorom ... nao, shona!',
  }),
  malayalam: (d) => ({
    native: `ചൂടുള്ള ${d} കഴിക്കൂ, മോനേ!`,
    phonetic: 'Chūḍuḷḷa ... kaḻikkū, mōnē!',
  }),
  telugu: (d) => ({
    native: `వేడి ${d} తిను, నాన్నా!`,
    phonetic: 'Vēḍi ... tinu, nānnā!',
  }),
  gujarati: (d) => ({
    native: `ગરમ ${d} ખાઓ, દીકરા!`,
    phonetic: 'Garam ... khāo, dīkrā!',
  }),
  punjabi: (d) => ({
    native: `ਗਰਮ ${d} ਖਾਓ, ਪੁੱਤਰ!`,
    phonetic: 'Garam ... khāo, puttar!',
  }),
  odia: (d) => ({
    native: `ଗରମ ${d} ଖାଅ, ଧନ!`,
    phonetic: 'Garama ... khaa, dhana!',
  }),
  hindi: (d) => ({
    native: `गरम ${d} खा लो, बेटा!`,
    phonetic: 'Garam ... khā lo, bēṭā!',
  }),
};

/**
 * Returns an authentic IN-CHARACTER opener spoken BY the NPC when Live Chat opens.
 * Fixes the bug where the TTE opened by speaking the passenger line
 * "Excuse me, where is my seat?"!
 */
export function officerOpenerForRole(route: RoutePack, npcIdOrName: string): Phrase {
  const role = resolveNpcRole(npcIdOrName);
  const langKey = resolveLangKey(route);

  if (role === 'tte') {
    const line = TTE_GATE_OFFICER_PROMPTS[langKey].greet;
    return {
      id: `${route.id}-tte-opener`,
      act: 'greet',
      coach: 'PC',
      native: line.native,
      phonetic: line.phonetic,
      gloss: line.gloss,
      word: line.word,
      speaker: 'TTE',
    };
  }

  if (role === 'chai-wallah') {
    return {
      id: `${route.id}-chai-opener`,
      act: 'greet',
      coach: 'S2',
      native: route.hawkerCry.native,
      phonetic: route.hawkerCry.phonetic,
      gloss: route.hawkerCry.gloss,
      word: { native: route.hawkerCry.native.split(/[!\s,]+/)[0] || route.hawkerCry.native, phonetic: route.hawkerCry.phonetic.split(/[!\s,]+/)[0] || route.hawkerCry.phonetic, gloss: 'hot refreshment' },
      speaker: 'Chai Wallah',
    };
  }

  const base = phraseForRole(route, npcIdOrName);
  // If the matched phrase carries a genuine NPC reply line, avoid opening with a passenger request!
  if (role === 'ajji') {
    const dish = route.foods[0]?.native ?? route.haltSpecialty.native;
    const tpl = AJJI_TIFFIN_ASK_TEMPLATE[langKey](dish);
    return {
      id: `${route.id}-ajji-opener`,
      act: 'greet',
      coach: 'B2',
      native: tpl.native,
      phonetic: tpl.phonetic,
      gloss: 'Have some warm homemade tiffin from my steel dabba, dear!',
      word: { native: dish, phonetic: dish, gloss: 'homemade tiffin dish' },
      speaker: 'Ajji',
    };
  }

  return base;
}

/**
 * STRICT role-to-SpeechAct phrase selector.
 * Fixes the TTE-asking-about-coffee bug across all 10 routes.
 */
export function phraseForRole(route: RoutePack, npcIdOrName: string): Phrase {
  const role = resolveNpcRole(npcIdOrName);
  const ranked = rankPhrasesForRole(route, role);
  const clean = ranked.filter((p) => !isForbiddenForRole(role, p));
  return clean[0] ?? ranked[0] ?? route.phrases[0];
}

/**
 * Returns 4 role-appropriate domino choices (never coffee/order cards for TTE).
 */
export function choicesForRole(route: RoutePack, npcIdOrName: string): Phrase[] {
  const role = resolveNpcRole(npcIdOrName);
  const allowedActs = ROLE_ACTS[role];
  const ranked = rankPhrasesForRole(route, role);
  const safePool = ranked.filter((p) => !isForbiddenForRole(role, p));
  const pool = safePool.length >= 4 ? safePool : ranked;

  const picked: Phrase[] = [];
  const usedIds = new Set<string>();

  // Pass 1: try to cover distinct allowed speech acts first for variety.
  for (const act of allowedActs) {
    if (picked.length >= 4) break;
    const match = pool.find((p) => p.act === act && !usedIds.has(p.id));
    if (match) {
      picked.push(match);
      usedIds.add(match.id);
    }
  }

  // Pass 2: fill remaining slots from the highest-ranked safe phrases.
  for (const p of pool) {
    if (picked.length >= 4) break;
    if (!usedIds.has(p.id)) {
      picked.push(p);
      usedIds.add(p.id);
    }
  }

  return picked;
}

// ---------------------------------------------------------------------------
// Deterministic ordering helper
// ---------------------------------------------------------------------------

function rotateAndShuffle<T>(items: T[], seedStr: string): T[] {
  const copy = [...items];
  let seed = hashString(seedStr);
  for (let i = copy.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function firstPhraseForAct(
  route: RoutePack,
  act: SpeechAct,
  opts?: { role?: NpcRole; excludeIds?: Set<string>; preferRe?: RegExp },
): Phrase | undefined {
  const exclude = opts?.excludeIds;
  const role = opts?.role;
  const candidates = route.phrases.filter((p) => {
    if (p.act !== act) return false;
    if (exclude?.has(p.id)) return false;
    if (role && isForbiddenForRole(role, p)) return false;
    return true;
  });

  if (candidates.length === 0) return undefined;
  if (opts?.preferRe) {
    const preferred = candidates.find((p) => opts.preferRe!.test(phraseText(p)));
    if (preferred) return preferred;
  }
  return candidates[0];
}

// ---------------------------------------------------------------------------
// 1. Word-Patta Card Duel (College Card Squad — S2)
// ---------------------------------------------------------------------------

export interface CardDuelRound {
  roundNo: 1 | 2 | 3;
  promptEn: string;
  targetAct: SpeechAct;
  targetActLabel: string;
  cuePhrase: Phrase;
  targetPhrase: Phrase;
  /** 4 real route cards: 1 correct match + 3 smart distractors from other acts. */
  hand: Phrase[];
  /** Non-spoiling situational clue for Zero-Spoiler mode. */
  clueEn?: string;
  /** True when the UI should hide English badges/gloss until guessed or peeked. */
  hintHidden?: boolean;
}

export interface CardDuelData {
  title: string;
  subtitle: string;
  npcName: string;
  rounds: CardDuelRound[];
}

export function buildCardDuel(route: RoutePack): CardDuelData {
  const specs: Array<{ roundNo: 1 | 2 | 3; act: SpeechAct; promptEn: string; clueEn: string }> = [
    {
      roundNo: 1,
      act: 'greet',
      promptEn: 'Opening deal! Match the Squad’s welcome onto the felt.',
      clueEn: 'Listen for the warm hello / arrival line.',
    },
    {
      roundNo: 2,
      act: 'numbers',
      promptEn: 'Count the pot! Slam down the right counting line.',
      clueEn: 'Listen for a quantity, headcount, or rupee figure.',
    },
    {
      roundNo: 3,
      act: 'negotiate',
      promptEn: 'Final trick! Call your street-smart counter-offer.',
      clueEn: 'Listen for bargaining, lowering, or swapping terms.',
    },
  ];

  const rounds: CardDuelRound[] = specs.map((spec) => {
    // Winnability guarantee: the target phrase is always a real route
    // phrase whose act IS the announced targetAct, and it is always dealt
    // into the hand below. If a pack has no phrase for the spec act, the
    // trick retargets to an act the pack does have (label/prompt follow)
    // rather than announcing e.g. NUMBER with no number card in hand.
    let targetAct: SpeechAct = spec.act;
    let targetPhrase =
      firstPhraseForAct(route, spec.act, { role: 'card-squad' }) ??
      firstPhraseForAct(route, spec.act);
    if (!targetPhrase) {
      for (const act of [...ROLE_ACTS['card-squad'], 'thank', 'polite', 'order', 'ask-where', 'time'] as SpeechAct[]) {
        targetPhrase =
          firstPhraseForAct(route, act, { role: 'card-squad' }) ??
          firstPhraseForAct(route, act);
        if (targetPhrase) {
          targetAct = act;
          break;
        }
      }
    }
    targetPhrase ??= phraseForRole(route, 'card-squad');
    targetAct = targetPhrase.act;
    const retargeted = targetAct !== spec.act;

    const usedActs = new Set<SpeechAct>([targetAct]);
    const usedIds = new Set<string>([targetPhrase.id]);
    const distractors: Phrase[] = [];

    // Pick 3 smart distractors from distinct non-target speech acts.
    const distractorOrder: SpeechAct[] = [
      'ask-where',
      'time',
      'thank',
      'polite',
      'order',
      'numbers',
      'negotiate',
      'greet',
    ];
    for (const act of distractorOrder) {
      if (distractors.length >= 3) break;
      if (usedActs.has(act)) continue;
      const cand =
        firstPhraseForAct(route, act, { role: 'card-squad', excludeIds: usedIds }) ??
        firstPhraseForAct(route, act, { excludeIds: usedIds });
      if (cand) {
        distractors.push(cand);
        usedActs.add(act);
        usedIds.add(cand.id);
      }
    }

    // Fallback fill if a small template pack had fewer distinct acts.
    // Never a second target-act card: exactly one card wins the trick,
    // and ids stay unique so a tap resolves to exactly one card.
    for (const p of route.phrases) {
      if (distractors.length >= 3) break;
      if (p.act === targetAct) continue;
      if (!usedIds.has(p.id)) {
        distractors.push(p);
        usedIds.add(p.id);
      }
    }

    const hand = rotateAndShuffle([targetPhrase, ...distractors], `${route.id}-duel-${spec.roundNo}`);

    return {
      roundNo: spec.roundNo,
      promptEn: retargeted
        ? `Match the Squad’s ${ACT_LABELS[targetAct].toLowerCase()} line onto the felt.`
        : spec.promptEn,
      targetAct,
      targetActLabel: ACT_LABELS[targetAct],
      cuePhrase: targetPhrase,
      targetPhrase,
      hand,
      clueEn: retargeted ? `Listen for the ${ACT_LABELS[targetAct].toLowerCase()} line.` : spec.clueEn,
      hintHidden: true,
    };
  });

  return {
    title: 'Word-Patta Card Duel',
    subtitle: `${route.trainName} · S2 Sleeper Bay · 3 Tricks`,
    npcName: 'College Card Squad',
    rounds,
  };
}

// ---------------------------------------------------------------------------
// 2. Papers, Please 3-Gate TTE Checkpoint (TTE — PC)
// ---------------------------------------------------------------------------

export interface TteGate {
  gateNo: 1 | 2 | 3;
  id: 'greet' | 'berth' | 'halt';
  stampLabel: string;
  promptEn: string;
  targetAct: SpeechAct;
  ttePromptPhrase: Phrase;
  correctId: string;
  /** 3 real route options — strictly ticket/berth/polite/time (NO coffee!). */
  options: Phrase[];
}

export interface TteGatesData {
  title: string;
  trainNo: string;
  trainName: string;
  from: string;
  to: string;
  halt: string;
  npcName: string;
  gates: TteGate[];
}

export function buildTteGates(route: RoutePack): TteGatesData {
  const safeTtePool = route.phrases.filter((p) => !isForbiddenForRole('tte', p));
  const langKey = resolveLangKey(route);
  const officerLines = TTE_GATE_OFFICER_PROMPTS[langKey];

  const gateSpecs: Array<{
    gateNo: 1 | 2 | 3;
    id: 'greet' | 'berth' | 'halt';
    stampLabel: string;
    promptEn: string;
    act: SpeechAct;
    fallbackActs: SpeechAct[];
    distractorActs: SpeechAct[];
    officerLine: OfficerLine;
  }> = [
    {
      gateNo: 1,
      id: 'greet',
      stampLabel: 'GREETING CHECK',
      promptEn: 'Gate 1: Return the TTE’s greeting respectfully before showing your ticket.',
      act: 'greet',
      fallbackActs: ['thank', 'polite'],
      distractorActs: ['ask-where', 'time', 'thank', 'negotiate'],
      officerLine: officerLines.greet,
    },
    {
      gateNo: 2,
      id: 'berth',
      stampLabel: 'BERTH CHECK',
      promptEn: 'Gate 2: Reply to confirm or ask where your seat / berth is.',
      act: 'ask-where',
      fallbackActs: ['polite', 'time'],
      distractorActs: ['greet', 'time', 'thank', 'negotiate'],
      officerLine: officerLines.berth,
    },
    {
      gateNo: 3,
      id: 'halt',
      stampLabel: 'HALT & TIME',
      promptEn: `Gate 3: Ask about the arrival or halt timing near ${route.halt} / ${route.to}.`,
      act: 'time',
      fallbackActs: ['ask-where', 'polite'],
      distractorActs: ['greet', 'ask-where', 'thank', 'negotiate'],
      officerLine: officerLines.halt,
    },
  ];

  const gates: TteGate[] = gateSpecs.map((spec) => {
    let target =
      firstPhraseForAct(route, spec.act, { role: 'tte', preferRe: TTE_PREFERRED_RE }) ??
      firstPhraseForAct(route, spec.act, { role: 'tte' });

    if (!target) {
      for (const fb of spec.fallbackActs) {
        target = firstPhraseForAct(route, fb, { role: 'tte' });
        if (target) break;
      }
    }
    if (!target) {
      target = safeTtePool[0] ?? phraseForRole(route, 'tte');
    }

    const usedIds = new Set<string>([target.id]);
    const distractors: Phrase[] = [];

    for (const act of spec.distractorActs) {
      if (distractors.length >= 2) break;
      const cand = firstPhraseForAct(route, act, { role: 'tte', excludeIds: usedIds });
      if (cand) {
        distractors.push(cand);
        usedIds.add(cand.id);
      }
    }

    for (const p of safeTtePool) {
      if (distractors.length >= 2) break;
      if (!usedIds.has(p.id)) {
        distractors.push(p);
        usedIds.add(p.id);
      }
    }

    const options = rotateAndShuffle([target, ...distractors], `${route.id}-tte-${spec.gateNo}`);

    // Authentic TTE officer prompt — NEVER echoes the player's target answer script!
    const ttePromptPhrase: Phrase = {
      id: `${route.id}-tte-prompt-${spec.id}`,
      act: spec.act,
      coach: 'PC',
      native: spec.officerLine.native,
      phonetic: spec.officerLine.phonetic,
      gloss: spec.officerLine.gloss,
      word: spec.officerLine.word,
      speaker: 'TTE',
    };

    return {
      gateNo: spec.gateNo,
      id: spec.id,
      stampLabel: spec.stampLabel,
      promptEn: spec.promptEn,
      targetAct: spec.act,
      ttePromptPhrase,
      correctId: target.id,
      options,
    };
  });

  return {
    title: 'TTE Ticket Checkpoint',
    trainNo: route.trainNo,
    trainName: route.trainName,
    from: route.from,
    to: route.to,
    halt: route.halt,
    npcName: 'TTE',
    gates,
  };
}

// ---------------------------------------------------------------------------
// 3. Ajji's Ear-First Tiffin Feast (Ajji — B2)
// ---------------------------------------------------------------------------

export interface TiffinDishOption extends FoodItem {
  id: string;
  emoji: string;
  isCorrect: boolean;
}

export interface TiffinRound {
  roundNo: 1 | 2 | 3;
  targetFood: FoodItem;
  askNative: string;
  askPhonetic: string;
  askGloss: string;
  /** Optional non-price clue shown only when player asks for a hint or guesses. */
  clueEn?: string;
  hintHidden?: boolean;
  dishes: TiffinDishOption[];
  politeReply: Phrase;
}

export interface TiffinGameData {
  title: string;
  npcName: string;
  rounds: TiffinRound[];
}

function emojiForFood(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('coffee') || n.includes('kaapi') || n.includes('chai') || n.includes('tea')) {
    return '☕';
  }
  if (n.includes('lassi')) return '🥛';
  if (n.includes('vada') || n.includes('vadai') || n.includes('pakora') || n.includes('samosa')) {
    return '🥟';
  }
  if (n.includes('dose') || n.includes('dosa') || n.includes('roti') || n.includes('paratha') || n.includes('puri')) {
    return '🥞';
  }
  if (n.includes('pongal') || n.includes('rice') || n.includes('pohe') || n.includes('poha') || n.includes('upma')) {
    return '🍚';
  }
  if (n.includes('doi') || n.includes('curd') || n.includes('sweet') || n.includes('mishti') || n.includes('chikki')) {
    return '🍮';
  }
  if (n.includes('churmuri') || n.includes('sundal') || n.includes('jhalmuri') || n.includes('chaat')) {
    return '🥗';
  }
  return '🍱';
}

export function buildTiffinRound(route: RoutePack): TiffinGameData {
  const foods = route.foods.length > 0 ? route.foods : [{ name: 'Masala Chai', native: 'Chai', price: 20 }];
  const langKey = resolveLangKey(route);
  const thankPhrase =
    firstPhraseForAct(route, 'thank', { role: 'ajji' }) ??
    firstPhraseForAct(route, 'polite', { role: 'ajji' }) ??
    phraseForRole(route, 'ajji');

  const politePhrase =
    firstPhraseForAct(route, 'polite', { role: 'ajji' }) ??
    thankPhrase;

  const orderPhrase =
    firstPhraseForAct(route, 'order', { role: 'ajji' }) ??
    phraseForRole(route, 'ajji');

  const replies = [thankPhrase, politePhrase, orderPhrase];

  const rounds: TiffinRound[] = ([1, 2, 3] as const).map((roundNo, idx) => {
    const targetFood = foods[idx % foods.length];
    const dishes: TiffinDishOption[] = rotateAndShuffle(
      foods.slice(0, 4).map((f, fIdx) => ({
        ...f,
        id: `${route.id}-food-${roundNo}-${fIdx}`,
        emoji: emojiForFood(f.name),
        isCorrect: f.name === targetFood.name && f.native === targetFood.native,
      })),
      `${route.id}-tiffin-${roundNo}`,
    );

    const askTpl = AJJI_TIFFIN_ASK_TEMPLATE[langKey](targetFood.native);

    return {
      roundNo,
      targetFood,
      // Homemade steel dabba is love, NEVER a bill — zero ₹ prices anywhere!
      askNative: askTpl.native,
      askPhonetic: askTpl.phonetic,
      askGloss: 'Ajji opened her steel dabba with love — listen closely and pick the dish she offers!',
      clueEn: `Homemade treat: ${targetFood.name}`,
      hintHidden: true,
      dishes,
      politeReply: replies[idx % replies.length],
    };
  });

  return {
    title: "Ajji's Ear-First Tiffin Feast",
    npcName: 'Ajji',
    rounds,
  };
}

// ---------------------------------------------------------------------------
// 4. Chai Rush Order & Haggle Tray (Chai Wallah — AISLE)
// ---------------------------------------------------------------------------

export type SugarLevel = 'less' | 'normal';

export interface ChaiRushReply {
  id: string;
  labelEn: string;
  phrase: Phrase;
  isBargainWin: boolean;
  discount: number;
  /** Non-spoiling clue text shown only on reveal/peek in Zero-Spoiler mode. */
  clueEn?: string;
  /** True when the UI should hide English intent labels until picked. */
  hintHidden?: boolean;
}

export interface ChaiRushData {
  title: string;
  npcName: string;
  itemName: string;
  itemNative: string;
  cupOptions: readonly [1, 2, 3];
  sugarOptions: readonly SugarLevel[];
  basePricePerCup: number;
  discountAmount: number;
  hawkerCry: { native: string; phonetic: string; gloss: string };
  orderPhrase: Phrase;
  bargainTargetPhrase: Phrase;
  replies: ChaiRushReply[];
}

const CHAI_RE = /\b(chai|cha|tea)\b/i;
const COFFEE_RE = /coffee|kaapi/i;
const OTHER_DRINK_RE = /lassi|coconut water|juice|milk|soda|sharbat|buttermilk/i;

export function buildChaiRush(route: RoutePack): ChaiRushData {
  // Sell what the route actually pours, and name the game after it:
  // prefer a real chai/tea, then the route's coffee/kaapi, then any other
  // drink (lassi, coconut water) — never a solid snack under a chai title.
  // (Playtest defect: "2× Filter Coffee" haggled inside "Chai Rush".)
  const drink =
    route.foods.find((f) => CHAI_RE.test(f.name)) ??
    route.foods.find((f) => COFFEE_RE.test(f.name)) ??
    route.foods.find((f) => OTHER_DRINK_RE.test(f.name)) ??
    route.foods[0] ?? { name: 'Filter Chai', native: 'Chai', price: 20 };
  const isChai = CHAI_RE.test(drink.name);
  const title = isChai ? 'Chai Rush Haggle' : `${drink.name} Rush Haggle`;
  const npcName = isChai
    ? 'Chai Wallah'
    : COFFEE_RE.test(drink.name)
      ? 'Coffee Wallah'
      : 'Hawker';

  const basePricePerCup = Math.max(15, drink.price);
  const discountAmount = 10;

  const orderPhrase =
    firstPhraseForAct(route, 'order', { role: 'chai-wallah', preferRe: HAWKER_PREFERRED_RE }) ??
    firstPhraseForAct(route, 'order') ??
    phraseForRole(route, 'chai-wallah');

  const bargainTargetPhrase =
    firstPhraseForAct(route, 'negotiate', {
      excludeIds: new Set([orderPhrase.id]),
      preferRe: /much|reduce|less|discount|forty|fifteen|price|rupee/i,
    }) ??
    firstPhraseForAct(route, 'negotiate', { excludeIds: new Set([orderPhrase.id]) }) ??
    phraseForRole(route, 'chai-wallah');

  const numbersPhrase =
    firstPhraseForAct(route, 'numbers', {
      role: 'chai-wallah',
      excludeIds: new Set([orderPhrase.id, bargainTargetPhrase.id]),
    }) ??
    firstPhraseForAct(route, 'greet', {
      excludeIds: new Set([orderPhrase.id, bargainTargetPhrase.id]),
    }) ??
    orderPhrase;

  const rawReplies: ChaiRushReply[] = [
    {
      id: `${route.id}-chai-bargain`,
      labelEn: 'Speak this line',
      phrase: bargainTargetPhrase,
      isBargainWin: true,
      discount: discountAmount,
      clueEn: `Street-smart haggle (−₹${discountAmount}!)`,
      hintHidden: true,
    },
    {
      id: `${route.id}-chai-order`,
      labelEn: 'Speak this line',
      phrase: orderPhrase,
      isBargainWin: false,
      discount: 0,
      clueEn: 'Straight polite order (full price)',
      hintHidden: true,
    },
    {
      id: `${route.id}-chai-price`,
      labelEn: 'Speak this line',
      phrase: numbersPhrase,
      isBargainWin: false,
      discount: 0,
      clueEn: 'Check the rate before pouring',
      hintHidden: true,
    },
  ];

  return {
    title,
    npcName,
    itemName: drink.name,
    itemNative: drink.native,
    cupOptions: [1, 2, 3] as const,
    sugarOptions: ['less', 'normal'] as const,
    basePricePerCup,
    discountAmount,
    hawkerCry: route.hawkerCry,
    orderPhrase,
    bargainTargetPhrase,
    replies: rotateAndShuffle(rawReplies, `${route.id}-chai-replies`),
  };
}
