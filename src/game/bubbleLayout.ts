/**
 * Pure de-overlap layout for canvas speech bubbles / head badges.
 *
 * The coach view can want several floating labels at once (proximity
 * bubble, Vanu hint, Sarvam voice badges, objective marker). Drawn naively
 * they stack on top of each other and under the DOM objective pill.
 * This helper places rects in priority order (input order = highest
 * first), caps how many may show simultaneously, stacks later rects
 * vertically below anything they would hit, and drops a rect rather
 * than letting it overlap or enter the reserved objective zone.
 */

export interface BubbleRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface BubbleBox {
  /** Desired top-left + size, in the same (world) units as the bounds. */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface BubbleLayoutOptions {
  /** Nothing may start above this y (below the objective pill zone). */
  minTop: number;
  /** Nothing may end below this y. Default: unbounded. */
  maxBottom?: number;
  minLeft?: number;
  maxRight?: number;
  /** Clearance kept between placed rects. Default 6. */
  gap?: number;
  /** Cap on simultaneous bubbles; extras are dropped. Default 3. */
  maxSimultaneous?: number;
  /** Rects already on screen (e.g. the NPC bubble) to avoid. */
  avoid?: readonly BubbleRect[];
}

/** Screen px reserved at the top of the stage for the DOM objective
 *  pill (top:8px, wraps to ~3 lines on narrow screens) + clearance. */
export const OBJECTIVE_ZONE_PX = 88;

export function rectsIntersect(a: BubbleRect, b: BubbleRect, gap = 0): boolean {
  return !(a.x1 + gap <= b.x0 || a.x0 - gap >= b.x1 || a.y1 + gap <= b.y0 || a.y0 - gap >= b.y1);
}

/**
 * Place boxes in priority order. Returns one entry per input box:
 * the placed rect, or null when the box was dropped (over the cap, or
 * it could not fit without overlapping / leaving the bounds).
 * The first (highest-priority) box is only dropped by the cap/bounds,
 * never by another bubble.
 */
export function layoutBubbles(
  boxes: readonly BubbleBox[],
  opts: BubbleLayoutOptions,
): (BubbleRect | null)[] {
  const gap = opts.gap ?? 6;
  const cap = opts.maxSimultaneous ?? 3;
  const maxBottom = opts.maxBottom ?? Number.POSITIVE_INFINITY;
  const placed: BubbleRect[] = [...(opts.avoid ?? [])];
  const out: (BubbleRect | null)[] = [];
  let shown = 0;

  for (const box of boxes) {
    if (shown >= cap) {
      out.push(null);
      continue;
    }
    let x = box.x;
    if (opts.minLeft !== undefined) x = Math.max(opts.minLeft, x);
    if (opts.maxRight !== undefined) x = Math.min(opts.maxRight - box.w, x);
    let y = Math.max(opts.minTop, box.y);

    // Stack downward past every rect we would hit (bounded: each pass
    // moves y strictly below at least one placed rect).
    for (let pass = 0; pass <= placed.length; pass++) {
      const rect: BubbleRect = { x0: x, y0: y, x1: x + box.w, y1: y + box.h };
      const hit = placed.find((r) => rectsIntersect(rect, r, gap));
      if (!hit) break;
      y = hit.y1 + gap;
    }

    const rect: BubbleRect = { x0: x, y0: y, x1: x + box.w, y1: y + box.h };
    const fits =
      rect.y0 >= opts.minTop &&
      rect.y1 <= maxBottom &&
      (opts.minLeft === undefined || rect.x0 >= opts.minLeft) &&
      (opts.maxRight === undefined || rect.x1 <= opts.maxRight) &&
      !placed.some((r) => rectsIntersect(rect, r, gap));
    if (!fits) {
      out.push(null);
      continue;
    }
    placed.push(rect);
    shown++;
    out.push(rect);
  }
  return out;
}
