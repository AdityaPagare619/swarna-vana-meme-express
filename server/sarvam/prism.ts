// Sarvam Prism — ultra-fast System-1 referee (₹4/1M input tokens, ₹0 out).
// Three primitives (choice / score / noul) plus refereeTurn(), the
// game-facing verdict that drives NPC animation (nod/laugh/lean) while
// 105B + Bulbul generate the full reply — masking TTS latency.
//
// RESEARCH FIX B1 (docs/SARVAM_RESEARCH.md §0/§2.7, receipt:
// https://docs.sarvam.ai/api/token-factory/decisions-api): the live API is
// POST /v2/systemone with {model, state, questions:{id:{type, instructions,
// criteria}}} — NOT POST /prism with {type, input, options}. One call
// answers many typed questions and the state is billed once, so
// refereeTurn() is a SINGLE multi-question call (intent + politeness +
// used-clipped-word), not two/three separate calls. Threshold on the
// returned probability, not confidence. Exact `criteria` payload spelling
// and the answer envelope are UNVERIFIED in public docs (§9) — request
// follows the documented typed-question shape and parsing below is
// defensive (answers/results/questions envelopes, argmax over a
// probabilities map) until the live smoke pins it. "~44 ms" latency is a
// brief claim, UNVERIFIED — measure at smoke.
import type { CoachId, LangCode } from '../../shared/contracts.js';
import { PRICING, SarvamValidationError, asNumber, asString, estimate, guarded, sarvamPostJson } from './guard.js';
import type { CallMeta } from './guard.js';
import { guessIntent } from './mock.js';
import type { SeedIntent } from './mock.js';

export const PRISM_ENDPOINT = '/v2/systemone';
export const PRISM_MODEL = 'sarvam-prism';

export interface PrismUsage {
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
}
export interface PrismChoiceInput {
  input: string;
  question: string;
  choices: string[];
  /** Optional descriptions keyed by choice label for the live wire map. */
  descriptions?: Record<string, string>;
  sessionId?: string;
}
export interface PrismChoiceResult { choice: string; confidence?: number; usage?: PrismUsage; meta: CallMeta }
export interface PrismScoreInput { input: string; question: string; min?: number; max?: number; sessionId?: string }
export interface PrismScoreResult { score: number; usage?: PrismUsage; meta: CallMeta }
export interface PrismNoulInput { input: string; question: string; sessionId?: string }
export interface PrismNoulResult { answer: boolean; probability: number; usage?: PrismUsage; meta: CallMeta }

/** One typed question in a /v2/systemone call (Context7-verified schema):
 *  - choice.criteria on the wire is an object map `{label: description}`
 *  - score.criteria is ordered level labels (2–10 levels)
 *  - noul.criteria is optional text describing what "yes" means */
export interface PrismQuestion {
  type: 'choice' | 'score' | 'noul';
  instructions: string;
  criteria?: string[] | Record<string, string> | string;
}
export type PrismQuestions = Record<string, PrismQuestion>;
/** Parsed answers keyed by question id; fields present per question type. */
export interface PrismAnswer {
  choice?: string;
  confidence?: number;
  score?: number;
  /** True when the live API returned a `legend` map (0..len-1 index float). */
  scoreIsIndex?: boolean;
  legend?: Record<string, string>;
  probability?: number;
}
export type PrismAnswers = Record<string, PrismAnswer>;

const est = (s: string): number => estimate.tokens(PRICING.prismPer1mTokens, s.length + 200);

const asRecord = (v: unknown): Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v)
    ? (v as Record<string, unknown>) : {};

/** Convert PrismQuestion definitions to the verified /v2/systemone wire shape.
 *  In particular, `choice.criteria` MUST be an object map `{label: description}`. */
function serializeQuestions(questions: PrismQuestions): Record<string, unknown> {
  const wire: Record<string, unknown> = {};
  for (const [id, q] of Object.entries(questions)) {
    if (q.type === 'choice') {
      const criteriaMap = Array.isArray(q.criteria)
        ? Object.fromEntries(q.criteria.map((c) => [c, c]))
        : q.criteria && typeof q.criteria === 'object'
          ? { ...q.criteria }
          : undefined;
      wire[id] = {
        type: 'choice',
        instructions: q.instructions,
        ...(criteriaMap ? { criteria: criteriaMap } : {}),
      };
    } else {
      wire[id] = {
        type: q.type,
        instructions: q.instructions,
        ...(q.criteria !== undefined ? { criteria: q.criteria } : {}),
      };
    }
  }
  return wire;
}

