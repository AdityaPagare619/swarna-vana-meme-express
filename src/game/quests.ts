// Quest / state engine — Swarna Vana Express.
//
// Pure functions only: no DOM, no storage, no randomness, no mutation of the
// input state. The world/UI lanes own rendering and movement; this module owns
// the rules of the journey:
//
//   OVERHEAR -> CLIP a word -> USE it -> MASTER it (brass-gold forever)
//   Stamp 1  Hawker Fluency    order + negotiate, in S2 (Sleeper) or PC (Pantry)
//   Stamp 2  Coach Diplomacy   resolve the route dilemma, in B2 (3AC family coach)
//   Stamp 3  TTE / Platform    pass the TTE check anywhere on the train,
//                              OR buy the halt specialty during the Platform Halt
//
// Zero guilt, always: a failed attempt never costs money, progress, or pride.
// It returns a warm in-character hint and clips the correct phrase to the
// player's ticket so the next try is easier.
//
// `questStage` on PlayerState is a bitmask of completed sub-steps
// (see QUEST_FLAGS); `stamps` is the human-facing [stamp1, stamp2, stamp3].
// Stamps punch strictly in order, one honest step per action: an action may
// earn only its own quest's stamp, and stamp N never lands before 1..N-1
// (see awardStamps). Banked flags alone never punch a stamp.

import type { CoachId, PlayerState, WordClip } from '../../shared/contracts';

export const STARTING_WALLET = 200; // ₹200 pocket economy (MASTER_PLAN §7)
export const STAMP_COUNT = 3;

/** Bit flags stored in PlayerState.questStage. */
export const QUEST_FLAGS = {
  ordered: 1 << 0, // Stamp 1, step A
  negotiated: 1 << 1, // Stamp 1, step B
  dilemma: 1 << 2, // Stamp 2
  tteOrHalt: 1 << 3, // Stamp 3 (either path)
} as const;

export interface QuestStep {
  id: string;
  label: string;
  /** Coaches where this step counts. Empty = anywhere. */
  coaches: CoachId[];
}

export interface Quest {
  id: string;
  /** Index into PlayerState.stamps. */
  stamp: number;
  title: string;
  blurb: string;
  /** Where the quest lives (for UI signposting). */
  coaches: CoachId[];
  steps: QuestStep[];
  /** True when completing ANY one step earns the stamp (Stamp 3). */
  anyStep: boolean;
}

export const QUESTS: Quest[] = [
  {
    id: 'hawker-fluency',
    stamp: 0,
    title: 'Hawker Fluency',
    blurb: 'Order something tasty from a hawker, then bargain like you belong here.',
    coaches: ['S2', 'PC'],
    steps: [
      { id: 'order', label: 'Order from a hawker (S2 Sleeper or PC Pantry)', coaches: ['S2', 'PC'] },
      { id: 'negotiate', label: 'Negotiate the price with a smile (S2 or PC)', coaches: ['S2', 'PC'] },
    ],
    anyStep: false,
  },
  {
    id: 'coach-diplomacy',
    stamp: 1,
    title: 'Coach Diplomacy',
    blurb: 'Something is amiss in the family coach. Listen, ask, and set it right.',
    coaches: ['B2'],
    steps: [
      { id: 'dilemma', label: 'Resolve the B2 coach dilemma', coaches: ['B2'] },
    ],
    anyStep: false,
  },
  {
    id: 'tte-or-platform',
    stamp: 2,
    title: 'TTE Check / Platform Specialty',
    blurb: 'Show the TTE your ticket with confidence — or dash for the halt specialty.',
    coaches: ['A1', 'B2', 'S2', 'PC', 'PLATFORM'],
    steps: [
      { id: 'tte', label: 'Pass the TTE ticket check', coaches: [] },
      { id: 'halt-buy', label: 'Buy the platform halt specialty', coaches: ['PLATFORM'] },
    ],
    anyStep: true,
  },
];

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

