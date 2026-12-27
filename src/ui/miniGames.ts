/**
 * Interactive Tactile Mini-Games for Swarna Vana Express
 *
 * 4 playable, zero-wall-of-text mini-games styled in archival Indian Railways
 * cream (#F6ECD9), slate-navy (#16283C), brass (#C89A3D), vermilion (#C93E16),
 * and crisp ink (#33241A) borders:
 *   1. renderCardDuelGame  — Word-Patta Card Duel (College Card Squad, S2)
 *   2. renderTteCheckGame  — Papers, Please 3-Gate TTE Checkpoint (TTE, PC)
 *   3. renderTiffinGame    — Ajji's Ear-First Tiffin Feast (Ajji, B2)
 *   4. renderChaiRushGame  — Chai Rush Order & Haggle Tray (Chai Wallah, Aisle)
 *
 * Every game mounts a consistent header tab bar:
 *   🎮 Play Game | 💬 Live Sarvam Chat | ✕ Close
 */

import type { Phrase, RoutePack, SpeechAct } from '../../shared/contracts';
import {
  buildCardDuel,
  buildChaiRush,
  buildTiffinRound,
  buildTteGates,
} from '../content/npcGames';

// ---------------------------------------------------------------------------
// Public Contracts
// ---------------------------------------------------------------------------

export interface MiniGameBaseOpts {
  route: RoutePack;
  npcName?: string;
  /** Live Bulbul TTS speak hook (e.g. wired to /api/turn or Web Speech fallback). */
  onSpeak: (text: string, npcName?: string) => void | Promise<void>;
  /** Switch directly to the two-way Live Sarvam Voice/Text Chat drawer. */
  onSwitchToChat: () => void;
  /** Close the mini-game overlay cleanly. */
  onClose: () => void;
  /** Optional sound-effect hooks (built-in subtle WebAudio fallback runs if omitted). */
  onStampSound?: () => void;
  onCoinSound?: () => void;
  onCardSound?: () => void;
  onChimeSound?: () => void;
}

export interface CardDuelResult {
  won: boolean;
  score: number;
  bonusCoins: number;
  xp: number;
}

export interface TteCheckResult {
  won: boolean;
  score: number;
  xp: number;
}

export interface TiffinResult {
  won: boolean;
  xp: number;
  clue: boolean;
}

export interface ChaiRushResult {
  won: boolean;
  total: number;
  saved: number;
  xp: number;
}

export interface CardDuelGameOpts extends MiniGameBaseOpts {
  onComplete: (result: CardDuelResult) => void;
}

export interface TteCheckGameOpts extends MiniGameBaseOpts {
  /** Coach the TTE checkpoint runs in (clipboard header). Default PC. */
  coach?: string;
  onComplete: (result: TteCheckResult) => void;
}

export interface TiffinGameOpts extends MiniGameBaseOpts {
  onComplete: (result: TiffinResult) => void;
}

export interface ChaiRushGameOpts extends MiniGameBaseOpts {
  onComplete: (result: ChaiRushResult) => void;
}

// ---------------------------------------------------------------------------
// Shared Styling (injected once)
// ---------------------------------------------------------------------------

const STYLE_ID = 'sve-minigames-styles';

