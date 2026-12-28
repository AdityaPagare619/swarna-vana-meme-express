# FINAL CRITIC — judge 5-minute path @ 4437532 — **NO-GO**

Builder ≠ grader. Scope: boot → cold open → board/HUD → Adhuri Baat relay 1 →
diary, simulated from code at HEAD `4437532`, plus require-key mode, objective
consistency, gloss safety, diary honesty, dead buttons. No code edited.

**Evidence:** full read of the path (`src/main.ts` boot/HUD/`showRelay`,
`coldOpen.ts`, `relayPlayer.ts`, `diary.ts`, `byok.ts`, `relays.ts` relay 1,
`quests.ts`, `api/turn.ts`); `npm test` **417 passed / 2 skipped (15 files)**;
`npm run build` **passes** (1.35 MB JS, chunk-size warning only). Two findings
below were **proven by execution**, not inferred. **No screenshot** — this
subagent cannot drive a live browser; visual claims are from DOM/CSS only.

**Verdict in one line:** the pieces are good and the integration betrays them —
in the deployed require-key configuration the judge never reaches relay 1,
and if they somehow do, the diary crashes on open. Both are one-line-class
integration defects, not design failures. Fix P0-1 + P0-2 and this is a
genuinely strong 5 minutes. Ship as-is and the judge sees a key wall and a
dead diary button.

---

## The 5-minute simulation (default choices, require-key deployment)

| t | Judge does | Code does | Result |
|---|---|---|---|
| 0:00 | Loads page | `showColdOpen()` (`main.ts:2954`), Marathi pack hard-wired (`:2928`); health fetch sets `requireKeyMode=true` async, no gate on boot | ✅ Frame one clean. Key wall truly gone *here*. |
| 0:00–1:30 | Board → voicemail → try (chips/type/echo) → carry → stamp → choice. Marathi pre-selected (`coldOpen.ts:376`, id `marathi-deccan-queen` `:196`); key ask optional, "Not now" equal weight | Scripted, zero fetch/mic/model; stamp copy branches on produced/echoed/assisted | ✅ Best 90s in the product. Honest, completable, no dead buttons. |
| ~1:30 | "Not now — keep riding" | `boardRoute('marathi-deccan-queen')` → `startGame()` → **`hydrateApnaStateFromServer()` (`main.ts:1602`) POSTs `{kind:'apna_state'}` → server 401 → `postTurnApi` opens the BYOK gate with `required=requireKeyMode=true` (`:442`)** | ❌ **P0-1: non-dismissible key wall over the HUD.** No close button, Esc blocked, backdrop blocked (`byok.ts:118,140,153`). Judge without a Sarvam key is done at minute ~1:30. Relay 1 unreachable. |
| (if key / non-require mode) | Lands on Marathi board/HUD | Objective pill: "Stamp 1/3 · Hawker Fluency — Order from a hawker (S2/PC)" + **Go →** into Chai Rush; Sarvi hint repeats it. Adhuri Baat is one of ~8 top-rail buttons (`:1627`) | ⚠️ The loudest signpost points *away* from the headline feature, back into the chai order the cold open just completed (P1-2). A judge following the game's own objective never finds relay 1 in 5 minutes. |
| ~2:00 | Finds 💌 Adhuri Baat, taps | `route.id` is `marathi-deccan-queen`, `includes('kannada')` false → toast + `boardRoute('kannada')` (`:2885`) + 600 ms → `showRelay(0)` | ⚠️ Mechanically works — ids do line up (`kannada` choice id `coldOpen.ts:197` = route id `routes/kannada.ts:8` = `relay.routeId`). But it silently overrides the language the judge just chose, discards the Marathi state unsaved, re-runs `startGame()` (→ P0-1 fires *again*), and the explanatory toast is covered by the relay overlay 600 ms later (P1-1). |
| 2:00–4:30 | Relay 1: Listen → Learn → Carry → Return → Payoff | Deterministic engine, chunk glosses aligned, trap chips, repair never fails, alight clock moves only on speech | ✅ The core verb finally plays. ~3 min budget is credible with chips; typed path + one repair fits. |
| ~4:30 | Payoff: "This page is in your diary now." → Back to train → 📔 Diary | `onLedger` persisted the **raw `RelayLedgerEntry`** (`:2896`); diary button assigns it unmapped to `data.ledger` (`:2027`); diary reads `e.amitSentence.trim()` (`diary.ts:369`) | ❌ **P0-2: TypeError, diary never renders.** Proven by execution (below). The payoff's central promise is a crash. |

Total honest answer to "can the judge reach relay 1 in time?": **only** if the
deployment has a server key or require-key is off, **and** they ignore the
objective pill and pick the right rail button. In require-key mode — the
configuration `.env.example` and `api/turn.ts:186` say production runs — no.

---

## P0 — ship-blockers

