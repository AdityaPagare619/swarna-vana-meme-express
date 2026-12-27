// CROWS V2: screen-space crows in HUD-safe bands, always >=4 visible,
// ~48px, never clipped — at common viewports incl. short landscape.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { screenCrowPositions, crowSafeBands, createAtmosphereState } from '../src/game/topdownAtmosphere';
import { khidkiCrowFlock } from '../src/ui/khidkiWindow';

const renderer = readFileSync(new URL('../src/game/topdownRenderer.ts', import.meta.url), 'utf8');
const atmosphere = readFileSync(new URL('../src/game/topdownAtmosphere.ts', import.meta.url), 'utf8');
const khidki = readFileSync(new URL('../src/ui/khidkiWindow.ts', import.meta.url), 'utf8');

// Stage sizes (viewport minus toprail/lensbar approx)
const VIEWPORTS: Array<[number, number]> = [
  [1920, 803], [1440, 650], [1024, 560], [390, 652], [360, 560], [844, 234], [667, 220],
];

describe('screen-space crows always visible in safe bands', () => {
  it('>=4 fully-inside crows at every viewport, time and scroll', () => {
    for (const [w, h] of VIEWPORTS) {
      for (const t of [0, 1.3, 7.7, 42]) {
        for (const scroll of [0, 5000, 98765]) {
          const crows = screenCrowPositions(w, h, scroll, t);
          const half = 17 * 1.45 * 1.2; // wingspan+feathers half-extent
          const visible = crows.filter((c) =>
            c.x - half >= 0 && c.x + half <= w && c.y - 20 >= 0 && c.y + 20 <= h);
          expect(visible.length, `${w}x${h} t=${t}`).toBeGreaterThanOrEqual(4);
          expect(crows.filter((c) => c.side === 'north').length).toBeGreaterThanOrEqual(2);
          expect(crows.filter((c) => c.side === 'south').length).toBeGreaterThanOrEqual(2);
        }
      }
    }
  });

  it('bands clear objective pill (top) and dock/phrase overlays (bottom)', () => {
    for (const [, h] of VIEWPORTS) {
      const { northY, southY } = crowSafeBands(h);
      if (h > 400) {
        expect(northY).toBeGreaterThanOrEqual(52);
        expect(southY).toBeLessThanOrEqual(h - 52);
      }
      expect(southY).toBeGreaterThan(northY);
    }
    for (const [w, h] of VIEWPORTS) {
      for (const c of screenCrowPositions(w, h, 100, 2)) {
        if (h > 400 && c.side === 'north') expect(c.y).toBeGreaterThan(44);
        if (h > 400 && c.side === 'south') expect(c.y).toBeLessThan(h - 44);
        expect(c.scale).toBeGreaterThanOrEqual(1.05); // >=~36px, desktop ~48px
      }
    }
  });

  it('crows move and flap over time', () => {
    const a = screenCrowPositions(1440, 650, 0, 0);
    const b = screenCrowPositions(1440, 650, 3000, 0.31);
    expect(a.some((c, i) => Math.abs(c.x - b[i].x) > 8 || Math.abs(c.y - b[i].y) > 3)).toBe(true);
    expect(a.some((c, i) => Math.abs(c.flap - b[i].flap) > 0.4)).toBe(true);
  });

  it('renderer draws screen crows after world restore, halt-gated; filled crow not bat arc', () => {
    expect(renderer).toContain('drawScreenCrows(ctx, vpW, vpH, trainScroll, t, haltActive)');
    expect(atmosphere).toContain('if (haltActive) return; // pacing crows belong to the moving train');
    expect(atmosphere).toContain('FILLED broad wings');
    expect(atmosphere).toContain('Wedge fan tail');
  });

  it('world flocks still spawn in exterior strips', () => {
    for (const fl of createAtmosphereState().flocks) {
      if (fl.side === 'north') { expect(fl.y).toBeGreaterThan(40); expect(fl.y).toBeLessThan(110); }
      else { expect(fl.y).toBeGreaterThan(596); expect(fl.y).toBeLessThan(690); }
    }
  });
});

describe('Khidki landscape crows', () => {
  it('big crow-like flock always crosses upper landscape', () => {
    for (const t of [0, 2.5, 17, 123]) {
      const flock = khidkiCrowFlock(t, 800, 450);
      expect(flock.filter((c) => c.x > 0 && c.x < 800).length).toBeGreaterThanOrEqual(4);
      expect(Math.max(...flock.map((c) => c.scale))).toBeGreaterThanOrEqual(1.2);
      for (const c of flock) {
        expect(c.y).toBeGreaterThan(450 * 0.08);
        expect(c.y).toBeLessThan(450 * 0.42);
      }
    }
  });
  it('khidki tick draws crows over scenery', () => {
    expect(khidki).toContain('khidkiCrowFlock(now / 1000, rw, rh)');
    expect(khidki).toContain('drawCrow(weatherCtx');
  });
});
