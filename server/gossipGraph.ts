// Swarna Vana: Apna Express — Persistent Gossip Graph & Hades Bungle-to-Subplot Engine.
//
// Pure, deterministic, session-scoped LRU state store (zero network calls, ₹0).
// Tracks per-session NPC kinship (Stranger → Acquaintance → Friend → Apna),
// Hades Gossip Badges minted from real acoustic/register slips or triumphs,
// cross-coach rumors so NPCs in OTHER coaches gossip about what you did 2 minutes
// ago, sealed Logbook words, Cliffhanger Telegrams, and compact event history.

import type {
  ApnaSnapshot,
  CliffhangerTelegram,
  CoachId,
  GossipBadge,
  GossipRumor,
  KinshipTier,
  LangCode,
  RhymeClashSlipPair,
} from '../shared/contracts.js';

const MAX_SESSIONS = 128;
const MAX_BADGES = 24;
const MAX_RUMORS = 18;
const MAX_TELEGRAMS = 16;
const MAX_HISTORY = 32;
const MAX_SEALED = 120;
const DEFAULT_KINSHIP = 12; // Board ticketless as a Stranger (< 25).

export interface SessionGossipState {
  sessionId: string;
  kinship: Record<string, number>;
  badges: GossipBadge[];
  activeRumors: GossipRumor[];
  sealedWords: string[];
  telegrams: CliffhangerTelegram[];
  eventHistory: string[];
}

export interface DetectedSlip {
  id: string;
  term: string;
  intended: string;
  badgeTitle: string;
  badgeIcon: string;
  story: string;
  rumorText: string;
  rumorTargetNpc: string;
  kind: 'acoustic' | 'register';
}

export interface GossipMutation {
  kinshipDelta: number;
  newBadge?: GossipBadge;
  newRumor?: string;
  sealedWord?: string;
  slip?: DetectedSlip;
  snapshot: ApnaSnapshot;
}

const sessions = new Map<string, SessionGossipState>();

function cleanSessionId(sessionId?: string): string {
  const s = (sessionId ?? 'default').trim().slice(0, 64);
  return s || 'default';
}

export type GossipLangCode = LangCode | 'as-IN';

export interface MemeBadgeRule {
  id: string;
  title: string;
  icon: string;
  story: string;
  rumorText: string;
  rumorTarget: string;
}

/** V5 — 12 Pan-India Meme Legend Gossip Badges keyed by canonical NPC name. */
export const MEME_BADGE_MAP: Readonly<Record<string, MemeBadgeRule>> = {
  Binod: {
    id: 'meme-binod-witness',
    title: 'Binod Witness',
    icon: '👀',
    story: 'Traded deadpan sleeper-coach observations with Binod by the tin trunk — now he nods like you see everything too.',
    rumorText: 'Binod quietly noted the newcomer actually caught the whole coach vibe in one line!',
    rumorTarget: 'Adda Dada',
  },
  'Babu Bhaiya': {
    id: 'meme-babu-chashma',
    title: "Babu's Chashma",
    icon: '👓',
    story: 'Survived a classic Babu Bhaiya steel-dabba misunderstanding without losing your cool — earned his spare chashma nod!',
    rumorText: 'Babu Bhaiya is waving his glasses telling B2 the traveler knows proper Bambaiya respect!',
    rumorTarget: 'Snack Aunty',
  },
  'Land Kara De': {
    id: 'meme-safe-landing',
    title: 'Safe Landing!',
    icon: '🪂',
    story: 'Talked down the world’s most panicked paratha-roll passenger before the train even hit the next curve.',
    rumorText: 'Land Kara De swears the newcomer brought him safely back to earth with one calm phrase!',
    rumorTarget: 'Sardarji',
  },
  'Jalebi Uncle': {
    id: 'meme-jalebi-fafda-fan',
    title: 'Jalebi-Fafda Fan',
    icon: '🥨',
    story: 'Won honorary breakfast-table membership with Jalebi Uncle — extra crunch, zero bill, maximum Gujarati warmth.',
    rumorText: 'Jalebi Uncle is offering everyone extra fafda in honor of the polite new traveler!',
    rumorTarget: 'Ajji',
  },
  'Adda Dada': {
    id: 'meme-adda-debater',
    title: 'Adda Debater',
    icon: '☝️',
    story: 'Held your own against Adda Dada’s raised-finger monsoon poetry debate — honorary jhola-bag respect unlocked.',
    rumorText: 'Adda Dada declared the newcomer worthy of an extra hour of pure literary train adda!',
    rumorTarget: 'Bengali Didi',
  },
  'Systumm Bhaiya': {
    id: 'meme-systumm-crash',
    title: 'Systumm Crash',
    icon: '🕶️',
    story: 'Broke through Systumm Bhaiya’s gold-shades swagger with pure linguistic aura — even his playlist paused!',
    rumorText: 'Word from D1: the newcomer just caused a full-blown "Systumm Crash" and earned instant bhaichara!',
    rumorTarget: 'Card Squad',
  },
  Nesamani: {
    id: 'meme-praying-nesamani',
    title: 'Praying for Nesamani',
    icon: '🔧',
    story: 'Kept a straight face while Contractor Nesamani rattled his wrench in full wide-eyed comedy panic!',
    rumorText: 'Whole coach update: the newcomer checked on Nesamani’s hard hat before anything else — true class!',
    rumorTarget: 'Head Cook',
  },
  'Brahmi Uncle': {
    id: 'meme-brahmi-approved',
    title: 'Brahmi Approved',
    icon: '🤨',
    story: 'Passed Brahmi Uncle’s legendary raised-eyebrow side-eye test over filter coffee without flinching!',
    rumorText: 'Rare sighting: Brahmi Uncle actually lowered one eyebrow and nodded at the newcomer!',
    rumorTarget: 'Tolly Buff',
  },
  'Mundu Hero': {
    id: 'meme-mundu-mass',
    title: 'Mundu Mass',
    icon: '🎬',
    story: 'Matched Mundu Hero’s slow-motion banana-chips entrance with cinema-grade Malayalam swag.',
    rumorText: 'Mundu Hero is retelling the newcomer’s dialogue like an interval block across D1!',
    rumorTarget: 'Chai Wallah',
  },
  'Peak Blr Techie': {
    id: 'meme-peak-blr-10x',
    title: 'Peak Bengaluru 10x',
    icon: '💻',
    story: 'Shipped a polite Kannada comeback faster than Silk Board traffic clears — Peak Bengaluru 10x certified!',
    rumorText: 'Peak Blr Techie just pushed a glowing train review: "10x Kannada kaliri speed, zero latency!"',
    rumorTarget: 'Charging Raja',
  },
  'Bihu Buddy': {
    id: 'meme-bihu-joy',
    title: 'Bihu Joy',
    icon: '🥁',
    story: 'Shared Assamese warmth over a bamboo mug with Bihu Buddy — gamosa welcome and rhythmic cheers!',
    rumorText: 'Bihu Buddy is tapping a joyful dhol beat down the aisle for the newest friend aboard!',
    rumorTarget: 'Ajji',
  },
  Chicha: {
    id: 'meme-lite-lelo-legend',
    title: 'Lite-Lelo Legend',
    icon: '☕',
    story: 'Matched Chicha’s unhurried Irani-chai composure — officially promoted to Hallu-Hallu royalty.',
    rumorText: 'Chicha leaned back with an Osmania biscuit and said, "Lite lelo, ye traveler apna hai!"',
    rumorTarget: 'TTE',
  },
};

