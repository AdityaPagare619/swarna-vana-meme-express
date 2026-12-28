# Swarna Vana Express — Design System

The reference identity, codified. Source of truth in code:
[`src/ui/design-system.css`](../src/ui/design-system.css), loaded in
`src/main.ts` **after** `src/ui/theme.css`. This file is the contract for
every panel lane: use these tokens and classes, do not fork hex values or
re-draw frames/seals/stamps per feature.

**The look in one line:** a conductor's notebook printed on cream paper —
brass double frames with corner ornaments, deep navy bands, gold for
reward/active, teal for listen/go, vermilion for stamps and the quest pin,
mandala watermarks printed faint in the corners, everything perforated,
sealed, or ticketed like real railway paper.

References this system was extracted from (Aditya's mockups, 28 Dec 2026):
Vanu · Akshara-Mitra panel; Conductor's Notebook — Live Mini-Map,
Achievements, Main Quests. Where a mockup and this doc disagree, the doc
wins for implementation detail; the mockup wins for feel.

---

## 1. Palette

Core five tokens — every surface is built from these. Never hard-code a
nearby hex in a panel; add a token here first if a colour is truly missing.

| Token | Hex | Role | Never |
|---|---|---|---|
| `--sve-paper` | `#f9efdb` | Cream paper: panel & card face, default ground | Pure white cards |
| `--sve-navy` | `#15304f` | Deep coach navy: panel heads, primary buttons, inactive notebook tabs | Black/grey chrome |
| `--sve-brass` | `#bd8c3e` | Brass: double frames, rules, ornaments, hairlines | Brass body text on cream (use `--sve-brass-deep`) |
| `--sve-teal` | `#14665f` | Teal: listen / hear / window / go actions | Decorative fills competing with gold |
| `--sve-vermilion` | `#c2431d` | Vermilion: stamps, eyebrow kickers, quest pin, alerts | Large background fields |

Supporting scale (already in CSS): `--sve-paper-2/3` aged paper,
`--sve-navy-deep/soft` gradient ends, `--sve-gold #e0a83e` (+bright/deep)
reward & active states, `--sve-brass-deep #8a6425` brass text on cream,
`--sve-teal-deep/bright/wash`, `--sve-vermilion-deep/wash`,
`--sve-ink-brown #3d2b18` warm body ink, `--sve-ink-brown-soft` secondary
ink, `--sve-on-navy` cream text on navy, `--sve-on-gold` ink text on gold.
Pre-baked faces: `--sve-paper-face`, `--sve-navy-face`, `--sve-gold-face`,
`--sve-teal-face` gradients — use these instead of inventing gradients.

**Colour meaning is fixed across the game:** gold = active/reward/earned,
navy = structure/primary navigation, teal = sound & opening things,
vermilion = stamp/quest/attention, brass = frame & ornament only.
A player who learns this in one panel must never be re-taught in another.

Contrast floor: body text ≥ 4.5:1 (ink-brown on paper ≈ 11:1, cream on
navy ≈ 11:1, ink on gold ≈ 7:1, cream on teal ≈ 6:1). Brass and gold are
ornament/fill colours — text on cream uses the `-deep` variants.

## 2. Typography

Loaded in `index.html`; stacks live in `theme.css` tokens.

| Use | Font | Token / rule |
|---|---|---|
| Panel titles, seal numerals, display | Fraunces 900 | `--sve-font-display` |
| UI, buttons, body | Inter 400/600/700/900 | `--sve-font-ui` |
| Indic scripts (all 11 routes) | Noto Sans per-script stack | `--sve-font-indic` / `.sve-indic` |
| Counts, fares, XP, timers | Mono, tabular | `--sve-font-mono` / `.sve-tabular` |
| Meme/display accents only | Bangers, Caveat | Sparingly, never for instructions |

Rules: titles are serif and short ("Your Journey · Howrah Mail"); kickers
are `.sve-eyebrow` (vermilion, letterspaced, uppercase, carries train
number/context: `12904 · CONDUCTOR'S NOTEBOOK`); section heads are
`.sve-rule` (label + fading brass line); body copy is Inter on paper at
≥ 0.92rem; Indic words always render in the Indic stack at a size where
matras are legible (≥ 1.05rem), never shrunk to fit a chip.

## 3. Components

All classes are `sve-` prefixed. State classes: `.is-active`,
`.is-current`, `.is-done`, `.is-earned`, `.is-locked`; ARIA state
(`aria-selected`, `aria-pressed`) is styled identically — prefer ARIA.

### Panel — `.sve-panel` (+ `.sve-mandala`)
Cream paper, brass double frame (outer 2px + inner hairline), corner
ring-and-dot ornaments, soft navy-tinted shadow. Add `.sve-mandala` for
the printed mandala watermark (CSS conic/radial pattern, no asset);
variants `--tr` (default), `--br`, `--tl`, `--bl`, `--center`; tune with
`--sve-mandala-size` / `--sve-mandala-alpha`. One watermark per panel,
faint (alpha ≤ 0.18), never behind dense text blocks.

```html
<section class="sve-panel sve-mandala" role="dialog" aria-label="…">
  <header class="sve-panel-head">…</header>
  …
</section>
```

### Panel head — `.sve-panel-head`
Navy band with brass foot-rule and diamond trim; serif title, `.sve-panel-sub`
one-line subtitle, `.sve-panel-head-actions` right-aligned (language
picker + `.sve-close`). Two head patterns exist — pick per feature (§4),
never mix in one panel:
- **Navy head** (Akshara): identity-forward tools.
- **Cream head** (Notebook): `.sve-eyebrow` + serif title directly on
  paper, `.sve-close` top-right.

`.sve-close` is the brass round ✕ — every panel closes with it, 44px.

### Buttons — `.sve-btn` + `--navy | --gold | --teal | --vermilion`
Bevelled, inner pinstripe, hard bottom shadow that presses on `:active`.
Meaning: navy = primary/confirm, gold = reward/CTA/download, teal =
listen/open/go, vermilion = quest/alert. Bare `.sve-btn` = paper
secondary. One gold **or** one navy primary per view — never two competing
primaries. Labels are verb + destination ("Go to S2 →", "Hear All",
"Download PNG"), never "OK"/"Submit". Min height 44px, always.

### Tabs — `.sve-tabs` / `.sve-tab`
Folder tabs on a brass baseline. Default (Akshara): cream inactive, navy
active. `.sve-tabs--notebook` (Journey): navy inactive, gold active,
equal widths. Counts ride inside the label via `.sve-tab-count`
("Main Quests (0/6)") so progress is visible before opening. Real
`role="tablist"`/`role="tab"`/`aria-selected` markup required.

### Chips — `.sve-chip` (+ `--gold --teal --vermilion --navy`)
Pill labels and quick-pick words ("नमस्कार · Hello"). Button chips use
`aria-pressed`; pressed = navy. Chips are for picking/filtering, not for
primary actions.

### Stamp — `.sve-stamp` (`.is-earned`, `.is-locked`)
Perforated paper stamp card (4-edge CSS mask, degrades to plain card).
Big serif numeral (`.sve-stamp-num`), seal motif, name. Earned = gold
wash; locked = desaturated but still readable — never hide what a stamp
is for. `.sve-stamp--ink` is the rotated vermilion ink mark for
"stamped!" moments. Note: the perforation mask clips outer shadows; put
`filter: drop-shadow(...)` on a parent if a lifted look is needed.

### Ticket row — `.sve-ticket-row`
Quest/ledger row: `.sve-ticket-stub` (seal/icon, dashed tear-line,
punched notches) + `.sve-ticket-main` (title, one-line what, brass
`.sve-ticket-hint` how) + `.sve-ticket-side` (`.sve-ticket-count` mono
progress + action button). `.is-current` = gold wash + glow ring (the
next quest, exactly one per list); `.is-done` = desaturated. Set
`--sve-ticket-notch` if the row sits on a non-paper backdrop.

### Seal — `.sve-seal` (+ `--vermilion --teal --navy`, `.is-locked`)
Wax/brass medallion: ridged conic rim, domed radial face, inner rings,
slight −3° tilt. Size via `--sve-seal-size`. Inside: a glyph, inline SVG,
or 1–2 letters — never a raster icon. Seals mark identity/achievement
(quest stub, stamp motif, Sarvam seal on the postcard), not decoration.

### Progress — `.sve-progress` / `.sve-progress-node`
Rail track: twin brass rails, sleeper ticks, gold→vermilion travelled
fill, station nodes (`.is-done` gold, `.is-current` larger, vermilion
ring, gentle pulse). Set `--sve-progress: 40` (number 0–100) inline and
`role="progressbar"` + `aria-valuenow` on the container. Pair with a
plain-words count ("0 / 6 Main Quests Cleared") — the rail is the picture,
the words are the truth. `.sve-xp-ticket` is the navy mini-ticket for
XP/fare totals; `.sve-kbd` for key hints (WASD / E / F footer).

## 4. Per-feature uniqueness

Same paper, same brass — each feature owns **one** distinguishing device
so panels are recognisable at a glance. Do not borrow another feature's
device; invent within the system if a new feature needs one.

| Feature | Head | Signature device | Accent |
|---|---|---|---|
| Akshara-Mitra (Vanu) | Navy | Letter tiles: base cream, conjunct/matra gold; breakdown `.sve-rule` sections; round brass speaker buttons | Teal = Hear |
| Conductor's Notebook / Journey | Cream + eyebrow | Notebook tabs (gold active); coach cards on a rail line, current coach gold-glow with YOU/QUEST chips | Gold |
| Main Quests | Cream + eyebrow | Ticket rows, seal stubs, rail progress + XP ticket | Vermilion pin |
| Achievements | Cream + eyebrow | Perforated stamps, vinyl cards, postcard banner with gold Download | Gold |
| Khidki / songs | Navy or cream | Window/shutter framing, teal play actions, lyric word chips | Teal |
| Dialogue / NPC | Cream | Speech paper with brass frame; option cards; speaker name eyebrow | Navy |
| Diary / logbook / postcard | Cream | Ruled paper, ink stamp, postmark seal; handwriting accent (Caveat) for entries only | Vermilion |
| HUD / top rail | Navy band | Brass foot-rule, gold numerals, chips for status | Gold on navy |

Coach/language colour coding (maroon, teal, rust, amber, blue coaches in
the Mini-Map) is **content** colour, allowed inside illustrations/cards —
chrome around it stays paper/navy/brass.

## 5. Clarity rules (non-negotiable)

1. **One job per panel, stated in the head.** Eyebrow (where am I) +
   serif title (what is this) + one-line subtitle/instruction (what do I
   do). If the instruction needs a second sentence, the UI is wrong.
2. **One primary action per view**, verb-labelled, gold or navy. Every
   other action is paper/teal/secondary. The next step is always visible
   without scrolling on desktop; on mobile it is sticky or first.
3. **Counts before clicks:** tabs, heads and rows show progress
   (`0/6`, `0 / 1 order`, `FOGGED · 0w · 0/3`) in mono/tabular numerals.
4. **Never colour alone:** state also changes label, icon, ring, or
   position (YOU/QUEST chips, ★ pin + "Next up:" line, locked = named).
5. **Empty states teach:** "No badges yet — beat a Meme Legend in Coach
   D1…" with the action that fills them. No blank paper, no spinner-only.
6. **Touch & focus:** targets ≥ 44px; visible vermilion `:focus-visible`
   ring (gold on navy); full keyboard path; `Esc` closes every panel.
7. **Motion is meaning:** stamp lands, node pulses, button presses,
   progress fills. No ambient floating/bouncing chrome.
   `prefers-reduced-motion` disables all of it (handled in CSS).
8. **Mobile first-class:** ≤ 640px panels go near-full-bleed, tabs scroll
   horizontally, ticket rows stack their action side, watermark shrinks.
   Test at 390px width before calling a panel done.
9. **Words are the product:** Indic text is never truncated, shrunk below
   legibility, or rendered in a Latin-only font. Transliteration sits
   under/beside the script, not instead of it.

## 6. Asset rules

Generated/painted art carries the world; CSS carries the chrome. Panels,
frames, seals, stamps, tabs and buttons are **always CSS** — never bake
UI chrome into an image.

- **Green screen:** character/prop cutouts are generated on a flat, pure
  green (`#00B140`-class chroma green) background, subject containing no
  green of its own, even lighting, no drop shadow baked in. Key out,
  despill, then export with transparency. Reject any asset with green
  fringe at 200% zoom.
- **Format:** WebP for all raster art (quality ~82, alpha where needed);
  PNG only for the downloadable postcard export and favicons; JPG only
  for full-bleed photographic backdrops. No new PNG sprites.
- **Size budget:** character cutout ≤ 250 KB, panel illustration ≤ 180 KB,
  backdrop ≤ 400 KB, icon/glyph = inline SVG or CSS, never raster.
  Dimensions at most 2× display size.
- **Lazy by default:** art loads when its panel/coach is first opened
  (`loading="lazy"`, decode async, preload only the current coach +
  Vanu). Nothing panel-specific in the initial bundle path; use the
  existing preload tiers in `src/game/preload.ts`.
- **Naming:** `public/<area>/<subject>-<variant>.webp`, lowercase,
  hyphenated (`sprites/vanu-wave.webp`). One subject per file; sprite
  sheets only where the renderer already consumes them.
- **Alt & fallback:** meaningful `alt` (or `aria-hidden` for pure
  ornament); every image slot has a paper/brass CSS fallback so a failed
  load still looks like the notebook, never a broken-image box.
- **Style:** painted storybook, warm light, brass/cream/navy world.
  No photorealism, no neon, no purple/blue gradients, no stock-photo
  people, no text baked into art (all words are live DOM text).

## 7. Adoption checklist for panel lanes

1. Import order untouched: `theme.css` then `design-system.css` (already
   wired in `src/main.ts` — do not re-import per panel).
2. Replace local frame/button/tab/chip CSS with the classes above; delete
   the forked rules. Keep only feature-unique layout in the panel file.
3. No new hex values in panel CSS — tokens only. Missing token → add it
   to `design-system.css` + this doc in the same commit.
4. Verify: `npm run build` + `npm test` green; screenshot the panel at
   desktop and 390px; check focus ring, reduced-motion, and that the
   primary action is obvious in a 3-second glance.
