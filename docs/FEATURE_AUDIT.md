# Feature Audit — Lane F (read-only audit, 27 Dec 2026)

- **Code snapshot audited:** `cedd2de` (HEAD at audit time; other lanes were
  committing during the audit — `2dd4b88 → 0bb37ea → c06f908 → 151e3ac →
  2b52d67 → cedd2de`. Line numbers below are at `cedd2de` and will drift.)
- **Original baseline:** `163335b` (Golden Journey). Diff `163335b..cedd2de`
  is mostly additive: cold open, diary, relay player/engine, phrase ladder,
  purity guard, BGM gate, preload, BYOK-live fix, bottom status bar. Key
  removals vs original: the BYOK boarding wall (`openByokGate(true)` on boot /
  on board / on 401) was deleted — boarding and scripted play are now keyless.
- **Test deploy fetched:** https://swarna-adhuri-test.vercel.app/
  - `GET /` → 200, bundle `/assets/index-tSO51cPH.js` + `index-DiI7jgFW.css`.
  - That bundle is **behind HEAD**: it contains no `dep-voicemail-btn`,
    no `cold-open-overlay`, no `sve-live-status`, no `sve_song_muted_v1`
    (BGM gate), and `GET /api/turn` returns no `byokKeyPresent`/`liveVia`
    fields. Its first screen (text fetch) is the Adhuri cold open
    ("Nani's last voicemail… Ninety seconds. One sentence to carry."), i.e.
    the pre-`c06f908` boot. **Homepage-first, mute-gate, preload and
    BYOK-live fixes are therefore code-only until redeployed.**
  - `GET /api/turn` → 200 `{mode:"mock", live:false, hasServerKey:false,
    requireKey:false, adapterLoaded:true, caps:{session:25,daily:100}}`.
    The test deploy runs **mock/seed, no server key, key not required**.
  - HEAD probes 200: JS/CSS bundle, `/opening_seq/opening_remix.mp3`,
    `/opening_seq/hero.jpg`, `/opening_seq/morph_hero_outro.mp4`,
    `/images/opening_hero.jpg`, `/khidki/kn.jpg`, `/sprites/ajji_seated.png`,
    `/audio/radio/hi.mp3`, `/audio/radio/kn.mp3`.
    `/images/adhuri/onboarding-hero.jpg` → **404 on deploy** (asset landed in
    `0bb37ea`, not deployed; also check nothing references it before use).
  - `POST /api/turn` was **not completed**: the approval for that probe timed
    out in this environment, so no POST evidence exists either way. It is
    marked *unproven*, not broken. A re-probe needs approval / a live browser.
- **Local checks run:** `npx tsc --noEmit` clean; `npx vitest run` →
  19 files, **464 passed, 2 skipped**. Caveat: there is no DOM/browser test
  environment (no jsdom/happy-dom/playwright); several suites (e.g.
  `tests/homepage-first.test.ts`) assert on source strings. Green tests prove
  logic/wiring text, **not** rendered behaviour.
- **Method limit:** this auditor cannot operate a live browser. Every row is
  tagged **[code]**, **[fetch]**, **[test]** or **[live-browser needed]**.
  "Working" below means code+fetch/test evidence; anything needing clicks,
  audio output, mic, canvas rendering or a real Sarvam key is *unproven*
  until a live-browser pass (and, for live AI, a BYOK key) proves it.

Status key: **working** = evidence it functions as wired · **broken** =
evidence of a defect/gap · **unproven** = plausible wiring, no runtime proof.

## Audit table