export function canonicalNpcKey(npc: string): string {
  const raw = (npc ?? '').trim();
  const s = raw.toLowerCase();
  if (!s) return 'Passenger';
  // Match all 12 V5 Meme Legends BEFORE legacy keywords (e.g., 'adda', 'hero', 'chai', 'uncle').
  if (/meme_binod|\bbinod\b/.test(s)) return 'Binod';
  if (/meme_babubhaiya|babu\s*bhaiya|babubhaiya|baburao/.test(s)) return 'Babu Bhaiya';
  if (/meme_landkarade|land\s*kara\s*de|landkarade|paragliding/.test(s)) return 'Land Kara De';
  if (/meme_jalebifafda|jalebi[\s-]*fafda|jalebifafda|jalebi\s*uncle/.test(s)) return 'Jalebi Uncle';
  if (/meme_addadada|adda\s*(?:dada|\/?\s*debate)|addadada/.test(s)) return 'Adda Dada';
  if (/meme_systumm|\bsystumm\b|system\s*bhaiya/.test(s)) return 'Systumm Bhaiya';
  if (/meme_nesamani|\bnesamani\b|contractor\s*nesamani/.test(s)) return 'Nesamani';
  if (/meme_brahmi|\bbrahmi\b/.test(s)) return 'Brahmi Uncle';
  if (/meme_munduhero|mundu\s*hero|munduhero/.test(s)) return 'Mundu Hero';
  if (/meme_peakblr|peak\s*b(?:enga)?l(?:u)?r(?:u)?|peakblr/.test(s)) return 'Peak Blr Techie';
  if (/meme_bihu|\bbihu\b/.test(s)) return 'Bihu Buddy';
  if (/meme_chicha|\bchicha\b|hallu\s*hallu|lite\s*lelo/.test(s)) return 'Chicha';

  if (/ajji|grandma|grandmother|paati|dadi|nani|thamma|amma/.test(s)) return 'Ajji';
  if (/\btte\b|ticket|inspector|\btc\b|guard/.test(s)) return 'TTE';
  if (/card|squad|college|student|patta/.test(s)) return 'Card Squad';
  if (/chai|tea|coffee|wallah|hawker|vendor|stall/.test(s)) return 'Chai Wallah';
  if (/cook|chef|pantry|kitchen/.test(s)) return 'Head Cook';
  if (/sardar|lassi|punjab/.test(s)) return 'Sardarji';
  if (/tolly|cinema|movie|film|buff/.test(s)) return 'Tolly Buff';
  if (/bengali|didi|literary|poet|adda/.test(s)) return 'Bengali Didi';
  if (/snack|aunty|thepla|khaman|vada/.test(s)) return 'Snack Aunty';
  if (/charg|socket|raja|plug/.test(s)) return 'Charging Raja';
  if (/negotiat|berth|swap/.test(s)) return 'Berth Uncle';
  if (/selfie|reel|loudspeaker|phone/.test(s)) return 'Reels Uncle';
  return raw.slice(0, 48);
}

