// Departure board ("Swarna Vana × Sarvam × Saaras" Cosmic Twilight Junction)
// + Pocket Journey Ticket. Zero external deps, preserves exact public exports:
//   renderDepartureBoard(el, routes, onBoard)
//   renderTicket(el, state, route)
import { type CoachId, type LangCode, type PlayerState, type RoutePack } from '../../shared/contracts';
import { createState, currentObjective, STAMP_TITLES } from '../game/quests';

const TONGUES: { code: LangCode; label: string }[] = [
  { code: 'en-IN', label: 'English' }, { code: 'hi-IN', label: 'Hindi · हिन्दी' },
  { code: 'kn-IN', label: 'Kannada · ಕನ್ನಡ' }, { code: 'ta-IN', label: 'Tamil · தமிழ்' },
  { code: 'mr-IN', label: 'Marathi · मराठी' }, { code: 'bn-IN', label: 'Bengali · বাংলা' },
  { code: 'ml-IN', label: 'Malayalam · മലയാളം' }, { code: 'te-IN', label: 'Telugu · తెలుగు' },
  { code: 'gu-IN', label: 'Gujarati · ગુજરાતી' }, { code: 'pa-IN', label: 'Punjabi · ਪੰਜਾਬੀ' },
  { code: 'od-IN', label: 'Odia · ଓଡ଼ିଆ' },
];
// Stamp names come from quests.ts (single source of truth) — never re-type
// them here; a local copy is exactly how ticket vs HUD labels drifted.
const STAMP_LABELS = STAMP_TITLES;

const ROUTE_THUMB: Record<string, string> = {
  marathi: '/khidki/mr.jpg',
  deccan: '/khidki/mr.jpg',
  mr: '/khidki/mr.jpg',
  punjabi: '/khidki/pa.jpg',
  pa: '/khidki/pa.jpg',
  bengali: '/khidki/bn.jpg',
  howrah: '/khidki/bn.jpg',
  bn: '/khidki/bn.jpg',
  tamil: '/khidki/ta.jpg',
  cholan: '/khidki/ta.jpg',
  ta: '/khidki/ta.jpg',
  kannada: '/khidki/kn.jpg',
  kaveri: '/khidki/kn.jpg',
  kn: '/khidki/kn.jpg',
  hindi: '/opening_seq/hero.jpg',
  gomti: '/opening_seq/hero.jpg',
  hi: '/opening_seq/hero.jpg',
};

function routeThumbnail(route: RoutePack): string | null {
  const hay = `${route.id} ${route.lang} ${route.language} ${route.trainName}`.toLowerCase();
  for (const [key, url] of Object.entries(ROUTE_THUMB)) {
    if (hay.includes(key)) return url;
  }
  return null;
}

const SARVAM_FLEET = [
  { id: 'SAARAS', color: '#ff7847', role: 'Live Speech-to-Text — hears Hinglish, slang & regional accents over train noise' },
  { id: '105B', color: '#f2b84b', role: 'Sarvam-105B — powers 40 living NPC minds, cultural lore & custom window shayari' },
  { id: 'BULBUL', color: '#38b2ac', role: 'Bulbul v4 — 83 distinct Indian voices speaking every coach & lyric word aloud' },
  { id: 'PRISM', color: '#a78bfa', role: 'Sarvam Prism — ultra-fast referee judging politeness, humor & rhyme clashes' },
  { id: 'MAYURA', color: '#fb7185', role: 'Mayura — bridges 11 Indic scripts with zero-spoiler contextual glosses' },
] as const;

const MISSION_CARDS = [
  { icon: '🪟', title: '6 Musical Windows', desc: 'Roll down the brass shutter to wipe fog, catch lyrics & sing in MR, PA, BN, TA, KN & HI.' },
  { icon: '✨', title: 'Sarvi (क → A)', desc: 'Crack unfamiliar scripts syllable-by-syllable & forge real words across 11 languages.' },
  { icon: '⚔️', title: '12 Meme Legends', desc: 'Step into Coach D1 for zero-politics banter battles, Antakshari & gossip badges.' },
  { icon: '🎙️', title: 'Speak Live · 3 Stamps', desc: 'Hold Space to talk via Saaras & climb from Stranger → Friend → Apna before halt.' },
] as const;

const UPDATED_ROADMAP: Array<{ id: string; reg: string; meme?: boolean }> = [
  { id: 'A1', reg: 'Polite' },
  { id: 'B2', reg: 'Families' },
  { id: 'S2', reg: 'Hawkers' },
  { id: 'D1', reg: '12 Memes', meme: true },
  { id: 'PC', reg: 'Pantry' },
  { id: 'HALT', reg: '60s Rush' },
];

type Attrs = Record<string, string | boolean>;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string, attrs?: Attrs): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v === true) n.setAttribute(k, '');
    else if (v !== false) n.setAttribute(k, String(v));
  }
  return n;
}
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/* ---------------- split-flap ---------------- */
function splitFlap(text: string): HTMLElement {
  const wrap = h('span', 'sve-p-flaps', undefined, { 'aria-hidden': 'true' });
  const cells: HTMLElement[] = [];
  for (const ch of text) {
    if (ch === ' ') { wrap.append(h('span', 'sve-p-flap-gap')); continue; }
    const cell = h('span', 'sve-p-flap');
    cell.append(h('span', 'sve-p-flap-char', ch));
    wrap.append(cell); cells.push(cell);
  }
  if (reducedMotion()) return wrap;
  const glyphs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ·ककनमस';
  const start = performance.now();
  cells.forEach((c) => c.classList.add('sve-p-flap--rolling'));
  const tick = () => {
    if (!wrap.isConnected && performance.now() - start > 50) return;
    let rolling = false;
    cells.forEach((cell, i) => {
      const settleAt = 240 + i * 52;
      const chEl = cell.firstElementChild as HTMLElement;
      if (performance.now() - start >= settleAt) {
        chEl.textContent = text.replace(/ /g, '')[i] ?? '';
        cell.classList.remove('sve-p-flap--rolling');
      } else {
        rolling = true;
        chEl.textContent = glyphs[Math.floor(Math.random() * glyphs.length)];
      }
    });
    if (rolling) window.setTimeout(tick, 48);
  };
  window.setTimeout(tick, 30);
  return wrap;
}