function parseUsage(raw: unknown): PrismUsage | undefined {
  const u = asRecord(raw);
  const inputTokens = asNumber(u.input_tokens) ?? asNumber(u.prompt_tokens);
  const outputTokens = asNumber(u.output_tokens) ?? asNumber(u.completion_tokens);
  const totalTokens = asNumber(u.total_tokens);
  if (inputTokens === undefined && outputTokens === undefined && totalTokens === undefined)
    return undefined;
  return { inputTokens, outputTokens, totalTokens };
}

/** Parse one answer object matching verified /v2/systemone shapes:
 *  - noul:   {"type":"noul","noul":0.9782}
 *  - score:  {"type":"score","score":3.832,"legend":{"0":...}} (0..len-1 float)
 *  - choice: {"type":"choice","choice":...} (or probabilities map) */
function parseAnswer(raw: unknown, q: PrismQuestion): PrismAnswer {
  const a = asRecord(raw);
  const probs = asRecord(a.probabilities ?? a.scores);
  const probEntries = Object.entries(probs)
    .map(([k, v]) => [k, asNumber(v) ?? 0] as const)
    .filter(([, v]) => v > 0);
  const out: PrismAnswer = {};
  if (q.type === 'choice') {
    out.choice = asString(a.choice) ?? asString(a.answer) ?? asString(a.value)
      ?? [...probEntries].sort((x, y) => y[1] - x[1])[0]?.[0];
    out.confidence = asNumber(a.confidence)
      ?? (out.choice ? asNumber(probs[out.choice]) : undefined);
  } else if (q.type === 'score') {
    const rawLegend = asRecord(a.legend);
    const legendEntries = Object.entries(rawLegend)
      .filter((entry): entry is [string, string] => typeof entry[1] === 'string');
    if (legendEntries.length > 0) {
      out.legend = Object.fromEntries(legendEntries);
      out.scoreIsIndex = true;
    }
    const levels = Array.isArray(q.criteria) ? q.criteria : [];
    const numeric = levels.map((l) => Number(l));
    const weighted = probEntries.length && numeric.every(Number.isFinite)
      ? probEntries.reduce((sum, [k, p]) => {
          const i = levels.indexOf(k);
          return i >= 0 ? sum + p * (numeric[i] as number) : sum;
        }, 0) / Math.max(probEntries.reduce((s, [, p]) => s + p, 0), Number.EPSILON)
      : undefined;
    out.score = asNumber(a.score) ?? asNumber(a.value) ?? asNumber(a.answer) ?? weighted;
    out.confidence = asNumber(a.confidence);
  } else {
    // Verified noul shape: {"type":"noul","noul":0.9782}
    out.probability = asNumber(a.noul) ?? asNumber(a.probability) ?? asNumber(a.value)
      ?? (typeof a.answer === 'boolean' ? (a.answer ? 1 : 0) : asNumber(a.answer));
    out.confidence = asNumber(a.confidence);
  }
  return out;
}

/** Live /v2/systemone call: state billed once for all questions (B1). */
async function prismLive(
  state: string, questions: PrismQuestions, signal?: AbortSignal,
): Promise<{ answers: PrismAnswers; usage?: PrismUsage }> {
  const res = await sarvamPostJson(PRISM_ENDPOINT, {
    model: PRISM_MODEL, state, questions: serializeQuestions(questions),
  }, { signal });
  const root = asRecord(res);
  const envelope = asRecord(root.answers ?? root.results ?? root.questions ?? root);
  const answers: PrismAnswers = {};
  const single = Object.keys(questions).length === 1;
  for (const [id, q] of Object.entries(questions))
    answers[id] = parseAnswer(envelope[id] ?? (single ? root : undefined), q);
  return { answers, usage: parseUsage(root.usage) };
}

/** Normalise a raw score answer into [min, max].
 *  When `scoreIsIndex` is true (verified `legend` present), `raw` is a
 *  0..len-1 float index and maps linearly to [min, max]. Otherwise, if
 *  `raw` is already within [min, max] it is kept directly. */
function normaliseScore(raw: number, min: number, max: number, scoreIsIndex = false): number {
  const levels = max - min + 1;
  const v = scoreIsIndex
    ? min + (Math.min(levels - 1, Math.max(0, raw)) / (levels - 1)) * (max - min)
    : raw >= min && raw <= max ? raw
    : raw >= 0 && raw <= 1 ? min + raw * (max - min)
    : raw >= 0 && raw <= levels - 1 ? min + (raw / (levels - 1)) * (max - min)
    : raw;
  return Math.min(max, Math.max(min, v));
}

