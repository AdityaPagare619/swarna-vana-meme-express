// Swarna Vana Express — Daily "Return Ticket" Spaced-Repetition Drill
// SM-2-lite word scheduling in localStorage + 30-second Chai Quiz modal
// backed by real Bulbul v4 Flash audio playback.

import type { LangCode } from '../../shared/contracts';

const SRS_KEY = 'sve_srs_v1';
const DAY_MS = 24 * 60 * 60 * 1000;

export interface SrsWord {
  id: string;
  routeId: string;
  lang: LangCode;
  native: string;
  phonetic: string;
  gloss: string;
  box: number; // 0..4
  reps: number;
  dueAt: number;
  lastReviewedAt?: number;
}

type SrsStore = Record<string, SrsWord>;

export type SrsMasterySyncHook = (word: SrsWord, correct: boolean) => void;

let memoryStore: SrsStore = {};
let masterySyncHook: SrsMasterySyncHook | null = null;

function hasLocalStorage(): boolean {
  try {
    return (
      typeof localStorage !== 'undefined' &&
      localStorage !== null &&
      typeof localStorage.getItem === 'function' &&
      typeof localStorage.setItem === 'function'
    );
  } catch {
    return false;
  }
}

function loadStore(): SrsStore {
  if (hasLocalStorage()) {
    try {
      const raw = localStorage.getItem(SRS_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw) as SrsStore;
      if (parsed && typeof parsed === 'object') {
        memoryStore = { ...parsed };
        return parsed;
      }
      return {};
    } catch {
      return { ...memoryStore };
    }
  }
  return { ...memoryStore };
}

function saveStore(store: SrsStore): void {
  memoryStore = { ...store };
  if (hasLocalStorage()) {
    try {
      localStorage.setItem(SRS_KEY, JSON.stringify(store));
    } catch { /* ignore storage quota */ }
  }
}

export function setSrsMasterySync(hook: SrsMasterySyncHook | null): void {
  masterySyncHook = hook;
}

export function syncSrsReviewToMastery(word: SrsWord, correct: boolean): void {
  masterySyncHook?.(word, correct);
}

export function addWordToSrs(input: {
  routeId: string;
  lang: LangCode;
  native: string;
  phonetic: string;
  gloss: string;
}): SrsWord | null {
  const native = input.native.trim();
  const gloss = input.gloss.trim();
  if (!native || !gloss) return null;
  const id = `${input.routeId}::${native}`;
  const store = loadStore();
  if (!store[id]) {
    store[id] = {
      id,
      routeId: input.routeId,
      lang: input.lang,
      native,
      phonetic: input.phonetic.trim(),
      gloss,
      box: 0,
      reps: 0,
      dueAt: Date.now(), // immediately available for first Chai Quiz!
    };
    saveStore(store);
  }
  return store[id];
}

export function getAllSrsWords(routeId?: string): SrsWord[] {
  const all = Object.values(loadStore());
  return routeId ? all.filter((w) => w.routeId === routeId) : all;
}

export function getDueSrsWords(routeId?: string): SrsWord[] {
  const now = Date.now();
  return getAllSrsWords(routeId)
    .filter((w) => w.dueAt <= now)
    .sort((a, b) => a.dueAt - b.dueAt);
}

export function recordSrsReview(id: string, correct: boolean): SrsWord | null {
  const store = loadStore();
  const word = store[id];
  if (!word) return null;
  word.reps += 1;
  word.lastReviewedAt = Date.now();
  if (correct) {
    word.box = Math.min(4, word.box + 1);
    const intervalDays = [0.5, 1, 3, 7, 14][word.box] ?? 1;
    word.dueAt = Date.now() + intervalDays * DAY_MS;
  } else {
    word.box = 0;
    word.dueAt = Date.now() + 2 * 60 * 1000; // try again in 2 minutes
  }
  saveStore(store);
  syncSrsReviewToMastery(word, correct);
  return word;
}

