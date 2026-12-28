/**
 * Unified "Journey & Heritage Hub" Modal covering all 3 approved blueprint sprints:
 *   Tab 1: Endless Stations & 60s PA Announcement Dash (Sprint A)
 *   Tab 2: Cross-Bogie Detective Mysteries (Sprint B)
 *   Tab 3: "One Root, Ten Languages" Heritage Bridge (Sprint C)
 *   Tab 4: Printable Archival Indian Railways Journey Postcard (Sprint C)
 */

import type { PlayerState, RoutePack } from '../../shared/contracts';
import {
  stationsForRoute,
  HERITAGE_BRIDGE,
  type HeritageStation,
} from '../content/heritageWorld';
import { BOGIE_MYSTERIES } from '../content/mysteries';
import { bgmGate } from '../audio/bgmGate';

export interface JourneyProgress {
  stationIdx: number;
  artifacts: { name: string; emoji: string; station: string }[];
  mysteryId: string;
  mysteryStep: number;
  solvedMysteries: string[];
  paDecodedCount: number;
}

export interface JourneyHubOptions {
  route: RoutePack;
  state: PlayerState;
  progress: JourneyProgress;
  liveMode: boolean;
  onTriggerHalt: (station: HeritageStation) => void;
  onJumpCoach: (coachId: 'A1' | 'B2' | 'S2' | 'PC' | 'PLATFORM') => void;
  onAwardArtifact: (station: HeritageStation, bonusXp: number) => void;
  onAdvanceMystery: (mysteryId: string, stepIdx: number) => void;
  onClose: () => void;
}

const STYLE_ID = 'sve-hub-styles';

function esc(s: string): string {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function injectHubStyles(): void {
  if (document.getElementById(STYLE_ID)) return;
  const st = document.createElement('style');
  st.id = STYLE_ID;
  st.textContent = `
.sve-hub-backdrop{position:fixed;inset:0;z-index:110;background:rgba(16,26,38,.58);display:flex;align-items:center;justify-content:center;padding:16px}
.sve-hub{width:min(880px,96vw);max-height:88dvh;display:flex;flex-direction:column;background:linear-gradient(170deg,#fdf8ec,#f3e5c6);color:#2b2118;border:2.5px solid #33241a;border-top:6px solid #c89a3d;border-radius:16px;box-shadow:0 24px 60px rgba(0,0,0,.45);overflow:hidden;font-family:Inter,"Noto Sans","Noto Sans Kannada","Noto Sans Tamil","Noto Sans Devanagari","Noto Sans Bengali","Noto Sans Malayalam",sans-serif}
.sve-hub-head{display:flex;align-items:center;justify-content:space-between;padding:12px 16px;background:#16283c;color:#f3e7cf}
.sve-hub-head h2{margin:0;font-family:Fraunces,Georgia,serif;font-size:1.15rem;color:#e3b95c}
.sve-hub-close{background:rgba(255,249,236,.14);color:#f3e7cf;border:1px solid rgba(227,185,92,.5);border-radius:8px;width:32px;height:32px;font-weight:800;cursor:pointer}
.sve-hub-tabs{display:flex;gap:4px;padding:8px 14px;background:#e9d8b3;border-bottom:1.5px solid #c9973f;flex-wrap:wrap}
.sve-hub-tab{border:1.5px solid transparent;background:transparent;color:#33241a;font-weight:700;font-size:.8rem;padding:6px 12px;border-radius:999px;cursor:pointer}
.sve-hub-tab.active{background:#16283c;color:#e3b95c;border-color:#c89a3d}
.sve-hub-body{padding:14px 16px;overflow-y:auto;flex:1 1 auto;display:flex;flex-direction:column;gap:12px}
.sve-h-card{background:#fffdf6;border:1.5px solid #d4bc88;border-radius:12px;padding:12px 14px}
.sve-h-card h3{margin:0 0 4px;font-family:Fraunces,Georgia,serif;font-size:1.02rem;color:#2b2118}
.sve-h-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px}
.sve-h-pill{display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:999px;font-size:.72rem;font-weight:700;background:#f0dfb4;color:#6e470e;border:1px solid #c89a3d}
.sve-h-btn{border:1.5px solid #33241a;background:#e8a91c;color:#2b2118;font-weight:800;font-size:.78rem;padding:6px 12px;border-radius:8px;cursor:pointer}
.sve-h-btn:hover{background:#f3bd3a}
.sve-h-btn--sec{background:#fdf8ec;color:#2b2118}
.sve-h-btn--red{background:#c93e16;color:#fff9ec;border-color:#7d2107}
.sve-station-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px}
.sve-st{background:#fdf8ec;border:1.5px solid #d4bc88;border-radius:10px;padding:9px 11px;font-size:.8rem}
.sve-st.now{border-color:#c93e16;background:#fff4e2;box-shadow:0 0 0 2px rgba(201,62,22,.16)}
.sve-bridge-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:7px;margin-top:8px}
.sve-br-cell{background:#fdf8ec;border:1px solid #d4bc88;border-radius:8px;padding:7px 9px;font-size:.8rem}
.sve-br-cell.active-lang{background:#fff1cc;border:2px solid #c89a3d}
.sve-br-nat{font-size:1.05rem;font-weight:700;color:#16283c;line-height:1.3}
.sve-br-ph{font-size:.74rem;color:#5c4839;font-style:italic}
.sve-br-meta{font-size:.66rem;text-transform:uppercase;letter-spacing:.05em;color:#7d5514;margin-top:2px}
.sve-pa-box{background:#16283c;color:#f3e7cf;border:1.5px solid #c89a3d;border-radius:10px;padding:10px 12px;margin-top:8px}
.sve-pa-nat{font-size:1.05rem;font-weight:600;color:#ffe29a;margin:3px 0}
.sve-postcard-wrap{display:flex;flex-direction:column;align-items:center;gap:10px}
.sve-postcard-wrap canvas{width:100%;max-width:780px;height:auto;border:2px solid #33241a;border-radius:10px;box-shadow:0 10px 26px rgba(0,0,0,.22)}
.sve-step{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 10px;border-radius:9px;background:#fdf8ec;border:1px solid #d4bc88;font-size:.81rem}
.sve-step.done{background:#e7f4e9;border-color:#3e7a4e}
`;
  document.head.appendChild(st);
}

/** Play a brief nostalgic Indian Railways station chime via WebAudio. */
function playPaChime(): void {
  if (bgmGate.isMasterMuted) return;
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const notes = [523.25, 659.25, 783.99, 659.25];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const t = ctx.currentTime + i * 0.16;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  } catch { /* autoplay safe */ }
}

