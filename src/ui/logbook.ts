// Zero-Spoiler Logbook of Hypotheses (Outer Wilds × Chants of Sennaar)
// Archival Indian Railways brass-bound field-notebook modal with 3 crisp tabs:
//   1. Hypotheses      — zero-spoiler word cards, editable guesses, fading hints, brass-gold seals
//   2. Gossip & Kinship — live NPC kinship meters (Stranger -> Apna!), Hades badges, active rumors
//   3. Telegrams       — vintage Indian Post-and-Telegraph slips + live Sarvam-105B rumor generator

import './styles/panels-rest.css';
import type {
  ApnaSnapshot as ContractApnaSnapshot,
  CliffhangerTelegram as ContractTelegram,
  LangCode,
  RoutePack,
} from '../../shared/contracts';
import {
  addRumor,
  addTelegram,
  getKinshipTier,
  mergeServerApna,
  saveApnaState,
  setWordGuess,
  type ApnaState,
  type CliffhangerTelegram,
  type LogbookEntry,
  type ServerTelegramLike,
} from '../state/apnaState';

export type LogbookTab = 'hypotheses' | 'gossip' | 'telegrams';

export interface GenerateTelegramPayload {
  telegram: ContractTelegram | ServerTelegramLike;
  rumor?: string;
  apna?: ContractApnaSnapshot;
}

export interface LogbookOptions {
  state: ApnaState;
  route?: Pick<RoutePack, 'id' | 'language' | 'nativeName' | 'trainName' | 'trainNo' | 'halt' | 'lang'>;
  lang?: LangCode;
  initialTab?: LogbookTab;
  /** Play Bulbul / TTS voice for an overheard word or phrase. */
  onSpeak?: (text: string, npcName?: string) => void | Promise<void>;
  /** Generate a live cliffhanger telegram / rumor via Sarvam-105B (accepts raw generate_event response too). */
  onGenerateTelegram?: () => Promise<
    CliffhangerTelegram | ContractTelegram | ServerTelegramLike | GenerateTelegramPayload | string | null | undefined
  >;
  /** Optional callback fired whenever the player edits a word hypothesis. */
  onGuessChange?: (wordId: string, guess: string) => void;
  /** Close the logbook modal cleanly. */
  onClose: () => void;
  /** Optional list of default NPC names to display in Kinship meters if not yet scored. */
  knownNpcs?: string[];
}

export interface LogbookHandle {
  close: () => void;
  setTab: (tab: LogbookTab) => void;
  refresh: (nextState?: ApnaState) => void;
}

const STYLE_ID = 'sve-logbook-styles';

function esc(s: string | undefined | null): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatNpcLabel(raw: string): string {
  const s = String(raw || '').trim();
  if (!s) return 'Passenger';
  if (s === s.toLowerCase() && /[-_]/.test(s)) {
    return s
      .split(/[-_]+/)
      .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
      .join(' ');
  }
  return s;
}

function formatStampTime(ts: number): string {
  try {
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return 'JUNCTION';
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return 'JUNCTION';
  }
}