function injectStyles(): void {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const st = document.createElement('style');
  st.id = STYLE_ID;
  st.textContent = `
.svem-shell{
  width:min(760px,96vw);
  max-height:90dvh;
  display:flex;
  flex-direction:column;
  background:#f6ecd9;
  color:#2b2118;
  border:2.5px solid #33241a;
  border-top:6px solid #c89a3d;
  border-radius:16px;
  box-shadow:0 24px 64px rgba(10,18,28,.48),0 2px 0 rgba(255,255,255,.35) inset;
  overflow:hidden;
  font-family:"Inter","Noto Sans Devanagari","Noto Sans Kannada","Noto Sans Tamil","Noto Sans Malayalam","Noto Sans Bengali","Noto Sans Telugu","Noto Sans Gujarati","Noto Sans Gurmukhi","Noto Sans Oriya","Nirmala UI",system-ui,sans-serif;
  animation:svem-pop-in 280ms cubic-bezier(.16,1,.3,1);
}
@keyframes svem-pop-in{
  from{opacity:0;transform:translateY(14px) scale(.97)}
  to{opacity:1;transform:translateY(0) scale(1)}
}
@keyframes svem-shake{
  0%,100%{transform:translateX(0)}
  20%{transform:translateX(-6px) rotate(-.6deg)}
  45%{transform:translateX(5px) rotate(.5deg)}
  70%{transform:translateX(-3px)}
}
@keyframes svem-card-fly{
  0%{opacity:.2;transform:translateY(48px) scale(.86) rotate(-8deg)}
  60%{opacity:1;transform:translateY(-6px) scale(1.04) rotate(2deg)}
  100%{opacity:1;transform:translateY(0) scale(1) rotate(-1deg)}
}
@keyframes svem-stamp-slam{
  0%{opacity:0;transform:scale(2.5) rotate(-18deg)}
  60%{opacity:1;transform:scale(.92) rotate(-3deg)}
  82%{transform:scale(1.06) rotate(-5deg)}
  100%{opacity:1;transform:scale(1) rotate(-4deg)}
}
@keyframes svem-burst-pop{
  0%{opacity:0;transform:translateY(10px) scale(.6)}
  55%{opacity:1;transform:translateY(-8px) scale(1.12)}
  100%{opacity:1;transform:translateY(0) scale(1)}
}
@keyframes svem-pulse-glow{
  0%,100%{box-shadow:0 0 0 0 rgba(200,154,61,.55)}
  50%{box-shadow:0 0 0 8px rgba(200,154,61,0)}
}
@keyframes svem-steam{
  0%{opacity:0;transform:translateY(6px) scaleX(.9)}
  40%{opacity:.75}
  100%{opacity:0;transform:translateY(-18px) scaleX(1.3)}
}
@keyframes svem-heart-pop{
  0%{transform:scale(1)}
  45%{transform:scale(1.42)}
  100%{transform:scale(1)}
}

/* Header Tab Bar */
.svem-header{
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:8px;
  padding:9px 12px;
  background:#16283c;
  color:#f3e7cf;
  border-bottom:2px solid #c89a3d;
  flex-wrap:wrap;
}
.svem-tabs{display:flex;gap:6px;align-items:center}
.svem-tab{
  appearance:none;
  border:1.5px solid rgba(227,185,92,.45);
  background:rgba(255,248,236,.08);
  color:#f3e7cf;
  font-weight:800;
  font-size:.78rem;
  padding:6px 12px;
  border-radius:999px;
  cursor:pointer;
  transition:transform 130ms ease,background 130ms ease,color 130ms ease;
  white-space:nowrap;
}
.svem-tab:hover{background:rgba(227,185,92,.22);transform:translateY(-1px)}
.svem-tab--active{
  background:#c89a3d;
  color:#16283c;
  border-color:#f3e7cf;
  box-shadow:0 2px 0 rgba(0,0,0,.22);
}
.svem-header-right{display:flex;align-items:center;gap:8px}
.svem-route-tag{
  font-size:.7rem;
  font-weight:700;
  letter-spacing:.04em;
  text-transform:uppercase;
  color:#e3b95c;
  opacity:.92;
}
.svem-close{
  appearance:none;
  width:31px;height:31px;
  border-radius:8px;
  border:1.5px solid rgba(227,185,92,.55);
  background:rgba(201,62,22,.18);
  color:#f3e7cf;
  font-size:.95rem;
  font-weight:900;
  cursor:pointer;
  display:grid;place-items:center;
  transition:background 120ms ease,transform 120ms ease;
}
.svem-close:hover{background:#c93e16;transform:scale(1.06)}

.svem-body{
  flex:1 1 auto;
  overflow-y:auto;
  overflow-x:hidden;
  padding:14px 16px 16px;
  display:flex;
  flex-direction:column;
  gap:12px;
  min-width:0;
}

/* Shared atoms */
.svem-avatar{
  width:46px;height:46px;
  border-radius:12px;
  object-fit:contain;
  object-position:center bottom;
  background:#fdf8ec;
  border:2px solid #33241a;
  box-shadow:0 2px 0 #33241a;
  flex:0 0 auto;
}
.svem-speak-btn{
  appearance:none;
  display:inline-flex;
  align-items:center;
  gap:6px;
  padding:7px 13px;
  border-radius:999px;
  border:2px solid #33241a;
  background:linear-gradient(180deg,#f5c451,#d79c28);
  color:#1f160d;
  font-weight:800;
  font-size:.8rem;
  cursor:pointer;
  box-shadow:0 3px 0 #33241a;
  transition:transform 110ms ease,box-shadow 110ms ease,filter 110ms ease;
}
.svem-speak-btn:hover{filter:brightness(1.05);transform:translateY(-1px)}
.svem-speak-btn:active{transform:translateY(2px);box-shadow:0 1px 0 #33241a}
.svem-speak-btn--glow{animation:svem-pulse-glow 1.9s infinite}
.svem-speak-btn--playing{background:linear-gradient(180deg,#52a560,#31733c);color:#fffdf6}

.svem-btn{
  appearance:none;
  border:2px solid #33241a;
  background:#e8a91c;
  color:#1f160d;
  font-weight:800;
  font-size:.84rem;
  padding:8px 15px;
  border-radius:10px;
  cursor:pointer;
  box-shadow:0 3px 0 #33241a;
  transition:transform 110ms ease,box-shadow 110ms ease;
}
.svem-btn:hover{transform:translateY(-1px);filter:brightness(1.04)}
.svem-btn:active{transform:translateY(2px);box-shadow:0 1px 0 #33241a}
.svem-btn--navy{background:#16283c;color:#f3e7cf}
.svem-btn--vermilion{background:#c93e16;color:#fff8ec}
.svem-btn--cream{background:#fdf8ec;color:#2b2118}

.svem-native{
  font-family:"Noto Sans Devanagari","Noto Sans Kannada","Noto Sans Tamil","Noto Sans Malayalam","Noto Sans Bengali","Noto Sans Telugu","Noto Sans Gujarati","Noto Sans Gurmukhi","Noto Sans Oriya","Nirmala UI",system-ui,sans-serif;
  font-weight:700;
  line-height:1.35;
}
.svem-feedback{
  display:flex;
  align-items:center;
  justify-content:center;
  gap:8px;
  padding:8px 12px;
  border-radius:10px;
  font-size:.84rem;
  font-weight:800;
  border:2px solid #33241a;
  animation:svem-burst-pop 260ms cubic-bezier(.2,1.6,.4,1);
}
.svem-feedback--win{background:#dcf2df;color:#1d5428;border-color:#266d34}
.svem-feedback--warn{background:#fff1d4;color:#6e470e;border-color:#c89a3d}
.svem-feedback--vermilion{background:#fde4dc;color:#8e2306;border-color:#c93e16}

.svem-victory{
  display:flex;
  flex-direction:column;
  align-items:center;
  text-align:center;
  gap:10px;
  padding:18px 16px;
  background:radial-gradient(circle at 50% 0%,#fff9e6 0%,#f0dfb4 100%);
  border:2.5px solid #33241a;
  border-radius:14px;
  box-shadow:0 4px 0 #33241a;
  animation:svem-burst-pop 340ms cubic-bezier(.16,1.35,.32,1);
}
.svem-victory h3{
  margin:0;
  font-family:"Fraunces",Georgia,serif;
  font-size:1.35rem;
  color:#16283c;
}
.svem-victory-pills{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
.svem-pill{
  display:inline-flex;align-items:center;gap:4px;
  padding:4px 10px;border-radius:999px;
  background:#16283c;color:#f3e7cf;
  font-size:.75rem;font-weight:800;
  border:1.5px solid #c89a3d;
}
.svem-pill--gold{background:#f5c451;color:#1f160d;border-color:#33241a}
.svem-pill--red{background:#c93e16;color:#fff8ec;border-color:#33241a}
.svem-victory-actions{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:4px}

/* ---- 1. Word-Patta Card Duel (Felt-green table) ---- */
.svem-felt{
  background:
    radial-gradient(circle at 50% 30%,#27684b 0%,#184a34 62%,#113425 100%);
  border:3px solid #33241a;
  border-radius:14px;
  padding:12px;
  color:#fdf8ec;
  position:relative;
  overflow:hidden;
  min-width:0;
  box-shadow:inset 0 0 0 2px rgba(227,185,92,.48),inset 0 10px 28px rgba(0,0,0,.35);
  display:flex;
  flex-direction:column;
  gap:11px;
}
.svem-felt-top{
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:10px;
  flex-wrap:wrap;
}
.svem-squad-id{display:flex;align-items:center;gap:9px}
.svem-squad-name{font-family:"Fraunces",Georgia,serif;font-size:1rem;font-weight:700;color:#ffe29a}
.svem-squad-sub{font-size:.72rem;color:#cfe2d6}
.svem-pips{display:flex;align-items:center;gap:6px;background:rgba(0,0,0,.28);padding:5px 10px;border-radius:999px;border:1px solid rgba(227,185,92,.45)}
.svem-pip{
  width:13px;height:13px;border-radius:50%;
  border:2px solid #e3b95c;
  background:transparent;
  transition:background 220ms ease,transform 220ms ease;
}
.svem-pip--won{background:#f5c451;box-shadow:0 0 8px rgba(245,196,81,.75);transform:scale(1.12)}

.svem-challenge-banner{
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:10px;
  padding:10px 12px;
  border-radius:12px;
  background:linear-gradient(135deg,#fdf8ec,#f2e1bc);
  color:#221912;
  border:2px solid #33241a;
  box-shadow:0 4px 0 rgba(0,0,0,.28);
  flex-wrap:wrap;
}
.svem-act-chip{
  display:inline-flex;align-items:center;
  padding:2px 8px;border-radius:6px;
  background:#c93e16;color:#fff8ec;
  font-size:.66rem;font-weight:900;
  letter-spacing:.06em;text-transform:uppercase;
}
.svem-challenge-text{font-size:.9rem;font-weight:800;margin-top:3px;color:#16283c}
.svem-cue-mini{font-size:.78rem;color:#4f3e2c;margin-top:2px}

.svem-table-mat{
  min-height:84px;
  border-radius:12px;
  border:2px dashed rgba(227,185,92,.55);
  background:rgba(9,28,20,.34);
  display:flex;
  flex-direction:column;
  align-items:center;
  justify-content:center;
  padding:10px;
  gap:6px;
  text-align:center;
}
.svem-played-card{
  background:#fdf8ec;
  color:#16283c;
  border:2.5px solid #33241a;
  border-radius:11px;
  padding:8px 16px;
  box-shadow:0 6px 18px rgba(0,0,0,.36);
  animation:svem-card-fly 340ms cubic-bezier(.2,1.45,.35,1);
}
.svem-hand{
  display:grid;
  grid-template-columns:repeat(4,minmax(0,1fr));
  gap:8px;
  padding-top:6px;
}
@media (max-width:560px){
  .svem-hand{grid-template-columns:repeat(2,minmax(0,1fr))}
}
.svem-word-card{
  appearance:none;
  position:relative;
  display:flex;
  flex-direction:column;
  justify-content:space-between;
  text-align:left;
  min-height:122px;
  padding:9px 9px 10px;
  background:linear-gradient(175deg,#fffdf6 0%,#f4e4c1 100%);
  color:#221912;
  border:2.5px solid #33241a;
  border-radius:11px;
  box-shadow:0 5px 0 rgba(0,0,0,.32);
  cursor:pointer;
  transition:transform 160ms cubic-bezier(.2,1.5,.35,1),box-shadow 160ms ease,border-color 140ms ease;
}
.svem-word-card:nth-child(1){transform:rotate(-3.2deg) translateY(3px)}
.svem-word-card:nth-child(2){transform:rotate(-1deg)}
.svem-word-card:nth-child(3){transform:rotate(1deg)}
.svem-word-card:nth-child(4){transform:rotate(3.2deg) translateY(3px)}
.svem-word-card:hover:not(:disabled){
  transform:rotate(0deg) translateY(-9px) scale(1.04);
  box-shadow:0 12px 22px rgba(0,0,0,.38);
  border-color:#c89a3d;
  z-index:2;
}
.svem-word-card--wrong{animation:svem-shake 320ms ease;border-color:#c93e16 !important}
.svem-word-card--right{border-color:#266d34 !important;background:linear-gradient(175deg,#f0fff2,#d6f2da)}
.svem-wc-tag{
  display:inline-flex;align-self:flex-start;
  padding:2px 6px;border-radius:5px;
  background:#16283c;color:#e3b95c;
  font-size:.6rem;font-weight:900;
  letter-spacing:.05em;text-transform:uppercase;
}
.svem-wc-tag--neutral{
  background:#efe0c4;color:#5a4635;border:1px solid #c8b087;
}
.svem-wc-native{font-size:1.03rem;color:#16283c;margin:6px 0 3px;line-height:1.25}
.svem-wc-ph{font-size:.73rem;font-style:italic;color:#5a4635}
.svem-wc-gloss{
  font-size:.7rem;color:#4f3e2c;
  margin-top:4px;padding-top:4px;
  border-top:1px dashed #c89a3d;
  display:none;
}
.svem-word-card--revealed .svem-wc-gloss{display:block}
.svem-peek-btn{
  appearance:none;
  display:inline-flex;align-items:center;gap:5px;
  padding:5px 10px;border-radius:999px;
  border:1.5px solid #33241a;
  background:#fdf8ec;color:#3d2f22;
  font-size:.72rem;font-weight:800;
  cursor:pointer;white-space:nowrap;
  box-shadow:0 2px 0 rgba(0,0,0,.22);
}
.svem-peek-btn:hover:not(:disabled){background:#f7e8c4}
.svem-peek-btn--active,.svem-peek-btn:disabled{
  background:#efe0c4;color:#5a4635;border-color:#a89066;cursor:default;box-shadow:none;
}

/* ---- 2. Papers, Please 3-Gate TTE Checkpoint ---- */
.svem-clipboard{
  position:relative;
  background:linear-gradient(170deg,#fdf8ec 0%,#f0e1be 100%);
  border:2.5px solid #33241a;
  border-radius:14px;
  padding:18px 14px 14px;
  box-shadow:0 8px 0 rgba(51,36,26,.16),inset 0 0 0 1px rgba(200,154,61,.45);
  display:flex;
  flex-direction:column;
  gap:11px;
  min-width:0;
  overflow-x:hidden;
}
.svem-clipboard--shake{animation:svem-shake 280ms ease}
.svem-clip-metal{
  align-self:center;
  margin-top:-12px;
  padding:4px 20px;
  border-radius:8px;
  background:linear-gradient(180deg,#e7be62,#a87922);
  border:2px solid #33241a;
  color:#1f160d;
  font-size:.66rem;
  font-weight:900;
  letter-spacing:.1em;
  text-transform:uppercase;
  box-shadow:0 3px 0 #33241a;
}
.svem-clip-meta{
  display:flex;
  justify-content:space-between;
  align-items:center;
  gap:8px;
  flex-wrap:wrap;
  padding:6px 10px;
  border-radius:8px;
  background:#16283c;
  color:#f3e7cf;
  font-family:ui-monospace,"Cascadia Mono",Consolas,monospace;
  font-size:.73rem;
  font-weight:700;
  letter-spacing:.04em;
}
.svem-stamp-grid{
  display:grid;
  grid-template-columns:repeat(3,minmax(0,1fr));
  gap:8px;
  min-width:0;
}
.svem-stamp-box{
  position:relative;
  min-width:0;
  min-height:66px;
  border:2px dashed #c93e16;
  border-radius:10px;
  background:rgba(201,62,22,.05);
  padding:7px 8px;
  display:flex;
  flex-direction:column;
  justify-content:flex-start;
  gap:3px;
  overflow:hidden;
}
.svem-stamp-box--active{
  border-style:solid;
  border-color:#16283c;
  background:#fffaf0;
  box-shadow:0 0 0 3px rgba(200,154,61,.35);
}
.svem-stamp-box--verified{
  border-style:solid;
  border-color:#c93e16;
  background:rgba(255,244,238,.95);
  box-shadow:0 0 0 2px rgba(201,62,22,.18);
}
.svem-stamp-label{font-size:.66rem;font-weight:900;letter-spacing:.06em;color:#7a2e16}
.svem-stamp-mark{
  position:absolute;
  inset:auto 6px 6px auto;
  padding:3px 7px;
  border:2.5px solid #c93e16;
  border-radius:6px;
  color:#c93e16;
  background:rgba(253,248,236,.95);
  font-size:.64rem;
  font-weight:900;
  letter-spacing:.08em;
  text-transform:uppercase;
  transform:rotate(-4deg);
  animation:svem-stamp-slam 340ms cubic-bezier(.18,2.1,.32,1);
}
.svem-tte-prompt{
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:10px;
  background:#fffdf6;
  border:2px solid #33241a;
  border-radius:12px;
  padding:10px 12px;
  flex-wrap:wrap;
  min-width:0;
}
.svem-tte-opts{
  display:grid;
  grid-template-columns:1fr;
  gap:8px;
  min-width:0;
  overflow-x:hidden;
}
.svem-tte-opt{
  appearance:none;
  width:100%;
  min-width:0;
  max-width:100%;
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:10px;
  text-align:left;
  padding:10px 12px;
  background:#fffdf6;
  border:2px solid #33241a;
  border-radius:10px;
  box-shadow:0 3px 0 #33241a;
  cursor:pointer;
  transition:transform 120ms ease,background 120ms ease,border-color 120ms ease;
}
.svem-tte-opt > div{min-width:0;overflow-wrap:anywhere}
.svem-tte-opt:hover:not(:disabled){background:#fff2ce;transform:translateY(-2px);border-color:#c89a3d}
.svem-tte-opt--wrong{animation:svem-shake 280ms ease;border-color:#c93e16;background:#fde9e2}
.svem-tte-opt--right{border-color:#266d34;background:#dcf2df}

/* ---- 3. Ajji's Ear-First Tiffin Feast ---- */
.svem-tiffin-cloth{
  background:linear-gradient(160deg,#fff7e4 0%,#f1dfba 100%);
  border:3px solid #33241a;
  border-radius:14px;
  padding:13px;
  display:flex;
  flex-direction:column;
  gap:12px;
  min-width:0;
  overflow-x:hidden;
  box-shadow:inset 0 0 0 2px rgba(201,62,22,.22);
}
.svem-tiffin-top{
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:10px;
  flex-wrap:wrap;
}
.svem-hearts{display:flex;gap:5px;align-items:center;font-size:1.25rem;line-height:1}
.svem-heart{color:#d5c1a1;transition:color 180ms ease}
.svem-heart--full{color:#c93e16;animation:svem-heart-pop 320ms cubic-bezier(.2,1.8,.35,1)}
.svem-listen-card{
  display:flex;
  align-items:center;
  gap:12px;
  padding:11px 13px;
  border-radius:12px;
  background:#16283c;
  color:#f3e7cf;
  border:2px solid #c89a3d;
  flex-wrap:wrap;
}
.svem-ajji-line{
  flex:1 1 200px;
  transition:filter 220ms ease,opacity 220ms ease;
}
.svem-ajji-line--dim{opacity:.52;filter:blur(2.5px);user-select:none}
.svem-ajji-line--lit{opacity:1;filter:none}
.svem-dish-grid{
  display:grid;
  grid-template-columns:repeat(auto-fit,minmax(145px,1fr));
  gap:9px;
}
.svem-dish-tile{
  appearance:none;
  display:flex;
  flex-direction:column;
  align-items:center;
  text-align:center;
  gap:4px;
  padding:12px 10px;
  background:radial-gradient(circle at 50% 25%,#fffaf0 0%,#efd9a4 100%);
  border:2.5px solid #8c621c;
  border-radius:14px;
  box-shadow:0 4px 0 #33241a;
  cursor:pointer;
  transition:transform 150ms cubic-bezier(.2,1.5,.35,1),box-shadow 150ms ease;
}
.svem-dish-tile:hover:not(:disabled){transform:translateY(-4px) scale(1.03);box-shadow:0 7px 14px rgba(51,36,26,.25)}
.svem-dish-tile--wrong{animation:svem-shake 300ms ease;border-color:#c93e16}
.svem-dish-tile--right{border-color:#266d34;background:radial-gradient(circle at 50% 25%,#f2fff4,#cbead0)}
.svem-dish-emoji{
  width:52px;height:52px;
  display:grid;place-items:center;
  border-radius:50%;
  background:linear-gradient(145deg,#e8bd5a,#b68222);
  border:2px solid #33241a;
  font-size:1.65rem;
  box-shadow:inset 0 2px 4px rgba(255,255,255,.45);
}

/* ---- 4. Chai Rush Order & Haggle Tray ---- */
.svem-chai-stall{
  background:linear-gradient(160deg,#fdf6e5 0%,#ebd5ab 100%);
  border:3px solid #33241a;
  border-radius:14px;
  padding:13px;
  display:flex;
  flex-direction:column;
  gap:11px;
  min-width:0;
  overflow-x:hidden;
}
.svem-chai-top{
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:10px;
  flex-wrap:wrap;
}
.svem-tray-zone{
  display:grid;
  grid-template-columns:1.15fr 1fr;
  gap:10px;
  align-items:stretch;
}
@media (max-width:560px){
  .svem-tray-zone{grid-template-columns:1fr}
}
.svem-steel-tray{
  background:linear-gradient(170deg,#d8dfe5 0%,#aebac4 48%,#8d9ba7 100%);
  border:2.5px solid #33241a;
  border-radius:14px;
  padding:12px 16px 10px;
  display:flex;
  flex-direction:column;
  align-items:center;
  justify-content:center;
  gap:6px;
  min-height:132px;
  box-shadow:inset 0 3px 6px rgba(255,255,255,.65),inset 0 -4px 10px rgba(0,0,0,.22);
}
.svem-cups-row{
  display:flex;
  align-items:flex-end;
  justify-content:center;
  gap:18px;
}
.svem-tray-caption{
  font-size:.66rem;
  font-weight:800;
  letter-spacing:.08em;
  text-transform:uppercase;
  color:#2b3a47;
  opacity:.82;
}
.svem-cup{
  position:relative;
  display:flex;
  flex-direction:column;
  align-items:center;
  animation:svem-burst-pop 220ms cubic-bezier(.2,1.6,.4,1);
}
.svem-steam{
  display:flex;gap:5px;margin-bottom:2px;height:24px;align-items:flex-end;
}
.svem-steam span{
  width:3.5px;height:18px;border-radius:99px;
  background:rgba(255,255,255,.88);
  animation:svem-steam 1.5s infinite ease-in-out;
}
.svem-steam span:nth-child(2){animation-delay:.38s;height:22px}
.svem-steam span:nth-child(3){animation-delay:.72s;height:15px}
.svem-cup-glass{
  width:54px;height:70px;
  border-radius:5px 5px 12px 12px;
  border:2.5px solid #33241a;
  background:linear-gradient(180deg,#f8efe3 0%,#f8efe3 19%,#c47539 21%,#854316 100%);
  box-shadow:inset 6px 0 0 rgba(255,255,255,.3),inset -5px 0 0 rgba(0,0,0,.12),0 5px 0 rgba(0,0,0,.18);
  position:relative;
}
.svem-cup-glass::before{
  content:"";
  position:absolute;bottom:-6px;left:-6px;right:-6px;height:6px;
  border-radius:999px;
  background:linear-gradient(180deg,#e4e9ee,#8d9ba7);
  border:1.5px solid #33241a;
}
.svem-cup-glass--less::after{
  content:"LS";
  position:absolute;bottom:6px;left:50%;transform:translateX(-50%);
  font-size:.6rem;font-weight:900;color:#fff6de;letter-spacing:.05em;
  background:rgba(22,40,60,.45);padding:1px 5px;border-radius:999px;
}
.svem-controls-card{
  background:#fffdf6;
  border:2px solid #33241a;
  border-radius:12px;
  padding:9px 11px;
  display:flex;
  flex-direction:column;
  justify-content:space-between;
  gap:6px;
}
.svem-seg{display:flex;gap:6px;flex-wrap:wrap}
.svem-seg-btn{
  appearance:none;
  flex:1 1 auto;
  padding:6px 8px;
  border-radius:8px;
  border:2px solid #33241a;
  background:#fdf8ec;
  color:#2b2118;
  font-weight:800;
  font-size:.78rem;
  cursor:pointer;
}
.svem-seg-btn--active{background:#16283c;color:#f5c451;border-color:#c89a3d}
.svem-price-tally{
  display:flex;
  align-items:baseline;
  justify-content:space-between;
  border-top:1.5px dashed #c89a3d;
  padding-top:6px;
}
.svem-price-big{font-family:"Fraunces",Georgia,serif;font-size:1.45rem;font-weight:800;color:#16283c}
.svem-price-strike{font-size:.9rem;color:#7a634b;text-decoration:line-through;margin-right:6px}
.svem-discount-burst{
  display:inline-flex;align-items:center;gap:5px;
  background:#c93e16;color:#fff8ec;
  border:2px solid #33241a;
  padding:4px 10px;border-radius:999px;
  font-size:.78rem;font-weight:900;
  animation:svem-stamp-slam 320ms cubic-bezier(.18,2.1,.32,1);
}
.svem-chai-replies{display:grid;grid-template-columns:1fr;gap:8px;min-width:0;overflow-x:hidden}
.svem-chai-reply{
  appearance:none;
  width:100%;
  min-width:0;
  max-width:100%;
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:10px;
  text-align:left;
  padding:9px 12px;
  background:#fffdf6;
  border:2px solid #33241a;
  border-radius:10px;
  box-shadow:0 3px 0 #33241a;
  cursor:pointer;
  transition:transform 120ms ease,background 120ms ease;
}
.svem-chai-reply > div{min-width:0;overflow-wrap:anywhere}
.svem-chai-reply:hover:not(:disabled){background:#fff2ce;transform:translateY(-2px)}
.svem-chai-reply--win{background:#dcf2df;border-color:#266d34}
.svem-chai-audio-mini{
  appearance:none;
  flex:0 0 auto;
  width:30px;height:30px;
  border-radius:999px;
  border:1.5px solid #33241a;
  background:#fdf8ec;
  color:#16283c;
  display:grid;place-items:center;
  font-size:.8rem;
  cursor:pointer;
}
.svem-chai-audio-mini:hover{background:#f5c451}
`;
  document.head.appendChild(st);
}

