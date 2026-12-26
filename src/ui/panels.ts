// Departure board + pocket ticket. DOM only; styles injected once, all classes sve-p-*.
// Design: archival Indian Railways — slate departure board, cream ticket paper,
// brass for mastery, vermilion for the one action that matters (BOARD).
import { COACHES, type CoachId, type LangCode, type PlayerState, type RoutePack } from '../../shared/contracts';

const TONGUES: { code: LangCode; label: string }[] = [
  { code: 'en-IN', label: 'English' }, { code: 'hi-IN', label: 'Hindi · हिन्दी' },
  { code: 'kn-IN', label: 'Kannada · ಕನ್ನಡ' }, { code: 'ta-IN', label: 'Tamil · தமிழ்' },
  { code: 'mr-IN', label: 'Marathi · मराठी' }, { code: 'bn-IN', label: 'Bengali · বাংলা' },
  { code: 'ml-IN', label: 'Malayalam · മലയാളം' }, { code: 'te-IN', label: 'Telugu · తెలుగు' },
  { code: 'gu-IN', label: 'Gujarati · ગુજરાતી' }, { code: 'pa-IN', label: 'Punjabi · ਪੰਜਾਬੀ' },
  { code: 'od-IN', label: 'Odia · ଓଡ଼ିଆ' },
];
const STAMP_LABELS = ['Hawker Fluency', 'Coach Diplomacy', 'TTE / Platform Halt'] as const;
const ROADMAP: CoachId[] = ['A1', 'B2', 'S2', 'PC'];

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
  const glyphs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ·0123456789';
  const start = performance.now();
  cells.forEach((c) => c.classList.add('sve-p-flap--rolling'));
  const tick = () => {
    if (!wrap.isConnected && performance.now() - start > 50) return; // board replaced
    let rolling = false;
    cells.forEach((cell, i) => {
      const settleAt = 260 + i * 65;
      const chEl = cell.firstElementChild as HTMLElement;
      if (performance.now() - start >= settleAt) {
        chEl.textContent = text.replace(/ /g, '')[i] ?? '';
        cell.classList.remove('sve-p-flap--rolling');
      } else {
        rolling = true;
        chEl.textContent = glyphs[Math.floor(Math.random() * glyphs.length)];
      }
    });
    if (rolling) window.setTimeout(tick, 55);
  };
  window.setTimeout(tick, 30);
  return wrap;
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

function coachRoadmap(current?: CoachId): HTMLElement {
  const wrap = h('div', 'sve-p-roadmap-wrap');
  wrap.append(h('h3', 'sve-p-eyebrow', 'Your walk down the train'));
  const ol = h('ol', 'sve-p-roadmap');
  ROADMAP.forEach((id, i) => {
    const coach = COACHES.find((c) => c.id === id)!;
    const li = h('li', `sve-p-coach${current === id ? ' sve-p-coach--here' : ''}`);
    if (current === id) li.setAttribute('aria-current', 'true');
    li.append(h('strong', 'sve-p-coach-id', coach.label), h('span', 'sve-p-coach-reg', coach.register));
    if (current === id) li.append(h('span', 'sve-p-coach-here', 'you are here'));
    ol.append(li);
    if (i < ROADMAP.length - 1) ol.append(h('li', 'sve-p-road-arrow', '→', { 'aria-hidden': 'true' }));
  });
  wrap.append(ol, h('p', 'sve-p-road-note', 'Then the doors open: a 60-second platform halt. Talk fast, buy the specialty, get back on.'));
  return wrap;
}

