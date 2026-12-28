# Critic-1 — Lane C phrase ladder + gloss (commit 61f629f)

Builder ≠ grader. Every claim below was re-derived by running the code
(adversarial harness + all 200 real route phrases through a byte-exact replica
of `server/orchestrator.ts:577 buildBreakdown`), not by reading the commit
message. Verdict: **the guard's idea is right and the ladder logic is clean,
but the shipped surface still teaches wrong gloss on real data, and the ladder
itself is dead code.** Do not call this lane done.

Root-cause check first, since the lane rests on it: CONFIRMED.
`buildBreakdown` (orchestrator.ts:577-586) zips native token *i* with English
gloss word *i*, caps at 6 tokens, zips phonetics the same way. In SOV
languages that is shifted-by-construction. Lane C correctly chose to cut
rather than fix the server — but see S1: the cut leaks.

---

## S1 — BLOCKER: 17/200 real phrases escape the guard; wrong gloss still renders

Ran every route phrase (200, `src/content/index.ts`) through
`buildBreakdown(native, phonetic, gloss)` then `verifyGlossAlignment` exactly
as `dialogue.ts:577` calls it. **17 verified — i.e. the mechanical zip renders
as trusted chunk chips.** Examples:

- `ಚುರುಮುರಿ, ಸ್ವಲ್ಪ ಜಾಸ್ತಿ ಈರುಳ್ಳಿ ಹಾಕಿ.` → chunks mean
  `Churmuri / — / add / a / little` (ಈರುಳ್ಳಿ "onion" taught as "a").
- `ಥ್ಯಾಂಕ್ಸ್ ಅಣ್ಣಾ, ಕಾಫಿ ಸೂಪರಾಗಿತ್ತು!` → ಕಾಫಿ = "—", ಸೂಪರಾಗಿತ್ತು = "the".
- `माझा बर्थ नंबर बेचाळीस आहे.` → आहे = "forty-two." (no dash involved).

Cause: zip detection (`phraseLadder.ts` verifyGlossAlignment) requires
*every* meaning to be exactly one normalized word equal to gist word *i*.
15/17 escapes have a punctuation-only meaning (`—`) whose `words()` is `[]`;
the other 2 break on intra-word punctuation (`forty-two.` → `[forty, two]`,
`how's` → `[how, s]`). One dirty token disables the whole detector. The
lane's own tests never feed a gloss containing `—`, yet authored glosses use
it constantly. This is precisely the playtest defect, alive on 8.5% of the
phrasebook — and live NPC lines are LLM-glossed, so the real rate is
unbounded above this.

**Exact fix:** detect the zip on the *raw* token stream, not normalized
words: if `meaning[i]` (trimmed, case-insensitive) equals raw gloss token *i*
for all *i* — or for ≥ n−1 of n with the remainder punctuation-only — cut.
Better: kill it at source. `buildBreakdown` is server code the lane didn't
own, but the coordinator does: return `breakdown: []` until authored chunks
exist. A guard that must catch a known-bad generator forever will keep
leaking; deleting the generator cannot. Add regression tests using the three
phrases above verbatim.

## S2 — BLOCKER: the ladder is not wired into the game at all

