// Vanu mascot: sprite contract, reaction map, one-line hint law, and the
// floating companion's DOM behaviour (fake DOM — vitest runs in node here).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  VANU_EXPRESSIONS,
  VANU_NAME,
  VANU_TURBANS,
  isStickyExpression,
  clampVanuSize,
  mountVanu,
  oneLineHint,
  vanuPlacement,
  reactionForEvent,
  vanuSpriteUrl,
} from '../src/ui/vanu';

const SPRITE_DIR = join(process.cwd(), 'public/images/vanu');

describe('vanu sprites on disk', () => {
  it('has a transparent PNG for every expression', () => {
    for (const expr of VANU_EXPRESSIONS) {
      const file = join(SPRITE_DIR, `vanu-${expr}.png`);
      expect(existsSync(file), file).toBe(true);
      const bytes = readFileSync(file);
      expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a'); // PNG magic
      // IHDR colour type 3 (palette) with a tRNS chunk = real transparency.
      expect(bytes.includes(Buffer.from('tRNS'))).toBe(true);
    }
  });

  it('has every route turban colour for idle', () => {
    for (const turban of VANU_TURBANS) {
      expect(existsSync(join(SPRITE_DIR, `vanu-idle-${turban}.png`)), turban).toBe(true);
    }
  });

  it('the head-only full-body generation is gone, nani-home removed (perf: unused)', () => {
    expect(existsSync(join(SPRITE_DIR, 'media-generation-vanu-full-body-0-50067c35-d4e6-4098-92d0-5fc064475c1f.webp'))).toBe(false);
    expect(existsSync(join(SPRITE_DIR, 'media-generation-nani-home-0-fcf9c93d-8da3-42a6-a8dd-4a79e3cd5541.webp'))).toBe(false);
  });
});

describe('vanuSpriteUrl', () => {
  it('maps expressions to sprite files', () => {
    expect(vanuSpriteUrl('idle')).toBe('/images/vanu/vanu-idle.png');
    expect(vanuSpriteUrl('celebrate')).toBe('/images/vanu/vanu-celebrate.png');
  });
  it('turban colour applies to idle only', () => {
    expect(vanuSpriteUrl('idle', 'saffron')).toBe('/images/vanu/vanu-idle-saffron.png');
    expect(vanuSpriteUrl('listening', 'saffron')).toBe('/images/vanu/vanu-listening.png');
    expect(vanuSpriteUrl('idle', 'teal')).toBe('/images/vanu/vanu-idle.png');
  });
});

describe('reactionForEvent', () => {
  it('mic open listens (sticky), correct celebrates then idles', () => {
    expect(reactionForEvent('mic-open')).toEqual({ expression: 'listening', holdMs: 0 });
    expect(isStickyExpression('listening')).toBe(true);
    const correct = reactionForEvent('correct');
    expect(correct.expression).toBe('celebrate');
    expect(correct.holdMs).toBeGreaterThan(0);
  });
  it('a miss is brief and never sticky (no punishment)', () => {
    const miss = reactionForEvent('miss');
    expect(miss.expression).toBe('sad');
    expect(miss.holdMs).toBeLessThan(reactionForEvent('correct').holdMs);
  });
  it('stuck thinks, away sleeps, wake idles', () => {
    expect(reactionForEvent('stuck').expression).toBe('thinking');
    expect(reactionForEvent('away').expression).toBe('sleep');
    expect(reactionForEvent('wake').expression).toBe('idle');
  });
});

describe('oneLineHint — one hint, one line, never a lecture', () => {
  it('collapses newlines and whitespace', () => {
    expect(oneLineHint('  Say   dīpa\nthen tap  ')).toBe('Say dīpa then tap');
  });
  it('caps long hints with an ellipsis at a word boundary', () => {
    const long = 'word '.repeat(40).trim();
    const hint = oneLineHint(long);
    expect(hint.length).toBeLessThanOrEqual(90);
    expect(hint.endsWith('…')).toBe(true);
  });
  it('empty stays empty', () => {
    expect(oneLineHint('   ')).toBe('');
  });
});

