// BOL §3 — Word Powers: the life of a word on Amit's belt.
//
// Heard → Guessed → Tried → Power → Stretched → Kept.
// "Kept" is impossible in one sitting, so this module never grants it in
// one: Kept requires correct use on a LATER calendar day in a DIFFERENT
// sitting than the one where the word became a Power. Testing out is real:
// saying a word unhelped at a gate takes it straight to Power (§3).
// Stages never go backwards. Persistence is localStorage (injectable for
// tests); corrupt saves degrade to an empty belt, never a crash.
//
// Mic / type / card parity (§9): submitAttempt is the one door for all
// three modes. Cards and typing do everything the mic does, and are
// honestly labelled not-spoken in every record they touch.

import { A1_WORDS, getGate, type GateWord } from './gates';
import { judgeAttempt, type AttemptMode, type Verdict } from './referee';

export type WordStage = 'heard' | 'guessed' | 'tried' | 'power' | 'stretched' | 'kept';

export const STAGE_ORDER: Record<WordStage, number> = {
  heard: 0,
  guessed: 1,
  tried: 2,
  power: 3,
  stretched: 4,
  kept: 5,
};

/** What the player sees per stage (BOL §3 table). */
export const STAGE_SEES: Record<WordStage, string> = {
  heard: 'A faint card',
  guessed: 'Card shows a question mark',
  tried: 'Card fills halfway',
  power: 'Card is solid',
  stretched: 'Card glows',
  kept: 'Gold edge — it is his',
};

export interface WordPower {
  id: string;
  native: string;
  roman: string;
  gloss: string;
  language: 'kn';
  stage: WordStage;
  /** Who taught it / where it was heard (belt hold-for-story, §10). */
  heardFrom?: string;
  firstHeardAt: number;
  /** When the word became a Power; Kept is measured against this day. */
  powerAt?: number;
  powerSittingId?: string;
  uses: number;
  /** Honest mode counts — arrival card reports how many were spoken (§9). */
  spokenUses: number;
  typedUses: number;
  cardUses: number;
  lastUsedAt?: number;
  /** Word ids this word has been combined with (Stretched evidence). */
  combinedWith: string[];
  history: { stage: WordStage; at: number; sittingId: string; note: string }[];
  kannadaDraft: true;
}

export interface Belt {
  language: 'kn';
  words: Record<string, WordPower>;
}

export interface Session {
  belt: Belt;
  sittingId: string;
  /** Consecutive counted misses per gate (reset on pass/half/let-through). */
  misses: Record<string, number>;
  /** Gates scheduled to return after a three-miss let-through (§9). */
  returns: { gateId: string; afterMinutes: number; scheduledAt: number }[];
  /** Gates passed or let through this sitting. */
  clearedGates: string[];
}

export function createBelt(): Belt {
  return { language: 'kn', words: {} };
}

export function createSession(belt: Belt, sittingId: string): Session {
  return { belt, sittingId, misses: {}, returns: [], clearedGates: [] };
}

function ensureWord(belt: Belt, def: GateWord, now: number, sittingId: string, heardFrom?: string): WordPower {
  let w = belt.words[def.id];
  if (!w) {
    w = {
      id: def.id,
      native: def.native,
      roman: def.roman,
      gloss: def.gloss,
      language: 'kn',
      stage: 'heard',
      heardFrom,
      firstHeardAt: now,
      uses: 0,
      spokenUses: 0,
      typedUses: 0,
      cardUses: 0,
      combinedWith: [],
      history: [{ stage: 'heard', at: now, sittingId, note: heardFrom ? `heard from ${heardFrom}` : 'heard' }],
      kannadaDraft: true,
    };
    belt.words[def.id] = w;
  } else if (heardFrom && !w.heardFrom) {
    w.heardFrom = heardFrom;
  }
  return w;
}

function advance(w: WordPower, to: WordStage, now: number, sittingId: string, note: string): boolean {
  if (STAGE_ORDER[to] <= STAGE_ORDER[w.stage]) return false;
  w.stage = to;
  if (to === 'power' && w.powerAt === undefined) {
    w.powerAt = now;
    w.powerSittingId = sittingId;
  }
  w.history.push({ stage: to, at: now, sittingId, note });
  return true;
}

