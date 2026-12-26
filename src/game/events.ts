// Events — hawker / TTE / platform-halt / coach-dilemma / ambient systems.
//
// Pure logic only: no DOM, no audio, no storage, no mutation of inputs.
// The UI/state lanes own rendering, wallet debits, inventory removal and
// stamp persistence; these functions only decide outcomes and hand back
// everything needed to present them.
//
// Zero-guilt law (MASTER_PLAN §7): a miss is never a punishment. Every
// outcome carries `warmth` on a 0..1 scale with a friendly floor, plus a
// `warmthLine` the NPC can say in character. `success:false` is an internal
// signal for quest bookkeeping — it is never surfaced to the player as a
// failure, fine, or lost progress.

import type {
  CoachId,
  Phrase,
  PlayerState,
  RoutePack,
  SpeechAct,
  WordClip,
} from '../../shared/contracts';

/** Warmth is always in [WARMTH_FLOOR, 1] — nobody on this train is cold to you. */
export const WARMTH_FLOOR = 0.4;

const clampWarmth = (w: number): number =>
  Math.min(1, Math.max(WARMTH_FLOOR, w));

/** Case/diacritic/space-insensitive comparison key for names and words. */
const norm = (s: string): string =>
  s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');

/** Whole rupees, never negative, never NaN — prices come from route packs. */
const rupees = (n: number): number =>
  Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;

// ---------------------------------------------------------------------------
// Hawker — Stamp 1: Hawker Fluency (order + bargain)
// ---------------------------------------------------------------------------

/** Friendly bargaining: a flat ₹5 off per item… */
export const HAWKER_DISCOUNT_PER_ITEM = 5;
/** …but the hawker never goes below 70% of the basket. That is his floor. */
export const HAWKER_FLOOR_RATIO = 0.7;

export interface HawkerLine {
  /** Food name as written in route.foods (canonical, not the player's typing). */
  name: string;
  native: string;
  qty: number;
  unitPrice: number;
  /** qty * unitPrice, before any negotiation discount. Lines sum to subtotal. */
  lineTotal: number;
}

export interface HawkerOrderResult {
  /** What the player actually pays, after negotiation. */
  total: number;
  /** Basket value before negotiation. */
  subtotal: number;
  /** Rupees saved by negotiating (0 when not negotiated). */
  discount: number;
  /** Lowest total the hawker would ever accept for this basket. */
  floor: number;
  lines: HawkerLine[];
  /** Canonical names bought, one entry per unit — ready for inventory/gifts. */
  items: string[];
  /** Player-typed items the hawker does not carry (echoed back, zero guilt). */
  unknownItems: string[];
  negotiated: boolean;
  /** True only when every requested item was understood and served. */
  success: boolean;
  /** Stamp 1 needs a clean order *and* a bargain. */
  stampEligible: boolean;
  warmth: number;
  warmthLine: string;
}

const matchFood = (route: RoutePack, typed: string) => {
  const key = norm(typed);
  if (!key) return undefined;
  const exact = route.foods.find(
    (f) => norm(f.name) === key || norm(f.native) === key,
  );
  if (exact) return exact;
  // Typed orders are forgiving: "chai" finds the one chai on the tray.
  // Only when unambiguous — guessing between two foods helps nobody.
  const partial = route.foods.filter(
    (f) => norm(f.name).includes(key) || key.includes(norm(f.name)),
  );
  return partial.length === 1 ? partial[0] : undefined;
};

/**
 * Price a hawker order from route.foods.
 * Items may repeat (qty aggregates, first-mention order preserved) and may
 * be typed as the English name or the native name, any case.
 * Unknown items never block the known ones — the hawker serves what he has
 * and gently names what he doesn't. An empty order is a friendly no-sale.
 */
