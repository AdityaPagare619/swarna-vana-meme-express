# CRITIC-2 — Lane D diary (`src/ui/diary.ts` @ c5e7495)

Builder ≠ grader. Read: BUILD_BOARD (+ judge-reality amendment), CONCEPT_ROOM
§5–§6, diary.ts in full (1,198 ln), theme.css tokens, logbook.ts, Lane B/C
in-flight shapes (relays.ts / phraseLadder.ts, read-only).

**Screenshot: BLOCKED, honestly.** No chromium/firefox/playwright binary on
this box (`which` empty, no puppeteer/playwright in package.json); the
/tmp/diary-shot harness exists but nothing can render it. Critique below is
code+styles, plus node execution of the harness bundle (`diary.mjs`) for
stamp/seed behaviour. Visual claims are labelled as inferred from CSS.
Coordinator must get real shots into docs/build-shots/ before green marks —
board law, still unmet for this lane.

**Verdict: strong copy, honest intent, not yet honest under judge conditions.**
The wall rule survives a grep. What fails is subtler: the seed manufactures
the very proof the judge is meant to witness being earned, previews fake
personalisation, and the stamp — the centrepiece of §6 — can be earned by
empty strings. Fix S1s before integration; S2s before any judge sees it.

---

## S1 — blocks integration / judge honesty