function injectStyles(): void {
  if (typeof document === 'undefined') return;
  const css = `
.sve-lb-backdrop{
  position:fixed;inset:0;z-index:112;
  background:rgba(15,25,38,.66);
  display:flex;align-items:center;justify-content:center;
  padding:16px;
}
.sve-lb-book{
  position:relative;
  width:min(940px,96vw);
  max-height:90dvh;
  display:flex;flex-direction:column;
  background:#F6ECD9;
  color:#33241A;
  border:3px solid #33241A;
  border-top:7px solid #C89A3D;
  border-left:10px solid #16283C;
  border-radius:14px;
  box-shadow:0 26px 68px rgba(10,18,28,.55),inset 0 0 0 1px rgba(200,154,61,.45);
  overflow:hidden;
  font-family:"Inter","Noto Sans","Noto Sans Devanagari","Noto Sans Kannada","Noto Sans Tamil","Noto Sans Malayalam","Noto Sans Bengali","Noto Sans Telugu","Noto Sans Gujarati","Noto Sans Gurmukhi","Noto Sans Oriya","Nirmala UI",system-ui,sans-serif;
  animation:sve-lb-open .22s cubic-bezier(.16,1,.3,1);
}
.sve-lb-book *{box-sizing:border-box}
@keyframes sve-lb-open{from{transform:translateY(14px) scale(.985);opacity:.4}to{transform:none;opacity:1}}

/* Brass-bound notebook header */
.sve-lb-head{
  flex:0 0 auto;
  display:flex;align-items:center;justify-content:space-between;gap:12px;
  padding:12px 18px;
  background:#16283C;
  color:#F6ECD9;
  border-bottom:2px solid #C89A3D;
}
.sve-lb-titlewrap{display:flex;align-items:center;gap:11px;min-width:0}
.sve-lb-crest{
  width:38px;height:38px;border-radius:9px;flex:none;
  border:2px solid #C89A3D;
  background:#1f3852;
  color:#E8C36B;
  display:grid;place-items:center;font-size:1.15rem;
}
.sve-lb-title{
  margin:0;
  font-family:"Fraunces",Georgia,serif;
  font-size:1.22rem;line-height:1.12;
  color:#F6ECD9;letter-spacing:.01em;
}
.sve-lb-sub{
  display:block;font-size:.74rem;color:#C8D3DF;margin-top:2px;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
}
.sve-lb-head-right{display:flex;align-items:center;gap:8px;flex:none}
.sve-lb-seal-pill{
  font-size:.7rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase;
  color:#2B1D08;background:#E8C36B;border:1.5px solid #8A621C;
  border-radius:999px;padding:3px 10px;white-space:nowrap;
}
.sve-lb-close{
  width:34px;height:34px;border-radius:8px;
  border:1.5px solid rgba(200,154,61,.65);
  background:#203850;color:#F6ECD9;
  font-size:1rem;font-weight:800;cursor:pointer;
  display:grid;place-items:center;
}
.sve-lb-close:hover{background:#2c4d70}
.sve-lb-book button:focus-visible,.sve-lb-book input:focus-visible{
  outline:3px solid #C93E16;outline-offset:2px;
}

/* Ledger tab bar */
.sve-lb-tabs{
  flex:0 0 auto;
  display:flex;align-items:center;gap:6px;flex-wrap:wrap;
  padding:8px 16px;
  background:#EAD8B5;
  border-bottom:2px solid #33241A;
}
.sve-lb-tab{
  display:inline-flex;align-items:center;gap:6px;
  border:1.5px solid transparent;
  background:transparent;color:#33241A;
  font:inherit;font-size:.82rem;font-weight:800;
  padding:7px 14px;border-radius:8px;cursor:pointer;
  transition:background .14s ease,color .14s ease;
}
.sve-lb-tab:hover{background:rgba(22,40,60,.08)}
.sve-lb-tab[aria-selected="true"]{
  background:#16283C;color:#F6ECD9;border-color:#C89A3D;
}
.sve-lb-tab-count{
  font-size:.68rem;font-weight:800;
  padding:1px 6px;border-radius:999px;
  background:rgba(51,36,26,.12);color:#33241A;
}
.sve-lb-tab[aria-selected="true"] .sve-lb-tab-count{
  background:#C89A3D;color:#16283C;
}

/* Ruled notebook body */
.sve-lb-body{
  flex:1 1 auto;overflow-y:auto;
  padding:16px 18px 22px;
  display:flex;flex-direction:column;gap:14px;
  background-color:#F6ECD9;
  background-image:repeating-linear-gradient(
    to bottom,
    transparent 0px,
    transparent 31px,
    rgba(200,154,61,.13) 31px,
    rgba(200,154,61,.13) 32px
  );
}

/* Filter / Summary bar */
.sve-lb-toolbar{
  display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;
  background:#FDF8EC;border:1.5px solid #C89A3D;border-radius:10px;
  padding:9px 12px;
}
.sve-lb-rule-note{
  font-size:.76rem;color:#4E3A2A;line-height:1.35;margin:0;
}
.sve-lb-rule-note strong{color:#16283C}
.sve-lb-filters{display:flex;gap:6px;flex-wrap:wrap}
.sve-lb-chip{
  border:1.5px solid #B69B66;background:#F6ECD9;color:#33241A;
  font:inherit;font-size:.73rem;font-weight:800;
  padding:4px 10px;border-radius:999px;cursor:pointer;
}
.sve-lb-chip.active{
  background:#C93E16;border-color:#8A270B;color:#FDF8EC;
}

/* Hypotheses grid */
.sve-lb-grid{
  display:grid;
  grid-template-columns:repeat(auto-fill,minmax(265px,1fr));
  gap:12px;
}
.sve-lb-card{
  position:relative;
  display:flex;flex-direction:column;gap:9px;
  background:#FDF8EC;
  border:2px solid #33241A;
  border-radius:11px;
  padding:12px 13px;
  box-shadow:0 3px 0 rgba(51,36,26,.18);
}
.sve-lb-card--sealed{
  background:#FFF6DC;
  border-color:#C89A3D;
  box-shadow:0 0 0 2px rgba(200,154,61,.35),0 4px 14px rgba(200,154,61,.28);
}
.sve-lb-card-top{
  display:flex;align-items:flex-start;justify-content:space-between;gap:8px;
}
.sve-lb-native{
  font-family:"Fraunces","Noto Sans Devanagari","Noto Sans Kannada","Noto Sans Tamil","Noto Sans Malayalam","Noto Sans Bengali","Noto Sans Telugu","Noto Sans Gujarati","Noto Sans Gurmukhi","Noto Sans Oriya","Nirmala UI",serif;
  font-size:1.38rem;font-weight:800;line-height:1.22;color:#16283C;
  overflow-wrap:anywhere;
}
.sve-lb-meta-row{
  display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:2px;
}
.sve-lb-origin{
  font-size:.66rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase;
  color:#7A5416;background:#F2E3BE;border:1px solid #C89A3D;
  border-radius:999px;padding:1px 7px;
}
.sve-lb-seal-banner{
  display:inline-flex;align-items:center;gap:5px;
  background:#C89A3D;color:#16283C;
  border:1.5px solid #7A5416;border-radius:7px;
  padding:4px 8px;font-size:.7rem;font-weight:900;letter-spacing:.02em;
}
.sve-lb-gloss-revealed{
  font-size:.9rem;font-weight:800;color:#2E5A27;
  background:#E7F0DD;border:1px solid #6E915E;border-radius:7px;
  padding:5px 9px;
}
.sve-lb-speak{
  flex:none;
  display:inline-flex;align-items:center;gap:4px;
  border:1.5px solid #16283C;background:#16283C;color:#F6ECD9;
  font:inherit;font-size:.72rem;font-weight:800;
  padding:5px 9px;border-radius:8px;cursor:pointer;white-space:nowrap;
}
.sve-lb-speak:hover{background:#233e5b}

.sve-lb-scaffold{
  display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;
  padding:6px 8px;border-radius:8px;
  background:#F2E6CD;border:1px dashed #B69B66;
}
.sve-lb-scaffold--locked{
  background:#F9E3DA;border:1.5px solid #C93E16;
}
.sve-lb-hint-btn{
  border:1.5px solid #C89A3D;background:#FDF8EC;color:#33241A;
  font:inherit;font-size:.72rem;font-weight:800;
  padding:3px 9px;border-radius:999px;cursor:pointer;
}
.sve-lb-hint-btn:hover{background:#F3E0B2}
.sve-lb-hint-text{
  font-size:.78rem;font-weight:700;font-style:italic;color:#16283C;
}
.sve-lb-locked-badge{
  display:inline-flex;align-items:center;gap:5px;
  font-size:.69rem;font-weight:900;letter-spacing:.05em;text-transform:uppercase;
  color:#A52F0E;
}
.sve-lb-uses{
  font-size:.68rem;font-weight:700;color:#5A4331;white-space:nowrap;
}

.sve-lb-clues{
  margin:0;padding:0 0 0 16px;
  display:flex;flex-direction:column;gap:3px;
  font-size:.76rem;color:#463223;line-height:1.35;
}
.sve-lb-clues-label{
  font-size:.64rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;
  color:#7A5416;margin-bottom:2px;display:block;
}

.sve-lb-guess-wrap{
  margin-top:auto;
  display:flex;flex-direction:column;gap:3px;
}
.sve-lb-guess-label{
  display:flex;justify-content:space-between;align-items:center;
  font-size:.66rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#4E3A2A;
}
.sve-lb-saved-note{
  font-size:.64rem;color:#2E5A27;font-weight:800;opacity:0;transition:opacity .18s ease;
}
.sve-lb-saved-note.show{opacity:1}
.sve-lb-guess-input{
  width:100%;
  border:1.5px solid #8A6D47;background:#FFFDF6;color:#33241A;
  font:inherit;font-size:.82rem;font-weight:600;
  padding:7px 9px;border-radius:7px;
}
.sve-lb-guess-input::placeholder{color:#8E7762;font-style:italic}
.sve-lb-card--sealed .sve-lb-guess-input{
  background:#FDF3D1;border-color:#C89A3D;
}

/* Gossip & Kinship tab */
.sve-lb-section{
  background:#FDF8EC;
  border:2px solid #33241A;
  border-radius:12px;
  padding:13px 15px;
  display:flex;flex-direction:column;gap:10px;
}
.sve-lb-sec-head{
  display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;
  padding-bottom:6px;border-bottom:1.5px dashed #C89A3D;
}
.sve-lb-sec-title{
  margin:0;
  font-family:"Fraunces",Georgia,serif;
  font-size:1.02rem;color:#16283C;
}
.sve-lb-sec-count{
  font-size:.7rem;font-weight:800;letter-spacing:.05em;text-transform:uppercase;
  color:#7A5416;background:#F2E3BE;border:1px solid #C89A3D;
  border-radius:999px;padding:2px 8px;
}

.sve-lb-kin-list{display:flex;flex-direction:column;gap:10px}
.sve-lb-kin-card{
  background:#F6ECD9;border:1.5px solid #C89A3D;border-radius:10px;padding:10px 12px;
}
.sve-lb-kin-top{
  display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;
}
.sve-lb-kin-name{font-weight:800;color:#16283C;font-size:.9rem}
.sve-lb-tier-pill{
  font-size:.69rem;font-weight:900;letter-spacing:.05em;text-transform:uppercase;
  padding:2px 8px;border-radius:999px;border:1.5px solid currentColor;background:#FDF8EC;
}
.sve-lb-meter{
  position:relative;height:11px;border-radius:999px;
  background:#E3D2AE;border:1px solid #8A6D47;overflow:hidden;
}
.sve-lb-meter > i{
  display:block;height:100%;border-radius:999px;transition:width .28s ease;
}
.sve-lb-scale{
  display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin-top:4px;
  font-size:.62rem;font-weight:700;color:#6A533E;text-align:center;
}
.sve-lb-scale span.active{color:#16283C;font-weight:900}

.sve-lb-badges{
  display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:9px;
}
.sve-lb-badge-tag{
  display:flex;flex-direction:column;gap:3px;
  background:#FFF2EC;border:2px solid #C93E16;border-radius:10px;
  padding:9px 11px;box-shadow:2px 2px 0 rgba(201,62,22,.22);
}
.sve-lb-badge-title{
  font-family:"Fraunces",Georgia,serif;font-weight:800;font-size:.92rem;color:#9B2C0D;
}
.sve-lb-badge-reason{font-size:.76rem;color:#463223;line-height:1.35}
.sve-lb-badge-npc{
  font-size:.64rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#7A5416;margin-top:2px;
}

.sve-lb-rumors{
  list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:7px;
}
.sve-lb-rumor{
  background:#F6ECD9;border-left:4px solid #C89A3D;border-radius:0 8px 8px 0;
  padding:7px 11px;font-size:.82rem;color:#33241A;line-height:1.4;
}

/* Telegrams tab — Vintage Indian Post & Telegraph */
.sve-lb-tg-bar{
  display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;
  background:#FDF8EC;border:1.5px solid #C89A3D;border-radius:10px;padding:10px 13px;
}
.sve-lb-gen-btn{
  border:2px solid #33241A;background:#C93E16;color:#FDF8EC;
  font:inherit;font-size:.82rem;font-weight:900;
  padding:8px 14px;border-radius:9px;cursor:pointer;
  box-shadow:0 2px 0 #33241A;
}
.sve-lb-gen-btn:hover:not([disabled]){background:#B0330F}
.sve-lb-gen-btn[disabled]{opacity:.6;cursor:wait}
.sve-lb-tg-status{
  font-size:.76rem;color:#5A4331;margin:0;font-weight:700;
}
.sve-lb-tg-status.err{color:#A52F0E}

.sve-lb-tg-list{display:flex;flex-direction:column;gap:12px}
.sve-lb-tg-slip{
  position:relative;
  background:#F8EFE0;
  border:2px solid #33241A;
  border-radius:4px;
  padding:13px 16px 14px;
  box-shadow:0 4px 0 rgba(51,36,26,.16);
}
.sve-lb-tg-slip::before{
  content:"";
  display:block;height:4px;margin:-13px -16px 10px;
  background:repeating-linear-gradient(90deg,#16283C 0 12px,#C89A3D 12px 24px);
}
.sve-lb-tg-head{
  display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;
  padding-bottom:6px;margin-bottom:8px;
  border-bottom:2px solid #16283C;
}
.sve-lb-tg-agency{
  font-size:.66rem;font-weight:900;letter-spacing:.14em;text-transform:uppercase;color:#16283C;
}
.sve-lb-tg-stamp{
  font-size:.62rem;font-weight:900;letter-spacing:.1em;text-transform:uppercase;
  color:#A52F0E;border:1.5px solid #C93E16;border-radius:4px;
  padding:1px 6px;transform:rotate(-2deg);
}
.sve-lb-tg-title{
  margin:0 0 5px;
  font-family:"Fraunces",Georgia,serif;font-size:1.02rem;color:#16283C;
}
.sve-lb-tg-body{
  margin:0;
  font-family:ui-monospace,"SF Mono","Cascadia Mono",Consolas,monospace;
  font-size:.84rem;line-height:1.5;color:#2E2118;
  white-space:pre-wrap;
}
.sve-lb-tg-foot{
  display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;
  margin-top:9px;padding-top:6px;border-top:1px dashed #9D855E;
  font-size:.68rem;font-weight:700;color:#624C36;text-transform:uppercase;letter-spacing:.05em;
}

.sve-lb-empty{
  background:#FDF8EC;border:1.5px dashed #B69B66;border-radius:10px;
  padding:16px;font-size:.84rem;color:#5A4331;line-height:1.45;text-align:center;
}

@media (max-width:680px){
  .sve-lb-book{max-height:94dvh;border-left-width:6px}
  .sve-lb-head{padding:10px 12px}
  .sve-lb-body{padding:12px}
  .sve-lb-grid{grid-template-columns:1fr}
}
`;
  const existing = document.getElementById(STYLE_ID);
  if (existing) {
    if (existing.textContent !== css) existing.textContent = css;
    return;
  }
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = css;
  document.head.appendChild(style);
}