export function hawkerOrder(
  route: RoutePack,
  items: string[],
  negotiated: boolean,
): HawkerOrderResult {
  const lines: HawkerLine[] = [];
  const byName = new Map<string, HawkerLine>();
  const bought: string[] = [];
  const unknownItems: string[] = [];

  for (const typed of items) {
    const food = matchFood(route, typed);
    if (!food) {
      if (typed.trim()) unknownItems.push(typed.trim());
      continue;
    }
    bought.push(food.name);
    const existing = byName.get(food.name);
    if (existing) {
      existing.qty += 1;
      existing.lineTotal = existing.qty * existing.unitPrice;
    } else {
      const unitPrice = rupees(food.price);
      const line: HawkerLine = {
        name: food.name,
        native: food.native,
        qty: 1,
        unitPrice,
        lineTotal: unitPrice,
      };
      byName.set(food.name, line);
      lines.push(line);
    }
  }

  const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
  const floor = Math.ceil(subtotal * HAWKER_FLOOR_RATIO);
  const discount = negotiated
    ? Math.min(HAWKER_DISCOUNT_PER_ITEM * bought.length, subtotal - floor)
    : 0;
  const total = subtotal - discount;
  const success = lines.length > 0 && unknownItems.length === 0;

  const warmthLine =
    lines.length === 0
      ? 'No hurry, no hurry — the tray will come round again. Smell first, decide later!'
      : unknownItems.length > 0
        ? `That one I don't carry, friend — but look what I do have. Try it, you'll thank me.`
        : negotiated
          ? 'Ha! You bargain like family. For you, this price — only because your smile is honest.'
          : 'Fresh and hot, just for you. Eat slowly, the journey is long and kind.';

  return {
    total,
    subtotal,
    discount,
    floor,
    lines,
    items: bought,
    unknownItems,
    negotiated,
    success,
    stampEligible: success && negotiated,
    warmth: clampWarmth(
      0.55 + (success ? 0.2 : 0) + (negotiated && lines.length > 0 ? 0.15 : 0),
    ),
    warmthLine,
  };
}

// ---------------------------------------------------------------------------
// TTE check — Stamp 3 (one of two paths; the other is the platform halt)
// ---------------------------------------------------------------------------

export type TteVerdict = 'stamp-earned' | 'almost' | 'gentle-prompt';
export type TteReason =
  | 'polite-act'
  | 'thank-act'
  | 'clipped-word'
  | 'mastered-word'
  | 'wrong-act'
  | 'no-phrase';

/** Only the clipped-word record is read; a full PlayerState satisfies this. */
export type TteState = Pick<PlayerState, 'clipped'>;

export interface TteCheckResult {
  verdict: TteVerdict;
  /**
   * Stamp eligibility: a polite/thank speech act, OR any phrase that uses a
   * word the player has already clipped from overheard gossip.
   */
  stampEligible: boolean;
  /** Alias of stampEligible, for callers that speak in success terms. */
  success: boolean;
  reason: TteReason;
  act: SpeechAct | null;
  usedClippedWord: boolean;
  usedMasteredWord: boolean;
  /**
   * Zero-guilt coaching: when the check doesn't stamp yet, this is the word
   * to clip onto the player's ticket so the next try is easier.
   * Null when there is nothing to teach (already stamped / no phrase used).
   */
  clipSuggestion: WordClip | null;
  warmth: number;
  warmthLine: string;
}

/**
 * Did this phrase use a clipped word? Clipped records may be keyed by phrase
 * id, native word, or phonetic — all three are honoured, as are the stored
 * clip values themselves.
 */
const clippedUse = (
  state: TteState,
  phrase: Phrase,
): { used: boolean; mastered: boolean } => {
  const clipped = state?.clipped ?? {};
  const wanted = new Set(
    [phrase.id, phrase.word.native, phrase.word.phonetic].map(norm),
  );
  let used = false;
  let mastered = false;
  for (const [key, clip] of Object.entries(clipped)) {
    const hit =
      wanted.has(norm(key)) ||
      wanted.has(norm(clip.native)) ||
      wanted.has(norm(clip.phonetic));
    if (hit) {
      used = true;
      if (clip.mastered) mastered = true;
    }
  }
  return { used, mastered };
};