export function kinshipTier(score: number): KinshipTier {
  const s = clampScore(score);
  if (s >= 80) return 'Apna';
  if (s >= 55) return 'Friend';
  if (s >= 25) return 'Acquaintance';
  return 'Stranger';
}

function clampScore(n: number): number {
  if (!Number.isFinite(n)) return DEFAULT_KINSHIP;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function slugId(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'item';
}

function getOrCreateSession(sessionId?: string): SessionGossipState {
  const id = cleanSessionId(sessionId);
  const existing = sessions.get(id);
  if (existing) {
    // Refresh LRU recency.
    sessions.delete(id);
    sessions.set(id, existing);
    return existing;
  }
  const fresh: SessionGossipState = {
    sessionId: id,
    kinship: {},
    badges: [],
    activeRumors: [],
    sealedWords: [],
    telegrams: [],
    eventHistory: [],
  };
  sessions.set(id, fresh);
  if (sessions.size > MAX_SESSIONS) {
    const oldest = sessions.keys().next().value;
    if (oldest !== undefined) sessions.delete(oldest);
  }
  return fresh;
}

function ensureNpc(st: SessionGossipState, npc: string): string {
  const key = canonicalNpcKey(npc);
  if (st.kinship[key] === undefined) st.kinship[key] = DEFAULT_KINSHIP;
  return key;
}

function pickCrossCoachTarget(sourceNpc: string, preferred?: string): string {
  const src = canonicalNpcKey(sourceNpc);
  if (preferred && canonicalNpcKey(preferred) !== src) return canonicalNpcKey(preferred);
  const ring = ['Ajji', 'Card Squad', 'Head Cook', 'TTE', 'Chai Wallah', 'Bengali Didi'];
  const idx = ring.indexOf(src);
  if (idx >= 0) return ring[(idx + 1) % ring.length];
  return src === 'Ajji' ? 'Card Squad' : 'Ajji';
}

/* ------------------------------------------- Hades Bungle-to-Subplot Rules */

interface AcousticSlipRule {
  id: string;
  langs: GossipLangCode[] | '*';
  pattern: RegExp;
  term: string;
  intended: string;
  badgeTitle: string;
  badgeIcon: string;
  story: (sourceNpc: string) => string;
  rumorText: (sourceNpc: string) => string;
  rumorTarget: string;
}

const ACOUSTIC_SLIP_RULES: readonly AcousticSlipRule[] = [
  {
    id: 'kn-bekku-cat',
    langs: ['kn-IN'],
    pattern: /\b(bekku|bekk|ಬೆಕ್ಕು)\b/i,
    term: 'bekku (cat)',
    intended: 'bēku (want)',
    badgeTitle: 'Sleeper Cat-Smuggler',
    badgeIcon: '🐱',
    story: (src) => `Asked ${src} for "bekku" (cat) instead of "bēku" (want) — now the Pantry checks under every lower berth.`,
    rumorText: (src) => `Word from ${src}: a traveler tried ordering a live cat ("bekku") instead of "bēku"!`,
    rumorTarget: 'Head Cook',
  },
  {
    id: 'kn-naayi-dog',
    langs: ['kn-IN'],
    pattern: /\b(naayi|nayi|ನಾಯಿ)\b/i,
    term: 'naayi (dog)',
    intended: 'naale (tomorrow)',
    badgeTitle: 'Barking Timetable',
    badgeIcon: '🐕',
    story: (src) => `Mixed up "naale" (tomorrow) with "naayi" (dog) near ${src}; Card Squad is keeping score.`,
    rumorText: (src) => `${src} swears the newcomer said "naayi" (dog) when asking about tomorrow's arrival!`,
    rumorTarget: 'Card Squad',
  },
  {
    id: 'hi-kutta-some',
    langs: ['hi-IN', 'pa-IN'],
    pattern: /\b(kutta|kutte|कुत्ता|ਕੁੱਤਾ)\b/i,
    term: 'kutta (dog)',
    intended: 'kuch (some)',
    badgeTitle: 'Platform Bark-Order',
    badgeIcon: '🐶',
    story: (src) => `Slipped "kutta" instead of "kuch" with ${src} — half the sleeper bogie nearly spat out their chai.`,
    rumorText: (src) => `Tea-car gossip: someone told ${src} "kutta" instead of "kuch" and tried to play it cool!`,
    rumorTarget: 'Chai Wallah',
  },
  {
    id: 'hi-chabi-chai',
    langs: ['hi-IN'],
    pattern: /\b(chabi|chaabi|चाबी)\b/i,
    term: 'chabi (key)',
    intended: 'chai (tea)',
    badgeTitle: 'Pantry Locksmith',
    badgeIcon: '🔑',
    story: (src) => `Asked ${src} for a hot cup of "chabi" (key) instead of "chai" — TTE thinks you are unlocking the pantry.`,
    rumorText: (src) => `${src} says a passenger asked for "chabi" (key) instead of "chai" — lock the pantry box!`,
    rumorTarget: 'TTE',
  },
  {
    id: 'ta-paapam-milk',
    langs: ['ta-IN'],
    pattern: /\b(paapam|papam|பாவம்)\b/i,
    term: 'paapam (poor thing/sin)',
    intended: 'paal (milk)',
    badgeTitle: 'Dramatic Milkman',
    badgeIcon: '🥛',
    story: (src) => `Turned a milk request to ${src} into "paapam" — the whole bay gasped like a Kollywood interval.`,
    rumorText: (src) => `Heard from ${src}: someone asked for "paapam" (pity) instead of "paal" (milk)!`,
    rumorTarget: 'Ajji',
  },
  {
    id: 'ta-naai-naan',
    langs: ['ta-IN'],
    pattern: /\b(naai|நாய்)\b/i,
    term: 'naai (dog)',
    intended: 'naan (I)',
    badgeTitle: 'Bay-3 Comedian',
    badgeIcon: '🎭',
    story: (src) => `Said "naai" instead of "naan" while chatting with ${src} — instant standing ovation from the upper berth.`,
    rumorText: (src) => `${src} is still giggling about someone saying "naai" instead of "naan"!`,
    rumorTarget: 'Card Squad',
  },
  {
    id: 'mr-paan-water',
    langs: ['mr-IN'],
    pattern: /\b(paan|पान)\b/i,
    term: 'paan (betel leaf)',
    intended: 'paani (water)',
    badgeTitle: 'Paan-Shop Passenger',
    badgeIcon: '🍃',
    story: (src) => `Asked ${src} for "paan" when parched for "paani" — the coach assumes you brought a wedding band.`,
    rumorText: (src) => `${src} laughed: the traveler ordered "paan" instead of drinking water ("paani")!`,
    rumorTarget: 'Snack Aunty',
  },
  {
    id: 'bn-chata-tea',
    langs: ['bn-IN'],
    pattern: /\b(chata|chaata|ছাতা)\b/i,
    term: 'chata (umbrella)',
    intended: 'cha (tea)',
    badgeTitle: 'Monsoon Tea-Steward',
    badgeIcon: '☂️',
    story: (src) => `Requested "chata" (umbrella) instead of "cha" (tea) from ${src} inside a dry AC coach.`,
    rumorText: (src) => `B2 adda buzz from ${src}: someone asked for an umbrella ("chata") to sip with biscuits!`,
    rumorTarget: 'Bengali Didi',
  },
  {
    id: 'te-paamu-milk',
    langs: ['te-IN'],
    pattern: /\b(paamu|pamu|పాము)\b/i,
    term: 'paamu (snake)',
    intended: 'paalu (milk)',
    badgeTitle: 'Serpent Dairy Agent',
    badgeIcon: '🐍',
    story: (src) => `Confused "paamu" (snake) with "paalu" (milk) in front of ${src} — berth 14 climbed onto the upper bunk.`,
    rumorText: (src) => `Panic-comedy from ${src}: a passenger accidentally ordered "paamu" (snake) for morning coffee!`,
    rumorTarget: 'Tolly Buff',
  },
  {
    id: 'ml-puli-milk',
    langs: ['ml-IN'],
    pattern: /\b(puli|പുലി)\b/i,
    term: 'puli (tiger/tamarind)',
    intended: 'paal (milk)',
    badgeTitle: 'Malabar Tiger-Taster',
    badgeIcon: '🐅',
    story: (src) => `Mixed "puli" (tiger) into a chat with ${src} — Pantry Car is doubling the cardamom guard.`,
    rumorText: (src) => `${src} whispered that the ticketless traveler keeps asking for "puli"!`,
    rumorTarget: 'Head Cook',
  },
  {
    id: 'gu-vaagh-tea',
    langs: ['gu-IN'],
    pattern: /\b(vaagh|vagh|વાઘ)\b/i,
    term: 'vaagh (tiger)',
    intended: 'cha (tea)',
    badgeTitle: 'Gir Express Roarer',
    badgeIcon: '🦁',
    story: (src) => `Dropped "vaagh" (tiger) in conversation with ${src}; Snack Aunty offered extra thepla for bravery.`,
    rumorText: (src) => `Coach buzz from ${src}: someone mistook chai talk for a "vaagh" sighting!`,
    rumorTarget: 'Snack Aunty',
  },
  {
    id: 'od-bila-cat',
    langs: ['od-IN'],
    pattern: /\b(bila|bilai|ବିଲେଇ)\b/i,
    term: 'bilai (cat)',
    intended: 'bhala (good)',
    badgeTitle: 'Kalinga Cat-Caller',
    badgeIcon: '🐱',
    story: (src) => `Called out "bilai" (cat) near ${src} — the whole vestibule started hunting for whiskers.`,
    rumorText: (src) => `${src} says a traveler swore there is a cat ("bilai") hiding by the luggage rack!`,
    rumorTarget: 'Card Squad',
  },
];

const ELDER_OR_OFFICER_RE = /^(Ajji|TTE|Sardarji|Bengali Didi|Berth Uncle)$/i;
const CASUAL_SLANG_RE = /\b(machaa?|bro|dude|yaar|abey|oye|machi|boss)\b/i;

export function detectAcousticSlip(params: {
  playerText: string;
  lang: GossipLangCode;
  npc: string;
  customSlipPairs?: RhymeClashSlipPair[];
}): DetectedSlip | undefined {
  const text = (params.playerText ?? '').trim();
  if (!text) return undefined;
  const npcKey = canonicalNpcKey(params.npc);

  // 1) Caller-supplied clash slip pairs win (exact scene fidelity).
  if (params.customSlipPairs?.length) {
    const lower = text.toLowerCase();
    for (const pair of params.customSlipPairs) {
      const heard = pair.heard?.trim();
      if (!heard) continue;
      const escaped = heard.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`(?:^|[\\s,.;:!?'"(])${escaped}(?:$|[\\s,.;:!?'"\\)])`, 'i');
      if (re.test(lower) || lower === heard.toLowerCase()) {
        return {
          id: `slip-${slugId(pair.badgeTitle)}`,
          term: pair.heard,
          intended: pair.intended,
          badgeTitle: pair.badgeTitle,
          badgeIcon: pair.badgeIcon || '😅',
          story: `Said "${pair.heard}" instead of "${pair.intended}" to ${npcKey} — instant cross-coach legend.`,
          rumorText: pair.rumorText || `${npcKey} is telling everyone you mixed up "${pair.heard}" for "${pair.intended}"!`,
          rumorTargetNpc: pickCrossCoachTarget(npcKey),
          kind: 'acoustic',
        };
      }
    }
  }

  // 2) Built-in pan-India acoustic slip dictionary.
  for (const rule of ACOUSTIC_SLIP_RULES) {
    if (rule.langs !== '*' && !rule.langs.includes(params.lang)) continue;
    if (rule.pattern.test(text)) {
      return {
        id: rule.id,
        term: rule.term,
        intended: rule.intended,
        badgeTitle: rule.badgeTitle,
        badgeIcon: rule.badgeIcon,
        story: rule.story(npcKey),
        rumorText: rule.rumorText(npcKey),
        rumorTargetNpc: pickCrossCoachTarget(npcKey, rule.rumorTarget),
        kind: 'acoustic',
      };
    }
  }

  // 3) Casual slang to elder / officer → City-Rascal subplot.
  if (ELDER_OR_OFFICER_RE.test(npcKey) && CASUAL_SLANG_RE.test(text)) {
    const match = text.match(CASUAL_SLANG_RE)?.[0] ?? 'bro';
    return {
      id: 'city-rascal',
      term: match,
      intended: 'ji / avare / sir / ajji (respectful address)',
      badgeTitle: 'City-Rascal',
      badgeIcon: '😎',
      story: `Called ${npcKey} "${match}" with full confidence — dubbed "City-Rascal" until you out-wit Card Squad.`,
      rumorText: `${npcKey} dubbed the newcomer "City-Rascal" after getting called "${match}"!`,
      rumorTargetNpc: pickCrossCoachTarget(npcKey, 'Card Squad'),
      kind: 'register',
    };
  }

  return undefined;
}