function esc(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const FALLBACK_DISTRACTORS = [
  'Where is the ticket counter?',
  'One hot kulhad chai, please!',
  'Is this window seat free?',
  'Slow down a little, friend.',
  'Thank you very much!',
  'How far is the next halt?',
];

export interface ChaiQuizOptions {
  words: SrsWord[];
  onPlayWord: (word: SrsWord, pace?: number) => void;
  onComplete?: (score: number, total: number) => void;
  onClose: () => void;
}

export function openChaiQuizModal(host: HTMLElement, opts: ChaiQuizOptions): () => void {
  const deck = opts.words.slice(0, 4);
  if (deck.length === 0) {
    opts.onClose();
    return () => {};
  }

  let idx = 0;
  let score = 0;
  let answered: { picked: string; correct: boolean } | null = null;
  const wrap = document.createElement('div');
  wrap.className = 'sve-srs-backdrop';

  const makeChoices = (target: SrsWord): string[] => {
    const pool = opts.words.filter((w) => w.id !== target.id).map((w) => w.gloss);
    const uniques = [...new Set([...pool, ...FALLBACK_DISTRACTORS])].filter((g) => g !== target.gloss);
    const picks: string[] = [target.gloss];
    while (picks.length < 4 && uniques.length > 0) {
      const k = Math.floor(Math.random() * uniques.length);
      picks.push(uniques.splice(k, 1)[0]);
    }
    return picks.sort(() => Math.random() - 0.5);
  };

  let choices = makeChoices(deck[0]);

  const destroy = () => {
    window.removeEventListener('keydown', onKey);
    wrap.remove();
  };

  const render = () => {
    if (idx >= deck.length) {
      wrap.innerHTML = `
        <section class="sve-srs-card" role="dialog" aria-modal="true" aria-label="Chai Quiz complete">
          <div class="sve-srs-eyebrow">RETURN TICKET DRILL · COMPLETE</div>
          <h2>☕ ${score} / ${deck.length} Recalled!</h2>
          <p class="sve-srs-sub">${
            score === deck.length
              ? 'Razor sharp! Your intervals just jumped forward — next chai halt will feel effortless.'
              : 'Every miss just moved closer to the front of your deck so you catch it next ride.'
          }</p>
          <div class="sve-srs-actions">
            <button type="button" class="sve-btn sve-btn--vermilion" data-srs-done>Back to Express</button>
          </div>
        </section>
      `;
      wrap.querySelector('[data-srs-done]')?.addEventListener('click', () => {
        opts.onComplete?.(score, deck.length);
        destroy();
        opts.onClose();
      });
      return;
    }

    const card = deck[idx];
    wrap.innerHTML = `
      <section class="sve-srs-card" role="dialog" aria-modal="true" aria-label="30-second Chai Quiz">
        <div class="sve-srs-top">
          <span class="sve-srs-eyebrow">☕ 30-SEC CHAI QUIZ · ${idx + 1} / ${deck.length}</span>
          <button type="button" class="sve-srs-x" data-srs-close aria-label="Close quiz">✕</button>
        </div>
        <div class="sve-srs-word">
          <strong lang="${esc(card.lang)}">${esc(card.native)}</strong>
          <em>${esc(card.phonetic)}</em>
          <div class="sve-srs-audio-row">
            <button type="button" class="sve-btn sve-btn--sm" data-srs-play="1">🔊 Hear (1×)</button>
            <button type="button" class="sve-btn sve-btn--sm" data-srs-play="0.72">🐢 Slow (0.7×)</button>
          </div>
        </div>
        <div class="sve-srs-choices">
          ${choices.map((c) => {
            const cls = answered
              ? c === card.gloss
                ? 'is-correct'
                : c === answered.picked
                  ? 'is-wrong'
                  : 'is-muted'
              : '';
            return `<button type="button" class="sve-srs-choice ${cls}" data-srs-pick="${esc(c)}" ${answered ? 'disabled' : ''}>${esc(c)}</button>`;
          }).join('')}
        </div>
        ${answered ? `
          <div class="sve-srs-foot">
            <span>${answered.correct ? '✓ Masala-hot recall!' : `→ Means: “${esc(card.gloss)}”`}</span>
            <button type="button" class="sve-btn sve-btn--vermilion sve-btn--sm" data-srs-next>${idx + 1 === deck.length ? 'Finish' : 'Next ›'}</button>
          </div>
        ` : `<small class="sve-srs-tip">Powered by your clipped notebook words + Bulbul v4 Flash audio.</small>`}
      </section>
    `;

    wrap.querySelector('[data-srs-close]')?.addEventListener('click', () => { destroy(); opts.onClose(); });
    wrap.querySelectorAll<HTMLButtonElement>('[data-srs-play]').forEach((b) => {
      b.onclick = () => opts.onPlayWord(card, Number(b.dataset.srsPlay || '1'));
    });
    wrap.querySelectorAll<HTMLButtonElement>('[data-srs-pick]').forEach((b) => {
      b.onclick = () => {
        if (answered) return;
        const picked = b.dataset.srsPick ?? '';
        const correct = picked === card.gloss;
        if (correct) score++;
        recordSrsReview(card.id, correct);
        answered = { picked, correct };
        render();
      };
    });
    wrap.querySelector('[data-srs-next]')?.addEventListener('click', () => {
      idx++;
      answered = null;
      if (idx < deck.length) choices = makeChoices(deck[idx]);
      render();
    });
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { destroy(); opts.onClose(); }
  };
  wrap.addEventListener('click', (e) => {
    if (e.target === wrap) { destroy(); opts.onClose(); }
  });
  window.addEventListener('keydown', onKey);
  host.appendChild(wrap);
  render();
  return destroy;
}
