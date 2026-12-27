// BOL §6.9 — Nani's call, the finale.
//
// The phone rings, the picture dims, and there are only voices. The
// things she asks about come from what Amit actually did on this ride
// (the ride log passed in) — no two calls match, and nothing is invented
// when the log is empty. If he falters she slows down and helps.
//
// Honest labels: live (Saaras hears, 105B replies as Nani, Bulbul speaks)
// vs scripted (authored questions, no live key). Nani is a cast voice —
// the game never claims she is a real relative (BOL §8).
// Typed fallback has full parity with voice: same questions, same flow.

function esc(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Painted finale backdrop (sunset platform). The source painting's board
 * reads "WINNER"; a coded station board covers it exactly. Coordinates
 * are percentages of the 1641×923 painting (board bbox measured at
 * x 49.7–70.6%, y 28.5–39.2%), and the stage keeps the painting's aspect
 * ratio so the cover stays true at any size.
 */
export const NANI_BACKDROP_SRC = '/images/painted/station-arrival.jpg';
export const NANI_STATION_BOARD = {
  leftPct: 49.4,
  topPct: 28.1,
  widthPct: 21.6,
  heightPct: 11.5,
  title: "NANI'S VILLAGE",
  subtitle: 'ಮೈಸೂರು · MYSURU',
} as const;

/* ------------------------------------------------------------------ */
/* Questions from the actual ride log                                  */
/* ------------------------------------------------------------------ */

export type RideLogKind = 'word' | 'place' | 'person' | 'food' | 'moment';

export interface RideLogEntry {
  kind: RideLogKind;
  /** What actually happened, in the player's words/labels, e.g. "ಸ್ವಲ್ಪ ಅಡ್ಜಸ್ಟ್ ಮಾಡಿ". */
  label: string;
  phonetic?: string;
  detail?: string;
}

export interface NaniQuestion {
  id: string;
  /** Nani's line, in the target language. */
  native: string;
  phonetic: string;
  gloss: string;
  /** The ride-log entry this question came from; null for the opener. */
  fromLog: RideLogEntry | null;
  /** Slower, kinder re-ask when Amit falters (BOL §6.9). */
  helpNative: string;
  helpGloss: string;
}

/** She always asks this first. ಊಟ ಆಯ್ತಾ — "Have you eaten?" */
export const NANI_OPENER: NaniQuestion = {
  id: 'oota-aayta',
  native: 'ಊಟ ಆಯ್ತಾ?',
  phonetic: 'ūṭa āytā?',
  gloss: 'Have you eaten?',
  fromLog: null,
  helpNative: 'ಊಟ… ಆಯ್ತಾ? ಹೌದು, ಇಲ್ಲ — ಸಾಕು.',
  helpGloss: 'Food… done? A yes or a no is enough.',
};

const LOG_TEMPLATES: Record<
  RideLogKind,
  (e: RideLogEntry) => { native: string; phonetic: string; gloss: string }
> = {
  word: (e) => ({
    native: `“${e.label}” — ಅದನ್ನು ನನಗೆ ಹೇಳ್ತೀಯಾ?`,
    phonetic: `“${e.phonetic ?? e.label}” — adannu nanage hēḷtīyā?`,
    gloss: `“${e.label}” — will you say that one for me?`,
  }),
  place: (e) => ({
    native: `${e.label} ಹೇಗಿತ್ತು?`,
    phonetic: `${e.phonetic ?? e.label} hēgittu?`,
    gloss: `How was ${e.label}?`,
  }),
  person: (e) => ({
    native: `${e.label} ಏನು ಹೇಳಿದರು?`,
    phonetic: `${e.phonetic ?? e.label} ēnu hēḷidaru?`,
    gloss: `What did ${e.label} say to you?`,
  }),
  food: (e) => ({
    native: `${e.label} ತಿಂದ್ಯಾ? ರುಚಿ ಹೇಗಿತ್ತು?`,
    phonetic: `${e.phonetic ?? e.label} tindyā? ruci hēgittu?`,
    gloss: `Did you eat the ${e.label}? How did it taste?`,
  }),
  moment: (e) => ({
    native: `${e.label} — ಆಮೇಲೆ ಏನಾಯ್ತು?`,
    phonetic: `${e.phonetic ?? e.label} — āmēle ēnāytu?`,
    gloss: `${e.label} — and then what happened?`,
  }),
};

/**
 * Build the call's questions: the ಊಟ ಆಯ್ತಾ opener, then questions drawn
 * only from entries in the ride log (deduped by label, log order kept).
 * An empty log yields the opener alone — Nani invents no memories.
 */
export function buildNaniQuestions(
  rideLog: readonly RideLogEntry[],
  maxLogQuestions = 3,
): NaniQuestion[] {
  const seen = new Set<string>();
  const fromLog: NaniQuestion[] = [];
  for (const entry of rideLog) {
    const label = entry.label?.trim();
    if (!label || seen.has(label)) continue;
    seen.add(label);
    const t = LOG_TEMPLATES[entry.kind]({ ...entry, label });
    fromLog.push({
      id: `log-${fromLog.length}-${entry.kind}`,
      native: t.native,
      phonetic: t.phonetic,
      gloss: t.gloss,
      fromLog: entry,
      helpNative: 'ಪರವಾಗಿಲ್ಲ… ನಿಧಾನವಾಗಿ ಹೇಳಿ. ನಾನು ಕೇಳ್ತೀನಿ.',
      helpGloss: "It's alright… say it slowly. I'm listening.",
    });
    if (fromLog.length >= maxLogQuestions) break;
  }
  return [NANI_OPENER, ...fromLog];
}

/* ------------------------------------------------------------------ */
/* Honest mode label                                                   */
/* ------------------------------------------------------------------ */

export type NaniCallMode = 'live' | 'scripted';

export const NANI_MODE_LABEL: Readonly<Record<NaniCallMode, string>> = {
  live: '● Live call — Nani is a cast voice, not a real relative',
  scripted: 'Scripted call (no live key) — Nani is a cast voice, not a real relative',
};

/* ------------------------------------------------------------------ */
/* Call state machine (pure)                                           */
/* ------------------------------------------------------------------ */

export type NaniCallPhase = 'ringing' | 'talking' | 'ended';

export interface NaniAnswer {
  questionId: string;
  text: string;
  via: 'voice' | 'typed';
}

export interface NaniCallState {
  phase: NaniCallPhase;
  questions: readonly NaniQuestion[];
  index: number;
  answers: readonly NaniAnswer[];
  /** Times Amit asked her to slow down on the current question. */
  helpUsed: number;
}

export function createNaniCall(questions: readonly NaniQuestion[]): NaniCallState {
  return { phase: 'ringing', questions, index: 0, answers: [], helpUsed: 0 };
}

export function currentQuestion(state: NaniCallState): NaniQuestion | null {
  return state.phase === 'talking' ? (state.questions[state.index] ?? null) : null;
}

export function answerNaniCall(state: NaniCallState): NaniCallState {
  return state.phase === 'ringing' ? { ...state, phase: 'talking' } : state;
}

/** Record an answer (voice or typed — same path, full parity) and advance. */
export function submitNaniAnswer(
  state: NaniCallState,
  text: string,
  via: 'voice' | 'typed',
): NaniCallState {
  const q = currentQuestion(state);
  if (!q || !text.trim()) return state;
  const answers = [...state.answers, { questionId: q.id, text: text.trim(), via }];
  const index = state.index + 1;
  return {
    ...state,
    answers,
    index,
    helpUsed: 0,
    phase: index >= state.questions.length ? 'ended' : 'talking',
  };
}

/** He falters: she slows down and helps, as a grandmother would. */
export function askNaniHelp(state: NaniCallState): NaniCallState {
  return state.phase === 'talking' ? { ...state, helpUsed: state.helpUsed + 1 } : state;
}

export function endNaniCall(state: NaniCallState): NaniCallState {
  return { ...state, phase: 'ended' };
}

/* ------------------------------------------------------------------ */
/* Mount: dim overlay, voice-first, typed parity                       */
/* ------------------------------------------------------------------ */

export interface NaniCallOptions {
  /** What Amit actually did this ride. Questions come from this only. */
  rideLog: readonly RideLogEntry[];
  /** 'live' only when Saaras/105B/Bulbul will really run; else 'scripted'. */
  mode: NaniCallMode;
  maxLogQuestions?: number;
  /** Speak Nani's line (Bulbul cast voice). slow=true on the help re-ask. */
  onSpeakQuestion?: (q: NaniQuestion, opts: { slow: boolean }) => void;
  /** Listen for a spoken answer (Saaras). Omit → typed only, still parity. */
  onListen?: (q: NaniQuestion) => Promise<string | null>;
  onAnswer?: (answer: NaniAnswer, q: NaniQuestion) => void;
  onEnd?: (answers: readonly NaniAnswer[]) => void;
  onClose?: () => void;
}

/** Pure HTML for the dimmed finale stage + coded station board cover. */
export function naniBackdropHtml(): string {
  const b = NANI_STATION_BOARD;
  return `
  <div data-nani-backdrop aria-hidden="true"
       style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:#14100c">
    <div style="position:relative;width:100%;max-height:100%;aspect-ratio:1641/923;container-type:inline-size">
      <img src="${NANI_BACKDROP_SRC}" alt=""
           style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block" />
      <div data-nani-board
           style="position:absolute;left:${b.leftPct}%;top:${b.topPct}%;width:${b.widthPct}%;height:${b.heightPct}%;
                  background:linear-gradient(180deg,#f0c84e,#dfae35);border:3px solid #3a2c14;border-radius:10px;
                  display:flex;flex-direction:column;align-items:center;justify-content:center;
                  color:#2e2110;text-align:center;box-shadow:0 4px 14px rgba(0,0,0,.35)">
        <span style="font-weight:900;letter-spacing:.04em;font-size:clamp(9px,2cqw,30px);line-height:1.05">${esc(b.title)}</span>
        <span lang="kn-IN" style="font-weight:700;font-size:clamp(7px,1.25cqw,18px);line-height:1.1">${esc(b.subtitle)}</span>
      </div>
      <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(10,8,20,.55),rgba(10,8,20,.35) 45%,rgba(10,8,20,.78))"></div>
    </div>
  </div>`;
}

export function mountNaniCall(
  host: HTMLElement,
  opts: NaniCallOptions,
): { destroy: () => void; state: () => NaniCallState } {
  let state = createNaniCall(buildNaniQuestions(opts.rideLog, opts.maxLogQuestions));
  let destroyed = false;
  let listening = false;
  let emptyHint = false;

  const wrap = document.createElement('div');
  wrap.setAttribute('role', 'dialog');
  wrap.setAttribute('aria-modal', 'true');
  wrap.setAttribute('aria-label', "Nani's call");
  wrap.className = 'sve-nani-wrap';
  wrap.style.cssText = 'position:fixed;inset:0;z-index:120;overflow:hidden;background:#14100c';
  host.appendChild(wrap);

  const speakCurrent = (slow: boolean) => {
    const q = currentQuestion(state);
    if (q) opts.onSpeakQuestion?.(q, { slow });
  };

  const render = () => {
    const q = currentQuestion(state);
    const label = NANI_MODE_LABEL[opts.mode];
    let stage = '';
    if (state.phase === 'ringing') {
      stage = `
        <div class="sve-nani-stage" style="text-align:center;color:#fce9c8">
          <div aria-hidden="true" class="sve-nani-ring-icon" style="font-size:3rem;animation:sve-nani-ring 1s ease-in-out infinite">📞</div>
          <p style="font-size:1.3rem;font-weight:800;margin:10px 0 4px">Nani is calling…</p>
          <p style="margin:0 0 18px;color:#e8d5ae">${esc(label)}</p>
          <button type="button" class="sve-btn sve-btn--vermilion" data-nani-answer>Answer</button>
          <button type="button" class="sve-btn" data-nani-decline>Not now</button>
        </div>
        <style>@keyframes sve-nani-ring{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg)}}</style>`;
    } else if (state.phase === 'talking' && q) {
      const help = state.helpUsed > 0;
      stage = `
        <div class="sve-nani-stage" style="text-align:center;color:#fce9c8;max-width:560px;width:92vw">
          <p class="sve-nani-soft" style="margin:0 0 14px;color:#e8d5ae;font-size:.82rem">${esc(label)}</p>
          <p lang="kn-IN" class="sve-nani-question" style="font-size:1.7rem;font-weight:800;margin:0;line-height:1.35">${esc(help ? q.helpNative : q.native)}</p>
          <p style="margin:6px 0 2px;color:#e8d5ae">${esc(q.phonetic)}</p>
          <p style="margin:0 0 18px;color:#cdbb96;font-size:.9rem">${esc(help ? q.helpGloss : q.gloss)}</p>
          ${opts.onListen ? `<button type="button" class="sve-btn sve-btn--vermilion" data-nani-listen ${listening ? 'disabled' : ''}>
            ${listening ? '🎙 Listening…' : '🎙 Answer by voice'}</button>` : ''}
          <div style="display:flex;gap:8px;justify-content:center;margin-top:12px;flex-wrap:wrap">
            <input type="text" class="sve-nani-input" data-nani-typed aria-label="Type your answer to Nani"
                   aria-describedby="nani-empty-hint" aria-invalid="${emptyHint}"
                   placeholder="…or type it, same as speaking"
                   style="flex:1;min-width:220px;max-width:380px;padding:10px 12px;border-radius:10px;border:1.5px solid #bfa474;font-size:1rem" />
            <button type="button" class="sve-btn" data-nani-send>Send</button>
          </div>
          <p id="nani-empty-hint" data-nani-empty role="status" aria-live="polite" ${emptyHint ? '' : 'hidden'}
             style="margin:10px auto 0;max-width:420px;padding:8px 12px;border-radius:10px;background:#f7ddcd;border:1.5px solid #c93e16;color:#a52f0e;font-weight:700">
            ${emptyHint ? 'Nothing sent yet — speak, or type a line first. Even “ಹೌದು” (yes) counts.' : ''}
          </p>
          <div style="margin-top:14px">
            <button type="button" class="sve-btn" data-nani-help>🐢 Slow down, Nani</button>
            <button type="button" class="sve-btn" data-nani-hangup>End call</button>
          </div>
        </div>`;
    } else {
      stage = `
        <div class="sve-nani-stage" style="text-align:center;color:#fce9c8;max-width:560px;width:92vw">
          <p lang="kn-IN" style="font-size:1.5rem;font-weight:800;margin:0 0 6px">ಜೋಪಾನವಾಗಿ ಬಾ, ಮಗು.</p>
          <p style="margin:0 0 6px;color:#e8d5ae">jōpānavāgi bā, magu — come safely, child.</p>
          <p style="margin:0 0 18px;color:#cdbb96;font-size:.9rem">
            ${state.answers.length} answer${state.answers.length === 1 ? '' : 's'} on this call · ${esc(label)}
          </p>
          <button type="button" class="sve-btn sve-btn--vermilion" data-nani-close>Back to the platform</button>
        </div>`;
    }

    wrap.innerHTML = `
      ${naniBackdropHtml()}
      <div style="position:relative;z-index:1;height:100%;display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box">
        ${stage}
      </div>`;

    wrap.querySelector('[data-nani-answer]')?.addEventListener('click', () => {
      state = answerNaniCall(state);
      render();
      speakCurrent(false);
    });
    wrap.querySelector('[data-nani-decline]')?.addEventListener('click', () => destroy(true));
    wrap.querySelector('[data-nani-hangup]')?.addEventListener('click', () => {
      state = endNaniCall(state);
      render();
      opts.onEnd?.(state.answers);
    });
    wrap.querySelector('[data-nani-close]')?.addEventListener('click', () => destroy(true));
    wrap.querySelector('[data-nani-help]')?.addEventListener('click', () => {
      state = askNaniHelp(state);
      render();
      speakCurrent(true);
    });

    const submit = (text: string, via: 'voice' | 'typed') => {
      const question = currentQuestion(state);
      if (!question) return;
      if (!text.trim()) {
        emptyHint = true;
        render();
        wrap.querySelector<HTMLInputElement>('[data-nani-typed]')?.focus();
        return;
      }
      emptyHint = false;
      state = submitNaniAnswer(state, text, via);
      const answer = state.answers[state.answers.length - 1];
      if (answer) opts.onAnswer?.(answer, question);
      render();
      if (state.phase === 'talking') speakCurrent(false);
      else opts.onEnd?.(state.answers);
    };

    const typed = wrap.querySelector<HTMLInputElement>('[data-nani-typed]');
    typed?.addEventListener('input', () => {
      if (emptyHint && typed.value.trim()) {
        emptyHint = false;
        const hint = wrap.querySelector<HTMLElement>('[data-nani-empty]');
        if (hint) { hint.textContent = ''; hint.hidden = true; }
        typed.setAttribute('aria-invalid', 'false');
      }
    });
    typed?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submit(typed.value, 'typed');
    });
    wrap.querySelector('[data-nani-send]')?.addEventListener('click', () => {
      submit(typed?.value ?? '', 'typed');
    });
    wrap.querySelector('[data-nani-listen]')?.addEventListener('click', () => {
      const question = currentQuestion(state);
      if (!question || !opts.onListen || listening) return;
      listening = true;
      render();
      void opts.onListen(question).then((heard) => {
        listening = false;
        if (destroyed) return;
        if (heard?.trim()) submit(heard, 'voice');
        else {
          // Heard nothing: say so, keep typed parity one tap away.
          emptyHint = true;
          render();
          wrap.querySelector<HTMLInputElement>('[data-nani-typed]')?.focus();
        }
      });
    });
  };

  const destroy = (notify = false) => {
    if (destroyed) return;
    destroyed = true;
    wrap.remove();
    if (notify) opts.onClose?.();
  };

  render();
  try {
    navigator.vibrate?.([200, 120, 200]);
  } catch {
    /* vibration is a nicety, never a requirement */
  }
  return { destroy: () => destroy(false), state: () => state };
}