function wordDef(wordId: string): GateWord {
  const def = A1_WORDS.find((w) => w.id === wordId);
  if (!def) throw new RangeError(`unknown word: ${wordId}`);
  return def;
}

/** Someone says it with a gesture → faint card on the belt. */
export function hearWord(belt: Belt, wordId: string, opts: { now?: number; sittingId?: string; heardFrom?: string } = {}): WordPower {
  return ensureWord(belt, wordDef(wordId), opts.now ?? Date.now(), opts.sittingId ?? 'sitting', opts.heardFrom);
}

/** Player picks/infers the meaning → question-mark card. */
export function guessWord(belt: Belt, wordId: string, opts: { now?: number; sittingId?: string } = {}): WordPower {
  const now = opts.now ?? Date.now();
  const sittingId = opts.sittingId ?? 'sitting';
  const w = ensureWord(belt, wordDef(wordId), now, sittingId);
  advance(w, 'guessed', now, sittingId, 'meaning guessed');
  return w;
}

export interface UseOptions {
  now?: number;
  sittingId?: string;
  mode?: AttemptMode;
  /** Said with help (clue/card shown) vs unhelped. */
  helped?: boolean;
  /** Used in a new combination with these word ids → Stretched. */
  combinedWith?: string[];
}

export interface UseResult {
  word: WordPower;
  stageBefore: WordStage;
  stageAfter: WordStage;
  /** Why Kept was not granted, when a later-day check was attempted. */
  keptBlockedReason?: string;
}

function dayKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/**
 * Record a correct use of a word. Helped use caps at Tried; unhelped use
 * reaches Power (testing out included); a new combination from Power
 * reaches Stretched; correct use on a later day + different sitting
 * reaches Kept — never within the sitting that made it a Power.
 */
export function useWord(belt: Belt, wordId: string, opts: UseOptions = {}): UseResult {
  const now = opts.now ?? Date.now();
  const sittingId = opts.sittingId ?? 'sitting';
  const mode = opts.mode ?? 'spoken';
  const w = ensureWord(belt, wordDef(wordId), now, sittingId);
  const stageBefore = w.stage;

  w.uses += 1;
  if (mode === 'spoken') w.spokenUses += 1;
  else if (mode === 'typed') w.typedUses += 1;
  else w.cardUses += 1;
  w.lastUsedAt = now;

  const newCombos = (opts.combinedWith ?? []).filter((id) => id !== wordId && !w.combinedWith.includes(id));
  w.combinedWith.push(...newCombos);

  let keptBlockedReason: string | undefined;

  if (opts.helped) {
    advance(w, 'tried', now, sittingId, `used with help (${mode})`);
  } else {
    advance(w, 'power', now, sittingId, `used unhelped (${mode})`);
    if (newCombos.length > 0 && STAGE_ORDER[w.stage] >= STAGE_ORDER.power) {
      advance(w, 'stretched', now, sittingId, `new combination with ${newCombos.join(', ')}`);
    }
    // Kept: later day AND different sitting than the Power sitting.
    if (w.stage !== 'kept' && w.powerAt !== undefined) {
      const laterDay = dayKey(now) !== dayKey(w.powerAt);
      const otherSitting = sittingId !== w.powerSittingId;
      if (laterDay && otherSitting) {
        advance(w, 'kept', now, sittingId, 'used correctly on a later day');
      } else if (STAGE_ORDER[stageBefore] >= STAGE_ORDER.power) {
        keptBlockedReason = !laterDay
          ? 'Kept needs a later day — never claimed in one sitting.'
          : 'Kept needs a different sitting than the one that made it a Power.';
      }
    }
  }

  return { word: w, stageBefore, stageAfter: w.stage, keptBlockedReason };
}

// ── Nani's waveform (§10): the only progress bar ─────────────────────────
// Segments are derived from the words in Nani's message; a segment lights
// only when its word is a Power or beyond. "2 of 10 understood" counts lit.