/** Fields every attempt may carry. `success` defaults to true. */
interface Attempt {
  success?: boolean;
  /** Coach where the attempt happens; defaults to state.coach. */
  coach?: CoachId;
  /** A clipped word the player used for this attempt (key or full clip). */
  word?: string | WordClip;
  /** The correct phrase, clipped to the ticket on a zero-guilt failure. */
  phrase?: WordClip;
  /** Warm hint shown on failure; a friendly default is used otherwise. */
  hint?: string;
  /** True when the player actually recalled a target-language word. */
  recalled?: boolean;
  /** When true, quest steps require `recalled === true` before setting flags. */
  strictRecall?: boolean;
}

export type GameAction =
  | { type: 'clip'; word: WordClip }
  | ({ type: 'use'; word: string | WordClip } & Attempt)
  | ({ type: 'master'; word: string | WordClip } & Attempt)
  | ({ type: 'order'; item?: string; price?: number } & Attempt)
  | ({ type: 'negotiate'; item?: string; saved?: number } & Attempt)
  | ({ type: 'dilemma'; rewardItem?: string } & Attempt)
  | ({ type: 'tte' } & Attempt)
  | ({ type: 'halt-buy'; item?: string; price?: number } & Attempt)
  | { type: 'spend'; amount: number; item?: string }
  | { type: 'gift'; item: string; direction?: 'receive' | 'give'; from?: string; to?: string };

export interface ActionResult {
  state: PlayerState;
  /**
   * Human-readable event lines, each with a stable `[prefix]` the UI may
   * parse or strip: [clip] [mastered] [stamp] [order] [negotiate] [dilemma]
   * [tte] [halt] [spend] [gift] [hint] [complete].
   */
  events: string[];
}

// ---------------------------------------------------------------------------
// State creation
// ---------------------------------------------------------------------------

export function createState(routeId: string, nativeTongue: string, now: number = Date.now()): PlayerState {
  return {
    routeId,
    nativeTongue,
    wallet: STARTING_WALLET,
    stamps: [false, false, false],
    clipped: {},
    inventory: [],
    coach: 'A1',
    x: 0,
    questStage: 0,
    startedAt: now,
  };
}

// ---------------------------------------------------------------------------
// Read helpers (for ticket / HUD lanes)
// ---------------------------------------------------------------------------

export function stampsEarned(state: PlayerState): number {
  return state.stamps.filter(Boolean).length;
}

export function isJourneyComplete(state: PlayerState): boolean {
  return stampsEarned(state) >= STAMP_COUNT;
}

export interface QuestProgress extends Quest {
  done: boolean;
  stepsDone: { id: string; label: string; done: boolean }[];
}

export function questProgress(state: PlayerState): QuestProgress[] {
  const f = state.questStage;
  const stepDone: Record<string, boolean> = {
    order: Boolean(f & QUEST_FLAGS.ordered),
    negotiate: Boolean(f & QUEST_FLAGS.negotiated),
    dilemma: Boolean(f & QUEST_FLAGS.dilemma),
    tte: Boolean(f & QUEST_FLAGS.tteOrHalt),
    'halt-buy': Boolean(f & QUEST_FLAGS.tteOrHalt),
  };
  return QUESTS.map((q) => ({
    ...q,
    done: Boolean(state.stamps[q.stamp]),
    stepsDone: q.steps.map((s) => ({ id: s.id, label: s.label, done: stepDone[s.id] ?? false })),
  }));
}

/** The first unearned quest, or null when the ticket is fully stamped. */
export function currentQuest(state: PlayerState): Quest | null {
  return QUESTS.find((q) => !state.stamps[q.stamp]) ?? null;
}

/**
 * Stamp titles in stamp order — the ONLY copy. Ticket, HUD pill, notebook
 * and toasts must all render these (via currentObjective below), never a
 * locally re-typed label, or the surfaces drift apart (playtest defect:
 * HUD objective vs ticket stamp disagreed).
 */
export const STAMP_TITLES: readonly string[] = QUESTS.map((q) => q.title);