/** Draw a crisp archival Indian Railways illustrated Journey Postcard onto Canvas! */
function drawPostcard(
  canvas: HTMLCanvasElement,
  route: RoutePack,
  state: PlayerState,
  progress: JourneyProgress,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = 1200;
  const H = 750;
  canvas.width = W;
  canvas.height = H;

  // Warm archival cream cardstock
  ctx.fillStyle = '#f6ecd9';
  ctx.fillRect(0, 0, W, H);
  // Subtle left/right ticket notches
  ctx.strokeStyle = '#33241a';
  ctx.lineWidth = 5;
  ctx.strokeRect(24, 24, W - 48, H - 48);
  ctx.strokeStyle = '#c89a3d';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(38, 38, W - 76, H - 76);

  // Header band
  ctx.fillStyle = '#16283c';
  ctx.fillRect(38, 38, W - 76, 118);
  ctx.fillStyle = '#e3b95c';
  ctx.font = '700 18px Inter, sans-serif';
  ctx.fillText(`TRAIN NO. ${route.trainNo} · ${route.trainName.toUpperCase()}`, 70, 82);
  ctx.fillStyle = '#fdf8ec';
  ctx.font = '700 40px Fraunces, Georgia, serif';
  ctx.fillText(`${route.from}  ↔  ${route.to}`, 70, 132);

  // Vermilion railway cancellation stamp
  ctx.save();
  ctx.translate(W - 180, 165);
  ctx.rotate(-0.14);
  ctx.strokeStyle = '#c93e16';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#c93e16';
  ctx.font = '800 15px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SWARNA VANA', 0, -20);
  ctx.font = '800 24px Fraunces, Georgia, serif';
  ctx.fillText(route.language.toUpperCase(), 0, 8);
  ctx.font = '700 13px Inter, sans-serif';
  ctx.fillText(new Date().toLocaleDateString('en-IN'), 0, 32);
  ctx.restore();

  // Vertical divider
  ctx.strokeStyle = 'rgba(51,36,26,0.28)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(640, 195);
  ctx.lineTo(640, H - 105);
  ctx.stroke();
  ctx.setLineDash([]);

  // Left: Mastered / Clipped Words in Brass-Gold
  ctx.fillStyle = '#7d5514';
  ctx.font = '800 16px Inter, sans-serif';
  ctx.fillText('WORDS CARRIED HOME', 72, 215);
  const words = Object.values(state.clipped ?? {});
  const mastered = words.filter((w) => w.mastered);
  if (!words.length) {
    ctx.fillStyle = '#5c4839';
    ctx.font = '500 20px Inter, sans-serif';
    ctx.fillText('Board the train, wipe fogged windows,', 72, 265);
    ctx.fillText('and clip your first phrases!', 72, 296);
  } else {
    words.slice(0, 9).forEach((w, i) => {
      const y = 262 + i * 42;
      ctx.fillStyle = w.mastered ? '#f0dfb4' : '#fffdf6';
      ctx.strokeStyle = w.mastered ? '#c89a3d' : '#cbb78d';
      ctx.lineWidth = 2;
      ctx.fillRect(70, y - 26, 520, 34);
      ctx.strokeRect(70, y - 26, 520, 34);
      ctx.fillStyle = '#16283c';
      ctx.font = '700 18px Inter, "Noto Sans Kannada", "Noto Sans Devanagari", sans-serif';
      ctx.fillText(`${w.mastered ? '★ ' : '• '}${w.native} (${w.phonetic})`, 84, y - 2);
      ctx.fillStyle = '#5c4839';
      ctx.font = '500 15px Inter, sans-serif';
      ctx.fillText(`— ${w.gloss}`, 355, y - 3);
    });
  }

  // Right: Journey stats, Heritage Artifacts, Stamps
  ctx.fillStyle = '#7d5514';
  ctx.font = '800 16px Inter, sans-serif';
  ctx.fillText('JOURNEY RECORD', 682, 215);
  const stats = [
    `Stamps Earned: ${state.stamps.filter(Boolean).length} / 3`,
    `Words Clipped: ${words.length}  (${mastered.length} mastered)`,
    `Mysteries Solved: ${progress.solvedMysteries.length}`,
    `PA Announcements Decoded: ${progress.paDecodedCount}`,
    `Wallet Remaining: ₹${state.wallet}   ·   XP: ${state.xp ?? 0}`,
  ];
  ctx.fillStyle = '#2b2118';
  ctx.font = '600 21px Inter, sans-serif';
  stats.forEach((line, i) => ctx.fillText(line, 682, 265 + i * 40));

  ctx.fillStyle = '#7d5514';
  ctx.font = '800 16px Inter, sans-serif';
  ctx.fillText('HERITAGE SOUVENIRS COLLECTED', 682, 495);
  if (!progress.artifacts.length) {
    ctx.fillStyle = '#5c4839';
    ctx.font = '500 18px Inter, sans-serif';
    ctx.fillText('Decode a station PA announcement to collect your first keepsake!', 682, 534);
  } else {
    progress.artifacts.slice(0, 5).forEach((a, i) => {
      ctx.fillStyle = '#2b2118';
      ctx.font = '600 19px Inter, sans-serif';
      ctx.fillText(`${a.emoji}  ${a.name} (${a.station})`, 682, 536 + i * 30);
    });
  }

  // Footer motto
  ctx.fillStyle = '#16283c';
  ctx.fillRect(38, H - 92, W - 76, 54);
  ctx.fillStyle = '#e3b95c';
  ctx.font = '700 18px Fraunces, Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Lurk · Clip · Use · Master  —  Language is culture, heritage & warmth.', W / 2, H - 59);
  ctx.textAlign = 'left';
}

