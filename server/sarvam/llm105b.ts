// Sarvam-105B — NPC brain (₹10 in / ₹0.25 cached / ₹25 out per 1M tokens,
// introductory pricing through end of 2026 — research §2.6/§6).
// Strict JSON contract so native script, phonetic and gloss never bleed
// into each other. Unparseable or romanized live output degrades to the
// seed reply — the player always gets a warm in-character answer.
//
// RESEARCH FIX B14 (docs/SARVAM_RESEARCH.md §2.6, receipts:
// https://docs.sarvam.ai/api/token-factory/models/sarvam-105b ·
// https://docs.sarvam.ai/api/token-factory/chat-completions): new
// integrations use POST /v2/chat/completions (the /v1 path is legacy),
// and NPC turns run on `sarvam-105b-conversations` — 32K ctx, reasoning
// always off, post-trained for real-time dialogue/voice agents, same
// price. The flagship `sarvam-105b` (128K, hybrid reasoning; reasoning
// tokens billed as output) is for offline content generation. Model is
// env-selectable via SARVAM_LLM_MODEL (same knob as server/streaming.ts).
// Exact response_format support on Conversations is UNVERIFIED (§9.3) —
// json_object is requested, but parseNpcJson + seed fallback never
// depend on it.
import type { CoachId, LangCode } from '../../shared/contracts.js';
import { SarvamValidationError, asString, estimate, guarded, pick, sarvamPostJson } from './guard.js';
import type { CallMeta } from './guard.js';
import { guessIntent, seedReply } from './mock.js';
import type { SeedIntent } from './mock.js';
import { assertNativeScript } from './bulbul.js';

export const LLM_ENDPOINT = '/v2/chat/completions';
/** NPC-turn default: reasoning-off conversational variant (research B14). */
export const LLM_MODEL = 'sarvam-105b-conversations';
/** Flagship 128K hybrid-reasoning model — offline generation, not turns. */
export const LLM_FLAGSHIP_MODEL = 'sarvam-105b';
/** Strict allowlist for NPC reply intents; unknown values normalize to 'chat'. */
export const ALLOWED_INTENTS: readonly SeedIntent[] = [
  'greet', 'ask-where', 'numbers', 'order', 'polite',
  'time', 'negotiate', 'thank', 'chat',
];
const ALLOWED_INTENT_SET = new Set<string>(ALLOWED_INTENTS);
export function normalizeIntent(raw?: string): SeedIntent {
  const cleaned = raw?.trim().toLowerCase();
  return cleaned && ALLOWED_INTENT_SET.has(cleaned) ? (cleaned as SeedIntent) : 'chat';
}
/** Env-selectable model (SARVAM_LLM_MODEL), defaulting to Conversations. */
export function llmModel(): string {
  const env = typeof process !== 'undefined' ? process.env?.SARVAM_LLM_MODEL : undefined;
  return env?.trim() ? env.trim() : LLM_MODEL;
}

export interface NpcInput {
  lang: LangCode;
  coach: CoachId;
  npc: string;
  playerText: string;
  routeId?: string;
  clippedWords?: string[];
  /** Short recent turns, oldest first — kept small to protect credits. */
  history?: Array<{ role: 'player' | 'npc'; text: string }>;
  /** Optional extra system instructions (lesson framing, coach notes). */
  extraSystem?: string;
  /** Optional response_format override; defaults to 'json_object'. */
  responseFormat?: 'json_object' | 'none';
  /** Override the env/default model for this call (research B14). */
  model?: string;
  sessionId?: string;
}
export interface NpcReply {
  native: string;
  phonetic: string;
  gloss: string;
  intent: SeedIntent;
  masteredWord?: string;
  /** Optional structured lesson fields (warm recast, tip, cultural hook, mini-challenge). */
  recast?: string;
  tip?: string;
  culturalHook?: string;
  miniChallenge?: string;
  meta: CallMeta;
}