export interface CurrentObjective {
  complete: boolean;
  /** Index into PlayerState.stamps, or null when complete. */
  stampIndex: number | null;
  stampTitle: string | null;
  /** QUESTS step id ('order' | 'negotiate' | 'dilemma' | 'tte'), or null. */
  stepId: string | null;
  stepLabel: string;
  coaches: CoachId[];
  hint: string;
  stampsDone: number;
  stampsTotal: number;
  /** Canonical one-line label every surface renders verbatim. */
  label: string;
}

/**
 * SINGLE SOURCE OF TRUTH for "what do I do next".
 *
 * Derived ONLY from state.stamps + state.questStage — the same state the
 * ticket stamps render from — so HUD pill, ticket, Sarvi hint, notebook
 * and questText can never disagree. Mini-game completion sets (e.g. a
 * localStorage objective list) are NOT an input: a stamp earned by plain
 * dialogue advances the objective exactly like one earned by mini-game.
 */
export function currentObjective(state: PlayerState): CurrentObjective {
  const stampsDone = stampsEarned(state);
  const base = { stampsDone, stampsTotal: STAMP_COUNT };
  if (isJourneyComplete(state)) {
    return {
      ...base, complete: true, stampIndex: null, stampTitle: null,
      stepId: null, stepLabel: 'Journey complete', coaches: [],
      hint: 'Three stamps, one golden ticket. The train is yours now.',
      label: `All ${STAMP_COUNT} stamps complete — keep riding ∞`,
    };
  }
  const quest = currentQuest(state)!;
  const f = state.questStage;
  // First unfinished step of the first unearned stamp. Stamp 3 is anyStep:
  // its first step stands for both paths until either lands the stamp.
  const stepDone: Record<string, boolean> = {
    order: Boolean(f & QUEST_FLAGS.ordered),
    negotiate: Boolean(f & QUEST_FLAGS.negotiated),
    dilemma: Boolean(f & QUEST_FLAGS.dilemma),
    tte: Boolean(f & QUEST_FLAGS.tteOrHalt),
    'halt-buy': Boolean(f & QUEST_FLAGS.tteOrHalt),
  };
  const step = quest.steps.find((s) => !stepDone[s.id]) ?? quest.steps[0];
  const hint =
    step.id === 'order'
      ? 'Wander to S2 Sleeper or the Pantry Car and order something from a hawker.'
      : step.id === 'negotiate'
        ? 'Now bargain a little — a smile and a number go a long way in S2 or PC.'
        : step.id === 'dilemma'
          ? 'Settle into B2 and listen to the family coach; someone there needs your words.'
          : 'Keep your ticket ready for the TTE — or save your dash for the platform halt specialty.';
  return {
    ...base, complete: false, stampIndex: quest.stamp, stampTitle: quest.title,
    stepId: step.id, stepLabel: step.label, coaches: step.coaches, hint,
    label: `Stamp ${quest.stamp + 1}/${STAMP_COUNT} · ${quest.title} — ${step.label}`,
  };
}

/** One warm line pointing at the next thing to try. Never scolding. */
export function nextHint(state: PlayerState): string {
  return currentObjective(state).hint;
}

// ---------------------------------------------------------------------------
// Internals
// ---------------------------------------------------------------------------

function clone(state: PlayerState): PlayerState {
  const clipped: PlayerState['clipped'] = {};
  for (const [key, clip] of Object.entries(state.clipped)) clipped[key] = { ...clip };
  return {
    ...state,
    stamps: [...state.stamps],
    clipped,
    inventory: [...state.inventory],
  };
}

function wordKey(word: string | WordClip): string {
  return typeof word === 'string' ? word : word.native;
}

/** Clip a word onto the ticket. Returns true if it was newly clipped. */
function clipWord(state: PlayerState, clip: WordClip, events: string[]): boolean {
  const existing = state.clipped[clip.native];
  if (existing) {
    // Refresh gloss/phonetic if we learned better, never un-master.
    existing.phonetic = clip.phonetic || existing.phonetic;
    existing.gloss = clip.gloss || existing.gloss;
    return false;
  }
  state.clipped[clip.native] = { ...clip, mastered: false };
  events.push(`[clip] Clipped to your ticket: ${clip.native} (${clip.phonetic}) — ${clip.gloss}`);
  return true;
}

