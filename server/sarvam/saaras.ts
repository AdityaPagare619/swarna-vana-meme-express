// Saaras v4 — codemix STT for bay / TTE speech (23 languages, ₹0.49/min).
// Push-to-talk clips only (no VAD — pankha noise). Mic-free parity:
// pass fallbackText (domino / quick-type) and it is used verbatim at ₹0.
//
// RESEARCH FIX B9 (docs/SARVAM_RESEARCH.md §2.4, receipt:
// https://docs.sarvam.ai/api/api-guides-tutorials/speech-to-text/how-to/keyterms):
// keyterms are capped at 50 items, ≤64 chars each, JSON list of strings —
// more (or longer) 400s with invalid_request_error. Sanitised here at the
// boundary so no caller can overshoot (orchestrator slices to 100).
// Keyterms bias, never guarantee; phrases stay single items, never
// comma-joined. REST form encoding of the JSON list is UNVERIFIED (§9.8).
// Odia stays `od-IN` on this REST path (the `or-IN` spelling is for the
// realtime WS + Dictate — research §2.4).
import type { LangCode } from '../../shared/contracts.js';
import { PRICING, SarvamValidationError, asNumber, asString, estimate, guarded, pick, sarvamFetch } from './guard.js';
import type { CallMeta } from './guard.js';
import { mockTranscript } from './mock.js';

export const SAARAS_ENDPOINT = '/speech-to-text';
export const SAARAS_MODEL = 'saaras:v4';
/** Keyterm caps (research B9): max 50 items, ≤64 chars each. */
export const SAARAS_MAX_KEYTERMS = 50;
export const SAARAS_MAX_KEYTERM_CHARS = 64;
/** Trim, drop empties/dupes, cap length and count (research B9). */
export function sanitizeKeyterms(keyterms?: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of keyterms ?? []) {
    const term = raw.trim().slice(0, SAARAS_MAX_KEYTERM_CHARS);
    if (!term || seen.has(term)) continue;
    seen.add(term);
    out.push(term);
    if (out.length >= SAARAS_MAX_KEYTERMS) break;
  }
  return out;
}

export interface SaarasInput {
  audioBase64?: string;
  audioBytes?: Uint8Array;
  mimeType?: string;
  /** Expected language; omit to let codemix detect across 23 languages. */
  lang?: LangCode;
  /** Keyterms to bias recognition (station names, food, berth numbers).
   *  Sanitised to ≤50 items × ≤64 chars before any live call (B9). */
  keyterms?: string[];
  durationSec?: number;
  /** Domino/quick-type text — mic-free parity, skips the API entirely. */
  fallbackText?: string;
  sessionId?: string;
}
export interface SaarasResult {
  transcript: string;
  languageCode: string;
  confidence?: number;
  meta: CallMeta;
}

export async function transcribeCodemix(input: SaarasInput): Promise<SaarasResult> {
  if (input.fallbackText?.trim()) {
    return { transcript: input.fallbackText.trim(), languageCode: input.lang ?? 'en-IN',
      meta: { product: 'saaras', source: 'seed-fallback', creditsSpent: 0, cached: false,
              model: SAARAS_MODEL, latencyMs: 0 } };
  }
  if (!input.audioBase64 && !input.audioBytes)
    throw new SarvamValidationError('saaras: provide audioBase64/audioBytes or fallbackText');

  const keyterms = sanitizeKeyterms(input.keyterms);
  const { data, meta } = await guarded({
    product: 'saaras', sessionId: input.sessionId, model: SAARAS_MODEL,
    estimatedInr: estimate.minutes(PRICING.saarasPerMin, input.durationSec ?? 10),
    fallback: () => ({ transcript: mockTranscript(input.lang ?? 'en-IN', keyterms.join(',')),
                       languageCode: input.lang ?? 'en-IN', confidence: 0.92 }),
    live: async () => {
      const bytes = input.audioBytes ??
        Uint8Array.from(atob(input.audioBase64 as string), (c) => c.charCodeAt(0));
      const form = new FormData();
      form.append('file', new Blob([bytes as BlobPart], { type: input.mimeType ?? 'audio/webm' }), 'clip.webm');
      form.append('model', SAARAS_MODEL);
      form.append('mode', 'codemix');
      if (input.lang) form.append('language_code', input.lang);
      if (keyterms.length) form.append('keyterms', JSON.stringify(keyterms));
      const res = await sarvamFetch(SAARAS_ENDPOINT, { method: 'POST', body: form });
      const transcript = asString(pick(res, 'transcript')) ?? asString(pick(res, 'text'));
      if (!transcript) throw new Error('saaras: live response had no transcript');
      return { transcript,
               languageCode: asString(pick(res, 'language_code')) ?? input.lang ?? 'en-IN',
               confidence: asNumber(pick(res, 'confidence')) };
    },
  });
  return { ...data, meta };
}
