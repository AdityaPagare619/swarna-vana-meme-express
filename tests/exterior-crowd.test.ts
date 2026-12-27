// Lane D exterior/platform crowd fix.
// Aditya's bug: mother + balloon kid standing outside a MOVING train.
// Platform props were halt-gated; platform NPCs were not. These tests pin
// the gate at the renderer's single choke point, the remade code-drawn
// figures, and the exterior refinement (ballast/semaphore/parallax/plates).
// Birds pacing the train are CORRECT and must stay.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildNpcs } from '../src/game/topdownLayout';
import { isPlatformNpc, visibleNpcsForHalt } from '../src/game/topdownRenderer';
import { isPlatformCrowdSprite, PLATFORM_CROWD_SPRITES } from '../src/game/crowdArt';
import { parallaxOffset, semaphoreAspect } from '../src/game/topdownAtmosphere';

const renderer = readFileSync(new URL('../src/game/topdownRenderer.ts', import.meta.url), 'utf8');
const atmosphere = readFileSync(new URL('../src/game/topdownAtmosphere.ts', import.meta.url), 'utf8');
const crowd = readFileSync(new URL('../src/game/crowdArt.ts', import.meta.url), 'utf8');
const textures = readFileSync(new URL('../src/game/topdownTextures.ts', import.meta.url), 'utf8');

describe('platform crowd only at a halt, never beside moving coaches', () => {
  const npcs = buildNpcs();
  const platform = npcs.filter((n) => n.coach === 'PLATFORM');

  it('layout really has platform figures (incl. balloon kid & mom)', () => {
    expect(platform.length).toBeGreaterThanOrEqual(4);
    expect(platform.map((n) => n.id)).toContain('balloon-kid-mom');
    expect(platform.every(isPlatformNpc)).toBe(true);
    expect(npcs.filter((n) => n.coach !== 'PLATFORM').some(isPlatformNpc)).toBe(false);
  });

  it('moving train: every platform figure is filtered out, coach NPCs stay', () => {
    const visible = visibleNpcsForHalt(npcs, false);
    expect(visible.some((n) => n.coach === 'PLATFORM')).toBe(false);
    expect(visible.map((n) => n.id)).not.toContain('balloon-kid-mom');
    expect(visible.length).toBe(npcs.length - platform.length);
  });

  it('halted train: the full platform crowd is back', () => {
    const visible = visibleNpcsForHalt(npcs, true);
    expect(visible.length).toBe(npcs.length);
    expect(visible.map((n) => n.id)).toContain('balloon-kid-mom');
  });

  it('renderer consumes the filtered list on every NPC surface', () => {
    expect(renderer).toContain('const visibleNpcs = visibleNpcsForHalt(npcs, haltActive)');
    for (const surface of [
      'drawObjectiveFloorRing(visibleNpcs',
      'drawYSortedScene(geom, player, visibleNpcs',
      'drawGossipRipples(ctx, visibleNpcs',
      'drawSpeakingRing(visibleNpcs',
      'drawSarvamBadges(player, visibleNpcs',
      'drawObjectiveMarker(visibleNpcs',
      'drawProximityBubbles(player, visibleNpcs',
      'drawDebugOverlay(geom, player, visibleNpcs',
    ]) {
      expect(renderer).toContain(surface);
    }
    // Defence in depth inside the Y-sorted scene itself
    expect(renderer).toContain('if (!haltActive && isPlatformNpc(n)) continue;');
    // Platform base + pigeons were already halt-gated; keep them so
    expect(renderer).toContain('if (haltActive) {\n      this.drawPlatformBase(haltName, t);');
    expect(renderer).toContain('if (haltActive) this.drawPlatformPigeons(t);');
  });
});

describe('mother + son balloons remade as proper code puppets (no crude asset)', () => {
  it('platform crowd sprites are named and recognised', () => {
    expect(PLATFORM_CROWD_SPRITES).toContain('balloon_kid_mom');
    expect(isPlatformCrowdSprite('balloon_kid_mom')).toBe(true);
    expect(isPlatformCrowdSprite('station_coolie')).toBe(true);
    expect(isPlatformCrowdSprite('family_parents_kid')).toBe(false);
  });

  it('figures have legs/shoes/arms/ears, saree pleats, bun, joined hands', () => {
    for (const marker of [
      'Lower body: saree/dress skirt',
      'Shoes / sandals',
      'Arms: sleeves angled',
      'marigold tucked in the bun',
      'Joined hands',
      "raised arm holding the balloon strings",
      'oval body, knot, specular highlight',
    ]) {
      expect(crowd).toContain(marker);
    }
  });

  it('no generated/green-screen asset, no image loading in crowd art', () => {
    expect(crowd).not.toContain('drawImage');
    expect(crowd).not.toMatch(/\.png|\.jpg|\.webp/);
  });
});

describe('exterior refinement', () => {
  it('semaphore tells the stopped/moving story', () => {
    expect(semaphoreAspect(true)).toBe('stop');
    expect(semaphoreAspect(false)).toBe('clear');
    expect(atmosphere).toContain('Lower-quadrant semaphore');
    expect(atmosphere).toContain('Spectacle lamp');
  });

  it('parallax depth ordering: hills < fields < foreground poles', () => {
    expect(parallaxOffset(1000, 0.35)).toBeLessThan(parallaxOffset(1000, 0.92));
    expect(parallaxOffset(1000, 0.92)).toBeLessThan(parallaxOffset(1000, 1.15));
    expect(atmosphere).toContain('Far parallax hills');
    expect(atmosphere).toContain('Tree-line scallops');
    expect(atmosphere).toContain('Catenary wires with real sag');
  });

  it('track: ballast shoulder, sleeper chairs, grass cess, rust rail foot', () => {
    for (const marker of ['Ballast shoulder', 'Rail chair plates', 'Grass tuft in the cess', 'rust bloom']) {
      expect(atmosphere).toContain(marker);
    }
    expect(textures).toContain('angular fractured stones');
    expect(textures).toContain('grassVerge');
  });

  it('platform edge + coach exterior plates', () => {
    for (const marker of [
      'White safety line',
      'coach-position markers',
      'Grass verge + weeds',
      'Centre destination board',
      'East-end coach number plate',
      'Exterior panel seams + rivet row',
      'Wheel discs + axleboxes',
    ]) {
      expect(renderer).toContain(marker);
    }
  });

  it('birds/crows pacing the moving train are kept and enhanced', () => {
    expect(atmosphere).toContain('Crows/birds pacing the moving train are CORRECT');
    expect(atmosphere).toContain('fan tail');
    expect(atmosphere).toContain('fingered primary feathers');
    expect(renderer).toContain('drawBirds(ctx, atmosphere.flocks, atmosphere.sparrows)');
  });
});
