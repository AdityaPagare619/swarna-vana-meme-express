// Lane A (27 Dec, Aditya's verdict): original intro film + homepage are the
// FIRST screen again. The Adhuri Baat onboarding (~6 pages) lives ON the
// homepage as a skippable overlay — never the boot screen, never blocking
// route select. Relay (💌) + diary (📔) reachable from homepage and HUD.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
const coldOpen = readFileSync(new URL('../src/ui/coldOpen.ts', import.meta.url), 'utf8');
const cutscene = readFileSync(new URL('../src/ui/openingCutscene.ts', import.meta.url), 'utf8');

describe('first screen = intro film → homepage', () => {
  it('boots into the opening film, not the cold open', () => {
    const boot = main.slice(main.lastIndexOf('// Boot with'));
    expect(boot).toContain('showOpeningStory();');
    expect(boot).not.toContain('showColdOpen');
    expect(main).not.toMatch(/^showColdOpen\(\);/m);
  });

  it('film exit lands on the homepage departure board (route/train select)', () => {
    expect(main).toMatch(/renderOpeningCutscene\(app, \{\s*onStartBoard: \(\) => \{\s*cutsceneCleanup = null;\s*showDeparture\(\);/);
    expect(main).toContain('renderDepartureBoard(');
  });

  it('film itself is skippable (Skip button + Esc)', () => {
    expect(cutscene).toContain('id="film-skip"');
    expect(cutscene).toMatch(/e\.key === 'Escape'\) exitGracefully\(\)/);
  });
});

describe('onboarding lives on the homepage, skippable, non-blocking', () => {
  it('homepage offers voicemail onboarding + relay + diary', () => {
    for (const id of ['dep-voicemail-btn', 'dep-relay-btn', 'dep-diary-btn']) {
      expect(main).toContain(`id="${id}"`);
    }
    expect(main).toContain("getElementById('dep-voicemail-btn')!.onclick = () => showColdOpenOverlay();");
    expect(main).toContain("getElementById('dep-relay-btn')!.onclick = () => showRelay(0);");
    expect(main).toContain("getElementById('dep-diary-btn')!.onclick = () => openDiaryOverlay(");
  });

  it('cold open renders into an overlay host, leaving the homepage mounted', () => {
    const overlay = main.slice(main.indexOf('function showColdOpenOverlay'));
    expect(overlay).toContain("host.id = 'cold-open-overlay'");
    expect(overlay).toContain('renderColdOpen(host, {');
    expect(overlay).not.toContain('renderColdOpen(app');
  });

  it('skip returns to the homepage; completion boards the chosen route', () => {
    const overlay = main.slice(main.indexOf('function showColdOpenOverlay'));
    expect(overlay).toMatch(/onSkip: \(\) => \{\s*close\(\);/);
    expect(overlay).toContain("boardRoute(r.language ?? 'marathi-deccan-queen', tongue);");
  });

  it('cold open shows a persistent Skip button and honours Esc when onSkip is wired', () => {
    expect(coldOpen).toContain('data-act="skip"');
    expect(coldOpen).toContain('Skip intro ›');
    expect(coldOpen).toMatch(/e\.key === 'Escape'\) skip\(\)/);
    expect(coldOpen).toContain('onSkip?: () => void;');
  });

  it('relay + diary stay reachable from the in-game HUD too', () => {
    expect(main).toContain('id="btn-adhuri"');
    expect(main).toContain('id="btn-diary"');
  });
});

describe('preload wiring is bundled (fix round: @vite-ignore import 404d in prod)', () => {
  it('statically imports startPreload and calls it at boot', () => {
    expect(main).toContain("import { startPreload, prefetchTier } from './game/preload';");
    expect(main).toContain('startPreload();');
    expect(main).not.toContain('@vite-ignore');
  });
});
