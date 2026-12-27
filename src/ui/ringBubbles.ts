// BOL §2 — Ring speech bubbles.
//
// Each speaker carries a colour and a small language tag on the bubble.
// Tapping a bubble shows the meaning in the player's home language
// (Mayura live when a route is wired, else the authored gloss, labelled).
// Only target-ring bubbles may show a gate/lock hint — home and passing
// speech never blocks progress, and the bubble says so plainly.

import {
  classifyRing,
  languageMeta,
  languageTag,
  resolveRingGloss,
  ringMayLockDoor,
  RING_JOB,
  type GlossRequest,
  type Ring,
  type RingContext,
  type RingGloss,
} from '../game/rings';

function esc(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface RingUtterance {
  speakerName: string;
  /** Language this line is actually spoken in. A character stays in
   *  their own language (BOL §2); the ring is derived, never asserted. */
  lang: string;
  text: string;
  phonetic?: string;
  /** Written gloss shipped with the content, if any. */
  authoredGloss?: string;
}

export interface RingBubbleOptions extends RingContext {
  /** Live Mayura gloss call, injected once a real route exists. */
  mayuraGloss?: GlossRequest['mayuraGloss'];
  /** Fired on every tap with the resolved gloss (diary/bridge-card hooks). */
  onGloss?: (gloss: RingGloss, utterance: RingUtterance, ring: Ring) => void;
}

const RING_CHIP: Readonly<Record<Ring, string>> = {
  target: 'learning',
  home: 'your language',
  passing: 'passing',
};

/**
 * Pure HTML for one bubble (testable without a DOM). The tap target is a
 * real <button>; the gloss region starts hidden and is filled on tap.
 */
export function ringBubbleHtml(u: RingUtterance, ctx: RingContext): string {
  const ring = classifyRing(u.lang, ctx);
  const colour = languageMeta(u.lang)?.colour ?? '#4c5a68';
  const lockHint = ringMayLockDoor(ring)
    ? '<span data-ring-lock title="Target-language line — this one can hold a gate">🔒 gate line</span>'
    : `<span data-ring-free>${esc(RING_JOB[ring])}</span>`;
  return `
  <div class="sve-ring-bubble" data-ring="${ring}" data-lang="${esc(u.lang)}"
       style="border:2px solid ${colour};border-radius:14px;padding:10px 12px;background:#fffdf6;max-width:420px">
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px">
      <strong class="sve-ring-name" style="color:#16283c">${esc(u.speakerName)}</strong>
      <span data-ring-tag lang="${esc(u.lang)}"
            style="background:${colour};color:#fff;border-radius:999px;padding:2px 9px;font-size:.72rem;font-weight:800">
        ${esc(languageTag(u.lang))} · ${esc(RING_CHIP[ring])}
      </span>
      <span style="font-size:.72rem;color:#4c5a68">${lockHint}</span>
    </div>
    <button type="button" class="sve-ring-tap" data-ring-tap
            aria-label="Hear the meaning of ${esc(u.speakerName)}'s line in your language"
            style="display:block;width:100%;text-align:left;background:none;border:none;padding:0;cursor:pointer">
      <span lang="${esc(u.lang)}" class="sve-ring-text" style="display:block;font-size:1.05rem;color:#16283c;line-height:1.45">${esc(u.text)}</span>
      ${u.phonetic ? `<span style="display:block;color:#4c5a68;font-size:.82rem;margin-top:2px">${esc(u.phonetic)}</span>` : ''}
      <span class="sve-ring-cta" style="display:block;color:${colour};font-size:.75rem;font-weight:700;margin-top:6px">👆 Tap for meaning in your language</span>
    </button>
    <p class="sve-ring-gloss" data-ring-gloss role="status" aria-live="polite" hidden
       style="margin:8px 0 0;padding:8px 10px;border-radius:10px;background:#f4ecd9;color:#16283c;line-height:1.45"></p>
  </div>`;
}

/**
 * Mount a bubble into `host` and wire tap → gloss.
 * Tap resolves via resolveRingGloss (Mayura live if injected, else the
 * authored gloss labelled as written), shows it with its provenance
 * label, and reports it through opts.onGloss.
 */
export function mountRingBubble(
  host: HTMLElement,
  utterance: RingUtterance,
  opts: RingBubbleOptions,
): { ring: Ring; destroy: () => void } {
  const ring = classifyRing(utterance.lang, opts);
  host.innerHTML = ringBubbleHtml(utterance, opts);
  const tap = host.querySelector<HTMLButtonElement>('[data-ring-tap]');
  const glossEl = host.querySelector<HTMLElement>('[data-ring-gloss]');
  let busy = false;
  let destroyed = false;

  tap?.addEventListener('click', () => {
    if (busy || destroyed || !glossEl) return;
    busy = true;
    glossEl.hidden = false;
    glossEl.textContent = 'Finding the meaning…';
    void resolveRingGloss({
      text: utterance.text,
      fromLang: utterance.lang,
      toLang: opts.homeLang,
      authoredGloss: utterance.authoredGloss,
      mayuraGloss: opts.mayuraGloss,
    }).then((gloss) => {
      busy = false;
      if (destroyed) return;
      glossEl.innerHTML = gloss.text
        ? `<span lang="${esc(opts.homeLang)}">${esc(gloss.text)}</span>
           <small style="display:block;color:#4c5a68;margin-top:3px">${esc(gloss.label)}</small>`
        : `<span>${esc(gloss.label)} — the train keeps moving; nothing here can block you.</span>`;
      opts.onGloss?.(gloss, utterance, ring);
    });
  });

  return {
    ring,
    destroy: () => {
      destroyed = true;
      host.innerHTML = '';
    },
  };
}
