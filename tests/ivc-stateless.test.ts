// Voice cloning broken (Aditya, 27 Dec): handle->svc registry was
// in-memory; serverless clone/speak hit different instances and speak
// threw "unknown voice handle". Handle is now stateless (twin2.*).
import { describe, expect, it } from 'vitest';
import { cloneVoice, speakAsTwin, deleteVoice } from '../server/sarvam/ivc';

const consent = { explicit: true, consentedAt: new Date().toISOString() };

describe('ivc stateless handle', () => {
  it('clone returns twin2 handle; speak works from handle alone', async () => {
    const c = await cloneVoice({
      audioBase64: Buffer.from('fake-sample').toString('base64'),
      lang: 'hi-IN', consent,
    });
    expect(c.voiceHandle.startsWith('twin2.')).toBe(true);
    const s = await speakAsTwin({ voiceHandle: c.voiceHandle, text: 'नमस्ते', lang: 'hi-IN' });
    expect(s.audioUrl).toContain('data:audio/wav');
    const d = await deleteVoice({ voiceHandle: c.voiceHandle });
    expect(d.deleted).toBe(true);
  });
  it('speak with inline ref audio needs no handle', async () => {
    const s = await speakAsTwin({
      voiceHandle: '', refAudioBase64: Buffer.from('x').toString('base64'),
      text: 'नमस्ते', lang: 'hi-IN',
    });
    expect(s.audioUrl).toContain('data:audio/wav');
  });
  it('unknown legacy handle errors honestly', async () => {
    await expect(speakAsTwin({ voiceHandle: 'twin-nope', text: 'नमस्ते', lang: 'hi-IN' }))
      .rejects.toThrow(/re-create/);
  });
});