/* ---------------- animated Sarvam Model Fleet train canvas ---------------- */
function mountTrainCanvas(canvas: HTMLCanvasElement): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  const glyphs = ['क', 'ಕ', 'வ', 'ন', 'ਨ', 'త', 'ગ', 'മ', 'ଅ', 'स', 'व', 'र'];
  interface Smoke { x: number; y: number; vx: number; vy: number; life: number; max: number; ch: string; r: number }
  const puffs: Smoke[] = [];
  let trainX = -560;
  let rafId = 0;
  let last = performance.now();
  let spawnTimer = 0;

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener('resize', resize);

  const drawFrame = (now: number) => {
    if (!canvas.isConnected) { window.removeEventListener('resize', resize); return; }
    const dt = Math.min(0.06, (now - last) / 1000);
    last = now;
    const w = canvas.clientWidth || 1000;
    const hh = canvas.clientHeight || 88;
    const railY = hh - 14;

    ctx.clearRect(0, 0, w, hh);

    // Glowing golden rail track line + sleepers
    ctx.strokeStyle = 'rgba(242, 184, 75, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, railY);
    ctx.lineTo(w, railY);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(242, 184, 75, 0.16)';
    for (let sx = 0; sx < w; sx += 18) {
      ctx.beginPath();
      ctx.moveTo(sx, railY + 1);
      ctx.lineTo(sx - 4, railY + 6);
      ctx.stroke();
    }

    if (!reducedMotion()) {
      trainX += 76 * dt;
      if (trainX > w + 120) trainX = -590;
    } else {
      trainX = Math.max(40, w * 0.5 - 260);
    }

    // Draw 5 glowing Sarvam AI coaches trailing behind the Express Locomotive!
    const coachW = 78;
    const coachH = 26;
    const gap = 8;
    for (let i = 0; i < SARVAM_FLEET.length; i++) {
      const model = SARVAM_FLEET[SARVAM_FLEET.length - 1 - i];
      const cx = trainX + i * (coachW + gap);
      const cy = railY - coachH - 4;
      if (cx > w + 100 || cx + coachW < -20) continue;

      // Coach body
      ctx.fillStyle = 'rgba(18, 28, 56, 0.92)';
      ctx.strokeStyle = model.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(cx, cy, coachW, coachH, 5);
      ctx.fill();
      ctx.stroke();

      // Warm roof glow stripe
      ctx.fillStyle = model.color;
      ctx.fillRect(cx + 6, cy + 2, coachW - 12, 2.2);

      // Tiny lit window dots
      ctx.fillStyle = 'rgba(255, 224, 150, 0.85)';
      ctx.fillRect(cx + 7, cy + 8, 7, 6);
      ctx.fillRect(cx + coachW - 14, cy + 8, 7, 6);

      // Model name badge
      ctx.fillStyle = '#fff5dc';
      ctx.font = '800 9.5px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(model.id, cx + coachW / 2, cy + 16.5);

      // Wheels
      ctx.fillStyle = '#d9a441';
      ctx.beginPath(); ctx.arc(cx + 16, railY - 2, 3.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + coachW - 16, railY - 2, 3.3, 0, Math.PI * 2); ctx.fill();

      // Glowing data pulse coupler line
      ctx.strokeStyle = 'rgba(255, 198, 92, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx + coachW, railY - 12);
      ctx.lineTo(cx + coachW + gap, railY - 12);
      ctx.stroke();
    }

    // Express Locomotive leading the fleet!
    const lx = trainX + SARVAM_FLEET.length * (coachW + gap);
    const ly = railY - 34;
    if (lx < w + 120 && lx + 92 > -20) {
      // Sweeping golden headlamp beam
      const grad = ctx.createLinearGradient(lx + 84, ly + 16, lx + 270, ly + 22);
      grad.addColorStop(0, 'rgba(255, 214, 102, 0.55)');
      grad.addColorStop(1, 'rgba(255, 140, 56, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(lx + 84, ly + 12);
      ctx.lineTo(lx + 270, ly - 18);
      ctx.lineTo(lx + 270, ly + 38);
      ctx.lineTo(lx + 84, ly + 22);
      ctx.closePath();
      ctx.fill();

      // Engine body
      ctx.fillStyle = '#c93e16';
      ctx.strokeStyle = '#f6d57a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(lx, ly + 6, 86, 26, [5, 14, 4, 4]);
      ctx.fill();
      ctx.stroke();

      // Brass chimney stack
      ctx.fillStyle = '#f2b84b';
      ctx.fillRect(lx + 62, ly - 4, 10, 11);
      // Glowing headlight orb
      ctx.fillStyle = '#fff8c4';
      ctx.beginPath(); ctx.arc(lx + 83, ly + 17, 4.5, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = '#fff8eb';
      ctx.font = '900 9px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SWARNA × AI', lx + 41, ly + 22);

      // Wheels
      ctx.fillStyle = '#f2b84b';
      [16, 40, 68].forEach((wx) => {
        ctx.beginPath(); ctx.arc(lx + wx, railY - 2, 4, 0, Math.PI * 2); ctx.fill();
      });

      // Puff glowing Indic script smoke glyphs upward!
      if (!reducedMotion()) {
        spawnTimer += dt;
        if (spawnTimer > 0.24) {
          spawnTimer = 0;
          puffs.push({
            x: lx + 66,
            y: ly - 6,
            vx: -20 - Math.random() * 18,
            vy: -22 - Math.random() * 18,
            life: 0,
            max: 1.9 + Math.random() * 0.9,
            ch: glyphs[Math.floor(Math.random() * glyphs.length)],
            r: 10 + Math.random() * 5,
          });
        }
      }
    }

    // Update & render glowing Indic glyph puffs
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.life += dt;
      if (p.life >= p.max) { puffs.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const a = (1 - p.life / p.max) * 0.85;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = '#ffd97a';
      ctx.font = `800 ${Math.round(p.r)}px "Noto Sans Devanagari", "Noto Sans Kannada", "Noto Sans Tamil", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(p.ch, p.x, p.y);
      ctx.restore();
    }

    rafId = requestAnimationFrame(drawFrame);
  };
  rafId = requestAnimationFrame(drawFrame);
  return () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', resize);
  };
}

/* ---------------- shared bits ---------------- */
function stampSlots(stamps: boolean[], punched: boolean): HTMLElement {
  const list = h('ol', 'sve-p-stamps', undefined, { 'aria-label': `${stamps.filter(Boolean).length} of 3 stamps earned` });
  STAMP_LABELS.forEach((label, i) => {
    const got = !!stamps[i];
    const li = h('li', `sve-p-stamp${got ? ' sve-p-stamp--punched' : ''}`);
    li.style.setProperty('--sve-p-i', String(i));
    li.append(
      h('span', 'sve-p-stamp-mark', got ? '✓' : String(i + 1), { 'aria-hidden': 'true' }),
      h('span', 'sve-p-stamp-label', label),
      h('span', 'sve-p-sr', got ? 'earned' : 'not yet earned'),
    );
    if (got && punched && !reducedMotion()) li.classList.add('sve-p-stamp--spring');
    list.append(li);
  });
  return list;
}

function updatedCoachRoadmap(): HTMLElement {
  const wrap = h('div', 'sve-jx-roadmap-wrap');
  wrap.append(h('h3', 'sve-p-eyebrow sve-jx-eyebrow', 'Your Walk Down 5760px of Train'));
  const ol = h('ol', 'sve-jx-roadmap');
  UPDATED_ROADMAP.forEach((c, i) => {
    const li = h('li', `sve-jx-coach${c.meme ? ' is-meme' : ''}`);
    li.append(h('strong', undefined, c.id), h('small', undefined, c.reg));
    ol.append(li);
    if (i < UPDATED_ROADMAP.length - 1) ol.append(h('li', 'sve-jx-road-arrow', '›', { 'aria-hidden': 'true' }));
  });
  wrap.append(ol);
  return wrap;
}

export interface DepartureBoardOptions {
  onAuditionRoute?: (route: RoutePack, btn: HTMLButtonElement) => void;
  dueSrsCount?: number;
  totalSrsCount?: number;
  onOpenChaiQuiz?: () => void;
}

/* ---------------- departure board ---------------- */
export function renderDepartureBoard(
  el: HTMLElement,
  routes: RoutePack[],
  onBoard: (routeId: string, nativeTongue: string) => void,
  opts?: DepartureBoardOptions,
): void {
  ensureStyles();
  el.replaceChildren();
  let selected: RoutePack | undefined = routes.find((r) => r.tier === 'flagship') ?? routes[0];
  let tongue: string = 'en-IN';
  let activeFleetTip = 'Hover any Sarvam model coach above to see how it powers the live express.';

  const shell = h('section', 'sve-jx-shell', undefined, { 'aria-labelledby': 'sve-p-board-title' });
  const bg = h('div', 'sve-jx-bg', undefined, { 'aria-hidden': 'true' });
  const scrim = h('div', 'sve-jx-scrim', undefined, { 'aria-hidden': 'true' });
  const content = h('div', 'sve-jx-content');

  // Top marquee strip — Swarna Vana × Sarvam × Saaras crossover!
  const strip = h('div', 'sve-jx-strip');
  const brandPill = h('span', 'sve-jx-collab-pill');
  brandPill.append(h('span', 'sve-jx-pulse-dot'), h('span', undefined, 'SWARNA VANA × SARVAM × SAARAS · TRACK 04'));
  strip.append(
    brandPill,
    h('span', 'sve-jx-strip-mid', '12904 · प्रस्थान · Live AI Indian Express'),
    h('span', 'sve-jx-strip-right', '10 ROUTES · 6 WINDOW SONGS · 12 MEME LEGENDS'),
  );

  // Split-flap hero title + live animated Sarvam Model Fleet Express!
  const head = h('header', 'sve-jx-head');
  const title = h('h1', 'sve-p-title sve-jx-title', undefined, { id: 'sve-p-board-title', 'aria-label': 'Swarna Vana Express' });
  title.append(splitFlap('SWARNA VANA'), splitFlap('EXPRESS'));

  const trainCanvas = h('canvas', 'sve-jx-train-canvas', undefined, { 'aria-hidden': 'true' });

  // Interactive Sarvam AI model legend strip
  const fleetRow = h('div', 'sve-jx-fleet', undefined, { role: 'list', 'aria-label': 'Sarvam AI models powering this train' });
  const tipEl = h('p', 'sve-jx-fleet-tip', activeFleetTip);
  SARVAM_FLEET.forEach((m) => {
    const chip = h('button', 'sve-jx-model-chip', undefined, { type: 'button' });
    chip.style.setProperty('--mc', m.color);
    chip.append(h('span', 'sve-jx-model-dot'), h('strong', undefined, m.id));
    chip.addEventListener('mouseenter', () => { activeFleetTip = m.role; tipEl.textContent = m.role; });
    chip.addEventListener('focus', () => { activeFleetTip = m.role; tipEl.textContent = m.role; });
    chip.addEventListener('click', () => { activeFleetTip = m.role; tipEl.textContent = m.role; });
    fleetRow.append(chip);
  });

  head.append(title, trainCanvas, fleetRow, tipEl);

  // Playful non-generic Mission Brief strip (what you actually explore!)
  const briefGrid = h('section', 'sve-jx-brief', undefined, { 'aria-label': 'What awaits inside this train' });
  MISSION_CARDS.forEach((mc) => {
    const card = h('article', 'sve-jx-mission');
    card.append(
      h('span', 'sve-jx-mission-icon', mc.icon, { 'aria-hidden': 'true' }),
      h('div', 'sve-jx-mission-copy'),
    );
    const copy = card.lastElementChild!;
    copy.append(h('strong', undefined, mc.title), h('p', undefined, mc.desc));
    briefGrid.append(card);
  });

  // Native tongue picker
  const tongueRow = h('div', 'sve-jx-tongue');
  const tongueLabel = h('label', 'sve-p-eyebrow sve-jx-tongue-label', 'I already speak', { for: 'sve-p-tongue-select' });
  const select = h('select', 'sve-p-select sve-jx-select', undefined, { id: 'sve-p-tongue-select' });
  for (const t of TONGUES) select.append(h('option', undefined, t.label, { value: t.code }));
  select.value = tongue;
  select.addEventListener('change', () => { tongue = select.value; refresh(); });
  tongueRow.append(tongueLabel, select, h('span', 'sve-jx-tongue-note', 'Meanings gloss into this language · mic optional anytime.'));
  if (opts?.onOpenChaiQuiz && (opts.totalSrsCount ?? 0) > 0) {
    const due = opts.dueSrsCount ?? 0;
    const quizBtn = h(
      'button',
      'sve-jx-srs-btn',
      due > 0 ? `☕ 30-sec Chai Quiz (${due} due)` : `☕ Chai Quiz (${opts.totalSrsCount} saved)`,
      { type: 'button' },
    );
    quizBtn.addEventListener('click', () => opts.onOpenChaiQuiz?.());
    tongueRow.append(quizBtn);
  }

  // 10 scenic route cards
  const grid = h('div', 'sve-p-routes sve-jx-routes', undefined, { role: 'group', 'aria-label': 'Choose your route' });
  const cardBtns = new Map<string, HTMLButtonElement>();
  for (const route of routes) {
    const thumb = routeThumbnail(route);
    const card = h('button', `sve-jx-route${thumb ? ' has-art' : ''}`, undefined, {
      type: 'button',
      'aria-pressed': String(route === selected),
      'aria-label': `${route.language}, ${route.trainName}, ${route.from} to ${route.to}`,
    });
    card.style.setProperty('--sve-p-accent', route.accent || '#f2b84b');
    card.style.setProperty('--sve-p-sky-a', route.sky?.[0] ?? '#2a3e66');
    card.style.setProperty('--sve-p-sky-b', route.sky?.[1] ?? '#131d38');

    const banner = h('span', 'sve-jx-route-banner');
    if (thumb) {
      banner.style.backgroundImage = `url("${thumb}")`;
      banner.append(h('span', 'sve-jx-song-tag', '🪟 Song'));
    } else {
      banner.append(h('span', 'sve-jx-song-tag is-new', route.tier === 'flagship' ? '★ Flagship' : 'New Route'));
    }
    banner.append(h('span', 'sve-jx-route-no', route.trainNo));

    const body = h('span', 'sve-jx-route-body');
    const native = h('span', 'sve-jx-route-native', route.nativeName, { lang: route.lang });
    const meta = h('span', 'sve-jx-route-meta', `${route.language} · ${route.trainName}`);
    const leg = h('span', 'sve-jx-route-leg', `${route.from} → ${route.to}`);
    const cry = h('span', 'sve-jx-route-cry', `“${route.hawkerCry.gloss}”`);
    if (opts?.onAuditionRoute) {
      const hear = h('span', 'sve-jx-hear-btn', '🔊 Hear', {
        role: 'button',
        tabindex: '0',
        title: `Hear "${route.hawkerCry.native}" in a real Bulbul v4 Flash voice`,
      });
      const trigger = (ev: Event) => {
        ev.stopPropagation();
        ev.preventDefault();
        opts.onAuditionRoute?.(route, hear as unknown as HTMLButtonElement);
      };
      hear.addEventListener('click', trigger);
      hear.addEventListener('keydown', (ke) => {
        if ((ke as KeyboardEvent).key === 'Enter' || (ke as KeyboardEvent).key === ' ') trigger(ke);
      });
      banner.append(hear);
    }
    body.append(native, meta, leg, cry);
    card.append(banner, body);

    card.addEventListener('click', () => { selected = route; refresh(); });
    card.addEventListener('dblclick', () => { selected = route; board(); });
    cardBtns.set(route.id, card);
    grid.append(card);
  }
  grid.addEventListener('keydown', (e) => {
    if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
    const btns = [...cardBtns.values()];
    const idx = btns.indexOf(document.activeElement as HTMLButtonElement);
    if (idx < 0) return;
    e.preventDefault();
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
    btns[(idx + step + btns.length) % btns.length].focus();
  });

  // Bottom boarding pass dock
  const bottom = h('div', 'sve-jx-bottom');
  const preview = h('div', 'sve-jx-preview', undefined, { 'aria-live': 'polite' });
  const boardBtn = h('button', 'sve-jx-board-btn', undefined, { type: 'button' });
  const board = () => { if (selected) onBoard(selected.id, tongue); };
  boardBtn.addEventListener('click', board);

  function refresh(): void {
    for (const [id, btn] of cardBtns) {
      const on = selected?.id === id;
      btn.setAttribute('aria-pressed', String(on));
      btn.classList.toggle('is-selected', on);
    }
    preview.replaceChildren();
    if (!selected) {
      boardBtn.disabled = true;
      boardBtn.textContent = 'BOARD';
      return;
    }
    boardBtn.disabled = false;
    const thumb = routeThumbnail(selected);
    const ticket = h('article', 'sve-p-ticket sve-p-ticket--preview sve-jx-ticket');
    const tHead = h('div', 'sve-p-ticket-head');
    tHead.append(
      h('span', 'sve-p-eyebrow', 'Pocket Boarding Pass'),
      h('span', 'sve-p-ticket-wallet', '₹200 wallet'),
    );
    const tRow = h('div', 'sve-jx-ticket-row');
    if (thumb) {
      const img = h('img', 'sve-jx-ticket-thumb', undefined, { src: thumb, alt: selected.trainName });
      tRow.append(img);
    }
    const tInfo = h('p', 'sve-p-ticket-route');
    tInfo.append(
      h('strong', undefined, `${selected.trainNo} · ${selected.trainName}`),
      h('span', undefined, ` · ${selected.from} → ${selected.to} · learn `),
      h('strong', undefined, `${selected.language} (${selected.nativeName})`),
    );
    tRow.append(tInfo);
    ticket.append(tHead, tRow, stampSlots([false, false, false], false),
      h('p', 'sve-p-objective', `Next: ${currentObjective(createState(selected.id, tongue)).label}`));
    preview.append(ticket);

    boardBtn.replaceChildren(
      h('span', 'sve-jx-board-main', `🚂 BOARD ${selected.trainName.toUpperCase()} →`),
      h('span', 'sve-jx-board-sub', `${selected.from} → ${selected.to} · glosses in ${TONGUES.find((t) => t.code === tongue)?.label.split(' ·')[0] ?? tongue} · Powered by Sarvam AI`),
    );
  }

  const left = h('div', 'sve-jx-bottom-left');
  left.append(updatedCoachRoadmap(), boardBtn,
    h('p', 'sve-jx-hint', 'Tip: Arrow keys walk routes · Double-click any card to jump straight aboard.'));
  bottom.append(left, preview);

  content.append(strip, head, briefGrid, tongueRow, grid, bottom);
  shell.append(bg, scrim, content);
  el.append(shell);
  refresh();

  // Mount live animated Sarvam Model Fleet Express canvas (self-cleans when unmounted!)
  mountTrainCanvas(trainCanvas);
}

/* ---------------- pocket ticket (gameplay corner dock — preserved intact!) ---------------- */
export function renderTicket(el: HTMLElement, state: PlayerState, route: RoutePack): void {
  ensureStyles();
  el.replaceChildren();
  el.style.margin = '8px';
  const words = Object.values(state.clipped ?? {});
  const mastered = words.filter((w) => w.mastered).length;
  const tongueLabel = TONGUES.find((t) => t.code === state.nativeTongue)?.label.split(' ·')[0] ?? state.nativeTongue;

  const ticket = h('article', 'sve-p-ticket sve-p-ticket--compact', undefined,
    { 'aria-label': `Pocket ticket, ${route.trainName}, ${state.stamps.filter(Boolean).length} of 3 stamps` });

  const head = h('div', 'sve-p-ticket-head');
  head.append(h('span', 'sve-p-eyebrow', 'Pocket Journey Ticket'),
    h('span', 'sve-p-ticket-wallet', `₹${state.wallet}`, { 'aria-label': `${state.wallet} rupees in your pocket` }));
  const routeLine = h('p', 'sve-p-ticket-route', undefined,
    { title: `${route.trainNo} · ${route.trainName} ${route.from} → ${route.to} · coach ${state.coach} · glosses in ${tongueLabel}` });
  routeLine.append(
    h('strong', undefined, `${route.trainNo} · ${route.trainName}`),
    h('span', undefined, ` ${route.from} → ${route.to} · coach ${state.coach} · glosses in ${tongueLabel}`),
  );
  const objective = currentObjective(state);
  ticket.append(head, routeLine, stampSlots(state.stamps, true),
    h('p', 'sve-p-objective', `Next: ${objective.label}`,
      { 'data-objective': objective.stepId ?? 'complete' }));

  const wordsWrap = h('section', 'sve-p-words', undefined, { 'aria-label': 'Clipped words' });
  wordsWrap.append(h('h3', 'sve-p-eyebrow', `Clipped words · ${words.length}${mastered ? ` · ${mastered} mastered` : ''}`));
  if (!words.length) {
    wordsWrap.append(h('p', 'sve-p-ticket-empty', 'Nothing clipped yet. Lurk near a bay, wipe the fog, keep a word.'));
  } else {
    const ul = h('ul', 'sve-p-word-list');
    for (const w of [...words].sort((a, b) => Number(b.mastered) - Number(a.mastered))) {
      const li = h('li', `sve-p-word${w.mastered ? ' sve-p-word--mastered' : ''}`);
      li.append(
        h('span', 'sve-p-word-native', w.native, { lang: route.lang }),
        h('span', 'sve-p-word-phonetic', w.phonetic),
        h('span', 'sve-p-word-gloss', w.gloss),
      );
      if (w.mastered) li.append(h('span', 'sve-p-word-star', '★ mastered', { 'aria-label': 'mastered' }));
      ul.append(li);
    }
    wordsWrap.append(ul);
  }
  ticket.append(wordsWrap);

  const inv = h('section', 'sve-p-inventory', undefined, { 'aria-label': 'In your pocket' });
  inv.append(h('h3', 'sve-p-eyebrow', 'In your pocket'));
  if (!state.inventory?.length) {
    inv.append(h('p', 'sve-p-ticket-empty', 'Empty pockets. Hawkers and aunties fix that, if you can ask.'));
  } else {
    const ul = h('ul', 'sve-p-inv-list');
    for (const item of state.inventory) ul.append(h('li', 'sve-p-inv-item', item));
    inv.append(ul);
  }
  ticket.append(inv);
  el.append(ticket);
}

/* ---------------- styles (injected once) ---------------- */
function ensureStyles(): void {
  if (document.getElementById('sve-p-panels-style')) return;
  const style = document.createElement('style');
  style.id = 'sve-p-panels-style';
  style.textContent = CSS;
  document.head.append(style);
}

const CSS = `
.sve-jx-shell,.sve-p-ticket{--sve-p-ink:#16283a;--sve-p-slate:#1d354c;--sve-p-slate-deep:#0b1126;
--sve-p-cream:#f8f0dc;--sve-p-paper:#fdf8ec;--sve-p-brass:#a87a28;--sve-p-brass-bright:#f2b84b;
--sve-p-vermilion:#d9481f;--sve-p-saffron:#ff7847;--sve-p-line:#d8c9a3;--sve-p-muted:#5d6b78;
--sve-p-display:"Fraunces","Playfair Display",Georgia,serif;
--sve-p-body:"Inter","Noto Sans","Noto Sans Devanagari",system-ui,sans-serif;
font-family:var(--sve-p-body);box-sizing:border-box}
.sve-jx-shell *,.sve-p-ticket *{box-sizing:border-box}
.sve-p-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.sve-p-eyebrow{font-size:.68rem;font-weight:800;letter-spacing:.14em;text-transform:uppercase;margin:0}

/* Cosmic twilight junction full-screen shell */
.sve-jx-shell{position:relative;min-height:100vh;width:100%;overflow-x:hidden;background:#0a1026;color:#faf3e0;padding:0 0 28px}
.sve-jx-bg{position:fixed;inset:0;z-index:0;background:url("/images/departure_junction.jpg") center 62%/cover no-repeat;animation:sve-jx-breathe 26s ease-in-out infinite alternate;pointer-events:none}
@keyframes sve-jx-breathe{from{transform:scale(1.0)}to{transform:scale(1.045)}}
.sve-jx-scrim{position:fixed;inset:0;z-index:1;pointer-events:none;background:linear-gradient(180deg,rgba(10,16,38,0.72) 0%,rgba(12,18,40,0.58) 44%,rgba(10,15,34,0.86) 100%)}
/* padding-top reserves room for the fixed top-right button bar (Sound/Nani/…
   in main.ts, top:10px, wraps to 2-3 rows when narrow) so the strip below
   can never slide under it at any width. */
.sve-jx-content{position:relative;z-index:2;max-width:1360px;margin:0 auto;padding:56px clamp(14px,2.4vw,28px) 0}

/* Top Sarvam x Saaras bar */
.sve-jx-strip{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:8px 0;border-bottom:1px solid rgba(242,184,75,0.28);font-size:.63rem;font-weight:800;letter-spacing:.1em}
.sve-jx-collab-pill{display:inline-flex;align-items:center;gap:7px;padding:3px 11px;border-radius:999px;background:rgba(255,120,71,0.16);border:1px solid rgba(255,140,86,0.55);color:#ffd59e;white-space:nowrap}
.sve-jx-pulse-dot{width:7px;height:7px;min-width:7px;min-height:7px;flex:0 0 7px;border-radius:50%;background:#ff7847;box-shadow:0 0 10px #ff7847;animation:sve-jx-dot 1.6s ease-in-out infinite}
@keyframes sve-jx-dot{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.4);opacity:.65}}
.sve-jx-strip-mid{color:rgba(250,243,224,0.78)}
.sve-jx-strip-right{color:#f2b84b;white-space:normal;text-align:right}

/* Hero split-flap title & live model train */
.sve-jx-head{text-align:center;padding:8px 0 2px}
.sve-p-title{margin:0;display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:6px 14px}
.sve-p-flaps{display:inline-flex;gap:3px;flex-wrap:nowrap}
.sve-p-flap-gap{width:.4em}
.sve-p-flap{position:relative;display:inline-flex;align-items:center;justify-content:center;width:clamp(20px,2.8vw,32px);height:clamp(26px,4vh,40px);border-radius:6px;background:linear-gradient(180deg,#fff9ea 0 49%,#e6d4ad 50%,#faf1da 51% 100%);color:#142038;box-shadow:0 4px 12px rgba(0,0,0,.4),0 2px 0 #7b4e16,inset 0 0 0 1px rgba(20,32,56,.18)}
.sve-p-flap::after{content:"";position:absolute;left:0;right:0;top:50%;height:1px;background:rgba(20,32,56,.26)}
.sve-p-flap-char{font-family:var(--sve-p-display);font-weight:900;font-size:clamp(14px,2vw,23px);line-height:1}
.sve-p-flap--rolling .sve-p-flap-char{animation:sve-p-flap-tick .11s ease-in-out infinite alternate}
@keyframes sve-p-flap-tick{from{transform:rotateX(36deg)}to{transform:rotateX(-36deg)}}

.sve-jx-train-canvas{display:block;width:100%;height:56px;margin:2px 0 1px;pointer-events:none}
.sve-jx-fleet{display:flex;justify-content:center;gap:6px;flex-wrap:wrap;margin:1px 0 2px}
.sve-jx-model-chip{appearance:none;display:inline-flex;align-items:center;gap:5px;padding:3px 10px;border-radius:999px;background:rgba(16,24,48,0.82);border:1px solid rgba(255,255,255,0.22);color:#faf3e0;font-size:.66rem;cursor:pointer;transition:transform .14s ease,border-color .14s ease,background .14s ease}
.sve-jx-model-chip:hover,.sve-jx-model-chip:focus-visible{transform:translateY(-2px);border-color:var(--mc);background:rgba(28,38,72,0.92)}
.sve-jx-model-dot{width:7px;height:7px;border-radius:50%;background:var(--mc);box-shadow:0 0 8px var(--mc)}
.sve-jx-fleet-tip{margin:1px auto 0;font-size:.71rem;color:rgba(255,232,188,0.88);max-width:66ch;min-height:1.15em}

/* Mission Brief strip */
.sve-jx-brief{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:6px 0 6px}
.sve-jx-mission{display:flex;align-items:flex-start;gap:8px;padding:7px 9px;border-radius:11px;background:rgba(16,24,48,0.74);backdrop-filter:blur(8px);border:1px solid rgba(242,184,75,0.28);box-shadow:0 8px 20px rgba(0,0,0,.28)}
.sve-jx-mission-icon{font-size:1.2rem;line-height:1}
.sve-jx-mission-copy strong{display:block;font-size:.75rem;color:#fce19a;margin-bottom:1px}
.sve-jx-mission-copy p{margin:0;font-size:.66rem;line-height:1.26;color:rgba(250,243,224,0.84)}

/* Tongue selector */
.sve-jx-tongue{display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;margin:4px 0 6px}
.sve-jx-tongue-label{color:#f2b84b}
.sve-p-select.sve-jx-select{font:inherit;font-size:.82rem;font-weight:700;color:#142038;background:#fdf6e4;border:2px solid #f2b84b;border-radius:999px;padding:4px 28px 4px 12px;cursor:pointer}
.sve-jx-tongue-note{color:rgba(250,243,224,0.7);font-size:.74rem}

/* Illustrated Route Cards */
.sve-jx-routes{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;margin:4px 0 9px}
.sve-jx-route{text-align:left;font:inherit;cursor:pointer;padding:0;border-radius:11px;overflow:hidden;border:2px solid rgba(255,255,255,0.16);background:rgba(253,248,236,0.96);color:#142038;display:flex;flex-direction:column;min-width:0;box-shadow:0 10px 24px rgba(0,0,0,0.34);transition:transform .16s ease,border-color .16s ease,box-shadow .16s ease}
.sve-jx-route:hover{transform:translateY(-3px);border-color:var(--sve-p-accent);box-shadow:0 14px 30px rgba(0,0,0,0.45)}
.sve-jx-route.is-selected{border-color:#f2b84b;transform:translateY(-3px);box-shadow:0 0 0 3px rgba(255,120,71,0.55),0 16px 32px rgba(0,0,0,0.5)}
.sve-jx-route-banner{position:relative;height:44px;display:flex;align-items:flex-start;justify-content:space-between;padding:5px 6px;background:linear-gradient(135deg,var(--sve-p-sky-a),var(--sve-p-sky-b));background-size:cover;background-position:center;border-bottom:3px solid var(--sve-p-accent)}
.sve-jx-route-banner::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(10,16,38,0.35),rgba(10,16,38,0.08));pointer-events:none}
.sve-jx-song-tag,.sve-jx-route-no{position:relative;z-index:2;font-size:.58rem;font-weight:800;letter-spacing:.06em;padding:2px 7px;border-radius:999px;background:rgba(12,18,38,0.78);color:#fde093;backdrop-filter:blur(4px);border:1px solid rgba(253,224,147,0.4)}
.sve-jx-song-tag.is-new{background:rgba(255,250,236,0.92);color:#b83b14;border-color:transparent}
.sve-jx-route-no{color:#faf3e0;border-color:rgba(255,255,255,0.22)}
.sve-jx-route-body{padding:8px 10px 9px;display:flex;flex-direction:column;gap:2px;min-width:0}
.sve-jx-route-native{font-family:var(--sve-p-display);font-weight:900;font-size:1.22rem;line-height:1.12;color:#142038}
.sve-jx-route-meta{font-weight:700;font-size:.76rem;color:#273b5c}
.sve-jx-route-leg{font-size:.71rem;font-weight:600;color:#526175}
.sve-jx-route-cry{margin-top:4px;padding-top:4px;border-top:1px dashed #d8c9a3;font-size:.7rem;font-style:italic;color:#7a3e1c;display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden}

/* Bottom boarding pass dock */
.sve-jx-bottom{display:grid;grid-template-columns:1.18fr 1fr;gap:16px;align-items:stretch}
.sve-jx-bottom-left{display:flex;flex-direction:column;justify-content:space-between;gap:8px}
.sve-jx-eyebrow{color:#f2b84b}
.sve-jx-roadmap{list-style:none;display:flex;align-items:center;gap:5px;padding:0;margin:5px 0 0;flex-wrap:wrap}
.sve-jx-coach{padding:5px 9px;border-radius:8px;background:rgba(16,24,48,0.78);border:1px solid rgba(255,255,255,0.2);display:flex;flex-direction:column;line-height:1.15}
.sve-jx-coach.is-meme{background:rgba(255,120,71,0.2);border-color:#ff7847}
.sve-jx-coach strong{font-size:.76rem;color:#faf3e0}
.sve-jx-coach small{font-size:.6rem;color:rgba(250,243,224,0.72)}
.sve-jx-road-arrow{color:#f2b84b;font-weight:900}

.sve-jx-board-btn{position:relative;overflow:hidden;width:100%;font:inherit;cursor:pointer;border:2px solid #f6d57a;border-radius:14px;padding:12px 18px;background:linear-gradient(135deg,#f05a28 0%,#c93714 55%,#9e2208 100%);color:#fff8eb;box-shadow:0 8px 26px rgba(217,72,31,0.45),0 4px 0 #5b1806;display:flex;flex-direction:column;align-items:center;gap:2px;transition:transform .14s ease,box-shadow .14s ease}
.sve-jx-board-btn::after{content:"";position:absolute;inset:0;background:linear-gradient(110deg,transparent 25%,rgba(255,244,196,0.34) 50%,transparent 75%);transform:translateX(-110%);transition:transform .6s ease}
.sve-jx-board-btn:hover::after{transform:translateX(110%)}
.sve-jx-board-btn:hover:not(:disabled){transform:translateY(-2px);box-shadow:0 12px 32px rgba(255,120,71,0.55),0 6px 0 #5b1806}
.sve-jx-board-main{font-family:var(--sve-p-display);font-weight:900;font-size:clamp(1rem,1.8vw,1.3rem);letter-spacing:.03em}
.sve-jx-board-sub{font-size:.73rem;opacity:.92}
.sve-jx-hint{margin:0;font-size:.7rem;color:rgba(250,243,224,0.68)}

.sve-jx-ticket-row{display:flex;align-items:center;gap:10px;margin:7px 0 3px}
.sve-jx-ticket-thumb{width:78px;height:46px;border-radius:7px;object-fit:cover;border:1.5px solid #c89a3d;flex:0 0 auto}

/* Shared Pocket Ticket styles (used in departure preview AND compact in-game dock!) */
.sve-p-ticket{position:relative;background:linear-gradient(180deg,var(--sve-p-paper),var(--sve-p-cream));border-radius:13px;padding:12px 15px;color:var(--sve-p-ink);box-shadow:0 14px 32px rgba(0,0,0,.42),inset 0 0 0 1px var(--sve-p-line)}
.sve-p-ticket::before,.sve-p-ticket::after{content:"";position:absolute;top:50%;width:18px;height:18px;border-radius:50%;background:#0e152f;transform:translateY(-50%)}
.sve-p-ticket::before{left:-10px}.sve-p-ticket::after{right:-10px}
.sve-p-ticket--preview{height:100%;display:flex;flex-direction:column;justify-content:space-between}
.sve-p-ticket-head{display:flex;justify-content:space-between;align-items:center;gap:10px;padding-bottom:6px;border-bottom:2px dashed var(--sve-p-line)}
.sve-p-ticket-head .sve-p-eyebrow{color:var(--sve-p-brass)}
.sve-p-ticket-wallet{font-family:var(--sve-p-display);font-weight:900;font-size:.94rem;color:var(--sve-p-slate);background:#d9a44126;border:1px solid var(--sve-p-brass-bright);border-radius:999px;padding:2px 10px;white-space:nowrap}
.sve-p-ticket-route{margin:2px 0;font-size:.82rem;line-height:1.35;overflow-wrap:anywhere}
.sve-p-ticket-empty{color:var(--sve-p-muted);font-size:.78rem;line-height:1.38;margin:6px 0 0}
.sve-p-stamps{list-style:none;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:0;margin:8px 0 0}
.sve-p-stamp{border:2px dashed var(--sve-p-line);border-radius:9px;padding:7px 5px 5px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:2px;color:var(--sve-p-muted);background:#ffffff66}
.sve-p-stamp-mark{font-family:var(--sve-p-display);font-weight:900;font-size:1.1rem;line-height:1}
.sve-p-stamp-label{font-size:.58rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase;line-height:1.2}
.sve-p-stamp--punched{border:2px solid var(--sve-p-vermilion);color:var(--sve-p-vermilion);background:linear-gradient(rgba(253,248,236,.8),rgba(253,248,236,.8)),url("/images/ui/seal-ticket-bell.webp") center/46px auto no-repeat,#c8431f14;transform:rotate(-2deg)}
.sve-p-stamp--spring{animation:sve-p-stamp-spring .55s cubic-bezier(.2,1.6,.35,1) both;animation-delay:calc(var(--sve-p-i,0)*.14s)}
@keyframes sve-p-stamp-spring{0%{transform:scale(2.1) rotate(6deg);opacity:0}55%{transform:scale(.92) rotate(-3deg);opacity:1}78%{transform:scale(1.05) rotate(-1.4deg)}100%{transform:scale(1) rotate(-2deg)}}
.sve-p-objective{margin:8px 0 0;font-size:.74rem;font-weight:700;line-height:1.35;color:var(--sve-p-slate);background:#d9a4411f;border:1px solid var(--sve-p-brass-bright);border-radius:8px;padding:5px 9px}
.sve-p-words,.sve-p-inventory{margin-top:12px}
.sve-p-words .sve-p-eyebrow,.sve-p-inventory .sve-p-eyebrow{color:var(--sve-p-brass)}
.sve-p-word-list,.sve-p-inv-list{list-style:none;padding:0;margin:8px 0 0;display:flex;flex-wrap:wrap;gap:6px}
.sve-p-word{display:inline-flex;align-items:baseline;gap:6px;background:#fffdf6;border:1.5px solid var(--sve-p-line);border-radius:999px;padding:4px 10px}
.sve-p-word-native{font-weight:800;font-size:.94rem}
.sve-p-word-phonetic{color:var(--sve-p-muted);font-size:.76rem;font-style:italic}
.sve-p-word-gloss{font-size:.8rem}
.sve-p-word--mastered{background:linear-gradient(180deg,#e8bc5e,var(--sve-p-brass-bright));border-color:var(--sve-p-brass);color:#3d2c07}
.sve-p-word-star{font-size:.64rem;font-weight:900;letter-spacing:.08em;text-transform:uppercase}
.sve-p-inv-item{background:#1d354c14;border:1px dashed var(--sve-p-slate);border-radius:8px;padding:4px 9px;font-weight:600;font-size:.82rem}

.sve-p-ticket--compact{width:min(338px,calc(100vw - 24px));padding:10px 13px 11px;border-radius:11px;max-height:min(228px,42vh);overflow-y:auto;overscroll-behavior:contain;scrollbar-gutter:stable}
.sve-p-ticket--compact::before,.sve-p-ticket--compact::after{width:15px;height:15px;background:#122334}
.sve-p-ticket--compact::before{left:-8px}.sve-p-ticket--compact::after{right:-8px}
.sve-p-ticket--compact{border:2px solid #c9973f;box-shadow:0 14px 32px rgba(0,0,0,.42),inset 0 0 0 1px rgba(247,220,154,.85),inset 0 0 0 4px rgba(201,151,63,.14)}
.sve-p-ticket--compact .sve-p-ticket-route{white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:anywhere}
.sve-p-objective{overflow-wrap:anywhere}

@media(max-width:1120px){
  .sve-jx-routes{grid-template-columns:repeat(3,minmax(0,1fr))}
  .sve-jx-brief{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media(max-width:780px){
  .sve-jx-content{padding-top:96px} /* fixed button bar wraps to 2 rows */
  .sve-jx-strip-right{display:none} /* shed the stats line before it can crowd the pill */
  .sve-jx-routes{grid-template-columns:repeat(2,minmax(0,1fr))}
  .sve-jx-brief,.sve-jx-bottom{grid-template-columns:1fr}
}
@media(max-width:430px){
  .sve-jx-content{padding-top:134px} /* fixed button bar wraps to 3 rows */
}
@media(prefers-reduced-motion:reduce){
  .sve-jx-bg,.sve-jx-pulse-dot,.sve-p-flap--rolling .sve-p-flap-char,.sve-p-stamp--spring{animation:none}
  .sve-jx-route,.sve-jx-board-btn{transition:none}
}
`;