export interface WaveformSegment {
  wordId: string;
  native: string;
  roman: string;
  stage: WordStage | 'unheard';
  lit: boolean;
  /** 0..1 visual intensity; partial for heard/guessed/tried. */
  intensity: number;
}

const STAGE_INTENSITY: Record<WordStage | 'unheard', number> = {
  unheard: 0.08,
  heard: 0.2,
  guessed: 0.35,
  tried: 0.55,
  power: 1,
  stretched: 1,
  kept: 1,
};

export function naniWaveform(belt: Belt, naniWordIds: string[] = A1_WORDS.map((w) => w.id)): {
  segments: WaveformSegment[];
  understood: number;
  total: number;
  label: string;
} {
  const segments = naniWordIds.map((id) => {
    const def = wordDef(id);
    const stage: WordStage | 'unheard' = (belt.words[id] as WordPower | undefined)?.stage ?? 'unheard';
    return {
      wordId: id,
      native: def.native,
      roman: def.roman,
      stage,
      lit: stage !== 'unheard' && STAGE_ORDER[stage] >= STAGE_ORDER.power,
      intensity: STAGE_INTENSITY[stage],
    };
  });
  const understood = segments.filter((s) => s.lit).length;
  return { segments, understood, total: segments.length, label: `${understood} of ${segments.length} understood` };
}

// ── Persistence (localStorage, injectable) ───────────────────────────────

export const BELT_STORAGE_KEY = 'bol_word_powers_v1';

export interface BeltStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function defaultStorage(): BeltStorage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function serializeBelt(belt: Belt): string {
  return JSON.stringify({ version: 1, belt });
}

/** Corrupt or foreign data → empty belt + flag, never a throw. */
export function deserializeBelt(raw: string | null): { belt: Belt; recovered: boolean } {
  if (!raw) return { belt: createBelt(), recovered: false };
  try {
    const parsed = JSON.parse(raw) as { version?: number; belt?: Belt };
    if (parsed.version !== 1 || !parsed.belt || typeof parsed.belt.words !== 'object') {
      return { belt: createBelt(), recovered: true };
    }
    // Drop anything that is not a recognisable word record.
    const words: Record<string, WordPower> = {};
    for (const [id, w] of Object.entries(parsed.belt.words)) {
      if (w && typeof w === 'object' && (w as WordPower).stage in STAGE_ORDER) words[id] = w as WordPower;
    }
    return { belt: { language: 'kn', words }, recovered: false };
  } catch {
    return { belt: createBelt(), recovered: true };
  }
}

export function saveBelt(belt: Belt, storage: BeltStorage | null = defaultStorage()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(BELT_STORAGE_KEY, serializeBelt(belt));
    return true;
  } catch {
    return false;
  }
}

export function loadBelt(storage: BeltStorage | null = defaultStorage()): { belt: Belt; recovered: boolean } {
  if (!storage) return { belt: createBelt(), recovered: false };
  try {
    return deserializeBelt(storage.getItem(BELT_STORAGE_KEY));
  } catch {
    return { belt: createBelt(), recovered: true };
  }
}

// ── Mic / type / card parity (§9) ────────────────────────────────────────

export interface SubmitOptions {
  now?: number;
  sttConfidence?: number;
  /** Help was on screen (clue shown) — caps stage gain at Tried. */
  helped?: boolean;
  storage?: BeltStorage | null;
}

export interface SubmitResult {
  verdict: Verdict;
  /** Stage movement per gate word caused by this attempt. */
  stageChanges: { wordId: string; from: WordStage | 'unheard'; to: WordStage }[];
  /** Honest label for arrival card: was this actually spoken? */
  spoken: boolean;
  mode: AttemptMode;
}

/**
 * The one door for spoken, typed and card attempts. Card input may be a
 * word id ('kn-eli') or the card's text; it is resolved to the word's
 * native form before judging, and recorded as not spoken.
 */