export async function prismChoice(o: PrismChoiceInput): Promise<PrismChoiceResult> {
  if (o.choices.length < 2 || o.choices.length > 255)
    throw new SarvamValidationError('prism choice: need 2–255 choices (research §2.7)');
  const criteriaMap = Object.fromEntries(
    o.choices.map((c) => [c, o.descriptions?.[c] ?? c]),
  );
  const { data, meta } = await guarded<{ choice: string; confidence?: number; usage?: PrismUsage }>({
    product: 'prism', sessionId: o.sessionId, model: PRISM_MODEL,
    estimatedInr: est(o.input + o.question),
    cacheKey: `prism:choice:${o.question}:${o.choices.join('|')}:${o.input}`,
    fallback: () => {
      const intent = guessIntent(o.input);
      const hit = o.choices.find((c) => c.toLowerCase() === intent)
        ?? o.choices.find((c) => o.input.toLowerCase().includes(c.toLowerCase()))
        ?? (o.choices[0] as string);
      return { choice: hit, confidence: 0.8 };
    },
    live: async (signal) => {
      const { answers, usage } = await prismLive(o.input, {
        answer: { type: 'choice', instructions: o.question, criteria: criteriaMap },
      }, signal);
      const { choice, confidence } = answers.answer as PrismAnswer;
      if (!choice || !o.choices.includes(choice))
        throw new Error('prism: live choice missing or outside choices');
      return { choice, confidence, ...(usage ? { usage } : {}) };
    },
  });
  return { ...data, meta };
}

export async function prismScore(o: PrismScoreInput): Promise<PrismScoreResult> {
  const min = o.min ?? 2, max = o.max ?? 10;
  if (min < 2 || max > 10 || min >= max)
    throw new SarvamValidationError(`prism score: range must sit within 2–10 (got ${min}–${max})`);
  const levels = Array.from({ length: max - min + 1 }, (_, i) => String(min + i));
  const { data, meta } = await guarded<{ score: number; usage?: PrismUsage }>({
    product: 'prism', sessionId: o.sessionId, model: PRISM_MODEL,
    estimatedInr: est(o.input + o.question),
    cacheKey: `prism:score:${min}-${max}:${o.question}:${o.input}`,
    fallback: () => ({ score: mockPoliteness(o.input, min, max) }),
    live: async (signal) => {
      const { answers, usage } = await prismLive(o.input, {
        answer: { type: 'score', instructions: o.question, criteria: levels },
      }, signal);
      const ans = answers.answer as PrismAnswer;
      if (ans.score === undefined) throw new Error('prism: live score missing');
      return {
        score: normaliseScore(ans.score, min, max, ans.scoreIsIndex),
        ...(usage ? { usage } : {}),
      };
    },
  });
  return { ...data, meta };
}

export async function prismNoul(o: PrismNoulInput): Promise<PrismNoulResult> {
  const { data, meta } = await guarded<{ answer: boolean; probability: number; usage?: PrismUsage }>({
    product: 'prism', sessionId: o.sessionId, model: PRISM_MODEL,
    estimatedInr: est(o.input + o.question),
    cacheKey: `prism:noul:${o.question}:${o.input}`,
    fallback: () => {
      const p = /\b(yes|haan|ha|aama|houdu|ho|hya|athe|avunu|haanji)\b/i.test(o.input) ? 0.9 : 0.2;
      return { answer: p >= 0.5, probability: p };
    },
    live: async (signal) => {
      const { answers, usage } = await prismLive(o.input, {
        answer: { type: 'noul', instructions: o.question },
      }, signal);
      const probability = (answers.answer as PrismAnswer).probability;
      if (probability === undefined) throw new Error('prism: live noul missing');
      const p = Math.min(1, Math.max(0, probability));
      return { answer: p >= 0.5, probability: p, ...(usage ? { usage } : {}) };
    },
  });
  return { ...data, meta };
}