### S1.1 Seed data is manufactured proof, labelled only in 0.7rem footer italics
`seedDiaryData()` ships 3 carried sentences, 1 earned triangulated stamp,
3 can-dos, 3/5 voicemail fragments lit. The hook spec invites wiring it
"until those lanes land" with no expiry condition. A judge opening the diary
in minute 2 sees proof of relays they never played — including relay 2/3
(tiffin) that the amendment says can't complete in their session, and a
3-register stamp that is *impossible* inside 5 minutes. The only disclosure
is the footer: "Demo pages — your real journeys will write over these."
The proof strip at top states "3 sentences carried · 1 stamp" as fact.
That is fake-return's cousin: fake accomplishment.
**Fix:** seed must never render inside a real session. Either delete the
export from the shipped module (move to a dev-only fixture), or when
`isSeed` is true put a banner *above* the proof strip ("Sample pages from
Nana's route — yours start blank") and suppress the proof-strip counts.
Hook spec must state the removal condition, not just "until lanes land".

### S1.2 Real early data renders as anti-proof: "0 carried · 0 stamps · 0 can-do"
The flip side. With honest minute-2 data (cold-open chai sentence, maybe
nothing), the proof strip is three zeroes and the ledger is an empty-state
paragraph. Amendment: "Diary visible early… first page already shows
learning proof." This module has no representation for the one proof a judge
*will* have earned — the cold-open stamp ("You just asked for chai without
English", CONCEPT_ROOM §4) — because stamps only exist triangulated and
ledger only counts relays.
**Fix:** design the true first-session state: ledger accepts the chai-test
sentence as entry #1 (it is a carried sentence: Amit → chaiwala), proof
strip hides zero counts instead of displaying them (show what's true:
"1 sentence carried" + the waiting baat), empty stamp page shows the
chai ask as first evidence row, not three "Not yet" rows.

### S1.3 `isStampEarned` stamps empty air (verified by execution)
Node run against the harness bundle: three evidence rows with
`sentence:''`, `withWhom:''` → earned. Same sentence, same person, three
register tags → earned. No language check (Hindi evidence can stamp a
Marathi skill), no distinct-person/scene check, no landed/unaided flag.
The comment claims "computed here, never trusted from a flag, so brute
force in one register cannot stamp" — true, but brute force in three
registers with junk stamps instantly. §6.3's Obra Dinn rule is about the
*same skill, genuinely used, three ways*; this checks three enum values.
**Fix:** earned iff elder+peer+child rows each have non-empty sentence,
distinct `withWhom`, and matching language; add `unaided: boolean` to
`StampEvidence` and require it (scaffolded echo ≠ skill). Add
`tests/diary.test.ts` — this pure function is the easiest test in the repo
and currently has none.

### S1.4 "Stamps are never taken back" is false in this module
`refresh(next)` wholesale-replaces data; a coordinator rebuild that omits
one evidence row un-stamps the page, dimming what §6.4 says is permanent.
Nothing merges monotonically despite the header promising "nothing in this
module can un-stamp, expire, or dim it."
**Fix:** `refresh` unions stamp evidence by stamp id (evidence only ever
grows), or the contract documents permanence as coordinator's job and the
header stops claiming it. Pick one; currently both claim and neither does.

### S1.5 Dim voicemail fragments are fully readable — the ending is spoiled at minute 2
Un-understood fragments render their complete native text with
`filter:blur(.4px);opacity:.75`. Any Marathi/Hindi reader reads
"आता फोन ठेव. कुणाशी तरी बोल।" — the emotional climax — off the promise
page before playing anything. §5 Jan-25 depends on fragments lighting up;
here they're lit for literate players from the start, and the seed pre-lights
3/5 besides.
**Fix:** dim fragments show script texture, not text: redact to length-matched
blocks/dots (keep language label + "still just music"), real text only when
`understood`. Same for aria (currently text is in DOM for screen readers).

### S1.6 Previews fake personalisation
Banner copy is genuinely honest ("Simulated return… does not claim you came
back" — best line in the file). But `DiaryPreview` is `beats: string[]` —
static text that cannot reference the player's actual phrases, while the
banner promises "your phrases remembered" and beats assert specifics
("Arif is already pouring: less sugar, remembered", "yesterday's window-seat
phrase") whether or not the player ever met Arif. A judge who skipped chai
still gets told Arif remembers their order. That's the fake-return the
amendment bans, wearing a labelled banner.
**Fix:** beats become functions/templates over `DiaryData` (interpolate real
ledger/phrase/remembered entries; fall back to generic beats when absent),
or banner drops "your phrases remembered" for "phrases like yours". Also
gate previews behind ≥1 ledger entry — previewing a return before a first
journey is nonsense a judge will poke.

## S2 — fix before judges / integration pain

### S2.1 Seed is Marathi; Lane B ships Kannada
`KANNADA_RELAYS` is the authored content; diary seed, journey label, all
sentences are Marathi/Hindi. Wired as-is, judge plays Kannada relays and
opens a Marathi diary. Either the seed is re-authored in Kannada or it dies
per S1.1 — but the mismatch proves lanes never compared fixtures.
Related: jan25 beat quotes Hindi ("Ho jayega. Main baitha hoon na.") as the
payoff line of a Marathi leg; day2 beat says widow "boards Thursday",
baatein card says "return leg" — seed contradicts itself.

### S2.2 Hook spec is not integration-complete
- `onSpeak(text, language)` passes display strings ("Marathi",
  "Marathi → Hindi" on can-dos) — no `LangCode` (`kn-IN`) contract; TTS
  wiring will guess. Type language fields as `LangCode` + display label.
- Type collisions with Lane C: diary exports `PhraseProvenance` (display
  shape) and `PhraseState`; phraseLadder.ts exports `PhraseProvenance`
  (different shape) and `LadderStage` (identical union). Coordinator
  imports will collide/confuse. Import `LadderStage` from Lane C or rename
  diary's to `DiaryPhrase`. Same for `Register` vs relays' `RegisterTarget`.
- No adapter spec from relayEngine/phraseLadder/memory store to `DiaryData`
  — the hard part is waved at ("build DiaryData from…"). Name the mapping
  per field or ship a builder stub with the exact source types.
- Baatein are a dead end: no `onOpenBaat`/carry action, so the cliffhanger
  page can't route back into play. Diary is read-only except memory edit.
- `onDeleteMemory`/`onEditMemory` optional, but UI copy promises forgetting
  ("Yes, let them forget"). If coordinator omits callbacks, diary lies.
  Make them required, or hide edit/delete when absent (as speak/scene do).
- `sceneId`s in seed are invented strings with no registry contract.

### S2.3 Guilt audit: clean grep, three residual mechanics
No streak/countdown/overdue/decay/"you missed" — verified. But:
1. Proof strip's vermilion italic "One baat is still travelling: widow →
   brother-in-law…" renders on *every* page, forever, until resolved.
   That's a persistent nag banner with better manners. Show it on ledger
   only, or drop the names (cliffhanger belongs to the baatein page).
2. Unearned stamp cards are checklists: "Not yet — someone on a future
   train will need this from you" ×2 reads as two empty boxes. §6 wants
   invitation; render missing registers as one quiet line, not per-row debt.
3. "3 of 5 fragments are clear already" is a progress fraction; tab badges
   count remembered-facts (a surveillance count) alongside achievements.
   The builder already reasoned this out for baatein/promise badges — apply
   the same logic here. Also: nanaLine is withheld until earned, so the
   dead woman's warm words are conditional on performance. Wall rule says
   dead never express disappointment; conditional approval is its shadow.
   Show nanaLine always (it's Nana's diary — she wrote it before Amit
   earned anything) or cut it.

### S2.4 Accessibility / focus theatre
`aria-modal="true"` with no focus trap and no initial focus; every
`render()` (tab click, preview, edit-save) rebuilds innerHTML and drops
focus to `<body>` (arrow-key path excepted). Tabs lack `aria-controls`/ids,
tabpanel lacks `aria-labelledby`. Two mounts = two backdrops, one Escape
closes both. `refresh()` during a memory edit silently discards the edit.
**Fix:** focus close button (or heading) on open, restore focus to the
invoking tab after render, guard refresh while editing, singleton-mount
guard. Logbook has the same sins — coherence with a bug is still a bug.

### S2.5 Design coherence: tokens good, chrome heavy, stamp overlaps (inferred)
All `--sve-*` tokens used exist in theme.css (verified by set difference —
clean), book/backdrop/tab language mirrors logbook, z-index 112 matches
(so diary+logbook stacking order is undefined — pick 113 for diary or
document exclusivity). Against that: four chrome bands (head, proof strip,
tabs, preview bar) + footer squeeze the body at 92dvh; six wrapping tabs
will take two rows on mobile; ruled-paper gradient (32px) sits behind
opaque cards so lines show only in gaps, misaligned with text — decoration
that reads as a rendering bug; `#33241a` hardcoded ×10 (logbook: ×0);
inline styles on promise page. Stamp mark is absolutely positioned 92px
over a 272px-min card: skill title gets `padding-right:96px` but evidence
rows don't, so the stamp sits on evidence text (inferred — needs the
screenshot this lane still owes). Stamp-in animation replays on every tab
visit because innerHTML rebuilds — a stamp should land once, then be ink.

## S3 — copy / craft

- **POV flip:** ledger/stamps/phrases narrate Amit in third person ("Amit
  actually said", "things Amit can do now"); remembered page switches to
  "what they remember about *you*". Player *is* Amit. Third person reads
  like judge-facing proof copy leaking into the fiction. Pick second person
  throughout ("You actually said") — proof lands harder anyway.
- Seed internal errors: food-stamp elder evidence addresses Meena *Aunty*
  as "आजी" (grandmother) with a sentence ("आजी, हे घ्या, चहासाठी") that
  doesn't match its scene note (refusing tiffin payment); can-do chai phrase
  is copy-pasted from the peer stamp evidence. Language-purity is a board
  defect; the diary seed shouldn't add new ones.
- Empty memory edit silently no-ops; single-line `<input>` truncates
  multi-sentence facts on edit. Use textarea + visible "unchanged" state.
- `renderStamps` shows only the *first* evidence per register (`find`) —
  later, better evidence is invisible; diary should show the most recent.
- Preview beats are present-tense accomplished fact under the banner
  ("Nobody translates for Amit any more"). Banner carries all the honesty;
  beats could carry some too ("On a real day 7, nobody would…").
- Copy that earns its place, keep: preview banners, "the train ran out of
  track, not Amit out of heart" (though it protests too much — absolution
  nobody asked for draws the eye to blame), "Nothing is ever marked
  finished", footer blessing, baatein lede. The writing is not the problem;
  the wiring promises are.

## What the builder got right (so fixes don't break it)
Wall-rule grep clean; badge reasoning documented in code; esc() on every
interpolation incl. attributes; computed-not-flagged stamp intent; memory
edit/delete with confirm + source labels (anti-surveillance done right);
preview banner language; token discipline; reduced-motion + mobile rules;
no localStorage/network/Date in module. This is a good module with a
dishonest demo mode and an under-specified contract — both fixable in one
round without touching the copy's spine.

**Round-2 gate:** S1.1–S1.6 fixed + real screenshots (ledger/stamps/
promise/preview, desktop+mobile) in docs/build-shots/ + tests/diary.test.ts
covering stamp triangulation and refresh permanence.
