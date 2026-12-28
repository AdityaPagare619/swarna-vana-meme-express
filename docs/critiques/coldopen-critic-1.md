# CRITIC-1 — Lane A Cold Open (commit 7c9aba7) — BRUTAL VERDICT

Scope judged: `src/ui/coldOpen.ts` (611 ln), `src/ui/byok.ts` post-aha framing,
against `docs/BUILD_BOARD.md` + judge-reality amendment and CONCEPT_ROOM §4/§9
(spec lives in `~/workspace/swarna-vana-express/docs/CONCEPT_ROOM.md` — it is
not in this repo; the board points at a file a fresh lane cannot find here).

**Method / evidence:** full read of both files; hook-spec claims re-verified
line-by-line against `src/main.ts` (below); `npx tsc --noEmit` passes; dev
server serves the module (HTTP 200, Vite transform OK). **No screenshot:**
this VM has no Chromium/Firefox/Playwright/Puppeteer, and as a subagent I
cannot drive a live browser. Visual claims below are from the CSS/DOM, not
pixels — coordinator must screenshot before believing any "looks alive" claim,
including the builder's own header self-critique.

## The 90-second stranger test

Structurally the arc exists: purpose → voicemail → compartment → try → carry
→ stamp/diary → choice+key. That is genuinely better than film+key-wall.
But a stranger in 90s gets **a chai-ordering tutorial with a sad voicemail
attached**, not Adhuri Baat. The concept's verb — carry a *sentence* between
two people who won't speak directly (§1/§3) — never appears. The "carry" beat
is carrying a physical cup back to the woman who taught you. §4's cold open
promises the voicemail→chai→stamp spine, so this is partly spec-faithful;
the judge-reality amendment then demands the *whole promise* land in one
sitting, and the promise (relays, register, unfinished baatein) is nowhere
signposted. Depth is not "signposted via story" (amendment) — it is absent.

Timing is also not 90s for a real stranger: 7 stages, ~450 words of copy,
a typing task, a recall task, then a stamp screen carrying five payloads
(Ajji line + fragment + ticket + diary + previews), then a 10-language grid
*and* a key decision on one screen. Reading alone busts the budget; the
"ninety seconds" copy on frame one is a promise the flow doesn't keep.

---

## P0 — ship-blockers

### P0-1. Hook spec is wrong where it matters: the key wall returns over the cold open itself
Builder's header claims replacing `showOpeningStory` + dropping the
`showDeparture` gate makes the key post-aha. Verified against main.ts — false
in three places the spec never mentions:
- `refreshServerHealth()` (main.ts:212): on load, `if (!started &&
  requireKeyMode && …) openByokGate(true)` — cold open runs with
  `started=false`, so **the required-key modal pops over frame one** in
  exactly the deployed require-key configuration judges hit. This single line
  undoes the entire lane.
- `showDeparture` has **three** gates, not one: route-select (1599),
  voice-audition (1625), and the tail `openByokGate(true)` (1644). The spec's
  "drop `if (requireKeyMode …) openByokGate(true)`" is ambiguous enough that
  a coordinator deletes one and ships two.
- `onDone → showDeparture()` lands the judge on the departure board: a
  **second** route/language picker (10 routes = the breadth-as-headline §9.5
  cuts), a 🔑 API Key button, and a 🎬 Story button back to the film. The
  cold open's language choice is thus immediately re-asked, and choosing a
  route there re-triggers the 1599 key gate. "Not now — keep riding" rides
  straight into the wall.
- `openDiary()` in the spec **does not exist** in main.ts (Lane D shipped
  `src/ui/diary.ts` types/renderers; no such function). Spec also double-opens:
  `onOpenDiary` fires, then `finish('diary')` → `onDone` → `openDiary()` again.
- `serverKeyAvailable` is captured by value at render; health check resolves
  async after boot, so the choice stage reads a stale `false` and asks for a
  key even when the server has one. `getStoredApiKey()` is read live — the
  server flag must be too (pass a getter).
- `startGame()` alternative in spec: `state` is never created for the chosen
  route (that logic lives inside showDeparture's callback, incl.
  `nativeTongue`/`initApnaStateForRoute`). Following the spec literally
  starts the game on stale/undefined state.

