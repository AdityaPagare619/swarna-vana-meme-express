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
import {
  buildTrainAddaPack,
  GEMINI_MUSIC_PROMPTS,
  type TongueTwisterCard,
} from '../content/trainGames';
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

/* Wave-2 polish helpers — everything parameterised from existing pack/route
   data (language, bogie/coach, NPC, accent); no route-specific hardcoding. */

/** NPC portrait sprites keyed by existing pack round ids (emoji fallback). */
const NPC_SPRITES: Record<string, string> = {
  'sk-ajji': 'ajji_seated',
  'sk-tte': 'tte_stand',
  'meme-window': 'uncle_negotiator',
  'meme-viva': 'charging_raja',
  'meme-cricket': 'cricketer_kid',
};

function npcPortrait(roundId: string, emoji: string, name: string, cls: string): string {
  const sprite = NPC_SPRITES[roundId];
  return `
    <span class="${cls}">
      <span class="sve-adda-npc-fallback" aria-hidden="true">${esc(emoji)}</span>
      ${sprite ? `<img src="/sprites/${esc(sprite)}.png" alt="${esc(name)}" loading="lazy" onerror="this.remove()" />` : ''}
    </span>`;
}

/** Qualitative Sanskari verdict — the pack only says respectful-fit or
 *  not, so the gauge shows a needle position + word label, never an
 *  invented numeric score. */
export type SanskariVerdict = 'awaiting' | 'respectful' | 'adda';

const SANSKARI_LABELS: Record<SanskariVerdict, { plate: string; aria: string; deg: number }> = {
  awaiting: { plate: 'PICK A LINE', aria: 'awaiting your line', deg: -24 },
  respectful: { plate: 'FULL SANSKARI', aria: 'full sanskari, respectful line picked', deg: 62 },
  adda: { plate: 'ADDA MODE', aria: 'adda mode, not the respectful line', deg: -58 },
};

/** Brass semicircular Sanskari gauge; needle + word label only. */
function sanskariGauge(verdict: SanskariVerdict): string {
  const { plate, aria, deg } = SANSKARI_LABELS[verdict];
  const idleDeg = SANSKARI_LABELS.awaiting.deg;
  const picked = verdict !== 'awaiting';
  const arc = 'M22 100 A78 78 0 0 1 178 100';
  const len = 245; // π·78
  const seg = (from: number, to: number, color: string) =>
    `<path d="${arc}" fill="none" stroke="${color}" stroke-width="19" stroke-dasharray="${((to - from) * len).toFixed(1)} ${len}" stroke-dashoffset="${(-from * len).toFixed(1)}" />`;
  const ticks = [0, 0.25, 0.5, 0.75, 1]
    .map((t) => {
      const a = Math.PI * (1 - t);
      const x1 = 100 + 58 * Math.cos(a);
      const y1 = 100 - 58 * Math.sin(a);
      const x2 = 100 + 66 * Math.cos(a);
      const y2 = 100 - 66 * Math.sin(a);
      return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#7d5514" stroke-width="2" />`;
    })
    .join('');
  return `
    <div class="sve-sk-gauge" role="img" aria-label="Sanskari meter: ${aria}">
      <svg viewBox="0 0 200 112" aria-hidden="true">
        <path d="${arc}" fill="none" stroke="#c9973f" stroke-width="31" />
        <path d="${arc}" fill="none" stroke="#7d5514" stroke-width="33" stroke-dasharray="2 ${len}" opacity="0.35" />
        ${seg(0.01, 0.37, '#c93e16')}
        ${seg(0.39, 0.71, '#14635e')}
        ${seg(0.73, 0.99, '#e0aa35')}
        <path d="M42 100 A58 58 0 0 1 158 100 Z" fill="#fdf8ec" stroke="#c9973f" stroke-width="1.5" />
        ${ticks}
        <g class="sve-sk-needle${picked ? ' is-live' : ''}" style="--needle-deg:${deg}deg;--needle-from:${idleDeg}deg">
          <polygon points="100,34 105,100 95,100" fill="#7d5514" />
          <polygon points="100,34 102.5,100 97.5,100" fill="#f3ce72" />
        </g>
        <circle cx="100" cy="100" r="11" fill="#c9973f" stroke="#7d5514" stroke-width="2.5" />
        <circle cx="100" cy="100" r="4" fill="#fdf8ec" />
      </svg>
      <img class="sve-sk-gauge-lotus" src="/images/ui/seal-lotus.webp" alt="" loading="lazy" onerror="this.remove()" />
      <span class="sve-sk-gauge-plate">SANSKARI METER · ${plate}</span>
    </div>`;
}

