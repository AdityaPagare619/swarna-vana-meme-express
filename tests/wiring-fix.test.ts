import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createBelt, createSession, submitAttempt } from '../src/game/wordPowers';
import { resolveGoat, createWorld, applyBeat } from '../src/game/conductor';
import { A1_GATES } from '../src/game/gates';
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const main = read('src/main.ts');
const bol = read('src/ui/bolIntegration.ts');

describe('Word Powers wiring (browser-verification regression)', () => {
  it('static HUD + Tools buttons exist in main markup (not lazy-injected)', () => {
    expect(main).toContain('id="btn-wordpowers"');
    expect(main).toContain('id="btn-wordpowers-tools"');
    expect(main).toContain('🚪 Word Powers');
    expect(bol).not.toContain("btn.id = 'btn-bol'");
  });
  it('buttons and V shortcut open the exported panel', () => {
    expect(bol).toContain('export function openBolPanel');
    expect(main).toContain("['btn-wordpowers', 'btn-wordpowers-tools']");
    expect(main).toContain("k === 'v'");
    expect(main).toContain('bol.openBolPanel');
  });
  it('canvas Vanu tap opens Vanu panel, Akshara is a tab inside', () => {
    expect(main).toContain('onSarviClick: () => { void openWordPowers(); }');
    expect(bol).toContain('bol-akshara');
    expect(bol).toContain('Vanu · Akshara-Mitra');
  });
  it('Vanu is big: DOM 108px z95, canvas 3x scale, hit radius 78', () => {
    expect(bol).toContain('size: 108');
    expect(read('src/ui/vanu.ts')).toContain('z-index:95');
    expect(read('src/game/crowdArt.ts')).toContain('ctx.scale(3, 3)');
    expect(read('src/game/crowdArt.ts')).toContain('<= 78');
  });
  it('status pill shares capped truth with bottom bar', () => {
    expect(main).toContain('liveCapped = !!j?.capped');
    expect(main).toContain("liveCapped ? 'Live limit reached");
  });
  it('step-away needs two taps', () => {
    expect(read('src/ui/relayPlayer.ts')).toContain("btn.dataset.armed !== '1'");
  });
  it('gates playable: deepa passes, elu half, eli passes, hogu shoos goat', () => {
    const s = createSession(createBelt(), 'test');
    const lamp = A1_GATES.find((g) => g.id.includes('deepa'))!;
    expect(submitAttempt(s, lamp.id, 'deepa', 'typed').verdict.outcome).toBe('pass');
    const door = A1_GATES.find((g) => g.target.roman.includes('ēḷi') || g.id.includes('eli') || g.id.includes('door'))!;
    expect(submitAttempt(s, door.id, 'elu', 'typed').verdict.outcome).toBe('half');
    expect(submitAttempt(s, door.id, 'eli', 'typed').verdict.outcome).toBe('pass');
    const w = applyBeat(createWorld(), [{ tool: 'start_event', id: 'goat_boards' }]).world;
    expect(resolveGoat(w, 'hogu').resolved).toBe(true);
  });
});
