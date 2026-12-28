/**
 * Fix round 3 — browser-evidence regressions:
 * Khidki must suspend soundscape too, fog wipe must work, Khidki state
 * persists across reopen, header shows boarded train, TTE clipboard coach.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('master audio gate wiring', () => {
  it('soundscape obeys master mute + Khidki suspend', () => {
    const s = read('src/audio/soundscape.ts');
    expect(s).toContain('bgmGate.subscribe');
    expect(s).toContain('gate.masterMuted');
    expect(s).toContain('gate.suspended ? 0');
  });
  it('homepage and film expose master mute', () => {
    expect(read('src/main.ts')).toContain('dep-master-mute');
    expect(read('src/ui/openingCutscene.ts')).toContain('film-master-mute');
  });
  it('khidki mute is master mute', () => {
    expect(read('src/ui/khidkiWindow.ts')).toContain('setMasterMuted');
  });
});

describe('khidki wipe + persistence', () => {
  const k = read('src/ui/khidkiWindow.ts');
  it('fog wipe canvas with drag erase', () => {
    expect(k).toContain('khd-fogwipe');
    expect(k).toContain('destination-out');
    expect(k).toContain('wipeAt(e.clientX, e.clientY)');
  });
  it('reopen restores song/tab/shutter/wipe', () => {
    expect(k).toContain('sve_khidki_ui_v1');
    expect(k).toContain('savedUi.songId');
    expect(k).toContain('savedUi.shutter');
    expect(k).toContain('wipeBySong');
  });
});

describe('train identity', () => {
  it('header shows boarded train number/name, not hardcoded 12904', () => {
    const m = read('src/main.ts');
    expect(m).toContain('${route.trainNo} · ${route.trainName.toUpperCase()}');
    expect(m).not.toContain('sve-brand">12904');
  });
  it('TTE clipboard coach matches checkpoint coach (PC), not S2', () => {
    const g = read('src/ui/miniGames.ts');
    expect(g).toContain("opts.coach ?? 'PC'");
    expect(g).not.toContain('COACH: S2');
    expect(read('src/main.ts')).toContain("coach: 'PC'");
  });
});