export interface TwisterPair {
  want: string;
  slip: string;
  wantEmoji?: string;
  slipEmoji?: string;
}

function normWord(w: string): string {
  return w.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
}

/** Matching key tolerant of the pack's romanisation wobble (vowel length
 *  and aspiration differ between title and phonetic line) while keeping
 *  real consonant contrasts apart. */
function phoneticKey(w: string): string {
  let k = normWord(w).replace(/aa/g, 'a').replace(/ee/g, 'e').replace(/oo/g, 'u');
  let prev = '';
  while (prev !== k) {
    prev = k;
    k = k.replace(/([bcdfgjkpst])h/g, '$1');
  }
  return k;
}

/** Emoji for the things named in the meaning line, split at its "not".
 *  Keyword lexicon only; assignment comes from the data. */
const MEANING_EMOJI: ReadonlyArray<readonly [string, string]> = [
  ['coffee', '☕'],
  ['cat', '🐱'],
  ['tea', '🍵'],
  ['key', '🔑'],
  ['milk', '🥛'],
  ['snake', '🐍'],
  ['tiger', '🐯'],
  ['umbrella', '☂️'],
  ['rope', '🪢'],
  ['lassi', '🥛'],
];

function meaningEmoji(meaning: string): { wantEmoji?: string; slipEmoji?: string } {
  const lower = ` ${meaning.toLowerCase()} `;
  const notAt = lower.search(/\bnot\b/);
  if (notAt < 0) return {}; // no want/slip contrast stated — no emoji guess
  const find = (part: string) =>
    MEANING_EMOJI.filter(([word]) => new RegExp(`\\b${word}\\b`).test(part))
      .sort((a, b) => part.indexOf(a[0]) - part.indexOf(b[0]))[0]?.[1];
  const wantEmoji = find(lower.slice(0, notAt));
  const slipEmoji = find(lower.slice(notAt));
  return wantEmoji && slipEmoji ? { wantEmoji, slipEmoji } : {};
}

/**
 * Minimal pair derived from the twister's own data fields: the "X vs Y"
 * title, validated so both words actually occur in the phonetic line.
 * Cards whose title pair is absent from the line (or has no "vs" pair)
 * return null — the UI then shows the slip warning alone, with no
 * invented chips or split visual.
 */
export function deriveTwisterPair(tw: TongueTwisterCard): TwisterPair | null {
  const m = tw.title.match(/^(\S+)\s+vs\s+(\S+)/i);
  if (!m) return null;
  const want = m[1].replace(/[^\p{L}\p{M}-]/gu, '');
  const slip = m[2].replace(/[^\p{L}\p{M}-]/gu, '');
  if (!want || !slip || phoneticKey(want) === phoneticKey(slip)) return null;
  const lineKeys = new Set(tw.phonetic.split(/\s+/).map(phoneticKey));
  if (!lineKeys.has(phoneticKey(want)) || !lineKeys.has(phoneticKey(slip))) return null;
  return { want, slip, ...meaningEmoji(tw.meaning) };
}

/** Highlight the minimal-pair words inside the roman line. */
function highlightPair(phonetic: string, pair: TwisterPair | null): string {
  if (!pair) return esc(phonetic);
  return phonetic
    .split(/(\s+)/)
    .map((tok) => {
      const k = phoneticKey(tok);
      if (k && k === phoneticKey(pair.want)) return `<mark class="sve-tw-mark sve-tw-mark--want">${esc(tok)}</mark>`;
      if (k && k === phoneticKey(pair.slip)) return `<mark class="sve-tw-mark sve-tw-mark--slip">${esc(tok)}</mark>`;
      return esc(tok);
    })
    .join('');
}

/** Dub voice name from the round's own fighter tag ("BERTH UNCLE vs
 *  AMIT" → "Berth Uncle"), never a hardcoded NPC. */
function dubNpcName(fighterTag: string): string {
  const head = fighterTag.split(/\s+vs\s+/i)[0]?.trim() || fighterTag.trim();
  return head.toLowerCase().replace(/\b\p{L}/gu, (c) => c.toUpperCase());
}

