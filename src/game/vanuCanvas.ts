/**
 * Vanu — ONE companion, Aditya's asset design, drawn on the game canvas
 * floating above Amit's head and following him. No DOM duplicate, no
 * code-drawn bot head. Expressions switch via reactVanu().
 */
import { reactionForEvent, vanuSpriteUrl, type VanuEvent, type VanuExpression } from '../ui/vanu';

export const VANU_CANVAS_SIZE = 72; // world px; ~90 visible at fit zoom (was ~120, oversized)
export const VANU_OFFSET_X = 14; // centred above Amit's head, slight right float
export const VANU_OFFSET_Y = -164; // centre above Amit's head (top ≈ y-125), never over his face

let expression: VanuExpression = 'idle';
let revertAt = 0;
let hintText: string | null = null;
let hintUntil = 0;
const sprites = new Map<VanuExpression, HTMLImageElement>();

function sprite(expr: VanuExpression): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let img = sprites.get(expr);
  if (!img) {
    img = new Image();
    img.src = vanuSpriteUrl(expr); // /images/vanu/vanu-<expression>.png
    sprites.set(expr, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function reactVanu(event: VanuEvent, hint?: string): void {
  const r = reactionForEvent(event);
  expression = r.expression;
  revertAt = r.holdMs > 0 ? performance.now() + r.holdMs : 0;
  sprite(expression); // warm the asset
  if (hint) { hintText = hint; hintUntil = performance.now() + 6000; }
}

export function currentVanuExpression(now = performance.now()): VanuExpression {
  if (revertAt && now >= revertAt) { expression = 'idle'; revertAt = 0; }
  return expression;
}

export function currentVanuHint(now = performance.now()): string | null {
  return hintText && now < hintUntil ? hintText : null;
}

export function vanuAnchor(playerX: number, playerY: number, t: number): { x: number; y: number } {
  return {
    x: playerX + VANU_OFFSET_X + Math.sin(t * 1.9) * 4,
    y: playerY + VANU_OFFSET_Y + Math.sin(t * 3.1) * 4,
  };
}

export function drawVanuCompanion(
  ctx: CanvasRenderingContext2D,
  playerX: number,
  playerY: number,
  t: number,
): void {
  const { x, y } = vanuAnchor(playerX, playerY, t);
  const img = sprite(currentVanuExpression()) ?? sprite('idle');
  // Soft shadow under her, on Amit's head level — grounding without occlusion.
  ctx.save();
  ctx.fillStyle = 'rgba(34,24,16,0.20)';
  ctx.beginPath();
  ctx.ellipse(x, y + VANU_CANVAS_SIZE / 2 + 4, 26, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  if (img) {
    ctx.drawImage(img, x - VANU_CANVAS_SIZE / 2, y - VANU_CANVAS_SIZE / 2, VANU_CANVAS_SIZE, VANU_CANVAS_SIZE);
  }
  ctx.restore();
}

/** Hit-test a canvas click on Vanu (generous for mobile thumbs). */
export function isClickOnVanu(wx: number, wy: number, playerX: number, playerY: number): boolean {
  return Math.hypot(wx - (playerX + VANU_OFFSET_X), wy - (playerY + VANU_OFFSET_Y)) <= VANU_CANVAS_SIZE / 2 + 14;
}
