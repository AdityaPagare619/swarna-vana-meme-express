/**
 * Bring-Your-Own-Key (BYOK) Sarvam API Key Vault & Boarding Gate.
 *
 * Security invariants:
 * - Key lives ONLY in the player's browser (`sessionStorage` by default, or
 *   `localStorage` when "Remember on this device" is ticked).
 * - Sent exclusively in the `X-Sarvam-Api-Key` HTTPS header to `/api/turn`.
 * - Never logged, never stored on the server, never embedded in URLs or builds.
 *
 * Round-2 (coldopen-critic-1 P1-1/P1-2): honest copy (live conversations
 * draw on the player's own credits — never "unlimited"/"free forever"),
 * Esc + focus trap + focus restore, backdrop dismiss when not required,
 * and removing a key NEVER ejects the player: it stays in the modal (so a
 * new key can be pasted) and reports via onRemoved, not onValidated(null).
 */

const KEY_SESSION = 'sve_byok_sarvam_key';
const KEY_LOCAL = 'sve_byok_sarvam_key_persist';

/** Fired on window whenever the stored key changes (save/remove), so the
 *  status HUD can re-check server health without a reload. */
export const BYOK_CHANGED_EVENT = 'sve-byok-changed';

function announceKeyChange(): void {
  try {
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(BYOK_CHANGED_EVENT));
  } catch { /* ignore */ }
}

export function getStoredApiKey(): string | null {
  try {
    const s = sessionStorage.getItem(KEY_SESSION)?.trim();
    if (s) return s;
  } catch { /* ignore */ }
  try {
    const l = localStorage.getItem(KEY_LOCAL)?.trim();
    if (l) return l;
  } catch { /* ignore */ }
  return null;
}

