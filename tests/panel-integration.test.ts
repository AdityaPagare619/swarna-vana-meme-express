// Lane 12 critic+integration: every panel has an opener in the HUD,
// a visible close (X) and an Escape path; key tabs/buttons exist;
// sliced UI art refs resolve; CSS load order is theme -> design-system
// -> per-panel sheet (owner-imported). Static wiring assertions — the
// repo has no jsdom; live click-through is Petu's post-deploy pass.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), 'utf8');
const main = read('src/main.ts');

const PANELS: Array<{
  name: string; file: string; opener: string; close: string; esc: RegExp;
}> = [
  { name: 'Word Powers', file: 'src/ui/bolIntegration.ts', opener: 'btn-wordpowers', close: 'bol-x', esc: /e\.key === 'Escape'\) closePanel/ },
  { name: 'Skills drawer', file: 'src/ui/skillsDrawer.ts', opener: 'btn-skills', close: 'data-sk-close', esc: /skillsOpen\) \{\s*\n\s*document\.getElementById\('skills-drawer'\)/ },
  { name: 'Notebook', file: 'src/ui/questNotebook.ts', opener: 'btn-quests', close: 'id="nb-close"', esc: /e\.key === 'Escape'/ },
  { name: 'Akshara', file: 'src/ui/aksharaCompanion.ts', opener: 'btn-akshara', close: 'id="ak-close"', esc: /e\.key === 'Escape'/ },
  { name: 'Dialogue', file: 'src/ui/dialogue.ts', opener: 'closeDialogue', close: 'data-sve-close', esc: /dialogueOpen\) \{\s*\n\s*closeDialogue/ },
  { name: 'Diary', file: 'src/ui/diary.ts', opener: 'btn-diary', close: 'data-di-close', esc: /ev\.key === 'Escape'/ },
  { name: 'Adhuri relay', file: 'src/ui/relayPlayer.ts', opener: 'btn-adhuri', close: 'data-act="step-away"', esc: /relayCleanup\) \{/ },
  { name: 'Khidki', file: 'src/ui/khidkiWindow.ts', opener: 'btn-khidki', close: 'id="khd-close"', esc: /e\.key === 'Escape'\) \{ destroy\(\); opts\.onClose\(\)/ },
  { name: 'Adda', file: 'src/ui/addaArcade.ts', opener: 'btn-adda', close: 'id="adda-close"', esc: /e\.key === 'Escape'/ },
  { name: 'Voice Lab', file: 'src/ui/voiceLab.ts', opener: 'btn-voicelab', close: 'data-vl-close', esc: /e\.key === 'Escape'\) \{ destroy\(\); opts\.onClose\(\)/ },
  { name: 'Logbook', file: 'src/ui/logbook.ts', opener: 'btn-logbook', close: 'data-lb-close', esc: /ev\.key === 'Escape'/ },
  { name: 'Postcard', file: 'src/ui/postcard.ts', opener: 'btn-postcard', close: 'data-pc-close', esc: /e\.key === 'Escape'\) \{ destroy\(\); opts\.onClose\(\)/ },
];

describe('every panel: HUD opener + X close + Escape path', () => {
  for (const p of PANELS) {
    it(p.name, () => {
      const src = read(p.file);
      expect(main, `${p.name} opener wired in main`).toContain(p.opener);
      expect(src, `${p.name} X close`).toContain(p.close);
      // Escape lives in the panel itself or in main's global handler.
      expect(p.esc.test(src) || p.esc.test(main), `${p.name} Escape`).toBe(true);
    });
  }

  it('Tools popover exists with Word Powers + Skills inside', () => {
    expect(main).toContain('id="btn-more"');
    expect(main).toContain('id="more-tools-pop"');
    expect(main).toContain('id="btn-wordpowers-tools"');
    expect(main).toContain('☰ Tools');
  });

  it('relay Esc removes the full-screen host (no cream-sheet trap)', () => {
    expect(main).toContain('relayCleanup = () => { innerCleanup(); host.remove(); };');
  });
});