/* ------------------------------------------------------ State Mutators */

function mintBadge(
  st: SessionGossipState,
  candidate: Omit<GossipBadge, 'earnedAt'>,
): GossipBadge | undefined {
  if (st.badges.some((b) => b.id === candidate.id)) return undefined;
  const badge: GossipBadge = { ...candidate, earnedAt: Date.now() };
  st.badges.unshift(badge);
  if (st.badges.length > MAX_BADGES) st.badges.length = MAX_BADGES;
  return badge;
}

function pushRumor(
  st: SessionGossipState,
  params: { text: string; sourceNpc: string; targetNpc?: string },
): GossipRumor {
  const src = canonicalNpcKey(params.sourceNpc);
  const tgt = pickCrossCoachTarget(src, params.targetNpc);
  const id = `rumor-${slugId(src)}-${slugId(params.text.slice(0, 36))}`;
  const existing = st.activeRumors.find((r) => r.id === id);
  if (existing) {
    existing.solved = false;
    return existing;
  }
  const rumor: GossipRumor = {
    id,
    text: params.text.slice(0, 220),
    sourceNpc: src,
    targetNpc: tgt,
    solved: false,
  };
  st.activeRumors.unshift(rumor);
  if (st.activeRumors.length > MAX_RUMORS) st.activeRumors.length = MAX_RUMORS;
  return rumor;
}

