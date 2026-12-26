/**
 * Cinematic 4-Scene Opening Story Cutscene for Swarna Vana: Meme Express!
 *
 * - Supports an optional full-bleed background video at `/video/opening.mp4`
 *   (auto-detected via HEAD — seamlessly plays behind the story cards when added!).
 * - Zero dead air even before video upload: rich animated archival Indian Railways
 *   sunrise panorama, drifting marigold petals, real sliced sprites, and 4 crisp
 *   storytelling beats introducing Amit, Sarvi (क→A), the 12 Meme Legends, and the goal!
 */

export interface OpeningCutsceneOptions {
  onStartBoard: () => void;
  onOpenByok?: () => void;
}

interface StoryScene {
  tag: string;
  title: string;
  body: string;
  highlight: string;
  bgGradient: string;
  sprites: Array<{ src: string; alt: string; style: string }>;
  badge?: string;
}

const SCENES: readonly StoryScene[] = [
  {
    tag: 'ACT I · 06:15 AM · PLATFORM 1',
    title: 'One Train. Eleven Scripts. Zero Flashcards.',
    body: 'Every morning in India, a single express carries languages, inside jokes, tiffin boxes, and stories across borders. Amit boards as a ticketless Stranger with one goal — learn to actually speak India.',
    highlight: 'Meet real people, not streak apps.',
    bgGradient: 'linear-gradient(155deg, #1b2840 0%, #5b3230 48%, #d98236 100%)',
    sprites: [
      { src: '/sprites/amit_right_a.png', alt: 'Amit boarding', style: 'height:175px;transform:translateY(4px);' },
      { src: '/sprites/chai_right_a.png', alt: 'Chai Wallah', style: 'height:165px;transform:scaleX(-1) translateY(6px);' },
    ],
    badge: '12904 · SWARNA VANA EXPRESS',
  },
  {
    tag: 'ACT II · THE FOGGED WINDOW',
    title: 'Crack Every Word Letter-by-Letter with Sarvi',
    body: 'Overheard lines start behind foggy glass. Tap Sarvi — the glowing pocket spirit hovering above Amit — to explode words into real syllables (क + ि → कि "ki"), build them in Shabd Forge, and bridge 11 Indian scripts.',
    highlight: 'Just like learning क-ख-ग in school — made playful.',
    bgGradient: 'linear-gradient(155deg, #102438 0%, #1d425c 54%, #c89a3d 100%)',
    sprites: [
      { src: '/sprites/ajji_seated.png', alt: 'Grandmother Ajji', style: 'height:165px;' },
      { src: '/sprites/family_parents_kid.png', alt: 'Indian family on train', style: 'height:165px;' },
    ],
    badge: '✨ SARVI · AKSHARA-MITRA',
  },
  {
    tag: 'ACT III · COACH D1 · MEME EXPRESS',
    title: 'Out-Banter 12 Iconic Regional Meme Legends',
    body: '5 bustling coaches. 40 animated travelers. Walk past Binod, Babu Bhaiya, Contractor Nesamani, Brahmi Side-Eye, Peak Bengaluru, Bihu Buddy & Chicha. Slip up on a word and the whole coach gossips about you!',
    highlight: 'Every mistake becomes a hilarious Gossip Badge.',
    bgGradient: 'linear-gradient(155deg, #2b1830 0%, #7d2c28 50%, #e5a32f 100%)',
    sprites: [
      { src: '/sprites/meme_binod.png', alt: 'Binod', style: 'height:160px;' },
      { src: '/sprites/meme_babubhaiya.png', alt: 'Babu Bhaiya', style: 'height:160px;' },
      { src: '/sprites/meme_nesamani.png', alt: 'Contractor Nesamani', style: 'height:160px;' },
      { src: '/sprites/meme_peakblr.png', alt: 'Peak Bengaluru', style: 'height:155px;' },
    ],
    badge: '⚔️ FIGHTKARO-ENERGY · ZERO POLITICS',
  },
  {
    tag: 'ACT IV · YOUR MISSION',
    title: 'Earn 3 Stamps. Become Apna.',
    body: 'Tune the 6-language in-train FM radio, hold Space to speak into Saaras voice AI, hear real distinct Indian voices via Bulbul v4, and climb from Stranger → Friend → Apna before the final halt.',
    highlight: 'Powered 100% live by Sarvam AI (Bring Your Own Key).',
    bgGradient: 'linear-gradient(155deg, #132539 0%, #24474e 52%, #d96426 100%)',
    sprites: [
      { src: '/sprites/card_squad.png', alt: 'College Card Squad', style: 'height:158px;' },
      { src: '/sprites/tte_stand.png', alt: 'TTE', style: 'height:168px;' },
    ],
    badge: '🏆 TRACK 04 · #NEWLEARNER',
  },
];

