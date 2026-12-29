// 29 Dec deep-audit fix: capped (forceMock) requests must never be
// labelled live. Orchestrator getSarvamMode honours guard.isForceMock,
// wrapper results with meta.source 'mock' are rejected in live mode
// exactly like 'seed-fallback', capped transcribe/speak are honest
// (empty transcript / no audio, source 'mock'), and the mock silent WAV
// is never returned or cached as live.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  getAmbientGossip, getSarvamMode, handleTurn, LiveCallFailedError,
  resetOrchestratorForTests, setSarvamAdapter, speakText, transcribe,
} from '../server/orchestrator';
import {
  forceMockForRequest, resetGuardForTests, runWithApiKey, sarvamMode,
} from '../server/sarvam/guard';

const SILENT_WAV_B64 = 'UklGRiQAAABXQVZFZm10IBAAAAABAAEA'; // placeholder mock audio
const LIVE_AUDIO_B64 = Buffer.from('genuine-live-audio-bytes').toString('base64');

function liveEnv(): void {
  process.env.SARVAM_MODE = 'live';
  process.env.SARVAM_API_KEY = 'test-host-key';
}

/** Run fn inside a request context, optionally host-capped (forceMock). */
function inRequest<T>(capped: boolean, fn: () => Promise<T>): Promise<T> {
  return runWithApiKey(undefined, async () => {
    if (capped) forceMockForRequest();
    return fn();
  });
}

beforeEach(() => {
  resetOrchestratorForTests();
  resetGuardForTests();
});
afterEach(() => {
  delete process.env.SARVAM_MODE;
  delete process.env.SARVAM_API_KEY;
  resetOrchestratorForTests();
  resetGuardForTests();
});

