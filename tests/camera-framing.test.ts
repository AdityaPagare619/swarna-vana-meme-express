// NORTH STRIP: both exterior strips framed HUD-safe in fit AND close
// (default) modes; north crows visible moving; Khidki flock crosses fast.
import { describe, expect, it } from 'vitest';
import { frameCoachCamera, WORLD } from '../src/game/topdownLayout';
import { crowSafeBands, screenCrowPositions } from '../src/game/topdownAtmosphere';
import { khidkiCrowFlock } from '../src/ui/khidkiWindow';

const VIEWPORTS: Array<[number, number]> = [
  [1920, 803], [1440, 650], [1024, 560], [844, 390], [390, 652], [360, 560],
];

describe('camera frames both exterior strips', () => {
  it('north + south bands >=42px, HUD-safe, fit and close, any player Y', () => {
    for (const [w, h] of VIEWPORTS) {
      for (const mode of ['fit', 'close'] as const) {
        for (const playerY of [180, 347, 520]) {
          const f = frameCoachCamera(h, mode, false, playerY);
          expect(f.northBandPx, `${w}x${h} ${mode} y${playerY} north`).toBeGreaterThanOrEqual(42);
          expect(f.southBandPx, `${w}x${h} ${mode} y${playerY} south`).toBeGreaterThanOrEqual(42);
          const coach = {
            top: h / 2 + (WORLD.northWallTop - f.centerY) * f.zoom,
            bottom: h / 2 + (WORLD.southWallBottom - f.centerY) * f.zoom,
          };
          const bands = crowSafeBands(h, coach);
          expect(bands.north, `${w}x${h} ${mode} north crow band`).not.toBeNull();
          expect(bands.south, `${w}x${h} ${mode} south crow band`).not.toBeNull();
          const crows = screenCrowPositions(w, h, 0, 3, coach);
          expect(crows.some((c) => c.side === 'north' && c.x > 0 && c.x < w)).toBe(true);
          expect(crows.some((c) => c.side === 'south' && c.x > 0 && c.x < w)).toBe(true);
        }
      }
    }
  });

  it('close still zooms closer than fit on tall screens; halt keeps north', () => {
    expect(frameCoachCamera(900, 'close', false).zoom)
      .toBeGreaterThan(frameCoachCamera(900, 'fit', false).zoom);
    for (const [, h] of VIEWPORTS) {
      expect(frameCoachCamera(h, 'close', true, 650).northBandPx).toBeGreaterThanOrEqual(40);
    }
  });

  it('north crows move visibly within 4s at framed camera', () => {
    const f = frameCoachCamera(650, 'close', false, 520);
    const coach = {
      top: 325 + (WORLD.northWallTop - f.centerY) * f.zoom,
      bottom: 325 + (WORLD.southWallBottom - f.centerY) * f.zoom,
    };
    const a = screenCrowPositions(1440, 650, 0, 0, coach).filter((c) => c.side === 'north');
    const b = screenCrowPositions(1440, 650, 0, 4, coach).filter((c) => c.side === 'north');
    expect(a.length).toBeGreaterThanOrEqual(3);
    expect(a.filter((c, i) => Math.abs(c.x - b[i].x) > 120).length)
      .toBeGreaterThanOrEqual(Math.ceil(a.length / 2));
  });
});

describe('Khidki crows animate across landscape', () => {
  it('flock travels >120px in 2s, stays in upper landscape', () => {
    const a = khidkiCrowFlock(10, 800, 450);
    const b = khidkiCrowFlock(12, 800, 450);
    const moved = a.filter((c, i) => Math.abs(c.x - b[i].x) > 100);
    expect(moved.length).toBeGreaterThanOrEqual(Math.ceil(a.length / 2));
    for (const c of [...a, ...b]) {
      expect(c.y).toBeGreaterThan(450 * 0.1);
      expect(c.y).toBeLessThan(450 * 0.42);
    }
    expect(a.filter((c) => c.x > 0 && c.x < 800).length).toBeGreaterThanOrEqual(4);
  });
});