/**
 * The TTE is not a boss fight. Show respect (polite/thank) or show you have
 * been listening (a clipped word) and the stamp thuds onto the ticket.
 * Anything else earns a warm prompt and a word clipped for next time —
 * never a fine, never a scolding.
 */
export function tteCheck(
  state: TteState,
  phraseUsed: Phrase | null,
): TteCheckResult {
  if (!phraseUsed) {
    return {
      verdict: 'gentle-prompt',
      stampEligible: false,
      success: false,
      reason: 'no-phrase',
      act: null,
      usedClippedWord: false,
      usedMasteredWord: false,
      clipSuggestion: null,
      warmth: clampWarmth(0.55),
      warmthLine:
        'Ticket, please — take your time. A kind word in our language, and we are done.',
    };
  }

  const { used, mastered } = clippedUse(state, phraseUsed);
  const politeAct = phraseUsed.act === 'polite' || phraseUsed.act === 'thank';
  const stampEligible = politeAct || used;

  if (stampEligible) {
    const reason: TteReason = mastered
      ? 'mastered-word'
      : politeAct
        ? phraseUsed.act === 'thank'
          ? 'thank-act'
          : 'polite-act'
        : 'clipped-word';
    return {
      verdict: 'stamp-earned',
      stampEligible: true,
      success: true,
      reason,
      act: phraseUsed.act,
      usedClippedWord: used,
      usedMasteredWord: mastered,
      clipSuggestion: null,
      warmth: clampWarmth(0.9 + (mastered ? 0.05 : 0)),
      warmthLine: mastered
        ? 'Ah — you speak like you belong to this train. Stamp! Safe journey, friend.'
        : 'Very good, very good. That is how it is said. Stamp! Enjoy the journey.',
    };
  }

  return {
    verdict: 'almost',
    stampEligible: false,
    success: false,
    reason: 'wrong-act',
    act: phraseUsed.act,
    usedClippedWord: false,
    usedMasteredWord: false,
    clipSuggestion: phraseUsed.word,
    warmth: clampWarmth(0.6),
    warmthLine:
      'Close, close! I have clipped the right word to your ticket — try me once more, kindly.',
  };
}

// ---------------------------------------------------------------------------
// Platform halt — Stamp 3 (the other path): the 60-second specialty rush
// ---------------------------------------------------------------------------

export const HALT_DURATION_SECONDS = 60;
/** At or below this, the guard's whistle is already in his mouth. */
export const HALT_LAST_CALL_SECONDS = 15;

export type HaltPhase = 'rush' | 'last-call' | 'bought' | 'missed';

export interface HaltRushResult {
  phase: HaltPhase;
  /** True once the specialty is in hand. */
  success: boolean;
  stampEligible: boolean;
  /** The stall can still serve you (not bought yet, train still standing). */
  canStillBuy: boolean;
  /** Clamped to [0, HALT_DURATION_SECONDS]. */
  secondsLeft: number;
  /** 0 = leisurely stroll, 1 = whistle blowing. For audio/UI pressure. */
  urgency: number;
  halt: string;
  specialty: { name: string; native: string; price: number; line: string };
  /** Price of the specialty; what the wallet lane debits on a buy. */
  total: number;
  warmth: number;
  warmthLine: string;
}

/**
 * One halt, one specialty, sixty seconds. Buying it — at any second still
 * on the clock, or triumphantly at zero — earns the stamp. Missing it earns
 * a story and a promise: the pantry car will look after you. No guilt, the
 * train of this game never leaves anyone behind in spirit.
 */