// ---------------------------------------------------------------------------
// Tiny Helpers (escaping, subtle WebAudio fallback, shell chrome)
// ---------------------------------------------------------------------------

function esc(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function stripRupeePrices(text: string): string {
  return String(text ?? '')
    .replace(/\s*\(\s*(?:₹|Rs\.?)\s*\d+[^)]*\)/gi, '')
    .replace(/\s*(?:₹|Rs\.?)\s*\d+/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function cleanGateSubtitle(stampLabel: string, gateNo: number, gateId: string): string {
  const withoutPrefix = String(stampLabel ?? '').replace(new RegExp(`^\\s*${gateNo}\\s*[.:·-]?\\s*`), '').trim();
  const nice: Record<string, string> = {
    greet: 'Greeting & Ticket',
    berth: 'Berth / Seat Check',
    halt: 'Station Halt Time',
  };
  if (!withoutPrefix || withoutPrefix.toUpperCase() === gateId.toUpperCase()) {
    return nice[gateId.toLowerCase()] ?? (withoutPrefix || gateId.toUpperCase());
  }
  return withoutPrefix;
}

const ACT_BADGE: Record<SpeechAct, string> = {
  greet: 'GREET',
  'ask-where': 'WHERE',
  numbers: 'NUMBER',
  order: 'ORDER',
  polite: 'POLITE',
  time: 'TIME',
  negotiate: 'HAGGLE',
  thank: 'THANKS',
};

let audioCtx: AudioContext | null = null;
function playTone(freq: number, endFreq: number, durMs: number, type: OscillatorType, gainVal: number): void {
  try {
    if (typeof window === 'undefined') return;
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') void audioCtx.resume();
    const t0 = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + durMs / 1000);
    gain.gain.setValueAtTime(gainVal, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + durMs / 1000);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(t0);
    osc.stop(t0 + durMs / 1000 + 0.02);
  } catch {
    // Non-fatal in headless / autoplay-blocked environments.
  }
}

function fxCard(opts: MiniGameBaseOpts): void {
  if (opts.onCardSound) opts.onCardSound();
  else playTone(460, 220, 75, 'triangle', 0.06);
}

function fxStamp(opts: MiniGameBaseOpts): void {
  if (opts.onStampSound) opts.onStampSound();
  else {
    playTone(135, 52, 130, 'sawtooth', 0.09);
    playTone(320, 140, 80, 'triangle', 0.05);
  }
}

function fxCoin(opts: MiniGameBaseOpts): void {
  if (opts.onCoinSound) opts.onCoinSound();
  else {
    playTone(1180, 1560, 120, 'sine', 0.06);
    setTimeout(() => playTone(1560, 2090, 160, 'sine', 0.05), 75);
  }
}

function fxChime(opts: MiniGameBaseOpts): void {
  if (opts.onChimeSound) opts.onChimeSound();
  else {
    playTone(523, 659, 130, 'triangle', 0.05);
    setTimeout(() => playTone(659, 784, 180, 'triangle', 0.05), 90);
  }
}

function triggerSpeak(
  btn: HTMLButtonElement | null,
  text: string,
  npcName: string,
  opts: MiniGameBaseOpts,
): void {
  if (btn) {
    btn.classList.add('svem-speak-btn--playing');
    setTimeout(() => btn.classList.remove('svem-speak-btn--playing'), 900);
  }
  try {
    void opts.onSpeak(text, npcName);
  } catch {
    // Keep mini-game responsive even if live TTS fails.
  }
}

function mountShell(
  container: HTMLElement,
  opts: MiniGameBaseOpts,
  gameLabel: string,
): { body: HTMLElement; cleanup: () => void } {
  injectStyles();
  container.innerHTML = '';

  const shell = document.createElement('div');
  shell.className = 'svem-shell';
  shell.setAttribute('role', 'dialog');
  shell.setAttribute('aria-label', gameLabel);

  const header = document.createElement('div');
  header.className = 'svem-header';
  header.innerHTML = `
    <div class="svem-tabs" role="tablist">
      <button type="button" class="svem-tab svem-tab--active" role="tab" aria-selected="true">🎮 Play Game</button>
      <button type="button" class="svem-tab" role="tab" aria-selected="false" data-action="chat">💬 Live Sarvam Chat</button>
    </div>
    <div class="svem-header-right">
      <span class="svem-route-tag">${esc(opts.route.language)} · ${esc(gameLabel)}</span>
      <button type="button" class="svem-close" aria-label="Close mini-game" data-action="close">✕</button>
    </div>
  `;

  const body = document.createElement('div');
  body.className = 'svem-body';

  shell.appendChild(header);
  shell.appendChild(body);
  container.appendChild(shell);

  header.querySelector('[data-action="chat"]')?.addEventListener('click', () => {
    opts.onSwitchToChat();
  });
  header.querySelector('[data-action="close"]')?.addEventListener('click', () => {
    opts.onClose();
  });

  const onKeyDown = (ev: KeyboardEvent): void => {
    if (ev.key === 'Escape') {
      ev.stopPropagation();
      opts.onClose();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  return {
    body,
    cleanup: () => window.removeEventListener('keydown', onKeyDown),
  };
}

// ---------------------------------------------------------------------------
// 1. Word-Patta Card Duel (College Card Squad, S2)
// ---------------------------------------------------------------------------

export function renderCardDuelGame(container: HTMLElement, opts: CardDuelGameOpts): () => void {
  const { body, cleanup } = mountShell(container, opts, 'Word-Patta Duel');
  const data = buildCardDuel(opts.route);
  const npcName = opts.npcName || data.npcName;

  let roundIdx = 0;
  let score = 0;
  let totalXp = 0;
  let peekedThisRound = false;
  let peekedAny = false;
  let locked = false;
  let completed = false;
  let timerId: number | null = null;
  let playedCard: Phrase | null = null;
  let feedback: { kind: 'win' | 'warn'; text: string } | null = null;
  let wrongIds = new Set<string>();
  let rightId: string | null = null;
  const ROMAN = ['I', 'II', 'III', 'IV'] as const;

  const draw = (): void => {
    if (roundIdx >= data.rounds.length) {
      const bonusCoins = peekedAny ? 10 : 20;
      const xpEarned = Math.max(40, Math.round(totalXp));
      if (!completed) {
        completed = true;
        fxCoin(opts);
        fxChime(opts);
        opts.onComplete({ won: true, score, bonusCoins, xp: xpEarned });
      }
      body.innerHTML = `
        <div class="svem-victory">
          <img class="svem-avatar" src="/sprites/card_squad.png" alt="${esc(npcName)}" />
          <h3>MASS COMBO! Squad Respect Earned!</h3>
          <div style="font-size:.86rem;color:#4f3e2c">You swept all ${data.rounds.length} Word-Patta tricks in <strong>${esc(opts.route.language)}</strong>!${peekedAny ? ' (0.5× bonus on peeked rounds)' : ''}</div>
          <div class="svem-victory-pills">
            <span class="svem-pill">Tricks: ${score}/${data.rounds.length}</span>
            <span class="svem-pill svem-pill--gold">+₹${bonusCoins} Bonus Coins</span>
            <span class="svem-pill svem-pill--red">+${xpEarned} XP</span>
          </div>
          <div class="svem-victory-actions">
            <button type="button" class="svem-btn svem-btn--navy" data-act="chat">💬 Live Voice/Chat</button>
            <button type="button" class="svem-btn" data-act="close">Keep Riding →</button>
          </div>
        </div>
      `;
      body.querySelector('[data-act="chat"]')?.addEventListener('click', opts.onSwitchToChat);
      body.querySelector('[data-act="close"]')?.addEventListener('click', opts.onClose);
      return;
    }

    const round = data.rounds[roundIdx];
    const pipsHtml = data.rounds
      .map(
        (_, i) =>
          `<span class="svem-pip ${i < roundIdx ? 'svem-pip--won' : ''}" title="Trick ${i + 1}"></span>`,
      )
      .join('');

    body.innerHTML = `
      <div class="svem-felt">
        <div class="svem-felt-top">
          <div class="svem-squad-id">
            <img class="svem-avatar" src="/sprites/card_squad.png" alt="${esc(npcName)}" />
            <div>
              <div class="svem-squad-name">${esc(data.title)}</div>
              <div class="svem-squad-sub">Trick ${round.roundNo} of ${data.rounds.length} · ${esc(npcName)}</div>
            </div>
          </div>
          <div class="svem-pips" aria-label="Tricks won">${pipsHtml}</div>
        </div>

        <div class="svem-challenge-banner">
          <div style="flex:1 1 240px">
            <span class="svem-act-chip">Target: ${esc(round.targetActLabel)}</span>
            <div class="svem-challenge-text">${esc(round.promptEn)}</div>
            <div class="svem-cue-mini">Read or listen — English stays hidden until you play a card${peekedThisRound ? ' (Peek active: 0.5× bonus)' : ''}.</div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            <button type="button" class="svem-peek-btn ${peekedThisRound ? 'svem-peek-btn--active' : ''}" data-act="peek" ${peekedThisRound || locked ? 'disabled' : ''}>
              ${peekedThisRound ? '👁 Peeked (0.5×)' : '👁 Peek (0.5×)'}
            </button>
            <button type="button" class="svem-speak-btn svem-speak-btn--glow" data-act="cue">🔊 Hear Cue</button>
          </div>
        </div>

        <div class="svem-table-mat">
          ${
            playedCard
              ? `<div class="svem-played-card">
                   <div class="svem-wc-tag" style="margin-bottom:4px">${esc(ACT_BADGE[playedCard.act] || playedCard.act)}</div>
                   <div class="svem-native" style="font-size:1.18rem">${esc(playedCard.native)}</div>
                   <div class="svem-wc-ph">${esc(playedCard.phonetic)}</div>
                   <div style="font-size:.76rem;color:#4f3e2c;margin-top:3px">“${esc(playedCard.gloss)}”</div>
                 </div>`
              : `<div style="font-size:.82rem;color:rgba(243,231,207,.75);font-weight:700">Play the matching Word Card onto the table!</div>`
          }
          ${
            feedback
              ? `<div class="svem-feedback svem-feedback--${feedback.kind}">${esc(feedback.text)}</div>`
              : ''
          }
        </div>

        <div class="svem-hand" role="group" aria-label="Your word cards">
          ${round.hand
            .map((card, i) => {
              const isWrong = wrongIds.has(card.id);
              const isRight = rightId === card.id;
              const isRevealed = peekedThisRound || isWrong || isRight;
              const tagLabel = isWrong || isRight ? (ACT_BADGE[card.act] || card.act) : `PATTA ${ROMAN[i] ?? i + 1}`;
              return `
                <button type="button"
                  class="svem-word-card ${isWrong ? 'svem-word-card--wrong' : ''} ${isRight ? 'svem-word-card--right' : ''} ${isRevealed ? 'svem-word-card--revealed' : ''}"
                  data-card-id="${esc(card.id)}"
                  ${locked ? 'disabled' : ''}>
                  <span class="svem-wc-tag ${isWrong || isRight ? '' : 'svem-wc-tag--neutral'}">${esc(tagLabel)}</span>
                  <div class="svem-native svem-wc-native">${esc(card.native)}</div>
                  <div class="svem-wc-ph">${esc(card.phonetic)}</div>
                  <div class="svem-wc-gloss">${isRevealed ? esc(card.gloss) : ''}</div>
                </button>
              `;
            })
            .join('')}
        </div>
      </div>
    `;

    const cueBtn = body.querySelector<HTMLButtonElement>('[data-act="cue"]');
    cueBtn?.addEventListener('click', () => {
      triggerSpeak(cueBtn, round.cuePhrase.native, npcName, opts);
    });

    body.querySelector<HTMLButtonElement>('[data-act="peek"]')?.addEventListener('click', () => {
      if (peekedThisRound || locked) return;
      peekedThisRound = true;
      peekedAny = true;
      draw();
    });

    body.querySelectorAll<HTMLButtonElement>('[data-card-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (locked) return;
        const cardId = btn.dataset.cardId || '';
        const card = round.hand.find((c) => c.id === cardId);
        if (!card) return;

        fxCard(opts);
        playedCard = card;
        triggerSpeak(null, card.native, npcName, opts);

        const isCorrect = card.id === round.targetPhrase.id || card.act === round.targetAct;
        if (isCorrect) {
          locked = true;
          rightId = card.id;
          score += 1;
          const roundXp = peekedThisRound ? 13 : 27;
          totalXp += roundXp;
          feedback = {
            kind: 'win',
            text: peekedThisRound ? `MATCHED! +${roundXp} XP (0.5× peek)` : `MASS COMBO! +${roundXp} XP`,
          };
          fxChime(opts);
          draw();
          timerId = window.setTimeout(() => {
            timerId = null;
            roundIdx += 1;
            playedCard = null;
            feedback = null;
            rightId = null;
            wrongIds = new Set();
            peekedThisRound = false;
            locked = false;
            draw();
          }, 950);
        } else {
          wrongIds.add(card.id);
          feedback = {
            kind: 'warn',
            text: 'Not that trick — listen to the cue or tap Peek for English!',
          };
          draw();
        }
      });
    });
  };

  draw();
  return () => {
    if (timerId !== null) window.clearTimeout(timerId);
    cleanup();
  };
}

