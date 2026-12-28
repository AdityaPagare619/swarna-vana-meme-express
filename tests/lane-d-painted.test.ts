// Lane D: painted onboarding + interior polish.
// No DOM env in this repo, so stage/skip behaviour is asserted on source
// (same pattern as homepage-first.test.ts) and pure helpers directly.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  COLD_OPEN_PAINTED,
  COLD_OPEN_STAGES,
  COLD_OPEN_VANU,
  naniWaveform,
} from '../src/ui/coldOpen';
import { coachEntryPainting } from '../src/ui/coachEntryCard';

const coldOpen = readFileSync(new URL('../src/ui/coldOpen.ts', import.meta.url), 'utf8');
const entryCard = readFileSync(new URL('../src/ui/coachEntryCard.ts', import.meta.url), 'utf8');
const atmosphere = readFileSync(new URL('../src/game/topdownAtmosphere.ts', import.meta.url), 'utf8');
const pub = (p: string) => new URL(`../public${p}`, import.meta.url);

describe('painted onboarding scenes', () => {
  it('every stage has a painted scene and the files exist', () => {
    expect(COLD_OPEN_STAGES).toEqual(['black', 'voicemail', 'try', 'carry', 'stamp', 'choice']);
    for (const stage of COLD_OPEN_STAGES) {
      expect(COLD_OPEN_PAINTED[stage]).toMatch(/^\/images\/painted\/.+\.jpg$/);
      expect(existsSync(pub(COLD_OPEN_PAINTED[stage]))).toBe(true);
    }
  });

  it('dark before understanding, lit for Ajji, pantry for the chai wallah', () => {
    expect(COLD_OPEN_PAINTED.black).toContain('a1-dark');
    expect(COLD_OPEN_PAINTED.voicemail).toContain('a1-dark');
    expect(COLD_OPEN_PAINTED.try).toContain('a1-lit');
    expect(COLD_OPEN_PAINTED.carry).toContain('pantry');
  });

  it('Vanu sprite slot on every stage with graceful missing-file fallback', () => {
    for (const stage of COLD_OPEN_STAGES) {
      expect(COLD_OPEN_VANU[stage]).toMatch(/^\/images\/vanu\/vanu-.+\.png$/);
    }
    expect(coldOpen).toContain('co-vanu-missing');
    expect(coldOpen).toContain('onerror="this.remove()');
  });
});

describe('Nani waveform — grey to gold (BOL §10)', () => {
  it('deterministic bars, only understood prefix lit', () => {
    const a = naniWaveform(36, 9);
    expect(a).toEqual(naniWaveform(36, 9));
    expect(a).toHaveLength(36);
    expect(a.filter((b) => b.lit)).toHaveLength(9);
    expect(a.slice(0, 9).every((b) => b.lit)).toBe(true);
    expect(a.slice(9).some((b) => b.lit)).toBe(false);
    expect(a.every((b) => b.h >= 10 && b.h <= 100)).toBe(true);
  });

  it('stamp stage lights one more word (chai) than the voicemail', () => {
    expect(coldOpen).toContain('waveformHtml(9,');
    expect(coldOpen).toContain('waveformHtml(10,');
  });
});

describe('onboarding stays skippable on every stage', () => {
  it('Skip button is in the shared shell (rendered for all stages) + Esc', () => {
    const shell = coldOpen.slice(coldOpen.indexOf('const shell'), coldOpen.indexOf('function draw'));
    expect(shell).toContain('data-act="skip"');
    expect(shell).toContain('Skip intro ›');
    expect(coldOpen).toMatch(/e\.key === 'Escape'\) skip\(\)/);
    expect(coldOpen).toContain("act === 'skip'");
  });

  it('stage beats present: tiffin, first sentence, understood, hand cup, choose route', () => {
    expect(coldOpen).toContain('co-tiffin');
    expect(coldOpen).toContain('data-chip');
    expect(coldOpen).toContain('He understood you');
    expect(coldOpen).toContain('co-cup');
    expect(coldOpen).toContain('Ajji takes the cup with both hands');
    expect(coldOpen).toContain('co-route-strip');
    expect(coldOpen).toContain('data-lang');
  });
});

describe('coach entry card helper', () => {
  it('paintings only where they honestly exist', () => {
    expect(coachEntryPainting('A1')).toBe('/images/painted/a1-lit.jpg');
    expect(coachEntryPainting('A1', true)).toBe('/images/painted/a1-dark.jpg');
    expect(coachEntryPainting('PC')).toBe('/images/painted/pantry.jpg');
    expect(coachEntryPainting('PLATFORM')).toBe('/images/painted/station-arrival.jpg');
    expect(coachEntryPainting('B2')).toBeNull();
    expect(coachEntryPainting('S2')).toBeNull();
    expect(coachEntryPainting('D1')).toBeNull();
  });

  it('skippable: Skip button, Esc, auto-dismiss; board text covered on platform', () => {
    expect(entryCard).toContain('data-act="skip"');
    expect(entryCard).toMatch(/e\.key === 'Escape'\) finish\(true\)/);
    expect(entryCard).toContain('autoDismissMs');
    expect(entryCard).toContain('cec-board');
    expect(entryCard).toContain('stationName');
  });
});

describe('interior polish is geometry, never a static coach image', () => {
  it('atmosphere references no painted image as a background', () => {
    expect(atmosphere).not.toContain('/images/painted');
    // Only drawImage allowed: the lazy crow sprite (never a coach background)
    expect(atmosphere.match(/drawImage/g)).toHaveLength(1);
    expect(atmosphere).toContain("'/images/ui/crow.webp'");
  });

  it('exports floor-layer polish: carpet motif, brass lamps, pantry props', () => {
    expect(atmosphere).toContain('export function drawInteriorPolish');
    expect(atmosphere).toContain('diamond motif');
    expect(atmosphere).toContain('Brass wall sconces');
    expect(atmosphere).toContain('Samosa tray');
    expect(atmosphere).toContain('cage lamps');
  });

  it('already-called frame functions carry visible polish now', () => {
    expect(atmosphere).toContain('Brass reading lamp');
    expect(atmosphere).toContain('light pool');
    expect(atmosphere).toContain('Brass hub');
    expect(atmosphere).toContain('twinkle');
  });
});