export function haltRush(
  route: RoutePack,
  secondsLeft: number,
  bought: boolean,
): HaltRushResult {
  const clamped = Number.isFinite(secondsLeft)
    ? Math.min(HALT_DURATION_SECONDS, Math.max(0, secondsLeft))
    : 0;
  const specialty = {
    name: route.haltSpecialty.name,
    native: route.haltSpecialty.native,
    price: rupees(route.haltSpecialty.price),
    line: route.haltSpecialty.line,
  };
  const urgency = 1 - clamped / HALT_DURATION_SECONDS;

  const base = {
    secondsLeft: clamped,
    urgency,
    halt: route.halt,
    specialty,
    total: specialty.price,
  };

  if (bought) {
    return {
      ...base,
      phase: 'bought',
      success: true,
      stampEligible: true,
      canStillBuy: false,
      warmth: clampWarmth(0.95),
      warmthLine: specialty.line,
    };
  }
  if (clamped <= 0) {
    return {
      ...base,
      phase: 'missed',
      success: false,
      stampEligible: false,
      canStillBuy: false,
      warmth: clampWarmth(0.55),
      warmthLine: `The ${specialty.name} will keep for the next traveller — and the pantry car owes you a treat. Come, sit, watch ${route.halt} slide away.`,
    };
  }
  const lastCall = clamped <= HALT_LAST_CALL_SECONDS;
  return {
    ...base,
    phase: lastCall ? 'last-call' : 'rush',
    success: false,
    stampEligible: false,
    canStillBuy: true,
    warmth: clampWarmth(lastCall ? 0.65 : 0.7),
    warmthLine: lastCall
      ? `Quick, quick — ${specialty.name}, hot and famous! The guard is lifting his whistle!`
      : `${route.halt}! ${specialty.name} — nobody passes this platform without tasting it.`,
  };
}

// ---------------------------------------------------------------------------
// Coach dilemma — Stamp 2: Coach Diplomacy
// ---------------------------------------------------------------------------

export type DilemmaChoice = 'help' | 'gift' | 'ask';

export interface DilemmaResult {
  choice: DilemmaChoice;
  title: string;
  setup: string;
  /** What happens, in narration the UI can show as-is. */
  outcome: string;
  /** The route's clue. Every choice reveals it — asking is how you learn. */
  clue: string;
  clueRevealed: boolean;
  /** Help and gift settle the matter; asking reveals, then invites action. */
  resolved: boolean;
  success: boolean;
  stampEligible: boolean;
  /** True for 'gift': the state lane removes one inventory item. */
  consumesGift: boolean;
  /** After 'ask', the natural next moves. Empty once resolved. */
  suggestedNext: DilemmaChoice[];
  warmth: number;
  warmthLine: string;
}

/**
 * Route-localized dilemma (missing tiffin, berth swap, charging queue…).
 * There is no wrong door: asking reveals the clue, helping or gifting
 * resolves it and earns the diplomacy stamp. Costs differ, kindness doesn't.
 */
export function dilemmaChoice(
  route: RoutePack,
  choice: DilemmaChoice,
): DilemmaResult {
  const { title, setup, clue, resolution } = route.dilemma;
  const base = { choice, title, setup, clue, clueRevealed: true };

  switch (choice) {
    case 'help':
      return {
        ...base,
        outcome: resolution,
        resolved: true,
        success: true,
        stampEligible: true,
        consumesGift: false,
        suggestedNext: [],
        warmth: clampWarmth(0.95),
        warmthLine:
          'You did not have to do that. This coach will remember your face kindly.',
      };
    case 'gift':
      return {
        ...base,
        outcome: resolution,
        resolved: true,
        success: true,
        stampEligible: true,
        consumesGift: true,
        suggestedNext: [],
        warmth: clampWarmth(0.9),
        warmthLine:
          'For me? Then take this story in return — it is worth more than the gift.',
      };
    case 'ask':
      return {
        ...base,
        outcome: `You ask, gently, and the coach leans in: ${clue}`,
        resolved: false,
        success: false,
        stampEligible: false,
        consumesGift: false,
        suggestedNext: ['help', 'gift'],
        warmth: clampWarmth(0.75),
        warmthLine:
          'Good question, well asked. Now — will you help, or is there a gift in that bag?',
      };
  }
}

// ---------------------------------------------------------------------------
// Ambient events — the living train between quests
// ---------------------------------------------------------------------------

export interface AmbientEvent {
  id: string;
  /** Archetype whose bay this is (MASTER_PLAN §6). */
  who: string;
  coach: CoachId;
  /** Speech act a player can overhear/clip here — ambient is curriculum. */
  act: SpeechAct;
  /** One-line narration for the bay scene / gossip ticker. */
  line: string;
  warmth: number;
}

