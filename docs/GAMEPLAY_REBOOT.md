# Swarna Vana Express — Gameplay Reboot Blueprint

> **Design North Star:** *Words are not flashcards. Words are cards, keys, stamps, and bargains.*

We rebuilt the core loop to answer the hardest (and fairest) player feedback:
1. *"It feels like chatting only — I want to APPLY words like a game!"*
2. *"I can't figure out what I have to do — there's no clear FLOW!"*
3. *"The TTE asks for my ticket and my card says 'How many rupees is one coffee?'"*
4. *"Three friends are playing cards — how do I actually PLAY cards with them?"*

---

## 1. Core Loop

```text
OVERHEAR  ──►  ARM YOUR DECK  ──►  APPLY IN MINIGAME  ──►  STAMP & UNLOCK
```

| Pillar | Inspiration | How It Plays on the Train |
|---|---|---|
| **Contextual Deduction** | *Chants of Sennaar* | Overhear coach chatter and Bulbul voice cues to spot registers (polite vs. casual) and intent tags before acting. |
| **3-Gate Checkpoint** | *Papers, Please* | Clear the TTE's inspection clipboard one gate at a time (`GREET → BERTH → HALT`) with a heavy vermilion `VERIFIED ✓` stamp on each pass. |
| **Word-Patta Card Duel** | *Slay the Spire / Griftlands* | Play tilted, illustrated target-language word cards against the College Card Squad in 3 fast tricks. Wrong act = gentle coach; right act = combo burst! |
| **Order & Bargain Tray** | *Overcooked* | Tap steaming cups (`1–3`), toggle sugar (`Less` / `Normal`), watch the rupee tally shift, and fire a real local bargaining line for ₹10 off. |

**One rule across every encounter:** Every mini-game has a top tab switch (`🎮 Play Game` | `💬 Live Sarvam Chat`). Play the tactile game first, then drop into live two-way Sarvam voice/text conversation whenever you want to improvise.

---

## 2. The 4-Step Golden Journey Flow

From **Second 1**, a floating Objective Pill beneath the top rail and a **pulsing golden beacon ring** on the active NPC guide the player through 4 unmistakable steps:

| Step | Coach | NPC | Mini-Game | Player Verb | Reward |
|---|---|---|---|---|---|
| **1/4** | `S2` | **College Card Squad** | **Word-Patta Card Duel** | Win 3 card tricks by matching the Squad's demand (`numbers`, `negotiate`, `greet`) with the right target-language card. | **Deck Charge + ₹20 + Squad Respect** |
| **2/4** | `B2` | **Ajji** | **Ajji's Ear-First Tiffin Feast** | Listen FIRST to Ajji's elder voice cue, tap the matching dish on the brass tiffin tray, and answer with a warm polite reply. | **Warmth Heart + Brass Pickle Clue** |
| **3/4** | `AISLE` | **Chai Wallah** | **Chai Rush Haggle** | Pick cup count (`1–3`), set sugar (`Less`/`Normal`), and play the local bargaining phrase to cut ₹10 off the bill. | **Stamp 1: Hawker Fluency + ₹10 discount** |
| **4/4** | `PC` | **TTE** | ***Papers, Please* 3-Gate Checkpoint** | Pass 3 ticket gates: **1. Greet politely** → **2. Confirm Berth/Where** → **3. Name Halt/Time**. Zero coffee phrases allowed! | **Stamp 3: Verified Traveler!** |

> **Side Stamp (Stamp 2 — Coach Dilemma):** Talk to **Berth-Negotiator Uncle** or follow the **B2 Diploma / Brass Pickle clue** to resolve the route's cultural dilemma in polite register and claim **Stamp 2**.

After all 4 steps are complete, the pill flips to `All 4 Complete! Keep riding ∞` — the train stays open for live Sarvam voice practice, replay duels, and platform halts.

---

## 3. Strict Per-NPC Role Mapping

