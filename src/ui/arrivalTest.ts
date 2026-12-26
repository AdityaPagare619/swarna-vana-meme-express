// Swarna Vana Express — Destination Arrival Final Test & Mastery Receipt
// Two-phase parchment-and-navy modal:
//   Phase 1: 3-turn cold conversation at `route.to` (zero dominoes, zero glosses initially).
//   Phase 2: Printable "You Can Now SAY These" Mastery Receipt for all route anchor words.
// Self-contained styles injected once via <style id="sve-arrival-styles">.
// Zero direct network calls; audio delegates strictly to `opts.onPlayWord`.

import type { PlayerState, RoutePack, SpeechAct } from '../../shared/contracts';
import {
  anchorWordsForRoute,
  checkRecallMatch,
  funnyMisunderstanding,
  getRouteWordRecords,
  recordWordProgress,
  type AnchorWord,
  type FunnyRepair,
  type JourneyScene,
  type WordRecord,
  type WordStage,
} from '../game/wordMastery';

export interface ArrivalTestOptions {
  state: PlayerState;
  route: RoutePack;
  onPlayWord: (text: string, npcName: string, pace?: number) => void;
  onOpenPostcard: () => void;
  onBoardAnother: () => void;
  onKeepRiding: () => void;
  onComplete?: (passedCount: number, total: number) => void;
}

type TurnOutcome = 'cold' | 'hinted' | 'heard';

interface TestTurn {
  target: AnchorWord;
  act: SpeechAct | null;
  npcName: string;
  npcRole: string;
  prompt: string;
}

interface TurnFeedback {
  kind: 'matched' | 'miss';
  usedHint: boolean;
  englishOnly: boolean;
  repair?: FunnyRepair;
}

const STYLE_ID = 'sve-arrival-styles';