function pushHistory(st: SessionGossipState, line: string): void {
  const clean = line.replace(/\s+/g, ' ').trim().slice(0, 160);
  if (!clean) return;
  st.eventHistory.unshift(clean);
  if (st.eventHistory.length > MAX_HISTORY) st.eventHistory.length = MAX_HISTORY;
}

function sealWord(st: SessionGossipState, word?: string): string | undefined {
  const clean = (word ?? '').trim();
  if (!clean) return undefined;
  if (st.sealedWords.some((w) => w.toLowerCase() === clean.toLowerCase())) return undefined;
  st.sealedWords.unshift(clean.slice(0, 64));
  if (st.sealedWords.length > MAX_SEALED) st.sealedWords.length = MAX_SEALED;
  return clean.slice(0, 64);
}

function bumpKinship(st: SessionGossipState, npc: string, delta: number): number {
  const key = ensureNpc(st, npc);
  const next = clampScore(st.kinship[key] + delta);
  st.kinship[key] = next;
  return next;
}

export function evaluateAndRecordTurn(params: {
  sessionId?: string;
  lang: GossipLangCode;
  coach: CoachId;
  npc: string;
  playerText: string;
  intent: string;
  politeness: number;
  usedClippedWord?: string;
}): GossipMutation {
  const st = getOrCreateSession(params.sessionId);
  const npcKey = ensureNpc(st, params.npc);
  const slip = detectAcousticSlip({
    playerText: params.playerText,
    lang: params.lang,
    npc: npcKey,
  });

  let delta = 0;
  let newBadge: GossipBadge | undefined;
  let newRumor: string | undefined;
  let sealedWord: string | undefined;

  if (params.usedClippedWord) {
    sealedWord = sealWord(st, params.usedClippedWord);
    if (sealedWord) {
      delta += 10;
      pushHistory(st, `Sealed "${sealedWord}" live with ${npcKey} (${params.coach}).`);
      const rumor = pushRumor(st, {
        sourceNpc: npcKey,
        text: `${npcKey} is bragging that the stranger just landed "${sealedWord}" naturally!`,
      });
      newRumor = rumor.text;
    } else {
      delta += 4;
    }
  } else if (params.playerText.trim().length > 0) {
    delta += params.politeness >= 0.8 ? 7 : params.politeness >= 0.5 ? 4 : 1;
  }

  if (slip) {
    // Hades law: slips are hilarious subplots, not cruel failure!
    delta += slip.kind === 'register' ? -3 : -2;
    const badge = mintBadge(st, {
      id: slip.id,
      title: slip.badgeTitle,
      icon: slip.badgeIcon,
      story: slip.story,
      triggeredBy: `${npcKey}: "${params.playerText.slice(0, 60)}"`,
    });
    if (badge) newBadge = badge;
    const rumor = pushRumor(st, {
      sourceNpc: npcKey,
      targetNpc: slip.rumorTargetNpc,
      text: slip.rumorText,
    });
    newRumor = rumor.text;
    pushHistory(st, `Bungle subplot with ${npcKey}: ${slip.badgeTitle} (${slip.term}).`);
  }

  // V5 Meme Legend encounter badge (takes priority over generic 'Chai Diplomat').
  const memeRule = MEME_BADGE_MAP[npcKey];
  if (!slip && !newBadge && memeRule && params.playerText.trim().length > 0) {
    const memeBadge = mintBadge(st, {
      id: memeRule.id,
      title: memeRule.title,
      icon: memeRule.icon,
      story: memeRule.story,
      triggeredBy: `${npcKey} (${params.coach})`,
    });
    if (memeBadge) {
      newBadge = memeBadge;
      const r = pushRumor(st, {
        sourceNpc: npcKey,
        targetNpc: memeRule.rumorTarget,
        text: memeRule.rumorText,
      });
      newRumor ??= r.text;
      pushHistory(st, `Meme Legend badge earned with ${npcKey}: ${memeRule.title}.`);
    }
  }

  // Triumph badges (only if no slip or meme badge claimed this turn slot).
  if (!slip && !newBadge && params.politeness >= 0.85 && ['negotiate', 'order', 'polite', 'thank'].includes(params.intent)) {
    const chaiBadge = mintBadge(st, {
      id: 'chai-diplomat',
      title: 'Chai Diplomat',
      icon: '☕',
      story: `Won over ${npcKey} with pure warmth and respectful train-speak in coach ${params.coach}.`,
      triggeredBy: `${npcKey} (${params.coach})`,
    });
    if (chaiBadge && !newBadge) {
      newBadge = chaiBadge;
      const r = pushRumor(st, {
        sourceNpc: npcKey,
        text: `${npcKey} says the new traveler is a real "Chai Diplomat" — even the picky elders smiled!`,
      });
      newRumor ??= r.text;
    }
  }

  if (!newBadge && st.sealedWords.length >= 3) {
    const snap = mintBadge(st, {
      id: 'epiphany-snap',
      title: 'Epiphany Snap',
      icon: '✨',
      story: `Decoded and deployed ${st.sealedWords.length} live words across the express without dictionary spoilers.`,
      triggeredBy: `Sealed ${st.sealedWords.slice(0, 3).join(', ')}`,
    });
    if (snap) newBadge = snap;
  }

  const nextScore = bumpKinship(st, npcKey, delta);
  if (nextScore >= 80 && !newBadge) {
    const apnaBadge = mintBadge(st, {
      id: `apna-${slugId(npcKey)}`,
      title: 'Apna of the Bogie',
      icon: '💛',
      story: `${npcKey} stopped treating you like a stranger — you are family ("Apna") on this express now.`,
      triggeredBy: `${npcKey} reached ${nextScore}/100 kinship`,
    });
    if (apnaBadge) {
      newBadge = apnaBadge;
      const r = pushRumor(st, {
        sourceNpc: npcKey,
        text: `Train news: ${npcKey} officially treats the newcomer as Apna — share the tiffin!`,
      });
      newRumor ??= r.text;
    }
  }

  return {
    kinshipDelta: delta,
    ...(newBadge ? { newBadge } : {}),
    ...(newRumor ? { newRumor } : {}),
    ...(sealedWord ? { sealedWord } : {}),
    ...(slip ? { slip } : {}),
    snapshot: getApnaSnapshot(st.sessionId),
  };
}