/**
 * Zero-guilt failure: warm hint + the correct phrase clipped for next time.
 * Costs nothing, erases nothing.
 */
function gentleFailure(state: PlayerState, attempt: Attempt, events: string[], defaultHint: string): void {
  events.push(`[hint] ${attempt.hint ?? defaultHint}`);
  const phrase = attempt.phrase ?? (typeof attempt.word === 'object' ? attempt.word : undefined);
  if (phrase) clipWord(state, phrase, events);
}

/**
 * A clipped word used successfully turns brass-gold: mastered forever.
 * Returns true when mastery was newly earned.
 */
function tryMaster(state: PlayerState, word: string | WordClip, events: string[]): boolean {
  const key = wordKey(word);
  let entry = state.clipped[key];
  if (!entry && typeof word === 'object') {
    // They just used it successfully and handed us the phrase: clip + master.
    clipWord(state, word, events);
    entry = state.clipped[key];
  }
  if (!entry) {
    events.push(`[hint] Lurk a moment and clip "${key}" first — then it is yours to use.`);
    return false;
  }
  if (entry.mastered) {
    events.push(`[mastered] ${key} again, smooth as butter. Brass-gold and staying that way.`);
    return false;
  }
  entry.mastered = true;
  events.push(`[mastered] ${key} (${entry.phonetic}) — ${entry.gloss}. Brass-gold: carried, not kept — bring it back on another day to keep it.`);
  return true;
}

/** Which stamp (if any) an action type belongs to. Non-quest actions: none. */
const ACTION_STAMP: Partial<Record<GameAction['type'], number>> = {
  order: 0,
  negotiate: 0,
  dilemma: 1,
  tte: 2,
  'halt-buy': 2,
};

/**
 * Award at most ONE stamp: the stamp of the quest this action belongs to,
 * and only once every earlier stamp is already punched.
 *
 * Stamps advance one honest step at a time. questStage flags may be banked
 * out of order (a dilemma resolved or a TTE passed before the chai haggle,
 * or flags restored from a save without their stamps), but banked flags
 * never cascade: completing the haggle punches Stamp 1 only, re-haggling
 * after Stamp 1 punches nothing, and Stamp N waits until its own quest
 * action is honestly replayed after stamps 1..N-1 are on the ticket.
 * (Playtest defect: objective jumped 1/3 -> 3/3 after one chai haggle,
 * skipping Stamp 2/3, because every completed flag was awarded at once.)
 */
function awardStamps(state: PlayerState, events: string[], actionType: GameAction['type']): void {
  const i = ACTION_STAMP[actionType];
  if (i === undefined || state.stamps[i]) return;
  const f = state.questStage;
  const stepsDone: boolean[] = [
    Boolean(f & QUEST_FLAGS.ordered) && Boolean(f & QUEST_FLAGS.negotiated),
    Boolean(f & QUEST_FLAGS.dilemma),
    Boolean(f & QUEST_FLAGS.tteOrHalt),
  ];
  if (!stepsDone[i]) return;
  const earlierMissing = state.stamps.slice(0, i).findIndex((s) => !s);
  if (earlierMissing !== -1) {
    events.push(
      `[hint] ${QUESTS[i].title} is in the bag — Stamp ${i + 1} will be punched ` +
        `once Stamp ${earlierMissing + 1} (${QUESTS[earlierMissing].title}) is on your ticket. ` +
        `Come back and show them again then.`,
    );
    return;
  }
  state.stamps[i] = true;
  events.push(`[stamp] THUD. Stamp ${i + 1} of ${STAMP_COUNT}: ${QUESTS[i].title} — pressed onto your ticket.`);
}

function coachOk(attempt: Attempt, state: PlayerState, allowed: CoachId[]): boolean {
  if (allowed.length === 0) return true;
  return allowed.includes(attempt.coach ?? state.coach);
}

