/**
 * Bring-Your-Own-Key (BYOK) Sarvam API Key Vault & Boarding Gate.
 *
 * Security invariants:
 * - Key lives ONLY in the player's browser (`sessionStorage` by default, or
 *   `localStorage` when "Remember on this device" is ticked).
 * - Sent exclusively in the `X-Sarvam-Api-Key` HTTPS header to `/api/turn`.
 * - Never logged, never stored on the server, never embedded in URLs or builds.
 */

const KEY_SESSION = 'sve_byok_sarvam_key';
const KEY_LOCAL = 'sve_byok_sarvam_key_persist';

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
  const clean = rawKey.replace(/^["']|["']$/g, '').trim();
  clearStoredApiKey();
  if (!clean) return;
  try {
    if (remember) localStorage.setItem(KEY_LOCAL, clean);
    else sessionStorage.setItem(KEY_SESSION, clean);
  } catch { /* ignore */ }
}

export function clearStoredApiKey(): void {
  try { sessionStorage.removeItem(KEY_SESSION); } catch { /* ignore */ }
  try { localStorage.removeItem(KEY_LOCAL); } catch { /* ignore */ }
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

export interface ByokModalOptions {
  /** True when the deployment strictly requires a key before boarding. */
  required: boolean;
  /** True if the server already has its own env key (e.g. local dev `.env`). */
  serverKeyAvailable: boolean;
  /** Optional message explaining why the modal opened (e.g. HTTP 401). */
  reason?: string;
  onValidated: (key: string | null) => void;
  onClose?: () => void;
}

export function renderByokModal(container: HTMLElement, opts: ByokModalOptions): void {
  const existing = getStoredApiKey();
  let busy = false;
  let errorMsg = opts.reason ?? '';
  let remember = false;
  try { remember = !!localStorage.getItem(KEY_LOCAL); } catch { /* ignore */ }

  const draw = () => {
    container.innerHTML = `
      <div class="sve-modal-backdrop" role="dialog" aria-modal="true" aria-label="Import your Sarvam API Key">
        <div class="sve-modal" style="width:min(520px,94vw);padding:22px 24px;background:linear-gradient(180deg,#fcf5e3,#f2e2c0);border:2.5px solid #16283c;border-radius:16px;box-shadow:0 24px 64px rgba(10,18,28,0.58);color:#2b2016;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px;">
            <div style="display:flex;align-items:center;gap:10px;">
              <span style="font-size:1.7rem;">🔑</span>
              <div>
                <h2 style="margin:0;font-family:var(--sve-font-display);font-size:1.2rem;color:#16283c;">Bring Your Own Sarvam API Key</h2>
                <p style="margin:2px 0 0;font-size:0.78rem;color:#6e5225;">Required for live 105B NPCs, Bulbul voices, Prism referee & Saaras mic</p>
              </div>
            </div>
            ${!opts.required || existing || opts.serverKeyAvailable ? `<button type="button" class="sve-btn sve-btn--sm" id="byok-close" aria-label="Close">✕</button>` : ''}
          </div>

          <div style="padding:10px 12px;border-radius:10px;background:#eef3f7;border:1.5px solid #8fa9bd;font-size:0.8rem;line-height:1.45;color:#1e3447;margin-bottom:14px;">
            <strong>Every passenger on this train runs live Sarvam AI.</strong> Without an API key, live NPC chat, real Indian voices, rhyme judging, and speech transcription cannot run.<br/>
            Your key stays <strong>only inside your browser</strong> — never stored, logged, or shared by our server.
          </div>

          ${existing ? `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 12px;border-radius:10px;background:#e3f3e3;border:1.5px solid #3d8347;font-size:0.82rem;margin-bottom:12px;">
              <span>Active browser key: <strong style="font-family:monospace;">${maskApiKey(existing)}</strong></span>
              <button type="button" class="sve-btn sve-btn--sm" id="byok-clear">Remove Key</button>
            </div>
          ` : opts.serverKeyAvailable ? `
            <div style="padding:8px 12px;border-radius:10px;background:#fcefc5;border:1.5px solid #c89a3d;font-size:0.8rem;margin-bottom:12px;">
              Host server key detected (local dev). You can paste your own key below to override it anytime.
            </div>
          ` : ''}

          <label for="byok-input" style="display:block;font-size:0.78rem;font-weight:800;letter-spacing:0.04em;text-transform:uppercase;color:#4a3519;margin-bottom:6px;">
            Sarvam API Subscription Key
          </label>
          <input
            id="byok-input"
            type="password"
            autocomplete="off"
            spellcheck="false"
            placeholder="Paste your Sarvam API key (from dashboard.sarvam.ai)"
            value=""
            style="width:100%;box-sizing:border-box;padding:11px 12px;border-radius:10px;border:2px solid #16283c;background:#fffdf7;font-family:monospace;font-size:0.9rem;color:#16283c;"
          />

          <label style="display:flex;align-items:center;gap:8px;margin-top:9px;font-size:0.8rem;color:#4a3b2c;cursor:pointer;">
            <input type="checkbox" id="byok-remember" ${remember ? 'checked' : ''} />
            Remember key on this device (otherwise clears when you close this tab)
          </label>

          ${errorMsg ? `<p id="byok-err" style="margin:10px 0 0;padding:8px 10px;border-radius:8px;background:#fbe0dc;border:1.5px solid #c43d2d;color:#7a1c12;font-size:0.82rem;font-weight:600;">${errorMsg}</p>` : ''}

          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:16px;flex-wrap:wrap;">
            <a href="https://dashboard.sarvam.ai" target="_blank" rel="noopener noreferrer" style="font-size:0.8rem;color:#16283c;font-weight:700;">Get a key at dashboard.sarvam.ai ↗</a>
            <button type="button" class="sve-btn sve-btn--vermilion" id="byok-submit" ${busy ? 'disabled' : ''}>
              ${busy ? 'Verifying with Sarvam…' : 'Verify & Board Express →'}
            </button>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#byok-close')?.addEventListener('click', () => {
      container.innerHTML = '';
      opts.onClose?.();
    });

    container.querySelector('#byok-clear')?.addEventListener('click', () => {
      clearStoredApiKey();
      errorMsg = 'Key removed. Paste a new Sarvam API key to run live calls.';
      draw();
      opts.onValidated(null);
    });

    const inputEl = container.querySelector<HTMLInputElement>('#byok-input');
    const remEl = container.querySelector<HTMLInputElement>('#byok-remember');
    const submitBtn = container.querySelector<HTMLButtonElement>('#byok-submit');

    const doVerify = async () => {
      const candidate = (inputEl?.value ?? '').replace(/^["']|["']$/g, '').trim();
      if (!candidate || candidate.length < 12) {
        errorMsg = 'Please paste a valid Sarvam API key first.';
        draw();
        return;
      }
      busy = true;
      errorMsg = '';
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
          errorMsg = j?.error || `Verification failed (HTTP ${res.status}).`;
          draw();
          return;
        }
        setStoredApiKey(candidate, !!remEl?.checked);
        container.innerHTML = '';
        opts.onValidated(candidate);
      } catch {
        busy = false;
        errorMsg = 'Could not reach the server to verify your key. Please retry.';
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
}
