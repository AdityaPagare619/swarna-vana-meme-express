# SWARNA EXPRESS — Demo Video Production Plan
### 75-second main cut (16:9) + 30-second reel cut (9:16) · MAX_Blade energy × Sarvam cinema

> **One-line promise:** Duolingo lasted one week. This train taught me Kannada.
> **Tagline / end card:** Don't study a language. Travel in it.
> **Play link (CTA, last 3s only):** https://swarna-express.vercel.app/ *(verify live domain before export — see QC §11)*
> **Voiceover:** generated with Sarvam Bulbul itself — disclose on end card: "Voiceover generated with Bulbul · NPCs live on Sarvam-105B"

---

## 1. Research receipts — what we copied, what we rejected

### 1.1 Watched visually (intro-only, 8 videos / 4 creators)
| Creator | Videos | Grammar extracted |
|---|---|---|
| **MAX_Blade** (benchmark) | Mario first-person Opus 5.6 · Zelda GPT-6.3 Astra · 30h/7B tokens Opus 5.6 | Frame 1 = finished gameplay, no logo/"hey guys", voice mid-claim. Formula: **[huge number] + [beloved genre] + [personal constraint] + [twist]** in <20s. "Stay to the end" tease + sponsor tease inside 60s. Voice loud/fast ~180–200 wpm, pitch up on numbers, superlatives, zero dead air. Cut every 2–4s, gameplay ↔ facecam, PiP rounded corner, designed lower-thirds/key art, candy saturation vs dark branded set. |
| Brendan Jowett | Opus vs Astra · $15,000 game | Escalation ladder hook (10 min → 100h → $14k in 25s) = brilliant. Then energy dies listing tools/slides at 30–60s = **reject**. |
| Turkish comparison | Opus vs Astra same game | Context-first hook ("people on Twitter…") weaker than result-first. Auto-dub kills energy → **original voice matters**. Split-screen scoreboard graphics strong. |
| Sarvam demos | Hari Pavan Bulbul-vs-Bharat (1:10) · Kirdaar puppet theatre (2:02) | Cinematic opposite: mystery hook in 8s, **burned bold captions**, magic moment BEFORE naming any model, poetic number-stack ending ("10 languages. 5 tools. 1 question."). Slow trailer voice works for 1–2 min demo films. |

**Synthesis for Swarna:** MAX hook/pacing/voice energy + Kirdaar captions/magic-before-models + Hari number-stack ending. Personal constraint = Amit can't understand his own Nani. Twist = words are keys that open a living train.