const ARRIVAL_CSS = `
.sve-arr-backdrop {
  position: fixed;
  inset: 0;
  z-index: 109;
  width: 100vw;
  height: 100vh;
  max-width: none;
  max-height: none;
  display: grid;
  place-items: center;
  padding: 14px;
  background: rgba(10, 18, 30, 0.78);
  backdrop-filter: blur(5px);
  overflow-y: auto;
  animation: sve-arr-fade 180ms cubic-bezier(0.16, 1, 0.3, 1);
}
#modal > .sve-arr-backdrop {
  width: 100vw;
  height: 100vh;
  max-width: none;
  max-height: none;
  background: rgba(10, 18, 30, 0.78);
  overflow-y: auto;
}
@keyframes sve-arr-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}
.sve-arr-shell {
  width: min(760px, 96vw);
  max-height: min(92vh, 880px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 16px;
  border: 3px solid #16283c;
  background: linear-gradient(180deg, #fcf6e6 0%, #f1e0bd 100%);
  box-shadow:
    0 0 0 1px rgba(201, 151, 63, 0.65),
    0 28px 70px rgba(4, 10, 20, 0.58);
  color: #1f2d3c;
  font-family: var(--sve-font-ui, "Inter", system-ui, sans-serif);
}
.sve-arr-head {
  position: relative;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 15px 18px 14px;
  background: linear-gradient(135deg, #112134 0%, #1f3a56 100%);
  color: #f6ebd5;
  border-bottom: 3px solid #c9973f;
}
.sve-arr-head::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: -6px;
  height: 3px;
  background: var(--sve-arr-accent, #d96c2c);
  opacity: 0.9;
}
.sve-arr-eyebrow {
  display: inline-block;
  font-family: var(--sve-font-mono, ui-monospace, Consolas, monospace);
  font-size: 0.64rem;
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #f2c86c;
}
.sve-arr-head h2 {
  margin: 3px 0 0;
  font-family: var(--sve-font-display, "Fraunces", Georgia, serif);
  font-weight: 900;
  font-size: clamp(1.18rem, 2.5vw, 1.48rem);
  line-height: 1.15;
  color: #fff9ec;
}
.sve-arr-subline {
  margin: 3px 0 0;
  font-size: 0.78rem;
  color: #c8d4e2;
}
.sve-arr-close {
  appearance: none;
  flex: 0 0 auto;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 1.5px solid rgba(242, 200, 108, 0.72);
  background: rgba(255, 255, 255, 0.08);
  color: #fff6e0;
  font-size: 0.95rem;
  font-weight: 800;
  cursor: pointer;
  display: grid;
  place-items: center;
  transition: background 140ms ease, transform 140ms ease;
}
.sve-arr-close:hover {
  background: rgba(201, 62, 22, 0.88);
  border-color: #fff6e0;
}
.sve-arr-body {
  flex: 1 1 auto;
  overflow-y: auto;
  padding: 18px 20px 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

/* ---------- Phase 1: Cold Arrival Test ---------- */
.sve-arr-progress-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.sve-arr-dots {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.sve-arr-dot {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  border: 2px solid #b59a69;
  background: #fffaf0;
  color: #6d552e;
  font-family: var(--sve-font-mono, ui-monospace, Consolas, monospace);
  font-size: 0.74rem;
  font-weight: 800;
}
.sve-arr-dot.is-current {
  border-color: #c93e16;
  background: #c93e16;
  color: #fff8eb;
  box-shadow: 0 0 0 3px rgba(201, 62, 22, 0.2);
}
.sve-arr-dot.is-cold {
  border-color: #2e6b34;
  background: #2e6b34;
  color: #fff;
}
.sve-arr-dot.is-hinted {
  border-color: #c9973f;
  background: #f2cf7c;
  color: #16283c;
}
.sve-arr-dot.is-heard {
  border-color: #5b6d82;
  background: #dbe3ec;
  color: #1f2d3c;
}
.sve-arr-skip {
  appearance: none;
  border: none;
  background: transparent;
  padding: 4px 6px;
  color: #6c5228;
  font-size: 0.78rem;
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}
.sve-arr-skip:hover {
  color: #16283c;
}

.sve-arr-scene {
  position: relative;
  padding: 15px 16px;
  border-radius: 13px;
  background: #fffaf0;
  border: 1.5px solid #c9ab73;
  box-shadow: inset 0 -10px 20px -16px rgba(125, 85, 20, 0.35), 0 4px 12px rgba(22, 40, 60, 0.08);
}
.sve-arr-speaker {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 10px;
  border-radius: 999px;
  background: #16283c;
  color: #f4d37d;
  font-size: 0.7rem;
  font-weight: 800;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  margin-bottom: 8px;
}
.sve-arr-prompt {
  margin: 0;
  font-family: var(--sve-font-display, "Fraunces", Georgia, serif);
  font-size: clamp(1rem, 2.2vw, 1.15rem);
  font-weight: 600;
  line-height: 1.42;
  color: #16283c;
}
.sve-arr-cold-note {
  margin: 8px 0 0;
  font-size: 0.75rem;
  color: #5b4931;
}

.sve-arr-lifelines {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
  padding-top: 11px;
  border-top: 1px dashed #d6bd8b;
}
.sve-arr-life-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 36px;
  padding: 6px 12px;
  border-radius: 999px;
  border: 1.5px solid #16283c;
  background: #fdf6e4;
  color: #16283c;
  font-family: inherit;
  font-size: 0.79rem;
  font-weight: 700;
  cursor: pointer;
  transition: background 120ms ease, transform 120ms ease;
}
.sve-arr-life-btn:hover {
  background: #f4e1b6;
}
.sve-arr-life-btn--audio {
  background: #16283c;
  color: #fce7a2;
  border-color: #16283c;
}
.sve-arr-life-btn--audio:hover {
  background: #23415f;
}
.sve-arr-life-btn--hint {
  margin-left: auto;
  border-style: dashed;
  border-color: #9e7a3c;
  color: #6b4e1e;
  background: transparent;
}
.sve-arr-life-btn--hint:hover {
  background: rgba(201, 151, 63, 0.14);
}
.sve-arr-life-btn--hint.is-used {
  background: #f6e4b6;
  border-style: solid;
  color: #523910;
}

.sve-arr-hint-box {
  margin-top: 10px;
  padding: 9px 12px;
  border-radius: 9px;
  background: #f9ecc9;
  border: 1px solid #cfa349;
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 0.84rem;
  color: #3f2d11;
}
.sve-arr-hint-box strong {
  color: #16283c;
  font-size: 0.94rem;
}
.sve-arr-hint-box small {
  color: #6c4d19;
  font-size: 0.74rem;
}

.sve-arr-form {
  display: flex;
  gap: 8px;
  align-items: stretch;
}
.sve-arr-input {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 46px;
  padding: 10px 14px;
  border-radius: 10px;
  border: 2px solid #9d8251;
  background: #fffdf7;
  color: #16283c;
  font-family: var(--sve-font-indic, "Inter", system-ui, sans-serif);
  font-size: 1rem;
  box-shadow: inset 0 1px 3px rgba(22, 40, 60, 0.08);
}
.sve-arr-input:focus {
  outline: none;
  border-color: #16283c;
  box-shadow: 0 0 0 3px rgba(201, 151, 63, 0.35);
}
.sve-arr-send {
  appearance: none;
  flex: 0 0 auto;
  min-height: 46px;
  padding: 10px 20px;
  border-radius: 10px;
  border: 1.5px solid #a52f0e;
  background: linear-gradient(180deg, #dc4e21 0%, #c93e16 100%);
  color: #fff8eb;
  font-family: inherit;
  font-size: 0.92rem;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 2px 0 #8a270b;
  transition: transform 120ms ease, filter 120ms ease;
}
.sve-arr-send:hover {
  filter: brightness(1.06);
}
.sve-arr-send:active {
  transform: translateY(1px);
  box-shadow: 0 1px 0 #8a270b;
}

.sve-arr-feedback {
  padding: 13px 15px;
  border-radius: 12px;
  border: 1.5px solid transparent;
  display: flex;
  flex-direction: column;
  gap: 7px;
  animation: sve-arr-pop 200ms cubic-bezier(0.16, 1, 0.3, 1);
}
@keyframes sve-arr-pop {
  from { opacity: 0; transform: translateY(4px) scale(0.985); }
  to { opacity: 1; transform: none; }
}
.sve-arr-feedback.is-win {
  background: #e5f0d8;
  border-color: #3e6b34;
  color: #1d3c17;
}
.sve-arr-feedback.is-miss {
  background: #fcebd9;
  border-color: #c96c2a;
  color: #4f260c;
}
.sve-arr-fb-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  font-weight: 800;
  font-size: 0.9rem;
}
.sve-arr-fb-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 0.68rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
.sve-arr-feedback.is-win .sve-arr-fb-badge {
  background: #2e6b34;
  color: #f4ffef;
}
.sve-arr-feedback.is-miss .sve-arr-fb-badge {
  background: #c93e16;
  color: #fff6ea;
}
.sve-arr-fb-native {
  font-family: var(--sve-font-indic, "Inter", system-ui, sans-serif);
  font-size: 1.22rem;
  font-weight: 700;
  color: #16283c;
}
.sve-arr-fb-meta {
  font-size: 0.82rem;
  color: #3e4c59;
}
.sve-arr-fb-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 4px;
}

/* ---------- Phase 2: Mastery Receipt ---------- */
.sve-arr-receipt {
  position: relative;
  background: #fffcf3;
  border: 1.5px solid #16283c;
  border-radius: 12px;
  padding: 16px 16px 14px;
  box-shadow: 0 6px 20px rgba(22, 40, 60, 0.12);
}
.sve-arr-receipt::before,
.sve-arr-receipt::after {
  content: "";
  position: absolute;
  top: 64px;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #f4e5c7;
  border: 1.5px solid #16283c;
}
.sve-arr-receipt::before {
  left: -8px;
  border-left-color: transparent;
  border-bottom-color: transparent;
  transform: rotate(45deg);
}
.sve-arr-receipt::after {
  right: -8px;
  border-right-color: transparent;
  border-top-color: transparent;
  transform: rotate(45deg);
}
.sve-arr-rec-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 2px dashed #c8b080;
}
.sve-arr-rec-title {
  margin: 0;
  font-family: var(--sve-font-display, "Fraunces", Georgia, serif);
  font-size: 1.12rem;
  font-weight: 900;
  color: #16283c;
}
.sve-arr-rec-meta {
  font-family: var(--sve-font-mono, ui-monospace, Consolas, monospace);
  font-size: 0.68rem;
  font-weight: 700;
  color: #6b5229;
  letter-spacing: 0.04em;
}

.sve-arr-stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 14px;
}
.sve-arr-stat {
  padding: 8px 10px;
  border-radius: 9px;
  background: #16283c;
  color: #f6ebd5;
  text-align: center;
  border: 1px solid #35506e;
}
.sve-arr-stat small {
  display: block;
  font-family: var(--sve-font-mono, ui-monospace, Consolas, monospace);
  font-size: 0.6rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #d9be7a;
}
.sve-arr-stat strong {
  display: block;
  margin-top: 2px;
  font-family: var(--sve-font-display, "Fraunces", Georgia, serif);
  font-size: 1.12rem;
  font-weight: 900;
  color: #fff9ec;
  font-variant-numeric: tabular-nums;
}
.sve-arr-stat em {
  display: block;
  font-style: normal;
  font-size: 0.6rem;
  color: #b8c8d8;
  margin-top: 1px;
}

.sve-arr-words {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
}
.sve-arr-word {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 8px;
  align-items: center;
  padding: 10px 11px;
  border-radius: 10px;
  background: #fdf8ec;
  border: 1.5px solid #d5be90;
}
.sve-arr-word.is-owned {
  background: linear-gradient(180deg, #fbf0cf 0%, #f1dca3 100%);
  border-color: #c9973f;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.72);
}
.sve-arr-word.is-cold {
  box-shadow: inset 0 0 0 1px rgba(46, 107, 52, 0.35);
}
.sve-arr-word-main {
  min-width: 0;
}
.sve-arr-word-native {
  font-family: var(--sve-font-indic, "Inter", system-ui, sans-serif);
  font-size: 1.24rem;
  font-weight: 700;
  line-height: 1.25;
  color: #16283c;
  overflow-wrap: anywhere;
}
.sve-arr-word-phonetic {
  font-size: 0.78rem;
  font-weight: 600;
  color: #6b4e1e;
  margin-top: 1px;
}
.sve-arr-word-gloss {
  font-size: 0.76rem;
  color: #465564;
  margin-top: 1px;
}
.sve-arr-word-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  margin-top: 6px;
}
.sve-arr-stage {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  border-radius: 999px;
  font-size: 0.63rem;
  font-weight: 800;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  border: 1px solid transparent;
}
.sve-arr-stage--seen {
  background: #ece7db;
  color: #55606c;
  border-color: #ccc3b1;
}
.sve-arr-stage--tried {
  background: #fcebd2;
  color: #7d4a11;
  border-color: #d9a05b;
}
.sve-arr-stage--spoken {
  background: #dcebf5;
  color: #174363;
  border-color: #75a3c4;
}
.sve-arr-stage--owned {
  background: #16283c;
  color: #f6d574;
  border-color: #c9973f;
}
.sve-arr-cold-tag {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  border-radius: 999px;
  font-size: 0.63rem;
  font-weight: 800;
  background: #e2eeda;
  color: #26592b;
  border: 1px solid #72a676;
}
.sve-arr-cold-tag--hinted {
  background: #fbf1d6;
  color: #755013;
  border-color: #cfa349;
}
.sve-arr-speak-btn {
  appearance: none;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: 1.5px solid #16283c;
  background: #fffaf0;
  color: #16283c;
  font-size: 0.96rem;
  cursor: pointer;
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  transition: background 120ms ease, transform 120ms ease;
}
.sve-arr-speak-btn:hover {
  background: #f3dfae;
  transform: scale(1.05);
}

.sve-arr-rec-foot {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1.5px dashed #c8b080;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 0.7rem;
  color: #6b5229;
}

.sve-arr-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  justify-content: flex-end;
}
.sve-arr-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 40px;
  padding: 8px 14px;
  border-radius: 9px;
  border: 1.5px solid #16283c;
  background: #fffaf0;
  color: #16283c;
  font-family: inherit;
  font-size: 0.82rem;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 2px 0 #16283c;
  transition: transform 120ms ease, background 120ms ease;
}
.sve-arr-btn:hover {
  background: #f4e3bd;
  transform: translateY(-1px);
}
.sve-arr-btn:active {
  transform: translateY(1px);
  box-shadow: none;
}
.sve-arr-btn--navy {
  background: linear-gradient(180deg, #1f3a56 0%, #16283c 100%);
  color: #f6ebd5;
  border-color: #112134;
}
.sve-arr-btn--navy:hover {
  background: linear-gradient(180deg, #27486a 0%, #1c324a 100%);
}
.sve-arr-btn--vermilion {
  background: linear-gradient(180deg, #dc4e21 0%, #c93e16 100%);
  color: #fff8eb;
  border-color: #9e2d0c;
  box-shadow: 0 2px 0 #822409;
}
.sve-arr-btn--vermilion:hover {
  background: linear-gradient(180deg, #e55829 0%, #cf4319 100%);
}
.sve-arr-btn--ghost {
  background: transparent;
  box-shadow: none;
  border-color: #8f774d;
  color: #46371e;
}
.sve-arr-btn--ghost:hover {
  background: rgba(22, 40, 60, 0.08);
}

.sve-arr-backdrop :focus-visible {
  outline: 3px solid #a52f0e;
  outline-offset: 2px;
}

@media (max-width: 640px) {
  .sve-arr-backdrop { padding: 8px; }
  .sve-arr-body { padding: 14px; }
  .sve-arr-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .sve-arr-words { grid-template-columns: 1fr; }
  .sve-arr-form { flex-direction: column; }
  .sve-arr-actions { justify-content: stretch; }
  .sve-arr-actions .sve-arr-btn { flex: 1 1 calc(50% - 4px); }
  .sve-arr-life-btn--hint { margin-left: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .sve-arr-backdrop,
  .sve-arr-feedback,
  .sve-arr-btn,
  .sve-arr-speak-btn {
    animation: none;
    transition: none;
  }
}
@media print {
  .sve-arr-backdrop {
    position: static;
    background: #fff;
    padding: 0;
  }
  .sve-arr-close,
  .sve-arr-actions,
  .sve-arr-speak-btn {
    display: none;
  }
  .sve-arr-shell {
    max-height: none;
    width: 100%;
    box-shadow: none;
  }
}
`;