export function setStoredApiKey(rawKey: string, remember: boolean): void {
  const clean = rawKey.trim().replace(/^["']|["']$/g, '').trim();
  clearStoredApiKey();
  if (!clean) return;
  try {
    if (remember) localStorage.setItem(KEY_LOCAL, clean);
    else sessionStorage.setItem(KEY_SESSION, clean);
  } catch { /* ignore */ }
  announceKeyChange();
}

export function clearStoredApiKey(): void {
  try { sessionStorage.removeItem(KEY_SESSION); } catch { /* ignore */ }
  try { localStorage.removeItem(KEY_LOCAL); } catch { /* ignore */ }
  announceKeyChange();
}

/** Returns `{ 'X-Sarvam-Api-Key': key }` when the player imported a key. */
export function sarvamAuthHeaders(): Record<string, string> {
  const key = getStoredApiKey();
  return key ? { 'X-Sarvam-Api-Key': key } : {};
}

export function maskApiKey(key: string): string {
  const k = key.trim();
  if (k.length <= 8) return '••••••';
  return `${k.slice(0, 4)}••••${k.slice(-4)}`;
}

export type ByokCloseReason = 'dismissed' | 'not-now';

export interface ByokModalOptions {
  /** True when the deployment strictly requires a key before boarding.
   *  Ignored when framing is 'post-aha' — after the aha moment the key is
   *  an optional upgrade, never a wall (cold-open law, 27 Dec 2026). */
  required: boolean;
  /** 'gate' (default, legacy boarding gate) or 'post-aha': asked only
   *  after the player has already succeeded once, framed as live
   *  conversations on their own credits, always dismissible. */
  framing?: 'gate' | 'post-aha';
  /** True if the server already has its own env key (e.g. local dev `.env`). */
  serverKeyAvailable: boolean;
  /** Optional message explaining why the modal opened (e.g. HTTP 401). */
  reason?: string;
  /** Called ONLY with a verified key. Removal reports via onRemoved. */
  onValidated: (key: string) => void;
  /** Key removed in-modal; modal stays open for a replacement paste. */
  onRemoved?: () => void;
  onClose?: (reason: ByokCloseReason) => void;
}

const escHtml = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** Renders the modal; returns a cleanup that removes it and its listeners. */
export function renderByokModal(container: HTMLElement, opts: ByokModalOptions): () => void {
  const postAha = opts.framing === 'post-aha';
  const required = postAha ? false : opts.required;
  let busy = false;
  let savedNotLive = false;
  let notice = opts.reason ?? '';
  let noticeIsError = !!opts.reason;
  let draft = '';
  // Default ON: entering the key once enables live everywhere on this site
  // until removed. Untick to keep it tab-session-only.
  let remember = true;
  const previouslyFocused =
    document.activeElement instanceof HTMLElement ? document.activeElement : null;
  let closed = false;

  const focusables = (): HTMLElement[] =>
    [...container.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
    )].filter((el) => el.offsetParent !== null || el === document.activeElement);

  const teardown = () => {
    container.removeEventListener('keydown', onKeyDown, true);
    container.innerHTML = '';
    if (previouslyFocused?.isConnected) previouslyFocused.focus({ preventScroll: true });
  };

  const close = (reason: ByokCloseReason) => {
    if (closed) return;
    closed = true;
    teardown();
    opts.onClose?.(reason);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      if (required && !savedNotLive) return; // gate stays; explicit close only when allowed
      e.preventDefault();
      e.stopPropagation();
      close('dismissed');
    } else if (e.key === 'Tab') {
      const els = focusables();
      if (!els.length) return;
      const first = els[0];
      const last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };
  container.addEventListener('keydown', onKeyDown, true);

  const draw = () => {
    const existing = getStoredApiKey();
    const dismissible = !required || !!existing || opts.serverKeyAvailable || savedNotLive;
    container.innerHTML = `
      <div class="sve-modal-backdrop">
        <div class="sve-modal sve-byok-card" role="dialog" aria-modal="true" aria-labelledby="byok-title" aria-describedby="byok-desc"
             style="width:min(520px,94vw);padding:22px 24px;background:linear-gradient(180deg,#fcf5e3,#f2e2c0);border:2.5px solid #16283c;border-radius:16px;box-shadow:0 24px 64px rgba(10,18,28,0.58);color:#2b2016;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px;">
            <div style="display:flex;align-items:center;gap:10px;">
              <span aria-hidden="true" class="sve-byok-key-icon" style="font-size:1.7rem;">🔑</span>
              <div>
                <h2 id="byok-title" class="sve-byok-title" style="margin:0;font-family:var(--sve-font-display);font-size:1.2rem;color:#16283c;">${postAha ? 'Live conversations, on your key' : 'Bring Your Own Sarvam API Key'}</h2>
                <p style="margin:2px 0 0;font-size:0.78rem;color:#6e5225;">${postAha ? 'Optional — live use draws on your own Sarvam credits' : 'Live chat and voice features need a Sarvam key'}</p>
              </div>
            </div>
            ${dismissible ? `<button type="button" class="sve-btn sve-btn--sm" id="byok-close" aria-label="Close">✕</button>` : ''}
          </div>

          <div id="byok-desc" class="sve-byok-desc" style="padding:10px 12px;border-radius:10px;background:#eef3f7;border:1.5px solid #8fa9bd;font-size:0.8rem;line-height:1.45;color:#1e3447;margin-bottom:14px;">
            ${postAha
              ? '<strong>First morning done.</strong> Add your own Sarvam key and passengers can answer live, where live features are available — usage draws on your key\'s credits. Skip it and the scripted journey still runs.'
              : '<strong>Live features run on Sarvam AI.</strong> Without an API key, live NPC chat, voices, rhyme judging, and speech transcription cannot run; the scripted journey still can.'}<br/>
            Your key stays <strong>only inside your browser</strong> — never stored, logged, or shared by our server.
            Browser storage is per-site, so a key saved on another Swarna Vana address won't appear here; paste it once here and it sticks.
          </div>

          ${existing ? `
            <div class="sve-byok-active" style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 12px;border-radius:10px;background:#e3f3e3;border:1.5px solid #3d8347;font-size:0.82rem;margin-bottom:12px;">
              <span>Active browser key: <strong style="font-family:monospace;">${maskApiKey(existing)}</strong></span>
              <button type="button" class="sve-btn sve-btn--sm" id="byok-clear">Remove Key</button>
            </div>
          ` : opts.serverKeyAvailable ? `
            <div class="sve-byok-server" style="padding:8px 12px;border-radius:10px;background:#fcefc5;border:1.5px solid #c89a3d;font-size:0.8rem;margin-bottom:12px;">
              Host server key detected (local dev). You can paste your own key below to override it anytime.
            </div>
          ` : ''}

          <label for="byok-input" class="sve-byok-label" style="display:block;font-size:0.78rem;font-weight:800;letter-spacing:0.04em;text-transform:uppercase;color:#4a3519;margin-bottom:6px;">
            Sarvam API Subscription Key
          </label>
          <input
            id="byok-input"
            type="password"
            autocomplete="off"
            spellcheck="false"
            placeholder="Paste your Sarvam API key (from dashboard.sarvam.ai)"
            value="${escHtml(draft)}"
            style="width:100%;box-sizing:border-box;padding:11px 12px;border-radius:10px;border:2px solid #16283c;background:#fffdf7;font-family:monospace;font-size:0.9rem;color:#16283c;"
          />

          <label class="sve-byok-remember" style="display:flex;align-items:center;gap:8px;margin-top:9px;font-size:0.8rem;color:#4a3b2c;cursor:pointer;">
            <input type="checkbox" id="byok-remember" ${remember ? 'checked' : ''} />
            Remember key on this device & site (otherwise clears when you close this tab)
          </label>

          ${notice ? `<p id="byok-err" role="${noticeIsError ? 'alert' : 'status'}" style="margin:10px 0 0;padding:8px 10px;border-radius:8px;${noticeIsError
            ? 'background:#fbe0dc;border:1.5px solid #c43d2d;color:#7a1c12;'
            : 'background:#e3f3e3;border:1.5px solid #3d8347;color:#1e4630;'}font-size:0.82rem;font-weight:600;">${escHtml(notice)}</p>` : ''}

          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:16px;flex-wrap:wrap;">
            <a class="sve-byok-link" href="https://dashboard.sarvam.ai" target="_blank" rel="noopener noreferrer" style="font-size:0.8rem;color:#16283c;font-weight:700;">Get a key at dashboard.sarvam.ai ↗</a>
            ${postAha ? '<button type="button" class="sve-btn sve-btn--sm" id="byok-notnow">Not now — keep riding</button>' : ''}
            <button type="button" class="sve-btn sve-btn--vermilion" id="byok-submit" ${busy ? 'disabled' : ''}>
              ${busy ? 'Verifying with Sarvam…' : postAha ? 'Verify & save key →' : 'Verify & Board Express →'}
            </button>
          </div>
        </div>
      </div>
    `;

    container.querySelector('.sve-modal-backdrop')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget && (!required || savedNotLive)) close('dismissed');
    });
    container.querySelector('#byok-close')?.addEventListener('click', () => close('dismissed'));
    container.querySelector('#byok-notnow')?.addEventListener('click', () => close('not-now'));

    container.querySelector('#byok-clear')?.addEventListener('click', () => {
      clearStoredApiKey();
      notice = 'Key removed. Paste a new key below, or close — the scripted journey still runs.';
      noticeIsError = false;
      draw();
      opts.onRemoved?.();
      // Stay open: removing a key must never eject the player.
    });

    const inputEl = container.querySelector<HTMLInputElement>('#byok-input');
    const remEl = container.querySelector<HTMLInputElement>('#byok-remember');
    const submitBtn = container.querySelector<HTMLButtonElement>('#byok-submit');
    inputEl?.addEventListener('input', () => { draft = inputEl.value; });
    remEl?.addEventListener('change', () => { remember = remEl.checked; });

    const doVerify = async () => {
      const candidate = (inputEl?.value ?? '').trim().replace(/^["']|["']$/g, '').trim();
      if (!candidate || candidate.length < 12) {
        notice = 'Please paste a valid Sarvam API key first.';
        noticeIsError = true;
        draw();
        return;
      }
      busy = true;
      notice = '';
      draw();
      try {
        const res = await fetch('/api/turn', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'X-Sarvam-Api-Key': candidate },
          body: JSON.stringify({ kind: 'validate_key', apiKey: candidate }),
        });
        const j = await res.json().catch(() => ({}));
        if (!res.ok || !j?.ok) {
          busy = false;
          notice = j?.error || `Verification failed (HTTP ${res.status}).`;
          noticeIsError = true;
          draw();
          return;
        }
        setStoredApiKey(candidate, remember);
        if (j?.live === false) {
          // Key is real and saved, but this deployment still runs mock
          // (operator left SARVAM_MODE=mock with a server key). Say so —
          // never claim live is unlocked when NPCs will stay scripted.
          busy = false;
          savedNotLive = true;
          notice = 'Key verified and saved — but this deployment is still in mock mode on the server, so live voices cannot run yet. The scripted journey still works; the status pill at the bottom will flip to Live once the operator enables it.';
          noticeIsError = true;
          draw();
          return;
        }
        if (closed) return;
        closed = true;
        teardown();
        opts.onValidated(candidate);
      } catch {
        busy = false;
        notice = 'Could not reach the server to verify your key. Please retry.';
        noticeIsError = true;
        draw();
      }
    };

    submitBtn?.addEventListener('click', () => { void doVerify(); });
    inputEl?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        void doVerify();
      }
    });
    inputEl?.focus();
  };

  draw();
  return () => {
    if (closed) return;
    closed = true;
    teardown();
  };
}
