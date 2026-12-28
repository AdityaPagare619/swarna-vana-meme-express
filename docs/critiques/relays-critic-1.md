# CRITIC — Lane B relays (`0122163`: relays.ts, relayEngine.ts, relays.test.ts)

Builder ≠ grader. Read: BUILD_BOARD + judge-reality amendment, all three
files in full. Ran: `npm test` (274 passed / 2 skipped; relays 29/29) and
~75 adversarial utterances of my own through `checkDelivery` / `tick` /
`parseAdhuri` / `planSqueeze` via vite-node. Every verdict quoted below is
measured, not inferred. No code edited.

**Verdict: the writing is the best in the build; the checker does not
protect it.** The three stories (bridge-count, tamarind, evenings-not-auto)
have real counter-confessions and real dignity on the page. But the
deterministic gate — the thing CONCEPT doctrine says *decides* — is a
bag-of-markers that exhales on keyword salad, English with Kannada garnish,
negated sentences, and the exact forbidden apology relay 2 exists to
prevent, while sending plausible colloquial Kannada to repair. A judge who
types like a gamer beats it in one line; a judge who types like a Bangalorean
gets corrected by it. Fix S1s before integration; the module is not yet
wired into main.ts at all, so nothing here is judge-visible until then —
which is the only reason this is fixable rather than fatal.

Credit where due: authored sentences exhale on all 4 legs; repair-never-fail
is genuinely implemented; sessions are immutable; invalid transitions refuse
cleanly; chunk concatenation is mechanically tested; adhuri copy never
guilts. The builder's own self-critique named relay 3's same-verb problem —
correct, and it is worse than stated (S2.4).

---

## S1 — blocks integration / breaks the core promise

### S1.1 Relay 2's forbidden apology is not forbidden — the centrepiece mechanic leaks

The whole knot is "adding sorry breaks it." The forbidden list only catches
six exact phrases (`ಕ್ಷಮೆ ಕೇಳ…`, `sorry helidru`, …). Measured exhales:

- `anna ajji is sorry, she made puliyogare, no extra tamarind, swalpa tintira` → **exhale**
- `anna sorry puliyogare hunase swalpa tintira` → **exhale**
- `ಅಣ್ಣಾ ಸಾರಿ ಪುಳಿಯೋಗರೆ ಹುಣಸೆ ಸ್ವಲ್ಪ ತಿಂತೀರಾ` → **exhale**
- `anna kshame puliyogare hunase swalpa tintira` → **exhale** (the learn beat
  literally says "don't say ಕ್ಷಮೆ"; the checker rewards it)
- `anna please forgive ajji puliyogare hunase swalpa tintira` → **exhale**
- `ಅಣ್ಣಾ ಅಜ್ಜಿ ಕ್ಷಮೆ ಬೇಡ್ತಿದ್ದಾರೆ …` / `ajji tappu aytu anta helidru …` → **exhale**

Worse: `kshamisi` (excuse me / forgive me) is a *softener*, so
`anna kshamisi puliyogare hunase tintira` exhales **because** of the apology
word — in the one relay where apology is the failure mode. The test suite
checks only the authored forbidden phrasing, so this shipped green.
**Fix:** forbidden lexicon must include bare `sorry/ಸಾರಿ/kshame/ಕ್ಷಮೆ/forgive/
tappu` in both scripts; relay 2 must not credit `kshamisi` as its softener
(or must treat it as forbidden there). Add the six utterances above as tests.

### S1.2 English carries fine, with one Kannada token as garnish

`englishOnly` requires English intent AND zero Kannada intent AND no native
script. So one Kannada intent word launders a full English sentence:

- `Anna please, the kid wants window seat, swalpa jaga kodtira, thanks so much` → **exhale**
- `Anna excuse me please give this child your window seat right now kshamisi kitaki kodtira swalpa` → **exhale**