// ---------------------------------------------------------------------------
// 2. Papers, Please 3-Gate TTE Checkpoint (TTE, PC)
// ---------------------------------------------------------------------------

export function renderTteCheckGame(container: HTMLElement, opts: TteCheckGameOpts): () => void {
  const { body, cleanup } = mountShell(container, opts, 'TTE Checkpoint');
  const data = buildTteGates(opts.route);
  const npcName = opts.npcName || data.npcName;

  let gateIdx = 0;
  let stamped: boolean[] = data.gates.map(() => false);
  let allVerifiedPause = false;
  let locked = false;
  let completed = false;
  let timerId: number | null = null;
  let shakeBoard = false;
  let feedback: { kind: 'win' | 'warn'; text: string } | null = null;
  let wrongIds = new Set<string>();
  let rightId: string | null = null;
  let lastWrongId: string | null = null;

  const draw = (): void => {
    if (gateIdx >= data.gates.length) {
      if (!completed) {
        completed = true;
        fxStamp(opts);
        fxChime(opts);
        opts.onComplete({ won: true, score: 3, xp: 100 });
      }
      body.innerHTML = `
        <div class="svem-victory">
          <img class="svem-avatar" src="/sprites/tte_stand.png" alt="${esc(npcName)}" />
          <h3>VERIFIED TRAVELER ✓</h3>
          <div style="font-size:.86rem;color:#4f3e2c">
            All 3 inspection gates cleared on <strong>${esc(data.trainName)} (${esc(data.trainNo)})</strong>!
          </div>
          <div class="svem-victory-pills">
            <span class="svem-pill svem-pill--red">3/3 Stamps Punched</span>
            <span class="svem-pill svem-pill--gold">+100 XP</span>
          </div>
          <div class="svem-victory-actions">
            <button type="button" class="svem-btn svem-btn--navy" data-act="chat">💬 Live Voice/Chat</button>
            <button type="button" class="svem-btn svem-btn--vermilion" data-act="close">Stamp Complete →</button>
          </div>
        </div>
      `;
      body.querySelector('[data-act="chat"]')?.addEventListener('click', opts.onSwitchToChat);
      body.querySelector('[data-act="close"]')?.addEventListener('click', opts.onClose);
      return;
    }

    const gate = data.gates[gateIdx];
    const isEchoingAnswer = gate.ttePromptPhrase.id === gate.correctId;
    const stampBoxes = data.gates
      .map((g, i) => {
        const sub = cleanGateSubtitle(g.stampLabel, g.gateNo, g.id);
        const cls = [
          'svem-stamp-box',
          !allVerifiedPause && i === gateIdx ? 'svem-stamp-box--active' : '',
          stamped[i] ? 'svem-stamp-box--verified' : '',
        ]
          .filter(Boolean)
          .join(' ');
        return `
          <div class="${cls}">
            <div class="svem-stamp-label">GATE ${g.gateNo}</div>
            <div style="font-size:.7rem;color:#5a4635;font-weight:700">${esc(sub)}</div>
            ${stamped[i] ? `<span class="svem-stamp-mark">VERIFIED ✓</span>` : ''}
          </div>
        `;
      })
      .join('');

    body.innerHTML = `
      <div class="svem-clipboard ${shakeBoard ? 'svem-clipboard--shake' : ''}">
        <div class="svem-clip-metal">INSPECTION CLIPBOARD</div>
        <div class="svem-clip-meta">
          <span>COACH: ${esc(opts.coach ?? 'PC')} · TRAIN ${esc(data.trainNo)} · BERTH 15</span>
          <span>${esc(data.from)} → ${esc(data.to)}</span>
        </div>

        <div class="svem-stamp-grid">${stampBoxes}</div>

        <div class="svem-tte-prompt">
          <div style="display:flex;align-items:center;gap:10px;flex:1 1 250px;min-width:0">
            <img class="svem-avatar" src="/sprites/tte_stand.png" alt="${esc(npcName)}" />
            <div style="min-width:0">
              <span class="svem-act-chip" style="background:#16283c;color:#e3b95c">${allVerifiedPause ? 'ALL 3 GATES CLEARED' : `Gate ${gate.gateNo}/3 · ${esc(cleanGateSubtitle(gate.stampLabel, gate.gateNo, gate.id))}`}</span>
              <div style="font-weight:800;font-size:.9rem;color:#16283c;margin-top:3px">${allVerifiedPause ? 'All 3 vermilion stamps punched — enjoy the ride!' : esc(gate.promptEn)}</div>
              ${
                !allVerifiedPause && !isEchoingAnswer
                  ? `<div class="svem-native" style="font-size:.86rem;color:#5a4635;margin-top:2px">${esc(gate.ttePromptPhrase.native)}</div>`
                  : !allVerifiedPause
                    ? `<div style="font-size:.76rem;color:#6c5742;font-style:italic;margin-top:2px">Tap “Hear TTE” to listen, then choose your reply below.</div>`
                    : ''
              }
            </div>
          </div>
          <button type="button" class="svem-speak-btn svem-speak-btn--glow" data-act="hear-tte">🔊 Hear TTE</button>
        </div>

        ${
          feedback
            ? `<div class="svem-feedback svem-feedback--${feedback.kind}">${esc(feedback.text)}</div>`
            : ''
        }

        <div class="svem-tte-opts" role="group" aria-label="Inspection replies">
          ${gate.options
            .map((opt, idx) => {
              const triedWrong = wrongIds.has(opt.id);
              const isRight = rightId === opt.id;
              const cls = [
                'svem-tte-opt',
                lastWrongId === opt.id ? 'svem-tte-opt--wrong' : '',
                isRight ? 'svem-tte-opt--right' : '',
              ]
                .filter(Boolean)
                .join(' ');
              return `
                <button type="button" class="${cls}" data-opt-id="${esc(opt.id)}" ${locked ? 'disabled' : ''}>
                  <div>
                    <div class="svem-native" style="font-size:1.02rem;color:#16283c">${esc(opt.native)}</div>
                    <div style="font-size:.76rem;color:#5a4635;font-style:italic">${esc(opt.phonetic)}</div>
                    ${triedWrong || isRight ? `<div style="font-size:.72rem;color:#4f3e2c;margin-top:2px">${esc(opt.gloss)}</div>` : ''}
                  </div>
                  <span class="svem-wc-tag ${triedWrong || isRight ? '' : 'svem-wc-tag--neutral'}">${triedWrong || isRight ? esc(ACT_BADGE[opt.act] || opt.act) : `${idx + 1}`}</span>
                </button>
              `;
            })
            .join('')}
        </div>
      </div>
    `;

    shakeBoard = false;
    lastWrongId = null;

    const hearBtn = body.querySelector<HTMLButtonElement>('[data-act="hear-tte"]');
    hearBtn?.addEventListener('click', () => {
      triggerSpeak(hearBtn, gate.ttePromptPhrase.native, npcName, opts);
    });

    body.querySelectorAll<HTMLButtonElement>('[data-opt-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (locked) return;
        const optId = btn.dataset.optId || '';
        const chosen = gate.options.find((o) => o.id === optId);
        if (!chosen) return;

        triggerSpeak(null, chosen.native, npcName, opts);

        if (chosen.id === gate.correctId) {
          locked = true;
          rightId = chosen.id;
          stamped[gateIdx] = true;
          shakeBoard = true;
          const isFinalGate = gateIdx === data.gates.length - 1;
          const sub = cleanGateSubtitle(gate.stampLabel, gate.gateNo, gate.id);
          if (isFinalGate) {
            allVerifiedPause = true;
            feedback = { kind: 'win', text: 'VERIFIED ✓ — All 3 stamps punched together!' };
          } else {
            feedback = { kind: 'win', text: `VERIFIED ✓ — ${sub}!` };
          }
          fxStamp(opts);
          draw();
          timerId = window.setTimeout(
            () => {
              timerId = null;
              gateIdx += 1;
              rightId = null;
              wrongIds = new Set();
              feedback = null;
              allVerifiedPause = false;
              locked = false;
              draw();
            },
            isFinalGate ? 1300 : 900,
          );
        } else {
          wrongIds.add(chosen.id);
          lastWrongId = chosen.id;
          const sub = cleanGateSubtitle(gate.stampLabel, gate.gateNo, gate.id);
          feedback = { kind: 'warn', text: `Not quite — match Gate ${gate.gateNo}: ${sub}.` };
          fxCard(opts);
          draw();
        }
      });
    });
  };

  draw();
  return () => {
    if (timerId !== null) window.clearTimeout(timerId);
    cleanup();
  };
}

