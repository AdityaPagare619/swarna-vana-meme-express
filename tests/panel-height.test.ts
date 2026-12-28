// Panel-height guard: a centred panel taller than its backdrop's padded
// content box clips its header off the top, unreachable by scroll (the
// Akshara bug: #modal > * capped the fixed backdrop at 92dvh/800px while
// the panel allowed 92dvh/900px). Fixed backdrops stay uncapped; panels
// cap at 92dvh AND the backdrop's padded box; headers stay put, bodies
// scroll internally.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), 'utf8');
const theme = read('src/ui/theme.css');
const akshara = read('src/ui/styles/akshara.css');

describe('panel height / header visibility', () => {
  it('fixed backdrops under #modal are exempt from the 92dvh/800px cap', () => {
    for (const cls of [
      'sve-modal-backdrop', 'sve-di-backdrop', 'sve-twin-backdrop',
      'sve-lb-backdrop', 'sve-rc-backdrop', 'sve-arr-backdrop',
      'sve-hub-backdrop', 'sve-sk-backdrop',
      'sve-nb-backdrop', 'sve-khidki-backdrop',
      'sve-pc-backdrop', 'sve-vlab-backdrop', 'sve-srs-backdrop',
    ]) {
      expect(theme, cls).toContain(`#modal > .${cls}`);
    }
    const exempt = theme.slice(theme.indexOf('#modal > .sve-modal-backdrop'));
    expect(exempt.slice(0, 600)).toContain('max-height: none');
    expect(exempt.slice(0, 600)).toContain('height: 100dvh');
  });

  it('Akshara: 92dvh cap within padded box, sticky header, internal scroll', () => {
    expect(akshara).toContain('max-height: min(92dvh, 900px, calc(100dvh - 32px))');
    expect(akshara).toContain('max-height: min(92dvh, calc(100dvh - 24px))'); // mobile
    expect(akshara).not.toMatch(/max-height:\s*9[3-9]dvh/);
    const header = akshara.slice(akshara.indexOf('.sve-ak-modal .sve-ak-header {'));
    expect(header.slice(0, 300)).toContain('position: sticky');
    expect(header.slice(0, 300)).toContain('flex: none');
    const body = akshara.slice(akshara.indexOf('.sve-ak-modal .sve-ak-body {'));
    expect(body.slice(0, 300)).toContain('min-height: 0');
    expect(body.slice(0, 300)).toContain('overflow-y: auto');
  });

  it('no panel stylesheet caps a panel above 92dvh', () => {
    const sheets = [
      'src/ui/theme.css',
      ...readdirSync(join(root, 'src/ui/styles'))
        .filter((f) => f.endsWith('.css'))
        .map((f) => `src/ui/styles/${f}`),
    ];
    for (const sheet of sheets) {
      const css = read(sheet);
      for (const m of css.matchAll(/max-height:\s*(?:min\()?\s*(\d+(?:\.\d+)?)dvh/g)) {
        expect(Number(m[1]), `${sheet}: ${m[0]}`).toBeLessThanOrEqual(92);
      }
    }
  });
});
