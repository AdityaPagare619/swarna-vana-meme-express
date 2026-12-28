// Home button + browser Back (28 Dec user bug): no way from train to
// homepage; Back exited the site. Contract in src/ui/homeNav.ts.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { homeButtonAction, isSveHistoryState, popAction } from '../src/ui/homeNav';

const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');

describe('popAction', () => {
  it('Back from train goes homepage, not exit', () => {
    expect(popAction('train', { sveView: 'home' })).toBe('go-home');
  });
  it('Forward into train entry re-boards', () => {
    expect(popAction('home', { sveView: 'train', routeId: 'kannada' })).toBe('reboard');
  });
  it('Back from homepage / foreign entries untouched', () => {
    expect(popAction('home', { sveView: 'home' })).toBe('none');
    expect(popAction('train', null)).toBe('none');
    expect(popAction('train', { other: 1 })).toBe('none');
  });
});

describe('homeButtonAction', () => {
  it('delegates to history.back on train entry (Forward keeps working)', () => {
    expect(homeButtonAction({ sveView: 'train', routeId: 'kannada' })).toBe('history-back');
    expect(homeButtonAction({ sveView: 'home' })).toBe('direct');
    expect(homeButtonAction(null)).toBe('direct');
  });
  it('validates history state shape', () => {
    expect(isSveHistoryState({ sveView: 'home' })).toBe(true);
    expect(isSveHistoryState({ sveView: 'nope' })).toBe(false);
    expect(isSveHistoryState(undefined)).toBe(false);
  });
});

describe('main.ts wiring', () => {
  it('visible 🏠 Home in train HUD and Tools menu, both wired', () => {
    expect(main).toContain('id="btn-home"');
    expect(main).toContain('🏠 Home');
    expect(main).toContain('id="btn-home-tools"');
    expect(main).toContain("getElementById('btn-home')!.onclick = onHomeButton");
    expect(main).toContain("getElementById('btn-home-tools')!.onclick = onHomeButton");
  });
  it('boarding pushes train entry; boot sets home base; popstate handled', () => {
    expect(main).toContain("history.pushState({ sveView: 'train', routeId: route.id }, '')");
    expect(main).toContain("history.replaceState({ sveView: 'home' }, '')");
    expect(main).toContain("addEventListener('popstate'");
  });
  it('goHome saves progress before leaving', () => {
    expect(main).toMatch(/function goHome\(\): void \{\s*if \(started && state\) saveState\(state\);\s*showDeparture\(\);/);
  });
});
