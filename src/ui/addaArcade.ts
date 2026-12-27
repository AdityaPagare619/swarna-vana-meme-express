/**
 * Train Adda Games Arcade — FightKaro-energy desi humor (ZERO politics!),
 * starring ALL 12 Pan-India Meme Legends with real sliced PNG portraits,
 * 2-round comedy showdowns, literal word-by-word X-Ray, golden SUPER MOVE
 * banners, plus Train Antakshari, Meme Dub, Sanskari Meter, Tongue-Twisters,
 * and Gemini AI Studio BGM prompts!
 */

import type { RoutePack } from '../../shared/contracts';
import type { ScriptLangCode } from '../content/aksharaData';
import {
  MEME_LEGENDS,
  memeLegendById,
  type MemeBattleChoice,
  type MemeLegendDef,
} from '../content/memeCast';
import { buildTrainAddaPack, GEMINI_MUSIC_PROMPTS } from '../content/trainGames';
import { verifyGlossAlignment } from '../game/phraseLadder';
import './styles/khidki-adda.css';

export type AddaTab = 'meme-battle' | 'antakshari' | 'memes' | 'sanskari' | 'twisters' | 'music';

export interface AddaArcadeOptions {
  route: RoutePack;
  initialTab?: AddaTab;
  initialMemeId?: string;
  onSpeak?: (text: string, npcName?: string, lang?: ScriptLangCode) => Promise<void> | void;
  onCheer?: (kind: 'cheer' | 'laugh' | 'snap') => void;
  onAwardXp?: (xp: number, label: string) => void;
  onOpenAkshara?: (word: string, scriptKey?: string) => void;
  onMemeVictory?: (meme: MemeLegendDef) => void;
  onClose: () => void;
}

export interface AddaArcadeHandle {
  close: () => void;
  setTab: (tab: AddaTab) => void;
}

const ROSTER_SHORT_LABELS: Record<string, string> = {
  meme_binod: 'Binod',
  meme_babubhaiya: 'Babu Bhaiya',
  meme_landkarade: 'Land Kara De',
  meme_jalebifafda: 'Jalebi-Fafda',
  meme_addadada: 'Adda Dada',
  meme_systumm: 'Systumm',
  meme_nesamani: 'Nesamani',
  meme_brahmi: 'Brahmi',
  meme_munduhero: 'Mundu Hero',
  meme_peakblr: 'Peak Blr',
  meme_bihu: 'Bihu',
  meme_chicha: 'Chicha',
};