export function buildNpcPrompt(o: NpcInput): { system: string; user: string } {
  const register = { A1: 'polite and slow', B2: 'warm family gossip',
    S2: 'fast colloquial sleeper-coach', PC: 'pantry-car chaos, kind',
    PLATFORM: '60-second platform rush' }[o.coach];
  const system = [
    `You are ${o.npc}, a character on an Indian train teaching ${o.lang} by living it.`,
    `Register: ${register}. Reply in 1–2 short sentences. Zero guilt: mistakes get warmth + the correct phrase.`,
    `native MUST be ${o.lang} in its native script only — never romanized.`,
    'Respond with STRICT JSON only, no markdown fences:',
    '{"native":"...","phonetic":"roman transliteration","gloss":"plain English","intent":"greet|ask-where|numbers|order|polite|time|negotiate|thank|chat","masteredWord":"clipped word the player used correctly, or omit","recast":"optional gentle corrected phrasing","tip":"optional brief usage tip","culturalHook":"optional brief cultural note","miniChallenge":"optional playful follow-up prompt"}',
    o.clippedWords?.length ? `Words the player has clipped: ${o.clippedWords.join(', ')}` : '',
    o.extraSystem?.trim() ? o.extraSystem.trim() : '',
  ].filter(Boolean).join('\n');
  const history = (o.history ?? []).slice(-6)
    .map((h) => `${h.role}: ${h.text}`).join('\n');
  return { system, user: [history, `player: ${o.playerText}`].filter(Boolean).join('\n') };
}

/** Parse + validate the strict-JSON NPC contract. Throws on any breach.
 *  Normalizes unknown intents to 'chat' and preserves optional lesson fields. */
export function parseNpcJson(text: string, lang: LangCode): Omit<NpcReply, 'meta'> {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  let obj: unknown;
  try { obj = JSON.parse(cleaned); }
  catch { throw new SarvamValidationError('llm105b: reply was not strict JSON'); }
  const native = asString(pick(obj, 'native'));
  const phonetic = asString(pick(obj, 'phonetic'));
  const gloss = asString(pick(obj, 'gloss'));
  if (!native || !phonetic || !gloss)
    throw new SarvamValidationError('llm105b: JSON missing native/phonetic/gloss');
  assertNativeScript(native, lang); // romanized native = contract breach
  const recast = asString(pick(obj, 'recast'));
  const tip = asString(pick(obj, 'tip'));
  const culturalHook = asString(pick(obj, 'culturalHook'));
  const miniChallenge = asString(pick(obj, 'miniChallenge'));
  return {
    native, phonetic, gloss,
    intent: normalizeIntent(asString(pick(obj, 'intent'))),
    masteredWord: asString(pick(obj, 'masteredWord')),
    ...(recast ? { recast } : {}),
    ...(tip ? { tip } : {}),
    ...(culturalHook ? { culturalHook } : {}),
    ...(miniChallenge ? { miniChallenge } : {}),
  };
}

export async function npcReply(o: NpcInput): Promise<NpcReply> {
  if (!o.playerText.trim()) throw new SarvamValidationError('llm105b: playerText is empty');
  const prompt = buildNpcPrompt(o);
  const model = o.model ?? llmModel();
  const useJsonObject = (o.responseFormat ?? 'json_object') === 'json_object';
  const { data, meta } = await guarded<Omit<NpcReply, 'meta'>>({
    product: 'llm105b', sessionId: o.sessionId, model,
    estimatedInr: estimate.llm(prompt.system.length + prompt.user.length),
    fallback: () => {
      const intent = guessIntent(o.playerText);
      const seed = seedReply(o.lang, intent, o.playerText);
      const lower = o.playerText.toLowerCase();
      const masteredWord = (o.clippedWords ?? [])
        .find((w) => w && lower.includes(w.toLowerCase()));
      return { ...seed, intent, masteredWord };
    },
    live: async (signal) => {
      const res = await sarvamPostJson(LLM_ENDPOINT, {
        // B14: /v2 + Conversations default; temp 0.6 is its documented
        // default for colloquial Indic dialogue (research §2.6).
        model, temperature: 0.6, max_tokens: 300,
        ...(useJsonObject ? { response_format: { type: 'json_object' } } : {}),
        messages: [
          { role: 'system', content: prompt.system },
          { role: 'user', content: prompt.user },
        ],
      }, { signal });
      const content = asString(pick(res, 'choices', '0', 'message', 'content'))
        ?? asString((pick(res, 'choices') as unknown[] | undefined)?.[0] &&
                    pick((pick(res, 'choices') as unknown[])[0], 'message', 'content'));
      if (!content) throw new Error('llm105b: live response had no message content');
      return parseNpcJson(content, o.lang);
    },
  });
  return { ...data, meta };
}
