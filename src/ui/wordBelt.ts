// BOL §10 — word belt + Nani's waveform (the only progress bar).
//
// Belt: tap a card to hear it (onHear callback — audio lives elsewhere),
// hold / long-press for its story and who taught it (onStory). Waveform:
// segments light only as their words become Powers (wordPowers.naniWaveform).
// Pure render-to-string + a thin mount() with event delegation, matching
// the house UI style. No scores, no streaks; stage words only.

import { A1_WORDS } from '../game/gates';
import {
  naniWaveform,
  STAGE_SEES,
  type Belt,
  type WordPower,
  type WordStage,
} from '../game/wordPowers';

export interface WordBeltCallbacks {
  /** Tap = hear. Caller plays TTS/native audio for this word. */
  onHear: (word: WordPower) => void;
  /** Hold = story + who taught it. Optional. */
  onStory?: (word: WordPower) => void;
}

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const STAGE_FILL: Record<WordStage | 'unheard', number> = {
  unheard: 0,
  heard: 0.15,
  guessed: 0.35,
  tried: 0.5,
  power: 1,
  stretched: 1,
  kept: 1,
};

/** One belt card. Unheard syllabus words render as a faint "?" slot. */
export function beltCardHtml(belt: Belt, wordId: string): string {
  const def = A1_WORDS.find((w) => w.id === wordId);
  if (!def) return '';
  const w = belt.words[wordId];
  if (!w) {
    return `<button type="button" class="sve-chip bol-belt-card is-unheard" data-belt-word="${esc(wordId)}" disabled aria-label="A word you have not heard yet">
      <span class="bol-belt-native">?</span>
      <span class="bol-belt-roman">not heard yet</span>
    </button>`;
  }
  const fill = Math.round(STAGE_FILL[w.stage] * 100);
  const marker = w.stage === 'guessed' ? ' ?' : '';
  return `<button type="button" class="sve-chip${w.stage === 'power' || w.stage === 'stretched' ? ' sve-chip--gold' : ''} bol-belt-card is-${w.stage}" data-belt-word="${esc(w.id)}"
      aria-label="${esc(w.native)} (${esc(w.roman)}), ${esc(w.gloss)}. ${esc(STAGE_SEES[w.stage])}. Tap to hear.">
    <span class="bol-belt-native">${esc(w.native)}${marker}</span>
    <span class="bol-belt-roman">${esc(w.roman)}</span>
    <span class="bol-belt-fill" style="width:${fill}%"></span>
    <span class="bol-belt-stage">${esc(w.stage)}</span>
  </button>`;
}

export function wordBeltHtml(belt: Belt, wordIds: string[] = A1_WORDS.map((w) => w.id)): string {
  return `<div class="bol-belt" role="group" aria-label="Word belt — tap a card to hear it">
    ${wordIds.map((id) => beltCardHtml(belt, id)).join('\n    ')}
  </div>`;
}

/** Nani's waveform: bars light as their words become Powers (§10). */
export function naniWaveformHtml(belt: Belt, naniWordIds?: string[]): string {
  const wave = naniWaveform(belt, naniWordIds);
  const bars = wave.segments
    .map((s, i) => {
      // Deterministic pseudo-wave heights so it reads as a voice, not a chart.
      const height = 30 + Math.round(60 * Math.abs(Math.sin(i * 1.7 + 0.6)));
      return `<span class="bol-wave-bar${s.lit ? ' is-lit' : ''}" data-wave-word="${esc(s.wordId)}"
        style="height:${height}%;opacity:${s.intensity.toFixed(2)}"
        title="${esc(s.native)} (${esc(s.roman)}) — ${esc(s.stage)}"></span>`;
    })
    .join('');
  const complete = wave.total > 0 && wave.understood >= wave.total;
  return `<div class="bol-wave${complete ? ' is-complete' : ''}" role="img" aria-label="Nani's message: ${esc(wave.label)}">
    <span class="bol-wave-name">📞 Nani</span>
    <span class="bol-wave-bars">${bars}</span>
    <span class="bol-wave-label">${esc(wave.label)}</span>
  </div>`;
}

export interface WordBeltHandle {
  refresh(belt: Belt): void;
  destroy(): void;
}

/**
 * Mount belt + waveform into a host element. Tap fires onHear; a press
 * held ≥500ms fires onStory instead (and suppresses the tap).
 */
export function mountWordBelt(
  host: HTMLElement,
  belt: Belt,
  callbacks: WordBeltCallbacks,
  opts: { naniWordIds?: string[]; wordIds?: string[] } = {},
): WordBeltHandle {
  let current = belt;
  let holdTimer: ReturnType<typeof setTimeout> | null = null;
  let heldWordId: string | null = null;

  const render = () => {
    host.innerHTML = `${naniWaveformHtml(current, opts.naniWordIds)}\n${wordBeltHtml(current, opts.wordIds)}`;
  };

  const wordFromEvent = (e: Event): WordPower | null => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-belt-word]');
    if (!el || el.hasAttribute('disabled')) return null;
    return current.words[el.dataset.beltWord ?? ''] ?? null;
  };

  const onPointerDown = (e: Event) => {
    const w = wordFromEvent(e);
    if (!w || !callbacks.onStory) return;
    heldWordId = null;
    holdTimer = setTimeout(() => {
      heldWordId = w.id;
      callbacks.onStory?.(w);
    }, 500);
  };
  const clearHold = () => {
    if (holdTimer) clearTimeout(holdTimer);
    holdTimer = null;
  };
  const onClick = (e: Event) => {
    const w = wordFromEvent(e);
    if (!w) return;
    if (heldWordId === w.id) {
      heldWordId = null; // the hold already told the story
      return;
    }
    callbacks.onHear(w);
  };

  host.addEventListener('pointerdown', onPointerDown);
  host.addEventListener('pointerup', clearHold);
  host.addEventListener('pointerleave', clearHold);
  host.addEventListener('click', onClick);
  render();

  return {
    refresh(next: Belt) {
      current = next;
      render();
    },
    destroy() {
      clearHold();
      host.removeEventListener('pointerdown', onPointerDown);
      host.removeEventListener('pointerup', clearHold);
      host.removeEventListener('pointerleave', clearHold);
      host.removeEventListener('click', onClick);
      host.innerHTML = '';
    },
  };
}
