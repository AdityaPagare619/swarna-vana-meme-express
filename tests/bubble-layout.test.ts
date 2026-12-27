// Coach speech bubbles must never overlap each other or slide under
// the DOM objective pill. Pure layout helper — no canvas needed.
import { describe, expect, it } from 'vitest';
import { layoutBubbles, rectsIntersect, OBJECTIVE_ZONE_PX } from '../src/game/bubbleLayout';

const box = (x: number, y: number, w = 160, h = 42) => ({ x, y, w, h });

describe('layoutBubbles de-overlap', () => {
  it('stacks a second bubble below the first instead of overlapping', () => {
    const [a, b] = layoutBubbles([box(100, 120), box(110, 130)], { minTop: 100 });
    expect(a).toEqual({ x0: 100, y0: 120, x1: 260, y1: 162 });
    expect(b).not.toBeNull();
    expect(rectsIntersect(a!, b!, 6)).toBe(false);
    expect(b!.y0).toBeGreaterThanOrEqual(a!.y1 + 6);
  });

  it('keeps every bubble below the objective zone', () => {
    const placed = layoutBubbles([box(0, 0), box(0, 10), box(0, 20)], {
      minTop: OBJECTIVE_ZONE_PX,
    });
    for (const r of placed) {
      expect(r).not.toBeNull();
      expect(r!.y0).toBeGreaterThanOrEqual(OBJECTIVE_ZONE_PX);
    }
    // Fully stacked, pairwise clear.
    expect(rectsIntersect(placed[0]!, placed[1]!, 6)).toBe(false);
    expect(rectsIntersect(placed[1]!, placed[2]!, 6)).toBe(false);
  });

  it('caps simultaneous bubbles, dropping the lowest priority', () => {
    const placed = layoutBubbles(
      [box(0, 100), box(300, 100), box(600, 100), box(900, 100)],
      { minTop: 90, maxSimultaneous: 3 },
    );
    expect(placed.filter(Boolean)).toHaveLength(3);
    expect(placed[3]).toBeNull();
  });

  it('avoids a rect already on screen (NPC bubble vs Vanu hint)', () => {
    const npc = { x0: 100, y0: 120, x1: 260, y1: 162 };
    const [hint] = layoutBubbles([box(120, 130, 200, 30)], {
      minTop: 90,
      avoid: [npc],
    });
    expect(hint).not.toBeNull();
    expect(rectsIntersect(hint!, npc, 6)).toBe(false);
    expect(hint!.y0).toBeGreaterThanOrEqual(npc.y1 + 6);
  });

  it('drops a bubble that cannot fit above maxBottom rather than overlapping', () => {
    const placed = layoutBubbles([box(0, 100), box(0, 110)], {
      minTop: 90,
      maxBottom: 160, // second bubble stacked below would end at 196
    });
    expect(placed[0]).not.toBeNull();
    expect(placed[1]).toBeNull();
  });

  it('clamps horizontally into the viewport bounds', () => {
    const [r] = layoutBubbles([box(5000, 120)], {
      minTop: 90,
      minLeft: 12,
      maxRight: 800,
    });
    expect(r!.x1).toBeLessThanOrEqual(800);
    expect(r!.x0).toBeGreaterThanOrEqual(12);
  });
});