function ensureStyles(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = ARRIVAL_CSS;
  document.head.appendChild(style);
}

function esc(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normKey(s: string): string {
  return s.trim().toLowerCase();
}

function stageLabel(stage: WordStage): string {
  switch (stage) {
    case 'owned': return '★ Owned';
    case 'spoken': return 'Spoken';
    case 'tried': return 'Tried';
    case 'seen':
    default:
      return 'Seen';
  }
}

function sceneNpc(scene: JourneyScene, slot: number): { name: string; role: string } {
  switch (scene) {
    case 'ajji':
      return { name: 'Ajji', role: 'Fellow Traveller' };
    case 'tte':
      return { name: 'Station TTE', role: 'Platform Gate' };
    case 'hawker':
      return { name: 'Platform Vendor', role: 'Arrival Stall' };
    case 'halt':
    default:
      return slot === 1
        ? { name: 'Chai Vendor', role: 'Platform Stall' }
        : { name: 'Station Host', role: 'Arrival Platform' };
  }
}

function promptForTurn(route: RoutePack, target: AnchorWord, act: SpeechAct | null, slot: number): string {
  const to = route.to;
  const lang = route.language;
  if (slot === 0) {
    switch (act) {
      case 'greet':
        return `You just stepped off at ${to}! The smiling platform host waves you over — greet them warmly in ${lang}.`;
      case 'polite':
        return `The platform at ${to} is bustling with suitcases! Open politely in ${lang} so folks make room.`;
      case 'ask-where':
        return `You pause beneath the painted board at ${to}. Ask someone for directions in ${lang}.`;
      case 'thank':
        return `A friendly passenger hands down your bag at ${to}. Speak your thanks in ${lang}!`;
      default:
        return `You just stepped off at ${to}! The vendor smiles and waves you over — try opening in ${lang}.`;
    }
  }
  switch (act) {
    case 'order':
      return `Steam curls off a brass cart at ${to}. Order what you want in ${lang}!`;
    case 'negotiate':
      return `The auto wallah grins and names a steep fare outside ${to}. Bargain warmly in ${lang}!`;
    case 'numbers':
      return `A vendor at ${to} holds up fresh snacks. Ask the price or count in ${lang}!`;
    case 'time':
      return `The station bell clangs across ${to}. Check the timing in ${lang}.`;
    case 'ask-where':
      return `You are looking for the exit outside ${to}. Ask where to go in ${lang}.`;
    case 'polite':
      return `Before stepping past the crowded arch at ${to}, add a polite phrase in ${lang}.`;
    case 'thank':
      return `You take your parcel with a smile at ${to}. Close warmly with gratitude in ${lang}!`;
    case 'greet':
      return `Another cheerful stall keeper catches your eye at ${to}. Greet them in ${lang}!`;
    default:
      return slot === 2
        ? `Before you walk out of ${to}, close the conversation warmly in ${lang}!`
        : `The stall keeper leans forward at ${to} — reply in ${lang}!`;
  }
}

function buildRecordMap(records: WordRecord[]): Map<string, WordRecord> {
  const map = new Map<string, WordRecord>();
  for (const r of records) {
    map.set(normKey(r.native), r);
  }
  return map;
}

function resolveStage(
  word: AnchorWord,
  recordMap: Map<string, WordRecord>,
  state: PlayerState,
): WordStage {
  const rec = recordMap.get(normKey(word.native));
  if (rec) return rec.stage;
  if (state.clipped[word.native]?.mastered) return 'owned';
  return 'seen';
}

function pickArrivalTurns(
  route: RoutePack,
  anchors: AnchorWord[],
  records: WordRecord[],
  state: PlayerState,
): TestTurn[] {
  if (anchors.length === 0) return [];
  const phraseActs = new Map<string, SpeechAct>();
  for (const p of route.phrases) phraseActs.set(p.id, p.act);
  const recordMap = buildRecordMap(records);

  const actOf = (w: AnchorWord): SpeechAct | null => phraseActs.get(w.phraseId) ?? null;
  const journeyScore = (w: AnchorWord): number => {
    const rec = recordMap.get(normKey(w.native));
    if (rec) {
      // Slightly prefer words encountered on the train so the final test feels earned.
      if (rec.stage === 'spoken') return 3;
      if (rec.stage === 'tried') return 2.5;
      if (rec.stage === 'owned') return 1.8;
      return 2;
    }
    if (state.clipped[w.native]) return 2.2;
    return 0;
  };

  const rank = (list: AnchorWord[]): AnchorWord[] =>
    [...list].sort((a, b) => journeyScore(b) - journeyScore(a));

  const usedIds = new Set<string>();
  const usedNatives = new Set<string>();
  const picked: AnchorWord[] = [];

  const takeFrom = (predicate: (w: AnchorWord) => boolean): boolean => {
    const candidates = rank(
      anchors.filter((w) => !usedIds.has(w.id) && !usedNatives.has(normKey(w.native)) && predicate(w)),
    );
    const hit = candidates[0];
    if (!hit) return false;
    usedIds.add(hit.id);
    usedNatives.add(normKey(hit.native));
    picked.push(hit);
    return true;
  };

  // Turn 1: greeting / opening ask
  takeFrom((w) => actOf(w) === 'greet')
    || takeFrom((w) => actOf(w) === 'ask-where' || w.scene === 'ajji' || w.scene === 'tte');

  // Turn 2: order / price / stall interaction
  takeFrom((w) => {
    const a = actOf(w);
    return a === 'order' || a === 'negotiate' || a === 'numbers' || a === 'time';
  }) || takeFrom((w) => w.scene === 'hawker' || w.scene === 'halt');

  // Turn 3: thank / polite farewell (or distinct remaining scene)
  takeFrom((w) => actOf(w) === 'thank')
    || takeFrom((w) => actOf(w) === 'polite')
    || takeFrom((w) => !picked.some((p) => p.scene === w.scene));

  // Fill up to 3 cleanly if any slot missed.
  while (picked.length < Math.min(3, anchors.length)) {
    if (!takeFrom(() => true)) break;
  }

  return picked.map((target, slot) => {
    const act = actOf(target);
    const npc = sceneNpc(target.scene, slot);
    return {
      target,
      act,
      npcName: npc.name,
      npcRole: npc.role,
      prompt: promptForTurn(route, target, act, slot),
    };
  });
}

function buildRecallCopyText(route: RoutePack, anchors: AnchorWord[]): string {
  const lines = anchors.map((w, i) => `${i + 1}. "${w.gloss}"`);
  const answers = anchors.map((w, i) => `${i + 1}. ${w.native} (${w.phonetic})`);
  return [
    `Ask me these tomorrow (${route.language} · ${route.from} → ${route.to}):`,
    ...lines,
    '',
    `Peek only after trying:`,
    ...answers,
  ].join('\n');
}

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export function openArrivalFinalTest(host: HTMLElement, opts: ArrivalTestOptions): () => void {
  ensureStyles();

  const anchors = anchorWordsForRoute(opts.route);
  const initialRecords = getRouteWordRecords(opts.route.id);
  const turns = pickArrivalTurns(opts.route, anchors, initialRecords, opts.state);

  let phase: 'test' | 'receipt' = turns.length > 0 ? 'test' : 'receipt';
  let turnIdx = 0;
  let attempts = 0;
  let hintOpen = false;
  let usedHint = false;
  let draftInput = '';
  let feedback: TurnFeedback | null = null;
  let completeNotified = false;
  let destroyed = false;

  const outcomes = new Map<string, TurnOutcome>(); // anchor.id -> outcome
  const turnOutcomes: Array<TurnOutcome | null> = turns.map(() => null);

  const wrap = document.createElement('div');
  wrap.className = 'sve-arr-backdrop';
  wrap.style.setProperty('--sve-arr-accent', opts.route.accent || '#d96c2c');

  const destroy = (): void => {
    if (destroyed) return;
    destroyed = true;
    window.removeEventListener('keydown', onKey);
    wrap.remove();
  };

  const closeAndKeepRiding = (): void => {
    if (destroyed) return;
    destroy();
    opts.onKeepRiding();
  };

  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeAndKeepRiding();
    }
  };

  wrap.addEventListener('click', (e) => {
    if (e.target === wrap) closeAndKeepRiding();
  });

  const countOutcomes = (kind: TurnOutcome): number =>
    turnOutcomes.filter((o) => o === kind).length;

  const enterReceipt = (finishedTurns: boolean): void => {
    phase = 'receipt';
    render();
    if (finishedTurns && !completeNotified) {
      completeNotified = true;
      opts.onComplete?.(countOutcomes('cold'), turns.length);
    }
  };

  const advanceTurn = (): void => {
    if (turnIdx + 1 >= turns.length) {
      enterReceipt(true);
      return;
    }
    turnIdx += 1;
    attempts = 0;
    hintOpen = false;
    usedHint = false;
    draftInput = '';
    feedback = null;
    render();
  };

  const renderPhaseTest = (): void => {
    const turn = turns[turnIdx];
    const dotsHtml = turns
      .map((_, i) => {
        const out = turnOutcomes[i];
        const cls = out
          ? `is-${out}`
          : i === turnIdx
            ? 'is-current'
            : '';
        const label = out === 'cold' ? '✓' : out === 'hinted' ? '•' : out === 'heard' ? '♪' : String(i + 1);
        return `<span class="sve-arr-dot ${cls}" aria-label="Turn ${i + 1}${out ? `: ${out}` : ''}">${label}</span>`;
      })
      .join('');

    const matched = feedback?.kind === 'matched';
    const showSoftExit = !matched && attempts >= 1;
    const hintBoxHtml = hintOpen
      ? `
        <div class="sve-arr-hint-box" role="note">
          <span>Hint:</span>
          <strong>${esc(turn.target.phonetic)}</strong>
          <span>— “${esc(turn.target.gloss)}”</span>
          <small>(Marked as hinted so cold recalls stay honest.)</small>
        </div>
      `
      : '';

    let feedbackHtml = '';
    if (feedback?.kind === 'matched') {
      const nextLabel = turnIdx + 1 >= turns.length ? 'See My Words Receipt ›' : 'Next Turn ›';
      feedbackHtml = `
        <div class="sve-arr-feedback is-win" role="status">
          <div class="sve-arr-fb-title">
            <span>${feedback.usedHint ? 'Nice recovery — you landed it!' : `Spot on! You said that cold at ${esc(opts.route.to)}!`}</span>
            <span class="sve-arr-fb-badge">${feedback.usedHint ? 'With hint' : '✓ Said cold!'}</span>
          </div>
          <div class="sve-arr-fb-native" lang="${esc(opts.route.lang)}">${esc(turn.target.native)}</div>
          <div class="sve-arr-fb-meta">${esc(turn.target.phonetic)} — ${esc(turn.target.gloss)}</div>
          <div class="sve-arr-fb-actions">
            <button type="button" class="sve-arr-life-btn sve-arr-life-btn--audio" data-arr-play="0.95">🔊 Hear again</button>
            <button type="button" class="sve-arr-btn sve-arr-btn--vermilion" data-arr-next>${nextLabel}</button>
          </div>
        </div>
      `;
    } else if (feedback?.kind === 'miss' && feedback.repair) {
      const r = feedback.repair;
      const badgeText = feedback.englishOnly
        ? 'English slipped out!'
        : attempts >= 2
          ? 'No worries — hear it!'
          : 'Playful miss — try once more';
      const titleText =
        attempts >= 2 && r.targetWord.id === turn.target.id
          ? r.retryPrompt
          : feedback.englishOnly
            ? `Give it another try in ${opts.route.language} — zero rush!`
            : `Not quite that phrase — try once more in ${opts.route.language}!`;
      feedbackHtml = `
        <div class="sve-arr-feedback is-miss" role="status">
          <div class="sve-arr-fb-title">
            <span>${esc(titleText)}</span>
            <span class="sve-arr-fb-badge">${esc(badgeText)}</span>
          </div>
          <div class="sve-arr-fb-native" lang="${esc(opts.route.lang)}">${esc(r.npcLine)}</div>
          <div class="sve-arr-fb-meta"><em>${esc(r.npcPhonetic)}</em> — ${esc(r.npcGloss)}</div>
          ${attempts >= 2 ? `
            <div class="sve-arr-fb-meta">
              Target word: <strong lang="${esc(opts.route.lang)}">${esc(turn.target.native)}</strong> (${esc(turn.target.phonetic)} — ${esc(turn.target.gloss)})
            </div>
          ` : ''}
          <div class="sve-arr-fb-actions">
            <button type="button" class="sve-arr-life-btn sve-arr-life-btn--audio" data-arr-play="0.82">🔊 Hear Target</button>
            ${showSoftExit ? `<button type="button" class="sve-arr-btn sve-arr-btn--navy" data-arr-hear-continue>Hear &amp; Continue ›</button>` : ''}
          </div>
        </div>
      `;
    }

    wrap.innerHTML = `
      <section class="sve-arr-shell" role="dialog" aria-modal="true" aria-label="Arrival Final Test at ${esc(opts.route.to)}">
        <header class="sve-arr-head">
          <div>
            <span class="sve-arr-eyebrow">ARRIVAL FINAL TEST · ${esc(opts.route.trainNo)} · ${esc(opts.route.to.toUpperCase())}</span>
            <h2>You Made It to ${esc(opts.route.to)}!</h2>
            <p class="sve-arr-subline">3 quick cold turns in ${esc(opts.route.language)} — zero dominoes, zero pressure.</p>
          </div>
          <button type="button" class="sve-arr-close" data-arr-close aria-label="Close arrival test">✕</button>
        </header>

        <div class="sve-arr-body">
          <div class="sve-arr-progress-row">
            <div class="sve-arr-dots" aria-label="Turn ${turnIdx + 1} of ${turns.length}">
              ${dotsHtml}
            </div>
            <button type="button" class="sve-arr-skip" data-arr-skip>Skip straight to my words ›</button>
          </div>

          <div class="sve-arr-scene">
            <div class="sve-arr-speaker">${esc(turn.npcName)} · ${esc(turn.npcRole)}</div>
            <p class="sve-arr-prompt">${esc(turn.prompt)}</p>
            <p class="sve-arr-cold-note">Type it in ${esc(opts.route.language)} or romanised letters — or listen first.</p>

            <div class="sve-arr-lifelines">
              <button type="button" class="sve-arr-life-btn sve-arr-life-btn--audio" data-arr-play="1">🔊 Hear Voice</button>
              <button type="button" class="sve-arr-life-btn" data-arr-play="0.72">🐢 0.72×</button>
              <button type="button" class="sve-arr-life-btn sve-arr-life-btn--hint ${usedHint ? 'is-used' : ''}" data-arr-hint>
                ${hintOpen ? 'Hint shown' : 'Peek hint'}
              </button>
            </div>
            ${hintBoxHtml}
          </div>

          ${!matched ? `
            <form class="sve-arr-form" data-arr-form>
              <input
                type="text"
                class="sve-arr-input"
                data-arr-input
                value="${esc(draftInput)}"
                placeholder="Type your ${esc(opts.route.language)} reply…"
                autocomplete="off"
                autocapitalize="off"
                spellcheck="false"
                aria-label="Your ${esc(opts.route.language)} reply"
              />
              <button type="submit" class="sve-arr-send">Say it</button>
            </form>
          ` : ''}

          ${feedbackHtml}
        </div>
      </section>
    `;

    wrap.querySelector('[data-arr-close]')?.addEventListener('click', closeAndKeepRiding);
    wrap.querySelector('[data-arr-skip]')?.addEventListener('click', () => enterReceipt(false));

    wrap.querySelectorAll<HTMLButtonElement>('[data-arr-play]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pace = Number(btn.dataset.arrPlay || '1');
        opts.onPlayWord(turn.target.native, turn.npcName, Number.isFinite(pace) ? pace : 1);
      });
    });

    wrap.querySelector('[data-arr-hint]')?.addEventListener('click', () => {
      if (!hintOpen) {
        hintOpen = true;
        usedHint = true;
        render();
      }
    });

    wrap.querySelector('[data-arr-next]')?.addEventListener('click', advanceTurn);

    wrap.querySelector('[data-arr-hear-continue]')?.addEventListener('click', () => {
      opts.onPlayWord(turn.target.native, turn.npcName, 0.85);
      recordWordProgress({
        route: opts.route,
        native: turn.target.native,
        phonetic: turn.target.phonetic,
        gloss: turn.target.gloss,
        stage: 'seen',
        viaVoice: false,
      });
      outcomes.set(turn.target.id, 'heard');
      turnOutcomes[turnIdx] = 'heard';
      advanceTurn();
    });

    const inputEl = wrap.querySelector<HTMLInputElement>('[data-arr-input]');
    inputEl?.addEventListener('input', () => {
      draftInput = inputEl.value;
    });

    const formEl = wrap.querySelector<HTMLFormElement>('[data-arr-form]');
    formEl?.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = (inputEl?.value ?? draftInput).trim();
      if (!text) {
        inputEl?.focus();
        return;
      }
      draftInput = text;
      const check = checkRecallMatch(text, [turn.target]);
      if (check.matched) {
        const outcome: TurnOutcome = usedHint ? 'hinted' : 'cold';
        recordWordProgress({
          route: opts.route,
          native: turn.target.native,
          phonetic: turn.target.phonetic,
          gloss: turn.target.gloss,
          stage: usedHint ? 'tried' : 'owned',
          viaVoice: false,
        });
        outcomes.set(turn.target.id, outcome);
        turnOutcomes[turnIdx] = outcome;
        feedback = { kind: 'matched', usedHint, englishOnly: false };
      } else {
        attempts += 1;
        const repair = funnyMisunderstanding(opts.route, 'halt', text);
        feedback = {
          kind: 'miss',
          usedHint,
          englishOnly: check.englishOnly,
          repair,
        };
      }
      render();
    });

    // Focus input while answering, or Next button once matched.
    if (matched) {
      wrap.querySelector<HTMLButtonElement>('[data-arr-next]')?.focus();
    } else {
      inputEl?.focus();
    }
  };

  const renderPhaseReceipt = (): void => {
    const records = getRouteWordRecords(opts.route.id);
    const recordMap = buildRecordMap(records);

    const rows = anchors.map((w) => {
      const stage = resolveStage(w, recordMap, opts.state);
      const outcome = outcomes.get(w.id) ?? null;
      return { word: w, stage, outcome };
    });

    const ownedCount = rows.filter((r) => r.stage === 'owned').length;
    const coldCount = countOutcomes('cold');
    const hintedCount = countOutcomes('hinted');
    const stampTotal = Math.max(3, opts.state.stamps.length);
    const stampCount = opts.state.stamps.filter(Boolean).length;
    const dateLabel = new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    const wordsHtml = rows
      .map(({ word: w, stage, outcome }) => {
        const coldTag =
          outcome === 'cold'
            ? `<span class="sve-arr-cold-tag">✓ Said cold!</span>`
            : outcome === 'hinted'
              ? `<span class="sve-arr-cold-tag sve-arr-cold-tag--hinted">✓ Said w/ hint</span>`
              : '';
        return `
          <article class="sve-arr-word ${stage === 'owned' ? 'is-owned' : ''} ${outcome === 'cold' ? 'is-cold' : ''}">
            <div class="sve-arr-word-main">
              <div class="sve-arr-word-native" lang="${esc(opts.route.lang)}">${esc(w.native)}</div>
              <div class="sve-arr-word-phonetic">${esc(w.phonetic)}</div>
              <div class="sve-arr-word-gloss">${esc(w.gloss)}</div>
              <div class="sve-arr-word-tags">
                <span class="sve-arr-stage sve-arr-stage--${stage}">${stageLabel(stage)}</span>
                ${coldTag}
              </div>
            </div>
            <button
              type="button"
              class="sve-arr-speak-btn"
              data-arr-word-play="${esc(w.native)}"
              aria-label="Hear ${esc(w.phonetic)}"
              title="Hear pronunciation"
            >🔊</button>
          </article>
        `;
      })
      .join('');

    wrap.innerHTML = `
      <section class="sve-arr-shell" role="dialog" aria-modal="true" aria-label="You Can Now SAY These — ${esc(opts.route.language)} Receipt">
        <header class="sve-arr-head">
          <div>
            <span class="sve-arr-eyebrow">MASTERY RECEIPT · ${esc(opts.route.trainName.toUpperCase())}</span>
            <h2>You Can Now SAY These!</h2>
            <p class="sve-arr-subline">${esc(opts.route.from)} → ${esc(opts.route.to)} · ${esc(opts.route.language)} (${esc(opts.route.nativeName)})</p>
          </div>
          <button type="button" class="sve-arr-close" data-arr-close aria-label="Close mastery receipt">✕</button>
        </header>

        <div class="sve-arr-body">
          <div class="sve-arr-receipt">
            <div class="sve-arr-rec-head">
              <h3 class="sve-arr-rec-title">Swarna Vana Express · Pocket Phrase Ticket</h3>
              <span class="sve-arr-rec-meta">TRAIN ${esc(opts.route.trainNo)} · ${esc(dateLabel)}</span>
            </div>

            <div class="sve-arr-stats">
              <div class="sve-arr-stat">
                <small>Cold Recalls</small>
                <strong>${coldCount}/${turns.length}</strong>
                ${hintedCount > 0 ? `<em>+${hintedCount} hinted</em>` : ''}
              </div>
              <div class="sve-arr-stat">
                <small>Owned</small>
                <strong>${ownedCount}/${anchors.length}</strong>
              </div>
              <div class="sve-arr-stat">
                <small>Stamps</small>
                <strong>${stampCount}/${stampTotal}</strong>
              </div>
              <div class="sve-arr-stat">
                <small>Wallet</small>
                <strong>₹${opts.state.wallet}</strong>
              </div>
            </div>

            <div class="sve-arr-words">
              ${wordsHtml || `<p class="sve-arr-cold-note">No anchor words found for this route yet.</p>`}
            </div>

            <div class="sve-arr-rec-foot">
              <span>Indian Railways souvenir check · Zero flashcards harmed</span>
              <span>Try recalling tomorrow without peeking!</span>
            </div>
          </div>

          <div class="sve-arr-actions">
            <button type="button" class="sve-arr-btn sve-arr-btn--vermilion" data-arr-postcard>🖼️ Download Postcard</button>
            <button type="button" class="sve-arr-btn" data-arr-copy>📋 Copy Recall Check</button>
            <button type="button" class="sve-arr-btn sve-arr-btn--navy" data-arr-board>Board another express</button>
            <button type="button" class="sve-arr-btn sve-arr-btn--ghost" data-arr-ride>Keep riding</button>
          </div>
        </div>
      </section>
    `;

    wrap.querySelector('[data-arr-close]')?.addEventListener('click', closeAndKeepRiding);
    wrap.querySelector('[data-arr-ride]')?.addEventListener('click', closeAndKeepRiding);
    wrap.querySelector('[data-arr-postcard]')?.addEventListener('click', () => {
      destroy();
      opts.onOpenPostcard();
    });
    wrap.querySelector('[data-arr-board]')?.addEventListener('click', () => {
      destroy();
      opts.onBoardAnother();
    });

    wrap.querySelectorAll<HTMLButtonElement>('[data-arr-word-play]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const text = btn.dataset.arrWordPlay ?? '';
        if (text) opts.onPlayWord(text, 'Ajji', 0.92);
      });
    });

    const copyBtn = wrap.querySelector<HTMLButtonElement>('[data-arr-copy]');
    copyBtn?.addEventListener('click', () => {
      const payload = buildRecallCopyText(opts.route, anchors);
      void copyTextSafe(payload).then((ok) => {
        if (!copyBtn || destroyed) return;
        copyBtn.textContent = ok ? '✓ Recall Check Copied!' : 'Copy unavailable';
        window.setTimeout(() => {
          if (!destroyed && copyBtn.isConnected) {
            copyBtn.textContent = '📋 Copy Recall Check';
          }
        }, 2200);
      });
    });
  };

  const render = (): void => {
    if (destroyed) return;
    if (phase === 'test') renderPhaseTest();
    else renderPhaseReceipt();
  };

  window.addEventListener('keydown', onKey);
  host.appendChild(wrap);
  render();
  return destroy;
}
