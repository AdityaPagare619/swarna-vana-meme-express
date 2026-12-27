// Lane B — Adda Arcade wave-2 polish (reference match). Static wiring
// assertions in the repo's no-jsdom style: header/stub/tabs, battle
// carousel, Sanskari gauge, Meme Dub scene, BGM vinyl rows + honest copy,
// twister danger split, parameterisation (no route hardcoding), lazy
// /images/ui assets, and Khidki styles left intact in the shared sheet.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { deriveTwisterPair } from '../src/ui/addaArcade';
import { buildTrainAddaPack } from '../src/content/trainGames';
import type { RoutePack } from '../shared/contracts';

const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), 'utf8');
const ts = read('src/ui/addaArcade.ts');
const css = read('src/ui/styles/khidki-adda.css');

describe('header: navy circus tent + admit-one stub + 6 gold-active tabs', () => {
  it('tent mascot, title, filigree corners (lazy webp)', () => {
    expect(ts).toContain('sve-adda-tent');
    expect(ts).toContain('🎪');
    expect(ts).toContain('Train Adda Arcade');
    for (const f of ['corner-filigree-left', 'corner-filigree-right']) {
      expect(ts).toContain(`/images/ui/${f}.webp`);
      expect(existsSync(join(root, `public/images/ui/${f}.webp`))).toBe(true);
    }
    expect(ts).toContain('loading="lazy"');
  });

  it('stub is parameterised from route trainNo + legend bogie, never hardcoded', () => {
    expect(ts).toContain('ADMIT ONE');
    expect(ts).toContain('opts.route.trainNo');
    expect(ts).toContain('.coach');
    expect(ts).not.toContain('12904');
  });

  it('accent comes from route data (validated hex → CSS var) and is wired in CSS', () => {
    expect(ts).toContain('--adda-accent:');
    expect(ts).toContain('opts.route.accent');
    // critic must-fix: the var must actually be consumed, not just set
    expect(css.match(/var\(--adda-accent/g)?.length).toBeGreaterThanOrEqual(3);
    expect(css).toMatch(/\.sve-ak-header \{[^}]*border-bottom: 3px solid var\(--adda-accent/s);
    expect(css).toMatch(/\.sve-ak-tab\.is-active \{[^}]*var\(--adda-accent/s);
  });

  it('all six tabs keep their data values and labels', () => {
    for (const [tab, label] of [
      ['meme-battle', 'Meme Battle'],
      ['antakshari', 'Antakshari'],
      ['memes', 'Meme Dub'],
      ['sanskari', 'Sanskari'],
      ['twisters', 'Twisters'],
      ['music', 'BGM Prompts'],
    ] as const) {
      expect(ts).toContain(`data-adda-tab="${tab}"`);
      expect(ts).toContain(label);
    }
    expect(css).toMatch(/\.sve-adda-modal \.sve-ak-tab\.is-active \{[^}]*--ka-gold-btn/s);
  });
});

describe('meme battle: carousel, SELECTED gold, VS Amit, honest X-ray', () => {
  it('carousel scroll buttons wired, SELECTED pill on active legend', () => {
    expect(ts).toContain('data-roster-scroll="-1"');
    expect(ts).toContain('data-roster-scroll="1"');
    expect(ts).toContain('scrollBy');
    expect(ts).toContain('SELECTED');
    expect(css).toContain('.sve-meme-selected');
    expect(css).toMatch(/roster-btn\.is-active \{[^}]*#f6cf6e/s);
    // pill padding + roster headroom so the scroller never clips it
    expect(css).toMatch(/\.sve-meme-selected \{[^}]*padding: 3px 11px/s);
    expect(css).toMatch(/\.sve-meme-roster \{[^}]*padding: 17px 2px 6px/s);
  });

  it('carousel scroll honours prefers-reduced-motion', () => {
    expect(ts).toContain("window.matchMedia('(prefers-reduced-motion: reduce)')");
    expect(ts).toContain("behavior: reduced ? 'auto' : 'smooth'");
    expect(css).toMatch(/prefers-reduced-motion[\s\S]*\.sve-meme-roster,[\s\S]*scroll-behavior: auto/);
  });

  it('coach chips, VS badge and Amit round chip stay', () => {
    expect(ts).toContain('sve-meme-roster-coach');
    expect(ts).toContain('sve-meme-vs-badge');
    expect(ts).toContain('<strong>AMIT</strong>');
    expect(ts).toContain('RDs');
    expect(css).toContain('repeating-conic-gradient'); // VS sunburst
    // sunburst ::before (z-index -1) stays inside the badge's own stacking context
    expect(css).toMatch(/\.sve-meme-vs-badge \{[^}]*isolation: isolate/s);
  });

  it('word X-ray honest note retained verbatim when unaligned', () => {
    expect(ts).toContain("isn't checked yet, so we won't guess");
    expect(ts).toContain('verifyGlossAlignment');
  });

  it('round choices keep pick/hear wiring', () => {
    expect(ts).toContain('data-meme-battle-pick');
    expect(ts).toContain('data-adda-speak');
    expect(ts).toContain('id="meme-next-round"');
  });
});

describe('sanskari: red banner, portrait circle, brass gauge, ticket choices', () => {
  it('red banner + lotus divider, NPC name from pack data', () => {
    expect(ts).toContain('sve-adda-banner-bar--red');
    expect(ts).toContain('SANSKARI METER · ${esc(s.npcName.toUpperCase())}');
    expect(ts).toContain('/images/ui/divider-lotus.webp');
    expect(ts).not.toContain('Grandmother Ajji'); // NPC comes from data
  });

  it('portrait circle keyed by pack round id with emoji fallback', () => {
    expect(ts).toContain("'sk-ajji': 'ajji_seated'");
    expect(ts).toContain("'sk-tte': 'tte_stand'");
    expect(css).toMatch(/\.sve-sk-portrait \{[^}]*border-radius: 50%/s);
    expect(existsSync(join(root, 'public/sprites/ajji_seated.png'))).toBe(true);
  });

  it('semicircular gauge: red/teal/gold arcs, needle + word label, no invented score', () => {
    expect(ts).toContain('sanskariGauge(verdict)');
    expect(ts).toContain("pickedOpt.isRespectfulFit ? 'respectful' : 'adda'");
    for (const label of ['PICK A LINE', 'FULL SANSKARI', 'ADDA MODE']) {
      expect(ts).toContain(label);
    }
    // critic must-fix: no fabricated numeric score anywhere on the gauge
    expect(ts).not.toContain('92');
    expect(ts).not.toContain('/100');
    expect(ts).not.toContain('of 100');
    expect(ts).toContain('aria-label="Sanskari meter: ${aria}"');
    expect(ts).toContain('--needle-deg');
    expect(ts).toContain('/images/ui/seal-lotus.webp');
    expect(css).toContain('@keyframes sve-sk-sweep');
    expect(css).toContain('transform-origin: 100px 100px');
    expect(css).toMatch(/prefers-reduced-motion[\s\S]*\.sve-sk-needle\.is-live \{ animation: none/);
  });

  it('choice ticket cards carry native + roman + meaning', () => {
    expect(ts).toContain('data-sk-pick');
    expect(ts).toContain('id="adda-sk-next"');
  });
});

describe('meme dub: mudda banner, VS scene, mic/star ticket choices', () => {
  it('banner and scene copy come from pack data', () => {
    expect(ts).toContain('${esc(m.muddaTag)} · ${esc(m.fighterTag)}');
    expect(ts).toContain('sve-dub-scene');
    expect(ts).toContain('sve-dub-vs');
    expect(ts).toContain('/sprites/amit_down_idle.png');
  });

  it('choices have mic hear button + gold star stub, pick wiring intact', () => {
    expect(ts).toContain('sve-dub-stub');
    expect(ts).toContain('🎙️');
    expect(ts).toContain('/images/ui/star-gold.webp');
    expect(ts).toContain('data-meme-pick');
    expect(ts).toContain('id="adda-meme-next"');
  });

  it('dub hear/pick voice parameterised from pack fighter tag + route lang', () => {
    expect(ts).toContain('dubNpcName(m.fighterTag)');
    expect(ts).toContain('data-adda-npc="${esc(dubNpc)}" data-adda-lang="${esc(opts.route.lang)}"');
    expect(ts).toContain('speak(chosen.native, dubNpcName(m.fighterTag), opts.route.lang)');
    expect(ts).not.toContain('Tolly Buff'); // was hardcoded for every round
  });
});

describe('bgm: vinyl ticket rows, mood, BPM chip, honest gold Copy', () => {
  it('vinyl icon lazy, mood + BPM parsed from prompt data', () => {
    expect(ts).toContain('/images/ui/vinyl-record.webp');
    expect(existsSync(join(root, 'public/images/ui/vinyl-record.webp'))).toBe(true);
    expect(ts).toContain('promptBpm(p.prompt)');
    expect(ts).toContain('sve-bgm-bpm');
    expect(ts).toContain('sve-bgm-mood');
    expect(css).toMatch(/\.sve-bgm-copy \{[^}]*--ka-gold-btn/s);
  });

  it('clipboard works with fallback and never fakes success', () => {
    expect(ts).toContain('navigator.clipboard.writeText(item.prompt)');
    expect(ts).toContain("document.execCommand('copy')");
    expect(ts).toContain('copyFailedIdx');
    expect(ts).toContain('Copy failed');
  });
});

describe('twisters: danger banner, big line, highlighted pair, split visual', () => {
  it('red danger banner from twister data, no Kannada hardcoding', () => {
    expect(ts).toContain('sve-adda-banner-bar--danger');
    expect(ts).toContain('TONGUE-TWISTER CHAI DARE · ${esc(tw.title.toUpperCase())}');
    expect(ts).not.toContain('ಬೇಡ');
    expect(ts).not.toContain('bekku');
  });

  it('pair derived from title + phonetic data, never warning parsing / id hand-map', () => {
    expect(ts).toContain('deriveTwisterPair(tw)');
    expect(ts).toContain('highlightPair(tw.phonetic, pair)');
    expect(ts).toContain("normalize('NFD')");
    expect(ts).not.toContain('slipPair');
    expect(ts).not.toContain('TWISTER_EMOJI');
    expect(css).toContain('.sve-tw-mark--want');
    expect(css).toContain('.sve-tw-mark--slip');
  });

  it('split visual only with a real pair; otherwise warning alone, no fake chips', () => {
    expect(ts).toContain('sve-tw-split');
    expect(ts).toContain('sve-tw-stage--solo');
    expect(ts).toContain('⚠️ ${esc(tw.slipWarning)}'); // warning always shown
    expect(css).toContain('.sve-tw-stage--solo');
    expect(ts).toContain('Hear Speed-Breaker');
    expect(ts).toContain('Split Letters');
    expect(ts).toContain('I Said It Clean!');
    expect(ts).toContain('id="adda-tw-win"');
  });

  it('derivation matches the real pack content for all 10 languages', () => {
    const routeFor = (lang: string, language: string) =>
      ({
        id: `r-${lang}`, lang, language, trainName: 'T',
        phrases: [{ act: 'greet', native: 'x', phonetic: 'x', gloss: 'x' }],
      }) as unknown as RoutePack;
    const pairFor = (lang: string, language: string) =>
      deriveTwisterPair(buildTrainAddaPack(routeFor(lang, language)).twisters[0]);
    // title pair genuinely in the phonetic line → pair + meaning emoji
    expect(pairFor('kn-IN', 'Kannada')).toMatchObject({ want: 'Bēku', slip: 'Bekku', wantEmoji: '☕', slipEmoji: '🐱' });
    expect(pairFor('hi-IN', 'Hindi')).toMatchObject({ want: 'Chai', slip: 'Chabi', slipEmoji: '🔑' });
    expect(pairFor('te-IN', 'Telugu')).toMatchObject({ want: 'Paalu', slip: 'Paamu', slipEmoji: '🐍' });
    expect(pairFor('pa-IN', 'Punjabi')).toMatchObject({ want: 'Lassi', slip: 'Rassi', slipEmoji: '🪢' });
    expect(pairFor('od-IN', 'Odia')).toMatchObject({ want: 'Bhala', slip: 'Bilai', slipEmoji: '🐱' });
    // Bengali pair is in the line, but meaning states no want/NOT contrast → chips, no emoji guess
    const bn = pairFor('bn-IN', 'Bengali');
    expect(bn).toMatchObject({ want: 'Cha', slip: 'Chata' });
    expect(bn?.wantEmoji).toBeUndefined();
    // no honest pair in the line (warning words absent / no "vs") → null fallback
    expect(pairFor('mr-IN', 'Marathi')).toBeNull();
    expect(pairFor('ta-IN', 'Tamil')).toBeNull();
    expect(pairFor('ml-IN', 'Malayalam')).toBeNull();
    expect(pairFor('gu-IN', 'Gujarati')).toBeNull();
  });
});

describe('mobile squeezes: header, tabs, dub', () => {
  it('header brand shrinks, stub drops on small phones', () => {
    expect(css).toMatch(/max-width: 860px[\s\S]*\.sve-ak-brand \{[^}]*min-width: 0; flex: 1 1 auto/s);
    expect(css).toMatch(/max-width: 560px[\s\S]*\.sve-adda-stub \{ display: none/s);
  });

  it('tabs scroll as a strip keeping label width', () => {
    expect(css).toMatch(/max-width: 860px[\s\S]*\.sve-ak-tabs \{[^}]*overflow-x: auto/s);
    expect(css).toMatch(/\.sve-ak-tab \{ flex: 0 0 auto; padding: 8px 12px/s);
  });

  it('dub fighters/VS/copy/stub fit a phone row', () => {
    expect(css).toMatch(/\.sve-dub-fighter, \.sve-dub-amit \{ width: 86px; height: 126px/s);
    expect(css).toMatch(/\.sve-dub-copy \{ padding: 14px 16px/s);
    expect(css).toMatch(/\.sve-dub-stub \{ flex-basis: 44px/s);
  });
});

describe('shared sheet: Khidki/Radio untouched, adda scoped', () => {
  it('khidki + radio rules still present', () => {
    for (const sel of ['.sve-khidki-shell', '.sve-khd-frame', '.sve-khd-station-sign', '.sve-radio-popover']) {
      expect(css).toContain(sel);
    }
  });

  it('wave-2 rules are adda-scoped (no bare khidki overrides added)', () => {
    const wave2 = css.slice(css.indexOf('ADDA WAVE 2'));
    expect(wave2.length).toBeGreaterThan(1000);
    expect(wave2).not.toContain('.sve-khidki');
    expect(wave2).not.toContain('.sve-radio');
    expect(wave2).not.toContain('.sve-khd-');
  });

  it('existing functionality hooks all survive', () => {
    for (const hook of [
      'id="adda-close"', 'data-ant-pick', 'id="adda-ant-next"',
      'data-copy-bgm', 'onMemeVictory', 'onAwardXp', 'onOpenAkshara',
      "e.key === 'Escape'",
    ]) {
      expect(ts).toContain(hook);
    }
  });
});