/** Frozen catalog; route gossip lines layer on top of these bays. */
export const AMBIENT_EVENTS: readonly AmbientEvent[] = Object.freeze([
  { id: 'antakshari-aunties', who: 'Antakshari Aunties', coach: 'B2', act: 'greet', line: 'The aunties have reached the letter nobody wants, and the whole bay is humming along.', warmth: 0.9 },
  { id: 'card-squad', who: 'College Card Squad', coach: 'S2', act: 'numbers', line: 'Cards slap the berth; scores are argued in two languages and settled in laughter.', warmth: 0.8 },
  { id: 'reels-uncle', who: 'Loudspeaker-Reels Uncle', coach: 'S2', act: 'polite', line: 'A reel blares at full volume. Three passengers are rehearsing a polite request.', warmth: 0.6 },
  { id: 'charging-raja', who: 'Charging-Point Raja', coach: 'S2', act: 'ask-where', line: 'One socket, four cables, and a queue governed by laws older than the railway.', warmth: 0.7 },
  { id: 'window-philosopher', who: 'Window-Seat Philosopher', coach: 'A1', act: 'time', line: 'He watches the fields and announces, to nobody, exactly how late destiny is running.', warmth: 0.75 },
  { id: 'cricket-uncle', who: 'Cricket-Score Uncle', coach: 'B2', act: 'numbers', line: 'Every tunnel is a personal insult; the score must be refreshed the second signal returns.', warmth: 0.8 },
  { id: 'exam-kid', who: 'Exam Kid', coach: 'A1', act: 'thank', line: 'Flashcards, a borrowed pen, and a whispered thank-you to the stranger who moved her bag.', warmth: 0.85 },
  { id: 'wedding-aunty', who: 'Wedding-Party Aunty', coach: 'B2', act: 'greet', line: 'Sweets are being distributed to the entire coach. Refusal is not a known language here.', warmth: 0.95 },
  { id: 'chai-wallah-passing', who: 'Chai Wallah', coach: 'S2', act: 'order', line: 'A cry rolls down the aisle ahead of the kettle, and heads turn like sunflowers.', warmth: 0.85 },
  { id: 'tiffin-sharing', who: 'Tiffin-Sharing Family', coach: 'B2', act: 'order', line: 'Steel boxes open in sequence; a stranger is already being handed a lid as a plate.', warmth: 0.95 },
  { id: 'berth-negotiator', who: 'Berth-Negotiator Uncle', coach: 'A1', act: 'negotiate', line: 'A masterclass in gentle bargaining: two berths, one family, zero raised voices.', warmth: 0.8 },
  { id: 'pantry-steam', who: 'Head Cook', coach: 'PC', act: 'order', line: 'Steam, clatter, and orders shouted like poetry from the pantry doorway.', warmth: 0.8 },
  { id: 'ajji-knitting', who: 'Ajji', coach: 'A1', act: 'thank', line: 'Ajji knits, misses nothing, and has already decided you look underfed.', warmth: 0.95 },
  { id: 'pa-announcement', who: 'Station PA', coach: 'PLATFORM', act: 'time', line: 'The platform announcement crackles — a station name, a time, a small cheer.', warmth: 0.65 },
]);

export type AmbientSeed = number | string;

/** FNV-1a + murmur finalizer: stable across runs, well spread for 1,2,3… */
const hashSeed = (seed: AmbientSeed): number => {
  const s = String(seed);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
};

/**
 * Deterministic ambient picker: same seed, same bay, every run and every
 * machine — so a journey can be replayed, tested, and shared by seed.
 * Pass a custom pool to pick from route-specific events instead.
 */
export function ambientEventPicker(
  seed: AmbientSeed,
  pool: readonly AmbientEvent[] = AMBIENT_EVENTS,
): AmbientEvent {
  const list = pool.length > 0 ? pool : AMBIENT_EVENTS;
  return list[hashSeed(seed) % list.length] as AmbientEvent;
}
