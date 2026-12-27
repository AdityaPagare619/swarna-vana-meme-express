// Native Twin reference samples MUST be WAV for Sarvam IVC create
// (docs.sarvam.ai create-voice, 27 Dec 2026: WAV/MP3/FLAC/OPUS/AAC/
// MULAW/ALAW/LINEAR16 — NO webm, which MediaRecorder produces by
// default; min 5s, prefer 10–15s; silent clips fail 422 volume check).
// So every twin sample — recorded or uploaded, any audio/* — is decoded
// via AudioContext and re-encoded here as 24kHz mono PCM16 WAV.

export const TWIN_WAV_SAMPLE_RATE = 24_000;
export const TWIN_MIN_SEC = 5;
export const TWIN_MAX_SEC = 15;
/** Below this RMS the clip is effectively silent (Sarvam volume check). */
export const TWIN_SILENCE_RMS_DBFS = -45;

export interface WavSample {
  audioBase64: string;
  mimeType: 'audio/wav';
  durationSec: number;
  rmsDbfs: number;
  peakDbfs: number;
  /** True when level is likely too quiet for Sarvam's volume check. */
  tooQuiet: boolean;
}

export function analyzeLevels(samples: Float32Array): { rmsDbfs: number; peakDbfs: number } {
  let sum = 0, peak = 0;
  for (const v of samples) { sum += v * v; peak = Math.max(peak, Math.abs(v)); }
  const rms = samples.length ? Math.sqrt(sum / samples.length) : 0;
  const db = (x: number) => (x <= 0 ? -Infinity : 20 * Math.log10(x));
  return { rmsDbfs: db(rms), peakDbfs: db(peak) };
}

/** Downmix channels + linear-resample to target rate (pure, testable). */
export function toMonoResampled(
  channels: Float32Array[], srcRate: number, dstRate = TWIN_WAV_SAMPLE_RATE,
): Float32Array {
  const frames = channels[0]?.length ?? 0;
  const mono = new Float32Array(frames);
  for (const ch of channels) for (let i = 0; i < frames; i++) mono[i] += ch[i] / channels.length;
  if (srcRate === dstRate) return mono;
  const outLen = Math.max(1, Math.round(frames * dstRate / srcRate));
  const out = new Float32Array(outLen);
  const ratio = srcRate / dstRate;
  for (let i = 0; i < outLen; i++) {
    const pos = i * ratio, lo = Math.floor(pos), frac = pos - lo;
    const a = mono[lo] ?? 0, b = mono[Math.min(frames - 1, lo + 1)] ?? a;
    out[i] = a + (b - a) * frac;
  }
  return out;
}

/** Encode mono Float32 [-1,1] as PCM16 WAV bytes (pure, testable). */
export function encodeWavPcm16(samples: Float32Array, sampleRate = TWIN_WAV_SAMPLE_RATE): Uint8Array {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const v = new DataView(bytes.buffer);
  const tag = (off: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); };
  tag(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); tag(8, 'WAVE');
  tag(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
  v.setUint16(22, 1, true); v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  tag(36, 'data'); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, Math.round(s * 32767), true);
  }
  return bytes;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000)
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** Duration gate shared by record + upload (Sarvam min 5s, our cap 15s). */
export function twinDurationError(durationSec: number): string | null {
  if (!Number.isFinite(durationSec) || durationSec <= 0)
    return 'Could not read that clip’s length — try a 5–15 second recording (10–15s works best).';
  const r = Math.round(durationSec * 10) / 10;
  if (r < TWIN_MIN_SEC)
    return `That clip is ${r.toFixed(1)}s — Sarvam needs at least ${TWIN_MIN_SEC}s of voice (10–15s works best). Record a full sentence or two.`;
  if (r > TWIN_MAX_SEC)
    return `That clip is ${r.toFixed(1)}s — twin samples cap at ${TWIN_MAX_SEC}s. Trim it and try again.`;
  return null;
}

/**
 * Decode any audio blob (webm/opus/mp4/mp3/wav…) and re-encode as
 * 24kHz mono WAV. Throws user-facing Error on decode/duration failure.
 */
export async function blobToWavSample(blob: Blob): Promise<WavSample> {
  const Ctx = typeof window !== 'undefined'
    ? window.AudioContext
      || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    : undefined;
  if (!Ctx) throw new Error('This browser cannot convert audio to WAV — try Chrome/Edge/Safari latest.');
  const ctx = new Ctx();
  try {
    let decoded: AudioBuffer;
    try {
      decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
    } catch {
      throw new Error('Could not decode that audio — try an mp3, m4a or wav clip of 5–15 seconds.');
    }
    const durErr = twinDurationError(decoded.duration);
    if (durErr) throw new Error(durErr);
    const channels = Array.from({ length: decoded.numberOfChannels }, (_, i) => decoded.getChannelData(i));
    const mono = toMonoResampled(channels, decoded.sampleRate);
    const { rmsDbfs, peakDbfs } = analyzeLevels(mono);
    return {
      audioBase64: bytesToBase64(encodeWavPcm16(mono)),
      mimeType: 'audio/wav',
      durationSec: Math.round(decoded.duration * 100) / 100,
      rmsDbfs, peakDbfs,
      tooQuiet: rmsDbfs < TWIN_SILENCE_RMS_DBFS,
    };
  } finally {
    try { void ctx.close(); } catch { /* ignore */ }
  }
}

export const QUIET_WARNING =
  '⚠ That sample sounds very quiet/silent — Sarvam may reject it (volume check). Speak closer to the mic, or upload a louder clip.';