### P0-1. The key wall is not gone; it moved 90 seconds later and became non-dismissible
Boot, departure auto-pop and route-select gates were correctly deleted. Nobody
audited the *automatic* API call on boarding. Chain, every link verified:
`startGame()` → `void hydrateApnaStateFromServer(route.id)` (`main.ts:1602`)
→ `postTurnApi({kind:'apna_state'})` (`:683`) → `api/turn.ts:188` require-key
+ no key → **401** (reproduced live against the dev server with
`SARVAM_REQUIRE_KEY=true`, no key: health `requireKey:true, hasServerKey:false`;
POST `apna_state` → `401 api_key_required`) → `postTurnApi` 401 handler
`openByokGate(requireKeyMode, …)` (`main.ts:442`) → modal with
`required=true`, no stored key, no server key → `dismissible=false`
(`byok.ts:140`): no ✕, Esc returns early (`:118`), backdrop click ignored.
The only exit is pasting a valid Sarvam key. This fires on *every* boarding —
cold-open completion, departure-board boarding, and again on the Kannada
reroute. The cold open's "Skip it and the scripted journey still runs" is
therefore false in production configuration, ~1 second after it's read.
Race note: if health hasn't resolved when the 401 lands, `requireKeyMode` is
still `false` and the modal is dismissible — i.e. the wall's severity depends
on network timing, which is worse, not better.
**Fix direction:** background/hydration calls must never open the gate (401 →
silent no-op for non-user-initiated kinds); gate only on explicit live-feature
taps. Add a require-key smoke test that boards and asserts no modal.

### P0-2. Diary crashes after relay 1 — ledger shape never adapted
`renderRelayPlayer`'s hook spec (and `diary.ts`'s) both demand an adapter:
`RelayLedgerEntry {relayId,title,stampId,canDo,diaryLine,sentenceNative,…}`
→ `DiaryLedgerEntry {id,fromName,toName,amitSentence,gist,landedAs,…}`, with
`amitSentence` = the player's verbatim utterance from `detail`. `main.ts:2896`
ignores `detail` and persists the raw entry; `:2027` assigns it straight into
`data.ledger` (untyped `JSON.parse`, so `tsc` is blind). Diary then calls
`carriedCount()` → `e.amitSentence.trim()` (`diary.ts:369`, also `:840`).
**Executed proof** (esbuild bundle of the real `diary.ts`, data built exactly
as `main.ts` builds it after cold open + relay 1):
`carriedCount THROWS: TypeError Cannot read properties of undefined (reading 'trim')`
— same for `proofSummary`. So: complete relay 1, tap Diary, nothing renders
(host div appended, exception in render). The one surface that proves learning
to the judge is dead precisely when it first has something to prove.
Secondary damage in the same wiring: replaying a relay pushes duplicate
ledger entries (no dedupe by `relayId`), inflating the carried count.
**Fix direction:** implement the documented adapter (use `detail`), dedupe by
relay id, and add an integration test that feeds `onLedger` output through
the HUD diary builder into `carriedCount` — unit tests on each side passed
while the seam between them was broken; that seam is the product.

---

## P1 — major (judge-visible, fix before demo)