/** BPM chip value parsed from the prompt text itself (honest, data-driven). */
function promptBpm(prompt: string): string | null {
  const m = prompt.match(/(\d+)\s*BPM/i);
  return m ? `${m[1]} BPM` : null;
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
  let copyFailedIdx = -1;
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
        <div class="sve-meme-carousel">
          <button type="button" class="sve-meme-carousel-btn" data-roster-scroll="-1" aria-label="Scroll legends left">‹</button>
          <div class="sve-meme-roster" role="group" aria-label="Choose a Regional Meme Legend">
          ${MEME_LEGENDS.map((item, idx) => {
            const label = ROSTER_SHORT_LABELS[item.id] ?? item.name;
            const active = idx === activeMemeIdx;
            const won = defeatedMemeIds.has(item.id);
            return `
              <button type="button" class="sve-meme-roster-btn${active ? ' is-active' : ''}${won ? ' is-beaten' : ''}" data-meme-select="${idx}" aria-pressed="${active}" title="${esc(item.name)} — ${esc(item.region)}">
                ${active ? '<span class="sve-meme-selected">SELECTED</span>' : ''}
                ${renderMemePortrait(item, 'roster')}
                <span class="sve-meme-roster-label">${esc(label)}</span>
                <span class="sve-meme-roster-coach">${esc(item.coach)}</span>
                ${won ? `<span class="sve-meme-check" aria-label="Won">✓</span>` : ''}
              </button>`;
          }).join('')}
          </div>
          <button type="button" class="sve-meme-carousel-btn" data-roster-scroll="1" aria-label="Scroll legends right">›</button>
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
            <div class="sve-meme-vs-badge" aria-hidden="true"><span>VS</span></div>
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
        <div class="sve-adda-banner-bar sve-adda-banner-bar--teal"><span aria-hidden="true">❀</span> 🎵 TRAIN ANTAKSHARI · ROUND ${step.round}/${pack.antakshari.length} · ${esc(step.npcName.toUpperCase())} <span aria-hidden="true">❀</span></div>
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
    const dubNpc = dubNpcName(m.fighterTag);
    return `
      <div class="sve-adda-card sve-adda-card--meme">
        <div class="sve-adda-mudda">🔥 ${esc(m.muddaTag)} · ${esc(m.fighterTag)}</div>
        <div class="sve-dub-scene">
          <div class="sve-dub-visual" aria-hidden="true">
            ${npcPortrait(m.id, m.emoji, '', 'sve-dub-fighter')}
            <span class="sve-dub-vs">⚡<strong>VS</strong></span>
            <span class="sve-dub-amit">
              <span class="sve-adda-npc-fallback">🎒</span>
              <img src="/sprites/amit_down_idle.png" alt="" loading="lazy" onerror="this.remove()" />
            </span>
          </div>
          <div class="sve-dub-copy">
            <h3>${esc(m.title)} <span class="sve-dub-mic" aria-hidden="true">🎙️</span></h3>
            <p>${esc(m.setupEn)}</p>
          </div>
        </div>

        <div class="sve-adda-opts">
          ${m.options
            .map((o) => {
              let cls = 'sve-adda-opt sve-dub-opt';
              if (memePicked !== null) {
                if (o.isWinner) cls += ' is-win';
                else if (o.id === memePicked) cls += ' is-miss';
              }
              return `
                <div class="sve-dub-opt-wrap">
                  <button type="button" class="${cls}" data-meme-pick="${esc(o.id)}">
                    <strong class="sve-indic">${esc(o.native)}</strong>
                    <span>${esc(o.phonetic)}</span>
                    <small>${esc(o.gloss)}</small>
                  </button>
                  <span class="sve-dub-stub">
                    <button type="button" class="sve-dub-hear" data-adda-speak="${esc(o.native)}" data-adda-npc="${esc(dubNpc)}" data-adda-lang="${esc(opts.route.lang)}" title="Hear this dub line" aria-label="Hear this dub line">🎙️</button>
                    <img src="/images/ui/star-gold.webp" alt="" loading="lazy" onerror="this.remove()" />
                  </span>
                </div>`;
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
    const pickedOpt = skPicked ? s.options.find((o) => o.id === skPicked) : undefined;
    const verdict: SanskariVerdict = !pickedOpt ? 'awaiting' : pickedOpt.isRespectfulFit ? 'respectful' : 'adda';
    return `
      <div class="sve-adda-card">
        <div class="sve-adda-banner-bar sve-adda-banner-bar--red">
          <img class="sve-adda-banner-lotus" src="/images/ui/divider-lotus.webp" alt="" loading="lazy" onerror="this.remove()" />
          <span>🙏 SANSKARI METER · ${esc(s.npcName.toUpperCase())}</span>
          <img class="sve-adda-banner-lotus" src="/images/ui/divider-lotus.webp" alt="" loading="lazy" onerror="this.remove()" />
        </div>
        <div class="sve-sk-stage">
          ${npcPortrait(s.id, s.npcEmoji, s.npcName, 'sve-sk-portrait')}
          <div class="sve-sk-copy">
            <h3>${esc(s.npcName)}</h3>
            <p>${esc(s.situationEn)}</p>
          </div>
          ${sanskariGauge(verdict)}
        </div>
        <div class="sve-adda-opts">
          ${s.options
            .map((o) => {
              let cls = 'sve-adda-opt sve-sk-opt';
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
    const pair = deriveTwisterPair(tw);
    return `
      <div class="sve-adda-card">
        <div class="sve-adda-banner-bar sve-adda-banner-bar--danger">
          <span>👅 TONGUE-TWISTER CHAI DARE · ${esc(tw.title.toUpperCase())}</span>
          <span class="sve-tw-chevrons" aria-hidden="true"></span>
        </div>
        <div class="sve-tw-stage${pair ? '' : ' sve-tw-stage--solo'}">
          <div class="sve-tw-copy">
            <div class="sve-indic sve-tw-line">${esc(tw.native)}</div>
            <div class="sve-tw-rom">${highlightPair(tw.phonetic, pair)}</div>
            <div class="sve-tw-gloss">“${esc(tw.meaning)}”</div>
            <p class="sve-tw-warn">⚠️ ${esc(tw.slipWarning)}</p>
          </div>
          ${pair ? `
          <div class="sve-tw-split" aria-hidden="true">
            <div class="sve-tw-half sve-tw-half--want">
              ${pair.wantEmoji ? `<span class="sve-tw-half-emoji">${pair.wantEmoji}</span>` : ''}
              <span class="sve-tw-chip sve-tw-chip--want">✓ ${esc(pair.want)}</span>
            </div>
            <div class="sve-tw-half sve-tw-half--slip">
              ${pair.slipEmoji ? `<span class="sve-tw-half-emoji">${pair.slipEmoji}</span>` : ''}
              <span class="sve-tw-chip sve-tw-chip--slip">✕ ${esc(pair.slip)}</span>
            </div>
            <img class="sve-tw-vanu" src="/images/vanu/vanu-thinking.png" alt="" loading="lazy" onerror="this.remove()" />
          </div>` : ''}
        </div>
        <div class="sve-adda-actions sve-tw-actions">
          <button type="button" class="sve-btn sve-btn--sm sve-tw-btn-hear" data-adda-speak="${esc(tw.native)}" data-adda-npc="Card Squad">🔊 Hear Speed-Breaker</button>
          <button type="button" class="sve-btn sve-btn--sm sve-tw-btn-split" data-adda-akshara="${esc(tw.native)}">क→A Split Letters</button>
          <button type="button" class="sve-btn sve-btn--vermilion sve-btn--sm" id="adda-tw-win">I Said It Clean! 🎉</button>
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
    const spines = ['#e0aa35', '#14635e', '#16283c', '#c93e16', '#7a4a9e', '#2b7a3d'];
    return `
      <div class="sve-adda-card">
        <div class="sve-adda-mudda">🎧 GEMINI AI STUDIO / LYRIA — ROYALTY-FREE BGM PROMPTS</div>
        <p class="sve-bgm-intro">
          Copy any prompt straight into Gemini AI Studio (Lyria / MusicFX) to generate loopable, <strong>zero-copyright instrumental tracks</strong> for each bogie.
        </p>
        <div class="sve-bgm-list">
          ${GEMINI_MUSIC_PROMPTS.map((p, idx) => {
            const bpm = promptBpm(p.prompt);
            return `
              <div class="sve-bgm-item" style="--bgm-spine:${spines[idx % spines.length]}">
                <span class="sve-bgm-vinyl" aria-hidden="true">
                  <span class="sve-adda-npc-fallback">🎵</span>
                  <img src="/images/ui/vinyl-record.webp" alt="" loading="lazy" onerror="this.remove()" />
                </span>
                <div class="sve-bgm-main">
                  <div class="sve-bgm-head">
                    <strong>${esc(p.label)}</strong>
                    <span class="sve-bgm-mood">${esc(p.mood)}</span>
                    ${bpm ? `<span class="sve-bgm-bpm">${esc(bpm)}</span>` : ''}
                  </div>
                  <p class="sve-bgm-prompt">${esc(p.prompt)}</p>
                </div>
                <button type="button" class="sve-btn sve-btn--sm sve-bgm-copy" data-copy-bgm="${idx}">
                  ${copiedIdx === idx ? '✓ Copied!' : copyFailedIdx === idx ? '⚠️ Copy failed' : '📋 Copy'}
                </button>
              </div>`;
          }).join('')}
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
    const accent = /^#[0-9a-f]{6}$/i.test(opts.route.accent) ? opts.route.accent : '#c93e16';
    const bogie = MEME_LEGENDS[activeMemeIdx % MEME_LEGENDS.length].coach;
    container.innerHTML = `
      <div class="sve-modal-backdrop" role="dialog" aria-modal="true" aria-label="Train Adda Games Arcade">
        <div class="sve-modal sve-adda-modal sve-adda-ticket" style="--adda-accent:${accent}">
          <header class="sve-ak-header">
            <img class="sve-adda-filigree sve-adda-filigree--l" src="/images/ui/corner-filigree-left.webp" alt="" loading="lazy" onerror="this.remove()" />
            <img class="sve-adda-filigree sve-adda-filigree--r" src="/images/ui/corner-filigree-right.webp" alt="" loading="lazy" onerror="this.remove()" />
            <div class="sve-ak-brand">
              <span class="sve-ak-mascot sve-adda-tent" aria-hidden="true">🎪</span>
              <div>
                <h2 class="sve-ak-title">Train Adda Arcade</h2>
                <p class="sve-ak-sub">${MEME_LEGENDS.length} Meme Legends · Antakshari · Sanskari Meter · Zero Politics, 100% Fun</p>
              </div>
            </div>
            <span class="sve-adda-stub" aria-hidden="true"><strong>ADMIT ONE</strong><span>${esc(opts.route.trainNo)} · ${esc(bogie)}</span></span>
            <button type="button" class="sve-btn sve-btn--sm" id="adda-close" aria-label="Close">✕</button>
          </header>

          <nav class="sve-ak-tabs" role="tablist">
            <button type="button" class="sve-ak-tab${tab === 'meme-battle' ? ' is-active' : ''}" data-adda-tab="meme-battle">⚔️ Meme Battle</button>
            <button type="button" class="sve-ak-tab${tab === 'antakshari' ? ' is-active' : ''}" data-adda-tab="antakshari">🎵 Antakshari</button>
            <button type="button" class="sve-ak-tab${tab === 'memes' ? ' is-active' : ''}" data-adda-tab="memes">🔥 Meme Dub</button>
            <button type="button" class="sve-ak-tab${tab === 'sanskari' ? ' is-active' : ''}" data-adda-tab="sanskari">🙏 Sanskari</button>
            <button type="button" class="sve-ak-tab${tab === 'twisters' ? ' is-active' : ''}" data-adda-tab="twisters">👅 Twisters</button>
            <button type="button" class="sve-ak-tab${tab === 'music' ? ' is-active' : ''}" data-adda-tab="music">🎧 BGM Prompts</button>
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

    container.querySelectorAll<HTMLButtonElement>('[data-roster-scroll]').forEach((b) => {
      b.onclick = () => {
        const roster = container.querySelector<HTMLElement>('.sve-meme-roster');
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        roster?.scrollBy({ left: Number(b.dataset.rosterScroll) * 240, behavior: reduced ? 'auto' : 'smooth' });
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
        speak(chosen.native, dubNpcName(m.fighterTag), opts.route.lang);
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

    // BGM prompts wiring — clipboard API with textarea fallback; the
    // button only claims "Copied" after a copy actually succeeded.
    container.querySelectorAll<HTMLButtonElement>('[data-copy-bgm]').forEach((b) => {
      b.onclick = () => {
        const idx = Number(b.dataset.copyBgm);
        const item = GEMINI_MUSIC_PROMPTS[idx];
        if (!item) return;
        void (async () => {
          let ok = false;
          try {
            await navigator.clipboard.writeText(item.prompt);
            ok = true;
          } catch {
            const ta = document.createElement('textarea');
            ta.value = item.prompt;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            try {
              ok = document.execCommand('copy');
            } catch {
              ok = false;
            }
            ta.remove();
          }
          if (destroyed) return;
          copiedIdx = ok ? idx : -1;
          copyFailedIdx = ok ? -1 : idx;
          render();
          window.setTimeout(() => {
            if (!destroyed && (copiedIdx === idx || copyFailedIdx === idx)) {
              copiedIdx = -1;
              copyFailedIdx = -1;
              render();
            }
          }, 1800);
        })();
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