export function renderOpeningCutscene(
  container: HTMLElement,
  opts: OpeningCutsceneOptions,
): () => void {
  let idx = 0;
  let paused = false;
  let destroyed = false;
  let hasVideo = false;

  const autoTimer = window.setInterval(() => {
    if (destroyed || paused) return;
    if (idx < SCENES.length - 1) {
      idx++;
      paint();
    } else {
      paused = true;
    }
  }, 6200);

  const onKey = (e: KeyboardEvent) => {
    if (destroyed) return;
    if (e.key === 'Escape') {
      cleanup();
      opts.onStartBoard();
    } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
      if (idx < SCENES.length - 1) {
        idx++;
        paint();
      } else {
        cleanup();
        opts.onStartBoard();
      }
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      idx--;
      paint();
    }
  };
  window.addEventListener('keydown', onKey);

  function cleanup(): void {
    if (destroyed) return;
    destroyed = true;
    clearInterval(autoTimer);
    window.removeEventListener('keydown', onKey);
  }

  // Probe optional Veo/Gemini opening video gracefully
  void fetch('/video/opening.mp4', { method: 'HEAD' })
    .then((res) => {
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (!destroyed && res.ok && !ct.includes('text/html')) {
        hasVideo = true;
        paint();
      }
    })
    .catch(() => { /* no video yet, animated storybook canvas active */ });

  function paint(): void {
    if (destroyed) return;
    const sc = SCENES[idx];
    const isLast = idx === SCENES.length - 1;
    container.innerHTML = `
      <section class="sve-cutscene" style="background:${sc.bgGradient};" aria-label="Opening story cutscene">
        ${hasVideo ? `<video class="sve-cs-video" src="/video/opening.mp4" autoplay muted loop playsinline></video>` : ''}
        <div class="sve-cs-veil"></div>
        <div class="sve-cs-petals" aria-hidden="true">
          ${Array.from({ length: 14 }, (_, i) => `<span style="left:${(i * 7.5 + 3) % 98}%;animation-delay:${(i * 0.45).toFixed(2)}s;animation-duration:${(5.5 + (i % 4) * 1.4).toFixed(1)}s;">${i % 3 === 0 ? '✿' : '✦'}</span>`).join('')}
        </div>

        <header class="sve-cs-top">
          <div class="sve-cs-brand">${sc.badge ?? 'SWARNA VANA EXPRESS'}</div>
          <div class="sve-cs-top-actions">
            ${opts.onOpenByok ? `<button type="button" class="sve-cs-skip" id="cs-key">🔑 API Key</button>` : ''}
            <button type="button" class="sve-cs-skip" id="cs-skip">Skip Story ›</button>
          </div>
        </header>

        <div class="sve-cs-stage">
          <div class="sve-cs-cast">
            ${sc.sprites.map((sp) => `<img class="sve-cs-sprite" src="${sp.src}" alt="${sp.alt}" style="${sp.style}" />`).join('')}
          </div>
          <div class="sve-cs-track" aria-hidden="true"></div>

          <article class="sve-cs-card">
            <div class="sve-cs-kicker">${sc.tag}</div>
            <h1 class="sve-cs-title">${sc.title}</h1>
            <p class="sve-cs-body">${sc.body}</p>
            <div class="sve-cs-highlight">🪔 ${sc.highlight}</div>
          </article>
        </div>

        <footer class="sve-cs-foot">
          <div class="sve-cs-dots" role="tablist" aria-label="Story scenes">
            ${SCENES.map((_, i) => `<button type="button" class="sve-cs-dot${i === idx ? ' is-active' : ''}" data-cs-idx="${i}" aria-label="Scene ${i + 1}"></button>`).join('')}
          </div>
          <div class="sve-cs-nav">
            <button type="button" class="sve-btn sve-btn--sm" id="cs-prev" ${idx === 0 ? 'disabled' : ''}>← Back</button>
            ${isLast
              ? `<button type="button" class="sve-btn sve-btn--vermilion" id="cs-go">🚂 Choose Your Express →</button>`
              : `<button type="button" class="sve-btn sve-btn--brass" id="cs-next">Next Scene →</button>`}
          </div>
        </footer>
      </section>
    `;

    container.querySelector('#cs-skip')?.addEventListener('click', () => { cleanup(); opts.onStartBoard(); });
    container.querySelector('#cs-key')?.addEventListener('click', () => opts.onOpenByok?.());
    container.querySelector('#cs-prev')?.addEventListener('click', () => {
      if (idx > 0) { paused = true; idx--; paint(); }
    });
    container.querySelector('#cs-next')?.addEventListener('click', () => {
      paused = true;
      if (idx < SCENES.length - 1) { idx++; paint(); }
    });
    container.querySelector('#cs-go')?.addEventListener('click', () => { cleanup(); opts.onStartBoard(); });
    container.querySelectorAll<HTMLButtonElement>('[data-cs-idx]').forEach((b) => {
      b.onclick = () => { paused = true; idx = Number(b.dataset.csIdx); paint(); };
    });
  }

  paint();
  return cleanup;
}