// --- minimal fake DOM -------------------------------------------------------
class FakeEl {
  className = '';
  id = '';
  textContent = '';
  alt = '';
  src = '';
  draggable = true;
  dataset: Record<string, string> = {};
  children: FakeEl[] = [];
  removed = false;
  ownerDocument: unknown;
  style = {
    left: '', top: '',
    props: {} as Record<string, string>,
    setProperty(k: string, v: string) { this.props[k] = v; },
  };
  attrs: Record<string, string> = {};
  listeners: Record<string, Array<(e: never) => void>> = {};
  appendChild(child: FakeEl) { this.children.push(child); return child; }
  setAttribute(k: string, v: string) { this.attrs[k] = v; }
  addEventListener(k: string, fn: (e: never) => void) { (this.listeners[k] ??= []).push(fn); }
  removeEventListener(k: string, fn: (e: never) => void) {
    this.listeners[k] = (this.listeners[k] ?? []).filter((f) => f !== fn);
  }
  remove() { this.removed = true; }
  getBoundingClientRect() { return { left: 300, right: 380, top: 500, bottom: 560, width: 80, height: 60 }; }
  find(pred: (el: FakeEl) => boolean): FakeEl | undefined {
    if (pred(this)) return this;
    for (const c of this.children) { const hit = c.find(pred); if (hit) return hit; }
    return undefined;
  }
}

function fakeContainer() {
  const head = new FakeEl();
  const doc = {
    head,
    body: new FakeEl(),
    defaultView: { innerWidth: 1024, innerHeight: 768 },
    createElement: () => { const el = new FakeEl(); el.ownerDocument = doc; return el; },
    getElementById: (id: string) => head.children.find((c) => c.id === id) ?? null,
  };
  const container = new FakeEl();
  container.ownerDocument = doc;
  return container as unknown as HTMLElement & FakeEl;
}

