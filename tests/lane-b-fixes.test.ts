// Lane B fixes: (4) route-pure proximity bubbles + clear on coach change,
// (5) dialogue defaults to Chat tab, (6) dialogue above story bubbles,
// (9) visible 'Phrase Dominoes' label.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ambientLineForRoute,
  bubbleCoachMatches,
  buildNpcs,
} from '../src/game/topdownLayout';
import { foreignScriptsIn } from '../src/content/purity';

const ROOT = join(__dirname, '..');
const ROUTES: Array<[string, string]> = [
  ['kannada', 'kn-IN'],
  ['tamil', 'ta-IN'],
  ['marathi', 'mr-IN'],
  ['bengali', 'bn-IN'],
  ['malayalam', 'ml-IN'],
  ['telugu', 'te-IN'],
  ['gujarati', 'gu-IN'],
  ['punjabi', 'pa-IN'],
  ['odia', 'od-IN'],
  ['hindi', 'hi-IN'],
];

describe('bug 4 — proximity bubbles are route-pure', () => {
  it.each(ROUTES)('%s route: every NPC bubble line+voice is script-pure', (route, lang) => {
    for (const npc of buildNpcs(route)) {
      expect(foreignScriptsIn(npc.line, lang), `${npc.id} line on ${route}: ${npc.line}`).toEqual([]);
      expect(
        foreignScriptsIn(npc.ambientVoiceText, lang),
        `${npc.id} voice on ${route}: ${npc.ambientVoiceText}`,
      ).toEqual([]);
    }
  });

  it('Tamil Nesamani line does not leak onto the Kannada route, stays on Tamil', () => {
    const kn = buildNpcs('kannada').find((n) => n.id === 'meme-nesamani')!;
    expect(kn.line).not.toContain('ஆணி');
    const ta = buildNpcs('tamil').find((n) => n.id === 'meme-nesamani')!;
    expect(ta.line).toContain('ஆணி');
  });

  it('ambient fallback never borrows another route (crowd NPC on Tamil route)', () => {
    const line = ambientLineForRoute('newlywed-couple', 'tamil');
    expect(foreignScriptsIn(line.line, 'ta-IN')).toEqual([]);
    expect(foreignScriptsIn(line.voiceText, 'ta-IN')).toEqual([]);
  });

  it('bubbles clear across coaches / vestibule / platform mismatch', () => {
    expect(bubbleCoachMatches('B2', 'B2')).toBe(true);
    expect(bubbleCoachMatches('S2', 'B2')).toBe(false);
    expect(bubbleCoachMatches('G2', 'B2')).toBe(false);
    expect(bubbleCoachMatches('G2', 'S2')).toBe(false);
    expect(bubbleCoachMatches('PLATFORM', 'S2')).toBe(false);
    expect(bubbleCoachMatches('PLATFORM', 'PLATFORM')).toBe(true);
  });

  it('renderer + engine gate bubbles/nearest by coach and expose clearSpeechBubbles', () => {
    const renderer = readFileSync(join(ROOT, 'src/game/topdownRenderer.ts'), 'utf8');
    const engine = readFileSync(join(ROOT, 'src/game/topdownEngine.ts'), 'utf8');
    expect(renderer).toContain('bubbleCoachMatches(playerCoach, n.coach)');
    expect(renderer).not.toContain("hawkerLine ?? 'ಬಿಸಿ");
    expect(engine).toContain('bubbleCoachMatches(playerCoach, n.coach)');
    expect(engine).toContain('public clearSpeechBubbles()');
    expect(engine).toContain('this.clearSpeechBubbles();');
  });
});

describe('bugs 5/6/9 — dialogue surface', () => {
  const dialogue = readFileSync(join(ROOT, 'src/ui/dialogue.ts'), 'utf8');
  const theme = readFileSync(join(ROOT, 'src/ui/theme.css'), 'utf8');

  it('defaults to the Chat tab; Play Game is the unselected secondary tab', () => {
    expect(dialogue).toContain('data-sve-tab-chat');
    expect(dialogue).toMatch(/sve-dialogue-tab is-active" role="tab" aria-selected="true" data-sve-tab-chat/);
    expect(dialogue).toMatch(/role="tab" aria-selected="false" data-sve-switch-game/);
  });

  it("shows the exact visible 'Phrase Dominoes' label at every hint level", () => {
    expect(dialogue).toContain('data-sve-domino-label');
    expect(dialogue).toContain("'Phrase Dominoes — tap any to say it'");
    expect(dialogue).toContain("'Phrase Dominoes — tucked away for cold recall");
    expect(dialogue).not.toContain("'Phrase dominoes");
  });

  it('dialogue layers above stage story/drama bubbles', () => {
    const drawerZ = Number(theme.match(/--sve-z-drawer:\s*(\d+)/)?.[1]);
    const dramaZ = Number(theme.match(/\.sve-drama-bar \{[^}]*z-index:\s*(\d+)/s)?.[1]);
    expect(drawerZ).toBeGreaterThan(dramaZ);
    expect(dialogue).toContain('.sve-drawer-backdrop{position:fixed;inset:0;z-index:96;');
    expect(dialogue).toContain('bottom:14px;z-index:97;');
  });
});