describe('capped mislabelling (forceMock honoured everywhere)', () => {
  it('getSarvamMode agrees with guard sarvamMode under forceMock', async () => {
    liveEnv();
    await inRequest(false, async () => {
      expect(getSarvamMode()).toBe('live');
      expect(sarvamMode()).toBe('live');
    });
    await inRequest(true, async () => {
      expect(sarvamMode()).toBe('mock');
      expect(getSarvamMode()).toBe('mock'); // was 'live' before the fix
    });
  });

  it('capped turn is seed/scripted source mock, never live', async () => {
    liveEnv();
    const out = await inRequest(true, () => handleTurn({
      routeId: 'r1', lang: 'kn-IN', coach: 'B2', npc: 'Ajji',
      playerText: 'namaskara', mode: 'type', clippedWords: [],
      sessionId: 'capped-turn',
    }));
    expect(out.source).toBe('mock');
    expect(out.creditsSpent).toBe(0);
    expect(out.audioUrl).toBeUndefined();
  });

  it('capped ambient gossip is source mock', async () => {
    liveEnv();
    const out = await inRequest(true, () => getAmbientGossip({
      routeId: 'r1', lang: 'kn-IN', coach: 'B2', sessionId: 'capped-amb',
    }));
    expect(out.source).toBe('mock');
    expect(out.creditsSpent).toBe(0);
  });

  it('capped transcribe: empty transcript, source mock, honest note', async () => {
    liveEnv();
    const out = await inRequest(true, () => transcribe({
      audioBase64: LIVE_AUDIO_B64, lang: 'kn-IN', coach: 'B2',
      npc: 'Ajji', durationSec: 3, sessionId: 'capped-asr',
    }));
    expect(out.source).toBe('mock');
    expect(out.transcript).toBe(''); // no invented transcript
    expect(out.creditsSpent).toBe(0);
    expect(out.note).toMatch(/Live limit reached/);
  });

  it('capped speak: no audio, source mock, honest note — and nothing cached as live', async () => {
    liveEnv();
    // A live-capable adapter is wired; capped must not reach it as live.
    setSarvamAdapter({
      bulbul: async () => ({ audioBase64: LIVE_AUDIO_B64, meta: { source: 'live', creditsSpent: 0.01 } }),
    });
    const capped = await inRequest(true, () => speakText({
      text: 'ನಮಸ್ಕಾರ', lang: 'kn-IN', npc: 'Ajji', coach: 'B2', sessionId: 'capped-tts',
    }));
    expect(capped.source).toBe('mock');
    expect(capped.audioUrl).toBeUndefined(); // no silent WAV
    expect(capped.cached).toBe(false);
    expect(capped.creditsSpent).toBe(0);
    expect(capped.note).toMatch(/Live limit reached/);

    // The next uncapped live request for the same line gets genuine live
    // audio — the capped result was not cached under a live label.
    const live = await inRequest(false, () => speakText({
      text: 'ನಮಸ್ಕಾರ', lang: 'kn-IN', npc: 'Ajji', coach: 'B2', sessionId: 'capped-tts',
    }));
    expect(live.source).toBe('live');
    expect(live.audioUrl).toContain(LIVE_AUDIO_B64);
    expect(live.cached).toBe(false);
  });

  it('live speak rejects meta.source mock (silent WAV) and does not cache it', async () => {
    liveEnv();
    let calls = 0;
    setSarvamAdapter({
      bulbul: async () => (++calls === 1
        ? { audioBase64: SILENT_WAV_B64, meta: { source: 'mock', creditsSpent: 0 } }
        : { audioBase64: LIVE_AUDIO_B64, meta: { source: 'live', creditsSpent: 0.01 } }),
    });
    await expect(inRequest(false, () => speakText({
      text: 'ಧನ್ಯವಾದ', lang: 'kn-IN', npc: 'Ajji', coach: 'B2', sessionId: 'live-tts',
    }))).rejects.toBeInstanceOf(LiveCallFailedError);

    const retry = await inRequest(false, () => speakText({
      text: 'ಧನ್ಯವಾದ', lang: 'kn-IN', npc: 'Ajji', coach: 'B2', sessionId: 'live-tts',
    }));
    expect(retry.source).toBe('live');
    expect(retry.audioUrl).toContain(LIVE_AUDIO_B64);
    expect(retry.audioUrl).not.toContain(SILENT_WAV_B64);
    expect(retry.cached).toBe(false); // silent WAV was never cached
  });

  it('live transcribe rejects meta.source mock invented transcript', async () => {
    liveEnv();
    setSarvamAdapter({
      saaras: async () => ({ transcript: 'invented words', meta: { source: 'mock', creditsSpent: 0 } }),
      dictate: async () => ({ transcript: 'invented order', meta: { source: 'mock', creditsSpent: 0 } }),
    });
    await expect(inRequest(false, () => transcribe({
      audioBase64: LIVE_AUDIO_B64, lang: 'kn-IN', coach: 'B2', npc: 'Ajji',
      durationSec: 3, sessionId: 'live-asr',
    }))).rejects.toBeInstanceOf(LiveCallFailedError);
    await expect(inRequest(false, () => transcribe({
      audioBase64: LIVE_AUDIO_B64, lang: 'kn-IN', coach: 'PLATFORM', npc: 'Chai Wallah',
      durationSec: 3, sessionId: 'live-asr',
    }))).rejects.toBeInstanceOf(LiveCallFailedError);
  });

  it('mock-mode adapter transcript/audio are dropped, labelled mock', async () => {
    // No live env: a declared mock adapter returning invented ASR text and
    // silent-WAV TTS must not surface either as heard/spoken content.
    setSarvamAdapter({
      mode: 'mock',
      saaras: async () => ({ transcript: 'invented words', meta: { source: 'mock', creditsSpent: 0 } }),
      bulbul: async () => ({ audioBase64: SILENT_WAV_B64, meta: { source: 'mock', creditsSpent: 0 } }),
    });
    const asr = await transcribe({
      audioBase64: LIVE_AUDIO_B64, lang: 'kn-IN', coach: 'B2', npc: 'Ajji', durationSec: 3,
    });
    expect(asr).toMatchObject({ transcript: '', source: 'mock', creditsSpent: 0 });
    const tts = await speakText({ text: 'ನಮಸ್ಕಾರ', lang: 'kn-IN', npc: 'Ajji', coach: 'B2' });
    expect(tts.source).toBe('mock');
    expect(tts.audioUrl).toBeUndefined();
    expect(tts.cached).toBe(false);
  });

  it('live turn rejects meta.source mock llm reply', async () => {
    liveEnv();
    setSarvamAdapter({
      llm105b: async () => ({
        native: 'ನಮಸ್ಕಾರ', phonetic: 'Namaskara', gloss: 'Hello',
        meta: { source: 'mock', creditsSpent: 0 },
      }),
    });
    await expect(inRequest(false, () => handleTurn({
      routeId: 'r1', lang: 'kn-IN', coach: 'B2', npc: 'Ajji',
      playerText: 'namaskara', mode: 'type', clippedWords: [],
      sessionId: 'live-turn-mock',
    }))).rejects.toBeInstanceOf(LiveCallFailedError);
  });
});
