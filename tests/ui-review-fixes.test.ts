import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { dialogueLiveBadge, replySourceBadge } from '../src/ui/dialogue';
import {
  registerPanel, openPanelExclusive, closeAllPanels, currentPanel, resetPanelManager,
} from '../src/ui/panelManager';

describe('badge truth (one truth across surfaces)', () => {
  it('capped beats stale liveMode prop and earlier live reply', () => {
    const b = dialogueLiveBadge(true, [{ role: 'npc', source: 'live' }], true);
    expect(b.live).toBe(false);
    expect(b.label).toMatch(/limit reached/);
  });
  it('capped reply source reads scripted/capped, never Live', () => {
    const b = dialogueLiveBadge(true, [{ role: 'npc', source: 'capped' }]);
    expect(b.live).toBe(false);
    expect(b.label).not.toContain('● Live');
  });
  it('cache is not a live call now', () => {
    expect(dialogueLiveBadge(true, [{ role: 'npc', source: 'cache' }]).live).toBe(false);
    expect(replySourceBadge('cache')).toBe('cached reply');
  });
  it('only actual live source badges live', () => {
    expect(dialogueLiveBadge(false, [{ role: 'npc', source: 'live' }]).label).toBe('● Live Sarvam');
    expect(replySourceBadge('live')).toBe('● live');
    for (const s of ['mock', 'seed-fallback', 'error', 'capped', undefined]) {
      expect(replySourceBadge(s)).not.toBe('● live');
    }
  });
  it('main tags capped turns and passes capped to dialogue', () => {
    const main = readFileSync('src/main.ts', 'utf8');
    expect(main).toContain("source: j.capped ? 'capped' : j.source");
    expect(main).toContain('liveCapped,');
    expect(main).toContain('liveMode: liveMode && !liveCapped');
  });
  it('no static Live claims in chat tab / rhyme fallback', () => {
    expect(readFileSync('src/ui/miniGames.ts', 'utf8')).not.toContain('💬 Live Sarvam Chat');
    expect(readFileSync('src/ui/rhymeClash.ts', 'utf8')).not.toContain("v.source || 'live'");
  });
});

describe('single-panel manager', () => {
  beforeEach(() => resetPanelManager());
  it('opening Tools closes Train FM and vice versa', () => {
    const closed: string[] = [];
    registerPanel('tools', () => closed.push('tools'));
    registerPanel('train-fm', () => closed.push('train-fm'));
    openPanelExclusive('train-fm');
    expect(closed).toEqual(['tools']);
    openPanelExclusive('tools');
    expect(closed).toEqual(['tools', 'train-fm']);
    expect(currentPanel()).toBe('tools');
  });
  it('closeAllPanels closes everything', () => {
    let n = 0;
    registerPanel('a', () => n++);
    registerPanel('b', () => n++);
    openPanelExclusive('a');
    closeAllPanels();
    expect(currentPanel()).toBeNull();
    expect(n).toBeGreaterThanOrEqual(2);
  });
  it('main wires tools + radio through the manager', () => {
    const main = readFileSync('src/main.ts', 'utf8');
    expect(main).toContain("openPanelExclusive('tools')");
    expect(main).toContain("openPanelExclusive('train-fm')");
    expect(main).toContain('closeAllPanels()');
  });
  it('voice ladder offer queues after Word Powers close', () => {
    const bol = readFileSync('src/ui/bolIntegration.ts', 'utf8');
    expect(bol).toContain('pendingOffer = true');
    expect(bol).not.toContain("mountFutureAmitOffer(panel.querySelector('#bol-future')");
  });
});
