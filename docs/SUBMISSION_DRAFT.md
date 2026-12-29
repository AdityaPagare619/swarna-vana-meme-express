# SUBMISSION DRAFT — Discord pitch (Adhuri Baat)

> Draft only — do not post until the pre-post checklist at the bottom is green.
> Pitch spine: CONCEPT_ROOM §8 judge pitch, adapted to the build as shipped
> (authored relays are Kannada-deep: Kamala ajji → Prakash, alighting at
> Mandya — not the Marathi/Nagpur sketch in the concept doc).
> Fill every `<…>` placeholder before posting; delete this header.

---

## Main post (copy-paste)

🚂 **Swarna Express — *Adhuri Baat* (The Unfinished Conversation)**
*Track 04 · Learn a New Skill*

Duolingo teaches you words. Swarna Express puts you in a sleeper berth where a grandmother needs a sentence carried to her son before Mandya, in Kannada, gently — and you're the only one who can do it. Tomorrow the chaiwala remembers whether you actually learned it. You don't finish it. He's still waiting — and Amit still can't understand his Nani's last voicemail. By 25 January, he will.

**The concept, one sentence:** Amit boards the train carrying a voicemail from his Nani that he cannot understand; every passenger is carrying one unsaid thing to someone they won't say it to directly — and Amit, the only one who can move freely between coaches and languages, must carry those sentences across, in the right language and the right tone, before their owners alight. Carrying other people's sentences is how he learns to hear hers.

**Give it five minutes:**
- **0:00–1:30 — film → homepage → voicemail, zero key, no signup.** Skippable 75s opening film, then the homepage departure board; tap the voicemail onboarding (Nani's voicemail, half-understood — it is not the first screen). Ajji hands you her sentence for the chai wallah; you carry it, carry his answer back, earn your first diary stamp. A Sarvam key is only ever optional, never a wall.
- **1:30–4:30 — 💌 Adhuri Baat, Relay 1 "The Bridge Counter"** (Kannada Kaveri route — one route deep, not eleven shallow). An 8-year-old needs the window seat asked for *properly* from a 62-year-old uncle: kinship term + softener, not "sir". Too formal goes cold, too familiar goes cheeky, English alone doesn't carry — and every misfire is a repair conversation, never a fail screen. Then you carry the reply back, bent down to a child.
- **4:30–5:00 — 📔 the diary.** Your sentences verbatim, stamps that claim only *"once, with help"*, and Day 2 / Day 7 / 25 January shown as **clearly-labelled previews** — because you get one session and we won't fake the return.

**Why Sarvam is load-bearing, not decorative:** 105B Conversations is the passengers' minds inside an authored intent graph (it performs reactions; a deterministic register/intent checker decides whether your sentence landed). Bulbul v4 Flash voices the cast — register you can hear. Saaras v4 hears codemixed, romanised speech as valid play and shows you the transcript. Mayura (`mayura:v1`) translates in live turns — reading your code-mixed line for the 105B prompt and supplying a gloss only when 105B didn't; taught glosses are authored and labelled. Prism referees tone in free conversation. Code-mixing, register, script and voice identity *are* the mechanic — no other stack lets *how Indian you sound, and to whom* be the game.

**Honest edges:** the voicemail onboarding and relays are scripted/deterministic and need no key or mic; hosted-live conversation runs on the test link (https://swarna-adhuri-test.vercel.app) under per-player caps, while the main link is scripted (mock) until its Vercel env vars (`SARVAM_API_KEY`, `SARVAM_MODE=live`, `SARVAM_REQUIRE_KEY=false`) are set and it is redeployed — or bring your own key (BYOK) for live on either link; your key stays in your browser (sessionStorage by default), sent only as a header, never stored server-side. Nothing is "mastered" in one sitting — phrases are Borrowed, then Bent, then Carried, and Kept only on a later day. An unfinished sentence becomes an *adhuri baat*: it doesn't punish you, it waits.

▶️ Play: https://swarna-meme-express.vercel.app (scripted until main env vars land) · hosted-live test link: https://swarna-adhuri-test.vercel.app
🎬 Demo (90s): <VIDEO LINK>
💻 Code: https://github.com/AdityaPagare619/swarna-vana-meme-express

*Don't study a language. Travel in it.*

---

## Short version (if the channel wants brevity)

🚂 **Swarna Express — *Adhuri Baat*** (Track 04). Duolingo teaches you words; this puts you in a sleeper berth where a grandmother needs a sentence carried to her son before Mandya, in Kannada, gently — and you're the only one who can do it. Carry other people's unsaid sentences, in the right language *and* the right tone, before they alight; that's how Amit learns to hear his Nani's last voicemail by 25 January. Zero-key film → homepage → 90-second voicemail onboarding → a complete Kannada relay → a diary that stamps only what you actually did, with Day 2/7/Jan-25 as labelled previews. Sarvam 105B minds, Bulbul voices, Saaras ears, Mayura translation, Prism referee — deterministic checker decides, model performs. ▶️ https://swarna-meme-express.vercel.app · 🎬 <VIDEO LINK> · 💻 https://github.com/AdityaPagare619/swarna-vana-meme-express

---

## Pre-post checklist (delete before posting)

- [ ] Live URL serves THIS build: skippable film → homepage first (voicemail onboarding offered there, no key wall), 💌 relay + 📔 diary reachable, Relay 1 completable end-to-end. Hosted-live claims point at the test link unless main's Vercel env vars are set + redeployed and verified. If the deploy lags the repo, push/deploy first — never post a pitch the link contradicts.
- [ ] `<VIDEO LINK>` filled; video shows the judge path (cold open → relay tone misfire + repair → diary stamp), not a feature tour.
- [ ] Repo public / README renders; hero image loads.
- [ ] Channel + format confirmed against the hackathon's submission instructions; deadline midnight IST Dec 29→30.
- [ ] No claims beyond the build: no "11 languages deep" (relays are Kannada; other routes are the wider train), no accent/pronunciation score, no "mastered", previews always called previews.