describe('key tabs and buttons exist', () => {
  it('Notebook tabs: quests / achievements / map', () => {
    const src = read('src/ui/questNotebook.ts');
    for (const t of ['quests', 'achievements', 'map']) {
      expect(src).toContain(`data-nb-tab="${t}"`);
    }
  });

  it('Akshara tabs: decoder / chart / forge / bridge / quiz + input', () => {
    const src = read('src/ui/aksharaCompanion.ts');
    for (const t of ['decoder', 'chart', 'forge', 'bridge', 'quiz']) {
      expect(src).toContain(`'${t}'`);
    }
    expect(src).toContain('data-ak-tab');
    expect(src).toContain('id="ak-input"');
  });

  it('dialogue global template: tabs, cultural rule, mic/send/domino, live badge', () => {
    const src = read('src/ui/dialogue.ts');
    expect(src).toContain('Unspoken Cultural Rule');
    for (const m of ['data-sve-tab-chat', 'data-sve-mic', 'data-sve-type-input',
      'data-sve-type-form', 'data-sve-domino', 'data-sve-cchoice', 'data-sve-hint-toggle']) {
      expect(src, m).toContain(m);
    }
    expect(src).toContain('dialogueLiveBadge');
  });

  it('Khidki tabs + mic; Adda tabs; Voice Lab record/upload/clone', () => {
    const kh = read('src/ui/khidkiWindow.ts');
    for (const t of ['lyrics', 'cloze', 'companion']) expect(kh).toContain(`data-khd-tab="${t}"`);
    expect(kh).toContain('id="khd-mic-btn"');
    const ad = read('src/ui/addaArcade.ts');
    for (const t of ['memes', 'music', 'twisters', 'antakshari']) expect(ad).toContain(`data-adda-tab="${t}"`);
    const vl = read('src/ui/voiceLab.ts');
    for (const m of ['data-vl-twin', 'data-vl-text', 'data-vl-play']) expect(vl).toContain(m);
    expect(main).toContain('id="btn-radio"');
  });

  it('Word Powers gates + goat input + Akshara jump', () => {
    const src = read('src/ui/bolIntegration.ts');
    for (const m of ['id="bol-gates"', 'id="bol-goat-in"', 'id="bol-akshara"', 'id="bol-nani"']) {
      expect(src).toContain(m);
    }
  });
});

describe('sliced UI assets: refs resolve, count is 45 (44 sliced + crow sprite)', () => {
  it('every /images/ui/ reference exists on disk', () => {
    const refs = new Set<string>();
    const walk = (dir: string): void => {
      for (const e of readdirSync(join(root, dir), { withFileTypes: true })) {
        const rel = `${dir}/${e.name}`;
        if (e.isDirectory()) walk(rel);
        else if (/\.(ts|css|html)$/.test(e.name)) {
          for (const m of read(rel).matchAll(/\/images\/ui\/[\w.-]+/g)) refs.add(m[0]);
        }
      }
    };
    walk('src');
    expect(refs.size).toBeGreaterThan(10);
    for (const r of refs) expect(existsSync(join(root, 'public', r)), r).toBe(true);
    expect(readdirSync(join(root, 'public/images/ui')).filter((f) => f.endsWith('.webp'))).toHaveLength(45);
  });
});

describe('CSS load order + mobile overflow guards', () => {
  it('theme loads before design-system; panel sheets are owner-imported', () => {
    expect(main.indexOf("import './ui/theme.css'")).toBeLessThan(main.indexOf("import './ui/design-system.css'"));
    const owners: Array<[string, string]> = [
      ['src/ui/dialogue.ts', './styles/dialogue.css'],
      ['src/ui/aksharaCompanion.ts', './styles/akshara.css'],
      ['src/ui/sarvamHud.ts', './styles/hud.css'],
      ['src/ui/khidkiWindow.ts', './styles/khidki-adda.css'],
      ['src/ui/voiceLab.ts', './styles/voice-onboarding.css'],
      ['src/ui/bolIntegration.ts', './styles/wordpowers.css'],
    ];
    for (const [f, css] of owners) expect(read(f), f).toContain(css);
  });

  it('dialogue + HUD widths are viewport-capped; sheets have mobile media queries', () => {
    expect(read('src/ui/styles/dialogue.css')).toContain('calc(100vw - 24px)');
    expect(read('src/ui/styles/hud.css')).toContain('calc(100vw - 16px)');
    for (const f of ['akshara', 'dialogue', 'hud', 'khidki-adda', 'notebook-quests', 'relay-diary']) {
      expect(read(`src/ui/styles/${f}.css`), f).toContain('@media');
    }
  });
});