describe('mountVanu', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // Do not invoke the callback: followAnchor re-schedules itself each frame.
    vi.stubGlobal('requestAnimationFrame', () => 1);
    vi.stubGlobal('cancelAnimationFrame', () => {});
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('mounts named, idle, with bob/shadow/hint parts', () => {
    const container = fakeContainer();
    const vanu = mountVanu(container);
    expect(vanu.expression).toBe('idle');
    const root = container.children[0];
    expect(root.attrs['aria-label']).toContain(VANU_NAME);
    expect(root.find((e) => e.className.includes('sve-vanu__bob'))).toBeTruthy();
    expect(root.find((e) => e.className.includes('sve-vanu__shadow'))).toBeTruthy();
    expect(root.find((e) => e.textContent === VANU_NAME)).toBeTruthy();
    const img = root.find((e) => e.dataset.vanu === 'img');
    expect(img?.src).toBe('/images/vanu/vanu-idle.png');
    vanu.destroy();
    expect(root.removed).toBe(true);
  });

  it('react(correct) celebrates then returns to idle; listening sticks', () => {
    const vanu = mountVanu(fakeContainer());
    vanu.react('mic-open');
    vi.advanceTimersByTime(10_000);
    expect(vanu.expression).toBe('listening');
    vanu.react('correct');
    expect(vanu.expression).toBe('celebrate');
    vi.advanceTimersByTime(2_600);
    expect(vanu.expression).toBe('idle');
    vanu.destroy();
  });

  it('react(stuck) shows exactly one line of hint, then hides it', () => {
    const container = fakeContainer();
    const vanu = mountVanu(container);
    vanu.react('stuck', { hint: 'Try:\n  ದೀಪ   ಕೊಡಿ' });
    expect(vanu.expression).toBe('thinking');
    const hint = container.children[0].find((e) => e.dataset.vanu === 'hint');
    expect(hint?.textContent).toBe('Try: ದೀಪ ಕೊಡಿ');
    expect(hint?.className).toContain('sve-vanu__hint--on');
    vi.advanceTimersByTime(6_000);
    expect(hint?.className).not.toContain('--on');
    vanu.destroy();
  });

  it('turban colour recolours idle; expressions keep the teal set', () => {
    const container = fakeContainer();
    const vanu = mountVanu(container, { turban: 'purple' });
    const img = container.children[0].find((e) => e.dataset.vanu === 'img');
    expect(img?.src).toBe('/images/vanu/vanu-idle-purple.png');
    vanu.setExpression('wink');
    expect(img?.src).toBe('/images/vanu/vanu-wink.png');
    vanu.setTurban('navy');
    vanu.setExpression('idle');
    expect(img?.src).toBe('/images/vanu/vanu-idle-navy.png');
    vanu.destroy();
  });

  it('follows its anchor element', () => {
    const container = fakeContainer();
    const anchor = new FakeEl() as unknown as HTMLElement;
    const vanu = mountVanu(container, { anchor, size: 96 });
    const root = container.children[0];
    expect(root.className).toContain('sve-vanu--anchored');
    // size 96 clamps to 104; above anchor: left 380-104=276, top 500-104-10=386
    expect(root.style.left).toBe('276px');
    expect(root.style.top).toBe('386px');
    vanu.setAnchor(null);
    expect(root.className).not.toContain('sve-vanu--anchored');
    vanu.destroy();
  });

  it('falls asleep when idle too long, wakes on react', () => {
    const vanu = mountVanu(fakeContainer(), { idleSleepMs: 30_000 });
    vi.advanceTimersByTime(30_000);
    expect(vanu.expression).toBe('sleep');
    vanu.react('wake');
    expect(vanu.expression).toBe('idle');
    vanu.destroy();
  });
});

describe('PERF lane D — presence, placement, bubble flip', () => {
  it('clamps display size into the 104-118px box band (78-88px visible)', () => {
    expect(clampVanuSize(35)).toBe(104);
    expect(clampVanuSize(92)).toBe(104);
    expect(clampVanuSize(110)).toBe(110);
    expect(clampVanuSize(400)).toBe(118);
    expect(clampVanuSize(undefined)).toBe(110);
  });
  it('sprite sources are >=320px so the bigger display stays crisp', () => {
    for (const expr of VANU_EXPRESSIONS) {
      const b = readFileSync(join(SPRITE_DIR, `vanu-${expr}.png`));
      expect(b.readUInt32BE(16), expr).toBeGreaterThanOrEqual(320); // IHDR width
    }
  });
  it('floats above a mid-screen anchor (above Amit), bubble above her', () => {
    const p = vanuPlacement({ left: 400, right: 460, top: 400, bottom: 470 }, 110, { width: 1024, height: 768 });
    expect(p).toMatchObject({ x: 350, y: 280, bubble: 'above', bubbleAlign: 'center' });
  });
  it('top-hugging anchor (objective pill): drops below it, bubble below her', () => {
    const p = vanuPlacement({ left: 400, right: 620, top: 6, bottom: 38 }, 110, { width: 1024, height: 768 });
    expect(p.y).toBe(48);
    expect(p.bubble).toBe('below');
  });
  it('bubble aligns inward near viewport edges; position stays on-screen', () => {
    const vp = { width: 390, height: 700 };
    expect(vanuPlacement({ left: 0, right: 60, top: 400, bottom: 460 }, 110, vp).bubbleAlign).toBe('start');
    const right = vanuPlacement({ left: 330, right: 390, top: 400, bottom: 460 }, 110, vp);
    expect(right.bubbleAlign).toBe('end');
    expect(right.x).toBeLessThanOrEqual(390 - 110 - 8);
  });
});