/* ---------------- departure board ---------------- */
export function renderDepartureBoard(
  el: HTMLElement,
  routes: RoutePack[],
  onBoard: (routeId: string, nativeTongue: string) => void,
): void {
  ensureStyles();
  el.replaceChildren();
  let selected: RoutePack | undefined = routes.find((r) => r.tier === 'flagship') ?? routes[0];
  let tongue: string = 'en-IN';

  const root = h('section', 'sve-p-board', undefined, { 'aria-labelledby': 'sve-p-board-title' });

  // header strip + split-flap title
  const strip = h('div', 'sve-p-strip');
  strip.append(
    h('span', undefined, '12904 · DEPARTURES · प्रस्थान'),
    h('span', 'sve-p-strip-mid', 'No signup. No flashcards. Just get on the train.'),
    h('span', undefined, 'ALL ROUTES BOARDING'),
  );
  const head = h('header', 'sve-p-head');
  const title = h('h1', 'sve-p-title', undefined, { id: 'sve-p-board-title', 'aria-label': 'Swarna Vana Express' });
  title.append(splitFlap('SWARNA VANA'), splitFlap('EXPRESS'));
  head.append(
    title,
    h('p', 'sve-p-lede', 'Pick a train and learn its language by living on it. Overhear the gossip, clip a word off the fogged window, then use it to get your chai, your berth, your stamp.'),
  );

  // native tongue
  const tongueRow = h('div', 'sve-p-tongue');
  const tongueLabel = h('label', 'sve-p-eyebrow sve-p-tongue-label', 'I already speak', { for: 'sve-p-tongue-select' });
  const select = h('select', 'sve-p-select', undefined, { id: 'sve-p-tongue-select' });
  for (const t of TONGUES) select.append(h('option', undefined, t.label, { value: t.code }));
  select.value = tongue;
  select.addEventListener('change', () => { tongue = select.value; refresh(); });
  tongueRow.append(tongueLabel, select,
    h('span', 'sve-p-tongue-note', 'Words on the train get glossed into this. Mic optional, always.'));

  // route cards
  const grid = h('div', 'sve-p-routes', undefined, { role: 'group', 'aria-label': 'Choose your route' });
  const cardBtns = new Map<string, HTMLButtonElement>();
  if (!routes.length) {
    grid.append(h('p', 'sve-p-empty', 'The board is blank — no routes loaded yet. The train is coming, promise.'));
  }
  for (const route of routes) {
    const card = h('button', 'sve-p-route', undefined, {
      type: 'button', 'aria-pressed': String(route === selected),
      'aria-label': `${route.language}, ${route.trainName}, ${route.from} to ${route.to}, ${route.tier === 'flagship' ? 'flagship route' : 'new route'}`,
    });
    card.style.setProperty('--sve-p-accent', route.accent || '#b8862f');
    card.style.setProperty('--sve-p-sky-a', route.sky?.[0] ?? '#f3d9a4');
    card.style.setProperty('--sve-p-sky-b', route.sky?.[1] ?? '#fdf8ec');
    const top = h('span', 'sve-p-route-top');
    top.append(
      h('span', `sve-p-badge sve-p-badge--${route.tier}`, route.tier === 'flagship' ? '★ Flagship' : 'New Route'),
      h('span', 'sve-p-route-no', route.trainNo),
    );
    const native = h('span', 'sve-p-route-native', route.nativeName, { lang: route.lang });
    const meta = h('span', 'sve-p-route-meta', `${route.language} · ${route.trainName}`);
    const leg = h('span', 'sve-p-route-leg');
    leg.append(h('span', undefined, route.from), h('span', 'sve-p-route-arrow', '→', { 'aria-hidden': 'true' }), h('span', undefined, route.to));
    const cry = h('span', 'sve-p-route-cry');
    cry.append(h('span', undefined, `“${route.hawkerCry.native}”`, { lang: route.lang }),
      h('span', 'sve-p-route-cry-gloss', ` — ${route.hawkerCry.gloss}`));
    card.append(top, native, meta, leg,
      h('span', 'sve-p-route-biome', `${route.biome} · halt at ${route.halt}`), cry);
    card.addEventListener('click', () => { selected = route; refresh(); });
    card.addEventListener('dblclick', () => { selected = route; board(); });
    cardBtns.set(route.id, card);
    grid.append(card);
  }
  // arrow-key travel across cards, like walking the platform
  grid.addEventListener('keydown', (e) => {
    if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
    const btns = [...cardBtns.values()];
    const idx = btns.indexOf(document.activeElement as HTMLButtonElement);
    if (idx < 0) return;
    e.preventDefault();
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
    btns[(idx + step + btns.length) % btns.length].focus();
  });

  // bottom: roadmap + ticket preview + BOARD
  const bottom = h('div', 'sve-p-bottom');
  const preview = h('div', 'sve-p-preview', undefined, { 'aria-live': 'polite' });
  const boardBtn = h('button', 'sve-p-board-btn', undefined, { type: 'button' });
  const board = () => { if (selected) onBoard(selected.id, tongue); };
  boardBtn.addEventListener('click', board);

  function refresh(): void {
    for (const [id, btn] of cardBtns) {
      const on = selected?.id === id;
      btn.setAttribute('aria-pressed', String(on));
      btn.classList.toggle('sve-p-route--selected', on);
    }
    preview.replaceChildren();
    if (!selected) {
      preview.append(h('p', 'sve-p-empty', 'Pick a route above and your ticket prints here.'));
      boardBtn.disabled = true;
      boardBtn.textContent = 'BOARD';
      return;
    }
    boardBtn.disabled = false;
    const ticket = h('article', 'sve-p-ticket sve-p-ticket--preview', undefined,
      { 'aria-label': `Ticket preview, ${selected.trainName}, ${selected.from} to ${selected.to}` });
    const tHead = h('div', 'sve-p-ticket-head');
    tHead.append(h('span', 'sve-p-eyebrow', 'Pocket Journey Ticket'),
      h('span', 'sve-p-ticket-wallet', '₹200 in your pocket'));
    const tRoute = h('p', 'sve-p-ticket-route');
    tRoute.append(
      h('strong', undefined, `${selected.trainNo} · ${selected.trainName}`),
      h('span', undefined, ` ${selected.from} → ${selected.to} · learn ${selected.language} `),
      h('span', undefined, `(${selected.nativeName})`, { lang: selected.lang }),
    );
    ticket.append(tHead, tRoute, stampSlots([false, false, false], false),
      h('p', 'sve-p-ticket-foot', 'Three stamps and the journey is yours. Miss a word? Nobody minds — it gets clipped to your ticket anyway.'));
    preview.append(ticket);
    boardBtn.replaceChildren(
      h('span', 'sve-p-board-btn-main', `BOARD THE ${selected.trainName.toUpperCase()}`),
      h('span', 'sve-p-board-btn-sub', `${selected.from} → ${selected.to} · glosses in ${TONGUES.find((t) => t.code === tongue)?.label.split(' ·')[0] ?? tongue}`),
    );
  }

  const left = h('div', 'sve-p-bottom-left');
  left.append(coachRoadmap(), boardBtn,
    h('p', 'sve-p-hint', 'Tip: arrow keys walk the routes, double-click a card to board straight away.'));
  bottom.append(left, preview);
  root.append(strip, head, tongueRow, grid, bottom);
  el.append(root);
  refresh();
}

