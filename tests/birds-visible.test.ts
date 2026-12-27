// CROWS V3: generated sprite, continuous travel, strictly outside coach
// (north sky below HUD/above roofline, south grass below coach/above dock),
// never over berths/bubbles/pills. Khidki uses same sprite.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  screenCrowPositions, crowSafeBands, createAtmosphereState,
  crowWidth, crowHeight, CROW_SPRITE_SRC,
} from '../src/game/topdownAtmosphere';
import { WORLD } from '../src/game/topdownLayout';
import { khidkiCrowFlock } from '../src/ui/khidkiWindow';

const renderer = readFileSync(new URL('../src/game/topdownRenderer.ts', import.meta.url), 'utf8');
const atmosphere = readFileSync(new URL('../src/game/topdownAtmosphere.ts', import.meta.url), 'utf8');
const khidki = readFileSync(new URL('../src/ui/khidkiWindow.ts', import.meta.url), 'utf8');

// Fit-zoom camera as engine computes it (camY 362 moving)
const coachRect = (vpH: number) => {
  const zoom = Math.max(0.72, Math.min(1.36, vpH / 680));
  return {
    top: vpH / 2 + (WORLD.northWallTop - 362) * zoom,
    bottom: vpH / 2 + (WORLD.southWallBottom - 362) * zoom,
  };
};
const VIEWPORTS: Array<[number, number]> = [
  [1920, 803], [1440, 650], [1024, 560], [390, 652], [360, 560],
];

describe('sprite crows strictly outside coach', () => {
  it('sprite asset exists, small, lazy-loaded, no silhouette', () => {
    const file = new URL('../public/images/ui/crow.webp', import.meta.url);
    expect(existsSync(file)).toBe(true);
    expect(statSync(file).size).toBeLessThan(60_000);
    expect(CROW_SPRITE_SRC).toBe('/images/ui/crow.webp');
    expect(atmosphere).toContain('drawImage(img');
    expect(atmosphere).not.toContain('FILLED broad wings');
    expect(atmosphere).not.toContain('Wedge fan tail');
  });

  it('every crow fully inside its outside-coach band at normal viewports', () => {
    for (const [w, h] of VIEWPORTS) {
      const coach = coachRect(h);
      for (const t of [0, 1.3, 7.7, 42]) {
        const crows = screenCrowPositions(w, h, 5000, t, coach);
        expect(crows.length, `${w}x${h}`).toBeGreaterThanOrEqual(6);
        for (const c of crows) {
          const halfH = crowHeight(c.scale) / 2;
          if (c.side === 'north') {
            expect(c.y - halfH).toBeGreaterThanOrEqual(46); // below HUD pill
            expect(c.y + halfH).toBeLessThanOrEqual(coach.top - 3); // above roofline
          } else {
            expect(c.y - halfH).toBeGreaterThanOrEqual(coach.bottom + 3); // below coach
            expect(c.y + halfH).toBeLessThanOrEqual(h - 55); // above dock/phrase
          }
          expect(crowWidth(c.scale)).toBeGreaterThanOrEqual(19); // thin north sky = farther, smaller
        }
      }
    }
  });

  it('no band room (close zoom/short viewport) = no crows over coach', () => {
    // Coach fills viewport: both bands null
    const bands = crowSafeBands(300, { top: 20, bottom: 290 });
    expect(bands.north).toBeNull();
    expect(bands.south).toBeNull();
    expect(screenCrowPositions(844, 300, 0, 1, { top: 20, bottom: 290 })).toHaveLength(0);
  });

  it('continuous motion clearly visible within 4s + flap changes', () => {
    const coach = coachRect(650);
    const a = screenCrowPositions(1440, 650, 0, 0, coach);
    const b = screenCrowPositions(1440, 650, 0, 4, coach);
    // same index = same crow unless it wrapped; most must have travelled far
    const travelled = a.filter((c, i) => Math.abs(c.x - b[i].x) > 120);
    expect(travelled.length).toBeGreaterThanOrEqual(Math.ceil(a.length / 2));
    const c = screenCrowPositions(1440, 650, 0, 0.31, coach);
    expect(a.some((v, i) => Math.abs(v.flap - c[i].flap) > 0.4)).toBe(true);
    // north flies right, south flies left (before wrap)
    const north = a.findIndex((v) => v.side === 'north' && v.x > 100 && v.x < 900);
    expect(b[north].x).toBeGreaterThan(a[north].x);
  });

  it('flap animation is scaleY squash + rotation bob, dir flip', () => {
    expect(atmosphere).toContain('ctx.scale(dir, 0.78 + 0.22 * Math.abs(flap))');
    expect(atmosphere).toContain('ctx.rotate(dir * flap');
  });

  it('renderer passes camera so bands track roofline; halt-gated', () => {
    expect(renderer).toContain('drawScreenCrows(ctx, vpW, vpH, trainScroll, t, haltActive, camera)');
    expect(atmosphere).toContain('if (haltActive) return; // pacing crows belong to the moving train');
    expect(atmosphere).toContain('WORLD.northWallTop');
    expect(atmosphere).toContain('WORLD.southWallBottom');
  });

  it('world flocks still spawn in exterior strips', () => {
    for (const fl of createAtmosphereState().flocks) {
      if (fl.side === 'north') { expect(fl.y).toBeGreaterThan(40); expect(fl.y).toBeLessThan(110); }
      else { expect(fl.y).toBeGreaterThan(596); expect(fl.y).toBeLessThan(690); }
    }
  });
});

describe('Khidki landscape crows (same sprite via drawCrow)', () => {
  it('big flock always crosses upper landscape', () => {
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
  it('khidki tick draws sprite crows over scenery', () => {
    expect(khidki).toContain('khidkiCrowFlock(now / 1000, rw, rh)');
    expect(khidki).toContain('drawCrow(weatherCtx');
  });
});