/**
 * Mount the Zero-Spoiler Logbook of Hypotheses modal into `container`.
 */
export function renderLogbook(container: HTMLElement, opts: LogbookOptions): LogbookHandle {
  injectStyles();

  let state = opts.state;
  const routeId = opts.route?.id ?? state.routeId ?? 'default';
  const lang = opts.lang ?? opts.route?.lang ?? 'en-IN';
  let activeTab: LogbookTab = opts.initialTab ?? 'hypotheses';
  let filter: 'all' | 'fogged' | 'sealed' = 'all';
  const revealedHints = new Set<string>();
  let tgBusy = false;
  let tgStatusMsg = '';
  let tgStatusErr = false;
  let closed = false;

  const backdrop = document.createElement('div');
  backdrop.className = 'sve-lb-backdrop';
  backdrop.setAttribute('data-lb-backdrop', 'true');

  const cleanup = () => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKeyDown);
    backdrop.remove();
    opts.onClose();
  };

  const onKeyDown = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      cleanup();
    }
  };

  backdrop.addEventListener('click', (ev) => {
    if (ev.target === backdrop) cleanup();
  });
  document.addEventListener('keydown', onKeyDown);

  const getEntries = (): LogbookEntry[] => {
    const list = Object.values(state.logbook ?? {});
    list.sort((a, b) => {
      if (a.sealed !== b.sealed) return a.sealed ? 1 : -1;
      return (b.updatedAt ?? 0) - (a.updatedAt ?? 0);
    });
    if (filter === 'fogged') return list.filter((e) => !e.sealed);
    if (filter === 'sealed') return list.filter((e) => e.sealed);
    return list;
  };

  const renderHypothesesTab = (): string => {
    const allEntries = Object.values(state.logbook ?? {});
    const sealedCount = allEntries.filter((e) => e.sealed).length;
    const entries = getEntries();

    const cardsHtml = entries.length
      ? `<div class="sve-lb-grid">
          ${entries
            .map((entry) => {
              const showHint = !entry.sealed && !entry.hintStripped && revealedHints.has(entry.wordId);
              const originParts = [entry.coach, entry.speaker].filter(Boolean).join(' · ');
              const clues =
                entry.heardClues && entry.heardClues.length
                  ? entry.heardClues
                  : ['Overheard on the coach — replay the voice and watch physical cues nearby.'];
              return `
                <article class="sve-lb-card${entry.sealed ? ' sve-lb-card--sealed' : ''}" data-word-id="${esc(entry.wordId)}">
                  <div class="sve-lb-card-top">
                    <div style="min-width:0">
                      <div class="sve-lb-native" lang="${esc(lang)}">${esc(entry.native)}</div>
                      <div class="sve-lb-meta-row">
                        ${originParts ? `<span class="sve-lb-origin">${esc(originParts)}</span>` : ''}
                        <span class="sve-lb-uses">${entry.uses === 0 ? 'Un-deployed' : `Used ${entry.uses}×`}</span>
                      </div>
                    </div>
                    ${
                      opts.onSpeak
                        ? `<button type="button" class="sve-lb-speak" data-lb-speak="${esc(entry.wordId)}" aria-label="Play voice for ${esc(entry.native)}">🔊 Play Voice</button>`
                        : ''
                    }
                  </div>

                  ${
                    entry.sealed
                      ? `<div class="sve-lb-seal-banner">✓ SEALED — retroactively clear everywhere!</div>
                         <div class="sve-lb-gloss-revealed">
                           ${entry.phonetic ? `<em>${esc(entry.phonetic)}</em>` : ''}
                           ${entry.gloss ? `${entry.phonetic ? ' — ' : ''}${esc(entry.gloss)}` : entry.phonetic ? '' : 'Confirmed in live conversation!'}
                         </div>`
                      : entry.hintStripped
                        ? `<div class="sve-lb-scaffold sve-lb-scaffold--locked">
                             <span class="sve-lb-locked-badge">🔒 UN-HINTED RECALL</span>
                             <span class="sve-lb-uses">Hint stripped after Use #1</span>
                           </div>`
                        : `<div class="sve-lb-scaffold">
                             ${
                               showHint && entry.phonetic
                                 ? `<span class="sve-lb-hint-text">Sound: ${esc(entry.phonetic)}</span>`
                                 : `<button type="button" class="sve-lb-hint-btn" data-lb-hint="${esc(entry.wordId)}">💡 Hint</button>`
                             }
                             <span class="sve-lb-uses">Use #1 scaffold</span>
                           </div>`
                  }

                  <div>
                    <span class="sve-lb-clues-label">Cross-Bogie Context Clues</span>
                    <ul class="sve-lb-clues">
                      ${clues.map((c) => `<li>${esc(c)}</li>`).join('')}
                    </ul>
                  </div>

                  <label class="sve-lb-guess-wrap">
                    <span class="sve-lb-guess-label">
                      <span>${entry.sealed ? 'Your original guess' : 'Hypothesis'}</span>
                      <span class="sve-lb-saved-note" data-lb-saved="${esc(entry.wordId)}">Saved</span>
                    </span>
                    <input
                      type="text"
                      class="sve-lb-guess-input"
                      data-lb-guess="${esc(entry.wordId)}"
                      value="${esc(entry.guess)}"
                      placeholder="My guess: ? hot?"
                      autocomplete="off"
                      aria-label="Your guess for ${esc(entry.native)}"
                    />
                  </label>
                </article>`;
            })
            .join('')}
        </div>`
      : `<div class="sve-lb-empty">
           ${
             allEntries.length
               ? 'No words match this filter yet.'
               : 'Your field notebook is fresh! Walk near passengers, eavesdrop on overheard clips, and log your guesses — zero dictionary spoilers here.'
           }
         </div>`;

    return `
      <div class="sve-lb-toolbar">
        <p class="sve-lb-rule-note">
          <strong>Zero-Spoiler Rule:</strong> Unsealed cards hide English meanings. Use #1 offers a sound hint; Use #2+ triggers <strong>UN-HINTED RECALL</strong>. Live confirmation seals a word in <strong>brass-gold</strong>!
        </p>
        <div class="sve-lb-filters" role="group" aria-label="Filter word cards">
          <button type="button" class="sve-lb-chip${filter === 'all' ? ' active' : ''}" data-lb-filter="all">All (${allEntries.length})</button>
          <button type="button" class="sve-lb-chip${filter === 'fogged' ? ' active' : ''}" data-lb-filter="fogged">Fogged (${allEntries.length - sealedCount})</button>
          <button type="button" class="sve-lb-chip${filter === 'sealed' ? ' active' : ''}" data-lb-filter="sealed">Sealed (${sealedCount})</button>
        </div>
      </div>
      ${cardsHtml}
    `;
  };

  const renderGossipTab = (): string => {
    const kinshipMap: Record<string, number> = { ...(state.kinship ?? {}) };
    for (const npc of opts.knownNpcs ?? []) {
      if (npc && !(npc in kinshipMap)) kinshipMap[npc] = 0;
    }
    const npcRows = Object.entries(kinshipMap).sort((a, b) => b[1] - a[1]);

    const kinshipHtml = npcRows.length
      ? `<div class="sve-lb-kin-list">
          ${npcRows
            .map(([npc, rawScore]) => {
              const score = Math.max(0, Math.min(100, Math.round(rawScore)));
              const tier = getKinshipTier(score);
              return `
                <div class="sve-lb-kin-card">
                  <div class="sve-lb-kin-top">
                    <span class="sve-lb-kin-name">${esc(formatNpcLabel(npc))}</span>
                    <span class="sve-lb-tier-pill" style="color:${tier.color}">${esc(tier.label)} · ${score}/100</span>
                  </div>
                  <div class="sve-lb-meter" role="progressbar" aria-label="${esc(formatNpcLabel(npc))} kinship" aria-valuenow="${score}" aria-valuemin="0" aria-valuemax="100">
                    <i style="width:${score}%;background:${tier.color}"></i>
                  </div>
                  <div class="sve-lb-scale">
                    <span class="${tier.id === 'stranger' ? 'active' : ''}">Stranger</span>
                    <span class="${tier.id === 'acquaintance' ? 'active' : ''}">Acquaintance</span>
                    <span class="${tier.id === 'friend' ? 'active' : ''}">Friend</span>
                    <span class="${tier.id === 'apna' ? 'active' : ''}">Apna!</span>
                  </div>
                </div>`;
            })
            .join('')}
        </div>`
      : `<div class="sve-lb-empty">You boarded as a <strong>Stranger</strong>. Greet Ajji, spar with Card Squad, negotiate with the Chai Wallah, or bluff the TTE to climb toward <strong>Apna!</strong></div>`;

    const badgesHtml = state.badges.length
      ? `<div class="sve-lb-badges">
          ${state.badges
            .map(
              (b) => `
              <div class="sve-lb-badge-tag">
                <div class="sve-lb-badge-title">${esc(b.icon || '🏷️')} ${esc(b.title)}</div>
                <div class="sve-lb-badge-reason">${esc(b.story || b.reason)}</div>
                ${b.npc || b.triggeredBy ? `<div class="sve-lb-badge-npc">${esc(b.npc ? `Pinned by ${formatNpcLabel(b.npc)}` : `Trigger: ${b.triggeredBy}`)}</div>` : ''}
              </div>`,
            )
            .join('')}
        </div>`
      : `<div class="sve-lb-empty">No Gossip Badges yet — slip on a word or pull a cheeky <em>Jugaad Bluff</em> in a Rhyme Clash and the bogie will crown you!</div>`;

    const rumorsHtml = state.rumors.length
      ? `<ul class="sve-lb-rumors">${state.rumors.map((r) => `<li class="sve-lb-rumor">${esc(r)}</li>`).join('')}</ul>`
      : `<div class="sve-lb-empty">The corridor is quiet… for now. Start a Rhyme Clash or pull a live telegram to stir up fresh bogie gossip!</div>`;

    return `
      <section class="sve-lb-section" aria-label="NPC Kinship Meters">
        <div class="sve-lb-sec-head">
          <h3 class="sve-lb-sec-title">NPC Kinship Meters</h3>
          <span class="sve-lb-sec-count">${npcRows.length} tracked</span>
        </div>
        ${kinshipHtml}
      </section>

      <section class="sve-lb-section" aria-label="Hades Gossip Badges">
        <div class="sve-lb-sec-head">
          <h3 class="sve-lb-sec-title">Hades Gossip Badges</h3>
          <span class="sve-lb-sec-count">${state.badges.length} pinned</span>
        </div>
        ${badgesHtml}
      </section>

      <section class="sve-lb-section" aria-label="Active Bogie Rumors">
        <div class="sve-lb-sec-head">
          <h3 class="sve-lb-sec-title">Active Bogie Rumors</h3>
          <span class="sve-lb-sec-count">${state.rumors.length} live</span>
        </div>
        ${rumorsHtml}
      </section>
    `;
  };

  const renderTelegramsTab = (): string => {
    const listHtml = state.telegrams.length
      ? `<div class="sve-lb-tg-list">
          ${state.telegrams
            .map(
              (tg) => `
              <article class="sve-lb-tg-slip">
                <div class="sve-lb-tg-head">
                  <span class="sve-lb-tg-agency">Indian Posts &amp; Telegraphs · ${esc(tg.station)}${tg.targetCoach ? ` · Coach ${esc(String(tg.targetCoach))}` : ''}</span>
                  <span class="sve-lb-tg-stamp">${tg.source === 'live' ? 'LIVE · SARVAM-105B' : esc(tg.priority || (tg.urgent ? 'URGENT' : 'JUNCTION DISPATCH'))}</span>
                </div>
                <h4 class="sve-lb-tg-title">${esc(tg.headline || tg.title)}</h4>
                <p class="sve-lb-tg-body">${esc(tg.body)}</p>
                <div class="sve-lb-tg-foot">
                  <span>From: ${esc(tg.sender ?? tg.from ?? 'Station Master · Express Desk')}</span>
                  <span>${esc(formatStampTime(tg.createdAt))} · ${esc(tg.source.toUpperCase())}</span>
                </div>
              </article>`,
            )
            .join('')}
        </div>`
      : `<div class="sve-lb-empty">No junction telegrams pinned yet. Pull a live dispatch above or reach the next halt!</div>`;

    return `
      <div class="sve-lb-tg-bar">
        <div>
          <p class="sve-lb-rule-note" style="font-weight:800;color:#16283C">Cliffhanger Dispatches &amp; Junction Rumors</p>
          <p class="sve-lb-tg-status${tgStatusErr ? ' err' : ''}" data-lb-tg-status>
            ${esc(tgStatusMsg || 'Indian Post & Telegraph wire standing by.')}
          </p>
        </div>
        ${
          opts.onGenerateTelegram
            ? `<button type="button" class="sve-lb-gen-btn" data-lb-gen-tg ${tgBusy ? 'disabled' : ''}>
                 ${tgBusy ? '⌛ Receiving Wire…' : '✨ Generate Live Rumor (Sarvam-105B)'}
               </button>`
            : ''
        }
      </div>
      ${listHtml}
    `;
  };

  const render = () => {
    const entries = Object.values(state.logbook ?? {});
    const sealedCount = entries.filter((e) => e.sealed).length;
    const gossipCount = state.badges.length + state.rumors.length;
    const tgCount = state.telegrams.length;
    const routeLabel = opts.route
      ? `${opts.route.trainNo} · ${opts.route.trainName} · ${opts.route.language} (${opts.route.nativeName})`
      : routeId;

    backdrop.innerHTML = `
      <div class="sve-lb-book" role="dialog" aria-modal="true" aria-label="Logbook of Hypotheses">
        <header class="sve-lb-head">
          <div class="sve-lb-titlewrap">
            <div class="sve-lb-crest" aria-hidden="true">📓</div>
            <div style="min-width:0">
              <h2 class="sve-lb-title">Logbook of Hypotheses</h2>
              <span class="sve-lb-sub">${esc(routeLabel)}</span>
            </div>
          </div>
          <div class="sve-lb-head-right">
            <span class="sve-lb-seal-pill">${sealedCount}/${entries.length} Sealed</span>
            <button type="button" class="sve-lb-close" data-lb-close aria-label="Close Logbook">✕</button>
          </div>
        </header>

        <nav class="sve-lb-tabs" role="tablist" aria-label="Logbook sections">
          <button type="button" role="tab" class="sve-lb-tab" data-lb-tab="hypotheses" aria-selected="${activeTab === 'hypotheses'}">
            📓 Hypotheses <span class="sve-lb-tab-count">${entries.length}</span>
          </button>
          <button type="button" role="tab" class="sve-lb-tab" data-lb-tab="gossip" aria-selected="${activeTab === 'gossip'}">
            🗣️ Gossip &amp; Kinship <span class="sve-lb-tab-count">${gossipCount}</span>
          </button>
          <button type="button" role="tab" class="sve-lb-tab" data-lb-tab="telegrams" aria-selected="${activeTab === 'telegrams'}">
            📨 Telegrams <span class="sve-lb-tab-count">${tgCount}</span>
          </button>
        </nav>

        <div class="sve-lb-body" role="tabpanel">
          ${
            activeTab === 'hypotheses'
              ? renderHypothesesTab()
              : activeTab === 'gossip'
                ? renderGossipTab()
                : renderTelegramsTab()
          }
        </div>
      </div>
    `;

    // Wire close
    backdrop.querySelector('[data-lb-close]')?.addEventListener('click', cleanup);

    // Wire tabs (+ keyboard arrows)
    const tabBtns = Array.from(backdrop.querySelectorAll<HTMLButtonElement>('[data-lb-tab]'));
    tabBtns.forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.lbTab as LogbookTab;
        if (next && next !== activeTab) {
          activeTab = next;
          render();
        }
      });
      btn.addEventListener('keydown', (ev) => {
        if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
          ev.preventDefault();
          const dir = ev.key === 'ArrowRight' ? 1 : -1;
          const target = tabBtns[(idx + dir + tabBtns.length) % tabBtns.length];
          target?.click();
          target?.focus();
        }
      });
    });

    // Wire filter chips
    backdrop.querySelectorAll<HTMLButtonElement>('[data-lb-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.lbFilter as 'all' | 'fogged' | 'sealed';
        if (next && next !== filter) {
          filter = next;
          render();
        }
      });
    });

    // Wire voice replay buttons
    backdrop.querySelectorAll<HTMLButtonElement>('[data-lb-speak]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const wid = btn.dataset.lbSpeak;
        const entry = wid ? state.logbook[wid] : undefined;
        if (entry && opts.onSpeak) {
          void opts.onSpeak(entry.native, entry.speaker);
        }
      });
    });

    // Wire fading-scaffold Hint button
    backdrop.querySelectorAll<HTMLButtonElement>('[data-lb-hint]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const wid = btn.dataset.lbHint;
        if (wid) {
          revealedHints.add(wid);
          render();
        }
      });
    });

    // Wire editable guess inputs (live save, zero re-render so typing never loses focus!)
    backdrop.querySelectorAll<HTMLInputElement>('[data-lb-guess]').forEach((input) => {
      input.addEventListener('input', () => {
        const wid = input.dataset.lbGuess;
        if (!wid) return;
        setWordGuess(state, wid, input.value);
        saveApnaState(routeId, state);
        opts.onGuessChange?.(wid, input.value);
        const safeId =
          typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
            ? CSS.escape(wid)
            : wid.replace(/"/g, '\\"');
        const note = backdrop.querySelector<HTMLElement>(`[data-lb-saved="${safeId}"]`);
        if (note) {
          note.classList.add('show');
          window.setTimeout(() => note.classList.remove('show'), 950);
        }
      });
    });

    // Wire live Sarvam-105B telegram generator
    const genBtn = backdrop.querySelector<HTMLButtonElement>('[data-lb-gen-tg]');
    const onGenTelegram = opts.onGenerateTelegram;
    if (genBtn && onGenTelegram) {
      genBtn.addEventListener('click', async () => {
        if (tgBusy) return;
        tgBusy = true;
        tgStatusErr = false;
        tgStatusMsg = 'Connecting to Junction wire via Sarvam-105B…';
        render();
        try {
          const produced = await onGenTelegram();
          if (produced && typeof produced === 'object' && 'telegram' in produced && produced.telegram) {
            addTelegram(state, produced.telegram);
            if (produced.rumor) addRumor(state, produced.rumor);
            if (produced.apna) mergeServerApna(state, produced.apna);
            saveApnaState(routeId, state);
            tgStatusErr = false;
            tgStatusMsg = 'Fresh telegram stamped and pinned to your ledger!';
          } else if (produced) {
            addTelegram(state, produced as CliffhangerTelegram | ContractTelegram | ServerTelegramLike | string);
            saveApnaState(routeId, state);
            tgStatusErr = false;
            tgStatusMsg = 'Fresh telegram stamped and pinned to your ledger!';
          } else {
            tgStatusErr = false;
            tgStatusMsg = 'The wire crackled quietly — try again near the next station halt.';
          }
        } catch (err) {
          tgStatusErr = true;
          tgStatusMsg = err instanceof Error ? err.message : 'Telegram wire interrupted — please try again.';
        } finally {
          tgBusy = false;
          if (!closed) render();
        }
      });
    }
  };

  container.appendChild(backdrop);
  render();

  return {
    close: cleanup,
    setTab: (tab: LogbookTab) => {
      activeTab = tab;
      if (!closed) render();
    },
    refresh: (nextState?: ApnaState) => {
      if (nextState) state = nextState;
      if (!closed) render();
    },
  };
}