| Feature | Status | Evidence |
|---|---|---|
| Homepage (departure board as landing) | **broken on deploy / working in code, unproven live** | Code: boot `showOpeningStory()` `src/main.ts:2996`, film exit → `showDeparture()` `src/main.ts:1522-1538`, board + voicemail/relay/diary/story/key buttons `src/main.ts:1546-1554` **[code][test: homepage-first]**. Deploy bundle has no `dep-voicemail-btn` and boots to cold open **[fetch]** — redeploy required. Render/layout/clicks **[live-browser needed]**. |
| Intro film (53s opening cutscene) | **unproven** (minor defect noted) | `renderOpeningCutscene` `src/ui/openingCutscene.ts:286`, manual Play stamp (no autoplay), Skip `openingCutscene.ts:354,865`, Esc exits to board; assets `/opening_seq/opening_remix.mp3` + morph mp4s 200 on deploy **[fetch]**. Defect: `onEnded` `openingCutscene.ts:855` stops at end frame, does **not** auto-advance to homepage. Playback sync/audio **[live-browser needed]**. On deploy it is not the first screen **[fetch]**. |
| Cold-open onboarding (Nani voicemail, ~90s) | **unproven** | Overlay from homepage, Skip/Esc returns to board: `showColdOpenOverlay` `src/main.ts:2945`, skip UI `src/ui/coldOpen.ts:424,737`; completion boards chosen route `src/main.ts:2966-2973` **[code][test: coldopen 17]**. Full 6-page click-through + diary-entry persistence **[live-browser needed]**. |
| Route select (10 routes + native tongue) | **working [code], unproven live** | 10 packs aggregated flagship-first `src/content/index.ts:20-42`; board select/dblclick/board + tongue select `src/ui/panels.ts:351,415-420,481-500`; boarding is keyless (original `163335b` BYOK wall removed) `src/main.ts:1554-1570` **[code]**. Boarding each route, audition-voice button **[live-browser needed]**. |
| Coaches (A1/B2/S2/D1/PC/PLATFORM, walk + jump) | **unproven** | Coach defs `src/game/topdownLayout.ts:76`, `jumpToCoach` `src/game/topdownEngine.ts:367`, minimap jump buttons + coach pill `src/main.ts:1613-1668,1381-1416`, canvas engine start `src/main.ts:1988-2015` **[code]**. Walking, collision, NPC proximity, platform halt countdown rendering **[live-browser needed]** — canvas has zero automated coverage. |
| NPC chat (domino/type/voice turn) | **unproven** (mock on deploy) | `handleNpcInteract` `src/main.ts:1321` → dialogue or mini-game; `runNpcTurn` POSTs turn `src/main.ts:2187-2285`; seed/mock reply path `server/orchestrator.ts:1511-1540` (`handleTurn`, source `mock`); deploy health `mode:mock, live:false` **[fetch]**. POST turn not probed (approval timed out) and no click-through — reply rendering, history, stamps **[live-browser needed]**. Live 105B chat needs BYOK key + redeploy (see BYOK row). |
| NPC voice (Bulbul TTS, proximity, chatter) | **unproven; silent-by-design in mock** | `speakForNpc` `src/main.ts:746-773` (proximity engine → Web-Speech fallback `src/main.ts:365-384`); speak endpoint `server/orchestrator.ts` `speakText` returns **no audioUrl in mock**; dialogue auto-plays `j.audioUrl` if present `src/main.ts:2279`. Deploy is mock/no-key **[fetch]**, so no Bulbul voice there without BYOK. Audible output, proximity mix, mic→transcribe (`src/main.ts:2610-2740`, `kind:'transcribe'`) **[live-browser + mic + key needed]**. |
| Khidki (musical window, 6 songs) | **unproven** | `openKhidkiWindow` `src/main.ts:1236`, `renderKhidkiWindow` `src/ui/khidkiWindow.ts:61`; 6 songs mr/pa/bn/ta/kn/hi with `/audio/radio/*.mp3` `src/content/khidkiSongs.ts:78-682`, 5 panoramas + hero.jpg for Hindi `khidkiSongs.ts:682`; radio mp3 + khidki jpg 200 on deploy **[fetch]**. Explain/verse call `/api/turn` kinds `khidkiWindow.ts:329,463` (mock seed answers keyless). Song playback, lyric tiers, XP unlock **[live-browser needed]**. |
| Chai wala haggle (Chai Rush) | **working [code], unproven live** | `renderChaiRushGame` `src/ui/miniGames.ts:1624` (order → haggle lines → discount → `onComplete{won,saved,total}`); wired to stamp 1 + negotiate act `src/main.ts:918-935`; F-key flag `flagHawker` `src/main.ts:2512` **[code][test: gameplay-v3]**. Play-through, price tally UI **[live-browser needed]**. |
| Dominoes (phrase choices) | **working [code], unproven live** | Domino grid + hint levels `src/ui/dialogue.ts:1018-1110`, click → `onChoose` `dialogue.ts:1208-1211` → `handleTurn(chosen.native,'domino')` `src/main.ts:2459-2465`; keys 1-4 `src/ui/access.ts:265-268` **[code]**. Note dominoes are phrase cards, not a domino game. Tap/keyboard flow in a real dialogue **[live-browser needed]**. |
| Mini-games (card duel, tiffin, TTE check, + Adda/Rhyme/Chai Quiz) | **working [code], unproven live** | Renderers `src/ui/miniGames.ts:1029,1226,1425,1624`; dispatch + rewards/stamps `openMiniGame` `src/main.ts:850-952`; Adda/Rhyme/Chai-Quiz wired `src/main.ts:1002,1185,579` **[code][test: gameplay-v3 59]**. Win/lose paths, overlay pause/resume **[live-browser needed]**. Objective "Go →" focuses NPC then opens game `src/main.ts:340-346` — if focus fails it only toasts. |
| Diary (Nana's diary) | **broken (partially wired)** | Renderer is complete `renderDiary` `src/ui/diary.ts:739` **[test: diary 22]**, but the only production feed is `openDiaryOverlay` `src/main.ts:2933-2943`: `emptyDiaryData` + optional first-proof + relay ledger from localStorage. **Stamps, can-dos, phrases, remembered facts and adhuri baatein are never populated from game state** — those pages always show empty/generic previews. First-proof `lang` is hard-coded `'mr-IN'` and `withWhom:'the chai wallah'` `src/main.ts:2939` regardless of route. Ledger entries written by relay `src/main.ts:2892-2905` are cast straight into `data.ledger` with no shape validation. |
| Relay (Adhuri Baat) | **working [code] for Kannada only, unproven live** | Player phases Listen→Learn→Carry→Return→Payoff `src/ui/relayPlayer.ts:489,499`; 3 authored Kannada relays `src/content/relays.ts:234,418,…`; entry points homepage + HUD `src/main.ts:1548,2022`; ledger + adhuri persistence `src/main.ts:2892-2909` **[code][test: relays 81 + relay-player 18]**. Non-Kannada routes are force-boarded to Kannada with a 600ms timer `src/main.ts:2876-2883` — no relays exist for the other 9 routes. Full carry/return play-through **[live-browser needed]**. |
| Music (Train FM radio, 6 stations) | **unproven** | `TrainRadio` `src/audio/radio.ts:62`, stations `radio.ts:29`, files `public/audio/radio/{hi,mr,pa,kn,ta,bn}.mp3` present, hi/kn 200 on deploy **[fetch]**; auto-start on boarding `src/main.ts:1766`, station/volume/mute popover `src/main.ts:1708-1772` **[code]**. Autoplay-policy behaviour (start before user gesture on that screen), audible playback, ducking under speech **[live-browser needed]**. |
| Mute (song / voices / soundscape) | **broken (partial)** | Song mute now shared+persisted via BGM gate binding radio+Khidki `src/audio/bgmGate.ts`, `src/ui/khidkiWindow.ts:685-798`, `src/audio/radio.ts:125-143` **[code][test: bgm-gate 14]** — but **not in deploy bundle** **[fetch]**. Gaps in code: (1) Voices-off still speaks — `speakForNpc` falls through to `fallbackSpeechSynth` when `voicesOn` is false `src/main.ts:762-772`; (2) dialogue reply audio auto-plays via `playAudio` with no mute check `src/main.ts:1428-1443,2279`; (3) intro-film audio ignores the song gate entirely `openingCutscene.ts:313-316`; (4) soundscape toggle state `soundOn` starts false every load `src/main.ts:158,1826-1842` while persisted mute lives in `src/audio/soundscape.ts:65,136-139` — button label can disagree with actual state. |
| BYOK key flow | **broken on deploy; fixed in code, unproven live** | Modal validate → `kind:'validate_key'` `src/ui/byok.ts:97,255-258`, key in session/local storage, `X-Sarvam-Api-Key` header `byok.ts:30-64`; server: BYOK header enables live when no server key `api/turn.ts:142-156`, require-key 401 `api/turn.ts:227-228` **[code][test: live-byok 9]**. Deploy predates this: health shows `mock/requireKey:false/no server key` and no `byokKeyPresent` **[fetch]**, so on the current test deploy a validated key still gets seed replies/no voice (the exact bug `cedd2de` describes). End-to-end with a real key **[live-browser + key needed]** — not tested here, no keys used. |
| Status HUD (mode pill, objective, coach, bottom status bar) | **unproven; absent on deploy** | In-game HUD markup `src/main.ts:1607-1690` (coach pill, minimap, objective pill, halt pill, lensbar), mode pill inside Tools popover `src/main.ts:1642,1353-1358`, objective single-source `src/main.ts:319-347`; new persistent bottom live-status bar `src/ui/sarvamHud.ts:201,229` auto-mounts on import `sarvamHud.ts:310` **[code]**. Deploy bundle has no `sve-live-status` **[fetch]**. Overlap of bottom bar with bottom-strip/dialogue, pill truthfulness during play **[live-browser needed]**. |
| Asset preloading (Lane B) | **broken in production build** | `wirePreload` uses `import(/* @vite-ignore */ './game/preload')` via a variable specifier `src/main.ts:2982-2993`; Vite therefore does not bundle `src/game/preload.ts`, and the built bundle contains a literal runtime `import('./game/preload')` that resolves relative to `/assets/` → 404, silently swallowed by `.catch`. Preload never runs in prod (module itself is tested: preload 15). Fix: static/dynamic literal import now that the module exists. |

## Top broken items (priority order)

1. **Test deploy is stale** — it does not contain homepage-first boot
   (`c06f908`), BGM mute gate (`151e3ac`), preload (`2b52d67`) or BYOK-live +
   status bar (`cedd2de`). Judging the current build from
   https://swarna-adhuri-test.vercel.app/ judges an older game whose first
   screen is the cold open and where BYOK cannot go live. **Redeploy before
   any verdict.**
2. **BYOK on the live test deploy cannot enable live NPC chat/voice**
   (mock mode, no server key, pre-fix API). Code fix exists at `cedd2de`;
   needs redeploy + a real-key live-browser proof.
3. **Diary is a shell over empty data** — stamps/can-dos/remembered/baatein
   never fed from game state (`src/main.ts:2933-2943`); first-proof language
   hard-coded to Marathi.
4. **Mute does not mute everything** — Voices-off still triggers speech
   synthesis; dialogue audio and intro-film audio ignore mute gates.
5. **Preload wiring is a no-op in production** (`@vite-ignore` variable
   dynamic import → runtime 404, silent).
6. **Relay exists only for Kannada** (3 relays); other routes get
   force-boarded. Diary/relay persistence is localStorage-only and
   shape-unvalidated.
7. **Intro film does not advance on end** — viewer must Skip/click out.

## What still needs live-browser proof (exact checklist)

Boot → film play/skip/Esc → homepage; board each flagship route; walk all
coaches + platform halt; talk to a domino NPC, a free-text NPC, chai wallah
(F), card squad, Ajji, TTE; mic hold-to-talk (mock + BYOK); Khidki song +
mute; radio station switch + mute persistence across reload; Voices/Sound
toggles actually silencing output; cold-open full run → diary entry; relay
full carry/return → diary ledger; BYOK paste → validate → live reply + voice
+ bottom status flips to Live; status bar overlap on mobile viewport;
objective Go→ focus behaviour. Also re-probe `POST /api/turn` (mock turn,
`speak`, `transcribe` guard) — approval for that probe timed out during
this audit, so it remains outstanding.
