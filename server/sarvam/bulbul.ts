// Bulbul v4 — expressive TTS (₹2/1K chars, 11 languages, pace/pitch).
// HARD RULE from the brief: never feed romanized Indian text — native
// script only, enforced here before any credit is spent. No as-IN /
// en-US (not supported by Bulbul).
//
// RESEARCH FIXES (docs/SARVAM_RESEARCH.md §2.1/§2.2, receipts:
// https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/best-practices ·
// .../text-to-speech/voices · .../models/bulbul):
//  B5: the language field is `language_code` (required). The old
//     `target_language_code` is silently ignored (unknown fields are
//     dropped), so every live call would have 400'd.
//  B6: `pitch` range is −0.5…0.5 (out-of-range 400s) — not ±12.
//     `pace` 0.5–2.0, `loudness` 0.1–2.5, `temperature` 0.01–1.0.
//  B7: v4 Flash speakers are persona IDs `<name>_<lang>_<style>` (e.g.
//     `aparna_hi_customer`); v3 short names 400 on v4 and vice versa, and
//     omitting `model` silently routes to bulbul:v3 — so model is always
//     sent explicitly and a non-persona speaker (v3 name, NPC name) is
//     replaced with the per-language persona default below, never sent.
//  B8: `bulbul:v4-pro` is UNVERIFIED — no such ID in the public model
//     list/pricing (Pro is a previewed expressive tier; Track 08 beta
//     contract not in public docs). It stays double-gated (caller flag
//     AND SARVAM_BULBUL_PRO=1) and the ID is env-overridable via
//     SARVAM_BULBUL_PRO_MODEL once the real ID is confirmed; default
//     traffic is always bulbul:v4-flash.
import type { LangCode } from '../../shared/contracts.js';
import {
  BULBUL_V4_SPEAKER_COUNT,
  DISCOVERED_VOICE_STATS,
  VERIFIED_NPC_SPEAKER_IDS,
  voiceForNpc,
  type NpcVoiceProfile,
} from '../../src/content/voices.js';
import { PRICING, SarvamValidationError, asString, estimate, guarded, pick, sarvamPostJson } from './guard.js';
import type { CallMeta } from './guard.js';
import { mockAudioBase64 } from './mock.js';

export { BULBUL_V4_SPEAKER_COUNT, DISCOVERED_VOICE_STATS, VERIFIED_NPC_SPEAKER_IDS, voiceForNpc };
export type { NpcVoiceProfile };

export const BULBUL_ENDPOINT = '/text-to-speech';
export const BULBUL_FLASH = 'bulbul:v4-flash';
/** UNVERIFIED model ID (research B8) — see header; env-overridable. */
export const BULBUL_PRO = 'bulbul:v4-pro';

/** Documented v4 default persona (research B7/§2.2). A persona's language
 *  tag is not a restriction — any persona can speak any language_code,
 *  quality varies — so this is the safe fallback for every language. */
export const BULBUL_SAFE_DEFAULT_SPEAKER = 'shubh_enhi_ads';
/** Documented Bulbul v4 Flash persona casting helpers (Context7-verified
 *  IDs only — never invent a persona ID or live calls 400). */
export const VOICE_CAST = {
  aparna_hi_customer: { id: 'aparna_hi_customer', lang: 'hi-IN' as LangCode, style: 'customer', note: 'Warm conversational Hindi' },
  anand_hi_news: { id: 'anand_hi_news', lang: 'hi-IN' as LangCode, style: 'news', note: 'Clear authoritative Hindi' },
  ishita_hi_ads: { id: 'ishita_hi_ads', lang: 'hi-IN' as LangCode, style: 'ads', note: 'Bright energetic Hindi' },
  ishita_hi_devotional: { id: 'ishita_hi_devotional', lang: 'hi-IN' as LangCode, style: 'devotional', note: 'Calm gentle Hindi' },
  spoorthi_kn_customer: { id: 'spoorthi_kn_customer', lang: 'kn-IN' as LangCode, style: 'customer', note: 'Warm Kannada (naturally ~1.2x pace)' },
  gokul_ta_narration: { id: 'gokul_ta_narration', lang: 'ta-IN' as LangCode, style: 'narration', note: 'Storytelling Tamil' },
  simran_en_customer: { id: 'simran_en_customer', lang: 'en-IN' as LangCode, style: 'customer', note: 'Natural Indian English' },
  shubh_enhi_ads: { id: 'shubh_enhi_ads', lang: 'en-IN' as LangCode, style: 'ads', note: 'Default Hinglish/en-IN fallback' },
} as const;
export type VoiceCastId = keyof typeof VOICE_CAST;

