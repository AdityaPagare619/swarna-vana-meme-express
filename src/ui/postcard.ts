// Swarna Vana Express — Downloadable Vintage Journey Postcard PNG Generator
// Pure HTML Canvas: train stamps, up to 5 clipped Indic words, Sarvam 8-API seal.

// Lane 4: Achievements + Mini-Map notebook styling (CSS-only over
// questNotebook.ts markup). Imported here because postcard.ts is loaded
// by main.ts after theme.css, so these rules win equal-specificity ties.
import './styles/notebook-extras.css';
import type { PlayerState, RoutePack } from '../../shared/contracts';
import type { ApnaState } from '../state/apnaState';

const STAMP_NAMES = ['HAWKER\nFLUENCY', 'COACH\nDIPLOMACY', 'PLATFORM\nHALT'];

export interface PostcardOptions {
  state: PlayerState;
  route: RoutePack;
  apnaState: ApnaState;
  onClose: () => void;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function renderPostcardCanvas(
  state: PlayerState,
  route: RoutePack,
  apnaState: ApnaState,
): HTMLCanvasElement {
  const W = 1200;
  const H = 675;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Warm parchment background with subtle vignette
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#fdf5e1');
  bg.addColorStop(1, '#ecd6a7');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Outer postage frame + brass double border
  ctx.strokeStyle = '#16283c';
  ctx.lineWidth = 8;
  drawRoundedRect(ctx, 22, 22, W - 44, H - 44, 18);
  ctx.stroke();

  ctx.strokeStyle = '#c89128';
  ctx.lineWidth = 2.5;
  drawRoundedRect(ctx, 36, 36, W - 72, H - 72, 12);
  ctx.stroke();

  // Top navy header banner
  const headerGrad = ctx.createLinearGradient(44, 44, W - 44, 160);
  headerGrad.addColorStop(0, '#132238');
  headerGrad.addColorStop(1, '#263f62');
  ctx.fillStyle = headerGrad;
  drawRoundedRect(ctx, 50, 50, W - 100, 124, 10);
  ctx.fill();

  // Accent bar
  ctx.fillStyle = route.accent || '#f2b84b';
  ctx.fillRect(50, 166, W - 100, 8);

  // Header text
  ctx.fillStyle = '#f6d57a';
  ctx.font = '800 18px Inter, system-ui, sans-serif';
  ctx.fillText(`INDIAN EXPRESS POSTCARD · NO. ${route.trainNo} · #NEWLEARNER`, 80, 90);

  ctx.fillStyle = '#fff9ec';
  ctx.font = '900 44px Georgia, serif';
  ctx.fillText(`${route.trainName} — ${route.language}`, 80, 140);

  ctx.fillStyle = '#fce5a4';
  ctx.font = '700 22px Inter, system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${route.from} → ${route.to}`, W - 80, 138);
  ctx.textAlign = 'left';

  // Left column: 5 clipped Indic words
  ctx.fillStyle = '#b83b14';
  ctx.font = '900 17px Inter, system-ui, sans-serif';
  ctx.fillText('WORDS I LEARNED ON THE TRAIN', 78, 224);

  const words = Object.values(state.clipped).slice(0, 5);
  if (words.length === 0) {
    ctx.fillStyle = '#5c462b';
    ctx.font = 'italic 22px Georgia, serif';
    ctx.fillText('Walk through the coaches, wipe a fogged window,', 78, 286);
    ctx.fillText('and your favorite words will ink themselves right here!', 78, 322);
  } else {
    words.forEach((entry, i) => {
      const y = 248 + i * 64;
      ctx.fillStyle = '#fffaf0';
      ctx.strokeStyle = '#c9a667';
      ctx.lineWidth = 1.8;
      drawRoundedRect(ctx, 74, y, 610, 54, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = entry.mastered ? '#2e6b34' : '#c0391f';
      ctx.beginPath();
      ctx.arc(98, y + 27, 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#16283c';
      ctx.font = '800 22px "Noto Sans Devanagari", "Noto Sans Kannada", "Noto Sans Tamil", "Noto Sans Bengali", Inter, sans-serif';
      ctx.fillText(entry.native.slice(0, 26), 118, y + 26);

      ctx.fillStyle = '#6c5433';
      ctx.font = '500 14px Inter, system-ui, sans-serif';
      ctx.fillText(`${entry.phonetic}  →  ${entry.gloss}`.slice(0, 58), 118, y + 45);
    });
  }

  // Right column: divider + 3 Journey Stamps + XP/Badges
  ctx.strokeStyle = 'rgba(130, 96, 42, 0.35)';
  ctx.setLineDash([8, 6]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(720, 206);
  ctx.lineTo(720, 570);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#16283c';
  ctx.font = '900 17px Inter, system-ui, sans-serif';
  ctx.fillText('JOURNEY STAMPS', 752, 224);

  STAMP_NAMES.forEach((lbl, i) => {
    const earned = !!state.stamps[i];
    const cx = 812 + i * 130;
    const cy = 310;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((i - 1) * 0.08);
    ctx.strokeStyle = earned ? '#c0391f' : 'rgba(110, 82, 37, 0.35)';
    ctx.lineWidth = earned ? 4.5 : 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = earned ? '#c0391f' : 'rgba(110, 82, 37, 0.45)';
    ctx.font = '900 13px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    const [a, b] = lbl.split('\n');
    ctx.fillText(earned ? '✓ ' + a : a, 0, -4);
    ctx.fillText(b, 0, 14);
    ctx.restore();
  });

  // Stats box
  ctx.fillStyle = '#16283c';
  drawRoundedRect(ctx, 750, 404, 376, 138, 12);
  ctx.fill();

  const stats = [
    ['CLIPPED', `${Object.keys(state.clipped).length} words`],
    ['XP', `${state.xp ?? 0} pts`],
    ['BADGES', `${apnaState.badges.length} earned`],
    ['WALLET', `₹${state.wallet}`],
  ];
  stats.forEach(([k, v], i) => {
    const sx = 776 + (i % 2) * 176;
    const sy = 446 + Math.floor(i / 2) * 62;
    ctx.fillStyle = '#d9b56c';
    ctx.font = '800 12px Inter, system-ui, sans-serif';
    ctx.fillText(k, sx, sy);
    ctx.fillStyle = '#fff9ec';
    ctx.font = '900 24px Georgia, serif';
    ctx.fillText(v, sx, sy + 28);
  });

  // Bottom footer credit strip
  ctx.fillStyle = '#4a3519';
  ctx.font = '700 15px Inter, system-ui, sans-serif';
  ctx.fillText('Swarna Vana: Meme Express × Akshara-Shala  ·  swarna-meme-express.vercel.app', 74, H - 56);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#b83b14';
  ctx.fillText('Powered by 8 Sarvam AI APIs (105B · Bulbul · Saaras · Prism · Mayura · Dictate · Embed · IVC)', W - 74, H - 56);
  ctx.textAlign = 'left';

  return canvas;
}

export function openPostcardModal(host: HTMLElement, opts: PostcardOptions): () => void {
  const wrap = document.createElement('div');
  wrap.className = 'sve-pc-backdrop';
  const canvas = renderPostcardCanvas(opts.state, opts.route, opts.apnaState);

  const destroy = () => {
    window.removeEventListener('keydown', onKey);
    wrap.remove();
  };

  wrap.innerHTML = `
    <section class="sve-pc-shell" role="dialog" aria-modal="true" aria-label="Journey Postcard">
      <header class="sve-pc-head">
        <div>
          <span class="sve-pc-eyebrow">SOUVENIR POSTCARD · PNG</span>
          <h2>Your ${opts.route.language} Journey Stamp Card</h2>
        </div>
        <button type="button" class="sve-nb-close" data-pc-close aria-label="Close postcard">✕</button>
      </header>
      <div class="sve-pc-preview" data-pc-slot></div>
      <div class="sve-pc-actions">
        <button type="button" class="sve-btn sve-btn--vermilion" data-pc-dl>⬇ Download PNG</button>
        <button type="button" class="sve-btn" data-pc-copy>📋 Copy Share Caption</button>
      </div>
    </section>
  `;

  canvas.className = 'sve-pc-canvas';
  wrap.querySelector('[data-pc-slot]')?.appendChild(canvas);

  wrap.querySelector('[data-pc-close]')?.addEventListener('click', () => { destroy(); opts.onClose(); });
  wrap.addEventListener('click', (e) => { if (e.target === wrap) { destroy(); opts.onClose(); } });

  wrap.querySelector('[data-pc-dl]')?.addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `swarna-vana-${opts.route.id}-postcard.png`;
    a.click();
  });

  const copyBtn = wrap.querySelector<HTMLButtonElement>('[data-pc-copy]');
  copyBtn?.addEventListener('click', () => {
    const words = Object.values(opts.state.clipped).slice(0, 3).map((w) => w.native).join(', ');
    const caption = `Just rode ${opts.route.trainName} (${opts.route.language}) on Swarna Vana Express! Stamps: ${opts.state.stamps.filter(Boolean).length}/3 · Clipped: ${Object.keys(opts.state.clipped).length} words${words ? ` (${words})` : ''} · Powered by 8 Sarvam AI APIs. https://swarna-meme-express.vercel.app #NewLearner`;
    void navigator.clipboard?.writeText(caption).then(() => {
      if (copyBtn) copyBtn.textContent = '✓ Caption Copied!';
    });
  });

  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { destroy(); opts.onClose(); } };
  window.addEventListener('keydown', onKey);
  host.appendChild(wrap);
  return destroy;
}