function esc(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderMemePortrait(meme: MemeLegendDef, size: 'roster' | 'hero'): string {
  const cls = size === 'hero' ? 'sve-meme-portrait sve-meme-portrait--hero' : 'sve-meme-portrait';
  return `
    <span class="${cls}">
      <span class="sve-meme-fallback" aria-hidden="true">${esc(meme.badgeIcon)}</span>
      <img class="sve-meme-img" src="/sprites/${esc(meme.sprite)}.png" alt="${esc(meme.name)}" loading="${size === 'hero' ? 'eager' : 'lazy'}" />
    </span>`;
}

export function renderAddaArcade(
  container: HTMLElement,
  opts: AddaArcadeOptions,
): AddaArcadeHandle {
  const pack = buildTrainAddaPack(opts.route);
  const initialMeme = opts.initialMemeId ? memeLegendById(opts.initialMemeId) : undefined;
  let tab: AddaTab = opts.initialTab ?? 'meme-battle';

  // Meme Battle state (headliner!)
  let activeMemeIdx = initialMeme
    ? Math.max(0, MEME_LEGENDS.findIndex((m) => m.id === initialMeme.id))
    : 0;
  let memeRoundIdx = 0;
  let memeChoicePicked: 'correct' | 'wrong' | null = null;
  let memeRoundWins = 0;
  let memeShowKo = false;
  let memeBannerText = '';
  const defeatedMemeIds = new Set<string>();
  const awardedRoundKeys = new Set<string>();

  // Classic Adda tabs state
  let antIdx = 0;
  let antPicked: string | null = null;
  let memeIdx = 0;
  let memePicked: string | null = null;
  let skIdx = 0;
  let skPicked: string | null = null;
  let superFlash = '';
  let twisterWon = false;
  let copiedIdx = -1;
  let destroyed = false;

  function selectMeme(idx: number): void {
    const len = MEME_LEGENDS.length;
    activeMemeIdx = ((idx % len) + len) % len;
    memeRoundIdx = 0;
    memeChoicePicked = null;
    memeRoundWins = 0;
    memeShowKo = false;
    memeBannerText = '';
  }

  function speak(text: string, npcName: string, lang?: ScriptLangCode): void {
    const clean = text.trim();
    if (!clean) return;
    void opts.onSpeak?.(clean, npcName, lang);
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  };
  window.addEventListener('keydown', onKeyDown, true);

  function close(): void {
    if (destroyed) return;
    destroyed = true;
    window.removeEventListener('keydown', onKeyDown, true);
    container.innerHTML = '';
    opts.onClose();
  }

  function renderMemeBattle(): string {
    const m = MEME_LEGENDS[activeMemeIdx % MEME_LEGENDS.length];
    const round = m.battleRounds[memeRoundIdx % m.battleRounds.length];
    const isBeaten = defeatedMemeIds.has(m.id);

    // Deterministically swap choice order so winner isn't always first!
    const swap = (activeMemeIdx + memeRoundIdx) % 2 === 1;
    const orderedChoices: Array<{ key: 'correct' | 'wrong'; choice: MemeBattleChoice }> = swap
      ? [
          { key: 'wrong', choice: round.wrong },
          { key: 'correct', choice: round.correct },
        ]
      : [
          { key: 'correct', choice: round.correct },
          { key: 'wrong', choice: round.wrong },
        ];

    return `
      <div class="sve-meme-wrap">
        <div class="sve-meme-roster" role="group" aria-label="Choose a Regional Meme Legend">
          ${MEME_LEGENDS.map((item, idx) => {
            const label = ROSTER_SHORT_LABELS[item.id] ?? item.name;
            const active = idx === activeMemeIdx;
            const won = defeatedMemeIds.has(item.id);
            return `
              <button type="button" class="sve-meme-roster-btn${active ? ' is-active' : ''}${won ? ' is-beaten' : ''}" data-meme-select="${idx}" title="${esc(item.name)} — ${esc(item.region)}">
                ${renderMemePortrait(item, 'roster')}
                <span class="sve-meme-roster-label">${esc(label)}</span>
                <span class="sve-meme-roster-coach">${esc(item.coach)}</span>
                ${won ? `<span class="sve-meme-check" aria-label="Won">✓</span>` : ''}
              </button>`;
          }).join('')}
        </div>

        <div class="sve-meme-arena">
          <div class="sve-adda-kicker sve-meme-kicker">
            <span>⚔️ ${esc(m.region.toUpperCase())} · COACH ${esc(m.coach)} · ${esc(m.memeTitle.toUpperCase())}</span>
            <span class="sve-meme-badge-pill">${esc(m.badgeIcon)} ${esc(m.badgeTitle)}${isBeaten ? ' · CLEARED' : ''}</span>
          </div>

          <div class="sve-meme-vs-row">
            <div class="sve-meme-fighter">
              ${renderMemePortrait(m, 'hero')}
              <div class="sve-meme-fighter-info">
                <h3>${esc(m.name)}</h3>
                <div class="sve-indic sve-meme-catchphrase">${esc(m.catchphraseNative)}</div>
                <div class="sve-adda-rom">${esc(m.catchphrasePhonetic)}</div>
                <div class="sve-adda-gloss">“${esc(m.catchphraseGloss)}”</div>
                <div class="sve-adda-actions">
                  <button type="button" class="sve-btn sve-btn--brass sve-btn--sm" data-adda-speak="${esc(m.catchphraseNative)}" data-adda-npc="${esc(m.name)}" data-adda-lang="${esc(m.lang)}">🔊 Hear Voice</button>
                  <button type="button" class="sve-btn sve-btn--sm" data-adda-akshara="${esc(m.catchphraseNative)}" data-adda-script="${esc(m.scriptRouteKey)}">क→A Decode</button>
                </div>
              </div>
            </div>
            <div class="sve-meme-vs-badge" aria-hidden="true">VS</div>
            <div class="sve-meme-player-chip">
              <span class="sve-meme-player-emoji" aria-hidden="true">🎒</span>
              <strong>AMIT</strong>
              <small>${memeRoundWins}/${m.battleRounds.length} RDs</small>
            </div>
          </div>

          ${verifyGlossAlignment({
            native: m.catchphraseNative,
            gist: m.catchphraseGloss,
            phonetic: m.catchphrasePhonetic,
            chunks: m.wordByWord.map((w) => ({ token: w.native, phonetic: w.roman, meaning: w.literal })),
          }).aligned ? `
          <div class="sve-meme-xray">
            <span class="sve-meme-xray-label">🔬 WORD-BY-WORD X-RAY <small>(tap any word to hear)</small></span>
            <div class="sve-meme-xray-row">
              ${m.wordByWord
                .map(
                  (w) => `
                  <button type="button" class="sve-meme-xray-word" data-adda-speak="${esc(w.native)}" data-adda-npc="${esc(m.name)}" data-adda-lang="${esc(m.lang)}" title="${esc(w.roman)} = ${esc(w.literal)}">
                    <strong class="sve-indic">${esc(w.native)}</strong>
                    <span class="sve-meme-xray-rom">${esc(w.roman)}</span>
                    <small>${esc(w.literal)}</small>
                  </button>`,
                )
                .join('')}
            </div>
          </div>` : `
          <div class="sve-meme-xray">
            <span class="sve-meme-xray-label">🔬 WORD-BY-WORD X-RAY</span>
            <div class="sve-adda-gloss">Word-by-word for this line isn't checked yet, so we won't guess it — the whole-line meaning above is the honest one.</div>
          </div>`}

          ${memeShowKo ? `
            <div class="sve-meme-ko-card">
              <div class="sve-meme-super is-ko">🏆 CHAMPION KO · ${esc(m.signatureSuperMove)}</div>
              <p>${esc(m.gossipSeed)}</p>
              <div class="sve-meme-ko-badges">
                <span class="sve-meme-badge-pill is-gold">${esc(m.badgeIcon)} Badge Unlocked: ${esc(m.badgeTitle)}</span>
                <span class="sve-meme-badge-pill">Cleared: ${defeatedMemeIds.size}/${MEME_LEGENDS.length} Legends</span>
              </div>
              <div class="sve-adda-actions" style="justify-content:center;">
                <button type="button" class="sve-btn sve-btn--brass sve-btn--sm" id="meme-next-champion">Next Champion →</button>
                <button type="button" class="sve-btn sve-btn--sm" id="meme-replay-match">↻ Replay ${esc(m.name)}</button>
                <button type="button" class="sve-btn sve-btn--sm" data-adda-akshara="${esc(m.catchphraseNative)}" data-adda-script="${esc(m.scriptRouteKey)}">क→A Decode with Vanu</button>
              </div>
            </div>
          ` : `
            <div class="sve-meme-round-box">
              <div class="sve-meme-round-head">
                <span class="sve-adda-kicker">ROUND ${memeRoundIdx + 1}/${m.battleRounds.length} · ${esc(round.fighterTag)}</span>
                <span class="sve-meme-lang-chip">${esc(m.lang)} · Zero Politics Comedy</span>
              </div>
              <p class="sve-meme-setup">${esc(round.setupEn)}</p>

              <div class="sve-adda-opts">
                ${orderedChoices
                  .map(({ key, choice }) => {
                    let cls = 'sve-adda-opt sve-meme-opt';
                    if (memeChoicePicked !== null) {
                      if (key === 'correct') cls += ' is-win';
                      else if (key === memeChoicePicked) cls += ' is-miss';
                    }
                    return `
                      <div class="sve-meme-opt-wrap">
                        <button type="button" class="${cls}" data-meme-battle-pick="${key}" ${memeChoicePicked !== null ? 'disabled' : ''}>
                          <strong class="sve-indic">${esc(choice.native)}</strong>
                          <span>${esc(choice.phonetic)}</span>
                          <small>${esc(choice.gloss)}</small>
                        </button>
                        <button type="button" class="sve-meme-opt-hear" data-adda-speak="${esc(choice.native)}" data-adda-npc="${esc(m.name)}" data-adda-lang="${esc(m.lang)}" title="Preview pronunciation">🔊</button>
                      </div>`;
                  })
                  .join('')}
              </div>

              ${memeChoicePicked !== null ? `
                <div class="sve-adda-result">
                  <div class="sve-meme-super${memeChoicePicked === 'correct' ? '' : ' is-miss'}">
                    ${memeChoicePicked === 'correct' ? '⚡ ' : '😂 '}${esc(memeBannerText)}
                  </div>
                  <div class="sve-adda-actions" style="margin-top:0;">
                    ${memeChoicePicked === 'wrong' ? `<button type="button" class="sve-btn sve-btn--sm" id="meme-retry-round">↺ Retry Round</button>` : ''}
                    <button type="button" class="sve-btn sve-btn--brass sve-btn--sm" id="meme-next-round">
                      ${memeRoundIdx + 1 < m.battleRounds.length ? 'Round 2/2 →' : 'Claim KO Banner 🏆'}
                    </button>
                  </div>
                </div>
              ` : ''}
            </div>
          `}
        </div>
      </div>
    `;
  }

  function renderAntakshari(): string {
    const step = pack.antakshari[antIdx % pack.antakshari.length];
    return `
      <div class="sve-adda-card">
        <div class="sve-adda-kicker">🎵 TRAIN ANTAKSHARI · ROUND ${step.round}/${pack.antakshari.length} · ${esc(step.npcName)}</div>
        <div class="sve-adda-stage">
          <div class="sve-indic sve-adda-line">${esc(step.lineNative)}</div>
          <div class="sve-adda-rom">${esc(step.linePhonetic)}</div>
          <div class="sve-adda-gloss">“${esc(step.lineGloss)}”</div>
          <div class="sve-adda-cue">Next line starts with sound: <strong class="sve-indic">${esc(step.chainCue)}</strong></div>
          <div class="sve-adda-actions">
            <button type="button" class="sve-btn sve-btn--sm" data-adda-speak="${esc(step.lineNative)}" data-adda-npc="${esc(step.npcName)}">🔊 Hear Verse</button>
            <button type="button" class="sve-btn sve-btn--sm" data-adda-akshara="${esc(step.lineNative)}">क→A Decode</button>
          </div>
        </div>

        <div class="sve-adda-opts">
          ${step.options
            .map((o) => {
              let cls = 'sve-adda-opt';
              if (antPicked !== null) {
                if (o.isMatch) cls += ' is-win';
                else if (o.id === antPicked) cls += ' is-miss';
              }
              return `
                <button type="button" class="${cls}" data-ant-pick="${esc(o.id)}">
                  <strong class="sve-indic">${esc(o.native)}</strong>
                  <span>${esc(o.phonetic)}</span>
                  <small>${esc(o.gloss)}</small>
                </button>`;
            })
            .join('')}
        </div>

        ${antPicked ? `
          <div class="sve-adda-result">
            <div class="sve-adda-banner">${esc(superFlash)}</div>
            <button type="button" class="sve-btn sve-btn--brass sve-btn--sm" id="adda-ant-next">
              ${antIdx + 1 < pack.antakshari.length ? 'Next Verse →' : 'Replay Round ↻'}
            </button>
          </div>
        ` : ''}
      </div>
    `;
  }

  function renderMemeDubs(): string {
    const m = pack.memeDubs[memeIdx % pack.memeDubs.length];
    return `
      <div class="sve-adda-card sve-adda-card--meme">
        <div class="sve-adda-kicker">🔥 ${esc(m.muddaTag)} · ${esc(m.fighterTag)}</div>
        <div class="sve-adda-stage">
          <div class="sve-adda-vs">
            <span class="sve-adda-emoji" aria-hidden="true">${m.emoji}</span>
            <div>
              <h3>${esc(m.title)}</h3>
              <p>${esc(m.setupEn)}</p>
            </div>
          </div>
        </div>

        <div class="sve-adda-opts">
          ${m.options
            .map((o) => {
              let cls = 'sve-adda-opt';
              if (memePicked !== null) {
                if (o.isWinner) cls += ' is-win';
                else if (o.id === memePicked) cls += ' is-miss';
              }
              return `
                <button type="button" class="${cls}" data-meme-pick="${esc(o.id)}">
                  <strong class="sve-indic">${esc(o.native)}</strong>
                  <span>${esc(o.phonetic)}</span>
                  <small>${esc(o.gloss)}</small>
                </button>`;
            })
            .join('')}
        </div>

        ${memePicked ? `
          <div class="sve-adda-result">
            <div class="sve-adda-banner">${esc(superFlash)}</div>
            <button type="button" class="sve-btn sve-btn--brass sve-btn--sm" id="adda-meme-next">
              Next Mudda (${(memeIdx % pack.memeDubs.length) + 1}/${pack.memeDubs.length}) →
            </button>
          </div>
        ` : ''}
      </div>
    `;
  }

  function renderSanskari(): string {
    const s = pack.sanskari[skIdx % pack.sanskari.length];
    return `
      <div class="sve-adda-card">
        <div class="sve-adda-kicker">🙏 SANSKARI METER · ${esc(s.npcName.toUpperCase())}</div>
        <div class="sve-adda-stage">
          <div class="sve-adda-vs">
            <span class="sve-adda-emoji" aria-hidden="true">${s.npcEmoji}</span>
            <div>
              <h3>${esc(s.npcName)}</h3>
              <p>${esc(s.situationEn)}</p>
            </div>
          </div>
        </div>
        <div class="sve-adda-opts">
          ${s.options
            .map((o) => {
              let cls = 'sve-adda-opt';
              if (skPicked !== null) {
                if (o.isRespectfulFit) cls += ' is-win';
                else if (o.id === skPicked) cls += ' is-miss';
              }
              return `
                <button type="button" class="${cls}" data-sk-pick="${esc(o.id)}">
                  <strong class="sve-indic">${esc(o.native)}</strong>
                  <span>${esc(o.phonetic)}</span>
                  <small>${esc(o.gloss)}</small>
                </button>`;
            })
            .join('')}
        </div>
        ${skPicked ? `
          <div class="sve-adda-result">
            <div class="sve-adda-banner">${esc(superFlash)}</div>
            <button type="button" class="sve-btn sve-btn--brass sve-btn--sm" id="adda-sk-next">Next Elder →</button>
          </div>
        ` : ''}
      </div>
    `;
  }

  function renderTwisters(): string {
    const tw = pack.twisters[0];
    return `
      <div class="sve-adda-card">
        <div class="sve-adda-kicker">👅 TONGUE-TWISTER CHAI DARE · ${esc(tw.title.toUpperCase())}</div>
        <div class="sve-adda-stage">
          <div class="sve-indic sve-adda-line">${esc(tw.native)}</div>
          <div class="sve-adda-rom">${esc(tw.phonetic)}</div>
          <div class="sve-adda-gloss">“${esc(tw.meaning)}”</div>
          <p class="sve-adda-warn">⚠️ ${esc(tw.slipWarning)}</p>
          <div class="sve-adda-actions">
            <button type="button" class="sve-btn sve-btn--brass sve-btn--sm" data-adda-speak="${esc(tw.native)}" data-adda-npc="Card Squad">🔊 Hear Speed-Breaker</button>
            <button type="button" class="sve-btn sve-btn--sm" data-adda-akshara="${esc(tw.native)}">क→A Split Letters</button>
            <button type="button" class="sve-btn sve-btn--vermilion sve-btn--sm" id="adda-tw-win">I Said It Clean! 🎉</button>
          </div>
        </div>
        ${twisterWon ? `
          <div class="sve-adda-result">
            <div class="sve-meme-super">🎉 ${esc(tw.superWin)}</div>
          </div>
        ` : ''}
      </div>
    `;
  }

  function renderMusicPrompts(): string {
    return `
      <div class="sve-adda-card">
        <div class="sve-adda-kicker">🎼 GEMINI AI STUDIO / LYRIA — ROYALTY-FREE BGM PROMPTS</div>
        <p style="margin:0 0 10px;font-size:0.84rem;color:#4a3b2c;">
          Copy any prompt straight into Gemini AI Studio (Lyria / MusicFX) to generate loopable, <strong>zero-copyright instrumental tracks</strong> for each bogie.
        </p>
        <div class="sve-bgm-list">
          ${GEMINI_MUSIC_PROMPTS.map(
            (p, idx) => `
              <div class="sve-bgm-item">
                <div class="sve-bgm-head">
                  <strong>${esc(p.label)}</strong>
                  <span>${esc(p.mood)}</span>
                  <button type="button" class="sve-btn sve-btn--sm" data-copy-bgm="${idx}">
                    ${copiedIdx === idx ? '✓ Copied!' : '📋 Copy'}
                  </button>
                </div>
                <p class="sve-bgm-prompt">${esc(p.prompt)}</p>
              </div>`,
          ).join('')}
        </div>
      </div>
    `;
  }

  function wirePortraitFallbacks(): void {
    container.querySelectorAll<HTMLImageElement>('.sve-meme-img').forEach((img) => {
      const showLoaded = () => img.classList.add('is-loaded');
      const showFallback = () => img.classList.add('is-broken');
      if (img.complete) {
        if (img.naturalWidth > 0) showLoaded();
        else showFallback();
      } else {
        img.addEventListener('load', showLoaded, { once: true });
        img.addEventListener('error', showFallback, { once: true });
      }
    });
  }

  function render(): void {
    if (destroyed) return;
    container.innerHTML = `
      <div class="sve-modal-backdrop" role="dialog" aria-modal="true" aria-label="Train Adda Games Arcade">
        <div class="sve-modal sve-adda-modal sve-adda-ticket">
          <header class="sve-ak-header">
            <div class="sve-ak-brand">
              <span class="sve-ak-mascot" aria-hidden="true">🎪</span>
              <div>
                <h2 class="sve-ak-title">Train Adda Arcade</h2>
                <p class="sve-ak-sub">12 Meme Legends · Antakshari · Sanskari Meter · Zero Politics, 100% Fun</p>
              </div>
            </div>
            <span class="sve-adda-stub" aria-hidden="true">ADMIT ONE<br />12904 · D1</span>
            <button type="button" class="sve-btn sve-btn--sm" id="adda-close" aria-label="Close">✕</button>
          </header>

          <nav class="sve-ak-tabs" role="tablist">
            <button type="button" class="sve-ak-tab${tab === 'meme-battle' ? ' is-active' : ''}" data-adda-tab="meme-battle">⚔️ Meme Battle</button>
            <button type="button" class="sve-ak-tab${tab === 'antakshari' ? ' is-active' : ''}" data-adda-tab="antakshari">🎵 Antakshari</button>
            <button type="button" class="sve-ak-tab${tab === 'memes' ? ' is-active' : ''}" data-adda-tab="memes">🔥 Meme Dub</button>
            <button type="button" class="sve-ak-tab${tab === 'sanskari' ? ' is-active' : ''}" data-adda-tab="sanskari">🙏 Sanskari</button>
            <button type="button" class="sve-ak-tab${tab === 'twisters' ? ' is-active' : ''}" data-adda-tab="twisters">👅 Twisters</button>
            <button type="button" class="sve-ak-tab${tab === 'music' ? ' is-active' : ''}" data-adda-tab="music">🎼 BGM Prompts</button>
          </nav>

          <div class="sve-ak-body">
            ${tab === 'meme-battle' ? renderMemeBattle()
              : tab === 'antakshari' ? renderAntakshari()
                : tab === 'memes' ? renderMemeDubs()
                  : tab === 'sanskari' ? renderSanskari()
                    : tab === 'twisters' ? renderTwisters()
                      : renderMusicPrompts()}
          </div>
        </div>
      </div>
    `;

    wirePortraitFallbacks();

    container.querySelector('#adda-close')?.addEventListener('click', close);
    container.querySelector('.sve-modal-backdrop')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) close();
    });

    container.querySelectorAll<HTMLButtonElement>('[data-adda-tab]').forEach((b) => {
      b.onclick = () => {
        tab = b.dataset.addaTab as AddaTab;
        render();
      };
    });

    container.querySelectorAll<HTMLButtonElement>('[data-adda-speak]').forEach((b) => {
      b.onclick = (e) => {
        e.stopPropagation();
        const lang = b.dataset.addaLang as ScriptLangCode | undefined;
        speak(b.dataset.addaSpeak ?? '', b.dataset.addaNpc ?? 'Card Squad', lang);
      };
    });

    container.querySelectorAll<HTMLButtonElement>('[data-adda-akshara]').forEach((b) => {
      b.onclick = () => {
        const word = b.dataset.addaAkshara ?? '';
        const scriptKey = b.dataset.addaScript;
        close();
        opts.onOpenAkshara?.(word, scriptKey);
      };
    });

    // Meme Battle wiring
    container.querySelectorAll<HTMLButtonElement>('[data-meme-select]').forEach((b) => {
      b.onclick = () => {
        selectMeme(Number(b.dataset.memeSelect));
        render();
      };
    });

    container.querySelectorAll<HTMLButtonElement>('[data-meme-battle-pick]').forEach((b) => {
      b.onclick = () => {
        if (memeChoicePicked !== null) return;
        const m = MEME_LEGENDS[activeMemeIdx % MEME_LEGENDS.length];
        const round = m.battleRounds[memeRoundIdx % m.battleRounds.length];
        const pick = b.dataset.memeBattlePick as 'correct' | 'wrong';
        const chosen = pick === 'correct' ? round.correct : round.wrong;
        memeChoicePicked = pick;
        memeBannerText = chosen.superMove;
        speak(chosen.native, m.name, m.lang);

        if (pick === 'correct') {
          memeRoundWins++;
          const rdKey = `${m.id}:${memeRoundIdx}`;
          if (!awardedRoundKeys.has(rdKey)) {
            awardedRoundKeys.add(rdKey);
            opts.onAwardXp?.(35, `${m.name} Rd ${memeRoundIdx + 1}!`);
          }
          opts.onCheer?.(memeRoundIdx + 1 >= m.battleRounds.length ? 'snap' : 'cheer');
        } else {
          opts.onCheer?.('laugh');
        }
        render();
      };
    });

    container.querySelector('#meme-retry-round')?.addEventListener('click', () => {
      memeChoicePicked = null;
      memeBannerText = '';
      render();
    });

    container.querySelector('#meme-next-round')?.addEventListener('click', () => {
      const m = MEME_LEGENDS[activeMemeIdx % MEME_LEGENDS.length];
      if (memeRoundIdx + 1 < m.battleRounds.length) {
        memeRoundIdx++;
        memeChoicePicked = null;
        memeBannerText = '';
      } else {
        const firstWin = !defeatedMemeIds.has(m.id);
        defeatedMemeIds.add(m.id);
        memeShowKo = true;
        if (firstWin) {
          opts.onAwardXp?.(50, `${m.badgeIcon} ${m.badgeTitle}!`);
          opts.onCheer?.('snap');
          opts.onMemeVictory?.(m);
        }
      }
      render();
    });

    container.querySelector('#meme-next-champion')?.addEventListener('click', () => {
      selectMeme(activeMemeIdx + 1);
      render();
    });
    container.querySelector('#meme-replay-match')?.addEventListener('click', () => {
      selectMeme(activeMemeIdx);
      render();
    });

    // Antakshari wiring
    container.querySelectorAll<HTMLButtonElement>('[data-ant-pick]').forEach((b) => {
      b.onclick = () => {
        if (antPicked) return;
        const step = pack.antakshari[antIdx % pack.antakshari.length];
        const chosen = step.options.find((o) => o.id === b.dataset.antPick);
        if (!chosen) return;
        antPicked = chosen.id;
        superFlash = chosen.superBanner;
        speak(chosen.native, step.npcName);
        if (chosen.isMatch) {
          opts.onCheer?.('cheer');
          opts.onAwardXp?.(35, 'Antakshari Chain!');
        } else {
          opts.onCheer?.('laugh');
        }
        render();
      };
    });
    container.querySelector('#adda-ant-next')?.addEventListener('click', () => {
      antPicked = null;
      antIdx = (antIdx + 1) % pack.antakshari.length;
      render();
    });

    // Meme Dub wiring
    container.querySelectorAll<HTMLButtonElement>('[data-meme-pick]').forEach((b) => {
      b.onclick = () => {
        if (memePicked) return;
        const m = pack.memeDubs[memeIdx % pack.memeDubs.length];
        const chosen = m.options.find((o) => o.id === b.dataset.memePick);
        if (!chosen) return;
        memePicked = chosen.id;
        superFlash = chosen.superMove;
        speak(chosen.native, 'Tolly Buff');
        if (chosen.isWinner) {
          opts.onCheer?.('snap');
          opts.onAwardXp?.(40, `Desi Meme KO: ${m.title}!`);
        } else {
          opts.onCheer?.('laugh');
        }
        render();
      };
    });
    container.querySelector('#adda-meme-next')?.addEventListener('click', () => {
      memePicked = null;
      memeIdx = (memeIdx + 1) % pack.memeDubs.length;
      render();
    });

    // Sanskari wiring
    container.querySelectorAll<HTMLButtonElement>('[data-sk-pick]').forEach((b) => {
      b.onclick = () => {
        if (skPicked) return;
        const s = pack.sanskari[skIdx % pack.sanskari.length];
        const chosen = s.options.find((o) => o.id === b.dataset.skPick);
        if (!chosen) return;
        skPicked = chosen.id;
        superFlash = chosen.verdictEn;
        speak(chosen.native, s.npcName);
        if (chosen.isRespectfulFit) {
          opts.onCheer?.('cheer');
          opts.onAwardXp?.(30, 'Sanskari Respect!');
        } else {
          opts.onCheer?.('laugh');
        }
        render();
      };
    });
    container.querySelector('#adda-sk-next')?.addEventListener('click', () => {
      skPicked = null;
      skIdx = (skIdx + 1) % pack.sanskari.length;
      render();
    });

    // Twisters wiring
    container.querySelector('#adda-tw-win')?.addEventListener('click', () => {
      if (!twisterWon) {
        opts.onCheer?.('cheer');
        opts.onAwardXp?.(40, 'Tongue-Twister Mastered!');
      }
      twisterWon = true;
      superFlash = pack.twisters[0].superWin;
      render();
    });

    // BGM prompts wiring
    container.querySelectorAll<HTMLButtonElement>('[data-copy-bgm]').forEach((b) => {
      b.onclick = () => {
        const idx = Number(b.dataset.copyBgm);
        const item = GEMINI_MUSIC_PROMPTS[idx];
        if (!item) return;
        void navigator.clipboard?.writeText(item.prompt).catch(() => {});
        copiedIdx = idx;
        render();
        window.setTimeout(() => {
          if (!destroyed && copiedIdx === idx) {
            copiedIdx = -1;
            render();
          }
        }, 1800);
      };
    });
  }

  render();

  return {
    close,
    setTab: (next: AddaTab) => {
      tab = next;
      render();
    },
  };
}