### 1.2 Motion-design / production prompt research (web)
- **Kinetic type:** if text must be spelled correctly, it does NOT go through a video model — clean plate + post, or render still then animate protecting the type. 1–4 words, big (20–40% frame height), static placement, solid colour, contrast first. Type is a performer: enters on a beat, holds, exits. ([socialtoprompt](https://socialtoprompt.com/blogs/kinetic-typography-text-prompts))
- **Reading budget:** ~3.5 words/sec comfortable, min hold = words ÷ 3.5, floor 0.8s, +0.3s for unfamiliar names/numbers; entrance/exit extra. Animate to serve the read, never decorate. ([kinetic-typography skill](https://github.com/skillmedev/skills/blob/HEAD/skills/kinetic-typography/SKILL.md))
- **Safe areas:** 16:9 titles inside 80% title-safe (192px inset @1080p); 9:16 captions inside central 60% (25% clear top, 20% clear bottom, avoid right button strip). Hold formula: words/3 + 1.0s. ([fontaesthetics](https://fontaesthetics.com/video-typography-visual-brand/))
- **Motion-graphic prompt formula:** [Format+length] + [exact text in quotes] + [typography] + [colours hex] + [background] + [one movement with timing] + [ending hold] + [what NOT to do]. One main movement per clip. ([theauraprompt](https://theauraprompt.com/blog/2026/12/09/motion-graphic-ai-video-prompt/))
- **Edit in layers:** colour → clean audio → captions → punch zooms → music. Burn captions AFTER zoom so text doesn't grow. ([cutroom](https://cutroom.so/guides/raw-vs-edited-talking-head-layers))
- **Music ducking:** carve EQ pocket at ~1.5kHz (−3…−5dB) + gentle sidechain dip 2–6dB, never to silence; `amix normalize=0` always; SFX bypass duck. ([chatmonteur](https://github.com/artcog/chatmonteur/blob/HEAD/skills/references/final-render-and-audio.md))
- **Bulbul v4 Flash:** `bulbul:v4-flash`, 200+ personas `<name>_<lang>_<style>` (enhi = English+Hindi codemix, styles incl. ads/narration), pace 0.5–2.0, pitch −0.5–0.5, temperature 0.01–1.0 (default 0.6), 48kHz wav on REST, pronunciation dict for brand names. Pace 1.1–1.2 = brisk/news energy. ([docs.sarvam.ai](https://docs.sarvam.ai/api/api-guides-tutorials/models/bulbul) · [best practices](https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/best-practices))

### 1.3 Length decision
No official Sarvam demo length (demo = leaderboard points; judging ~90% judge / 10% leaderboard). Peer demos 42s–2:06. **75s main + 30s reel.** Judges explore 2–5 min — 75s is complete, never padded.

---

## 2. Assets inventory (existing recordings — nothing re-recorded unless noted)

| Asset | Path | Dur. | Use |
|---|---|---|---|
| Intro film (Aditya's) | `public/opening_seq/intro-film.mp4` (+poster) | 75s | Flashes only: childhood, voicemail waveform, Vanu, sunrise title |
| Session 1 board→chat→gate | `~/workspace/your_files/gameplay-clips/session1-board-chat-gate.mp4` | 74.1s | **Core uncut play** 8–35s (mistake → deepa → kitaki reuse → stamps) |
| Session 2 relay quest | `…/session2-relay-quest.mp4` | 63.4s | Relay payoff 35–50s ("It landed") |
| Session 3 haggle/duel/stamps | `…/session3-haggle-duel-stamps.mp4` | 70.6s | Haggle discount + domino + achievements 50–60s |
| Raw clips v2 (12) | `~/workspace/your_files/swarna-vana-raw-gameplay-clips-v2.zip` | 8–40s ea | Bogies montage, Khidki, Adda, Diary, homepage routes B-roll |
| Opening song | `public/opening_seq/opening_remix.mp3` | 53s | Music bed (ducked), swell at finale |
| UI assets | `public/images/ui/*.webp`, Vanu sprites | — | Stamp/seal/lower-third plates, end card |

**Honest limits:** sessions = local build, scripted/offline NPC mode, radio audio muxed in post (headless capture silent). If a live-105B NPC voice moment is claimed on screen, re-record that one beat on the live site or label honestly. Never fake a live badge.

---

## 3. The 75-second structure (second-by-second)

Cut rhythm: **1.2–2.5s cuts 0–8s → 3–4s cuts in play core (let it breathe, real) → 1.5s montage 55–65s → hold finale.** Pattern interrupt every 6–10s (stamp slam / zoom punch / silence / text slam). Captions burned, 3–5 words/line, max 2 lines.

| Time | Visual (source) | VO (Bulbul) / diegetic | Motion / SFX |
|---|---|---|---|
| 0.0–1.5 | **Deepa gate lights dark coach** (S1 gate moment, punch-in 115%) | "Duolingo lasted one week." | Cold open mid-action. Stamp-slam SFX + brass flash. Caption slam. |
| 1.5–3.0 | Stamp earned close-up (S1/S3) | "This train taught me Kannada." | Zoom punch on stamp, whoosh. Title lower-third: SWARNA EXPRESS |
| 3.0–5.0 | Intro film: child Amit + Nani (flash) | "I'm Amit. I couldn't understand my own Nani." | Warm grade, film grain off, page-turn SFX |
| 5.0–8.0 | Voicemail waveform grey (film) → boarding train (S1) | "Her voicemail. Forty-seven seconds. A language I never learned." | Waveform pulses; train horn + track clack enter |
| 8.0–14.0 | **Real play:** walk bogie, Vanu above head (S1) | "So I boarded a train where every word… is a key." | Lower-third: VANU · your AI companion. Natural audio up. |
| 14.0–22.0 | NPC chat: hear unknown word, guess (S1) | *(sparse — let NPC voice shine)* "Hear it. Guess it." | Caption the Kannada word big, romanisation under. Duck VO. |
| 22.0–30.0 | Mistake ("light please") → NPC reacts → try `deepa` | "Get it wrong. Try again." | Comic record-scratch on mistake (0.3s silence), then success sting |
| 30.0–35.0 | Gate opens, coach lights, stamp | "And the train… opens." | Stamp slam #2, light bloom, music swell |
| 35.0–43.0 | Relay: listen Chinnu unsaid sentence (S2) | "Every passenger carries one unsaid thing." | Envelope lower-third; heartbeat-soft bed |
| 43.0–50.0 | Deliver to Basavaraju uncle → "It landed" (S2) | "Carry it across coaches. In their language. In the right tone." | Tone-misfire beat if present; payoff hold 1s, diary stamp |
| 50.0–55.0 | Chai haggle correct line → ₹10 off + XP (S3) | "Words become discounts. Doors. Friendships." | ₹ counter tick-up graphic, chai steam whoosh |
| 55.0–62.0 | **Bogies montage** A1/B2/S2/PC/HALT + Khidki + Adda (clips v2 #04/#08/#09) | "Ten languages. One living train." | Cuts on beat (120 BPM feel), language ribbons lower-third |
| 62.0–68.0 | Domino mastered + duel reuse + achievements (S3) | "Sarvam-105B runs this train. Bulbul speaks. Saaras listens." | Stack chips animate in one-by-one (105B / Bulbul / Saaras / Mayura / Prism) |
| 68.0–72.0 | Sunrise finale, waveform grey→gold (film) | "Don't study a language." *(pause)* | Music swell, grade golden, captions big |
| 72.0–75.0 | **End card:** logo, URL, QR, Bulbul disclosure | "Travel in it. Swarna Express." | Hold full 3s. No motion except Vanu bob. CTA only here. |

**30s reel cut (9:16):** 0–3 hook deepa · 3–8 Nani/voicemail · 8–20 mistake→deepa→gate · 20–26 relay "It landed" · 26–30 end card. Same VO lines 1,2,5,9,13,14.

---

## 4. Bulbul VO script (~220 words, energetic)

Delivery: MAX energy, warm — fast, amazed, short sentences, stakes first, no "hello friends". Pitch up on numbers/twist words. Generate **per-beat clips** for edit sync, not one take.

> Duolingo lasted one week. This train taught me Kannada. I'm Amit. I couldn't understand my own Nani. Her voicemail — forty-seven seconds — in a language I never learned. So I boarded a train where every word is a key. Hear it. Guess it. Get it wrong. Try again. And the train… opens. Every passenger here carries one unsaid thing. Carry it across coaches — in their language, in the right tone — and watch it land. Words become discounts. Doors. Friendships. Ten languages. One living train. Sarvam-105B runs this train. Bulbul speaks. Saaras listens. This isn't a chatbot with flashcards. It's a journey that talks back. Don't study a language. Travel in it. Swarna Express.

*(~118 spoken words at brisk pace ≈ 45–55s of VO, leaving diegetic NPC/game audio room — intentional. If a fuller read is wanted, add the bracket lines in §3; do not pad past 75s.)*

**Generation settings:**
```json
{
  "model": "bulbul:v4-flash",
  "speaker": "shubh_enhi_ads",
  "pace": 1.12, "pitch": 0.08, "loudness": 1.0, "temperature": 0.7,
  "speech_sample_rate": 48000, "output_audio_codec": "wav",
  "enable_preprocessing": true
}
```
- Audition 3 personas (`*_enhi_ads`, `*_en_narration`, one female `*_enhi_*`) on line 1 only; pick by energy, lock for all beats.
- Pronunciation dict for: Swarna, Kannada, deepa, Sarvam, Bulbul, Saaras, Nani, Vanu.
- Per-beat files `vo_01.wav … vo_14.wav`, 0.15s handles, loudness-match before edit.
- NPC/game voices stay audible under VO (duck VO −2dB during NPC line, or pause VO — §3 already sparse there).

---

## 5. Motion design system (brand-locked)

**Palette:** cream `#FFF6E5` · navy `#14213D` · brass `#C9A227` · vermilion `#E4572E` · teal `#17877B`. Warm golden grade: saturation +12%, highlights warm, blacks lifted slightly (never crushed — game art must read).
**Type:** bold condensed sans for slams (cream on navy plate), clean sans captions white with navy plate @85% opacity, brass rule under lower-thirds. Caption hold per §1.2 formula; 3–5 words/line.
**Components:**
1. **Caption slam** — word/line scales 92%→100% in 6 frames, holds, hard cut out. Keyword in brass/vermilion.
2. **Lower-third** — navy bar slides from left 10 frames, brass edge, name + role (VANU · AI companion / CHINNU · carries an unsaid sentence). Hold ≥2.5s.
3. **Stamp slam** — seal scales 160%→100% in 8 frames with 2-frame shake + ink spread, stamp SFX, slight rotation −4°. Only on real earned stamps.
4. **Zoom punch** — 100%→115% instant cut (not slow zoom) on key word/stamp; burn captions after.
5. **Stack chips** — model names chip-in one per beat 62–68s, never a wall of logos.
6. **Transitions** — hard cuts on beat default; page-turn wipe only film↔game; match-cut waveform grey→gold finale. No dissolves except 68s sunrise (12 frames).
7. **End card** — cream plate, navy type, brass double-frame + corner ornaments (match in-game design system), QR to play link, disclosure line small.
**SFX:** stamp thud, page turn, train clack/horn (diegetic), whoosh on punches, success sting (tanpura-ish), record-scratch mistake. SFX bypass music duck.
**Music:** opening remix bed, EQ pocket 1.5kHz −4dB, sidechain dip 2–6dB under VO, swell 30–35s + 68–75s, cuts on accents. Voice −14 LUFS integrated, true peak −1 dBTP.

---

## 6. Edit prompts — AI tools (copy-paste)

**Master motion-graphic prompt (any AI video/motion tool):**
```
75-second 16:9 game demo edit. Exact on-screen text only from supplied caption list, bold condensed sans-serif, cream #FFF6E5 on navy #14213D plates, brass #C9A227 accents, vermilion #E4572E stamps. One movement per graphic: caption slams scale 92% to 100% in 6 frames then hold; lower-thirds slide from left in 10 frames; stamps slam 160% to 100% with shake. Hard cuts on musical beats, zoom punch 115% on stamps. Warm golden grade, saturation +12%. End card holds still final 3 seconds. No extra text, no gibberish, no logo animation, no dissolves except sunrise.
```
**Per-component prompts:** use §5 specs verbatim + formula: `[format+length] + [exact text in quotes] + [typography] + [hex colours] + [background] + [one movement+timing] + [ending hold] + [NOT list]`.
**After Effects / Premiere instruction block:**
```
Build comps: CAPTION_SLAM, LOWER_THIRD, STAMP_SLAM, STACK_CHIP, END_CARD at 1920x1080 30fps.
Easy-ease entrances 6-10 frames, holds per reading budget (words/3.5, min 0.8s).
Grade: Lumetri warm, saturation +12, highlights +warm, blacks +8 lift. Captions burned last.
Audio: VO -14 LUFS, music sidechain duck 2-6dB, EQ pocket 1.5kHz -4dB on music bus, SFX unducked.
Export H.264 1080p30, 16Mbps, AAC 320k. 9:16 version: reframe centre, captions in central 60% safe zone.
```

## 7. ffmpeg equivalents (tested patterns, adapt paths)
```bash
# Trim beat (frame-accurate)
ffmpeg -ss 12.0 -t 3.0 -i session1.mp4 -c:v libx264 -crf 18 -c:a aac beat.mp4
# Zoom punch 115% between t=2..4, captions burned AFTER zoom
ffmpeg -i beat.mp4 -vf "scale=w='if(between(t,2,4),2208,1920)':h='if(between(t,2,4),1242,1080)':eval=frame,crop=1920:1080,setsar=1,subtitles=caps.srt:force_style='Fontsize=16,Bold=1,Alignment=2,MarginV=60'" -c:a copy punched.mp4
# Warm grade
ffmpeg -i in.mp4 -vf "eq=saturation=1.12:contrast=1.03:brightness=0.01,colorbalance=rs=0.06:gs=0.02:bs=-0.04" -c:a copy graded.mp4
# Music duck under VO (gentle sidechain + EQ pocket)
ffmpeg -i vo_mix.wav -i music.mp3 -filter_complex "[1:a]equalizer=f=1500:t=q:w=1.2:g=-4[m];[0:a]asplit=2[voice][key];[m][key]sidechaincompress=threshold=0.05:ratio=2:attack=20:release=700[ducked];[voice][ducked]amix=inputs=2:duration=first:normalize=0[a]" -map "[a]" mix.wav
# Loudness final
ffmpeg -i mix.wav -af loudnorm=I=-14:TP=-1:LRA=11 final.wav
# 9:16 centre reframe (blur-pad alternative in QC if action clipped)
ffmpeg -i main.mp4 -vf "crop=ih*9/16:ih,scale=1080:1920" -c:a copy reel.mp4
# Concat beats
ffmpeg -f concat -safe 0 -i list.txt -c copy joined.mp4
```

## 8. Captions (burned, muted-first)
Full SRT authored from §3 VO + NPC lines; 3–5 words/line, keyword brass. Kannada words shown native script + romanisation (ದೀಪ · deepa = lamp). Check every caption against reading budget; judges watch muted — captions carry the story alone.

## 9. Export specs
| Version | Spec |
|---|---|
| Main 16:9 | 1920×1080, 30fps, H.264 High, 16 Mbps VBR, AAC 320k, −14 LUFS, captions burned |
| Reel 9:16 | 1080×1920, same audio, captions central-60% safe, hook text top-third |
| Thumbnail | Deepa gate lit frame + "DUOLINGO LASTED 1 WEEK" 4 words max, cream/navy |
| Archive | ProRes/CRF16 master + project + VO wavs + SRT |

## 10. Production order
1. Lock VO persona (line-1 audition) → generate per-beat VO. 2. Paper edit beats from sessions (timecodes logged). 3. Assemble silent cut to VO. 4. Motion components. 5. Grade. 6. Captions burn. 7. Music/SFX/duck/loudness. 8. 9:16 reframe. 9. QC §11. 10. Upload + end-card disclosure + description with play link, stack, credits.

## 11. QC checklist (all must pass)
- [ ] First frame = gameplay/result, hook claim by 3s, no logo open
- [ ] Every caption readable muted, hold ≥ words/3.5, no gibberish, spelling locked (Swarna Express)
- [ ] Stamps only where actually earned; live claims honest (scripted vs live labelled)
- [ ] VO intelligible over music on phone speaker; −14 LUFS, no clipping
- [ ] URL on end card verified live that day; QR scans to it
- [ ] 75.0s ±1s main, 30s reel; end card holds 3s
- [ ] 9:16: nothing essential in top 25% / bottom 20% / right strip
- [ ] Bulbul disclosure present; song/asset rights ours
- [ ] Watch once muted, once audio-only, once on phone — story survives all three

## 12. Risks / honest notes
Sessions are scripted-mode recordings — demo must not imply every NPC line shown was live-generated. X/Twitter research was blocked (403); grammar is YouTube-verified. MAX_Blade numbers/claims are his marketing, we copy grammar not claims. Our numbers must be real: 10 languages / 12904 / 47-second voicemail only if true in build.