export function submitAttempt(
  session: Session,
  gateId: string,
  input: string,
  mode: AttemptMode,
  opts: SubmitOptions = {},
): SubmitResult {
  const gate = getGate(gateId); // RangeError on unknown gate — caller bug
  const now = opts.now ?? Date.now();

  let judgedInput = input;
  if (mode === 'card') {
    const def = A1_WORDS.find((w) => w.id === input.trim());
    if (def) judgedInput = def.native;
  }

  const verdict = judgeAttempt(gate, judgedInput, {
    mode,
    sttConfidence: opts.sttConfidence,
    priorMisses: session.misses[gateId] ?? 0,
  });

  const stageChanges: SubmitResult['stageChanges'] = [];
  const recordChange = (wordId: string, from: WordStage | 'unheard', to: WordStage) => {
    if (from !== to) stageChanges.push({ wordId, from, to });
  };

  if (verdict.outcome === 'pass' || verdict.outcome === 'half') {
    session.misses[gateId] = 0;
    if (!session.clearedGates.includes(gateId)) session.clearedGates.push(gateId);
    const wordIds = gate.target.words.map((w) => w.id);
    for (const def of gate.target.words) {
      const from: WordStage | 'unheard' = (session.belt.words[def.id] as WordPower | undefined)?.stage ?? 'unheard';
      hearWord(session.belt, def.id, { now, sittingId: session.sittingId, heardFrom: gate.whereHeard.who });
      // Half (blunt) is a helped-grade use: Tried, not Power. A helped
      // pass likewise caps at Tried. Unhelped pass → Power; multi-word
      // gates are a combination, so a repeat unhelped pass stretches.
      const helped = verdict.outcome === 'half' || (opts.helped ?? false);
      const alreadyPower = from !== 'unheard' && STAGE_ORDER[from as WordStage] >= STAGE_ORDER.power;
      const result = useWord(session.belt, def.id, {
        now,
        sittingId: session.sittingId,
        mode,
        helped,
        combinedWith: alreadyPower && wordIds.length > 1 ? wordIds : undefined,
      });
      recordChange(def.id, from, result.stageAfter);
    }
  } else if (verdict.countsAsMiss) {
    session.misses[gateId] = (session.misses[gateId] ?? 0) + 1;
    if (verdict.letThrough) {
      // Show the line, let him through, bring it back later (§9). Words
      // are heard (the line was shown) but not credited as used.
      session.misses[gateId] = 0;
      if (!session.clearedGates.includes(gateId)) session.clearedGates.push(gateId);
      if (verdict.scheduleReturn) {
        session.returns.push({
          gateId,
          afterMinutes: verdict.scheduleReturn.afterMinutes,
          scheduledAt: now,
        });
      }
      for (const def of gate.target.words) {
        const from: WordStage | 'unheard' = (session.belt.words[def.id] as WordPower | undefined)?.stage ?? 'unheard';
        const w = hearWord(session.belt, def.id, { now, sittingId: session.sittingId, heardFrom: gate.whereHeard.who });
        recordChange(def.id, from, w.stage);
      }
    }
  }
  // empty / unclear / english-only: no miss, no stage change (§9).

  if (opts.storage !== undefined) saveBelt(session.belt, opts.storage);
  return { verdict, stageChanges, spoken: mode === 'spoken', mode };
}

/** Arrival-card honesty (§9): how much of the belt was actually spoken. */
export function beltHonesty(belt: Belt): { words: number; powers: number; spokenUses: number; typedUses: number; cardUses: number; label: string } {
  const words = Object.values(belt.words);
  const spokenUses = words.reduce((n, w) => n + w.spokenUses, 0);
  const typedUses = words.reduce((n, w) => n + w.typedUses, 0);
  const cardUses = words.reduce((n, w) => n + w.cardUses, 0);
  const powers = words.filter((w) => STAGE_ORDER[w.stage] >= STAGE_ORDER.power).length;
  return {
    words: words.length,
    powers,
    spokenUses,
    typedUses,
    cardUses,
    label: `${powers} word powers · ${spokenUses} spoken, ${typedUses} typed, ${cardUses} by card`,
  };
}
