# BUILD BOARD — Adhuri Baat enterprise build (27 Dec 2026)
Coordinator: Petu-lane. Spec: CONCEPT_ROOM.md. Deadline: midnight Dec 29→30 IST.
Laws: disjoint write scopes · single owner/file · builder never grades itself ·
critic lane per surface, ≥2 build→critique→fix rounds · screenshot evidence in
docs/build-shots/ · tests/build green at integration · no key hardcoded/logged ·
zero-key first 90s · local commits only, no push/deploy.

## Phase 0 inspection (coordinator, verified)
- HEAD 163335b. Vite+TS+Pixi. src/main.ts 2,920-line monolith = integration
  chokepoint: ONLY coordinator edits main.ts. Lanes ship modules + hook spec.
- Baseline: npm test 217 passed/2 skipped (after npm install).
- Assets: wordMastery (seen/tried/spoken/owned + L1-L4 hints), mysteries,
  gossipGraph, logbook/postcard, arrivalTest, openingCutscene (904 ln),
  byok.ts (modal+storage), dialogue.ts (1,506 ln, gloss render), api/turn.ts
  kinds: ambient/transcribe/speak/rhyme/generate_event/ivc_*/validate_key.
- Playtest defects to kill: key wall first; blank opening; shifted word gloss
  (memeCast wordByWord + dialogue micro-lesson); objective vs E-target
  mismatch; flight-recorder overload; Tamil leakage in Kannada; "mastered"
  after one use (quests.ts:265, events.ts); brute-force minigames; hidden depth.

## Lane contracts (P0)
| Lane | Owner scope (ONLY these) | Deliverable | Critic |
|---|---|---|---|
| A Cold Open | src/ui/coldOpen.ts (new), src/ui/byok.ts | Voicemail→chai test→stamp→promise in 30s, no menu/key/film; key asked post-aha; hook spec for main.ts | Critic-1 |
| B Relay Engine | src/content/relays.ts, src/game/relayEngine.ts, tests/relays.test.ts (new) | 3 authored relays (window seat / grandmother→son apology / two-owners-one-station), deterministic register/intent check, alight clock, adhuri-baat persistence | Critic-2 |
| C Ladder+Gloss | src/game/phraseLadder.ts (new), src/ui/dialogue.ts gloss sections, tests/phrase-ladder.test.ts | Heard→…→Kept states, 3-layer verified gloss (gist/chunk/use-note) or none, kill "mastered" copy in dialogue path | Critic-1 |
| D Diary | src/ui/diary.ts (new), reads logbook/postcard | Relay ledger, triangulated stamps, can-do w/ scene links, "what they remember" editable | Critic-2 |

## P1 (after critic round 1)
NPC memory/gossip callbacks · register slide (Mayura+Bulbul pin) · daily
passenger + Day2/7/Jan25 judge previews · spoken loop parity · objective
single-source + E-target fix · language purity · surface Adda/Khidki in flow.

## Integration log
- Phase 0 done. P0 lanes dispatched.

## Amendment 19:25 — JUDGE REALITY (Aditya)
Judges: 2-5 min, one session, no daily return. No faking. First 90s =
complete mini-arc (voicemail→learn→carry→payoff→stamp). Relay 1 completable
~4 min. Day-2/7/Jan-25 = clearly-labelled honest previews from diary only.
Diary visible early. Depth signposted via story, not hidden buttons.
Retention stays real for users; judge path = honest compression.

## Final state (27 Dec evening)
P0+P1 core landed, 2 critic rounds per surface + final critic NO-GO -> P0 seams
fixed (ba42f88). 417 tests green, build green. Screenshots still owed (VM
Chromium policy-blocked) — capture in real browser, require-key mode.
Remaining P1: NPC memory/gossip callbacks, register slide wiring, spoken
loop polish, native-speaker phrase check, diary baatein/can-do wiring.

## BOL polish wave (27 Dec night, Aditya: full force)
- Vanu mascot: 14 sprites from Aditya sheets, floating companion, reactions/hints; Sarvi button renamed Vanu.
- Word Powers: belt+stages, referee, 4 A1 gates playable (mic/type/card), Nani waveform = progress.
- Conductor: World + guarded tools + authored fallback + goat; /api/conductor hybrid-capped; Live only if model call applied.
- Painted onboarding + coach entry cards (paintings for story); interior geometry polish (carpet/lamps/props/sway).
- Rings (passing bubbles, only target locks), Future Amit offer after first gate, Nani call finale w/ station painting (WINNER board covered NANI'S VILLAGE/MYSURU).
- Integration panel: 🚪 Word Powers button; Vanu tap opens it.
- Tests 705 pass/2 skip, build green. Gaps: live 105B conductor shape unverified; Kannada draft native check owed; Mayura gloss not wired (authored labelled); bridge lines not authored; browser visual pass owed after deploy.