**Exact fix:** hook spec must name all four gate sites (212, 1599, 1625,
1644) with per-site disposition; cold-open completion must go directly to a
created state + `startGame()` (extract state-creation from showDeparture),
never back to the departure board; `onOpenDiary`/`openDiary` reconciled to
one call with a real Lane D entry point; `serverKeyAvailable` as
`() => boolean`. Until then "key truly post-aha" is true only inside the
module and false in the product.

### P0-2. The stamp and diary lie on the forgiving paths — honest-telemetry breach
The module's proudest claim ("copy never claims mastery") is undercut by
claims it *does* make falsely:
- `checkColdOpenAttempt` accepts any ≥2-word attempt containing
  `chai|tea|cha` — **"tea please" passes**, in English, and the stamp then
  declares "You just asked for chai without English."
- "Say it with Ajji" (echo) sets `usedPhrase=true`; three failed attempts
  also set it; carry with **empty input** succeeds; "Just hand it over,
  smiling" still reaches the same stamp. Diary provenance is a constant
  string — "Learned from Ajji, used on the chai wallah, carried back to
  her" — asserted even when none of the three happened.
- Ajji's payoff line "Less sugar. Your Nani asked for it exactly like that"
  invents an intimacy the scene never earned (how does she know Nani?) and
  leans on the dead-grandmother lever §2's wall rule exists to prevent:
  the dead must not be used as emotional leverage, even warmly.
Forgiveness is right; falsified provenance is not. **Fix:** stamp/diary copy
branches on what actually happened (echoed / attempted / produced / carried /
handed over); keyword-only English attempts get a warm recast, not a pass;
delete or earn the Nani line (Ajji can know the *order*, not the woman).

### P0-3. Frame one is clear about the task, silent about the stakes
"You are on a train. Talk to people. Learn their language. Start with the
chai wallah." — purpose clarity: pass, genuinely. But "their language"
(singular, whose?), no Amit, no Nani, no why. The voicemail then asserts
"The rest is why you're on this train" — motivation the player was never
given; Nani's death/absence, who Rafi is, why 25 Jan — none established.
A stranger reads a grandmother's message as flavour, not the open question
of minute one (§1). **Fix:** one stakes clause on frame one or the voicemail
kicker ("Nani's last message. You can't understand it — yet."), and the
ticket must say what 25 Jan *is* (her village, the reply), not just a date.

## P1 — major

### P1-1. "Unlimited conversations" / "free forever" overclaim in the key ask
BYOK spends the *user's* credits — not unlimited. "The scripted journey is
free forever" is unproven the moment showDeparture gates boarding on a key
(P0-1). "Every passenger talks back live — real voices, your words heard"
promises the full stack from a key paste. Post-aha framing is the right
shape; the copy oversells. **Fix:** "live conversations on your own Sarvam
key" + only claim free what is verifiably playable keyless end-to-end.

### P1-2. BYOK modal bugs in post-aha path
- Removing an existing key calls `onValidated(null)` → cold open's handler
  `finish('ride')`: user who clicked "Remove Key" intending to paste a new
  one is ejected into the game. Same for any future `onValidated(null)`.
- No Esc, no focus trap, `aria-modal` while background stays interactive,
  focus never returned. Modal host appended to `document.body` leaks if the
  cold-open cleanup runs while it's open.
- `onRequestKey` path calls `finish('ride')` immediately — key flow and
  game start race.

### P1-3. Gloss safety: good instinct, two holes
Whole-phrase-only gloss correctly kills the shifted word-by-word defect.
But: (a) for non-chai routes `pickChaiPhrase` returns a best-effort order
phrase while the scene still narrates chai — reply gloss falls back to
invented "Here is your chai." attached to an unrelated/no reply: a wrong
gloss, the exact trust-collapse §6 warns about. Builder's comment admits
kn/ta/te/pa/od have no chai phrase; the code papers over it instead of
refusing. (b) The hawker cry ("Piping-hot vada pav! Hot tea!") is rendered
untranslated with "asking you something" — he isn't asking, he's hawking,
and Ajji mouths an *order*, not an answer. Narrative logic a native judge
will feel. **Fix:** cold open hard-requires the Marathi pack (one route
deep, §9.5) and throws/falls back loudly otherwise; reframe cry as cry.

