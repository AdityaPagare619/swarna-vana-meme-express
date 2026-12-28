// Coach entry card art audit: every card image path must exist on disk,
// every coach must have a non-empty fallback chain, and the card must
// never degrade to a blank gradient. Regression: "S2 · Sleeper — card
// squad" rendered as an empty blue-purple gradient because B2/S2/D1 had
// no painting (null) and the img onerror removed the image outright.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  COACH_ENTRY_IDS,
  coachEntryImageChain,
  coachEntryPainting,
  coachEntrySlicedAsset,
} from '../src/ui/coachEntryCard';

const src = readFileSync(new URL('../src/ui/coachEntryCard.ts', import.meta.url), 'utf8');
const notebookCss = readFileSync(
  new URL('../src/ui/styles/notebook-extras.css', import.meta.url), 'utf8',
);
const pub = (p: string) => new URL(`../public${p}`, import.meta.url);

describe('coach entry card image paths exist on disk', () => {
  it('every coach (A1 lit + dark) has a chain and every path exists, non-empty', () => {
    for (const id of COACH_ENTRY_IDS) {
      for (const dark of [false, true]) {
        const chain = coachEntryImageChain(id, dark);
        expect(chain.length, `${id} dark=${dark}`).toBeGreaterThanOrEqual(2);
        expect(new Set(chain).size, `${id} deduped`).toBe(chain.length);
        for (const path of chain) {
          expect(path.startsWith('/images/'), path).toBe(true);
          expect(existsSync(pub(path)), `${id} -> ${path}`).toBe(true);
          expect(statSync(pub(path)).size, path).toBeGreaterThan(0);
        }
      }
    }
  });

  it('S2/B2/D1 (no painting) lead with their sliced coach asset, not nothing', () => {
    expect(coachEntryPainting('S2')).toBeNull();
    expect(coachEntryImageChain('S2')[0]).toBe('/images/ui/coach-red.webp');
    expect(coachEntryImageChain('B2')[0]).toBe('/images/ui/coach-teal.webp');
    expect(coachEntryImageChain('D1')[0]).toBe('/images/ui/coach-orange.webp');
  });

  it('painted coaches keep their painting first, sliced asset as fallback', () => {
    expect(coachEntryImageChain('A1')).toEqual([
      '/images/painted/a1-lit.jpg',
      '/images/painted/a1-dark.jpg',
      '/images/ui/coach-maroon.webp',
      '/images/ui/locomotive-brass.webp',
    ]);
    expect(coachEntryImageChain('A1', true)[0]).toBe('/images/painted/a1-dark.jpg');
    expect(coachEntryImageChain('PC')[0]).toBe('/images/painted/pantry.jpg');
    expect(coachEntryImageChain('PC')[1]).toBe('/images/ui/coach-blue-pantry.webp');
    expect(coachEntryImageChain('PLATFORM')[0]).toBe('/images/painted/station-arrival.jpg');
    expect(coachEntryImageChain('PLATFORM')[1]).toBe('/images/ui/platform-shelter.webp');
  });

  it('sliced mapping matches the canonical notebook-extras.css mapping', () => {
    for (const id of COACH_ENTRY_IDS) {
      const marker = `.sve-nb-coach[data-nb-jump="${id}"]::before`;
      const at = notebookCss.indexOf(marker);
      expect(at, marker).toBeGreaterThanOrEqual(0);
      const rule = notebookCss.slice(at, at + 400);
      expect(rule, `${id} notebook rule`).toContain(`url("${coachEntrySlicedAsset(id)}")`);
    }
  });
});

describe('never a blank gradient', () => {
  it('img error advances the chain instead of removing the image outright', () => {
    expect(src).not.toContain('onerror="this.remove()"');
    expect(src).toContain("addEventListener('error'");
    expect(src).toContain('step += 1');
    // Exhausted chain leaves the plate, labelled as such.
    expect(src).toContain("art.dataset.art = 'plate'");
  });

  it('patterned coach plate is always rendered behind the art', () => {
    expect(src).toContain('cec-plate');
    expect(src).toContain('cec-plate-code');
    expect(src).toContain('repeating-linear-gradient');
    expect(src).toContain('background-color:var(--cec-bg');
    // Plate precedes the img in markup, so it shows while loading too.
    const markup = src.slice(src.indexOf('container.innerHTML'));
    expect(markup.indexOf('cec-plate')).toBeLessThan(markup.indexOf('<img'));
  });

  it('station board only overlays the station painting itself', () => {
    expect(src).toContain('.cec-art[data-art="station"] .cec-board');
    expect(src).toContain("url.endsWith('station-arrival.jpg')");
  });
});

describe('preload on approach/hover/idle, no flood', () => {
  it('idle-gated, deduped, low priority, one coach at a time', () => {
    expect(src).toContain('requestIdleCallback');
    expect(src).toContain('preloaded.has(url)');
    expect(src).toContain("fetchPriority = 'low'");
    expect(src).toContain('export function preloadCoachEntryArt');
    expect(src).toContain('export function bindCoachEntryPreload');
    expect(src).toContain("addEventListener('pointerenter'");
    expect(src).toContain("addEventListener('focusin'");
    // No loop warming every coach's art at once.
    expect(src).not.toMatch(/COACH_ENTRY_IDS\.(forEach|map)\([^)]*preload/);
  });
});
