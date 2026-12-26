# Swarna Vana: Apna Express — Core Concept Bible V4

> Synthesized from the **18-Step Live Boardroom Debate** (Swarm messages `#38`–`#55`, **6/6 UNANIMOUS YES**) + the **Live 1440×900 Human Browser Playthrough Audit** (`05f4a979`) + **V3 Automated & Live Sarvam Verification** (`game-auditor`: 267/270 passing, distinct Bulbul voices proven).

---

## 1. The Diagnosis: Why Both Duolingo & Our V3 Mini-Games Lose Players

- **Duolingo's Day-7 Collapse (SDT):** Streaks, XP, hearts, and leaderboards trigger the *Overjustification Effect*. Once novelty dies, rigid paths kill *Autonomy*, tap-matching fakes *Competence* (fails Transfer-Appropriate Processing), and faceless leagues starve *Relatedness*.
- **Our V3 Reality Check (from real 1440×900 playthrough):** The world, sprites, distinct voices (`manjunath_kn_ivr` vs `darshan_kn_customer`), and theme charm **immediately** — yet the 4 mini-games (`Card Duel`, `Tiffin`, `Chai Rush`, `TTE`) still behave like **stateless Scantron quizzes** that even spoil their own Kannada answers with English tags (`TARGET: GREET` → `GREET` card).

---

## 2. The Unanimous Concept: ***Swarna Vana: Apna Express***

**Core Fantasy:** You board a bustling Indian express as a ticketless **Stranger**. Language is not a lesson — it is **your bluff, your kinship key, and the way you bend the room.**

### The Core Loop: `DEDUCE` → `DEPLOY` → `RIPPLE`

```mermaid
flowchart LR
    D["DEDUCE<br/>Fogged Bulbul audio +<br/>Logbook Hypothesis"] --> P["DEPLOY<br/>Un-hinted Saaras voice /<br/>typed Rhyme Clash"]
    P --> R["RIPPLE<br/>Apna Kinship + 0ms Chorus<br/>OR Hades Bungle-Subplot"]
    R --> D
```

1. **Zero-Spoiler Logbook of Hypotheses (*Outer Wilds* × *Chants of Sennaar*, ₹0 client):**
   - No upfront dictionary spoilers. Each word node stores: native script + `bulbul` replay + overheard physical/contextual clues across bogies + **your own editable guess**.
   - **Fading Scaffolds (Desirable Difficulty):** Use #1 shows a Romanized hint; Use #2 **strips the hint** — both `saaras:v4` voice AND typed Romanized recall count equally!
   - **The Epiphany Snap:** Only when `sarvam-prism` confirms your live deployment does the word seal in gold, **retroactively unfogging every past transcript across the train**.
2. ***Hades* "Bungle-to-Subplot" Law (Zero "Try Again!" Buzzers):**
   - Mispronouncing Kannada *bēku* (want) as *bekku* (cat) → Head Cook assumes you're smuggling a kitten, spawning **"The Sleeper Stowaway"** rumor! Calling Ajji *"machaa"* → she dubs you *"City-Rascal"* until you out-tease Card Squad.
   - Botched slips stay pinned as hilarious **Gossip Badges** (*"Sleeper Cat-Smuggler"*) that NPCs remember tomorrow.
3. **Jugaad Rhyme Clashes & 0ms *Wah-Wah!* Chorus (No Copyright Risk):**
   - 100% original regional *adda* couplets & folk-train hooks (zero verbatim Bollywood lyrics).
   - Land an un-hinted rhyme/register mid-standoff → **pre-warmed 0ms / ₹0 multi-voice *wah-wah!* bogie chorus** erupts!
   - **Mic-Rage Guardrail:** Instant typed Romanized fallback + cheeky *jugaad* bluff always available.
4. **Day-10 Retention Engine (Zero Panic Timers, Zero Hollow Streaks):**
   - Station halts shift available *i+1* idioms & rumors organically (opportunity shifts, **never** panic clocks).
   - **Cliffhanger Telegrams** at Junction Halts (*"TTE pocketed Card Squad's pass — crack Pantry's code before Mysuru!"*).
5. **Pan-India *Apna-Rishta* Soul Across Corridors:**
   - South (*Ajji/Anna/Cheta*, steel *tiffin*, *kaapi*), East (*Dada/Didi*, *adda*, *jhalmuri*), West (*Kaka/Bhau/Ben*, *vada-pav*, bazaar *jugaad*), North (*Paaji/Bebe/Ji*, *kulhad* chai, *shayarana* banter).

