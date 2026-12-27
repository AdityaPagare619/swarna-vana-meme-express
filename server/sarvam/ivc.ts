// IVC Beta — Instant Voice Cloning, the "Native Twin" (₹2/1K chars,
// 12 languages incl. as-IN, cap 50 svc- voices, STFT watermark).
// Non-negotiables from the brief, enforced in code:
//   * explicit consent required before any clone is created
//   * native script only (romanized rejected, same guard as Bulbul)
//   * svc- voice ids NEVER logged; returned only to their owner inside
//     an HMAC-tagged stateless handle (serverless-safe, unforgeable)
//   * watermark badge surfaced on every twin utterance
//   * 1-click delete (idempotent)
//
// RESEARCH FIXES (docs/SARVAM_RESEARCH.md §2.9, receipts:
// https://docs.sarvam.ai/api/api-guides-tutorials/voice-cloning/overview ·
// .../voice-cloning/faq):
//  B4: create = POST /voices/create; SPEAK = POST /voices/clone (saved
//     `voice_id` OR inline `ref_audio`, exactly one — both 400s; we send
//     voice_id only); delete = DELETE /voices/delete/{voice_id};
//     list = GET /voices. The old /voices/speak + DELETE /voices/{id}
//     shapes do not exist.
//  B11 (receipt https://docs.sarvam.ai/api-reference/voice-cloning/detect-watermark):
//     watermark detect is a multipart `file` upload (≤10 MB, ≤120 s
//     analysis, 5 req/min, consumes NO credits), verdict
//     watermarked/not_detected/inconclusive — not JSON, not ₹0.01.
//  B12 (receipt https://docs.sarvam.ai/api-reference/voice-cloning/create-voice):
//     create expects `language` (required BCP-47), `name`, optional
//     `gender`/`style`, `remove_background_noise` (default true). There
//     is no `language_code` and no `consent` API field — consent stays
//     OUR gate (requireConsent below), never sent on the wire.
//  Speak cap is 1,000 chars/request (not Bulbul's 2,500) — enforced.
//  Whether pace/pitch are accepted on clone speak is UNVERIFIED (§9);
//  sent only when the caller sets them, clamped to Bulbul ranges.
import type { LangCode } from '../../shared/contracts.js';
import { PRICING, SarvamApiError, SarvamValidationError, asNumber, asString, estimate, guarded, pick, redact, sarvamMode, getActiveApiKey, sarvamFetch, } from './guard.js';
import type { CallMeta } from './guard.js';
import { hashString, mockAudioBase64 } from './mock.js';
import { RomanizedTextError, assertNativeScript } from './bulbul.js';

export const IVC_CREATE_ENDPOINT = '/voices/create';
/** Speak with a saved voice (docs name this "clone" — research B4). */
export const IVC_SPEAK_ENDPOINT = '/voices/clone';
/** @deprecated Docs naming: /voices/clone is the SPEAK endpoint (B4). */
export const IVC_CLONE_ENDPOINT = IVC_SPEAK_ENDPOINT;
export const IVC_LIST_ENDPOINT = '/voices';
export const IVC_WATERMARK_DETECT_ENDPOINT = '/voices/watermark/detect';
export const IVC_DELETE_ENDPOINT = (svcId: string): string =>
  `/voices/delete/${encodeURIComponent(svcId)}`;
export const IVC_MAX_VOICES = 50;
/** Speak cap per request (research §2.9) — chunk twin lines below this. */
export const IVC_MAX_SPEAK_CHARS = 1_000;
/** Sarvam create/clone formats (docs 27 Dec 2026) — webm/ogg/mp4 REJECTED. */
export const IVC_SUPPORTED_MIMES: Record<string, string> = {
  'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/mpeg': 'mp3',
  'audio/flac': 'flac', 'audio/opus': 'opus', 'audio/aac': 'aac',
  'audio/x-mulaw': 'mulaw', 'audio/basic': 'alaw', 'audio/L16': 'linear16',
};
export function ivcFileExt(mimeType?: string): string {
  const base = (mimeType ?? '').split(';')[0].trim().toLowerCase();
  const ext = IVC_SUPPORTED_MIMES[base] ?? IVC_SUPPORTED_MIMES[mimeType ?? ''];
  if (!ext) throw new SarvamValidationError(
    `ivc: unsupported audio format "${base || 'unknown'}" — Sarvam accepts WAV/MP3/FLAC/OPUS/AAC (not webm). Convert to WAV and retry.`);
  return ext;
}

