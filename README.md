# 12904 · Swarna Vana: Meme Express × Akshara-Shala

> **Sarvam Year-End Hackathon — Track 04: Learn a New Skill (`#NewLearner`)**  
> **Live Demo:** https://swarna-meme-express.vercel.app *(Bring Your Own Sarvam API Key — zero keys stored server-side)*

**No flashcards. No silent streak guilt. Just get on the train.**

**Swarna Vana Express** is a 2D top-down Indian express train (`5760 px`, 5 coaches + 60s Platform Halt, 40 animated travelers) where you learn **11 Indian languages** by living the journey — opening with a **53-second Spider-Verse paper-cut musical film**, sliding open **6 regional watercolor windows (*Khidki Mode*)** with live Sarvam-powered songs & lyrics, cracking scripts letter-by-letter with **Sarvi (`क → A`)**, out-bantering **12 zero-politics regional Meme Legends** in Coach **D1**, and earning your **3 Journey Stamps** from *Stranger → Friend → Apna*.

---

## ✨ What Makes It Unforgettable

| Experience | What You Actually Do |
|---|---|
| **🎬 53s Opening Film (*Har Dibbe Mein*)** | Beat-matched 90 BPM studio trailer remix (`opening_remix.mp3`) synced to 6 painted Spider-Verse paper-cut spreads, 3 animated morph clips, 3D sketchbook page turns, live Web Audio foley (paper rustle, *Raag Yaman* chimes, train bell) & dynamic marigold particle canvas. |
| **🌌 Swarna Vana × Sarvam × Saaras Junction** | Animated twilight viaduct departure board towing **`SAARAS → 105B → BULBUL → PRISM → MAYURA`** puffing Indic smoke glyphs, 4-card mission brief, painted route cards, and a perforated boarding pass dock (`A1 → B2 → S2 → D1 → PC → HALT`). |
| **📓 Conductor's Quest Notebook (`[M]`)** | Clear **6 Main Quests** with live progress bars, **Achievements & Vinyls shelf**, and a **click-to-jump Live Train Mini-Map** marking `YOU`, `★ QUEST`, and every window seat. |
| **🪟 *Khidki Mode* — 6 Musical Windows** | Drag/scroll down the brass shutter to unveil bespoke *Ghibli × paper-cut* panoramas (`MR`, `PA`, `BN`, `TA`, `KN`, `HI`) + live weather canvas (monsoon rain, mustard pollen, twilight motes, dawn mist). Tap any lyric word mid-song for slow **Bulbul** audio + **Sarvi** decoding + **`sarvam-105b`** cultural soul; pass **Sing-Along Cloze** by pill or **`Saaras STT`** speech; ask the paired legend or generate custom 2-line *shayari*! |
| **✨ Sarvi — Akshara-Shala (`क → A`, `[K]`)** | Word-to-word breakdowns, syllable charts across **11 Indian scripts** (including Assamese `ৰ`/`ৱ`), *Shabd Forge* puzzle builder (110 puzzles), cross-script bridges, and Decode Quiz. |
| **🎪 Coach D1 · 12 Zero-Politics Meme Legends** | *Binod, Babu Bhaiya, Land Kara De, Jalebi-Fafda, Adda Dada, Systumm, Contractor Nesamani, Brahmi, Mundu Hero, Peak Bengaluru, Bihu Buddy & Chicha* — banter battles, Antakshari, Meme Dub, Tongue Twisters & cross-coach gossip badges. |
| **📻 6-Language In-Train FM Radio** | Full-length original regional tracks (`HI`, `MR`, `PA`, `KN`, `TA`, `BN`) that auto-duck smoothly whenever an NPC, Sarvi, or PA announcement speaks. |

---

## 🧠 Sarvam AI Depth Matrix (Core of Every Turn)

| Sarvam Product | Role on the Express |
|---|---|
| **`sarvam-105b-conversations`** | Powers 40 living NPC minds with memory & gossip graph, ambient multilingual coach chatter, `khidki_explain` cultural word deep-dives, and `khidki_verse` custom 2-line *shayari*. |
| **`Saaras` (STT)** | Push-to-talk (`Hold Space`) across coaches & voice answers inside **Khidki Sing-Along Cloze**, handling Hinglish, slang & regional accents over train noise. |
| **`Bulbul v4` (TTS)** | **83 distinct regional voice personas** speaking NPC replies, spatial proximity bogie chatter, tapped lyric words, and recited custom verses aloud. |
| **`Sarvam Prism`** | Fast referee judging politeness, humor, register (`respect / adda / jugaad`), and Rhyme Clash outcomes. |
| **`Mayura`** | Cross-script translation & contextual zero-spoiler glossing across 11 Indian languages. |
| **Native Twin (`IVC`)** | Optional voice clone / twin playback from the `☰ Tools` drawer with explicit user consent. |

---

## 🔐 Bring Your Own Key (Strict Privacy)
- On the public Vercel deployment (`SARVAM_REQUIRE_KEY=true`), paste your Sarvam API key via the **🔑 API Key** modal (`https://dashboard.sarvam.ai`).
- Your key stays strictly in your browser (`sessionStorage` by default), rides only in the `X-Sarvam-Api-Key` header, and is **never logged, stored, or echoed** by the server.

## 🚀 Run Locally
```bash
npm install
# Copy .env.example to .env and optionally add SARVAM_API_KEY + SARVAM_MODE=live
npm run dev
```
Open `http://127.0.0.1:5173`. Use `WASD` / Arrows to walk, `[E]` to talk, `[F]` to call the Chai Wallah, **`Hold Space`** to speak, **`[M]`** for Quests & Mini-Map, and **`[K]`** for Sarvi (`क → A`).

## 🗂️ Clean Project Structure
```text
api/turn.ts               # Serverless API & BYOK gate (Node ESM)
server/                   # Orchestrator, Sarvam adapters, gossip graph, learning engine
shared/contracts.ts       # Frozen TypeScript contracts across client & server
src/game/                 # 5760px 5-coach top-down engine, layout, renderer, atmosphere
src/ui/                   # Opening film, cosmic junction board, Khidki, Sarvi, Adda, Quest Notebook
src/audio/                # Spatial proximity voices, 6-station FM radio, mic & soundscape
src/content/              # 10 routes, 6 Khidki song packs, 12 Meme Legends, 11-script Akshara data
public/                   # Sliced sprites, opening_seq film/remix, khidki panoramas, radio MP3s
```

---

*Built with craft for `#NewLearner` — Track 04 of the Sarvam Year-End Hackathon. Zero politics. Zero copyrighted song lyrics.*