export function renderJourneyHub(container: HTMLElement, opts: JourneyHubOptions): void {
  injectHubStyles();
  const stations = stationsForRoute(opts.route.id);
  let activeTab: 'stations' | 'mystery' | 'bridge' | 'postcard' = 'stations';
  let activeConceptIdx = 0;
  let paMsg = '';

  const render = () => {
    const curStation = stations[opts.progress.stationIdx % stations.length];
    const lap = Math.floor(opts.progress.stationIdx / stations.length) + 1;
    const activeMystery = BOGIE_MYSTERIES.find((m) => m.id === opts.progress.mysteryId) ?? BOGIE_MYSTERIES[0];

    let bodyHtml = '';

    if (activeTab === 'stations') {
      const choices = [curStation.haltMinutes, curStation.haltMinutes + 2, Math.max(1, curStation.haltMinutes - 1)]
        .filter((v, i, a) => a.indexOf(v) === i)
        .sort((a, b) => a - b);
      bodyHtml = `
        <div class="sve-h-card">
          <h3>🚂 Endless Heritage Journey · Loop ${lap}</h3>
          <p style="font-size:.82rem;color:#5c4839;margin:0">Every halt brings a new real Indian station, a heritage story, and a megaphone announcement to decode — your journey never hits a dead end.</p>
          <div class="sve-pa-box">
            <div style="font-size:.68rem;letter-spacing:.08em;text-transform:uppercase;color:#c3cfdb">📢 Live Platform Megaphone · Platform ${curStation.platformNo}</div>
            <div class="sve-pa-nat">${esc(curStation.paLine)}</div>
            <div style="font-size:.8rem;color:#d9e2ec;font-style:italic">${esc(curStation.paPhonetic)}</div>
            <div style="margin-top:8px;font-size:.8rem"><b>Ear Challenge:</b> How many minutes does the express halt at <b>${esc(curStation.name)}</b>?</div>
            <div class="sve-h-row">
              ${choices.map((m) => `<button type="button" class="sve-h-btn sve-h-btn--sec" data-pa-guess="${m}">${m} min</button>`).join('')}
              <button type="button" class="sve-h-btn sve-h-btn--red" data-pa-halt>🚪 Pull into ${esc(curStation.name)} (60s Halt)</button>
            </div>
            ${paMsg ? `<div style="margin-top:7px;font-size:.8rem;color:#ffe29a">${esc(paMsg)}</div>` : ''}
          </div>
        </div>
        <div class="sve-station-list">
          ${stations.map((s, idx) => {
            const isNow = idx === opts.progress.stationIdx % stations.length;
            const owned = opts.progress.artifacts.some((a) => a.name === s.artifact);
            return `<div class="sve-st${isNow ? ' now' : ''}">
              <div style="font-weight:800;color:#16283c">${isNow ? '📍 ' : ''}${esc(s.name)} <span style="font-weight:600;color:#7d5514">(${esc(s.nativeName)})</span></div>
              <div style="margin:4px 0;color:#4c5a68">${esc(s.heritageFact)}</div>
              <div><span class="sve-h-pill">${s.artifactEmoji} ${esc(s.artifact)}${owned ? ' ✓' : ''}</span></div>
            </div>`;
          }).join('')}
        </div>`;
    } else if (activeTab === 'mystery') {
      const doneCount = opts.progress.mysteryStep;
      const isSolved = opts.progress.solvedMysteries.includes(activeMystery.id);
      bodyHtml = `
        <div class="sve-h-card">
          <h3>🔍 ${esc(activeMystery.title)}</h3>
          <p style="font-size:.82rem;color:#5c4839;margin:0 0 8px">${esc(activeMystery.summary)}</p>
          <span class="sve-h-pill">${activeMystery.souvenirEmoji} Reward: ${esc(activeMystery.souvenir)}${isSolved ? ' — SOLVED ✓' : ''}</span>
          <div style="display:flex;flex-direction:column;gap:7px;margin-top:10px">
            ${activeMystery.steps.map((st, idx) => {
              const cleared = isSolved || idx < doneCount;
              const unlocked = isSolved || idx <= doneCount;
              return `<div class="sve-step${cleared ? ' done' : ''}">
                <div>
                  <div style="font-weight:800">${cleared ? '✓ ' : (unlocked ? '→ ' : '🔒 ')}${esc(st.clueTitle)}</div>
                  <div style="color:#4c5a68;font-size:.77rem">${cleared ? esc(st.rewardLine) : esc(st.clueHint)}</div>
                  <div style="color:#7d5514;font-size:.71rem;margin-top:2px">Skill: ${esc(st.learnFocus)}</div>
                </div>
                ${!cleared && unlocked ? `<button type="button" class="sve-h-btn" data-mjump="${st.coach}">Go to ${st.coach}</button>` : ''}
              </div>`;
            }).join('')}
          </div>
        </div>
        <div class="sve-h-row">
          ${BOGIE_MYSTERIES.map((m) => `<button type="button" class="sve-h-btn sve-h-btn--sec" data-mswitch="${m.id}">${m.souvenirEmoji} ${esc(m.title)}</button>`).join('')}
        </div>`;
    } else if (activeTab === 'bridge') {
      const c = HERITAGE_BRIDGE[activeConceptIdx];
      bodyHtml = `
        <div class="sve-h-row" style="margin-top:0">
          ${HERITAGE_BRIDGE.map((item, i) => `<button type="button" class="sve-h-btn${i === activeConceptIdx ? '' : ' sve-h-btn--sec'}" data-bidx="${i}">${esc(item.concept)}</button>`).join('')}
        </div>
        <div class="sve-h-card">
          <h3>🌉 ${esc(c.concept)} — Across All 10 Indian Languages</h3>
          <p style="font-size:.82rem;color:#4c5a68;margin:0"><b>Shared Root:</b> ${esc(c.rootNote)}</p>
          <p style="font-size:.8rem;color:#7d5514;margin:4px 0 0"><b>Culture:</b> ${esc(c.culturalInsight)}</p>
          <div class="sve-bridge-grid">
            ${c.entries.map((e) => `
              <div class="sve-br-cell${e.lang === opts.route.lang ? ' active-lang' : ''}">
                <div class="sve-br-nat">${esc(e.native)}</div>
                <div class="sve-br-ph">${esc(e.phonetic)}</div>
                <div class="sve-br-meta">${esc(e.language)} · ${e.family}</div>
              </div>`).join('')}
          </div>
        </div>`;
    } else {
      bodyHtml = `
        <div class="sve-postcard-wrap">
          <canvas id="sve-postcard-canvas"></canvas>
          <div class="sve-h-row">
            <button type="button" class="sve-h-btn" id="sve-dl-postcard">⬇ Download Journey Postcard (PNG)</button>
          </div>
        </div>`;
    }

    container.innerHTML = `
      <div class="sve-hub-backdrop" data-hub-bg>
        <section class="sve-hub" role="dialog" aria-modal="true" aria-label="Journey and Heritage Hub">
          <div class="sve-hub-head">
            <h2>🧭 ${esc(opts.route.trainName)} — Heritage Hub (${opts.liveMode ? 'Live Sarvam' : 'Mock Rehearsal'})</h2>
            <button type="button" class="sve-hub-close" data-hub-close aria-label="Close">✕</button>
          </div>
          <nav class="sve-hub-tabs">
            <button type="button" class="sve-hub-tab${activeTab === 'stations' ? ' active' : ''}" data-htab="stations">🚂 Stations &amp; PA Dash</button>
            <button type="button" class="sve-hub-tab${activeTab === 'mystery' ? ' active' : ''}" data-htab="mystery">🔍 Bogie Mystery</button>
            <button type="button" class="sve-hub-tab${activeTab === 'bridge' ? ' active' : ''}" data-htab="bridge">🌉 10-Language Bridge</button>
            <button type="button" class="sve-hub-tab${activeTab === 'postcard' ? ' active' : ''}" data-htab="postcard">📮 Journey Postcard</button>
          </nav>
          <div class="sve-hub-body">${bodyHtml}</div>
        </section>
      </div>`;

    // Wire events
    container.querySelector('[data-hub-close]')?.addEventListener('click', opts.onClose);
    container.querySelector('[data-hub-bg]')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) opts.onClose();
    });
    container.querySelectorAll<HTMLButtonElement>('[data-htab]').forEach((b) => {
      b.addEventListener('click', () => {
        activeTab = b.dataset.htab as typeof activeTab;
        render();
      });
    });
    container.querySelectorAll<HTMLButtonElement>('[data-bidx]').forEach((b) => {
      b.addEventListener('click', () => {
        activeConceptIdx = Number(b.dataset.bidx);
        render();
      });
    });
    container.querySelectorAll<HTMLButtonElement>('[data-pa-guess]').forEach((b) => {
      b.addEventListener('click', () => {
        const g = Number(b.dataset.paGuess);
        if (g === curStation.haltMinutes) {
          playPaChime();
          paMsg = `✓ Exact ear! "${curStation.paGloss}" — Collected ${curStation.artifactEmoji} ${curStation.artifact} (+40 XP)!`;
          opts.onAwardArtifact(curStation, 40);
          render();
        } else {
          paMsg = `Close! Listen for "${curStation.paPhonetic}" — answer is ${curStation.haltMinutes} min.`;
          render();
        }
      });
    });
    container.querySelector('[data-pa-halt]')?.addEventListener('click', () => {
      playPaChime();
      opts.onTriggerHalt(curStation);
      opts.onClose();
    });
    container.querySelectorAll<HTMLButtonElement>('[data-mjump]').forEach((b) => {
      b.addEventListener('click', () => {
        const c = b.dataset.mjump as 'A1' | 'B2' | 'S2' | 'PC' | 'PLATFORM';
        opts.onJumpCoach(c);
        opts.onClose();
      });
    });
    container.querySelectorAll<HTMLButtonElement>('[data-mswitch]').forEach((b) => {
      b.addEventListener('click', () => {
        if (b.dataset.mswitch) opts.onAdvanceMystery(b.dataset.mswitch, -1);
        render();
      });
    });
    if (activeTab === 'postcard') {
      const pc = container.querySelector<HTMLCanvasElement>('#sve-postcard-canvas');
      if (pc) {
        drawPostcard(pc, opts.route, opts.state, opts.progress);
        container.querySelector('#sve-dl-postcard')?.addEventListener('click', () => {
          const a = document.createElement('a');
          a.download = `swarna-vana-${opts.route.id}-postcard.png`;
          a.href = pc.toDataURL('image/png');
          a.click();
        });
      }
    }
  };

  render();
}
