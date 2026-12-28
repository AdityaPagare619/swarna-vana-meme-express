// Lane C fixes (27 Dec 2026):
//  (7) Empty-submit silent no-ops — Relay Carry/Return and Voice Lab
//      Perform must show a visible inline hint (aria-live), not swallow
//      the click. Relay's old nudge went only to the sr-only live region.
//  (8) Native Twin upload alternative to mic record — accept audio/*,
//      validate 5–15s, consent-checkbox gate, and feed the clone flow a
//      payload identical in shape to a MicCapture recording
//      ({ audioBase64 raw/no data-prefix, mimeType, durationSec }).
// Pure helpers are unit-tested; DOM wiring uses the repo's established
// source-assertion style (no DOM test env).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EMPTY_UTTERANCE_HINT } from '../src/ui/relayPlayer';
import {
  EMPTY_PERFORM_HINT,
  MAX_TWIN_UPLOAD_BYTES,
  TWIN_SAMPLE_MAX_SEC,
  TWIN_SAMPLE_MIN_SEC,
  twinSampleFromUpload,
  twinUploadMimeType,
  validateTwinSampleDuration,
  validateTwinUploadMeta,
} from '../src/ui/voiceLab';

const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
const relay = read('../src/ui/relayPlayer.ts');
const voiceLab = read('../src/ui/voiceLab.ts');

describe('(7) Relay empty submit is visible, not silent', () => {
  it('hint copy tells the player both ways to fill the line', () => {
    expect(EMPTY_UTTERANCE_HINT).toMatch(/type/i);
    expect(EMPTY_UTTERANCE_HINT).toMatch(/tap the borrowed chunks/i);
  });

  it('utterance form carries a visible aria-live hint tied to the input', () => {
    expect(relay).toContain('id="rp-empty-hint" class="rp-empty-hint" role="status" aria-live="polite"');
    expect(relay).toContain('aria-describedby="rp-empty-hint"');
    // The hint is styled visible (not the sr-only .rp-live treatment).
    expect(relay).toMatch(/\.rp-empty-hint\{[^}]*background:/);
    expect(relay).not.toMatch(/\.rp-empty-hint\{[^}]*clip:rect/);
  });

  it('empty submit (button or Enter, same path) shows it and refocuses', () => {
    const submit = relay.slice(relay.indexOf('function submitUtterance'));
    expect(submit.slice(0, 400)).toContain('showEmptyHint()');
    const show = relay.slice(relay.indexOf('function showEmptyHint'));
    expect(show.slice(0, 600)).toContain('hint.hidden = false');
    expect(show.slice(0, 600)).toContain("setAttribute('aria-invalid', 'true')");
    // Typing or tapping a chunk clears it again.
    expect(relay).toContain('if (input.value.trim()) clearEmptyHint();');
    expect(relay).toContain('if (input.value) clearEmptyHint();');
  });
});

describe('(7) Voice Lab Perform empty submit is visible, not silent', () => {
  it('no silent early return on empty text remains', () => {
    expect(voiceLab).not.toContain('if (busy || !text.trim()) return;');
    expect(EMPTY_PERFORM_HINT).toMatch(/type a line/i);
  });

  it('empty perform sets the hint, announces it, and refocuses the input', () => {
    const perform = voiceLab.slice(voiceLab.indexOf('const perform'));
    expect(perform.slice(0, 500)).toContain('emptyHint = true');
    expect(perform.slice(0, 500)).toContain('status = EMPTY_PERFORM_HINT');
    expect(voiceLab).toContain('data-vl-empty-hint role="status" aria-live="polite"');
    expect(voiceLab).toContain('aria-describedby="sve-vlab-empty-hint"');
    expect(voiceLab).toContain('class="sve-vlab-status" role="status" aria-live="polite"');
    // Typing a real line clears the hint without a focus-stealing render.
    expect(voiceLab).toContain('if (emptyHint && text.trim())');
  });
});