/* ---------------- pocket ticket ---------------- */
export function renderTicket(el: HTMLElement, state: PlayerState, route: RoutePack): void {
  ensureStyles();
  el.replaceChildren();
  el.style.margin = '8px'; // dock hugs the stage corner; ticket itself is compact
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
  ticket.append(head, routeLine, stampSlots(state.stamps, true));

  // clipped words
  const wordsWrap = h('section', 'sve-p-words', undefined, { 'aria-label': 'Clipped words' });
  wordsWrap.append(h('h3', 'sve-p-eyebrow', `Clipped words · ${words.length}${mastered ? ` · ${mastered} mastered` : ''}`));
  if (!words.length) {
    wordsWrap.append(h('p', 'sve-p-ticket-empty', 'Nothing clipped yet. Lurk near a bay, wipe the fog, keep a word.'));
  } else {
    const ul = h('ul', 'sve-p-word-list');
    // mastered first — brass where your eye lands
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

  // inventory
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
.sve-p-board,.sve-p-ticket{--sve-p-ink:#16283a;--sve-p-slate:#1d354c;--sve-p-slate-deep:#122334;
--sve-p-cream:#f8f0dc;--sve-p-paper:#fdf8ec;--sve-p-brass:#a87a28;--sve-p-brass-bright:#d9a441;
--sve-p-vermilion:#c8431f;--sve-p-line:#d8c9a3;--sve-p-muted:#5d6b78;
--sve-p-display:"Fraunces","Playfair Display",Georgia,serif;
--sve-p-body:"Inter","Noto Sans","Noto Sans Devanagari",system-ui,sans-serif;
font-family:var(--sve-p-body);color:var(--sve-p-ink);box-sizing:border-box}
.sve-p-board *,.sve-p-ticket *{box-sizing:border-box}
.sve-p-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.sve-p-eyebrow{font-size:.72rem;font-weight:800;letter-spacing:.14em;text-transform:uppercase;margin:0}

/* board shell */
.sve-p-board{background:radial-gradient(120% 90% at 50% -10%,#2a4a68 0%,var(--sve-p-slate) 45%,var(--sve-p-slate-deep) 100%);
color:var(--sve-p-cream);border-radius:16px;padding:0 clamp(14px,2.2vw,28px) 16px;
box-shadow:inset 0 0 0 1px #ffffff14,0 20px 50px #0b1a294d;overflow:hidden;max-width:1400px;margin:0 auto}
.sve-p-strip{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:0 calc(-1*clamp(14px,2.2vw,28px));
padding:7px clamp(14px,2.2vw,28px);border-bottom:2px solid var(--sve-p-brass-bright);
font-size:.66rem;font-weight:800;letter-spacing:.15em;color:var(--sve-p-brass-bright)}
.sve-p-strip-mid{color:#f8f0dcb3;letter-spacing:.03em;text-transform:none;font-weight:600}
.sve-p-head{text-align:center;padding:12px 0 4px}
.sve-p-title{margin:0;display:flex;flex-direction:column;align-items:center;gap:5px}
.sve-p-flaps{display:inline-flex;gap:3px;flex-wrap:nowrap}
.sve-p-flap-gap{width:.45em}
.sve-p-flap{position:relative;display:inline-flex;align-items:center;justify-content:center;
width:clamp(22px,3.2vw,36px);height:clamp(30px,4.6vh,46px);border-radius:5px;
background:linear-gradient(180deg,#fdf8ec 0 49.5%,#e7dcc0 50%,#f8f0dc 50.5% 100%);
color:var(--sve-p-ink);box-shadow:0 2px 0 #00000040,inset 0 0 0 1px #16283a26;perspective:300px}
.sve-p-flap::after{content:"";position:absolute;left:0;right:0;top:50%;height:1px;background:#16283a38}
.sve-p-flap-char{font-family:var(--sve-p-display);font-weight:900;font-size:clamp(16px,2.4vw,26px);line-height:1;transform-origin:50% 50%}
.sve-p-flap--rolling .sve-p-flap-char{animation:sve-p-flap-tick .11s ease-in-out infinite alternate}
@keyframes sve-p-flap-tick{from{transform:rotateX(38deg)}to{transform:rotateX(-38deg)}}
.sve-p-lede{max-width:68ch;margin:8px auto 0;color:#f8f0dcd9;font-size:clamp(.82rem,1.15vw,.94rem);line-height:1.38}

/* tongue select */
.sve-p-tongue{display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:center;margin:10px 0 4px}
.sve-p-tongue-label{color:var(--sve-p-brass-bright)}
.sve-p-select{font:inherit;font-size:.86rem;font-weight:700;color:var(--sve-p-ink);background:var(--sve-p-paper);
border:2px solid var(--sve-p-brass-bright);border-radius:999px;padding:5px 30px 5px 14px;cursor:pointer}
.sve-p-tongue-note{color:#f8f0dc99;font-size:.78rem}

/* route cards */
.sve-p-routes{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px;margin:10px 0 4px}
@media(min-width:1180px){.sve-p-routes{grid-template-columns:repeat(5,minmax(0,1fr))}}
.sve-p-route{--sve-p-accent:#b8862f;text-align:left;font:inherit;cursor:pointer;color:var(--sve-p-ink);
background:linear-gradient(180deg,var(--sve-p-sky-a,#f3d9a4) 0,var(--sve-p-paper) 34%);
border:2px solid transparent;border-top:5px solid var(--sve-p-accent);border-radius:12px;
padding:10px 12px 11px;display:flex;flex-direction:column;gap:3px;min-width:0;max-width:100%;
box-shadow:0 5px 14px #0b1a2933;transition:transform .16s ease,border-color .16s ease,box-shadow .16s ease}
.sve-p-route:hover{transform:translateY(-2px);box-shadow:0 10px 22px #0b1a2940}
.sve-p-route--selected{border-color:var(--sve-p-brass-bright);box-shadow:0 0 0 3px #d9a44166,0 12px 24px #0b1a294d;transform:translateY(-2px)}
.sve-p-route-top{display:flex;justify-content:space-between;align-items:center;gap:6px;min-width:0}
.sve-p-badge{font-size:.58rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase;
padding:3px 7px;border-radius:999px;white-space:nowrap}
.sve-p-badge--flagship{background:linear-gradient(180deg,var(--sve-p-brass-bright),var(--sve-p-brass));color:#fff8e6}
.sve-p-badge--new{background:transparent;color:var(--sve-p-vermilion);box-shadow:inset 0 0 0 1.5px var(--sve-p-vermilion)}
.sve-p-route-no{font-weight:800;letter-spacing:.06em;color:var(--sve-p-muted);font-size:.72rem;white-space:nowrap}
.sve-p-route-native{font-family:var(--sve-p-display);font-weight:900;font-size:1.3rem;line-height:1.15;min-width:0;overflow-wrap:anywhere}
.sve-p-route-meta{font-weight:700;font-size:.8rem;line-height:1.25;min-width:0;overflow-wrap:anywhere}
.sve-p-route-leg{display:flex;flex-wrap:wrap;gap:1px 5px;align-items:baseline;font-weight:600;font-size:.77rem;line-height:1.25;color:var(--sve-p-slate);min-width:0;overflow-wrap:anywhere}
.sve-p-route-leg>span{min-width:0;overflow-wrap:anywhere}
.sve-p-route-arrow{color:var(--sve-p-vermilion);font-weight:900;flex:0 0 auto}
.sve-p-route-biome{font-size:.72rem;line-height:1.28;color:var(--sve-p-muted);min-width:0;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.sve-p-route-cry{margin-top:4px;padding-top:5px;border-top:1px dashed var(--sve-p-line);font-size:.76rem;line-height:1.28;min-width:0;overflow-wrap:anywhere}
.sve-p-route-cry-gloss{color:var(--sve-p-muted)}
.sve-p-empty{color:#f8f0dcb3;text-align:center;padding:24px 12px}

/* bottom: roadmap + preview + board */
.sve-p-bottom{display:grid;grid-template-columns:1.2fr 1fr;gap:18px;align-items:start;margin-top:12px}
@media(max-width:860px){.sve-p-bottom{grid-template-columns:1fr}}
.sve-p-roadmap-wrap .sve-p-eyebrow{color:var(--sve-p-brass-bright)}
.sve-p-roadmap{list-style:none;display:flex;align-items:stretch;gap:5px;padding:0;margin:6px 0 5px;flex-wrap:wrap}
.sve-p-coach{background:#fdf8ec14;border:1px solid #f8f0dc33;border-radius:8px;padding:6px 10px;
display:flex;flex-direction:column;gap:1px;min-width:82px}
.sve-p-coach--here{background:#d9a4412e;border-color:var(--sve-p-brass-bright)}
.sve-p-coach-id{color:var(--sve-p-cream);font-size:.82rem}
.sve-p-coach-reg{color:#f8f0dc99;font-size:.69rem}
.sve-p-coach-here{color:var(--sve-p-brass-bright);font-size:.62rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase}
.sve-p-road-arrow{align-self:center;color:var(--sve-p-brass-bright);font-weight:900;font-size:.85rem}
.sve-p-road-note{color:#f8f0dc99;font-size:.78rem;line-height:1.35;margin:2px 0 10px;max-width:58ch}
.sve-p-board-btn{width:100%;font:inherit;cursor:pointer;border:0;border-radius:12px;padding:12px 18px;
background:linear-gradient(180deg,#d9552c,var(--sve-p-vermilion));color:#fff6ea;
box-shadow:0 5px 0 #8f2c12,0 12px 24px #0b1a294d;display:flex;flex-direction:column;gap:2px;align-items:center;
transition:transform .12s ease,box-shadow .12s ease,filter .12s ease}
.sve-p-board-btn:hover:not(:disabled){filter:brightness(1.06);transform:translateY(-2px);box-shadow:0 7px 0 #8f2c12,0 16px 28px #0b1a294d}
.sve-p-board-btn:active:not(:disabled){transform:translateY(3px);box-shadow:0 2px 0 #8f2c12}
.sve-p-board-btn:disabled{opacity:.45;cursor:not-allowed}
.sve-p-board-btn-main{font-family:var(--sve-p-display);font-weight:900;font-size:clamp(1.05rem,2vw,1.35rem);letter-spacing:.04em}
.sve-p-board-btn-sub{font-size:.78rem;opacity:.88;font-weight:600}
.sve-p-hint{color:#f8f0dc80;font-size:.73rem;margin:7px 2px 0}

/* ticket (preview + pocket) */
.sve-p-ticket{position:relative;background:linear-gradient(180deg,var(--sve-p-paper),var(--sve-p-cream));
border-radius:13px;padding:13px 16px 12px;color:var(--sve-p-ink);
box-shadow:0 12px 28px #0b1a2938,inset 0 0 0 1px var(--sve-p-line)}
.sve-p-ticket::before,.sve-p-ticket::after{content:"";position:absolute;top:50%;width:18px;height:18px;
border-radius:50%;background:var(--sve-p-slate-deep);transform:translateY(-50%)}
.sve-p-ticket::before{left:-10px}.sve-p-ticket::after{right:-10px}
.sve-p-ticket--preview{transform:rotate(-.4deg)}
.sve-p-ticket-head{display:flex;justify-content:space-between;align-items:center;gap:10px;
padding-bottom:7px;border-bottom:2px dashed var(--sve-p-line)}
.sve-p-ticket-head .sve-p-eyebrow{color:var(--sve-p-brass)}
.sve-p-ticket-wallet{font-family:var(--sve-p-display);font-weight:900;font-size:1rem;color:var(--sve-p-slate);
background:#d9a44126;border:1px solid var(--sve-p-brass-bright);border-radius:999px;padding:2px 10px;white-space:nowrap}
.sve-p-ticket-route{margin:8px 0 2px;font-size:.86rem;line-height:1.38;overflow-wrap:anywhere}
.sve-p-ticket-foot,.sve-p-ticket-empty{color:var(--sve-p-muted);font-size:.78rem;line-height:1.38;margin:8px 0 0}
.sve-p-stamps{list-style:none;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:0;margin:9px 0 0}
.sve-p-stamp{border:2px dashed var(--sve-p-line);border-radius:9px;padding:8px 5px 6px;text-align:center;
display:flex;flex-direction:column;align-items:center;gap:3px;color:var(--sve-p-muted);background:#ffffff59}
.sve-p-stamp-mark{font-family:var(--sve-p-display);font-weight:900;font-size:1.15rem;line-height:1}
.sve-p-stamp-label{font-size:.6rem;font-weight:800;letter-spacing:.07em;text-transform:uppercase;line-height:1.25}
.sve-p-stamp--punched{border:2px solid var(--sve-p-vermilion);color:var(--sve-p-vermilion);
background:#c8431f14;transform:rotate(-2deg)}
.sve-p-stamp--spring{animation:sve-p-stamp-spring .55s cubic-bezier(.2,1.6,.35,1) both;animation-delay:calc(var(--sve-p-i,0)*.14s)}
@keyframes sve-p-stamp-spring{0%{transform:scale(2.1) rotate(6deg);opacity:0}
55%{transform:scale(.92) rotate(-3deg);opacity:1}78%{transform:scale(1.05) rotate(-1.4deg)}
100%{transform:scale(1) rotate(-2deg)}}
.sve-p-words,.sve-p-inventory{margin-top:16px}
.sve-p-words .sve-p-eyebrow,.sve-p-inventory .sve-p-eyebrow{color:var(--sve-p-brass)}
.sve-p-word-list,.sve-p-inv-list{list-style:none;padding:0;margin:10px 0 0;display:flex;flex-wrap:wrap;gap:8px}
.sve-p-word{display:inline-flex;align-items:baseline;gap:7px;background:#fffdf6;border:1.5px solid var(--sve-p-line);
border-radius:999px;padding:6px 13px}
.sve-p-word-native{font-weight:800;font-size:1.02rem}
.sve-p-word-phonetic{color:var(--sve-p-muted);font-size:.82rem;font-style:italic}
.sve-p-word-gloss{font-size:.86rem}
.sve-p-word--mastered{background:linear-gradient(180deg,#e8bc5e,var(--sve-p-brass-bright));
border-color:var(--sve-p-brass);color:#3d2c07;box-shadow:0 3px 10px #a87a2840}
.sve-p-word--mastered .sve-p-word-phonetic{color:#3d2c07b3}
.sve-p-word-star{font-size:.68rem;font-weight:900;letter-spacing:.08em;text-transform:uppercase}
.sve-p-inv-item{background:#1d354c14;border:1px dashed var(--sve-p-slate);border-radius:8px;
padding:6px 11px;font-weight:600;font-size:.88rem}

/* pocket ticket, compact dock form (departure preview keeps full size):
   wallet + stamps + words/inventory in one small card, scrolls if long */
.sve-p-ticket--compact{width:min(338px,calc(100vw - 24px));padding:10px 13px 11px;border-radius:11px;max-height:min(228px,42vh);overflow-y:auto;overscroll-behavior:contain;scrollbar-gutter:stable}
.sve-p-ticket--compact::before,.sve-p-ticket--compact::after{width:15px;height:15px}
.sve-p-ticket--compact::before{left:-8px}.sve-p-ticket--compact::after{right:-8px}
.sve-p-ticket--compact .sve-p-ticket-head{padding-bottom:6px;gap:8px}
.sve-p-ticket--compact .sve-p-eyebrow{font-size:.62rem}
.sve-p-ticket--compact .sve-p-ticket-wallet{font-size:.98rem;padding:2px 10px;white-space:nowrap}
.sve-p-ticket--compact .sve-p-ticket-route{margin:7px 0 0;font-size:.82rem;line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sve-p-ticket--compact .sve-p-stamps{margin:8px 0 0;gap:6px}
.sve-p-ticket--compact .sve-p-stamp{padding:5px 4px 4px;gap:2px;border-radius:8px}
.sve-p-ticket--compact .sve-p-stamp-mark{font-size:1rem}
.sve-p-ticket--compact .sve-p-stamp-label{font-size:.56rem;letter-spacing:.05em}
.sve-p-ticket--compact .sve-p-words,.sve-p-ticket--compact .sve-p-inventory{margin-top:9px}
.sve-p-ticket--compact .sve-p-ticket-empty{margin:4px 0 0;font-size:.78rem;line-height:1.35}
.sve-p-ticket--compact .sve-p-word-list,.sve-p-ticket--compact .sve-p-inv-list{margin:6px 0 0;gap:5px}
.sve-p-ticket--compact .sve-p-word{padding:3px 9px;gap:5px}
.sve-p-ticket--compact .sve-p-word-native{font-size:.92rem}
.sve-p-ticket--compact .sve-p-word-phonetic{font-size:.76rem}
.sve-p-ticket--compact .sve-p-word-gloss{font-size:.8rem}
.sve-p-ticket--compact .sve-p-inv-item{padding:3px 8px;font-size:.8rem}

/* focus + motion */
.sve-p-board :focus-visible,.sve-p-ticket :focus-visible{outline:3px solid var(--sve-p-brass-bright);outline-offset:3px}
@media(prefers-reduced-motion:reduce){
.sve-p-flap--rolling .sve-p-flap-char,.sve-p-stamp--spring{animation:none}
.sve-p-route,.sve-p-board-btn{transition:none}.sve-p-route:hover{transform:none}}
`;
