/**
 * Conductor's Quest Notebook — Main Quests, Achievements & Live Train Mini-Map
 *
 * Gives any first-time player or hackathon judge an unmistakable, zero-confusion
 * answer to: "What should I DO next, where is it on the train, and what have I earned?"
 *
 * Zero spoilers — focuses strictly on clear goals, live progress, badges & navigation.
 */

import type { PlayerState, RoutePack } from '../../shared/contracts';
import type { ApnaState } from '../state/apnaState';
import type { CoachZoneId } from '../game/topdownLayout';
import { computeKhidkiTier, getSongProgress, KHIDKI_ORDER, KHIDKI_SONGS, loadKhidkiProgress } from '../content/khidkiSongs';
import './styles/notebook-quests.css';

export type NotebookTab = 'quests' | 'achievements' | 'map';

export interface QuestItem {
  id: string;
  title: string;
  goal: string;
  hint: string;
  coach: CoachZoneId;
  done: boolean;
  progressLabel: string;
  actionLabel: string;
  action: 'jump' | 'khidki' | 'sarvi' | 'adda' | 'halt';
}

export interface QuestNotebookOptions {
  state: PlayerState;
  apnaState: ApnaState;
  route: RoutePack;
  activeCoach: CoachZoneId;
  initialTab?: NotebookTab;
  onJumpCoach: (zone: CoachZoneId) => void;
  onOpenKhidki: () => void;
  onOpenSarvi: () => void;
  onOpenAdda: () => void;
  onOpenHalt: () => void;
  onAuditionNpc?: (npc: string, text: string) => void;
  onOpenPostcard?: () => void;
  onClose: () => void;
}

export interface QuestNotebookHandle {
  destroy: () => void;
}

/** Single source of truth for Main Quest computation (also drives the top-rail counter!). */
export function computeMainQuests(state: PlayerState, apnaState: ApnaState): QuestItem[] {
  const khd = loadKhidkiProgress();
  const totalWindowWords = KHIDKI_ORDER.reduce((n, id) => n + getSongProgress(khd, id).tappedWords.length, 0);
  const memeBadges = apnaState.badges.filter((b) => b.id.startsWith('meme-')).length;
  const clippedCount = Object.keys(state.clipped ?? {}).length;
  const masteredCount = Object.values(state.clipped ?? {}).filter((w) => w.mastered).length;

  return [
    {
      id: 'stamp-hawker',
      title: 'Stamp 1 · Order from the Chai Wallah',
      goal: 'Flag the roaming Chai Wallah and order a snack or chai in the local language.',
      hint: 'Walk the aisle in S2 and press [F] to call him over.',
      coach: 'S2',
      done: !!state.stamps[0],
      progressLabel: state.stamps[0] ? 'Stamp earned' : '0 / 1 order',
      actionLabel: 'Go to S2 →',
      action: 'jump',
    },
    {
      id: 'stamp-diplomacy',
      title: 'Stamp 2 · Coach Diplomacy',
      goal: 'Chat warmly with Grandmother Ajji or a family in B2 / S2 to earn their trust.',
      hint: 'Stand near a seated passenger and press [E] (or hold [Space] to speak).',
      coach: 'B2',
      done: !!state.stamps[1],
      progressLabel: state.stamps[1] ? 'Stamp earned' : 'Talk to a family',
      actionLabel: 'Go to B2 →',
      action: 'jump',
    },
    {
      id: 'stamp-halt',
      title: 'Stamp 3 · TTE & Platform Halt',
      goal: 'Clear the ticket examiner or buy the station specialty during the 60s halt.',
      hint: 'Visit the south doors when halted or jump straight to HALT.',
      coach: 'PLATFORM',
      done: !!state.stamps[2],
      progressLabel: state.stamps[2] ? 'Stamp earned' : 'Final stamp',
      actionLabel: 'Go to HALT →',
      action: 'halt',
    },
    {
      id: 'quest-khidki',
      title: 'Crack a Regional Song Window',
      goal: 'Open Khidki Mode, roll down the brass shutter & tap 2 lyric words mid-song.',
      hint: 'Listen to MR, PA, BN, TA, KN, or HI songs with live weather & Bulbul voices.',
      coach: 'B2',
      done: totalWindowWords >= 2,
      progressLabel: `${Math.min(2, totalWindowWords)} / 2 words`,
      actionLabel: 'Open Window →',
      action: 'khidki',
    },
    {
      id: 'quest-meme',
      title: 'Out-Banter a Coach D1 Legend',
      goal: 'Win 1 zero-politics banter battle inside D1 · Meme Express.',
      hint: 'Walk east past S2 to D1 (Binod, Babu Bhaiya, Nesamani, Peak Blr…).',
      coach: 'D1',
      done: memeBadges >= 1,
      progressLabel: `${memeBadges} / 1 legend`,
      actionLabel: 'Battle D1 →',
      action: 'adda',
    },
    {
      id: 'quest-sarvi',
      title: 'Decode Scripts with Vanu (क → A)',
      goal: 'Clip 3 words from the coach OR crack them syllable-by-syllable in Akshara-Shala.',
      hint: 'Open ✨ Vanu anytime to see how real Indian letters combine.',
      coach: 'S2',
      done: clippedCount >= 3 || masteredCount >= 1,
      progressLabel: `${Math.min(3, clippedCount)} / 3 words`,
      actionLabel: 'Open Vanu →',
      action: 'sarvi',
    },
  ];
}