export class ConsentError extends SarvamValidationError {}

export interface VoiceConsent {
  /** Must be literally true — a pre-ticked box does not count. */
  explicit: boolean;
  consentedAt: string; // ISO timestamp of the consent tap
  statement?: string;
}
export interface CloneVoiceInput {
  audioBase64?: string;
  audioBytes?: Uint8Array;
  mimeType?: string;
  lang: LangCode | 'as-IN';
  name?: string;
  /** Optional create fields (research B12). */
  gender?: string;
  style?: string;
  removeBackgroundNoise?: boolean;
  consent: VoiceConsent;
  sessionId?: string;
}
export interface CloneVoiceResult {
  /** Opaque server handle. The real svc- id stays server-side, unlogged. */
  voiceHandle: string;
  watermarked: true;
  meta: CallMeta;
}
export interface SpeakTwinInput {
  voiceHandle: string;
  /** Inline reference sample fallback (stateless speak, no saved voice). */
  refAudioBase64?: string;
  refMimeType?: string;
  text: string;
  lang: LangCode | 'as-IN';
  pace?: number;
  pitch?: number;
  loudness?: number;
  sessionId?: string;
}
export interface SpeakTwinResult {
  audioBase64: string;
  audioUrl: string;
  watermarked: true;
  /** UI badge text — honest attribution, always shown with twin audio. */
  badge: string;
  meta: CallMeta;
}

// handle -> svc- id. Memory only; never serialised, never logged.
const voiceRegistry = new Map<string, string>();
// STATELESS handle (27 Dec fix): Vercel serverless instances don't share
// memory, so an in-memory handle->svc map meant clone (instance A) then
// speak (instance B) = "unknown voice handle" — cloning appeared broken.
// The handle now carries the svc id base64url-encoded; it is only ever
// returned to the key owner who created it, never logged. Registry kept
// as same-instance cache/fallback for legacy handles.
// Handle = twin2.<b64url(svcId)>.<b64url(HMAC-ish tag)>; tag keyed by the
// owner's own API key, so handles are unforgeable across accounts and
// stateless across serverless instances. svc id reaches only its owner.
import { createHmac, timingSafeEqual } from 'node:crypto';
const handleTag = (svcId: string): string =>
  createHmac('sha256', getActiveApiKey() ?? 'sve-mock-twin').update(svcId).digest('base64url').slice(0, 22);
const encodeHandle = (svcId: string): string =>
  `twin2.${Buffer.from(svcId, 'utf8').toString('base64url')}.${handleTag(svcId)}`;
const decodeHandle = (handle: string): string | undefined => {
  if (handle.startsWith('twin2.')) {
    const [, body, tag] = handle.split('.');
    if (!body || !tag) return undefined;
    try {
      const svcId = Buffer.from(body, 'base64url').toString('utf8');
      const expect = handleTag(svcId);
      return svcId && tag.length === expect.length &&
        timingSafeEqual(Buffer.from(tag), Buffer.from(expect)) ? svcId : undefined;
    } catch { return undefined; }
  }
  return voiceRegistry.get(handle);
};

function requireConsent(consent: VoiceConsent): void {
  if (!consent || consent.explicit !== true || typeof consent.consentedAt !== 'string' || !consent.consentedAt.trim())
    throw new ConsentError(
      'ivc: explicit user consent (with ISO timestamp) is mandatory before voice cloning');
  if (!Number.isFinite(Date.parse(consent.consentedAt)))
    throw new ConsentError(
      'ivc: consent timestamp (consentedAt) must be a valid ISO date string');
}

/** Assamese uses the Bengali–Assamese Unicode block (U+0980–U+09FF, incl. ৰ/ৱ). */
function assertAssameseScript(text: string): void {
  let native = 0, latin = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp >= 0x0980 && cp <= 0x09ff) native++;
    else if ((cp >= 0x41 && cp <= 0x5a) || (cp >= 0x61 && cp <= 0x7a)) latin++;
  }
  if (native === 0 || latin > Math.max(8, native * 0.5))
    throw new RomanizedTextError(
      `ivc: text for as-IN must be native Assamese script, not romanized ` +
      `(native chars=${native}, latin chars=${latin}): "${text.slice(0, 60)}"`);
}

const clamp = (n: number, lo: number, hi: number, fallback: number): number =>
  Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;