/** Per-language persona defaults, DOCUMENTED IDs ONLY (VOICE_CAST above).
 *  Languages without a documented ID fall back to the safe default until
 *  auditioned — bn/gu/pa/ml coverage is narrow (3–4 IDs each). */
export const BULBUL_DEFAULT_SPEAKERS: Partial<Record<LangCode, string>> = {
  'hi-IN': VOICE_CAST.aparna_hi_customer.id,
  'kn-IN': VOICE_CAST.spoorthi_kn_customer.id,
  'ta-IN': VOICE_CAST.gokul_ta_narration.id,
  'en-IN': VOICE_CAST.simran_en_customer.id,
};
/** Persona ID shape `<name>_<lang>_<style>` (research B7). */
const PERSONA_ID = /^[a-z][a-z0-9]*_[a-z]{2,4}_[a-z][a-z0-9_]*$/;
export const isBulbulPersonaId = (speaker: string): boolean => PERSONA_ID.test(speaker);
/** Resolve the speaker actually sent live: a valid persona ID passes
 *  through; else an NPC name resolves via the verified multi-voice table;
 *  anything else becomes the per-language documented default (research B7). */
export function resolveBulbulSpeaker(lang: LangCode, speaker?: string, npcName?: string): string {
  if (speaker && isBulbulPersonaId(speaker)) return speaker;
  if (npcName && npcName.trim()) return voiceForNpc(npcName, lang).speaker;
  return BULBUL_DEFAULT_SPEAKERS[lang] ?? BULBUL_SAFE_DEFAULT_SPEAKER;
}

export const BULBUL_LANGS: LangCode[] = ['hi-IN', 'ta-IN', 'kn-IN', 'te-IN', 'mr-IN',
  'bn-IN', 'gu-IN', 'ml-IN', 'pa-IN', 'od-IN', 'en-IN'];

// Expected Unicode block per language (hi/mr share Devanagari).
const SCRIPT_BLOCKS: Partial<Record<LangCode, [number, number]>> = {
  'hi-IN': [0x0900, 0x097f], 'mr-IN': [0x0900, 0x097f], 'bn-IN': [0x0980, 0x09ff],
  'pa-IN': [0x0a00, 0x0a7f], 'gu-IN': [0x0a80, 0x0aff], 'od-IN': [0x0b00, 0x0b7f],
  'ta-IN': [0x0b80, 0x0bff], 'te-IN': [0x0c00, 0x0c7f], 'kn-IN': [0x0c80, 0x0cff],
  'ml-IN': [0x0d00, 0x0d7f],
};

export class RomanizedTextError extends SarvamValidationError {}

/**
 * Native-script guard: for non-English languages the text must actually
 * contain that language's script and must not be mostly Latin letters.
 * Small Latin sprinkles (names, numbers, "platform 4") are tolerated.
 */
export function assertNativeScript(text: string, lang: LangCode): void {
  if (lang === 'en-IN') return;
  const block = SCRIPT_BLOCKS[lang];
  if (!block) throw new SarvamValidationError(`bulbul: unsupported language ${lang}`);
  let native = 0, latin = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp >= block[0] && cp <= block[1]) native++;
    else if ((cp >= 0x41 && cp <= 0x5a) || (cp >= 0x61 && cp <= 0x7a)) latin++;
  }
  if (native === 0 || latin > Math.max(8, native * 0.5))
    throw new RomanizedTextError(
      `bulbul/ivc: text for ${lang} must be native script, not romanized ` +
      `(native chars=${native}, latin chars=${latin}): "${text.slice(0, 60)}"`);
}