export function mainQuestProgressCount(state: PlayerState, apnaState: ApnaState): { done: number; total: number } {
  const qs = computeMainQuests(state, apnaState);
  return { done: qs.filter((q) => q.done).length, total: qs.length };
}

const MAP_ZONES: Array<{ id: CoachZoneId; label: string; vibe: string; window?: string; color: string }> = [
  { id: 'A1', label: 'A1 · 2AC', vibe: 'Quiet · Polite · Diplomacy', window: '🪟 BN', color: '#7a2f3e' },
  { id: 'B2', label: 'B2 · 3AC', vibe: 'Families · Ajji · Stories', window: '🪟 MR', color: '#36657d' },
  { id: 'S2', label: 'S2 · Sleeper', vibe: 'Chai Wallah · Card Squad', window: '🪟 KN/TA', color: '#2e4a63' },
  { id: 'D1', label: 'D1 · MEME', vibe: '12 Legends · Antakshari', window: '🪟 PA', color: '#c46824' },
  { id: 'PC', label: 'PC · Pantry', vibe: 'Cooks · Gossip Hub', window: '🪟 HI', color: '#5c6670' },
  { id: 'PLATFORM', label: 'HALT', vibe: '60s Bazaar · Specialty', color: '#b83b14' },
];

function esc(s: string): string {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Wax-seal glyph + Go-button livery per quest (reference: gold/navy/teal). */
const QUEST_SEAL: Record<string, string> = {
  'stamp-hawker': '☕', 'stamp-diplomacy': '🏺', 'stamp-halt': '🎫',
  'quest-khidki': '📻', 'quest-meme': '💬', 'quest-sarvi': '🪷',
};
const QUEST_GO: Record<string, 'gold' | 'navy' | 'teal'> = {
  'stamp-hawker': 'gold', 'stamp-diplomacy': 'navy', 'stamp-halt': 'gold',
  'quest-khidki': 'teal', 'quest-meme': 'navy', 'quest-sarvi': 'gold',
};

export function renderQuestNotebook(
  host: HTMLElement,
  opts: QuestNotebookOptions,
): QuestNotebookHandle {
  let tab: NotebookTab = opts.initialTab ?? 'quests';
  let destroyed = false;

  const draw = () => {
    if (destroyed) return;
    const quests = computeMainQuests(opts.state, opts.apnaState);
    const doneCount = quests.filter((q) => q.done).length;
    const nextQuest = quests.find((q) => !q.done);
    const khd = loadKhidkiProgress();
    const xp = opts.state.xp ?? 0;

    let bodyHtml = '';
    if (tab === 'quests') {
      bodyHtml = `
        <div class="sve-nb-progress sve-nbq-progress">
          <div class="sve-nbq-progress-copy">
            <strong>${doneCount} / ${quests.length} Main Quests Cleared</strong>
            <small>${nextQuest ? `Next up: ${esc(nextQuest.title)}` : 'All main quests cleared! Keep mastering all 12 Meme Legends & 6 songs.'}</small>
          </div>
          <ol class="sve-nbq-track" role="progressbar" aria-label="Main quest progress" aria-valuemin="0" aria-valuemax="${quests.length}" aria-valuenow="${doneCount}">
            ${quests.map((q, i) => `<li class="sve-nbq-node${q.done ? ' is-done' : ''}${nextQuest?.id === q.id ? ' is-next' : ''}" title="${esc(q.title)}">${q.done ? '✓' : i + 1}</li>`).join('')}
          </ol>
          <span class="sve-nb-xp sve-nbq-xp">★ ${xp} XP · ₹${opts.state.wallet}</span>
        </div>
        <div class="sve-nb-list sve-nbq-list">
          ${quests.map((q) => `
            <article class="sve-nb-quest sve-nbq-ticket${q.done ? ' is-done' : ''}${nextQuest?.id === q.id ? ' is-next' : ''}" data-quest-id="${q.id}">
              <div class="sve-nbq-stub" aria-hidden="true">
                <div class="sve-nb-q-mark sve-nbq-seal">${q.done ? '✓' : (QUEST_SEAL[q.id] ?? '★')}</div>
                <img class="sve-nbq-vanu" src="/images/vanu/vanu-idle-teal.png" alt="" loading="lazy" />
              </div>
              <div class="sve-nb-q-copy sve-nbq-copy">
                <div class="sve-nb-q-head">
                  <strong>${esc(q.title)}</strong>
                  <span class="sve-nbq-progress-label">${esc(q.progressLabel)}</span>
                </div>
                <p>${esc(q.goal)}</p>
                <small class="sve-nbq-hint">💡 ${esc(q.hint)}</small>
              </div>
              <div class="sve-nbq-action">
                <button type="button" class="sve-btn sve-btn--sm sve-nbq-go sve-nbq-go--${QUEST_GO[q.id] ?? 'gold'}${q.done ? '' : ' sve-btn--vermilion'}" data-nb-act="${q.action}" data-nb-coach="${q.coach}">
                  ${esc(q.actionLabel)}
                </button>
                ${opts.onAuditionNpc ? `<button type="button" class="sve-btn sve-btn--sm sve-nbq-audition" data-nb-sample="${esc(q.coach)}" title="Hear a real Bulbul v4 Flash voice sample">🔊</button>` : ''}
              </div>
            </article>
          `).join('')}
        </div>
      `;
    } else if (tab === 'achievements') {
      const badges = opts.apnaState.badges;
      bodyHtml = `<div class="sve-nb-achievements">
        ${opts.onOpenPostcard ? `
          <div class="sve-nb-progress">
            <div>
              <strong>🖼️ Souvenir Journey Postcard</strong>
              <small>Download a shareable PNG stamped with your clipped words, badges &amp; 8-API Sarvam seal.</small>
            </div>
            <button type="button" class="sve-btn sve-btn--vermilion sve-btn--sm" data-nb-postcard>Download PNG</button>
          </div>
        ` : ''}
        <h3 class="sve-nb-subhead">🎫 Journey Stamps (${opts.state.stamps.filter(Boolean).length}/3)</h3>
        <div class="sve-nb-chip-grid">
          ${['Hawker Fluency', 'Coach Diplomacy', 'TTE / Platform Halt'].map((lbl, i) => `
            <div class="sve-nb-badge-card${opts.state.stamps[i] ? ' is-earned' : ''}">
              <b>${opts.state.stamps[i] ? '✓' : String(i + 1)}</b>
              <span>${lbl}</span>
            </div>
          `).join('')}
        </div>

        <h3 class="sve-nb-subhead">💿 Regional Song Vinyls (6)</h3>
        <div class="sve-nb-chip-grid">
          ${KHIDKI_ORDER.map((id) => {
            const s = KHIDKI_SONGS[id];
            const prog = getSongProgress(khd, id);
            const tier = computeKhidkiTier(prog);
            return `
              <div class="sve-nb-badge-card is-vinyl tier-${tier}">
                <b>${tier === 'crystal' ? '★' : tier === 'mist' ? '◐' : '○'}</b>
                <span>${esc(s.languageName)} · ${esc(s.titleEnglish)}</span>
                <small>${tier.toUpperCase()} · ${prog.tappedWords.length}w · ${prog.solvedClozeIds.length}/3</small>
              </div>
            `;
          }).join('')}
        </div>

        <h3 class="sve-nb-subhead">🏆 Gossip &amp; Meme Badges (${badges.length})</h3>
        ${badges.length
          ? `<div class="sve-nb-chip-grid">
              ${badges.map((b) => `
                <div class="sve-nb-badge-card is-earned">
                  <b>${esc(b.icon || '🏆')}</b>
                  <span>${esc(b.title)}</span>
                  <small>${esc(b.triggeredBy)}</small>
                </div>
              `).join('')}
            </div>`
          : `<p class="sve-nb-empty">No badges yet — beat a Meme Legend in Coach D1 or make a hilarious slip in conversation!</p>`}
      </div>`;
    } else {
      bodyHtml = `<div class="sve-nb-minimap">
        <p class="sve-nb-empty" style="margin-top:0;">Click any coach below to hop there instantly. The glowing <strong>★</strong> pin marks your next Main Quest!</p>
        <div class="sve-nb-map-track">
          ${MAP_ZONES.map((z) => {
            const here = opts.activeCoach === z.id;
            const hasQuest = nextQuest?.coach === z.id;
            return `
              <button type="button" class="sve-nb-coach${here ? ' is-here' : ''}${hasQuest ? ' has-quest' : ''}" data-nb-jump="${z.id}" style="--zc:${z.color};">
                <span class="sve-nb-coach-badges">
                  ${here ? '<em>YOU</em>' : ''}
                  ${hasQuest ? '<mark>★ QUEST</mark>' : ''}
                </span>
                <strong>${z.label}</strong>
                <small>${z.vibe}</small>
                ${z.window ? `<span class="sve-nb-win-chip">${z.window}</span>` : ''}
              </button>
            `;
          }).join('')}
        </div>
        <div class="sve-nb-legend">
          <span><strong>[WASD / Arrows]</strong> Walk</span>
          <span><strong>[E]</strong> Talk</span>
          <span><strong>[F]</strong> Chai Wallah</span>
          <span><strong>[Space]</strong> Hold to Speak</span>
          <span><strong>[M]</strong> This Notebook</span>
        </div>
      </div>`;
    }

    host.innerHTML = `
      <div class="sve-nb-backdrop" id="nb-backdrop">
        <section class="sve-nb-shell" data-nb-active-tab="${tab}" role="dialog" aria-modal="true" aria-label="Conductor's Quest Notebook and Mini-Map">
          <header class="sve-nb-top sve-nbq-top">
            <div class="sve-nbq-brand">
              <span class="sve-nbq-loco" aria-hidden="true">🚂</span>
              <div>
                <span class="sve-nb-eyebrow">12904 · CONDUCTOR’S NOTEBOOK</span>
                <h2>Your Journey · ${esc(opts.route.trainName)}</h2>
              </div>
            </div>
            <button type="button" class="sve-nb-close" id="nb-close" aria-label="Close notebook">✕</button>
          </header>
          <nav class="sve-nb-tabs" role="tablist">
            <button type="button" class="sve-nb-tab${tab === 'quests' ? ' is-active' : ''}" data-nb-tab="quests">★ Main Quests (${doneCount}/${quests.length})</button>
            <button type="button" class="sve-nb-tab${tab === 'achievements' ? ' is-active' : ''}" data-nb-tab="achievements">🏆 Achievements</button>
            <button type="button" class="sve-nb-tab${tab === 'map' ? ' is-active' : ''}" data-nb-tab="map">🗺️ Live Mini-Map</button>
          </nav>
          <div class="sve-nb-body">${bodyHtml}</div>
        </section>
      </div>
    `;

    host.querySelector('#nb-close')?.addEventListener('click', () => { destroy(); opts.onClose(); });
    host.querySelector('#nb-backdrop')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) { destroy(); opts.onClose(); }
    });
    host.querySelectorAll<HTMLButtonElement>('[data-nb-tab]').forEach((b) => {
      b.onclick = () => { tab = b.dataset.nbTab as NotebookTab; draw(); };
    });
    host.querySelectorAll<HTMLButtonElement>('[data-nb-jump]').forEach((b) => {
      b.onclick = () => {
        const zone = b.dataset.nbJump as CoachZoneId;
        destroy();
        opts.onClose();
        opts.onJumpCoach(zone);
      };
    });
    host.querySelectorAll<HTMLButtonElement>('[data-nb-sample]').forEach((b) => {
      b.onclick = () => {
        const z = b.dataset.nbSample ?? 'S2';
        const npc = z === 'A1' ? 'TTE' : z === 'B2' ? 'Ajji' : 'Chai Wallah';
        opts.onAuditionNpc?.(npc, opts.route.hawkerCry.native);
      };
    });
    host.querySelector('[data-nb-postcard]')?.addEventListener('click', () => {
      destroy();
      opts.onClose();
      opts.onOpenPostcard?.();
    });
    host.querySelectorAll<HTMLButtonElement>('[data-nb-act]').forEach((b) => {
      b.onclick = () => {
        const act = b.dataset.nbAct;
        const zone = b.dataset.nbCoach as CoachZoneId;
        destroy();
        opts.onClose();
        if (act === 'khidki') opts.onOpenKhidki();
        else if (act === 'sarvi') opts.onOpenSarvi();
        else if (act === 'adda') opts.onOpenAdda();
        else if (act === 'halt') opts.onOpenHalt();
        else opts.onJumpCoach(zone);
      };
    });
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' || e.key.toLowerCase() === 'm') {
      e.preventDefault();
      destroy();
      opts.onClose();
    }
  };
  window.addEventListener('keydown', onKey);

  function destroy(): void {
    if (destroyed) return;
    destroyed = true;
    window.removeEventListener('keydown', onKey);
    host.innerHTML = '';
  }

  draw();
  return { destroy };
}