export async function cloneVoice(o: CloneVoiceInput): Promise<CloneVoiceResult> {
  requireConsent(o.consent);
  if (!o.audioBase64 && !o.audioBytes)
    throw new SarvamValidationError('ivc: provide a reference voice clip');
  ivcFileExt(o.mimeType ?? 'audio/wav'); // webm etc. rejected by Sarvam — fail clearly here
  if (voiceRegistry.size >= IVC_MAX_VOICES)
    throw new SarvamValidationError(`ivc: voice cap (${IVC_MAX_VOICES}) reached — delete a twin first`);

  const { data, meta } = await guarded({
    product: 'ivc', sessionId: o.sessionId,
    estimatedInr: estimate.chars(PRICING.ivcPer1kChars, 200), // clone creation ≈ small flat estimate
    fallback: () => ({ svcId: `svc-mock-${hashString(`${o.name ?? o.lang}:${Date.now()}`).toString(36)}` }),
    live: async (signal) => {
      const bytes = o.audioBytes ??
        Uint8Array.from(atob(o.audioBase64 as string), (c) => c.charCodeAt(0));
      const ext = ivcFileExt(o.mimeType ?? 'audio/wav');
      const form = new FormData();
      form.append('file', new Blob([bytes as BlobPart], { type: o.mimeType ?? 'audio/wav' }), `twin.${ext}`);
      // B12: `language` (required), `name`; no language_code, no consent
      // field — consent is our own gate above, not an API field.
      form.append('language', o.lang);
      form.append('name', o.name ?? 'Native Twin');
      if (o.gender) form.append('gender', o.gender);
      if (o.style) form.append('style', o.style);
      form.append('remove_background_noise', String(o.removeBackgroundNoise ?? true));
      const res = await sarvamFetch(IVC_CREATE_ENDPOINT, { method: 'POST', body: form, signal });
      const svcId = asString(pick(res, 'voice_id')) ?? asString(pick(res, 'id'));
      if (!svcId) throw new Error('ivc: live clone response had no voice id');
      return { svcId };
    },
  });
  const handle = encodeHandle(data.svcId);
  voiceRegistry.set(handle, data.svcId);
  return { voiceHandle: handle, watermarked: true, meta };
}

export async function speakAsTwin(o: SpeakTwinInput): Promise<SpeakTwinResult> {
  const svcId = o.refAudioBase64 ? undefined : decodeHandle(o.voiceHandle);
  if (!svcId && !o.refAudioBase64) throw new SarvamValidationError('ivc: unknown voice handle (deleted or never cloned) — re-create your twin');
  if (!o.text.trim()) throw new SarvamValidationError('ivc: text is empty');
  if (o.text.length > IVC_MAX_SPEAK_CHARS)
    throw new SarvamValidationError(
      `ivc: speak text ${o.text.length} chars exceeds ${IVC_MAX_SPEAK_CHARS}/request (research §2.9) — chunk it`);
  if (o.lang === 'as-IN') assertAssameseScript(o.text);
  else assertNativeScript(o.text, o.lang);

  const pace = o.pace !== undefined ? clamp(o.pace, 0.5, 2, 1) : undefined;
  const pitch = o.pitch !== undefined ? clamp(o.pitch, -0.5, 0.5, 0) : undefined;
  const loudness = o.loudness !== undefined ? clamp(o.loudness, 0.1, 2.5, 1) : undefined;

  const { data, meta } = await guarded({
    product: 'ivc', sessionId: o.sessionId,
    estimatedInr: estimate.chars(PRICING.ivcPer1kChars, o.text.length),
    cacheKey: `ivc:${o.refAudioBase64 ? 'ref' + hashString(o.refAudioBase64) : o.voiceHandle}:${o.lang}:${pace ?? ''}:${pitch ?? ''}:${loudness ?? ''}:${o.text}`,
    fallback: () => ({ audioBase64: mockAudioBase64() }),
    live: async (signal) => {
      // Docs /voices/clone (27 Dec 2026): multipart/form-data, exactly
      // one of voice_id | ref_audio (FILE upload, not base64 JSON);
      // text + language_code form fields; response audio_b64/audio.
      const form = new FormData();
      if (o.refAudioBase64) {
        const ext = ivcFileExt(o.refMimeType ?? 'audio/wav');
        const bytes = Uint8Array.from(atob(o.refAudioBase64), (c) => c.charCodeAt(0));
        form.append('ref_audio', new Blob([bytes as BlobPart], { type: o.refMimeType ?? 'audio/wav' }), `twin-ref.${ext}`);
      } else {
        form.append('voice_id', svcId as string);
      }
      form.append('text', o.text);
      form.append('language_code', o.lang);
      if (pace !== undefined) form.append('pace', String(pace));
      if (pitch !== undefined) form.append('pitch', String(pitch));
      if (loudness !== undefined) form.append('loudness', String(loudness));
      const res = await sarvamFetch(IVC_SPEAK_ENDPOINT, { method: 'POST', body: form, signal });
      const audios = pick(res, 'audios');
      const audioBase64 = asString(pick(res, 'audio_b64')) ?? asString(pick(res, 'audio'))
        ?? (Array.isArray(audios) ? asString(audios[0]) : undefined);
      if (!audioBase64) throw new Error('ivc: live speak response had no audio');
      return { audioBase64 };
    },
  });
  return { ...data, audioUrl: `data:audio/wav;base64,${data.audioBase64}`,
           watermarked: true, badge: 'AI voice twin · watermarked', meta };
}