---

## 3. Real-Time Sarvam Architecture & Session Credit Budget

| Layer | Sarvam Product | Job (Unplug it → game breaks) | ~10-Min Cost |
|---|---|---|---:|
| Client state | ₹0 local | Logbook hypotheses, hint-stripping, Gossip Graph, pre-warmed *wah-wah!* chorus | ₹0.00 |
| Ears | `saaras:v4` WS (`codemix`, `fast`, ≤50 keyterms) | Word-by-word fog clear while speaking + hesitation timing for bluffs | ~₹0.98 (2 min) |
| Instant Referee | `sarvam-prism` `/v2/systemone` (~400ms) | ONE call scores *Apna* register, Rhyme-Hook & `bēku/bekku` slips | ~₹0.05 |
| Brain & Subplots | `sarvam-105b-conversations` SSE (~500ms TTFT) | Streams 2-sentence *Hades* subplots (drops per-turn Mayura!) | ~₹0.15 (cached) |
| Voices | `bulbul:v4-flash` (263 verified voices, `dict_id`) | Distinct character voices + pre-warmed cheers/cries | ~₹3.20 |
| Emotional Peak | `ivc` Native Twin | Cross-lingual clone fires **only** on *Apna* breakthroughs | ~₹0.30 |
| **Total** | | **~₹4.70 per 10-min live session** (20+ full sessions inside ₹100!) | **~₹4.70** |

---

## 4. Exact Real Playthrough Bug Ledger (Fix First — Observed at `1440×900`)

From live browser playthrough `05f4a979` (screenshots verified in conversation):

| Severity | Observed Bug | Fix |
|---|---|---|
| **P0** | Top navbar overflows right past `Hitboxes` at `1440×900` (`Sound`, `Skills`, `Heritage`, `Twin`, `Express` clipped offscreen) | Compact rail padding/font + collapse labels smoothly at `<= 1440px` |
| **P0** | Bottom `Overheard` Phrase Lens buttons (`✂ Clip`, `[E] Talk & Learn`) overlap Kannada text & transliteration | Proper CSS grid (`main` \| `fog` \| `actions`) with `min-width: 0` & zero negative/absolute overlap |
| **P0** | Landing page `BOARD THE KAVERI EXPRESS` sits below the fold at `900px`; `Thiruvananthapuram` clips card edge | Tighter vertical spacing on departure board + `overflow-wrap: anywhere` |
| **P1** | All 4 mini-games spoil Kannada answers in English (`TARGET: GREET` ↔ `GREET` badge; Tiffin unblurs English dish name & shows `₹30` on homemade food; Chai Rush labels `Bargain (-₹10!)`) | Hide English labels/badges on active choice cards until guessed/hovered; remove `₹` from Ajji's homemade tiffin! |
| **P1** | TTE Gate 1 mixes `POLITE` (*"open the window"*) with `GREET`, accepts `POLITE` as Gate 1 pass; Gates 2–3 print exact target Kannada in the prompt; clipboard auto-closes before player sees all 3 stamps | Strict `gate` prompt framing (never echo answer script verbatim!), pause 1.2s showing all 3 vermilion stamps before victory modal |
| **P1** | TTE opens Live Sarvam Chat saying passenger line *"Excuse me, where is my seat?"*; `Tolly Cinema Buff` shows Telugu script on Kannada route | Add TTE-specific officer opener lines; route-match ambient bubble language on `Tolly Cinema Buff` |
| **P2** | Objective pill overlaps berth-1 speech bubble; no `← Play Game` tab inside Live Chat; horizontal scrollbar in TTE modal | Offset north-bay bubbles cleanly below top pill; add `← Play Game` button in drawer header |

---

## 5. Exact Next Build Cut (Prioritized, Zero Scope Creep)

1. **Polish Pass (1 fast wave):** Kill all 8 real `1440×900` playthrough bugs above so the current build looks & plays razor-sharp!
2. **Apna Express MVP (3 focused items from Step 18/18 gavel):**
   - **Zero-Spoiler Logbook** (editable guesses, hint-stripping on use #2, retroactive epiphany snap!)
   - ***Hades* Gossip Graph & Bungle-to-Subplot Engine** (Gossip Badges + pre-warmed 0ms *wah-wah!* chorus!)
   - **Jugaad Rhyme Clashes** (original regional couplets scored by single-call `sarvam-prism` Register/Hook/Slip + instant typed fallback!)
