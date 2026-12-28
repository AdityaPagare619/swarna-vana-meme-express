// Speech-Act Skill Matrix & Pocket Journey Ticket Drawer.
// Opens cleanly on demand from the top-rail "Skills / Ticket" button —
// never permanently covering NPCs on the right edge of the stage.

import {
  ACTS,
  type PlayerState,
  type RoutePack,
  type SpeechAct,
} from '../../shared/contracts';
import { QUESTS, questProgress } from '../game/quests';

const STYLE_ID = 'sve-skills-drawer-styles';

const ACT_META: Record<SpeechAct, { label: string; icon: string; cue: string }> = {
  greet: { label: 'Greet & Warmth', icon: '🙏', cue: 'Start a conversation' },
  'ask-where': { label: 'Ask Where', icon: '🧭', cue: 'Find berths & platforms' },
  numbers: { label: 'Numbers & Scores', icon: '🔢', cue: 'Prices, berths & cricket' },
  order: { label: 'Order Food', icon: '☕', cue: 'Chai, snacks & tiffin' },
  polite: { label: 'Polite Requests', icon: '🤝', cue: 'Adjust berth / lower reels' },
  time: { label: 'Time & Arrival', icon: '⏱', cue: 'Halt & arrival estimates' },
  negotiate: { label: 'Bargain', icon: '💬', cue: 'Fair hawker prices' },
  thank: { label: 'Thank & Praise', icon: '✨', cue: 'Leave everyone smiling' },
};

const STAMP_TITLES = [
  'Hawker Fluency',
  'Coach Diplomacy',
  'TTE / Platform Halt',
] as const;

