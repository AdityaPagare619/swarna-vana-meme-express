import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import {
  VANU_CANVAS_SIZE, VANU_OFFSET_Y, reactVanu, currentVanuExpression,
  currentVanuHint, isClickOnVanu, vanuAnchor,
} from '../src/game/vanuCanvas';
import { vanuSpriteUrl } from '../src/ui/vanu';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('ONE Vanu — Aditya asset above Amit (screenshot regression)', () => {
  it('boring code-drawn bot head is gone', () => {
    const crowd = read('src/game/crowdArt.ts');
    expect(crowd).not.toContain('drawSarviCompanion');
    expect(crowd).not.toContain('origami wings');
    expect(read('src/game/topdownRenderer.ts')).not.toContain('drawSarviCompanion');
  });

  it('no duplicate DOM Vanu mounted', () => {
    const bol = read('src/ui/bolIntegration.ts');
    expect(bol).not.toContain('mountVanu(');
    expect(bol).toContain("reactVanu('greet'");
  });

  it('renderer draws the asset sprite above Amit, following him', () => {
    const renderer = read('src/game/topdownRenderer.ts');
    expect(renderer).toContain('drawVanuCompanion(ctx, player.x, player.y - vanuBob, t)');
    expect(vanuSpriteUrl('idle')).toBe('/images/vanu/vanu-idle.png');
    for (const expr of ['idle', 'listening', 'speaking', 'celebrate', 'sad'] as const) {
      expect(existsSync(new URL(`../public${vanuSpriteUrl(expr)}`, import.meta.url))).toBe(true);
    }
  });

  it('topmost overlay pass: Vanu+bubble after world/NPCs/walls, never occluded', () => {
    const renderer = read('src/game/topdownRenderer.ts');
    const vanuAt = renderer.indexOf('drawVanuCompanion(ctx, player.x');
    expect(vanuAt).toBeGreaterThan(renderer.indexOf('this.drawYSortedScene'));
    expect(vanuAt).toBeGreaterThan(renderer.indexOf('this.drawCutawayWalls'));
    expect(vanuAt).toBeGreaterThan(renderer.indexOf('this.drawProximityBubbles'));
    expect(vanuAt).toBeLessThan(renderer.indexOf('this.drawSarviHintBubble(player, vanuHint'));
    // not inside Y-sorted drawPlayer anymore
    const drawPlayer = renderer.slice(renderer.indexOf('private drawPlayer'), renderer.indexOf('private drawCutawayWalls'));
    expect(drawPlayer).not.toContain('drawVanuCompanion(');
  });

  it('size ~72 world px (~90 on screen) centred above Amit, never over face', () => {
    expect(VANU_CANVAS_SIZE).toBeGreaterThanOrEqual(68);
    expect(VANU_CANVAS_SIZE).toBeLessThanOrEqual(76);
    expect(VANU_OFFSET_Y + VANU_CANVAS_SIZE / 2).toBeLessThanOrEqual(-120);
    const a = vanuAnchor(500, 400, 0);
    expect(a.y).toBeLessThan(400 - 120);
  });

  it('expressions switch and hint attaches', () => {
    reactVanu('mic-open');
    expect(currentVanuExpression()).toBe('listening');
    reactVanu('gate-open', 'Light!');
    expect(currentVanuExpression()).toBe('celebrate');
    expect(currentVanuHint()).toBe('Light!');
    reactVanu('miss');
    expect(currentVanuExpression()).toBe('sad');
    reactVanu('idle');
    expect(currentVanuExpression()).toBe('idle');
  });

  it('tap on Vanu hits, tap on Amit face does not', () => {
    const a = vanuAnchor(500, 400, 0);
    expect(isClickOnVanu(a.x, a.y, 500, 400)).toBe(true);
    expect(isClickOnVanu(500, 400 - 90, 500, 400)).toBe(false); // Amit's face
    expect(read('src/game/topdownEngine.ts')).toContain('isClickOnVanu(wx, wy, this.player.x, this.player.y)');
    expect(read('src/main.ts')).toContain('onSarviClick: () => { void openWordPowers(); }');
  });
});
