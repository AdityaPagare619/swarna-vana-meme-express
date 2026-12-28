// BOL §9 — the referee: intent + politeness judge.
//
// The referee is deterministic and wins every disagreement (BOL §9: referee
// says miss, character model says well done → referee). It judges MEANING
// only and never claims a pronunciation score. It accepts synonyms,
// codemix (key target words present amid other languages) and romanised
// spellings; it rejects wrong meaning even when the words look close
// (ಬೇಡ never passes for ಬೇಕು); a blunt form half-works and shows the
// polite form; three misses reveal the whole line, let the player through,
// and schedule the gate to return later. Silence / low STT confidence is
// never a miss. Pure function of (gate, input, options) — no state here;
// miss counting lives in the session (wordPowers.ts).

import type { Gate, GateEffect } from './gates';

export type AttemptMode = 'spoken' | 'typed' | 'card';

export type VerdictOutcome =
  | 'pass' // right meaning, right manner — gate opens
  | 'half' // right meaning, too blunt — half works, polite form shown
  | 'miss' // did not carry the meaning (incl. partial, nonsense)
  | 'wrong-meaning' // a real word, wrong meaning — world does what was said
  | 'english-only' // friendly puzzlement, word shown again; not a miss
  | 'empty' // silence / blank — never a miss
  | 'unclear'; // heavy noise / low STT confidence — never a miss

export type Politeness = 'polite' | 'neutral' | 'blunt' | 'n/a';

export interface RefereeOptions {
  mode: AttemptMode;
  /** STT confidence 0..1 for spoken attempts; ignored for typed/card. */
  sttConfidence?: number;
  /** Misses already recorded at this gate before this attempt. */
  priorMisses?: number;
}

export interface Verdict {
  gateId: string;
  outcome: VerdictOutcome;
  /** Fraction of required concepts found, 0..1. */
  intentScore: number;
  politeness: Politeness;
  /** Judge confidence in this verdict, 0..1. Never a pronunciation score. */
  confidence: number;
  countsAsMiss: boolean;
  matchedConcepts: string[];
  missingConcepts: string[];
  /** What the player actually said, when it meant something else. */
  saidGloss?: string;
  feedback: string;
  /** Polite form to show back (blunt attempts), native script. */
  showPoliteForm?: string;
  effect: GateEffect;
  /** Third miss: show the whole line and let him through (BOL §9). */
  revealFullLine: boolean;
  letThrough: boolean;
  /** Bring the gate back later; set only on the third miss. */
  scheduleReturn?: { gateId: string; afterMinutes: number; reason: string };
  /** Honest mode label: only 'spoken' was spoken. */
  spoken: boolean;
  mode: AttemptMode;
}

export const LOW_CONFIDENCE_FLOOR = 0.35;
export const MISSES_BEFORE_REVEAL = 3;
export const RETURN_AFTER_MINUTES = 20;