function esc(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function injectStyles(): void {
  if (typeof document === 'undefined') return;
  const css = `
.sve-sk-backdrop{position:fixed;inset:0;z-index:94;background:rgba(15,28,42,.42);backdrop-filter:blur(2px)}
.sve-sk-sheet{position:fixed;top:0;right:0;bottom:0;z-index:95;width:min(440px,94vw);display:flex;flex-direction:column;background:linear-gradient(180deg,#fdf8ec,#f6ecd9);border-left:3px solid #c9973f;box-shadow:inset 4px 0 0 rgba(201,151,63,.16),inset 5px 0 0 rgba(247,220,154,.7),-20px 0 56px rgba(15,28,42,.38);color:#22303f;font-family:"Inter","Noto Sans",system-ui,sans-serif;animation:sve-sk-in .22s cubic-bezier(.16,1,.3,1)}
@keyframes sve-sk-in{from{transform:translateX(100%)}to{transform:none}}
.sve-sk-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 18px;background:linear-gradient(180deg,rgba(247,220,154,.14),transparent 45%),linear-gradient(180deg,#1d3a5c,#12253c);color:#f3e7cf;border-bottom:3px solid #c9973f;box-shadow:inset 0 -1px 0 #f7dc9a}
.sve-sk-head h2{font-family:"Fraunces",Georgia,serif;margin:0;font-size:1.25rem;line-height:1.15}
.sve-sk-head small{display:block;color:#c3cfdb;font-size:.76rem;margin-top:2px}
.sve-sk-close{width:34px;height:34px;border-radius:50%;border:1px solid #496786;background:#1f3a56;color:#f3e7cf;font-size:1rem;cursor:pointer;display:grid;place-items:center}
.sve-sk-close:hover{background:#2c4d70}
.sve-sk-body{flex:1;overflow-y:auto;padding:14px 16px 24px;display:flex;flex-direction:column;gap:14px}

.sve-sk-ticket{position:relative;background:linear-gradient(180deg,#fdf8ec,#efe0c4);border:1.5px solid #d8c49a;border-radius:12px;padding:12px 14px;box-shadow:0 4px 14px rgba(22,40,60,.12)}
.sve-sk-ticket-top{display:flex;justify-content:space-between;align-items:center;gap:8px;padding-bottom:8px;border-bottom:2px dashed #d8c49a}
.sve-sk-eyebrow{font-size:.66rem;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#8a621c;margin:0}
.sve-sk-wallet{font-family:"Fraunces",Georgia,serif;font-weight:900;font-size:1.1rem;color:#16283c;background:#f0dfb4;border:1px solid #c9973f;border-radius:999px;padding:2px 11px}
.sve-sk-route{font-size:.82rem;color:#4c5a68;margin:8px 0 0}
.sve-sk-route strong{color:#16283c}
.sve-sk-stamps{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:10px 0 0;padding:0;list-style:none}
.sve-sk-stamp{border:1.5px dashed #c4ab77;border-radius:8px;padding:8px 5px;text-align:center;color:#7d6640;background:rgba(255,255,255,.45);display:flex;flex-direction:column;align-items:center;gap:3px}
.sve-sk-stamp--earned{border:2px solid #c93e16;color:#a52f0e;background:linear-gradient(rgba(253,248,236,.78),rgba(253,248,236,.78)),url("/images/ui/seal-ticket-bell.webp") center/52px auto no-repeat,rgba(201,62,22,.08);transform:rotate(-2deg);animation:sve-sk-pop .48s cubic-bezier(.2,1.9,.35,1)}
@keyframes sve-sk-pop{0%{transform:scale(1.6) rotate(-10deg);opacity:.3}100%{transform:scale(1) rotate(-2deg);opacity:1}}
.sve-sk-stamp b{font-family:"Fraunces",Georgia,serif;font-size:1.1rem;line-height:1}
.sve-sk-stamp span{font-size:.62rem;font-weight:800;letter-spacing:.04em;text-transform:uppercase;line-height:1.2}

.sve-sk-section{background:#fffaf0;border:1px solid #e4d2ab;border-left:3px solid #c9973f;border-radius:12px;padding:12px 14px;box-shadow:inset 0 0 0 1px rgba(247,220,154,.55)}
.sve-sk-section-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}
.sve-sk-count{font-size:.72rem;font-weight:700;color:#4c5a68}
.sve-sk-quests{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:7px}
.sve-sk-quest{display:flex;gap:8px;align-items:flex-start;font-size:.82rem;line-height:1.35}
.sve-sk-quest-dot{width:18px;height:18px;border-radius:50%;flex:none;display:grid;place-items:center;font-size:.68rem;font-weight:800;background:#efe0c4;color:#7d5514;border:1px solid #d8c49a;margin-top:1px}
.sve-sk-quest-dot--done{background:#3e6b34;border-color:#3e6b34;color:#fff}

.sve-sk-acts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.sve-sk-act{background:#fdf8ec;border:1px solid #e4d2ab;border-radius:9px;padding:8px 10px;display:flex;flex-direction:column;gap:4px}
.sve-sk-act--done{background:linear-gradient(180deg,#f7e8bd,#efe0b4);border-color:#c9973f}
.sve-sk-act-top{display:flex;align-items:center;justify-content:space-between;gap:4px;font-size:.78rem;font-weight:700;color:#16283c}
.sve-sk-act-cue{font-size:.68rem;color:#5d6b78;line-height:1.25}
.sve-sk-bar{height:5px;border-radius:999px;background:#e4d2ab;overflow:hidden}
.sve-sk-bar>i{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,#c9973f,#c93e16)}

.sve-sk-words{display:flex;flex-wrap:wrap;gap:6px;margin:0;padding:0;list-style:none}
.sve-sk-word{display:inline-flex;align-items:baseline;gap:5px;background:#fdf8ec;border:1px solid #d8c49a;border-radius:999px;padding:4px 10px;font-size:.82rem}
.sve-sk-word--mastered{background:linear-gradient(180deg,#f0cf7d,#d9a441);border-color:#8a621c;color:#2e2005;font-weight:700}
.sve-sk-word-nat{font-family:"Noto Sans","Noto Sans Devanagari","Noto Sans Kannada","Noto Sans Tamil","Noto Sans Malayalam","Noto Sans Bengali","Noto Sans Telugu","Noto Sans Gujarati","Noto Sans Gurmukhi","Noto Sans Oriya",sans-serif;font-weight:700}
.sve-sk-word-ph{font-size:.72rem;font-style:italic;color:#5d6b78}
.sve-sk-word--mastered .sve-sk-word-ph{color:#4d3609}
.sve-sk-empty{font-size:.8rem;color:#5d6b78;margin:2px 0 0;line-height:1.45}
.sve-sk-inv{display:flex;flex-wrap:wrap;gap:6px;margin:0;padding:0;list-style:none}
.sve-sk-inv li{background:#edf2f7;border:1px dashed #607890;border-radius:7px;padding:3px 9px;font-size:.78rem;font-weight:600;color:#1f3a56}
.sve-sk-xp{font-size:.72rem;font-weight:800;color:#e3b45c;background:rgba(227,180,92,.14);border:1px solid rgba(227,180,92,.45);border-radius:999px;padding:2px 9px;margin-top:4px;display:inline-block}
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

/** Count how many speech acts the player has practiced (clipped, mastered, or server-tracked). */
export function computeSpeechActStats(
  state: PlayerState,
  route: RoutePack,
  extraMastered?: Record<string, number>,
): { completed: number; total: number; counts: Record<SpeechAct, number> } {
  const counts: Record<SpeechAct, number> = {
    greet: 0,
    'ask-where': 0,
    numbers: 0,
    order: 0,
    polite: 0,
    time: 0,
    negotiate: 0,
    thank: 0,
  };

  for (const act of ACTS) {
    const ext = extraMastered?.[act] ?? 0;
    if (ext > 0) counts[act] += ext;
  }

  for (const ph of route.phrases) {
    const entry = state.clipped[ph.word.native];
    if (entry) {
      counts[ph.act] = Math.max(counts[ph.act], entry.mastered ? 2 : 1);
    }
  }

  // Quest flags also reflect speech acts in action
  if (state.questStage & 1) counts.order = Math.max(counts.order, 2);
  if (state.questStage & 2) counts.negotiate = Math.max(counts.negotiate, 2);
  if (state.questStage & 4) counts.polite = Math.max(counts.polite, 2);
  if (state.questStage & 8) counts.thank = Math.max(counts.thank, 2);

  const completed = ACTS.filter((a) => counts[a] > 0).length;
  return { completed, total: ACTS.length, counts };
}

export function renderSkillsDrawer(
  el: HTMLElement,
  opts: {
    state: PlayerState;
    route: RoutePack;
    extraMastered?: Record<string, number>;
    xp?: number;
    onClose: () => void;
  },
): void {
  injectStyles();
  const { state, route, extraMastered, xp, onClose } = opts;
  const words = Object.values(state.clipped ?? {});
  const masteredWords = words.filter((w) => w.mastered).length;
  const earnedStamps = state.stamps.filter(Boolean).length;
  const actStats = computeSpeechActStats(state, route, extraMastered);
  const qp = questProgress(state);
  const computedXp = xp ?? masteredWords * 25 + words.length * 10 + earnedStamps * 60;

  el.innerHTML = `
    <div class="sve-sk-backdrop" data-sk-close></div>
    <aside class="sve-sk-sheet" role="dialog" aria-modal="true" aria-label="Pocket Ticket & Speech Act Skills">
      <div class="sve-sk-head">
        <div>
          <h2>Ticket &amp; Speech Skills</h2>
          <small>${esc(route.trainNo)} · ${esc(route.trainName)} · ${esc(route.language)} (${esc(route.nativeName)})</small>
          <span class="sve-sk-xp">✦ ${computedXp} XP · ${actStats.completed}/${actStats.total} speech acts</span>
        </div>
        <button type="button" class="sve-sk-close" data-sk-close aria-label="Close skills drawer">✕</button>
      </div>
      <div class="sve-sk-body">
        <section class="sve-sk-ticket" aria-label="Pocket journey ticket">
          <div class="sve-sk-ticket-top">
            <span class="sve-sk-eyebrow">Pocket Journey Ticket</span>
            <span class="sve-sk-wallet">₹${state.wallet}</span>
          </div>
          <p class="sve-sk-route">
            <strong>${esc(route.from)} → ${esc(route.to)}</strong> · Coach ${esc(state.coach)} · ${earnedStamps}/3 stamps
          </p>
          <ol class="sve-sk-stamps">
            ${STAMP_TITLES.map((title, i) => {
              const got = !!state.stamps[i];
              return `<li class="sve-sk-stamp${got ? ' sve-sk-stamp--earned' : ''}">
                <b>${got ? '✓' : i + 1}</b>
                <span>${esc(title)}</span>
              </li>`;
            }).join('')}
          </ol>
        </section>

        <section class="sve-sk-section" aria-label="Journey quests">
          <div class="sve-sk-section-head">
            <h3 class="sve-sk-eyebrow">3-Stamp Journey</h3>
            <span class="sve-sk-count">${earnedStamps}/${QUESTS.length} stamped</span>
          </div>
          <ul class="sve-sk-quests">
            ${qp.map((q) => `
              <li class="sve-sk-quest">
                <span class="sve-sk-quest-dot${q.done ? ' sve-sk-quest-dot--done' : ''}">${q.done ? '✓' : q.stamp + 1}</span>
                <div>
                  <strong>${esc(q.title)}</strong>
                  <div style="color:#5d6b78;font-size:.76rem">${esc(q.blurb)}</div>
                </div>
              </li>`).join('')}
          </ul>
        </section>

        <section class="sve-sk-section" aria-label="8 Speech Acts mastery grid">
          <div class="sve-sk-section-head">
            <h3 class="sve-sk-eyebrow">8 Speech Acts Matrix</h3>
            <span class="sve-sk-count">${actStats.completed}/8 unlocked</span>
          </div>
          <div class="sve-sk-acts">
            ${ACTS.map((act) => {
              const meta = ACT_META[act];
              const count = actStats.counts[act];
              const pct = Math.min(100, count * 50);
              const done = count >= 2;
              return `
                <div class="sve-sk-act${done ? ' sve-sk-act--done' : ''}">
                  <div class="sve-sk-act-top">
                    <span>${meta.icon} ${esc(meta.label)}</span>
                    <span style="font-size:.68rem;color:${done ? '#7d5514' : '#5d6b78'}">${count >= 2 ? '★' : count === 1 ? '◐' : '○'}</span>
                  </div>
                  <div class="sve-sk-act-cue">${esc(meta.cue)}</div>
                  <div class="sve-sk-bar"><i style="width:${pct}%"></i></div>
                </div>`;
            }).join('')}
          </div>
        </section>

        <section class="sve-sk-section" aria-label="Clipped and mastered words ledger">
          <div class="sve-sk-section-head">
            <h3 class="sve-sk-eyebrow">Word Ledger</h3>
            <span class="sve-sk-count">${words.length} clipped · ${masteredWords} brass-gold</span>
          </div>
          ${
            words.length
              ? `<ul class="sve-sk-words">${[...words]
                  .sort((a, b) => Number(b.mastered) - Number(a.mastered))
                  .map(
                    (w) => `
                  <li class="sve-sk-word${w.mastered ? ' sve-sk-word--mastered' : ''}">
                    <span class="sve-sk-word-nat" lang="${esc(route.lang)}">${esc(w.native)}</span>
                    <span class="sve-sk-word-ph">${esc(w.phonetic)}</span>
                    <span>· ${esc(w.gloss)}</span>
                    ${w.mastered ? '<span aria-label="mastered">★</span>' : ''}
                  </li>`,
                  )
                  .join('')}</ul>`
              : `<p class="sve-sk-empty">Walk near a passenger, wipe the fogged lens, and clip a word. Use it once in conversation to turn it brass-gold forever.</p>`
          }
        </section>

        <section class="sve-sk-section" aria-label="Pocket inventory">
          <div class="sve-sk-section-head">
            <h3 class="sve-sk-eyebrow">In Your Pocket</h3>
            <span class="sve-sk-count">${state.inventory.length} items</span>
          </div>
          ${
            state.inventory.length
              ? `<ul class="sve-sk-inv">${state.inventory.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`
              : `<p class="sve-sk-empty">Empty pockets — grab chai in S2, snacks in Pantry, or a halt specialty on the platform.</p>`
          }
        </section>
      </div>
    </aside>
  `;

  el.querySelectorAll('[data-sk-close]').forEach((btn) => {
    btn.addEventListener('click', onClose);
  });
}