function coachName(id: CoachId): string {
  return { A1: 'A1 2AC', B2: 'B2 3AC', S2: 'S2 Sleeper', PC: 'the Pantry Car', PLATFORM: 'the platform' }[id];
}

function wrongCoachHint(allowed: CoachId[]): string {
  const where = allowed.map(coachName).join(' or ');
  return `Not quite the place for that — try it in ${where}. The train will wait for you.`;
}

/** Deduct if affordable. On shortfall: zero-guilt hint, wallet untouched. */
function pay(state: PlayerState, amount: number | undefined, events: string[], what: string): boolean {
  const price = Math.max(0, Math.floor(amount ?? 0));
  if (price === 0) return true;
  if (price > state.wallet) {
    events.push(
      `[hint] ₹${price} is more than the ₹${state.wallet} in your pocket just now. ` +
        `No shame in it — ${what} will still be there after a good bargain.`,
    );
    return false;
  }
  state.wallet -= price;
  return true;
}

// ---------------------------------------------------------------------------
// The reducer
// ---------------------------------------------------------------------------

export function applyAction(input: PlayerState, action: GameAction): ActionResult {
  const state = clone(input);
  const events: string[] = [];
  const stampsBefore = stampsEarned(state);

  switch (action.type) {
    case 'clip': {
      if (!clipWord(state, action.word, events)) {
        events.push(`[clip] ${action.word.native} is already on your ticket. Good ears.`);
      }
      break;
    }

    case 'use':
    case 'master': {
      if (action.success === false) {
        gentleFailure(state, action, events,
          'The words tangled for a second — it happens to everyone. Listen once more; the phrase is on your ticket now.');
      } else {
        tryMaster(state, action.phrase && typeof action.word === 'string' && !state.clipped[action.word]
          ? action.phrase
          : action.word, events);
      }
      break;
    }

    case 'order': {
      if (!coachOk(action, state, ['S2', 'PC'])) {
        gentleFailure(state, action, events, wrongCoachHint(['S2', 'PC']));
        break;
      }
      if (action.success === false) {
        gentleFailure(state, action, events,
          'The hawker grins and repeats it slower, just for you. Try again — the phrase is clipped to your ticket.');
        break;
      }
      if (action.strictRecall === true && !action.recalled) {
        gentleFailure(state, action, events,
          'The passenger smiled and wants to hear at least one word in the train’s language!');
        break;
      }
      if (!pay(state, action.price, events, action.item ?? 'that snack')) break;
      state.questStage |= QUEST_FLAGS.ordered;
      if (action.item && !state.inventory.includes(action.item)) state.inventory.push(action.item);
      events.push(`[order] Ordered${action.item ? ` ${action.item}` : ''}${action.price ? ` for ₹${Math.floor(action.price)}` : ''}. Steam, spice, victory.`);
      if (action.word) tryMaster(state, action.word, events);
      break;
    }

    case 'negotiate': {
      if (!coachOk(action, state, ['S2', 'PC'])) {
        gentleFailure(state, action, events, wrongCoachHint(['S2', 'PC']));
        break;
      }
      if (action.success === false) {
        gentleFailure(state, action, events,
          'The hawker laughs, wags a finger, and teaches you the bargaining line himself. It is on your ticket now.');
        break;
      }
      if (action.strictRecall === true && !action.recalled) {
        gentleFailure(state, action, events,
          'The passenger smiled and wants to hear at least one word in the train’s language!');
        break;
      }
      state.questStage |= QUEST_FLAGS.negotiated;
      const saved = Math.max(0, Math.floor(action.saved ?? 0));
      if (saved > 0) state.wallet += saved;
      events.push(saved > 0
        ? `[negotiate] Bargained like a regular — ₹${saved} back in your pocket.`
        : '[negotiate] A fair price, sealed with a grin on both sides.');
      if (action.word) tryMaster(state, action.word, events);
      break;
    }

    case 'dilemma': {
      if (!coachOk(action, state, ['B2'])) {
        gentleFailure(state, action, events, wrongCoachHint(['B2']));
        break;
      }
      if (action.success === false) {
        gentleFailure(state, action, events,
          'Ajji pats your hand — no rush, beta. The words you need are clipped to your ticket; listen to the family once more.');
        break;
      }
      if (action.strictRecall === true && !action.recalled) {
        gentleFailure(state, action, events,
          'The passenger smiled and wants to hear at least one word in the train’s language!');
        break;
      }
      state.questStage |= QUEST_FLAGS.dilemma;
      events.push('[dilemma] Coach diplomacy achieved. The B2 family has adopted you, effective immediately.');
      if (action.rewardItem && !state.inventory.includes(action.rewardItem)) {
        state.inventory.push(action.rewardItem);
        events.push(`[gift] You are pressed to accept: ${action.rewardItem}. Refusing was never an option.`);
      }
      if (action.word) tryMaster(state, action.word, events);
      break;
    }

    case 'tte': {
      if (action.success === false) {
        gentleFailure(state, action, events,
          'The TTE waits, patient as a mountain. Breathe — the line is on your ticket, and he has seen far worse.');
        break;
      }
      if (action.strictRecall === true && !action.recalled) {
        gentleFailure(state, action, events,
          'The passenger smiled and wants to hear at least one word in the train’s language!');
        break;
      }
      state.questStage |= QUEST_FLAGS.tteOrHalt;
      events.push('[tte] Ticket shown, words landed. The TTE nods — a traveller, not a tourist.');
      if (action.word) tryMaster(state, action.word, events);
      break;
    }

    case 'halt-buy': {
      if (!coachOk(action, state, ['PLATFORM'])) {
        gentleFailure(state, action, events,
          'That specialty lives on the platform — wait for the halt, then dash like the wind.');
        break;
      }
      if (action.success === false) {
        gentleFailure(state, action, events,
          'The stall keeper waves you closer and says it again, clear as a bell. Clipped to your ticket for the next halt.');
        break;
      }
      if (action.strictRecall === true && !action.recalled) {
        gentleFailure(state, action, events,
          'The passenger smiled and wants to hear at least one word in the train’s language!');
        break;
      }
      if (!pay(state, action.price, events, action.item ?? 'the halt specialty')) break;
      state.questStage |= QUEST_FLAGS.tteOrHalt;
      if (action.item && !state.inventory.includes(action.item)) state.inventory.push(action.item);
      events.push(`[halt] Got it${action.item ? `: ${action.item}` : ''}${action.price ? ` for ₹${Math.floor(action.price)}` : ''} — back aboard before the whistle.`);
      if (action.word) tryMaster(state, action.word, events);
      break;
    }

    case 'spend': {
      const amount = Math.max(0, Math.floor(action.amount));
      if (!pay(state, amount, events, action.item ?? 'that')) break;
      if (action.item && !state.inventory.includes(action.item)) state.inventory.push(action.item);
      events.push(`[spend] ₹${amount} spent${action.item ? ` on ${action.item}` : ''}. ₹${state.wallet} left in your pocket.`);
      break;
    }

    case 'gift': {
      if ((action.direction ?? 'receive') === 'give') {
        const i = state.inventory.indexOf(action.item);
        if (i === -1) {
          events.push(`[hint] You do not have ${action.item} to give just yet — the train provides, in time.`);
          break;
        }
        state.inventory.splice(i, 1);
        events.push(`[gift] Gave ${action.item}${action.to ? ` to ${action.to}` : ''}. Watch what gossip it unlocks.`);
      } else {
        if (!state.inventory.includes(action.item)) state.inventory.push(action.item);
        events.push(`[gift] Received ${action.item}${action.from ? ` from ${action.from}` : ''}. Train generosity is a force of nature.`);
      }
      break;
    }
  }

  awardStamps(state, events, action.type);
  if (stampsBefore < STAMP_COUNT && stampsEarned(state) >= STAMP_COUNT) {
    events.push('[complete] All three stamps! Your ticket is brass-gold end to end. Swarna Vana Express, conquered kindly.');
  }
  return { state, events };
}