/** Mock politeness heuristic, scaled into the requested score range. */
export function mockPoliteness(text: string, min = 2, max = 10): number {
  const t = text.toLowerCase();
  let s = 0.45;
  if (/(please|thank|धन्यवाद|ಧನ್ಯವಾದ|நன்றி|নന്ദി|kripya|dayavittu)/.test(t)) s += 0.3;
  if (/(namaste|namaskar|vanakkam|hello|नमस्ते|ನಮಸ್ಕಾರ|வணக்கம்)/.test(t)) s += 0.15;
  if (/(jaldi|quick|hurry|abhi|now!)/.test(t)) s -= 0.2;
  if (text.trim().split(/\s+/).length >= 4) s += 0.1;
  return Math.round((min + Math.min(1, Math.max(0, s)) * (max - min)) * 10) / 10;
}

export interface RefereeInput {
  playerText: string;
  lang: LangCode;
  coach?: CoachId;
  clippedWords?: string[];
  sessionId?: string;
}
export interface RefereeResult {
  intent: SeedIntent | string;
  /** 2–10 Prism score scale (contracts TurnResponse.prism.politeness). */
  politeness: number;
  masteredWord?: string;
  /** Animation hint for the puppet rig, derived from the verdict. */
  reaction: 'nod' | 'laugh' | 'lean-in' | 'warm-correct';
  usage?: PrismUsage;
  meta: CallMeta;
}

export const REFEREE_INTENTS = ['greet', 'ask-where', 'numbers', 'order', 'polite',
  'time', 'negotiate', 'thank', 'chat'] as const;

/** One-call referee: intent (choice) + politeness (score) + mastery
 *  (noul, only when the player has clipped words) in a SINGLE
 *  /v2/systemone call — state billed once (research B1/§3.4). Mock =
 *  local heuristics, same result shape. */
export async function refereeTurn(o: RefereeInput): Promise<RefereeResult> {
  const clipped = (o.clippedWords ?? []).filter((w) => w.trim());
  const lower = o.playerText.toLowerCase();
  const presentWord = clipped.find((w) => lower.includes(w.toLowerCase()));
  const state = [
    `Indian train coach ${o.coach ?? 'B2'}. Target language ${o.lang}.`,
    clipped.length ? `Words the player is learning: ${clipped.join(', ')}.` : '',
    `Player says: ${o.playerText}`,
  ].filter(Boolean).join('\n');
  const questions: PrismQuestions = {
    intent: {
      type: 'choice',
      instructions: `What speech act is this ${o.lang} train passenger performing?`,
      criteria: [...REFEREE_INTENTS],
    },
    politeness: {
      type: 'score',
      instructions: 'How polite and warm is this utterance for an Indian train coach? Score 2 (rude) to 10 (very warm).',
      criteria: ['2', '3', '4', '5', '6', '7', '8', '9', '10'],
    },
    ...(clipped.length ? {
      used_clipped_word: {
        type: 'noul' as const,
        instructions: 'Did the player correctly use one of the words they are learning?',
        criteria: 'yes if a learning word appears used correctly',
      },
    } : {}),
  };
  const { data, meta } = await guarded<{
    intent: SeedIntent | string;
    politeness: number;
    masteredWord?: string;
    usage?: PrismUsage;
  }>({
    product: 'prism', sessionId: o.sessionId, model: PRISM_MODEL,
    estimatedInr: est(state),
    cacheKey: `prism:referee:${o.lang}:${o.coach ?? ''}:${clipped.join('|')}:${o.playerText}`,
    fallback: () => ({
      intent: guessIntent(o.playerText) as string,
      politeness: mockPoliteness(o.playerText),
      masteredWord: presentWord,
    }),
    live: async (signal) => {
      const { answers, usage } = await prismLive(state, questions, signal);
      const intent = answers.intent?.choice;
      if (!intent || !(REFEREE_INTENTS as readonly string[]).includes(intent))
        throw new Error('prism: live referee intent missing or outside intents');
      const rawScore = answers.politeness?.score;
      const politeness = rawScore === undefined
        ? mockPoliteness(o.playerText)
        : normaliseScore(rawScore, 2, 10, answers.politeness?.scoreIsIndex);
      // Threshold on probability, not confidence (research §2.7); the word
      // must also literally appear before we claim mastery.
      const pUsed = answers.used_clipped_word?.probability;
      return {
        intent, politeness,
        masteredWord: pUsed !== undefined && pUsed >= 0.5 ? presentWord : undefined,
        ...(usage ? { usage } : {}),
      };
    },
  });
  const reaction: RefereeResult['reaction'] =
    data.masteredWord ? 'laugh' : data.politeness >= 7 ? 'nod'
    : data.politeness <= 4 ? 'warm-correct' : 'lean-in';
  return { ...data, reaction, meta };
}