export function recordRhymeClashOutcome(params: {
  sessionId?: string;
  lang: GossipLangCode;
  coach: CoachId;
  npc: string;
  playerText: string;
  acceptedTerms: string[];
  mode: 'voice' | 'type' | 'bluff';
  hintStripped?: boolean;
  register: 'respect' | 'adda' | 'jugaad' | 'blunt';
  hookMatch: number;
  slipDetected: boolean;
  slip?: DetectedSlip;
}): GossipMutation & { passed: boolean; chorusEvent: 'cheer' | 'laugh' | 'gasp' | 'snap' | 'none' } {
  const st = getOrCreateSession(params.sessionId);
  const npcKey = ensureNpc(st, params.npc);

  const isBluff = params.mode === 'bluff' || params.register === 'jugaad';
  const passed = !params.slipDetected && (params.hookMatch >= 0.55 || isBluff);

  let delta = 0;
  let newBadge: GossipBadge | undefined;
  let newRumor: string | undefined;
  let sealedWord: string | undefined;
  let chorusEvent: 'cheer' | 'laugh' | 'gasp' | 'snap' | 'none' = 'none';

  if (params.slipDetected) {
    delta = -3;
    chorusEvent = 'gasp';
    const title = params.slip?.badgeTitle ?? 'Rhyme-Track Rambler';
    const badge = mintBadge(st, {
      id: params.slip?.id ?? `slip-${slugId(npcKey)}-clash`,
      title,
      icon: params.slip?.badgeIcon ?? '😅',
      story: params.slip?.story ?? `Improvised a wild slip in front of ${npcKey} during a Rhyme Clash — the bogie loved the drama.`,
      triggeredBy: `${npcKey} Rhyme Clash`,
    });
    if (badge) newBadge = badge;
    const rumor = pushRumor(st, {
      sourceNpc: npcKey,
      targetNpc: params.slip?.rumorTargetNpc,
      text: params.slip?.rumorText ?? `${npcKey} says the Rhyme Clash turned into pure comedy in ${params.coach}!`,
    });
    newRumor = rumor.text;
    pushHistory(st, `Rhyme Clash slip vs ${npcKey}: ${title}.`);
  } else if (passed && isBluff && params.hookMatch < 0.55) {
    delta = 7;
    chorusEvent = 'laugh';
    const badge = mintBadge(st, {
      id: 'smooth-bluff',
      title: 'Smooth Bluff',
      icon: '🃏',
      story: `Dodged a blank against ${npcKey} with a cheeky jugaad bluff — zero stalls, full swag.`,
      triggeredBy: `${npcKey} Rhyme Clash (${params.coach})`,
    });
    if (badge) newBadge = badge;
    const rumor = pushRumor(st, {
      sourceNpc: npcKey,
      text: `${npcKey} cannot believe the newcomer bluffed out of a Rhyme Clash in ${params.coach} and got laughs!`,
    });
    newRumor = rumor.text;
    pushHistory(st, `Pulled off a Smooth Bluff against ${npcKey}.`);
  } else if (passed) {
    delta = params.hintStripped ? 18 : 12;
    chorusEvent = params.hintStripped ? 'snap' : 'cheer';
    const matchedTerm = params.acceptedTerms.find((t) =>
      t.trim() && params.playerText.toLowerCase().includes(t.trim().toLowerCase()),
    ) ?? params.acceptedTerms[0];
    if (matchedTerm) sealedWord = sealWord(st, matchedTerm);
    const memeRule = MEME_BADGE_MAP[npcKey];
    const badge = memeRule
      ? mintBadge(st, {
          id: memeRule.id,
          title: memeRule.title,
          icon: memeRule.icon,
          story: memeRule.story,
          triggeredBy: `${npcKey} (${params.mode})`,
        }) ?? mintBadge(st, {
          id: params.hintStripped ? 'rhyme-boss' : 'adda-spark',
          title: params.hintStripped ? 'Rhyme Boss' : 'Adda Spark',
          icon: params.hintStripped ? '🎤' : '🎶',
          story: params.hintStripped
            ? `Nailed an un-hinted Rhyme Clash against ${npcKey} in ${params.coach} — the whole bogie erupted in wah-wah!`
            : `Landed a crisp couplet hook with ${npcKey} in ${params.coach}.`,
          triggeredBy: `${npcKey} (${params.mode})`,
        })
      : mintBadge(st, {
          id: params.hintStripped ? 'rhyme-boss' : 'adda-spark',
          title: params.hintStripped ? 'Rhyme Boss' : 'Adda Spark',
          icon: params.hintStripped ? '🎤' : '🎶',
          story: params.hintStripped
            ? `Nailed an un-hinted Rhyme Clash against ${npcKey} in ${params.coach} — the whole bogie erupted in wah-wah!`
            : `Landed a crisp couplet hook with ${npcKey} in ${params.coach}.`,
          triggeredBy: `${npcKey} (${params.mode})`,
        });
    if (badge) newBadge = badge;
    const rumor = pushRumor(st, {
      sourceNpc: npcKey,
      ...(memeRule ? { targetNpc: memeRule.rumorTarget } : {}),
      text: memeRule && badge?.id === memeRule.id
        ? memeRule.rumorText
        : params.hintStripped
          ? `WAH-WAH! ${npcKey} says the stranger crushed an un-hinted Rhyme Clash in ${params.coach}!`
          : `${npcKey} is humming the comeback you just dropped in ${params.coach}.`,
    });
    newRumor = rumor.text;
    pushHistory(st, `Won Rhyme Clash vs ${npcKey}${params.hintStripped ? ' (un-hinted!)' : ''}.`);
  } else {
    delta = 1;
    chorusEvent = 'laugh';
    pushHistory(st, `Warm rematch offered by ${npcKey} in ${params.coach}.`);
  }

  const nextScore = bumpKinship(st, npcKey, delta);
  if (nextScore >= 80 && !newBadge) {
    const apnaBadge = mintBadge(st, {
      id: `apna-${slugId(npcKey)}`,
      title: 'Apna of the Bogie',
      icon: '💛',
      story: `${npcKey} officially calls you Apna after that ${params.coach} banter!`,
      triggeredBy: `${npcKey} reached ${nextScore}/100`,
    });
    if (apnaBadge) newBadge = apnaBadge;
  }

  return {
    passed,
    chorusEvent,
    kinshipDelta: delta,
    ...(newBadge ? { newBadge } : {}),
    ...(newRumor ? { newRumor } : {}),
    ...(sealedWord ? { sealedWord } : {}),
    ...(params.slip ? { slip: params.slip } : {}),
    snapshot: getApnaSnapshot(st.sessionId),
  };
}

