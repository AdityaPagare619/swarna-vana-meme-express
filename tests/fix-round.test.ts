// Fix round (27 Dec 2026): FEATURE_AUDIT top code items — preload bundling,
// intro-film auto-advance, mute completeness, honest BYOK health refresh,
// soundscape glyph mirroring persisted mute. Source-wiring assertions in
// the repo's established style (no DOM test env); behaviour of bgmGate /
// preload modules themselves is covered by their own suites.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
const cutscene = readFileSync(new URL('../src/ui/openingCutscene.ts', import.meta.url), 'utf8');

describe('preload wiring', () => {
  it('static import + call, no @vite-ignore dynamic import', () => {
    expect(main).toContain("import { startPreload, prefetchTier } from './game/preload';");
    expect(main).toContain('startPreload();');
    expect(main).not.toContain('@vite-ignore');
    expect(main).not.toContain('wirePreload');
  });
});

describe('intro film auto-advance', () => {
  it('onEnded exits gracefully to the homepage (onStartBoard path)', () => {
    const onEnded = cutscene.slice(cutscene.indexOf('const onEnded'));
    expect(onEnded.slice(0, 400)).toContain('exitGracefully();');
  });
});

describe('mute completeness', () => {
  it('voices-off never reaches speech synthesis', () => {
    expect(main).toContain('if (!clean || !voicesOn || bgmGate.isMasterMuted) return;'); // speakForNpc
    const synth = main.slice(main.indexOf('function fallbackSpeechSynth'));
    expect(synth.slice(0, 300)).toContain('if (!voicesOn || bgmGate.isMasterMuted) return;');
  });
  it('dialogue/voice audio (playAudio) respects voices mute', () => {
    const play = main.slice(main.indexOf('function playAudio'));
    expect(play.slice(0, 400)).toContain('if (!url || !voicesOn || bgmGate.isMasterMuted) return;');
  });
  it('turning voices off cancels in-flight synth + dialogue audio', () => {
    expect(main).toContain('window.speechSynthesis?.cancel()');
  });
  it('intro film audio + foley obey the shared song gate', () => {
    expect(cutscene).toContain("import { bgmGate } from '../audio/bgmGate';");
    expect(cutscene).toContain('audio.muted = silenced;');
    expect(cutscene).toContain('foley.enabled = fxOn && !silenced;');
    expect(cutscene).toContain('bgmGate.subscribe');
    expect(cutscene).toContain('unsubscribeBgm()');
  });
});

describe('BYOK health refresh is honest', () => {
  it('listens for sve-byok-changed and re-checks health', () => {
    expect(main).toContain('BYOK_CHANGED_EVENT');
    expect(main).toContain('window.addEventListener(BYOK_CHANGED_EVENT, () => refreshServerHealth());');
  });
  it('never blindly sets liveMode = true on validation', () => {
    expect(main).not.toContain('liveMode = true;');
  });
});

describe('soundscape glyph mirrors persisted mute', () => {
  it('initialises soundOn from the persisted Soundscape mute at render', () => {
    expect(main).toContain('soundOn = !sound.muted;');
    expect(main).toContain('updateSoundBtn();');
  });
  it('glyph/class/aria all derive from soundOn in one helper', () => {
    const helper = main.slice(main.indexOf('function updateSoundBtn'));
    expect(helper.slice(0, 400)).toContain("soundOn ? '🔊 Sound' : '🔇 Sound'");
    expect(helper.slice(0, 400)).toContain("setAttribute('aria-pressed', String(soundOn))");
  });
});
