// Global NPC chat template: accent + session-local Vibe Meter honesty.
import { describe, expect, it } from 'vitest';
import { npcAccentFor, vibeCupsFor } from '../src/ui/dialogue';

describe('npcAccentFor', () => {
  it('is stable per NPC and a hex colour', () => {
    expect(npcAccentFor('College Card Squad')).toBe(npcAccentFor('College Card Squad'));
    expect(npcAccentFor('Ajji')).toMatch(/^#[0-9a-f]{6}$/i);
  });
});

describe('vibeCupsFor (session-local, no trust state wired)', () => {
  it('starts at one cup with no history', () => {
    expect(vibeCupsFor([])).toBe(1);
  });
  it('warms on a warm reaction or strong evaluation', () => {
    expect(vibeCupsFor([{ role: 'npc', text: 'x', reaction: 'laugh' }])).toBe(2);
    expect(
      vibeCupsFor([{ role: 'npc', text: 'x', evaluation: { verdict: 'great', score: 0.8, nextHint: '' } }]),
    ).toBe(2);
  });
  it('fills all three on gold cultural choice or warm+strong', () => {
    expect(vibeCupsFor([], 'gold')).toBe(2);
    expect(
      vibeCupsFor(
        [{ role: 'npc', text: 'x', reaction: 'warm', evaluation: { verdict: 'great', score: 90, nextHint: '' } }],
        'gold',
      ),
    ).toBe(3);
  });
  it('never exceeds three', () => {
    expect(vibeCupsFor([{ role: 'npc', text: 'x', reaction: 'warm' }], 'gold')).toBeLessThanOrEqual(3);
  });
});