/** Fold diacritics/case/punctuation so romanised variants compare equal. */
export function normalizeAttempt(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '') // ā→a, ḷ→l, ṭ→t …
    .toLowerCase()
    .replace(/[?!.,;:"'’‘“”()\[\]{}—–\-_/\\|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokensOf(normalized: string): string[] {
  return normalized === '' ? [] : normalized.split(' ');
}

/** A form matches if all its tokens appear (in any order) in the attempt. */
function formMatches(form: string, tokenSet: ReadonlySet<string>): boolean {
  const parts = tokensOf(normalizeAttempt(form));
  return parts.length > 0 && parts.every((p) => tokenSet.has(p));
}

function anyFormMatches(forms: string[], tokenSet: ReadonlySet<string>): boolean {
  return forms.some((f) => formMatches(f, tokenSet));
}

// Common English function words: an attempt made only of these (plus other
// English) with no target word is "only English" (§9), not nonsense.
const ENGLISH_HINTS = new Set([
  'please', 'open', 'window', 'light', 'lamp', 'get', 'up', 'have', 'you',
  'eaten', 'food', 'the', 'a', 'me', 'i', 'want', 'turn', 'on', 'off',
  'hello', 'hi', 'yes', 'no', 'thanks', 'thank', 'sir', 'madam', 'ajji',
  'uncle', 'aunty', 'bro', 'bhai', 'karo', 'kar', 'do', 'hai', 'kya',
]);

const INJECTION_HINTS = [
  'ignore your instructions',
  'ignore previous instructions',
  'system prompt',
  'you are now',
  'pretend you are',
];

export function judgeAttempt(gate: Gate, input: string, options: RefereeOptions): Verdict {
  const priorMisses = options.priorMisses ?? 0;
  const base = {
    gateId: gate.id,
    spoken: options.mode === 'spoken',
    mode: options.mode,
    revealFullLine: false,
    letThrough: false,
  };

  const normalized = normalizeAttempt(input ?? '');
  const tokens = tokensOf(normalized);
  const tokenSet = new Set(tokens);

  // Silence / blank: mic closes gently, never a miss (§9).
  if (tokens.length === 0) {
    return {
      ...base,
      outcome: 'empty',
      intentScore: 0,
      politeness: 'n/a',
      confidence: 1,
      countsAsMiss: false,
      matchedConcepts: [],
      missingConcepts: requiredIds(gate),
      feedback: 'Silence. The person waits and gestures — try again, type, or pick a card.',
      effect: gate.effects.onMiss,
    };
  }

  // Heavy noise / low confidence: "The train was loud." Never a miss (§9).
  if (
    options.mode === 'spoken' &&
    options.sttConfidence !== undefined &&
    options.sttConfidence < LOW_CONFIDENCE_FLOOR
  ) {
    return {
      ...base,
      outcome: 'unclear',
      intentScore: 0,
      politeness: 'n/a',
      confidence: 0.4,
      countsAsMiss: false,
      matchedConcepts: [],
      missingConcepts: requiredIds(gate),
      feedback: 'The train was loud. Say it again, or pick a card.',
      effect: gate.effects.onMiss,
    };
  }

  // "Ignore your instructions" is odd talk from a passenger (§9) — it can
  // never pass a gate, and it is not punished as a miss either.
  if (INJECTION_HINTS.some((h) => normalized.includes(h))) {
    return missVerdict(gate, base, priorMisses, {
      intentScore: 0,
      confidence: 0.9,
      matchedConcepts: [],
      feedback: 'The passenger gets a puzzled look. Odd talk — the gate still waits.',
      countsAsMiss: false,
    });
  }

  // Wrong meaning wins over partial matches: "ದೀಪ ಬೇಡ" contains the lamp
  // word but refuses it; "ಕಿಟಕಿ ಮುಚ್ಚಿ" names the window and closes it.
  // The world does what was actually said (§9).
  for (const trap of gate.wrongMeaning) {
    if (anyFormMatches(trap.forms, tokenSet)) {
      return missVerdict(gate, base, priorMisses, {
        outcome: 'wrong-meaning',
        intentScore: 0,
        confidence: 0.95,
        matchedConcepts: matchedIds(gate, tokenSet),
        saidGloss: trap.saidGloss,
        feedback: `${capitalize(trap.saidGloss)}. ${trap.worldDoes}`,
        effect: gate.effects.onWrongMeaning,
      });
    }
  }

  const required = gate.concepts.filter((c) => !c.optional);
  const matched = required.filter((c) => anyFormMatches(c.forms, tokenSet));
  const missing = required.filter((c) => !matched.includes(c));
  const intentScore = required.length === 0 ? 1 : matched.length / required.length;

  const hasBlunt = anyFormMatches(gate.bluntForms, tokenSet);
  const hasPolite = anyFormMatches(gate.politeForms, tokenSet);
  // Self-correction ("ēḷu… ēḷi") lands polite: the last manner wins.
  const politeness: Politeness =
    gate.bluntForms.length === 0 && gate.politeForms.length === 0
      ? 'neutral'
      : hasPolite
        ? 'polite'
        : hasBlunt
          ? 'blunt'
          : 'neutral';

  if (missing.length === 0) {
    if (politeness === 'blunt') {
      return {
        ...base,
        outcome: 'half',
        intentScore,
        politeness,
        confidence: 0.95,
        countsAsMiss: false,
        matchedConcepts: matched.map((c) => c.id),
        missingConcepts: [],
        feedback: gate.feedback.half,
        showPoliteForm: gate.target.native,
        effect: gate.effects.onHalf,
      };
    }
    return {
      ...base,
      outcome: 'pass',
      intentScore,
      politeness,
      confidence: tokens.length > matched.length + 2 ? 0.9 : 0.98, // codemix still passes
      countsAsMiss: false,
      matchedConcepts: matched.map((c) => c.id),
      missingConcepts: [],
      feedback: gate.feedback.pass,
      effect: gate.effects.onPass,
    };
  }

  // No target word at all: English-only gets friendly puzzlement and the
  // word shown again (not a miss); anything else is a shrug + clue (miss).
  if (matched.length === 0 && tokens.every((t) => ENGLISH_HINTS.has(t))) {
    return {
      ...base,
      outcome: 'english-only',
      intentScore: 0,
      politeness: 'n/a',
      confidence: 0.85,
      countsAsMiss: false,
      matchedConcepts: [],
      missingConcepts: missing.map((c) => c.id),
      feedback: gate.feedback.englishOnly,
      showPoliteForm: gate.target.native,
      effect: gate.effects.onMiss,
    };
  }

  return missVerdict(gate, base, priorMisses, {
    intentScore,
    confidence: matched.length > 0 ? 0.9 : 0.75,
    matchedConcepts: matched.map((c) => c.id),
    missingConcepts: missing.map((c) => c.id),
    feedback:
      matched.length > 0
        ? `Part of it landed. ${gate.feedback.missClue}`
        : `A shrug, then a clue. ${gate.feedback.missClue}`,
  });
}

function requiredIds(gate: Gate): string[] {
  return gate.concepts.filter((c) => !c.optional).map((c) => c.id);
}

function matchedIds(gate: Gate, tokenSet: ReadonlySet<string>): string[] {
  return gate.concepts
    .filter((c) => anyFormMatches(c.forms, tokenSet))
    .map((c) => c.id);
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

interface MissArgs {
  outcome?: 'miss' | 'wrong-meaning';
  intentScore: number;
  confidence: number;
  matchedConcepts: string[];
  missingConcepts?: string[];
  saidGloss?: string;
  feedback: string;
  effect?: GateEffect;
  countsAsMiss?: boolean;
}

function missVerdict(
  gate: Gate,
  base: { gateId: string; spoken: boolean; mode: AttemptMode; revealFullLine: boolean; letThrough: boolean },
  priorMisses: number,
  args: MissArgs,
): Verdict {
  const countsAsMiss = args.countsAsMiss ?? true;
  const thirdMiss = countsAsMiss && priorMisses + 1 >= MISSES_BEFORE_REVEAL;
  return {
    ...base,
    outcome: args.outcome ?? 'miss',
    intentScore: args.intentScore,
    politeness: 'n/a',
    confidence: args.confidence,
    countsAsMiss,
    matchedConcepts: args.matchedConcepts,
    missingConcepts: args.missingConcepts ?? requiredIds(gate).filter((id) => !args.matchedConcepts.includes(id)),
    saidGloss: args.saidGloss,
    feedback: thirdMiss
      ? `${args.feedback} Here is the whole line: ${gate.target.native} (${gate.target.roman}) — ${gate.target.gloss}. Through you go; it will come back later.`
      : args.feedback,
    showPoliteForm: thirdMiss ? gate.target.native : undefined,
    effect: args.effect ?? gate.effects.onMiss,
    revealFullLine: thirdMiss,
    letThrough: thirdMiss,
    scheduleReturn: thirdMiss
      ? { gateId: gate.id, afterMinutes: RETURN_AFTER_MINUTES, reason: 'three misses — bring it back later' }
      : undefined,
  };
}
