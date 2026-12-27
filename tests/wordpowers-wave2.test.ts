// Lane A wave 2 — Word Powers polish vs reference image.
// Route parameterisation is unit-tested; panel dressing is asserted on
// source (repo has no jsdom; live click-through is the coordinator pass).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GATE_AUTHORED_LANG, bolHeaderSub, nextCoachesToWarm, resolveBolRoute, sealHtml } from '../src/ui/bolIntegration';
import { A1_WORDS } from '../src/game/gates';

const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), 'utf8');
const bol = read('src/ui/bolIntegration.ts');
const css = read('src/ui/styles/wordpowers.css');

describe('resolveBolRoute — parameterised by current route, honest rings', () => {
  it('defaults derive from authored gate data, not an assumed route', () => {
    const v = resolveBolRoute();
    expect(v.targetLang).toBe(GATE_AUTHORED_LANG);
    expect(v.targetName).toBe(v.authoredName);
    expect(v.gatesAreTargetRing).toBe(true);
    expect(v.coach).toBeNull();
    expect(v.accent).toBeNull();
  });
  it('route language/bogie/accent flow through', () => {
    const v = resolveBolRoute({ lang: 'ta-IN', language: 'Tamil', coach: 'B2', accent: '#1d6f8e', homeLang: 'hi-IN' });
    expect(v).toMatchObject({ targetLang: 'ta-IN', targetName: 'Tamil', coach: 'B2', accent: '#1d6f8e', homeLang: 'hi-IN' });
    // Gates stay honestly labelled as authored elsewhere, never relabelled Tamil.
    expect(v.gatesAreTargetRing).toBe(false);
    expect(v.authoredName).not.toBe('Tamil');
  });
  it('rejects a non-hex accent instead of injecting it into CSS', () => {
    expect(resolveBolRoute({ accent: 'red; background:url(x)' }).accent).toBeNull();
  });
  it('no Kannada-only UI labels remain hardcoded in the panel', () => {
    expect(bol).not.toContain('Only Kannada (target ring)');
    expect(bol).not.toContain("targetLang: 'kn'");
    expect(bol).toContain('bolHeaderSub(view)');
  });
  it('header honesty: non-target route names authored Kannada, never claims route target locks doors', () => {
    const onRoute = bolHeaderSub(resolveBolRoute({ lang: 'kn-IN', language: 'Kannada' }));
    expect(onRoute).toContain('Only Kannada (target ring) locks doors');
    const offRoute = bolHeaderSub(resolveBolRoute({ lang: 'ta-IN', language: 'Tamil' }));
    expect(offRoute).toContain('Kannada');
    expect(offRoute).toContain('Tamil');
    expect(offRoute).not.toContain('Only Tamil');
    expect(offRoute).not.toMatch(/Tamil[^.]*locks doors/);
  });
});

describe('reference match — header, Nani slots, conductor, tags, gates, footer', () => {
  it('navy header: Vanu avatar, title, subtitle, filigree corners, X', () => {
    for (const m of ['bol-avatar', 'Word Powers — Vanu', 'bol-head-sub', 'corner-filigree-left.webp', 'corner-filigree-right.webp', 'class="bol-x"']) {
      expect(bol).toContain(m);
    }
    expect(css).toMatch(/\.bol-head \{[^}]*linear-gradient\(180deg, var\(--wp-navy-2\), var\(--wp-navy\)\)/);
  });
  it("Nani card wraps the single belt/waveform; six lotus slots, x of 6", () => {
    expect(A1_WORDS).toHaveLength(6);
    expect(bol).toContain('bol-nani-card');
    expect(bol).toContain('mountWordBelt'); // ONE waveform, never a second copy
    expect(css).toContain('grid-template-columns: repeat(6, 1fr)');
    expect(css).toContain('seal-lotus.webp');
    expect(css).toMatch(/\.bol-belt-card \{[^}]*border: 1\.5px dashed/);
    expect(css).toContain('.bol-wave-label'); // "x of 6 understood" pill
  });
  it('navy Conductor banner keeps labelled-fallback honesty', () => {
    expect(bol).toContain('bol-conductor-text');
    expect(bol).toContain('Scripted fallback is labelled');
    expect(css).toMatch(/\.bol-conductor \{[^}]*var\(--wp-navy\)/);
  });
  it('passing-language tag cards are ring-aware, one host each', () => {
    expect(bol).toContain("lang: 'pa-IN'");
    expect(bol).toContain('u.lang !== view.targetLang && u.lang !== view.homeLang');
    expect(bol).toContain('bol-ring-slot'); // mountRingBubble replaces host contents
    expect(css).toContain('tag-cream.webp');
  });
  it('GATES heading carries the track divider', () => {
    expect(bol).toContain('Gates — say the word, open the way');
    expect(bol).toContain('track-segment.webp');
  });
  it('gate tickets: seal medallion art (lazy) + word label, needs line, Say gold / card / Mic teal', () => {
    for (const m of ['sealHtml(gate.need.picture.icon)', 'bol-stub-word', '<strong>Needs:</strong>', 'data-act="say"', 'Use word card', 'bol-mic']) {
      expect(bol).toContain(m);
    }
    expect(bol).toContain('loading="lazy"');
    expect(css).toMatch(/\.bol-mic \{[^}]*--wp-teal/);
    expect(css).toMatch(/\.bol-say \{[^}]*--wp-brass-bright/);
  });
  it('goat row keeps red Shoo; footer navy pills keep their ids', () => {
    expect(bol).toContain('class="sve-btn bol-shoo" id="bol-goat"');
    expect(css).toMatch(/\.bol-shoo \{[^}]*--wp-vermilion/);
    for (const id of ['bol-nani', 'bol-beat', 'bol-akshara']) expect(bol).toContain(`id="${id}"`);
    expect(css).toMatch(/\.bol-act \{[^}]*border-radius: 999px/);
  });
  it('every sliced asset referenced exists on disk', () => {
    const refs = new Set([...bol.matchAll(/\/images\/ui\/([\w.-]+\.webp)/g)].map((m) => m[1]));
    for (const m of bol.matchAll(/'((?:seal|tag|track|corner)[\w.-]*\.webp)'/g)) refs.add(m[1]);
    for (const m of css.matchAll(/\/images\/ui\/([\w.-]+\.webp)/g)) refs.add(m[1]);
    expect(refs.size).toBeGreaterThan(4);
    for (const r of refs) expect(existsSync(join(root, 'public/images/ui', r)), r).toBe(true);
  });
});

