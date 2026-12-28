// 75s animated intro film: optimized assets + player UX + legacy fallback.
import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  INTRO_CHAPTERS, INTRO_FILM, introChapterAt, introCoverSoundHint, introShouldIdleBuffer,
} from '../src/ui/openingCutscene';

const src = readFileSync(new URL('../src/ui/openingCutscene.ts', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/ui/theme.css', import.meta.url), 'utf8');
const pub = (p: string) => statSync(new URL(`../public${p}`, import.meta.url)).size;

describe('intro film assets (optimized, not the 99MB source)', () => {
  it('webm + mp4 each under 8MB, poster present and light', () => {
    expect(pub(INTRO_FILM.webm)).toBeLessThan(8 * 1024 * 1024);
    expect(pub(INTRO_FILM.mp4)).toBeLessThan(8 * 1024 * 1024);
    expect(pub(INTRO_FILM.webm)).toBeGreaterThan(1024 * 1024);
    expect(pub(INTRO_FILM.poster)).toBeLessThan(512 * 1024);
  });
  it('not in preload flood: player loads poster+metadata first', () => {
    expect(src).toContain('preload="metadata"');
    expect(src).toContain('poster="${INTRO_FILM.poster}"');
    const preload = readFileSync(new URL('../src/game/preload.ts', import.meta.url), 'utf8');
    expect(preload).not.toContain('intro-film');
  });
});

describe('intro film player UX', () => {
  it('chapters cover the story beats in order', () => {
    expect(INTRO_CHAPTERS.map((c) => c.label)).toEqual(
      ['Childhood', 'Voicemail', 'Boarding', 'Vanu', 'Deepa', 'Envelope', 'Sunrise']);
    expect(introChapterAt(0)).toBe(0);
    expect(introChapterAt(45)).toBe(4);
    expect(introChapterAt(74)).toBe(6);
  });
  it('skip always visible, Esc skips, end goes home', () => {
    expect(src).toContain('id="film-skip">Skip intro ›');
    expect(src).toMatch(/e\.key === 'Escape'\) exitGracefully\(\)/);
    expect(src).toContain("video.addEventListener('ended'");
    expect(src).toContain('opts.onStartBoard()');
  });
  it('play/mute/fullscreen/replay/scrub controls exist', () => {
    for (const id of ['intro-play', 'intro-toggle', 'film-master-mute',
      'intro-replay', 'intro-full', 'intro-scrub', 'intro-buffered']) {
      expect(src).toContain(`id="${id}"`);
    }
    expect(src).toContain('requestFullscreen');
    expect(src).toContain('bgmGate'); // song mute obeys shared gate
  });
  it('data-saver / reduced-motion: poster+Play only, no idle buffer', () => {
    expect(introShouldIdleBuffer({ saveData: true })).toBe(false);
    expect(introShouldIdleBuffer({ reducedMotion: true })).toBe(false);
    expect(introShouldIdleBuffer({ effectiveType: '2g' })).toBe(false);
    expect(introShouldIdleBuffer({ effectiveType: '4g' })).toBe(true);
    expect(src).toContain('requestIdleCallback');
    expect(src).toContain("addEventListener('pointerenter', warmBuffer)");
  });
  it('failure falls back to legacy sketchbook intro', () => {
    expect(src).toContain('renderLegacyOpeningCutscene');
    expect(src).toContain('fallbackToLegacy');
    expect(src).toContain("video.addEventListener('error', onError)");
    // legacy film itself still intact
    expect(src).toContain('Har Dibbe');
    expect(src).toContain('SCENES');
  });
  it('cream/navy/brass player styling, mobile + reduced-motion', () => {
    expect(css).toContain('.sve-introfilm');
    expect(css).toContain('#16283c');
    expect(css).toMatch(/@media \(max-width: 640px\) \{[^}]*\.sve-introfilm/);
    expect(css).toContain('prefers-reduced-motion');
  });
});

describe('intro film mute intent', () => {
  it('cover hint reflects actual mute state', () => {
    expect(introCoverSoundHint(false)).toContain('sound on');
    expect(introCoverSoundHint(true)).toContain('currently muted — Play turns sound on');
    expect(introCoverSoundHint(true)).not.toContain('· sound on ·');
    expect(introCoverSoundHint(true, 'legacy')).toContain('currently muted');
    expect(introCoverSoundHint(false, 'legacy')).toContain('sound + foley on');
    expect(src).toContain('id="intro-sound-hint"');
    expect(src).toContain('soundHint.textContent = introCoverSoundHint(muted');
  });
  it('Play explicitly unmutes film + master before play()', () => {
    const start = src.slice(src.lastIndexOf('function startFilm()'));
    const unmute = start.indexOf('bgmGate.setMasterMuted(false)');
    expect(start).toContain('bgmGate.setMuted(false)');
    expect(start).toContain('video.muted = false');
    expect(unmute).toBeGreaterThan(-1);
    expect(unmute).toBeLessThan(start.indexOf('video.play()'));
    // legacy fallback same intent
    expect(src).toContain('audio.muted = false');
  });
  it('mute button still works during film; resume does not force-unmute', () => {
    expect(src).toContain("muteBtn.addEventListener('click'");
    expect(src).toContain('else bgmGate.setMuted(true)');
    expect(src).toContain('const unsubscribeBgm = bgmGate.subscribe(applyMute)');
    const toggle = src.slice(src.lastIndexOf('function togglePlay()'), src.lastIndexOf('function seekTo'));
    expect(toggle).not.toContain('setMasterMuted(false)');
  });
});
