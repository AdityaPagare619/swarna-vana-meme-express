# Lane F — exact patch spec for coordinator (main.ts / engine / renderer / dialogue)

Lane F fixed everything outside `main.ts`: `currentObjective(state)` +
`STAMP_TITLES` exported from `src/game/quests.ts`, ticket + departure
preview in `src/ui/panels.ts` render from it, `JOURNEY_OBJECTIVES`
reordered into stamp order with `stampIndex` (`src/content/npcGames.ts`),
`src/content/purity.ts` guard + `tests/objective-purity.test.ts` (17
green). The patches below are the remaining main/engine-side wiring.
Apply in order; each is independent.

## 1. HUD objective pill must derive from stamps, not a mini-game set (P0)

Root cause of "HUD objective vs stamp disagree": pill reads
`completedObjectivesByRoute` / `localStorage sve_obj_<route>` (mini-game
wins only), ticket reads `state.stamps`. A stamp earned by dialogue never
advances the pill; a chai-rush win with `saved === 0` advances the pill
without earning Stamp 1 (negotiate only fires `if (res.saved > 0)`,
main.ts ~955). Also note: Lane F renumbered objective ids
(`step-1-chai-rush` etc.), so persisted `sve_obj_*` sets now mean
different objectives — they must be dropped, not migrated.

Patch:
- Delete `completedObjectivesByRoute`, `getCompletedObjectives`,
  `saveCompletedObjectives`, `getActiveObjective`, `objectivePillLabel`
  (main.ts:188, 275–327) and the `sve_obj_` read/write.
- `updateObjectiveUi()` (main.ts:329): `const obj = currentObjective(state)`
  (import from `./game/quests`). Pill text = `obj.label` verbatim;
  pips = `state.stamps` (3 pips, not 4); complete state when
  `obj.complete`. Objective NPC for the ring/Go button =
  `JOURNEY_OBJECTIVES.find(o => o.stampIndex === obj.stampIndex)`
  (bonus card-duel is never the pill target; offer it from the notebook).
- `markObjectiveComplete(kind)` (main.ts:301): keep only the toast +
  `updateObjectiveUi()`; no persistence. Toast next-step text from
  `currentObjective(state).label`.
- `questText()` (main.ts:1476): `return currentObjective(state).label;`
  (delete the hand-rolled stamp strings — third copy of the truth).
- Chai-rush completion (~955): always `act({type:'negotiate',...})` on a
  win, with `saved: res.saved` (0 is fine) — winning the haggle game IS
  the negotiation; otherwise Stamp 1 can strand at "negotiate" forever
  while the game says won.
- Call `updateObjectiveUi()` after every `act()` that can change stamps
  (dialogue path included), not only after mini-games.

## 2. E opens a different NPC than the prompt/badge shows (P0)

Two nearest-NPC computations disagree: engine `computeNearestNpc`
(topdownEngine.ts:796) uses per-NPC `radius` (155–195) and hawker <170 —
this feeds `nearestNpcInfo`, the lensbar and the E key. Renderer
(topdownRenderer.ts:1908) recomputes with a flat 175 for everyone — this
drives the on-canvas badge/highlight. Near a boundary the badge sits on
NPC A while E opens NPC B. Also `btn-objective-go` sets
`nearestNpcInfo = focused`, but `focusNpc` internally calls
`emitCoachAndNearest()`, which may immediately overwrite it with a closer
bystander.

Patch:
- Engine owns nearest: add `nearestNpcId` to the render state passed at
  topdownEngine.ts:~1060 (`nearestNpcId: this.lastNearestId || null`) and
  delete the renderer's own nearest computation (topdownRenderer.ts:
  1906–1914), using the passed id for badge/highlight.
- Lensbar prompt text must name the same NPC E will open: render
  `[E] Talk to ${nearestNpcInfo.name}` from the engine-emitted info
  (main.ts `updateLens`), never a separately computed name.
- Go button: after `focusNpc`, trust the emitted `nearestNpcInfo`; if it
  is not the objective NPC, still open the mini-game with `focused`
  (current behaviour) but do not assign `nearestNpcInfo = focused`.

## 3. Click-to-walk traps the dialogue (P0)

`handleCanvasClick` (topdownEngine.ts:725) checks `paused` only for the
walk branch. NPC and Sarvi clicks fire while a dialogue/modal is open
(canvas still receives clicks beside the panel), so clicking the floor
near an NPC re-opens/replaces the dialogue instead of walking away, and
the player feels trapped. Symmetrically, a walk target set just before
opening dialogue is cleared by `setPaused(true)` — good — but clicks
during dialogue must do nothing at all.

Patch:
- First line of `handleCanvasClick`: `if (this.paused) return;`
  (covers Sarvi, NPC and walk branches uniformly).
- Defence in depth in main.ts: `onNpcClick` handler (~2028) early-return
  when `dialogueOpen || skillsOpen || modalOpen`, same guard as the E key
  (main.ts:2831).

## 4. Flight recorder overload on first screen (P1)

Recorder is NOT panels-owned (`src/ui/sarvamHud.ts`); it mounts eagerly
at main.ts:2040 and its pill (`📡 Sarvam Live`, then live call counts)
sits on the first gameplay screen. Tools menu already has the entry
(`btn-flight`, main.ts:1683/1924).

Patch: lazy-mount behind Tools.
- Remove the eager `mountFlightRecorder(stageWrap)` at main.ts:2040.
- `btn-flight` onclick: if `!flightRecorder`, mount it on `#stage-wrap`
  first; then `flightRecorder.toggle(true)`. Events are recorded
  module-side regardless of mounting (`recordSarvamCall`), so no receipts
  are lost by mounting late.
- On route teardown (main.ts:~1540 `flightRecorder.destroy()`), also set
  `flightRecorder = null` (already done) so next route re-lazies.

## 5. Language purity leftovers outside Lane F scope (P1)

Lane F proved route packs + npcGames builders + lessons + rhyme/logbook/
slips + train-adda + stations + scenarios are script/lexicon pure for all
10 routes (tests/objective-purity.test.ts). Remaining leak surfaces:
- `src/ui/dialogue.ts:929`: pass route lang —
  `scenarioForGuest(npcName, routeLang)` (Lane F added the param; without
  it, Kannada nativeSuggestions render on every route). dialogue.ts needs
  the lang threaded from its options; check what it already receives.
- `src/game/topdownLayout.ts:592`: ambient fallback
  `AMBIENT_BY_ROUTE.kannada[resolvedId]` — the 16 crowd NPCs exist only in
  the Kannada table, so every non-Kannada journey shows Kannada ambient
  bubbles/TTS for crowd NPCs. Author crowd lines per route or fall back
  to the NPC's English gloss, never another target language.
- D1 meme legends + Khidki windows + heritage bridge are intentionally
  multilingual; if playtest still reads the Tamil legend inside the
  Kannada journey as leakage, label guest tongues in UI ("guest from
  Tamil Nadu") rather than removing them — coordinator/product call.

## Verify after applying

- `npx vitest run tests/objective-purity.test.ts` stays green.
- Manual: earn Stamp 1 by dialogue only → pill, ticket "Next:" line and
  notebook all show Stamp 2; win chai-rush with ₹0 saved → Stamp 1
  punched; stand between two NPCs at badge boundary → badge NPC == E NPC;
  open dialogue, click floor/NPC → nothing happens, close, click → walks;
  first gameplay screen has no 📡 pill until Tools → Flight Log.