describe('(8) Twin upload validation', () => {
  it('duration window is exactly the advertised 5–15s', () => {
    expect(TWIN_SAMPLE_MIN_SEC).toBe(5);
    expect(TWIN_SAMPLE_MAX_SEC).toBe(15);
    expect(validateTwinSampleDuration(5).ok).toBe(true);
    expect(validateTwinSampleDuration(3).ok).toBe(false);
    expect(validateTwinSampleDuration(15).ok).toBe(true);
    expect(validateTwinSampleDuration(9.4).ok).toBe(true);
    // Container-metadata rounding at the edges is not a rejection.
    expect(validateTwinSampleDuration(15.04).ok).toBe(true);
    expect(validateTwinSampleDuration(4.96).ok).toBe(true);
  });

  it('rejects too short / too long / unreadable with a way forward', () => {
    const short = validateTwinSampleDuration(1.2);
    expect(short.ok).toBe(false);
    if (!short.ok) expect(short.error).toMatch(/at least 5s/);
    const long = validateTwinSampleDuration(22);
    expect(long.ok).toBe(false);
    if (!long.ok) expect(long.error).toMatch(/cap at 15s/);
    expect(validateTwinSampleDuration(Number.NaN).ok).toBe(false);
    expect(validateTwinSampleDuration(Number.POSITIVE_INFINITY).ok).toBe(false);
    expect(validateTwinSampleDuration(0).ok).toBe(false);
  });

  it('meta gate: audio/* only, non-empty, under the ivc_clone size cap', () => {
    expect(validateTwinUploadMeta({ type: 'audio/mpeg', size: 1000, name: 'a.mp3' }).ok).toBe(true);
    expect(validateTwinUploadMeta({ type: 'image/png', size: 1000, name: 'a.png' }).ok).toBe(false);
    expect(validateTwinUploadMeta({ type: 'video/mp4', size: 1000, name: 'a.mp4' }).ok).toBe(false);
    expect(validateTwinUploadMeta({ type: 'audio/wav', size: 0, name: 'a.wav' }).ok).toBe(false);
    expect(
      validateTwinUploadMeta({ type: 'audio/wav', size: MAX_TWIN_UPLOAD_BYTES + 1, name: 'a.wav' }).ok,
    ).toBe(false);
    // Some OSes report no type for m4a — extension fallback keeps them unstuck.
    expect(validateTwinUploadMeta({ type: '', size: 1000, name: 'voice.m4a' }).ok).toBe(true);
    expect(validateTwinUploadMeta({ type: '', size: 1000, name: 'notes.txt' }).ok).toBe(false);
  });

  it('mime reported is the file audio type, else inferred by extension', () => {
    expect(twinUploadMimeType({ type: 'audio/mpeg', name: 'a.mp3' })).toBe('audio/mpeg');
    expect(twinUploadMimeType({ type: '', name: 'voice.m4a' })).toBe('audio/mp4');
    expect(twinUploadMimeType({ type: '', name: 'clip.WAV' })).toBe('audio/wav');
  });
});

describe('(8) Twin upload payload matches the recording payload', () => {
  const bytes = new Uint8Array([0x49, 0x44, 0x33, 0x04, 0x00, 0xff, 0x10, 0x80]);
  const file = new File([bytes], 'my-voice.mp3', { type: 'audio/mpeg' });

  it('produces exactly { audioBase64, mimeType, durationSec }, raw base64', async () => {
    const payload = await twinSampleFromUpload(file, {
      probeDurationSec: async () => 7.123,
    });
    expect(Object.keys(payload).sort()).toEqual(['audioBase64', 'durationSec', 'mimeType']);
    expect(payload.mimeType).toBe('audio/wav'); // converted: Sarvam rejects webm, WAV always
    expect(payload.durationSec).toBe(7.12); // MicCapture 2dp rounding
    expect(payload.audioBase64).not.toContain('data:');
    expect(payload.audioBase64).not.toContain(',');
    // Round-trips to the exact uploaded bytes, like a recording blob would.
    expect(new Uint8Array(Buffer.from(payload.audioBase64, 'base64'))).toEqual(bytes);
  });

  it('rejects out-of-window clips before encoding anything', async () => {
    await expect(
      twinSampleFromUpload(file, { probeDurationSec: async () => 30 }),
    ).rejects.toThrow(/cap at 15s/);
    await expect(
      twinSampleFromUpload(file, { probeDurationSec: async () => 1 }),
    ).rejects.toThrow(/at least 5s/);
    await expect(
      twinSampleFromUpload(new File([bytes], 'x.png', { type: 'image/png' }), {
        probeDurationSec: async () => 7,
      }),
    ).rejects.toThrow(/not an audio file/);
  });
});

describe('(8) Twin upload control wiring (consent gate, accept, aria-live)', () => {
  it('file input accepts audio only and status is announced', () => {
    expect(voiceLab).toContain('type="file" accept="audio/*"');
    expect(voiceLab).toContain('data-twin-status role="status" aria-live="polite"');
  });

  it('submit stays disabled until a valid sample AND consent are both present', () => {
    expect(voiceLab).toContain('data-twin-submit disabled');
    expect(voiceLab).toContain(
      'submitBtn.disabled = !(payload && consented && !checking && !externallyDisabled);',
    );
    // Same explicit-consent copy/gate as the record flow in dialogue.ts.
    expect(voiceLab).toContain('Yes, I explicitly consent to create my Native Twin');
    expect(voiceLab).toContain("consent: { explicit: true, consentedAt: new Date().toISOString() }");
  });

  it('duration probe tries metadata, then decode (webm Infinity guard)', () => {
    const probe = voiceLab.slice(voiceLab.indexOf('probeAudioDurationSec'));
    expect(probe).toContain('onloadedmetadata');
    expect(probe).toContain('decodeAudioData');
    expect(probe).toContain('Number.isFinite(audio.duration)');
  });

  it('Voice Lab surfaces the section only when a twin callback is wired', () => {
    expect(voiceLab).toContain('onTwinSample?: (sample: TwinUploadSample) => void;');
    expect(voiceLab).toContain('mountTwinUploadControl(twinHost, { onSample: opts.onTwinSample })');
  });
});