describe('functionality preserved', () => {
  it('typing / card / mic, Esc + X, Voice Ladder queue, badge honesty', () => {
    for (const m of ['submitAttempt', "submit(input.value, 'typed')", "submit(gate.target.native, 'card')",
      'webkitSpeechRecognition', "e.key === 'Escape'", 'pendingOffer', 'mountFutureAmitOffer',
      'resolveGoat', 'mountNaniCall', 'requestConductorBeat', 'draft pending native check']) {
      expect(bol).toContain(m);
    }
    // Gate-word speech/mic uses the authored language, not the route's.
    expect(bol).toContain('rec.lang = GATE_AUTHORED_LANG');
  });
});

describe('WP critic must-fixes', () => {
  it('seal medallions: lamp/uncle/goat emoji overlays above opaque art; depicted needs keep fallback', () => {
    for (const pic of ['lamp', 'raised-figure', 'uncle', 'goat']) {
      expect(sealHtml(pic), pic).toContain('bol-seal--overlay');
      expect(sealHtml(pic), pic).toContain('bol-seal-emoji');
    }
    for (const pic of ['window', 'tiffin']) {
      expect(sealHtml(pic), pic).not.toContain('bol-seal--overlay');
    }
    // Overlay emoji stacks above the art layer, not behind it.
    expect(css).toMatch(/\.bol-seal--overlay \.bol-seal-emoji \{[^}]*z-index: 2/);
    expect(css).toMatch(/\.bol-seal-art \{[^}]*position: absolute/);
  });
  it('GATES accent darkened for text contrast; raw accent never used as text colour', () => {
    expect(bol).toContain("setProperty('--wp-accent-raw', view.accent)");
    expect(bol).not.toContain("setProperty('--wp-accent',");
    expect(css).toContain('color-mix(in srgb, var(--wp-accent-raw');
    expect(css).toMatch(/\.bol-section-label \{[^}]*color: var\(--wp-accent\)/);
  });
  it('belt ovals guard long romans: capped width, wrapping, stage ellipsis', () => {
    expect(css).toMatch(/\.bol-belt-native, \.bol-belt-roman, \.bol-belt-stage \{[^}]*max-width: 88%[^}]*overflow-wrap: anywhere/);
    expect(css).toMatch(/\.bol-belt-card \{[^}]*min-width: 0/);
    expect(css).toContain('text-overflow: ellipsis');
  });
  it('preload: first coach entry warms all other coaches idle, nearest next first', () => {
    expect(nextCoachesToWarm('A1')).toEqual(['B2', 'S2', 'D1', 'PC']);
    expect(nextCoachesToWarm('S2')).toEqual(['D1', 'PC', 'A1', 'B2']);
    expect(nextCoachesToWarm('PC')).not.toContain('PLATFORM');
    // One-shot sweep inside bolCoachEntered via the deduped/low-priority helper.
    expect(bol).toContain('if (!warmedCoachArt)');
    expect(bol).toContain('for (const next of nextCoachesToWarm(coach)) preloadCoachEntryArt(next)');
  });
});