// ---------------------------------------------------------------------------
// 3. Ajji's Ear-First Tiffin Feast (Ajji, B2)
// ---------------------------------------------------------------------------

export function renderTiffinGame(container: HTMLElement, opts: TiffinGameOpts): () => void {
  const { body, cleanup } = mountShell(container, opts, "Ajji's Tiffin Feast");
  const data = buildTiffinRound(opts.route);
  const npcName = opts.npcName || data.npcName;

  let roundIdx = 0;
  let hearts = 0;
  let heardThisRound = false;
  let hintShown = false;
  let locked = false;
  let completed = false;
  let timerId: number | null = null;
  let feedback: { kind: 'win' | 'warn'; text: string } | null = null;
  let wrongDishIds = new Set<string>();
  let lastWrongDishId: string | null = null;
  let rightDishId: string | null = null;

  const draw = (): void => {
    if (roundIdx >= data.rounds.length) {
      if (!completed) {
        completed = true;
        fxChime(opts);
        opts.onComplete({ won: true, xp: 85, clue: true });
      }
      body.innerHTML = `
        <div class="svem-victory">
          <img class="svem-avatar" src="/sprites/ajji_seated.png" alt="${esc(npcName)}" />
          <h3>Warmth Heart Full! ♥ ♥ ♥</h3>
          <div style="font-size:.86rem;color:#4f3e2c">
            Ajji smiles proudly and slips you the <strong>Brass Pickle Clue</strong>!
          </div>
          <div class="svem-victory-pills">
            <span class="svem-pill svem-pill--red">🥒 Brass Pickle Clue</span>
            <span class="svem-pill svem-pill--gold">+85 XP</span>
          </div>
          <div class="svem-victory-actions">
            <button type="button" class="svem-btn svem-btn--navy" data-act="chat">💬 Live Voice/Chat</button>
            <button type="button" class="svem-btn" data-act="close">Keep Riding →</button>
          </div>
        </div>
      `;
      body.querySelector('[data-act="chat"]')?.addEventListener('click', opts.onSwitchToChat);
      body.querySelector('[data-act="close"]')?.addEventListener('click', opts.onClose);
      return;
    }

    const round = data.rounds[roundIdx];
    const cleanGloss = stripRupeePrices(round.askGloss);
    const heartsHtml = data.rounds
      .map((_, i) => `<span class="svem-heart ${i < hearts ? 'svem-heart--full' : ''}">♥</span>`)
      .join('');

    body.innerHTML = `
      <div class="svem-tiffin-cloth">
        <div class="svem-tiffin-top">
          <div style="display:flex;align-items:center;gap:10px">
            <img class="svem-avatar" src="/sprites/ajji_seated.png" alt="${esc(npcName)}" />
            <div>
              <div style="font-family:'Fraunces',Georgia,serif;font-weight:800;font-size:1rem;color:#16283c">${esc(data.title)}</div>
              <div style="font-size:.75rem;color:#5a4635">Homemade steel dabba — listen first, then pick the matching dish! · ${round.roundNo}/${data.rounds.length}</div>
            </div>
          </div>
          <div class="svem-hearts" aria-label="Warmth hearts">${heartsHtml}</div>
        </div>

        <div class="svem-listen-card">
          <button type="button" class="svem-speak-btn svem-speak-btn--glow" data-act="hear-ajji">${heardThisRound ? '🔊 Replay Ajji' : '🔊 Hear Ajji Ask'}</button>
          <div class="svem-ajji-line ${heardThisRound ? 'svem-ajji-line--lit' : 'svem-ajji-line--dim'}">
            <div class="svem-native" style="font-size:1.1rem;color:#ffe29a">${esc(stripRupeePrices(round.askNative))}</div>
            <div style="font-size:.72rem;color:#c9d7e6;margin-top:2px">
              ${
                hintShown || rightDishId
                  ? esc(cleanGloss)
                  : heardThisRound
                    ? 'Match the native script below by ear — English stays hidden until you guess or show hint.'
                    : 'Tap “Hear Ajji Ask” to listen first!'
              }
            </div>
          </div>
          <button type="button" class="svem-peek-btn ${hintShown ? 'svem-peek-btn--active' : ''}" data-act="hint" ${hintShown || locked ? 'disabled' : ''}>
            ${hintShown ? '💡 Hint shown' : '💡 Show hint'}
          </button>
        </div>

        ${
          feedback
            ? `<div class="svem-feedback svem-feedback--${feedback.kind}">${esc(feedback.text)}</div>`
            : ''
        }

        <div class="svem-dish-grid" role="group" aria-label="Tiffin dishes">
          ${round.dishes
            .map((dish) => {
              const revealed = hintShown || wrongDishIds.has(dish.id) || rightDishId === dish.id;
              const cls = [
                'svem-dish-tile',
                lastWrongDishId === dish.id ? 'svem-dish-tile--wrong' : '',
                rightDishId === dish.id ? 'svem-dish-tile--right' : '',
              ]
                .filter(Boolean)
                .join(' ');
              return `
                <button type="button" class="${cls}" data-dish-id="${esc(dish.id)}" ${locked ? 'disabled' : ''}>
                  <span class="svem-dish-emoji">${esc(dish.emoji)}</span>
                  <div class="svem-native" style="font-size:1.02rem;color:#16283c">${esc(stripRupeePrices(dish.native))}</div>
                  ${
                    revealed
                      ? `<div style="font-size:.76rem;font-weight:700;color:#5a4635">${esc(stripRupeePrices(dish.name))}</div>`
                      : ''
                  }
                </button>
              `;
            })
            .join('')}
        </div>
      </div>
    `;

    lastWrongDishId = null;

    const hearBtn = body.querySelector<HTMLButtonElement>('[data-act="hear-ajji"]');
    hearBtn?.addEventListener('click', () => {
      const wasFirst = !heardThisRound;
      heardThisRound = true;
      if (wasFirst) {
        const line = body.querySelector('.svem-ajji-line');
        if (line) {
          line.classList.remove('svem-ajji-line--dim');
          line.classList.add('svem-ajji-line--lit');
          const sub = line.querySelector('div:last-child');
          if (sub && !hintShown && !rightDishId) {
            sub.textContent = 'Match the native script below by ear — English stays hidden until you guess or show hint.';
          }
        }
        hearBtn.textContent = '🔊 Replay Ajji';
      }
      triggerSpeak(hearBtn, stripRupeePrices(round.askNative), npcName, opts);
    });

    body.querySelector<HTMLButtonElement>('[data-act="hint"]')?.addEventListener('click', () => {
      if (hintShown || locked) return;
      hintShown = true;
      draw();
    });

    body.querySelectorAll<HTMLButtonElement>('[data-dish-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (locked) return;
        const dishId = btn.dataset.dishId || '';
        const dish = round.dishes.find((d) => d.id === dishId);
        if (!dish) return;

        if (dish.isCorrect) {
          locked = true;
          hearts += 1;
          rightDishId = dish.id;
          feedback = {
            kind: 'win',
            text: `Shabash! ♥ ${stripRupeePrices(dish.name)} — ${round.politeReply.phonetic}`,
          };
          fxChime(opts);
          triggerSpeak(null, round.politeReply.native, npcName, opts);
          draw();
          timerId = window.setTimeout(() => {
            timerId = null;
            roundIdx += 1;
            heardThisRound = false;
            hintShown = false;
            wrongDishIds = new Set();
            rightDishId = null;
            feedback = null;
            locked = false;
            draw();
          }, 1100);
        } else {
          wrongDishIds.add(dish.id);
          lastWrongDishId = dish.id;
          feedback = {
            kind: 'warn',
            text: `That one was ${stripRupeePrices(dish.name)} — Ajji chuckles warmly, listen once more!`,
          };
          fxCard(opts);
          draw();
        }
      });
    });
  };

  draw();
  return () => {
    if (timerId !== null) window.clearTimeout(timerId);
    cleanup();
  };
}

