// Intro Skip blank-screen regression (28 Dec browser bug): Skip on cover,
// mid-play, film end and Esc all faded the cream veil but the homepage
// never revealed. Root cause: exit completion depended solely on
// requestAnimationFrame, which is throttled/paused in background/occluded/
// automated tabs while the CSS veil still fades. scheduleGracefulExit
// guarantees completion via timer; finish removes the intro DOM first.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { scheduleGracefulExit } from '../src/ui/openingCutscene';

const src = readFileSync(new URL('../src/ui/openingCutscene.ts', import.meta.url), 'utf8');

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('scheduleGracefulExit', () => {
  it('finishes via timer even when rAF never fires (blank-cream bug)', () => {
    vi.useFakeTimers();
    vi.stubGlobal('window', globalThis);
    vi.stubGlobal('requestAnimationFrame', () => 0); // paused/throttled
    const onFinish = vi.fn();
    scheduleGracefulExit({ durationMs: 380, onFade: vi.fn(), onFinish });
    expect(onFinish).not.toHaveBeenCalled();
    vi.advanceTimersByTime(460);
    expect(onFinish).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(5000);
    expect(onFinish).toHaveBeenCalledTimes(1); // idempotent
  });

  it('finishes via rAF fade when frames run, timer does not double-fire', () => {
    vi.useFakeTimers();
    vi.stubGlobal('window', globalThis);
    let cb: ((now: number) => void) | null = null;
    vi.stubGlobal('requestAnimationFrame', (fn: (now: number) => void) => { cb = fn; return 1; });
    const onFade = vi.fn();
    const onFinish = vi.fn();
    scheduleGracefulExit({ durationMs: 380, onFade, onFinish });
    const t0 = performance.now();
    cb!(t0 + 190);
    expect(onFade.mock.calls.at(-1)![0]).toBeCloseTo(0.5, 1);
    expect(onFinish).not.toHaveBeenCalled();
    cb!(t0 + 380);
    expect(onFinish).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(5000);
    expect(onFinish).toHaveBeenCalledTimes(1);
  });
});

describe('all intro exit paths route through the guaranteed exit', () => {
  it('cover + mid-play Skip, Esc, and film end all call exitGracefully', () => {
    // Skip button (visible on cover and during play)
    expect(src).toContain("container.querySelector('#film-skip')?.addEventListener('click', exitGracefully)");
    // Esc
    expect(src).toMatch(/e\.key === 'Escape'\) exitGracefully\(\)/);
    // Film end
    expect(src).toContain("video.addEventListener('ended'");
    expect(src).toContain('endTimer = window.setTimeout(exitGracefully, 900)');
  });

  it('both film and legacy exits use scheduleGracefulExit and remove intro DOM before homepage', () => {
    expect(src.match(/scheduleGracefulExit\(\{/g)).toHaveLength(2);
    expect(src.match(/root\.remove\(\); opts\.onStartBoard\(\)/g)).toHaveLength(2);
    // no rAF-only completion left in either exit
    expect(src).not.toContain('if (p < 1 && !destroyed) requestAnimationFrame(fade)');
  });
});