### P1-1. Kannada gate: works, but as a silent language override
Trace is clean: cold-open ids (`marathi-deccan-queen`, `kannada`, …) match
route ids; default = Marathi; `showRelay` reroutes non-Kannada to
`boardRoute('kannada')`. But the judge was just asked "Which language carries
you to Nani's village?", chose (or accepted) Marathi, and one tap later is on
the Kaveri Express in Kannada with a fresh state — the Marathi `state` is
never `saveState()`d before the switch, so any HUD progress is lost, and the
only explanation is a toast the relay overlay covers after 600 ms. If the
judge instead picks Kannada at the choice stage, everything is coherent —
which means the *default* path is the incoherent one. Either default the
choice to Kannada (relays are Kannada-deep; say so), or make Adhuri Baat on a
non-Kannada route an explicit, explained choice ("this baat is in Kannada —
board the Kaveri?"), not a teleport.

### P1-2. Objective consistency: single source, wrong objective
Lane F's work holds internally — pill, ticket, Sarvi hint, notebook all derive
from `currentObjective(state)` and cannot disagree with each other. They
disagree with the *product*: after a cold open whose whole arc is ordering
chai, the HUD objective is "Order from a hawker" with a Go button into Chai
Rush; relay completion advances no objective, stamp, or quest (three stamp
systems now coexist: ticket stamps, diary triangulated stamps, relay payoff
stamp — only the first is wired to the HUD). A judge obeying the game's own
signposting spends minutes 2–5 in a mini-game and never sees Adhuri Baat.
The headline verb must be the objective (or the pill must point at it) for
the first session.

### P1-3. Diary honesty: what's wired is thinner than what's claimed
- **First proof overclaims on forgiving paths.** `main.ts` drops
  `firstUse/carryUse/provenance` when mapping the cold-open entry; diary then
  renders "You actually said — to the chai wallah" (`diary.ts:825`) and
  "said to the chai wallah, **without English**. One register, honestly
  earned" (`:927`) unconditionally — including when the player echoed with
  Ajji, was assisted after 3 attempts, or just handed the cup over. The cold
  open carefully branched its stamp copy; the diary un-branches it.
- **Adhuri baatein are write-only.** `saveAdhuri` persists unfinished relays;
  `loadAdhuri` has **no caller in `main.ts`**, and the HUD diary never
  populates `baatein` — so stepping away from relay 1, then opening the
  diary, shows "Every sentence found its person today." False, and it kills
  the cliffhanger mechanic the concept is named after.
- **Stamps/can-dos/phrases/remembered/promise are always empty** in the HUD
  diary (`emptyDiaryData` + firstProof + broken ledger only). Relay 1's
  can-do and stamp exist in the payoff ticket and nowhere in the diary that
  claims "This page is in your diary now."
- What *is* honest: seed data is not wired into the real session, zero counts
  are suppressed, previews are labelled and gated on a real carried sentence,
  dim fragments are redacted. Keep all of that.

### P1-4. Relay/diary overlays don't pause the game behind them
`showRelay` and the diary button never set `modalOpen`. The canvas keeps
running, proximity voices/chatter keep speaking under a text-only relay, and
the global key handler stays live: with focus on a relay chip/button (the
normal state after tapping chips), pressing Space triggers mic/dialogue
behind the overlay (`main.ts:2841`, no modal guard on Space at all), and
E/K/M/X open dialogue/Akshara/notebook/X-ray underneath. Keyboard judges will
hit this. Set the pause flag (and guard Space) for both overlays.

---

## P2 — quality / craft

- **Signposts are dead ends in the shipped wiring.** `main.ts` passes neither
  `onSignpost` nor `onSpeak` to the relay player, so Adda/Khidki/regular
  signposts render as inert paragraphs and no hear-it buttons exist. Honest
  (not fake buttons), but the depth the payoff advertises is unreachable from
  the payoff. Same for diary speak/scene/baat callbacks — correctly hidden,
  so the diary is read-only with no route back into play.
- **No diary button on the payoff screen** — judge must go Back to train,
  find 📔 Diary, then (today) crash. One tap from payoff to diary is the
  whole proof loop; wire it.
- **Cold open repeats every load** with no skip/resume; a judge who reloads
  (or a second judge on the same machine) replays 90 s and overwrites
  `adhuri-diary-first-proof`. Saved-state reuse in `boardRoute` also means a
  returning session can start with stamps/objective already advanced —
  first-session framing isn't guaranteed.
- **Gloss safety: passes where it matters.** Cold open uses whole-phrase
  gloss only and hard-requires the Marathi chai pack; relay chunk glosses are
  alignment-tested; trap chips are deliberately glossless (teach by tapping);
  ambient bubble line/gloss pairs are route-keyed (`topdownLayout.ts:586`)
  and purity tests cover journey content per route. Residual: purity tests
  don't scan ambient bubbles or relay signpost/cliffhanger copy, and the
  diary's first-proof gloss is the *borrowed* sentence's gloss even on
  assisted paths (see P1-3). No shifted word-by-word gloss found on the
  judge path.
- **Dead buttons audit:** cold open — none (every `data-act` wired, diary
  button opens real diary). Relay — none inert except signposts above;
  step-away present on all pre-payoff screens. HUD — all rail/Tools buttons
  wired; objective Go wired. Diary — tabs/previews/close wired; the button
  itself is crash-dead after relay 1 (P0-2), which is worse than dead.
- **Bundle:** 1.35 MB JS (411 kB gzip) for a judge on possibly poor network;
  no code-splitting. First paint of the cold open waits on the whole game.

## What genuinely works (keep, don't regress)
Cold-open arc and honesty branching; optional post-aha key framing *inside*
the cold open; relay 1 content, register mechanic, repair-never-fails,
train-minute clock; diary's anti-guilt design, redacted fragments, labelled
previews, seed isolation; objective single-source internally; 417 tests
green. The failure mode is purely seams: auto-fetch → gate, ledger → diary,
objective → headline feature, overlay → pause state. Every seam was specified
correctly in a hook spec and then not followed in `main.ts`.

## Required before a judge touches it (in order)
1. P0-1: background 401s never open the key gate; verify in require-key mode
   end-to-end (board → HUD → relay with no key, no modal).
2. P0-2: ledger adapter per hook spec + dedupe + seam integration test;
   diary opens after relay 1 showing the player's actual utterance.
3. P1-2/P1-1: first-session objective points at Adhuri Baat; Kannada default
   or explicit explained reroute (and save state before switching).
4. P1-3: first-proof copy branches on provenance; load adhuri baatein into
   diary; map relay can-do/stamp into diary.
5. P1-4: pause game + guard hotkeys under relay/diary overlays.
6. Screenshot the full path in require-key mode (still owed by every lane).