Previously, `phraseForNpc` hashed the NPC's name across *all* phrases in a coach — so a TTE in `PC` could serve `"How many rupees is one coffee?"`.  
`src/content/npcGames.ts` replaces blind hashing with **strict role-to-SpeechAct matching + forbidden-keyword guards**:

| Role Bucket | Matched NPC IDs / Names | Allowed Primary Acts | Strictly Excluded |
|---|---|---|---|
| **TTE** | `tte`, `ticket` | `polite`, `ask-where`, `time` | `order`, `numbers`, coffee / chai / tea / rupee / price / food |
| **Chai Wallah / Head Cook** | `chai-wallah`, `chai`, `head-cook`, `cook`, `hawker` | `order`, `numbers` | Ticket / berth / platform-only lines when food lines exist |
| **College Card Squad** | `card-squad`, `college-card-squad`, `squad`, `card` | `numbers`, `negotiate`, `greet` | Tiffin / berth-swap lines when squad acts exist |
| **Ajji / Snack Aunty** | `ajji`, `paatti`, `snack-aunty`, `aunty` | `thank`, `polite`, `order` | Berth-swap / ticket lines |
| **Berth-Negotiator Uncle** | `berth-negotiator-uncle`, `berth`, `negotiator` | `negotiate`, `polite` | Coffee / chai order lines |
| **Cultural Storytellers** | `tolly-buff`, `bengali-didi`, `sardarji-uncle` | `greet`, `thank`, `polite` | Hawker / ticket-gate lines |

### Guardrail Contract
1. `phraseForRole(route, npcIdOrName)` always returns a phrase belonging to the role's allowed acts (with keyword preference scoring inside the role).
2. `choicesForRole(route, npcIdOrName)` returns **4 unique** role-appropriate domino choices so the player can never be handed an absurd off-role card.
3. For **TTE**, a hard exclusion regex filters out `coffee|kaapi|kāphi|chai|chahā|tea|rupee|rūpāyi|roobaai|rupaye|taka|price|vada|dose|dosa|pongal|sundal|jhalmuri|pohe|misal|sabzi|puri|order|pack` from **both** prompts and distractors.

---

## 4. Mini-Game Data Architecture (`src/content/npcGames.ts`)

All 4 mini-games consume pure, deterministic builders from `src/content/npcGames.ts`:
- `JOURNEY_OBJECTIVES` — ordered 4-step quest rail driving the HUD pill and pulsing floor beacon.
- `phraseForRole(route, npcIdOrName)` & `choicesForRole(route, npcIdOrName)` — role-safe phrase & domino selectors.
- `buildCardDuel(route)` — 3 rounds, each with a `promptEn`, `cuePhrase`, `targetAct`, `targetPhrase`, and 4-card `hand`.
- `buildTteGates(route)` — 3 ticket-check gates (`greet` → `berth` → `halt`), each with 3 clean route options and stamp label.
- `buildTiffinRound(route)` — 3 ear-first listening rounds built from `route.foods` with emoji icons, native cues, and warm `polite`/`thank` replies.
- `buildChaiRush(route)` — cup count (`1..3`), sugar toggle (`less`/`normal`), live rupee pricing, hawker cry, and 3 real bargaining/order replies.

**Voice Rule:** Every mini-game passes `npcName` into its `onSpeak(text, npcName)` hook so Bulbul speaks in each character's distinct voice, with graceful offline Web Speech fallback.

---

## 5. Feel & Feedback Rules

- **Zero harsh failure:** Wrong picks never deduct coins or lock progress; they give a crisp, encouraging hint (`"Nice try — try the NUMBER card!"`) and let the player replay immediately.
- **Tactile juice:** Tilted card fly-ins, spring-animated vermilion stamps (`rotate(-4deg)`), coin clink on `₹20` / `₹10` wins, and warmth hearts filling `1/3 → 3/3`.
- **Clarity over cleverness:** Target-language native script + phonetic is always readable; English act tags (`NUMBER`, `POLITE`, `TIME`, `NEGOTIATE`) act as tactical card suits so players *deduce and apply* instead of guessing blindly.