export type WatermarkVerdict = 'watermarked' | 'not_detected' | 'inconclusive';
export async function detectWatermark(o: {
  audioBase64: string; mimeType?: string; sessionId?: string;
}): Promise<{ watermarked: boolean; verdict: WatermarkVerdict;
               confidence?: number; meta: CallMeta }> {
  const { data, meta } = await guarded({
    // B11: detect consumes no credits (5 req/min) — estimate is ₹0.
    product: 'ivc', sessionId: o.sessionId, estimatedInr: 0,
    // Mock mode cannot verify audio watermarks — report honest inconclusive.
    fallback: () => ({ watermarked: false, verdict: 'inconclusive' as WatermarkVerdict }),
    live: async (signal) => {
      // B11: multipart `file` upload, never JSON.
      const bytes = Uint8Array.from(atob(o.audioBase64), (c) => c.charCodeAt(0));
      const form = new FormData();
      form.append('file', new Blob([bytes as BlobPart],
        { type: o.mimeType ?? 'audio/wav' }), 'twin.wav');
      const res = await sarvamFetch(IVC_WATERMARK_DETECT_ENDPOINT,
        { method: 'POST', body: form, signal });
      const rawVerdict = asString(pick(res, 'verdict')) ?? asString(pick(res, 'result'));
      const detected = pick(res, 'watermark_detected') ?? pick(res, 'detected')
        ?? pick(res, 'watermarked');
      const verdict: WatermarkVerdict =
        rawVerdict === 'watermarked' || rawVerdict === 'not_detected'
          || rawVerdict === 'inconclusive' ? rawVerdict
        : detected === true ? 'watermarked'
        : detected === false ? 'not_detected' : 'inconclusive';
      return { watermarked: verdict === 'watermarked', verdict,
               confidence: asNumber(pick(res, 'confidence')) };
    },
  });
  return { ...data, meta };
}

/** 1-click "Delete My Cloned Voice". Idempotent; safe to call twice.
 *  P0-3: NEVER removes the local handle until upstream DELETE confirms
 *  success (or in pure mock mode). On live failure, retains the handle
 *  and returns `{deleted: false, retryable: true}`. */
export async function deleteVoice(o: {
  voiceHandle: string; sessionId?: string;
}): Promise<{ deleted: boolean; retryable?: boolean; error?: string; meta: CallMeta }> {
  const svcId = decodeHandle(o.voiceHandle);
  if (!svcId)
    return { deleted: false, meta: { product: 'ivc', source: 'seed-fallback',
             creditsSpent: 0, cached: false, latencyMs: 0 } };
  const { data, meta } = await guarded({
    product: 'ivc', sessionId: o.sessionId, estimatedInr: 0,
    fallback: () => sarvamMode() === 'mock'
      ? { deleted: true }
      : { deleted: false, retryable: true, error: 'ivc delete failed upstream; handle retained for retry' },
    live: async (signal) => {
      try {
        await sarvamFetch(IVC_DELETE_ENDPOINT(svcId), { method: 'DELETE', signal });
      } catch (e) {
        // Never let an svc- id escape inside an error message, while
        // keeping SarvamApiError status/retryAfterMs intact for the guard.
        if (e instanceof SarvamApiError) {
          const safe = new SarvamApiError(e.status, redact(e.message));
          safe.retryAfterMs = e.retryAfterMs;
          throw safe;
        }
        throw new Error(redact(e instanceof Error ? e.message : 'ivc delete failed'));
      }
      return { deleted: true };
    },
  });
  if (data.deleted && (meta.source === 'live' || meta.source === 'mock'))
    voiceRegistry.delete(o.voiceHandle);
  return { ...data, meta };
}

export const twinCount = (): number => voiceRegistry.size;