export function recordTelegram(
  sessionId: string | undefined,
  telegram: CliffhangerTelegram,
  rumorText?: string,
): ApnaSnapshot {
  const st = getOrCreateSession(sessionId);
  if (!st.telegrams.some((t) => t.id === telegram.id)) {
    st.telegrams.unshift({
      ...telegram,
      createdAt: telegram.createdAt ?? Date.now(),
    });
    if (st.telegrams.length > MAX_TELEGRAMS) st.telegrams.length = MAX_TELEGRAMS;
  }
  if (rumorText?.trim()) {
    pushRumor(st, {
      sourceNpc: 'Station Telegraph',
      targetNpc: telegram.targetCoach === 'PC' ? 'Head Cook' : telegram.targetCoach === 'S2' ? 'Card Squad' : 'Ajji',
      text: rumorText.trim(),
    });
  }
  pushHistory(st, `Telegram at ${telegram.station}: ${telegram.headline}`);
  return getApnaSnapshot(st.sessionId);
}

export function gossipPromptSummary(sessionId: string | undefined, npc: string): string {
  const st = getOrCreateSession(sessionId);
  const npcKey = ensureNpc(st, npc);
  const score = st.kinship[npcKey] ?? DEFAULT_KINSHIP;
  const tier = kinshipTier(score);

  const lines: string[] = [
    `APNA KINSHIP with ${npcKey}: ${score}/100 (${tier}).`,
  ];
  const targetedRumors = st.activeRumors.filter((r) => !r.solved && r.targetNpc === npcKey).slice(0, 2);
  const otherRumors = st.activeRumors.filter((r) => !r.solved && r.targetNpc !== npcKey && r.sourceNpc !== npcKey).slice(0, 1);
  const rumorsToMention = [...targetedRumors, ...otherRumors].slice(0, 2);
  if (rumorsToMention.length) {
    lines.push(`TRAIN GOSSIP you overheard (tease or react naturally!): ${rumorsToMention.map((r) => r.text).join(' | ')}`);
  }
  if (st.badges.length) {
    lines.push(`PLAYER GOSSIP BADGES: ${st.badges.slice(0, 3).map((b) => `${b.title}`).join(', ')}.`);
  }
  if (st.sealedWords.length) {
    lines.push(`PLAYER ALREADY SEALED (${st.sealedWords.length}): ${st.sealedWords.slice(0, 5).join(', ')}.`);
  }
  return lines.join('\n').slice(0, 520);
}