export interface BulbulInput {
  text: string;
  lang: LangCode;
  /** Persona ID `<name>_<lang>_<style>`; non-persona values are replaced
   *  with the NPC/per-language verified default, never sent (research B7). */
  speaker?: string;
  /** Optional NPC display name or archetype slug for distinct multi-voice casting. */
  npcName?: string;
  /** 0.5–2.0 (coach pace from contracts COACHES). Clamped. */
  pace?: number;
  /** −0.5…0.5 (research B6). Clamped; NaN becomes 0. */
  pitch?: number;
  /** 0.1–2.5. Clamped when set. */
  loudness?: number;
  /** 0.01–1.0, emotion dial (research §3.9). Clamped when set. */
  temperature?: number;
  /** Normalise numbers/dates/currency (research §2.1). Default true. */
  enablePreprocessing?: boolean;
  /** Pronunciation dictionary id (research §2.3), when uploaded. */
  dictId?: string;
  /** Request v4 Pro beta — honoured only with SARVAM_BULBUL_PRO=1 (B8). */
  usePro?: boolean;
  sessionId?: string;
}
export interface BulbulResult {
  audioBase64: string;
  /** data: URI ready for an <audio> element / AudioBuffer decode. */
  audioUrl: string;
  model: string;
  /** Persona ID actually used (resolved, research B7). */
  speaker: string;
  meta: CallMeta;
}

const clamp = (n: number, lo: number, hi: number, fallback: number): number =>
  Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;

export function bulbulModel(usePro?: boolean): string {
  const env = typeof process !== 'undefined' ? process.env : undefined;
  const proEnabled = env?.SARVAM_BULBUL_PRO === '1';
  // B8: Pro ID unverified — SARVAM_BULBUL_PRO_MODEL overrides once known.
  return usePro && proEnabled ? (env?.SARVAM_BULBUL_PRO_MODEL || BULBUL_PRO) : BULBUL_FLASH;
}

export async function synthesize(o: BulbulInput): Promise<BulbulResult> {
  if (!o.text.trim()) throw new SarvamValidationError('bulbul: text is empty');
  if (!BULBUL_LANGS.includes(o.lang))
    throw new SarvamValidationError(`bulbul: ${o.lang} not supported (11 languages, no as-IN/en-US)`);
  assertNativeScript(o.text, o.lang);
  const model = bulbulModel(o.usePro);
  const npcVoice = o.npcName && o.npcName.trim() ? voiceForNpc(o.npcName, o.lang) : undefined;
  const speaker = resolveBulbulSpeaker(o.lang, o.speaker, o.npcName);
  const pace = clamp(o.pace ?? npcVoice?.pace ?? 1, 0.5, 2, 1);
  const pitch = clamp(o.pitch ?? npcVoice?.pitch ?? 0, -0.5, 0.5, 0); // B6: −0.5…0.5
  const loudness = o.loudness === undefined ? undefined : clamp(o.loudness, 0.1, 2.5, 1);
  const temperature = o.temperature === undefined && npcVoice === undefined
    ? undefined
    : clamp(o.temperature ?? npcVoice?.temperature ?? 0.6, 0.01, 1, 0.6);

  const { data, meta } = await guarded({
    product: 'bulbul', sessionId: o.sessionId, model,
    estimatedInr: estimate.chars(PRICING.bulbulPer1kChars, o.text.length),
    // Ambient gossip / hawker cries repeat — cache hard. Key carries every
    // voice-shaping field so variants never collide (research §4.4).
    cacheKey: `bulbul:${model}:${o.lang}:${speaker}:${pace}:${pitch}:` +
      `${loudness ?? ''}:${temperature ?? ''}:${o.dictId ?? ''}:${o.text}`,
    fallback: () => ({ audioBase64: mockAudioBase64(), model, speaker }),
    live: async (signal) => {
      const res = await sarvamPostJson(BULBUL_ENDPOINT, {
        // B5 language_code (required) · B7 explicit model + persona speaker.
        text: o.text, language_code: o.lang, model, speaker,
        pace, pitch,
        ...(loudness !== undefined ? { loudness } : {}),
        ...(temperature !== undefined ? { temperature } : {}),
        enable_preprocessing: o.enablePreprocessing ?? true,
        ...(o.dictId ? { dict_id: o.dictId } : {}),
      }, { signal });
      const audios = pick(res, 'audios');
      const audioBase64 = asString(pick(res, 'audio'))
        ?? (Array.isArray(audios) ? asString(audios[0]) : undefined);
      if (!audioBase64) throw new Error('bulbul: live response had no audio');
      return { audioBase64, model, speaker };
    },
  });
  return { ...data, audioUrl: `data:audio/wav;base64,${data.audioBase64}`, meta };
}
