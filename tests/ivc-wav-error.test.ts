import { describe, expect, it } from 'vitest';
import { analyzeLevels, encodeWavPcm16, toMonoResampled, twinDurationError } from '../src/audio/wavSample';
import { ivcFileExt } from '../server/sarvam/ivc';
import { parseSarvamErrorDetail } from '../server/sarvam/guard';
import { validateTwinSampleDuration, TWIN_SAMPLE_MIN_SEC } from '../src/ui/voiceLab';

describe('twin WAV conversion', () => {
  it('encodes valid RIFF WAV header', () => {
    const wav = encodeWavPcm16(new Float32Array(24000).fill(0.1), 24000);
    expect(String.fromCharCode(...wav.slice(0,4))).toBe('RIFF');
    expect(String.fromCharCode(...wav.slice(8,12))).toBe('WAVE');
    expect(wav.length).toBe(44 + 48000);
  });
  it('downmixes + resamples 48k stereo to 24k mono', () => {
    const out = toMonoResampled([new Float32Array(48000).fill(0.2), new Float32Array(48000).fill(0.4)], 48000);
    expect(out.length).toBe(24000); expect(out[0]).toBeCloseTo(0.3);
  });
  it('silence analysis flags quiet', () => {
    expect(analyzeLevels(new Float32Array(1000)).rmsDbfs).toBe(-Infinity);
    expect(analyzeLevels(new Float32Array(1000).fill(0.1)).rmsDbfs).toBeGreaterThan(-45);
  });
  it('duration gate 5-15', () => {
    expect(TWIN_SAMPLE_MIN_SEC).toBe(5);
    expect(twinDurationError(3)).toContain('at least 5s');
    expect(twinDurationError(10)).toBeNull();
    expect(validateTwinSampleDuration(4).ok).toBe(false);
  });
});
describe('ivc format + error detail', () => {
  it('webm rejected, wav accepted', () => {
    expect(ivcFileExt('audio/wav')).toBe('wav');
    expect(() => ivcFileExt('audio/webm;codecs=opus')).toThrow(/not webm/);
  });
  it('422 detail parsed + sanitized', () => {
    const d = parseSarvamErrorDetail(422, { error: { code: 'VALIDATION_FAILED',
      failure_reasons: ['too quiet svc-abc123'], failed_checks: ['volume'] } });
    expect(d.code).toBe('VALIDATION_FAILED');
    expect(d.failedChecks).toEqual(['volume']);
    expect(d.failureReasons?.[0]).not.toContain('svc-abc123');
  });
});

import { cloneVoice, speakAsTwin } from '../server/sarvam/ivc';
import { resetGuardForTests } from '../server/sarvam/guard';
import { afterEach, vi } from 'vitest';

describe('ivc live wire format (mocked fetch)', () => {
  afterEach(() => { vi.unstubAllGlobals(); delete process.env.SARVAM_MODE; delete process.env.SARVAM_API_KEY; resetGuardForTests(); });
  it('create sends WAV file multipart; speak sends voice_id multipart, reads audio_b64', async () => {
    process.env.SARVAM_MODE = 'live'; process.env.SARVAM_API_KEY = 'test-key';
    const calls: { url: string; form: FormData }[] = [];
    vi.stubGlobal('fetch', async (url: string, init: { body: FormData }) => {
      calls.push({ url, form: init.body });
      const body = url.endsWith('/voices/create')
        ? { voice_id: 'svc-test123', reference_text: 'namaste' }
        : { audio_b64: Buffer.from('wav').toString('base64') };
      return { ok: true, status: 200, headers: new Headers(), text: async () => JSON.stringify(body) };
    });
    const wavB64 = Buffer.from(encodeWavPcm16(new Float32Array(24000 * 6).fill(0.1))).toString('base64');
    const c = await cloneVoice({ audioBase64: wavB64, mimeType: 'audio/wav', lang: 'hi-IN',
      consent: { explicit: true, consentedAt: new Date().toISOString() } });
    expect(c.meta.source).toBe('live');
    const file = calls[0].form.get('file') as File;
    expect(file.name).toBe('twin.wav'); expect(file.type).toBe('audio/wav');
    expect(calls[0].form.get('language')).toBe('hi-IN');
    const s = await speakAsTwin({ voiceHandle: c.voiceHandle, text: 'नमस्ते', lang: 'hi-IN' });
    expect(s.meta.source).toBe('live');
    expect(calls[1].url).toContain('/voices/clone');
    expect(calls[1].form.get('voice_id')).toBe('svc-test123');
    expect(calls[1].form.get('ref_audio')).toBeNull();
    expect(calls[1].form.get('language_code')).toBe('hi-IN');
  });
  it('422 validation detail reaches meta.error sanitized', async () => {
    process.env.SARVAM_MODE = 'live'; process.env.SARVAM_API_KEY = 'test-key';
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 422, headers: new Headers(),
      text: async () => JSON.stringify({ error: { code: 'VALIDATION_FAILED',
        failure_reasons: ['clip too quiet'], failed_checks: ['volume'] } }) }));
    const c = await cloneVoice({ audioBase64: Buffer.from('x').toString('base64'), mimeType: 'audio/wav',
      lang: 'hi-IN', consent: { explicit: true, consentedAt: new Date().toISOString() } });
    expect(c.meta.source).toBe('seed-fallback');
    expect(c.meta.error?.status).toBe(422);
    expect(c.meta.error?.failedChecks).toEqual(['volume']);
    expect(c.meta.error?.failureReasons).toEqual(['clip too quiet']);
  });
});