### P1-4. Accessibility gaps
- Stage swaps via `innerHTML` with no focus management and no `aria-live`:
  screen-reader users are stranded on a removed button each stage; only
  stages 1 and 7 have headings.
- Black stage auto-advances after 6s while the purpose line is being read
  (WCAG timing; also races the Board button).
- `lang="Marathi"` is not a BCP47 tag (`mr`); native phrase/reply have no
  `lang` at all — TTS/screen readers will mangle the one phrase being taught.
- `input.focus()` on try stage pops the mobile keyboard over the phrase.
- Language-chip click re-renders the whole stage, dropping focus to body.
- Chips: no `aria-pressed`, order not enforced, re-clicking appends
  duplicates — "tap the words in order" is unenforced copy.
- Reduced-motion handled (good); dots `aria-hidden` (good); feedback
  `role="status"` (good). Contrast mostly sound; `.co-phon` italic gold on
  cream is the weakest text and carries the pronunciation.

### P1-5. Diary is a claim, not a surface
"Kept for you, open it any time" — the module persists nothing; persistence
is a comment in the hook spec ("persist here"). With no `onOpenDiary`, the
"Open the diary" button calls `feedback()` targeting `.co-feedback`, which
does not exist on the stamp stage: **a dead button, silently**. Amendment
says diary visible early — a card that evaporates on `finish()` unless the
coordinator wires storage is not visible, it's depicted.

## P2 — quality / craft

- **Zero tests** for exported "pure + testable" `pickChaiPhrase` /
  `checkColdOpenAttempt` — the two functions whose edge cases above (English
  pass, non-chai route) a test would have caught. Lane shipped no test file.
- Compartment "alive" = three emoji in boxes (🧶 🎒 🎧) + kettle emoji.
  This is the slides/stick-figure failure mode in new clothes; motion budget
  is a waveform with **no audio** — a judge with sound on hears silence
  under a "47 seconds" label, small-print honesty notwithstanding. §4/§10
  wanted cached Bulbul audio here; until it lands, don't fake a player.
- Stamp stage overload (see timing) — previews `<details>` summary is a
  15-word legal disclaimer; honest labelling is right, the sentence is not
  story. Day-2/7/Jan-25 previews themselves: correctly labelled, no fake
  return, no guilt copy — **this part passes cleanly.**
- Code: `<style>` re-injected every `draw()`; language re-render loses
  scroll/focus; `norm()` combining-mark range is a literal-character regex
  waiting to break in an editor; native-script check slices first 6 chars
  (can match a fragment of a different sentence); fallback phonetic
  `kaṭing` drifts from pack `kaṭiṅg`; `attempts>=3` feedback timer can be
  cleared by any redraw, stranding the player on try stage.
- Voicemail fragment payoff overclaims comprehension: learning Marathi
  "chahā" does not unlock Hindi "chai thandi ho gayi" as a whole fragment;
  "the chai has gone cold" presented as understood is the game translating
  for you and calling it learning. Soften to the one word actually earned.

## What genuinely works (keep)
Purpose line frame one; zero-key by construction (no fetch/mic/model);
key ask genuinely after stamp *inside the module*, dismissible, "Not now"
equal-weight; "Borrowed, not kept yet" ladder honesty; whole-phrase gloss
only; labelled previews; reduced-motion; escaping discipline; structural
arc closes before any menu. The bones are right — the product around them
(main.ts gates, departure board, unpersisted diary) currently betrays them.

## Required before integration (in order)
1. Rewrite hook spec per P0-1 (four gate sites, direct-to-game, diary
   single-call, live server-key getter); coordinator verifies in require-key
   mode, not just local dev.
2. Truthful stamp/diary branching + kill English keyword pass (P0-2).
3. Stakes line + 25 Jan meaning (P0-3); soften fragment payoff.
4. Key-ask copy de-overclaimed (P1-1); BYOK remove-key ejection + Esc/trap
   (P1-2).
5. Marathi-pack hard requirement; cry reframed (P1-3).
6. Focus/aria-live/lang fixes; kill 6s auto-advance (P1-4).
7. Diary persistence wired or copy downgraded; dead button removed (P1-5).
8. Tests for the two pure functions incl. English-pass and non-chai route.
9. Screenshot every stage (coordinator, real browser) — this critique had
   none, and neither, evidently, did the builder.