export function getApnaSnapshot(sessionId?: string): ApnaSnapshot {
  const st = getOrCreateSession(sessionId);
  const tiers: Record<string, KinshipTier> = {};
  for (const [npc, score] of Object.entries(st.kinship)) {
    tiers[npc] = kinshipTier(score);
  }
  return {
    sessionId: st.sessionId,
    kinship: { ...st.kinship },
    tiers,
    badges: st.badges.map((b) => ({ ...b })),
    activeRumors: st.activeRumors.map((r) => ({ ...r })),
    sealedWords: [...st.sealedWords],
    telegrams: st.telegrams.map((t) => ({ ...t })),
    eventHistory: [...st.eventHistory],
  };
}

export function mintMemeBadge(
  sessionId: string | undefined,
  npc: string,
  triggerNote?: string,
): GossipMutation | undefined {
  const npcKey = canonicalNpcKey(npc);
  const memeRule = MEME_BADGE_MAP[npcKey];
  if (!memeRule) return undefined;
  const st = getOrCreateSession(sessionId);
  ensureNpc(st, npcKey);
  const badge = mintBadge(st, {
    id: memeRule.id,
    title: memeRule.title,
    icon: memeRule.icon,
    story: memeRule.story,
    triggeredBy: (triggerNote ?? `${npcKey} Meme Encounter`).slice(0, 80),
  });
  let newRumor: string | undefined;
  if (badge) {
    const r = pushRumor(st, {
      sourceNpc: npcKey,
      targetNpc: memeRule.rumorTarget,
      text: memeRule.rumorText,
    });
    newRumor = r.text;
    pushHistory(st, `Meme Legend badge earned with ${npcKey}: ${memeRule.title}.`);
  }
  const delta = badge ? 10 : 4;
  bumpKinship(st, npcKey, delta);
  return {
    kinshipDelta: delta,
    ...(badge ? { newBadge: badge } : {}),
    ...(newRumor ? { newRumor } : {}),
    snapshot: getApnaSnapshot(st.sessionId),
  };
}

export function resetGossipForTests(): void {
  sessions.clear();
}