That is the exact ritual §3 says must not work ("If Amit can succeed in
English, the ritual is broken" — engine comment). It works. The test only
checks English with *zero* Kannada markers.
**Fix:** require every intent group satisfied by a Kannada variant (English
variants = understood-for-hint only, never matched), or a Kannada-token
ratio floor. Either kills the garnish.

### S1.3 No negation, no grammar, no recipient — keyword salad exhales, inverted meaning exhales

The checker is presence-only. Measured:

- `anna kshamisi kitaki jaga kodtira` (word salad, no grammar) → **exhale**
- `ಅಣ್ಣಾ ಕ್ಷಮಿಸಿ ಕಿಟಕಿ ಜಾಗ ಕೊಡ್ತೀರಾ ಬೇಡ ಕೊಡಬೇಡಿ` ("do NOT give") → **exhale**
- `anna puliyogare hunase jasti hakiddare tintira beda swalpa` ("extra
  tamarind added, don't eat") → **exhale**
- `arjun amma sanje kare madalla uta madu sarina ninu` ("mother will NOT
  call") → **exhale** — the promise inverted, stamp earned
- `ankal imran ge kelasa sikkilla ato odisabedi` ("did NOT get the job") → **exhale**
- `anna nanu puliyogare madiddini hunase swalpa tintira` ("**I** made it",
  wrong giver) → **exhale**
- `anna kshamisi kitaki jaga kodtira illa andre nodu` (threat tail) → **exhale**
- No verb at all: `anna nimma kitaki jaga swalpa` → **exhale** (`nimma`, a
  pronoun, counts as "polite-verb"); `arjun ninu amma sanje uta` → **exhale**.

Intent groups are single-token ORs, so the core content is optional:
relay 3's promise is the evening *call*, but `sanje` alone satisfies
`call-evening` (`arjun amma sanje uta madu sarina` → exhale, no call ever
promised); relay 3b's softener-by-quotation (`ಅಪ್ಪಾ…`) is never required —
`ankal kelasa ato odisabedi` exhales and the coach hint still credits
"Quoting the son…", a thing the player did not do. Hints that praise
unperformed moves are dishonest telemetry in prose form.
**Fix:** negation markers (`beda/baralla/madalla/sikkilla/illa` in scope)
route to repair; intent groups that are promises need conjunctions
(`sanje` AND `kare`); pronouns stop counting as verbs; coach hints must be
generated from what actually matched. Full grammar is not required — but
"presence of nouns" cannot be the bar for a stamp that says "I can…".

### S1.4 Valid Kannada gets repaired; the marker lists punish real speech

Plausible colloquial deliveries, all measured **repair**:

- `anna swalpa adjust madi kitaki pakka maguvige` — `adjust maadi` is *the*
  Bangalore train sentence; `madi` is listed but `maadi` (length-4 marker,
  whole-word only) doesn't match, and `adjust` satisfies no intent group.
- `ಅಣ್ಣಾ ಕ್ಷಮಿಸಿ ಸ್ವಲ್ಪ ಸರಕೊಳ್ಳಿ ಕಿಟಕಿ ಮಗುವಿಗೆ` (sarakolli, "move over") →
  missing give-space AND polite-verb.
- `ಅಣ್ಣಾ ಸ್ವಲ್ಪ ಜಾಗ ಬಿಡ್ರಿ ಕಿಟಕಿ ಮಗುವಿಗೆ` (bidri, polite "leave a little
  space") → missing polite-verb.
- `annaa kshamisi kitaki jaga kodteera swalpa` → missing kinship (`annaa`
  long-vowel romanisation — exactly what speech-to-text and careful typists
  produce; same for `kitki`, `puliyogre`, `annavre` roman).
- `ಅಂಕಲ್ ಇಮ್ರಾನ್‌ಗೆ ಕೆಲಸ ಸಿಕ್ತು ವಿಶ್ರಾಂತಿ ತಗೊಳ್ಳಿ ಆಟೋ ಬೇಡ` → missing polite-verb.

Native-script substring matching also misfires both ways: `ಕೊಡುತ್ತೇನೆ`
("I will give") contains `ಕೊಡು` → **cheeky** to an elder; `ಹೇಳಿದ್ದೀನಿ`
("I have said") contains `ಹೇಳಿ` → polite credit for a past-tense first
person. And `ಉದ್ಯೋಗ` is simultaneously relay 3b's job-intent variant and a
formal marker: `ankal udyoga siktu ato odisabedi` → repair with the hint
"Family and 'sir' cancel out" — the player said no such thing; the authored
vocabulary traps itself.
The builder's mitigation ("repair is diegetic, never a fail") is real but
insufficient: repair that names the wrong missing piece teaches wrong
Kannada. A native-speaker judge hits S1.4 in the first minute.
**Fix:** native-speaker pass over marker lists + a held-out corpus of
~20 valid phrasings per leg as tests; romanisation variants (`annaa`,
`maadi`, `kodteeraa`); word-boundary or suffix-aware native matching;
remove `udyoga` from one of its two lists.

### S1.5 The return leg, listen, and learn are click-through; the stamp overclaims

`heard`, `learned`, `returned` are unconditional transitions. The player
never speaks the carry-back sentence — the register-bend-down-to-a-child
moment the judge flow advertises ("register bent down to a child") is not
checked, not typed, not anything. One exhale (possibly S1.3 salad) plus
three clicks earns `stamp.canDo: "I can ask an elder for a seat…"`. Lane C
is killing "mastered after one use" in dialogue; Lane B reintroduces it as
a diary can-do. Diary triangulation (Lane D) cannot triangulate evidence
this thin.
**Fix:** check the return utterance with its own register requirement
(child for Chinnu, elder for Ajji), or downgrade stamp copy to what was
proven ("carried one sentence to an elder, once, with help"). Prefer both.

### S1.6 Judge-flow arithmetic does not survive the amendment

`judgeFlow` beats sum to exactly 240s — zero slack — assuming first-try
exhale, no repair loop, no typing time, no audio, no UI navigation, no
diary reading. The amendment gives judges 2–5 minutes *total* and the cold
open already spends the first 90s: 90 + 240 = 330s > the 300s ceiling, and
a 2-minute judge never reaches the carry. The alight clock is decorative
here (Maddur at 55 in-fiction minutes vs a 4-minute flow), and `deliver`
consumes no time at all — only an external `tick` caller moves the station,
so if the coordinator forgets, urgency never arrives; repair attempts are
free and infinite. Nothing in this lane is wired into main.ts (grep: no
importer), so "relay 1 completable ~4 min" is currently an assertion about
data, not a measured playthrough. Honest telemetry law: it must not be
reported as measured.
**Fix:** budget beats against 90s-cold-open + relay ≤ 270s with one repair
loop included; make deliver/repair consume clock minutes; coordinator
playtest with a stopwatch before any 4-minute claim repeats.

---

## S2 — serious, fix before judge exposure

### S2.1 Register logic: peer is elder in a false moustache; inversion is half-built

- Relay 2's target is `peer` (Prakash, 46) but `mustHave` and every marker
  list are identical to the elder relays, and the engine branches
  `child` vs everything-else. The test "targets triangulate elder/peer/
  child" checks that three *labels* exist, not three behaviours. There is
  no peer register in this build; there is elder, elder, child.
- Child inversion leaks: `arjun amma sanje kare uta madi ninu sarina`
  (polite `madi` + familiar `ninu`) → **exhale**, though the learn beat says
  polite-to-child is distance. Only `formal` (sir/madam/textbook) triggers
  child-cold; polite verbs are forgiven if any familiar token is present.
- Elder cheekiness fires on *quoted* speech: `anna kshamisi magu kodu anta
  helida kitaki jaga kodtira swalpa` ("the child said 'give'") → **cheeky**.
  In a game whose core verb is carrying other people's words, punishing
  quotation is punishing the mechanic. Relay 3b's own sentence is a quote.
- Precedence masks lessons: cheeky + missing intent → repair (tone never
  named); formal + familiar → cold (cheekiness never named); kinship +
  formal → repair. Each is defensible alone; together the player can only
  ever learn one thing per attempt and sometimes learns the wrong one.
- English false kinship: `anti` and `mama` are kinship markers, so English
  sentences containing them register warmth (measured `kin=true` on
  "my anti mama said…"). `anna` is also an English name. Minor alone,
  compounds S1.2.

### S2.2 Adhuri persistence: tolerant parse, intolerant everything else

- `parseAdhuri` accepts skeleton records: `{"version":1,"relayId":"x",
  "sentence":{"native":"hi"}}` passes — no title, giver, phonetic, gloss,
  toneHistory, phaseReached. The diary will render `undefined` or crash on
  data this module certified. Outer envelope `version:999` is ignored;
  `phaseReached:"done"`, `repairCount:"lots"`, `savedAt:123` all pass.
  Duplicate relayIds survive load (upsert only happens on save).
- Corruption = silent data loss: `saveAdhuri` over a corrupt blob loads
  `[]` and overwrites — every prior adhuri baat destroyed, no trace. The
  fiction says "it waits"; the code says "it waits until one bad write."
- Storage failures throw uncaught: quota-exceeded `setItem` and
  private-mode `getItem` both propagate (measured). "Never a crash" is
  claimed for parse only, but the coordinator will call load/save.
- Write-only memory: there is no rehydrate/resume path from an
  `AdhuriBaatRecord` back to a session, and the record snapshots the
  sentence — so a future gloss fix (S2.5) never reaches saved baatein;
  stale wrong Kannada persists forever under a v1 key with no migration.
- Alighting during `return` (delivered, reply in hand) → adhuri, stamp
  lost, record's `phaseReached:"return"` but `deliveredVerdict` dropped —
  the diary will re-ask for a delivery that already happened, possibly to
  a receiver who has alighted. Partial completion deserves a ledger line,
  not amnesia. Relatedly, alighting from `listen` creates a record
  containing the full `sentenceToCarry` the player never heard — diary
  spoiler by persistence.
- `tick(session, NaN)` → adhuri instantly (NaN comparison falls through);
  negative `minutesToAlight` sits un-alighted until ticked. A clock glitch
  must not kill a baat.

### S2.3 Squeeze: the choice is arithmetic theatre, and the delegate has alighted

Both order choices need 12 min in a 9-min window (`fitsWindow:false`) — so
"choose the order" is a choice between two failures, undisclosed in the
choice prompt. `rush` fits at exactly 9/9 via a 0.75 multiplier, but
rushing changes nothing in the checker (softeners still required), so the
forecast describes a mechanic that does not exist. Delegation is a plan
object with no resolution path — nobody ever learns what Sunitha said.
And Sunitha: she is relay 1's mother, whose son alights at Maddur
(55 min); the squeeze is at Srirangapatna (140 min). The delegate has, on
the fiction's own timetable, left the train 85 minutes earlier. The
builder flagged "two relay-1s"; the actual state is one relay-1, one
elder relay, and a triage screen over both.
Also `alightStation.who` is fiction the engine ignores: in relays 3/3b the
*giver* alights and the receiver rides on, so delivery after the station
is physically possible (only the return dies) — the engine adhuri-kills
both legs identically. Deadline logic does not know whose deadline it is.

### S2.4 Story dignity: receivers may not refuse; retry-until-exhale is coercion with good prose

Every tone outcome except exhale routes back to carry. Basavaraju's cold
"Fine. Sit." — a man giving up his seat — is framed as failure to retry
until he performs warmth. Prakash's "keep it there" must be retried until
a grieving son eats on a stranger's schedule. Arjun must arrive at "I
won't cry." There is no legitimate refusal ending, no "he said no and that
was his to say" — in a game about carrying unsaid things between people
who could not say them, the one unsayable thing is *no*. The prose knows
better (Rahim's evenings-not-surrender is genuinely dignified); the state
machine doesn't.
Compounding: Chinnu's mother told him not to ask strangers; Amit overrides
a parent's instruction to her 8-year-old and is rewarded, Sunitha
"pretending to sleep" as consent-by-wink. A stranger promising a
9-year-old his mother will call, and mediating a two-year family rupture
for a diary stamp, needs the fiction to at least notice the safeguarding
shape of itself — currently only the stamp notices, approvingly.
Stereotype audit: food-as-apology ajji, extra-banana night-shift nurse
mother, proud auto-driver Muslim father who won't take money, silent
mother mouthing thanks. Each is individually humanised by a
counter-confession (the builder's real strength); collectively the women
carry emotion through food and the men through pride, three relays
running. One relay breaking the pattern would do more than any marker fix
for "not generated."

### S2.5 Gloss alignment: concatenation is verified, meaning is not

The chunk test proves chunks join to the phrase; it cannot prove a gloss
is right, and 16 phrases escape even that: every `toneOutcomes.reaction`
(4 legs × 4) has **no chunks at all** — the lines the player actually
hears most are the unverified ones. Signposts and compartment lines are
English-only, unglossed. Specific slips a native pass should check:
`ಇಮ್ರಾನ್‌ಗೆ ಬೆಂಗಳೂರಿನಲ್ಲಿ` glossed "Imran, in Bengaluru" (dative dropped —
"Imran got a job" hangs on it); relay 1 teaches `ಅಣ್ಣಾ` then carry-back
says `ಅಂಕಲ್ ಹೇಳಿದ್ರು` (uncle) — the register lesson contradicts itself
within one relay, and "Basavaraju uncle" (62) addressed as elder-brother
throughout; Amit calls Prakash's mother `ಅಜ್ಜಿ` to Prakash rather than
`ನಿಮ್ಮ ಅಮ್ಮ`, distancing the exact relationship being repaired;
Meenakshi's signpost says "beta" (Hindi) on the Kannada route the board
flagged for language leakage. None fatal; together they say the gloss
layer has had a mechanical audit and no linguistic one.

---

## S3 — polish / honesty nits

- `kinshipDelta`: cold/cheeky deliveries earn **+1 kinship**. Insulting an
  elder should not warm the gossip graph; "never negative" was the design
  goal and it overshot into "always positive."
- Forbidden check runs before intent/english checks, so a forbidden hit in
  an otherwise-empty utterance reports the apology lesson before the
  missing sentence — occasionally right, never reasoned.
- Relay 2 `estimatedMinutes:15` against a 105-minute alight window and a
  cliffhanger that promises Ajji to a judge who cannot reach her: the
  tease must be labelled as beyond-session in-fiction, per amendment, not
  just in a code comment.
- `haltMinutes` (2, everywhere) and `giver/receiver.relation` are dead
  data — authored, typed, never read. Dead fields in a spec-shaped module
  become false promises to the coordinator.
- Tests assert authored content against itself (sentence exhales, chunks
  join, labels distinct). Almost no test would fail if the checker were
  replaced by `return exhale when markers present` — which, per S1, is
  close to what shipped. Adversarial cases above should become the suite.

## What would change my verdict

S1.1 + S1.2 + negation (S1.3) fixed with adversarial tests; a native-speaker
corpus pass (S1.4/S2.5); return leg checked or stamp copy downgraded
(S1.5); judge flow re-budgeted and stopwatch-measured in the integrated
build (S1.6). The stories need no rescue — they need a gate worthy of
them, and one receiver allowed to say no.