`advancePhrase`, `createPhraseRecord`, `provenanceLine`, `scaffoldForStage`:
**zero callers in `src/`** (grep-verified). Only `buildThreeLayerGloss` and
the badge relabel reached `dialogue.ts`. So no phrase ever becomes Heard →
Kept, provenance is never shown, Kept gating (however correct) gates nothing,
and the diary's ladder states have no producer. What shipped to the player is
a badge rename + a gloss cut. The commit message ("Heard→…→Kept in new pure
phraseLadder.ts") is true of the file and false of the game. Per BUILD_BOARD
the deliverable was the states, not a library.

**Exact fix:** coordinator hook spec is missing — Lane C owed one (main.ts is
coordinator-only, but lanes ship modules *+ hook spec*). Minimum wiring:
create record on first NPC use of a phrase, advance on echo/bend/use events
main.ts already detects, persist alongside wordMastery, feed
`scaffoldForStage(record.stage)` into `renderLessonHtml`. Until then, report
this lane as "guard + badge", not "ladder".

## S3 — HIGH: scaffold fade is not ladder fade; "cold" is reachable in one sitting

`dialogue.ts:882` passes `scaffold = 4 - hintLevel`, and
`hintLevelForStage` (wordMastery.ts:437) returns 4 for legacy `owned` (2 uses,
same sitting) and for any `halt` scene. Consequences: (a) full gloss
withdrawal — the thing Kept is supposed to mean — happens after two uses,
contradicting §6/§9 in the opposite direction; (b) scaffold is keyed to one
focus word (`phrase.word`) but applied to **every history card retroactively**
— earlier cards lose their gloss when the focus word advances, and regain it
in a new dialogue; (c) at scaffold 0 the card still renders grammar tip,
challenge and (if unverified) the "isn't verified yet" apology — cold in name
only. The pure `glossLayersForScaffold` mapping itself is fine; its input is
wrong.

**Exact fix:** scaffold per phrase record (S2), stored on the history entry at
render time, never recomputed for old cards; suppress grammar/challenge/cut
note at scaffold 0; legacy `owned` caps at scaffold 1 until a ladder record
proves Carried.

## S4 — HIGH: unguarded word-by-word surface still live in Adda

`src/ui/addaArcade.ts:201` renders `memeCast.wordByWord` as "🔬 WORD-BY-WORD
X-RAY" with no verification. Measured against the guard: **only 5/12 legends'
wordByWord partitions its own catchphrase** (Binod drops final `है`, etc.).
The lane's header comment names memeCast as defect shape 3, then leaves the
surface rendering it. §9.4 says broken word-by-word is cut — everywhere, not
just in dialogue. (Scope note: addaArcade wasn't Lane C's file; that's a
board-level miss, but the lane claimed the defect killed.)

**Exact fix:** run `verifyGlossAlignment` in addaArcade and cut the X-ray row
(or fix the 7 legends' data to partition — authored data, fixable tonight).
Same sweep for `aksharaCompanion.ts:292` `sw.meaning` chips.

## S5 — MEDIUM: "verified" overclaims; authored-but-wrong sails through

Adversarial results (all `verified: true`): meanings rotated to wrong chunks;
all phonetics `"xyz"`; zip with one meaning padded to two words; shifted zip
whose last meaning is multiword; zip with gist absent; single chunk = whole
sentence with meaning = gist. The header comment admits semantic correctness
is unprovable structurally — honest — but the player-facing copy and commit
message say "verified three-layer gloss", and §6's bar is "if a gloss can't be
verified, cut it". Structural partition is not verification of meaning; a
native-speaker pass over the 80 canonical lessons is still owed (§11 risk the
lane didn't schedule). Also phonetics are never checked against anything —
the server's zipped phonetics render whenever chunks pass.

**Exact fix:** rename player/dev copy to "aligned" not "verified"; check
chunk phonetic token-count against the line's phonetic the same way tokens
partition native; schedule the native check for the 10 canonical lessons
that actually render (S6) before expanding.

## S6 — MEDIUM: chunk layer is ~dead in the live path; every card apologizes

Canonical `lessonForPhrase` verifies against the phrase's own native in only
**10/200** cases (those 10 are genuinely correct — greetings where lesson =
sentence). Server lesson takes precedence (`main.ts:2296`
`j.lesson ?? lessonForPhrase`), and server chunks are cut 183/200. Net live
behaviour: nearly every micro-lesson card shows gist + use-note + the dashed
"isn't verified yet, so we won't guess it" note. Honest, per §6 — but a
permanent apology on every card reads as broken, not principled, to a judge
in minute one, and the "three-layer gloss" headline is really two layers.
False-negative side is otherwise well-behaved: reordered/partial/prepended
cut; sandhi splits and joined writing pass (squashed partition); nukta
NFC variants pass; correct authored gloss whose meanings equal gist words in
order is cut (safe, as claimed).

**Exact fix:** author chunks for the judge-path phrases (cold-open + relay 1,
~15 lines) so the layer demonstrably exists; show the cut note once per
dialogue, not per card; when scaffold < 3 the note must not render at all
(S3c).

## S7 — MEDIUM: Kept gating is calendar theatre at the edges

Logic is sound (no skip/regress; Bent/Used/Carried evidence required;
backdated day rejected). But: heard 23:59, carried same night, **Kept at
00:00:30 — 90 seconds later** (measured). "Later calendar day" ≠ spaced
recall; §6 wants cold reuse across days, and a judge demoing at midnight gets
Kept in one sitting, the exact claim §9.3 bans. Also `scaffold` omitted
defaults to the stage's own level, so `advancePhrase(r, {kind:'kept'})`
self-certifies cold recall, and `{kind:'carried', newPerson:true}` defaults
scaffold 0 — the evidence fields are honour-system booleans with unsafe
defaults. `createPhraseRecord` accepts an arbitrary past `firstHeardDay`,
pre-dating Kept eligibility at creation.

**Exact fix:** Kept needs `day > firstHeardDay` **and** ≥ 12h elapsed since
first heard (or since Carried); make `scaffold` required for carried/kept
(no default); derive `firstHeardDay` from `now` inside create, drop the
parameter or assert consistency.

## S8 — LOW: badge still overclaims; "mastered" only gone from dialogue

Legacy `owned` renders "★ Carried" with blurb "You carried it to someone new,
with no one prompting you" — legacy data proves neither (2 uses, possibly
same NPC, prompted). The mapping comment is conservative; the tooltip isn't.
And player-visible "mastered" survives outside dialogue: `quests.ts:265`
"[mastered] … Mastered: brass-gold forever" (after one successful use —
§9.3's exact target), `archetypes.ts:422` "your mastered words". Lane scope
was dialogue path and it delivered that; the board must not mark §9.3 done.

**Exact fix:** badge blurb for legacy-mapped stages: "Carried (from earlier
journeys)"; coordinator assigns quests/events/archetypes copy to a lane.

## S9 — LOW: evidence artifact is not evidence

`docs/build-shots/gloss-after.html` is unstyled raw markup (no CSS — the
dialogue styles are injected at runtime and absent), hand-fixtured, and its
"Gist" layer itself shows broken zip-English ("One hot coffee, please give")
because the fixture gist was written to trigger the detector. It proves the
cut branch executes; it shows nothing about how the card looks, and fixture B
passes only because "please give (polite)" is multiword (S5). BUILD_BOARD
requires screenshot evidence; "headless Chrome policy-blocked" is stated, but
then the fallback should at minimum inline the `.sve-lesson-*` CSS.

**Exact fix:** regenerate with inlined styles + one real route phrase per
branch (use S1's Kannada line for the cut branch — after S1 is fixed).

---

## What is genuinely good

Pure module, immutable transitions, honest header comment about structural
limits, legacy mapping never invents Kept, SOV puzzle gated on the same
verification, cut-note copy is plain and non-defensive, tests cover the three
named defect shapes (28 claimed; suite green at 274 passed/2 skipped incl.
other lanes' untracked tests — builder's 245 not independently reproducible
at HEAD+untracked, minor). Partition check handles sandhi/ZWJ/nukta variants
correctly.

## Round-2 gate (in order)

1. S1: kill `buildBreakdown` zip at source + raw-token zip detection +
   regression tests with the real escaping phrases. Re-run: 0/200 escapes.
2. S2/S3: hook spec + wiring, per-record scaffold, no retroactive fade.
3. S4: Adda X-ray guarded or data fixed (5/12 → 12/12 or cut).
4. S7: Kept elapsed-time floor, required scaffold evidence.
5. S6/S9: authored chunks for judge path; styled evidence shot.

Until S1 lands, the headline claim of this lane — "chunk meaning renders only
when verified-aligned" — is false on real data.
