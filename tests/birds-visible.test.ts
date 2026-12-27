// BIRDS FIX: crows must be clearly visible pacing the moving train —
// exterior strips + Khidki landscape, parallax, flapping, clear of HUD.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { visibleCrowPositions, createAtmosphereState } from '../src/game/topdownAtmosphere';
import { khidkiCrowFlock } from '../src/ui/khidkiWindow';

const renderer = readFileSync(new URL('../src/game/topdownRenderer.ts', import.meta.url), 'utf8');
const atmosphere = readFileSync(new URL('../src/game/topdownAtmosphere.ts', import.meta.url), 'utf8');
const khidki = readFileSync(new URL('../src/ui/khidkiWindow.ts', import.meta.url), 'utf8');

describe('crows pacing the moving train are always on screen', () => {
  it('every camera window has crows in both exterior strips', () => {
    for (const camX of [300, 1500, 2850, 4100, 5400]) {
      for (const scroll of [0, 1234, 98765]) {
        const crows = visibleCrowPositions(camX - 700, camX + 700, scroll, 3.2);
        const north = crows.filter((c) => c.side === 'north' && c.x > camX - 700 && c.x < camX + 700);
        const south = crows.filter((c) => c.side === 'south' && c.x > camX - 700 && c.x < camX + 700);
        expect(north.length).toBeGreaterThanOrEqual(3);
        expect(south.length).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('crows stay in the exterior strips, clear of HUD bands and the coach', () => {
    const crows = visibleCrowPositions(0, 1920, 5000, 1.1);
    for (const c of crows) {
      if (c.side === 'north') { expect(c.y).toBeGreaterThan(44); expect(c.y).toBeLessThan(110); }
      else { expect(c.y).toBeGreaterThan(596); expect(c.y).toBeLessThan(682); }
      expect(c.scale).toBeGreaterThan(0.6);
    }
  });

  it('wings flap and the flock parallaxes against train scroll', () => {
    const a = visibleCrowPositions(0, 1400, 0, 0);
    const b = visibleCrowPositions(0, 1400, 0, 0.14);
    expect(a.some((c, i) => Math.abs(c.flap - b[i].flap) > 0.4)).toBe(true);
    const c = visibleCrowPositions(0, 1400, 900, 0);
    expect(a.some((crow, i) => Math.abs(crow.x - c[i].x) > 20)).toBe(true);
  });

  it('world flocks spawn inside visible strips, big enough to read', () => {
    for (const fl of createAtmosphereState().flocks) {
      if (fl.side === 'north') { expect(fl.y).toBeGreaterThan(40); expect(fl.y).toBeLessThan(110); }
      else { expect(fl.y).toBeGreaterThan(596); expect(fl.y).toBeLessThan(690); }
      expect(fl.scale).toBeGreaterThanOrEqual(1);
      expect(fl.count).toBeGreaterThanOrEqual(6);
    }
  });

  it('renderer draws visible crows while moving, halt-gated', () => {
    expect(renderer).toContain('drawVisibleCrows(ctx, visX0, visX1, trainScroll, t, haltActive)');
    expect(atmosphere).toContain('if (haltActive) return; // pacing crows belong to the moving train');
    expect(atmosphere).toContain('export function drawCrow');
  });
});

describe('Khidki landscape crows', () => {
  it('flock always crosses the frame in the upper landscape', () => {
    for (const t of [0, 2.5, 17, 123]) {
      const flock = khidkiCrowFlock(t, 800, 450);
      const inFrame = flock.filter((c) => c.x > 0 && c.x < 800);
      expect(inFrame.length).toBeGreaterThanOrEqual(5);
      for (const c of flock) {
        expect(c.y).toBeGreaterThan(450 * 0.08);
        expect(c.y).toBeLessThan(450 * 0.42);
      }
    }
  });

  it('khidki tick draws crows over scenery as shutter opens', () => {
    expect(khidki).toContain('khidkiCrowFlock(now / 1000, rw, rh)');
    expect(khidki).toContain('drawCrow(weatherCtx');
  });
});