// ---------------------------------------------------------------------------
// 4. Chai Rush Order & Haggle Tray (Chai Wallah, Aisle)
// ---------------------------------------------------------------------------

export function renderChaiRushGame(container: HTMLElement, opts: ChaiRushGameOpts): () => void {
  const data = buildChaiRush(opts.route);
  const { body, cleanup } = mountShell(container, opts, data.title);
  const npcName = opts.npcName || data.npcName;

  let cups: 1 | 2 | 3 = 2;
  let sugar: 'less' | 'normal' = 'less';
  let discountWon = false;
  let completed = false;
  let timerId: number | null = null;
  let selectedReplyId: string | null = null;
  let triedReplyIds = new Set<string>();
  let showEnglishHint = false;
  let feedback: { kind: 'win' | 'vermilion' | 'warn'; text: string } | null = null;

  const draw = (): void => {
    const rawTotal = cups * data.basePricePerCup;
    const saved = discountWon ? data.discountAmount : 0;
    const finalTotal = Math.max(0, rawTotal - saved);

    if (completed) {
      body.innerHTML = `
        <div class="svem-victory">
          <img class="svem-avatar" src="/sprites/chai_right_a.png" alt="${esc(npcName)}" />
          <h3>${saved > 0 ? `₹${saved} LOCAL DISCOUNT!` : 'Order Served Steaming Hot!'}</h3>
          <div style="font-size:.86rem;color:#4f3e2c">
            ${cups}× ${esc(data.itemName)} (${sugar === 'less' ? 'Less Sugar' : 'Regular'}) poured fresh!
          </div>
          <div class="svem-victory-pills">
            <span class="svem-pill">Total: ₹${finalTotal}</span>
            ${saved > 0 ? `<span class="svem-pill svem-pill--red">Saved ₹${saved}</span>` : ''}
            <span class="svem-pill svem-pill--gold">+75 XP</span>
          </div>
          <div class="svem-victory-actions">
            <button type="button" class="svem-btn svem-btn--navy" data-act="chat">💬 Live Voice/Chat</button>
            <button type="button" class="svem-btn" data-act="close">Keep Riding →</button>
          </div>
        </div>
      `;
      body.querySelector('[data-act="chat"]')?.addEventListener('click', opts.onSwitchToChat);
      body.querySelector('[data-act="close"]')?.addEventListener('click', opts.onClose);
      return;
    }

    const cupsHtml = Array.from({ length: cups })
      .map(
        () => `
          <div class="svem-cup">
            <div class="svem-steam"><span></span><span></span><span></span></div>
            <div class="svem-cup-glass ${sugar === 'less' ? 'svem-cup-glass--less' : ''}"></div>
          </div>
        `,
      )
      .join('');

    body.innerHTML = `
      <div class="svem-chai-stall">
        <div class="svem-chai-top">
          <div style="display:flex;align-items:center;gap:10px">
            <img class="svem-avatar" src="/sprites/chai_right_a.png" alt="${esc(npcName)}" />
            <div>
              <div style="font-family:'Fraunces',Georgia,serif;font-weight:800;font-size:1rem;color:#16283c">${esc(data.title)}</div>
              <div style="font-size:.75rem;color:#5a4635">${esc(data.itemName)} · <span class="svem-native">${esc(data.itemNative)}</span></div>
            </div>
          </div>
          <button type="button" class="svem-speak-btn svem-speak-btn--glow" data-act="hawker">🔊 Hear Hawker</button>
        </div>

        <div class="svem-tray-zone">
          <div class="svem-steel-tray" aria-label="Steel chai tray with ${cups} steaming cups">
            <div class="svem-cups-row">${cupsHtml}</div>
            <div class="svem-tray-caption">${cups}× cutting · ${sugar === 'less' ? 'less sugar' : 'regular'}</div>
          </div>

          <div class="svem-controls-card">
            <div>
              <div style="font-size:.68rem;font-weight:900;letter-spacing:.06em;text-transform:uppercase;color:#7a634b;margin-bottom:4px">Cups</div>
              <div class="svem-seg">
                ${data.cupOptions
                  .map(
                    (n) =>
                      `<button type="button" class="svem-seg-btn ${cups === n ? 'svem-seg-btn--active' : ''}" data-cups="${n}">${n}</button>`,
                  )
                  .join('')}
              </div>
            </div>

            <div>
              <div style="font-size:.68rem;font-weight:900;letter-spacing:.06em;text-transform:uppercase;color:#7a634b;margin-bottom:4px">Sugar</div>
              <div class="svem-seg">
                <button type="button" class="svem-seg-btn ${sugar === 'less' ? 'svem-seg-btn--active' : ''}" data-sugar="less">Less Sugar</button>
                <button type="button" class="svem-seg-btn ${sugar === 'normal' ? 'svem-seg-btn--active' : ''}" data-sugar="normal">Regular</button>
              </div>
            </div>

            <div class="svem-price-tally">
              <div>
                ${discountWon ? `<span class="svem-price-strike">₹${rawTotal}</span>` : ''}
                <span class="svem-price-big">₹${finalTotal}</span>
              </div>
              ${
                discountWon
                  ? `<span class="svem-discount-burst">₹${saved} LOCAL DISCOUNT!</span>`
                  : `<span style="font-size:.7rem;font-weight:700;color:#7a634b">Haggle to save ₹${data.discountAmount}!</span>`
              }
            </div>
          </div>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
          ${
            feedback
              ? `<div class="svem-feedback svem-feedback--${feedback.kind}" style="flex:1 1 240px">${esc(feedback.text)}</div>`
              : `<div style="font-size:.78rem;font-weight:700;color:#5a4635;flex:1 1 240px">Read or listen — pick the ${esc(opts.route.language)} bargain line to win the local discount:</div>`
          }
          <button type="button" class="svem-peek-btn ${showEnglishHint ? 'svem-peek-btn--active' : ''}" data-act="chai-hint" ${showEnglishHint || discountWon ? 'disabled' : ''}>
            ${showEnglishHint ? '💡 Gloss shown' : '💡 Peek English'}
          </button>
        </div>

        <div class="svem-chai-replies" role="group" aria-label="Order and haggle lines">
          ${data.replies
            .map((r, idx) => {
              const tried = triedReplyIds.has(r.id);
              const revealed = tried || discountWon;
              const cls = [
                'svem-chai-reply',
                selectedReplyId === r.id && r.isBargainWin ? 'svem-chai-reply--win' : '',
              ]
                .filter(Boolean)
                .join(' ');
              return `
                <button type="button" class="${cls}" data-reply-id="${esc(r.id)}" ${discountWon ? 'disabled' : ''}>
                  <div style="flex:1 1 auto">
                    <div class="svem-native" style="font-size:1rem;color:#16283c">${esc(r.phrase.native)}</div>
                    <div style="font-size:.74rem;color:#5a4635;font-style:italic">${esc(r.phrase.phonetic)}</div>
                    ${
                      revealed
                        ? `<div style="font-size:.72rem;color:#4f3e2c;margin-top:2px">${esc(r.phrase.gloss)}</div>`
                        : showEnglishHint
                          ? `<div style="font-size:.72rem;color:#6b5742;margin-top:2px">${esc(r.phrase.gloss)}</div>`
                          : ''
                    }
                  </div>
                  <div style="display:flex;align-items:center;gap:6px;flex:0 0 auto">
                    <span class="svem-chai-audio-mini" role="button" tabindex="0" data-listen-reply="${esc(r.id)}" title="Listen" aria-label="Listen to line ${idx + 1}">🔊</span>
                    <span class="svem-wc-tag ${revealed ? '' : 'svem-wc-tag--neutral'}">${revealed ? (r.isBargainWin ? 'LOCAL WIN' : 'TRIED') : `${idx + 1}`}</span>
                  </div>
                </button>
              `;
            })
            .join('')}
        </div>
      </div>
    `;

    const hawkerBtn = body.querySelector<HTMLButtonElement>('[data-act="hawker"]');
    hawkerBtn?.addEventListener('click', () => {
      triggerSpeak(hawkerBtn, data.hawkerCry.native, npcName, opts);
    });

    body.querySelector<HTMLButtonElement>('[data-act="chai-hint"]')?.addEventListener('click', () => {
      if (showEnglishHint || discountWon) return;
      showEnglishHint = true;
      draw();
    });

    body.querySelectorAll<HTMLElement>('[data-listen-reply]').forEach((el) => {
      const play = (ev: Event): void => {
        ev.stopPropagation();
        ev.preventDefault();
        const r = data.replies.find((x) => x.id === el.dataset.listenReply);
        if (r) triggerSpeak(null, r.phrase.native, npcName, opts);
      };
      el.addEventListener('click', play);
      el.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') play(ev);
      });
    });

    body.querySelectorAll<HTMLButtonElement>('[data-cups]').forEach((btn) => {
      btn.addEventListener('click', () => {
        cups = Number(btn.dataset.cups) as 1 | 2 | 3;
        fxCard(opts);
        draw();
      });
    });

    body.querySelectorAll<HTMLButtonElement>('[data-sugar]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sugar = btn.dataset.sugar === 'normal' ? 'normal' : 'less';
        fxCard(opts);
        draw();
      });
    });

    body.querySelectorAll<HTMLButtonElement>('[data-reply-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const replyId = btn.dataset.replyId || '';
        const reply = data.replies.find((r) => r.id === replyId);
        if (!reply) return;

        selectedReplyId = reply.id;
        triedReplyIds.add(reply.id);
        triggerSpeak(null, reply.phrase.native, npcName, opts);

        if (reply.isBargainWin) {
          discountWon = true;
          feedback = {
            kind: 'vermilion',
            text: `₹${data.discountAmount} LOCAL DISCOUNT! Chai Wallah grins and knocks off ₹${data.discountAmount}!`,
          };
          fxCoin(opts);
          draw();
          timerId = window.setTimeout(() => {
            timerId = null;
            completed = true;
            const totalAfter = Math.max(0, cups * data.basePricePerCup - data.discountAmount);
            opts.onComplete({
              won: true,
              total: totalAfter,
              saved: data.discountAmount,
              xp: 75,
            });
            draw();
          }, 950);
        } else {
          feedback = {
            kind: 'warn',
            text: `Good order! Try negotiating politely to unlock ₹${data.discountAmount} off!`,
          };
          fxCard(opts);
          draw();
        }
      });
    });
  };

  draw();
  return () => {
    if (timerId !== null) window.clearTimeout(timerId);
    cleanup();
  };
}
