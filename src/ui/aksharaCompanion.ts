/**
 * Akshara-Mitra ("Sarvi") — Floating Imaginary Guide above Amit's head!
 *
 * Teaches genuine script-to-script conversion across ALL 11 Indian scripts
 * (Marathi, Hindi, Kannada, Tamil, Telugu, Malayalam, Bengali, Gujarati,
 * Punjabi, Odia, and Assamese!) with 5 school-style interactive tabs:
 *   1. 🔍 Word-to-Word Phrase Decoder (explode ANY word into Akshara atoms)
 *   2. क→A Chart & Barakhadi Matra Combiner (क + ि = कि "ki")
 *   3. 🧩 Shabd Forge (hands-on Syllable Tile Builder — 110 puzzles!)
 *   4. 🌏 11-Lang Bridge (side-by-side India shared-sound DNA explorer!)
 *   5. ⚡ Decode Quiz (5 fast conversion challenges!)
 *
 * Zero server cost by default (0ms deterministic Unicode decomposition);
 * every "Hear" button routes through cached live Sarvam Bulbul TTS (`onSpeak`)!
 */

import './styles/akshara.css';
import type { RoutePack } from '../../shared/contracts';
import {
  buildAksharaQuiz,
  combineBarakhadi,
  CROSS_SCRIPT_BRIDGES,
  SCRIPT_PACKS,
  scriptPackForRoute,
  shabdForgeForScript,
  splitAksharas,
  wordBreakdownForPhrase,
  type AksharaQuizQuestion,
  type ScriptGlyph,
  type ScriptId,
  type ScriptLangCode,
  type ScriptPack,
  type ShabdForgePuzzle,
} from '../content/aksharaData';

export type AksharaTab = 'decoder' | 'chart' | 'forge' | 'bridge' | 'quiz';

export interface AksharaCompanionOptions {
  route: RoutePack;
  initialTab?: AksharaTab;
  initialWord?: string;
  initialScript?: string;
  onSpeak?: (text: string, npcName?: string, lang?: ScriptLangCode) => Promise<void> | void;
  onQuizComplete?: (score: number, total: number) => void;
  onForgeComplete?: (score: number, total: number, scriptId: string) => void;
  onClose: () => void;
}

export interface AksharaCompanionHandle {
  close: () => void;
  setTab: (tab: AksharaTab) => void;
  setScript: (scriptKey: string) => void;
}

const SCRIPT_SWITCHER_ORDER: ReadonlyArray<{
  packKey: string;
  scriptId: ScriptId;
  shortName: string;
  dropdownLabel: string;
}> = [
  { packKey: 'marathi', scriptId: 'mr', shortName: 'Marathi', dropdownLabel: 'Marathi · क-ख-ग' },
  { packKey: 'hindi', scriptId: 'hi', shortName: 'Hindi', dropdownLabel: 'Hindi · क-ख-ग' },
  { packKey: 'kannada', scriptId: 'kn', shortName: 'Kannada', dropdownLabel: 'Kannada · ಕ-ಖ-ಗ' },
  { packKey: 'tamil', scriptId: 'ta', shortName: 'Tamil', dropdownLabel: 'Tamil · க-ங-ச' },
  { packKey: 'telugu', scriptId: 'te', shortName: 'Telugu', dropdownLabel: 'Telugu · క-ఖ-గ' },
  { packKey: 'malayalam', scriptId: 'ml', shortName: 'Malayalam', dropdownLabel: 'Malayalam · ക-ഖ-ഗ' },
  { packKey: 'bengali', scriptId: 'bn', shortName: 'Bengali', dropdownLabel: 'Bengali · ক-খ-গ' },
  { packKey: 'gujarati', scriptId: 'gu', shortName: 'Gujarati', dropdownLabel: 'Gujarati · ક-ખ-ગ' },
  { packKey: 'punjabi', scriptId: 'pa', shortName: 'Punjabi', dropdownLabel: 'Punjabi · ਕ-ਖ-ਗ' },
  { packKey: 'odia', scriptId: 'od', shortName: 'Odia', dropdownLabel: 'Odia · କ-ଖ-ଗ' },
  { packKey: 'assamese', scriptId: 'as', shortName: 'Assamese', dropdownLabel: 'Assamese · ক-খ-গ (ৰ/ৱ)' },
];

function esc(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function packKeyToScriptId(packKey: string): ScriptId {
  return SCRIPT_SWITCHER_ORDER.find((s) => s.packKey === packKey)?.scriptId ?? 'kn';
}

export function renderAksharaCompanion(
  container: HTMLElement,
  opts: AksharaCompanionOptions,
): AksharaCompanionHandle {
  const routePack = scriptPackForRoute(opts.route.id || opts.route.lang);
  let pack: ScriptPack = opts.initialScript ? scriptPackForRoute(opts.initialScript) : routePack;
  let activeTab: AksharaTab = opts.initialTab ?? 'decoder';
  let selCons: ScriptGlyph = pack.consonants[0];
  let selMatra: ScriptGlyph = pack.matras[1] ?? pack.matras[0];
  let customText =
    opts.initialWord ??
    (pack.id === routePack.id ? opts.route.phrases[0]?.native : undefined) ??
    pack.starterWords[0]?.native ??
    '';
  let activePhraseIdx = 0;

  // Shabd Forge state (per-script solved tracking so learners build real streaks!)
  let forgePuzzles: ShabdForgePuzzle[] = shabdForgeForScript(pack.id);
  let forgeIdx = 0;
  let forgePlacedIndices: number[] = [];
  let forgeStatus: 'playing' | 'won' | 'wrong' = 'playing';
  let forgeShowHint = false;
  const forgeSolvedByScript = new Map<string, Set<string>>();
  const forgeCompletedAwarded = new Set<string>();

  // 11-Lang Bridge state
  let bridgeConceptId = CROSS_SCRIPT_BRIDGES[0]?.id ?? 'hello';

  // Quiz state
  let quiz: AksharaQuizQuestion[] = buildAksharaQuiz(pack, pack.id === routePack.id ? opts.route : undefined);
  let qIdx = 0;
  let qScore = 0;
  let qSelected: string | null = null;
  let qDone = false;

  let destroyed = false;

  function getSolvedSet(scriptKey: string): Set<string> {
    let set = forgeSolvedByScript.get(scriptKey);
    if (!set) {
      set = new Set<string>();
      forgeSolvedByScript.set(scriptKey, set);
    }
    return set;
  }

  function speak(text: string, lang: ScriptLangCode = pack.lang): void {
    const clean = text.trim();
    if (!clean) return;
    void opts.onSpeak?.(clean, 'Vanu', lang);
  }

  function switchScript(nextKey: string, nextWord?: string): void {
    const nextPack = scriptPackForRoute(nextKey);
    pack = nextPack;
    selCons = pack.consonants[0];
    selMatra = pack.matras[1] ?? pack.matras[0];
    customText =
      nextWord ??
      (pack.id === routePack.id ? opts.route.phrases[0]?.native : undefined) ??
      pack.starterWords[0]?.native ??
      '';
    activePhraseIdx = 0;

    forgePuzzles = shabdForgeForScript(pack.id);
    forgeIdx = 0;
    forgePlacedIndices = [];
    forgeStatus = 'playing';
    forgeShowHint = false;

    quiz = buildAksharaQuiz(pack, pack.id === routePack.id ? opts.route : undefined);
    qIdx = 0;
    qScore = 0;
    qSelected = null;
    qDone = false;
    render();
  }

  function resetForgePuzzle(nextIdx: number): void {
    const len = Math.max(1, forgePuzzles.length);
    forgeIdx = ((nextIdx % len) + len) % len;
    forgePlacedIndices = [];
    forgeStatus = 'playing';
    forgeShowHint = false;
  }

  function evaluateForgeTray(puzzle: ShabdForgePuzzle): void {
    if (forgePlacedIndices.length < puzzle.answerTiles.length) {
      forgeStatus = 'playing';
      return;
    }
    const built = forgePlacedIndices.map((idx) => puzzle.poolTiles[idx] ?? '').join('');
    if (built === puzzle.targetNative) {
      forgeStatus = 'won';
      const solved = getSolvedSet(pack.id);
      const isNew = !solved.has(puzzle.id);
      solved.add(puzzle.id);
      speak(puzzle.targetNative, puzzle.lang);
      if (isNew && solved.size === forgePuzzles.length && !forgeCompletedAwarded.has(pack.id)) {
        forgeCompletedAwarded.add(pack.id);
        opts.onForgeComplete?.(solved.size, forgePuzzles.length, pack.id);
      }
    } else {
      forgeStatus = 'wrong';
    }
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

  function renderChartTab(): string {
    const combo = combineBarakhadi(selCons, selMatra);
    return `
      <div class="sve-ak-combo">
        <div class="sve-ak-combo-main">
          <span class="sve-ak-combo-glyph sve-indic">${esc(combo.syllable)}</span>
          <div class="sve-ak-combo-info">
            <div class="sve-ak-combo-roman">${esc(combo.roman)}</div>
            <div class="sve-ak-combo-formula">${esc(combo.formula)}</div>
            <div class="sve-ak-combo-hint">${esc(selCons.hint)} · ${esc(selMatra.hint)}</div>
          </div>
          <button type="button" class="sve-btn sve-btn--brass sve-btn--sm" data-ak-speak="${esc(combo.syllable)}" data-ak-lang="${esc(pack.lang)}">🔊 Hear</button>
        </div>
        <div class="sve-ak-matra-strip" role="group" aria-label="Pick vowel matra">
          ${pack.matras
            .map(
              (m, idx) => `
              <button type="button" class="sve-ak-chip${m.char === selMatra.char ? ' is-active' : ''}" data-ak-matra="${idx}">
                <span class="sve-indic">${esc(m.char ? `${selCons.char}${m.char}` : selCons.char)}</span>
                <small>${esc(m.roman)}</small>
              </button>`,
            )
            .join('')}
        </div>
      </div>

      ${pack.id === 'assamese' ? `
        <div class="sve-bridge-dna">
          <strong>Assamese Script Gems:</strong> Watch for distinctive <strong>ৰ</strong> (<em>ra</em>, diagonal slash inside loop) and <strong>ৱ</strong> (<em>wa</em>, dot below) — plus <strong>চ</strong> softens toward “s” (চাহ → <em>saah</em>, tea)!
        </div>
      ` : ''}

      <div class="sve-ak-section-title">Consonants (${pack.consonants.length} · Tap any letter to combine!)</div>
      <div class="sve-ak-grid">
        ${pack.consonants
          .map(
            (c, idx) => `
            <button type="button" class="sve-ak-tile${c.char === selCons.char ? ' is-active' : ''}${c.char === 'ৰ' || c.char === 'ৱ' ? ' sve-ak-tile--gem' : ''}" data-ak-cons="${idx}" title="${esc(c.hint)}">
              <strong class="sve-indic">${esc(c.char)}</strong>
              <span>${esc(c.roman)}</span>
            </button>`,
          )
          .join('')}
      </div>

      <div class="sve-ak-section-title">Vowels (Standalone Swar)</div>
      <div class="sve-ak-grid sve-ak-grid--vowels">
        ${pack.vowels
          .map(
            (v) => `
            <button type="button" class="sve-ak-tile sve-ak-tile--vowel" data-ak-speak="${esc(v.char)}" data-ak-lang="${esc(pack.lang)}" title="${esc(v.hint)}">
              <strong class="sve-indic">${esc(v.char)}</strong>
              <span>${esc(v.roman)}</span>
            </button>`,
          )
          .join('')}
      </div>
    `;
  }

  function renderDecoderTab(): string {
    const tokens = customText
      .split(/\s+/)
      .map((w) => w.replace(/[।,.!?"'()]+$/g, '').trim())
      .filter(Boolean);
    const showRoutePhrases = pack.id === routePack.id && opts.route.phrases.length > 0;
    const activePhrase = showRoutePhrases ? opts.route.phrases[activePhraseIdx] : undefined;
    const phraseBreakdown = activePhrase ? wordBreakdownForPhrase(activePhrase) : [];

    return `
      <div class="sve-ak-decoder-bar">
        <label class="sve-ak-label" for="ak-input">Type or paste ANY ${esc(pack.scriptName)} word/sentence to explode letter-by-letter:</label>
        <div class="sve-ak-input-row">
          <input id="ak-input" class="sve-ak-input sve-indic" type="text" value="${esc(customText)}" placeholder="Type or pick below…" />
          <button type="button" class="sve-ak-bevel sve-ak-bevel--gold" id="ak-decode-go">Split</button>
          <button type="button" class="sve-ak-bevel sve-ak-bevel--teal" data-ak-speak="${esc(customText)}" data-ak-lang="${esc(pack.lang)}">🔊 Hear All</button>
        </div>
        <div class="sve-ak-quick">
          ${pack.starterWords
            .map(
              (sw) => `
              <button type="button" class="sve-ak-pill" data-ak-pick="${esc(sw.native)}" title="${esc(sw.note)}">
                <span class="sve-indic">${esc(sw.native)}</span> · ${esc(sw.meaning)}
              </button>`,
            )
            .join('')}
        </div>
      </div>

      <div class="sve-ak-section-title">Character-by-Character Breakdown (${tokens.length} word${tokens.length === 1 ? '' : 's'})</div>
      <div class="sve-ak-words">
        ${tokens.length === 0
          ? `<div class="sve-ak-word-card" style="color:#6e5225;">Pick any word chip above or type in ${esc(pack.scriptName)} to explode its syllables!</div>`
          : tokens
              .map((w) => {
                const tiles = splitAksharas(w);
                const joinedRoman = tiles.filter((t) => !t.isPunctuation).map((t) => t.roman).join('-');
                return `
                  <div class="sve-ak-word-card">
                    <div class="sve-ak-word-head">
                      <span class="sve-indic sve-ak-word-native">${esc(w)}</span>
                      <span class="sve-ak-word-rom">→ ${esc(joinedRoman)}</span>
                      <button type="button" class="sve-ak-medallion" data-ak-speak="${esc(w)}" data-ak-lang="${esc(pack.lang)}" title="Hear word" aria-label="Hear ${esc(w)}">🔊</button>
                    </div>
                    <div class="sve-ak-tile-row">
                      ${tiles
                        .map(
                          (t) => `
                          <button type="button" class="sve-ak-atom${t.matra || t.conjunctNote ? ' is-gold' : ''}${t.conjunctNote ? ' is-conjunct' : ''}" data-ak-speak="${esc(t.cluster)}" data-ak-lang="${esc(pack.lang)}" title="${esc(t.tip)}">
                            <span class="sve-indic sve-ak-atom-char">${esc(t.cluster)}</span>
                            <span class="sve-ak-atom-rom">${esc(t.roman)}</span>
                            ${t.matra ? `<small>${esc(t.base)} + ${esc(t.matra)}</small>` : `<small>${esc(t.conjunctNote ?? 'base')}</small>`}
                          </button>`,
                        )
                        .join('')}
                    </div>
                  </div>`;
              })
              .join('')}
      </div>

      ${activePhrase ? `
        <div class="sve-ak-section-title">
          Phrase Explorer (${activePhraseIdx + 1}/${opts.route.phrases.length})
          <button type="button" class="sve-ak-link-btn" id="ak-prev-phrase">← Prev</button>
          <button type="button" class="sve-ak-link-btn" id="ak-next-phrase">Next →</button>
        </div>
        <div class="sve-ak-phrase-box">
          <div class="sve-ak-phrase-top">
            <div>
              <div class="sve-indic sve-ak-phrase-native">${esc(activePhrase.native)}</div>
              <div class="sve-ak-phrase-gloss">${esc(activePhrase.phonetic)} · <strong>${esc(activePhrase.gloss)}</strong></div>
            </div>
            <button type="button" class="sve-btn sve-btn--sm" data-ak-speak="${esc(activePhrase.native)}" data-ak-lang="${esc(pack.lang)}">🔊 Play</button>
          </div>
          <div class="sve-ak-phrase-chips">
            ${phraseBreakdown
              .map(
                (wb) => `
                <button type="button" class="sve-ak-pill" data-ak-pick="${esc(wb.word)}">
                  <strong class="sve-indic">${esc(wb.word)}</strong> → <span>${esc(wb.roman)}</span>
                </button>`,
              )
              .join('')}
          </div>
        </div>
      ` : `
        <div class="sve-ak-phrase-box">
          <div class="sve-ak-phrase-top">
            <div>
              <div class="sve-ak-phrase-gloss">Exploring <strong>${esc(pack.displayLabel)}</strong> — try building these words hands-on in <strong>Shabd Forge</strong>!</div>
            </div>
            <button type="button" class="sve-btn sve-btn--brass sve-btn--sm" data-ak-tab="forge">🧩 Open Shabd Forge</button>
          </div>
        </div>
      `}
    `;
  }

  function renderForgeTab(): string {
    const puzzle = forgePuzzles[forgeIdx % forgePuzzles.length];
    if (!puzzle) return `<p>No Shabd Forge puzzles available for this script.</p>`;
    const solvedSet = getSolvedSet(pack.id);
    const usedSet = new Set(forgePlacedIndices);
    const builtTiles = forgePlacedIndices.map((poolIdx) => puzzle.poolTiles[poolIdx] ?? '');
    const formulaJoined = builtTiles.join(' + ');
    const builtWord = builtTiles.join('');

    return `
      <div class="sve-forge-wrap">
        <div class="sve-forge-head">
          <div>
            <div class="sve-forge-kicker">🧩 SHABD FORGE · ${esc(pack.scriptName.toUpperCase())} TILE BUILDER</div>
            <div class="sve-forge-meta">Word ${forgeIdx + 1} / ${forgePuzzles.length} · Forged: <strong>${solvedSet.size}/${forgePuzzles.length}</strong></div>
          </div>
          <div class="sve-forge-pips" role="group" aria-label="Choose Shabd Forge word">
            ${forgePuzzles
              .map((p, idx) => {
                const cls = `sve-forge-pip${idx === forgeIdx ? ' is-active' : ''}${solvedSet.has(p.id) ? ' is-solved' : ''}`;
                return `<button type="button" class="${cls}" data-forge-jump="${idx}" title="Word ${idx + 1}: ${esc(p.meaningEn)}">${idx + 1}</button>`;
              })
              .join('')}
          </div>
        </div>

        <div class="sve-forge-target">
          <div class="sve-forge-target-main">
            <span class="sve-forge-label">Forge this word in ${esc(pack.scriptName)}:</span>
            <h3 class="sve-forge-meaning">${esc(puzzle.meaningEn)}</h3>
            <div class="sve-forge-hint-row">
              <button type="button" class="sve-ak-link-btn" id="forge-toggle-hint">
                ${forgeShowHint ? '🙈 Hide Sound Hint' : '💡 Show Sound Hint'}
              </button>
              <button type="button" class="sve-btn sve-btn--brass sve-btn--sm" data-ak-speak="${esc(puzzle.targetNative)}" data-ak-lang="${esc(puzzle.lang)}">🔊 Hear Target</button>
            </div>
            ${forgeShowHint ? `
              <div class="sve-forge-hint-box">
                <strong>Sound:</strong> <code>${esc(puzzle.targetPhonetic)}</code> · ${esc(puzzle.hint)}
              </div>
            ` : ''}
          </div>
          <div class="sve-forge-word-preview${forgeStatus === 'won' ? ' is-win' : ''}">
            <small>${forgeStatus === 'won' ? '✓ FORGED!' : 'LIVE BUILD'}</small>
            <span class="sve-indic">${esc(builtWord || '…')}</span>
          </div>
        </div>

        <div class="sve-ak-section-title">Assembly Tray — Tap a placed tile to pop it back (${forgePlacedIndices.length}/${puzzle.answerTiles.length})</div>
        <div class="sve-forge-tray${forgeStatus === 'won' ? ' is-win' : forgeStatus === 'wrong' ? ' is-wrong' : ''}">
          ${puzzle.answerTiles
            .map((expected, slotIdx) => {
              const poolIdx = forgePlacedIndices[slotIdx];
              const tileChar = poolIdx !== undefined ? puzzle.poolTiles[poolIdx] : '';
              const slotMismatch = forgeStatus === 'wrong' && tileChar !== expected;
              const slotCls = [
                'sve-forge-slot',
                tileChar ? 'is-filled' : '',
                forgeStatus === 'won' ? 'is-win' : '',
                slotMismatch ? 'is-wrong' : '',
              ].filter(Boolean).join(' ');
              return tileChar
                ? `<button type="button" class="${slotCls}" data-forge-remove="${slotIdx}" title="Click to remove ${esc(tileChar)}">
                    <span class="sve-indic">${esc(tileChar)}</span>
                    <small>${slotIdx + 1}</small>
                   </button>`
                : `<div class="${slotCls}">
                    <span>+</span>
                    <small>${slotIdx + 1}</small>
                   </div>`;
            })
            .join('')}
        </div>

        ${forgeStatus === 'won' ? `
          <div class="sve-forge-feedback is-win">
            <div>
              <strong>✨ Vanu Cheers! <span class="sve-indic">${esc(formulaJoined)} → ${esc(puzzle.targetNative)}</span></strong>
              <p>${esc(puzzle.targetPhonetic)} · “${esc(puzzle.meaningEn)}” — ${esc(puzzle.hint)}</p>
            </div>
            <div class="sve-forge-feedback-btns">
              <button type="button" class="sve-btn sve-btn--sm" data-ak-speak="${esc(puzzle.targetNative)}" data-ak-lang="${esc(puzzle.lang)}">🔊 Replay</button>
              <button type="button" class="sve-btn sve-btn--sm" id="forge-send-decoder">🔍 Inspect</button>
              <button type="button" class="sve-btn sve-btn--brass sve-btn--sm" id="forge-next">Next Word →</button>
            </div>
          </div>
        ` : forgeStatus === 'wrong' ? `
          <div class="sve-forge-feedback is-wrong">
            <div>
              <strong>Almost forged! Check the highlighted tile(s).</strong>
              <p>Built <span class="sve-indic"><strong>${esc(builtWord)}</strong></span> — tap a red tile to pull it back and watch out for the 2 decoy syllables!</p>
            </div>
            <button type="button" class="sve-btn sve-btn--sm" id="forge-clear">↺ Clear Tray</button>
          </div>
        ` : ''}

        <div class="sve-ak-section-title">Akshara Tile Bank (includes 2 sneaky distractors!)</div>
        <div class="sve-forge-pool">
          ${puzzle.poolTiles
            .map((tile, poolIdx) => {
              const isUsed = usedSet.has(poolIdx);
              return `
                <button type="button" class="sve-forge-tile${isUsed ? ' is-used' : ''}" data-forge-pick="${poolIdx}" ${isUsed || forgeStatus === 'won' ? 'disabled' : ''}>
                  <span class="sve-indic">${esc(tile)}</span>
                </button>`;
            })
            .join('')}
        </div>

        <div class="sve-forge-actions">
          <button type="button" class="sve-btn sve-btn--sm" id="forge-prev">← Prev</button>
          <button type="button" class="sve-btn sve-btn--sm" id="forge-undo" ${forgePlacedIndices.length === 0 || forgeStatus === 'won' ? 'disabled' : ''}>⌫ Undo</button>
          <button type="button" class="sve-btn sve-btn--sm" id="forge-clear-btn" ${forgePlacedIndices.length === 0 ? 'disabled' : ''}>Clear</button>
          <button type="button" class="sve-btn sve-btn--sm" id="forge-peek" ${forgeStatus === 'won' ? 'disabled' : ''}>✨ Hint Next Tile</button>
          <button type="button" class="sve-btn sve-btn--sm" id="forge-skip">Next →</button>
        </div>
      </div>
    `;
  }

  function renderBridgeTab(): string {
    const activeBridge =
      CROSS_SCRIPT_BRIDGES.find((b) => b.id === bridgeConceptId) ?? CROSS_SCRIPT_BRIDGES[0];
    const currentScriptId = packKeyToScriptId(pack.id);

    return `
      <div class="sve-bridge-wrap">
        <div class="sve-bridge-concepts" role="group" aria-label="Choose India Root Bridge concept">
          ${CROSS_SCRIPT_BRIDGES.map(
            (b) => `
            <button type="button" class="sve-bridge-pill${b.id === activeBridge.id ? ' is-active' : ''}" data-bridge-id="${esc(b.id)}">
              <span aria-hidden="true">${b.icon}</span> ${esc(b.concept)}
            </button>`,
          ).join('')}
        </div>

        <div class="sve-bridge-dna">
          <span class="sve-bridge-dna-icon" aria-hidden="true">${activeBridge.icon}</span>
          <div>
            <strong>${esc(activeBridge.concept)} — Across All 11 Indian Scripts</strong>
            <p>${esc(activeBridge.familyNote)}</p>
          </div>
        </div>

        <div class="sve-bridge-grid">
          ${SCRIPT_SWITCHER_ORDER.map((meta) => {
            const entry = activeBridge.scripts[meta.scriptId];
            const metaPack = SCRIPT_PACKS[meta.packKey];
            const isCurrent = meta.scriptId === currentScriptId;
            return `
              <article class="sve-bridge-card${isCurrent ? ' is-current' : ''}${meta.scriptId === 'as' ? ' is-assamese' : ''}">
                <div class="sve-bridge-card-head">
                  <span class="sve-bridge-lang">${esc(meta.shortName)}</span>
                  <span class="sve-bridge-code">${esc(metaPack?.lang ?? meta.scriptId)}</span>
                </div>
                <div class="sve-indic sve-bridge-native">${esc(entry.native)}</div>
                <div class="sve-bridge-roman">${esc(entry.roman)}</div>
                ${entry.note ? `<div class="sve-bridge-note">${esc(entry.note)}</div>` : ''}
                <div class="sve-bridge-actions">
                  <button type="button" class="sve-ak-mini-hear" data-ak-speak="${esc(entry.native)}" data-ak-lang="${esc(metaPack?.lang ?? pack.lang)}" title="Hear in ${esc(meta.shortName)}">🔊 Hear</button>
                  <button type="button" class="sve-ak-link-btn" data-bridge-open="${esc(meta.packKey)}" data-bridge-word="${esc(entry.native)}">🔍 Split</button>
                </div>
              </article>`;
          }).join('')}
        </div>
      </div>
    `;
  }

  function renderQuizTab(): string {
    if (qDone) {
      return `
        <div class="sve-ak-quiz-done">
          <div class="sve-ak-quiz-badge">✨ Vanu Cheers!</div>
          <h3>${qScore}/${quiz.length} Aksharas Decoded!</h3>
          <p>You can now spot ${esc(pack.scriptName)} sounds on train signboards, tea stalls, and NPC speech bubbles.</p>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            <button type="button" class="sve-btn sve-btn--brass" id="ak-quiz-retry">↻ Play Again</button>
            <button type="button" class="sve-btn" data-ak-tab="forge">🧩 Try Shabd Forge</button>
            <button type="button" class="sve-btn" data-ak-tab="chart">Explore Full Chart</button>
          </div>
        </div>
      `;
    }
    const q = quiz[qIdx];
    const answered = qSelected !== null;
    const isRight = qSelected === q.correctRoman;

    return `
      <div class="sve-ak-quiz">
        <div class="sve-ak-quiz-meta">
          <span>Question ${qIdx + 1} / ${quiz.length} · ${esc(pack.scriptName)}</span>
          <span>Score: <strong>${qScore}</strong></span>
        </div>
        <div class="sve-ak-quiz-card">
          <div class="sve-indic sve-ak-quiz-glyph">${esc(q.promptNative)}</div>
          <p class="sve-ak-quiz-hint">${esc(q.promptHint)}</p>
          <button type="button" class="sve-btn sve-btn--sm" data-ak-speak="${esc(q.promptNative)}" data-ak-lang="${esc(pack.lang)}">🔊 Hear Sound</button>
        </div>
        <div class="sve-ak-quiz-opts">
          ${q.options
            .map((opt) => {
              let cls = 'sve-ak-opt';
              if (answered) {
                if (opt === q.correctRoman) cls += ' is-right';
                else if (opt === qSelected) cls += ' is-wrong';
              }
              return `<button type="button" class="${cls}" data-ak-ans="${esc(opt)}" ${answered ? 'disabled' : ''}>${esc(opt)}</button>`;
            })
            .join('')}
        </div>
        ${answered ? `
          <div class="sve-ak-quiz-feedback ${isRight ? 'is-right' : 'is-wrong'}">
            <strong>${isRight ? '✓ Nailed it!' : `Almost! Correct sound is "${esc(q.correctRoman)}"`}</strong>
            <span>${esc(q.revealTip)}</span>
            <button type="button" class="sve-btn sve-btn--brass sve-btn--sm" id="ak-quiz-next">
              ${qIdx + 1 < quiz.length ? 'Next Letter →' : 'See Score 🏆'}
            </button>
          </div>
        ` : ''}
      </div>
    `;
  }

  function render(): void {
    if (destroyed) return;
    const bodyHtml =
      activeTab === 'chart'
        ? renderChartTab()
        : activeTab === 'forge'
          ? renderForgeTab()
          : activeTab === 'bridge'
            ? renderBridgeTab()
            : activeTab === 'quiz'
              ? renderQuizTab()
              : renderDecoderTab();

    container.innerHTML = `
      <div class="sve-modal-backdrop" role="dialog" aria-modal="true" aria-label="Vanu Akshara-Mitra Script Guide">
        <div class="sve-modal sve-ak-modal">
          <header class="sve-ak-header">
            <div class="sve-ak-brand">
              <span class="sve-ak-mascot" aria-hidden="true"><img src="/images/vanu/vanu-idle-teal.png" alt="" width="56" height="56" /></span>
              <div>
                <h2 class="sve-ak-title">Vanu · Akshara-Mitra</h2>
                <p class="sve-ak-sub">Amit’s pocket script spirit · ${esc(pack.displayLabel)}</p>
              </div>
            </div>
            <div class="sve-ak-header-actions">
              <label class="sve-sr-only" for="ak-script-select">Choose script</label>
              <select id="ak-script-select" class="sve-ak-script-select sve-indic" title="Switch among all 11 Indian scripts">
                ${SCRIPT_SWITCHER_ORDER.map(
                  (s) => `<option value="${esc(s.packKey)}"${s.packKey === pack.id ? ' selected' : ''}>${esc(s.dropdownLabel)}</option>`,
                ).join('')}
              </select>
              <button type="button" class="sve-ak-close" id="ak-close" aria-label="Close Akshara-Mitra">✕</button>
            </div>
          </header>

          <nav class="sve-ak-tabs" role="tablist">
            <button type="button" class="sve-ak-tab${activeTab === 'decoder' ? ' is-active' : ''}" role="tab" aria-selected="${activeTab === 'decoder'}" data-ak-tab="decoder">🔍 Word-to-Word</button>
            <button type="button" class="sve-ak-tab${activeTab === 'chart' ? ' is-active' : ''}" role="tab" aria-selected="${activeTab === 'chart'}" data-ak-tab="chart">क→A Chart</button>
            <button type="button" class="sve-ak-tab${activeTab === 'forge' ? ' is-active' : ''}" role="tab" aria-selected="${activeTab === 'forge'}" data-ak-tab="forge">⚒ Shabd Forge</button>
            <button type="button" class="sve-ak-tab${activeTab === 'bridge' ? ' is-active' : ''}" role="tab" aria-selected="${activeTab === 'bridge'}" data-ak-tab="bridge">🌐 11-Lang Bridge</button>
            <button type="button" class="sve-ak-tab${activeTab === 'quiz' ? ' is-active' : ''}" role="tab" aria-selected="${activeTab === 'quiz'}" data-ak-tab="quiz">⚡ Decode Quiz</button>
          </nav>

          <div class="sve-ak-body">${bodyHtml}</div>
        </div>
      </div>
    `;

    // Wire header & modal shell
    container.querySelector('#ak-close')?.addEventListener('click', close);
    container.querySelector('.sve-modal-backdrop')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) close();
    });

    const scriptSel = container.querySelector<HTMLSelectElement>('#ak-script-select');
    if (scriptSel) {
      scriptSel.onchange = () => switchScript(scriptSel.value);
    }

    container.querySelectorAll<HTMLButtonElement>('[data-ak-tab]').forEach((b) => {
      b.onclick = () => {
        activeTab = b.dataset.akTab as AksharaTab;
        render();
      };
    });

    container.querySelectorAll<HTMLButtonElement>('[data-ak-speak]').forEach((b) => {
      b.onclick = () => {
        const text = b.dataset.akSpeak ?? '';
        const lang = (b.dataset.akLang as ScriptLangCode | undefined) ?? pack.lang;
        if (text) speak(text, lang);
      };
    });

    // Chart tab wiring
    container.querySelectorAll<HTMLButtonElement>('[data-ak-cons]').forEach((b) => {
      b.onclick = () => {
        const idx = Number(b.dataset.akCons);
        if (pack.consonants[idx]) {
          selCons = pack.consonants[idx];
          const combo = combineBarakhadi(selCons, selMatra);
          speak(combo.syllable, pack.lang);
          render();
        }
      };
    });

    container.querySelectorAll<HTMLButtonElement>('[data-ak-matra]').forEach((b) => {
      b.onclick = () => {
        const idx = Number(b.dataset.akMatra);
        if (pack.matras[idx]) {
          selMatra = pack.matras[idx];
          const combo = combineBarakhadi(selCons, selMatra);
          speak(combo.syllable, pack.lang);
          render();
        }
      };
    });

    // Decoder tab wiring
    container.querySelectorAll<HTMLButtonElement>('[data-ak-pick]').forEach((b) => {
      b.onclick = () => {
        customText = b.dataset.akPick ?? customText;
        render();
      };
    });

    const inputEl = container.querySelector<HTMLInputElement>('#ak-input');
    if (inputEl) {
      inputEl.oninput = () => {
        customText = inputEl.value;
      };
      inputEl.onkeydown = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          render();
        }
      };
    }
    container.querySelector('#ak-decode-go')?.addEventListener('click', render);

    container.querySelector('#ak-prev-phrase')?.addEventListener('click', () => {
      activePhraseIdx = (activePhraseIdx - 1 + opts.route.phrases.length) % opts.route.phrases.length;
      customText = opts.route.phrases[activePhraseIdx].native;
      render();
    });
    container.querySelector('#ak-next-phrase')?.addEventListener('click', () => {
      activePhraseIdx = (activePhraseIdx + 1) % opts.route.phrases.length;
      customText = opts.route.phrases[activePhraseIdx].native;
      render();
    });

    // Shabd Forge wiring
    container.querySelectorAll<HTMLButtonElement>('[data-forge-jump]').forEach((b) => {
      b.onclick = () => {
        resetForgePuzzle(Number(b.dataset.forgeJump));
        render();
      };
    });
    container.querySelector('#forge-toggle-hint')?.addEventListener('click', () => {
      forgeShowHint = !forgeShowHint;
      render();
    });
    container.querySelectorAll<HTMLButtonElement>('[data-forge-pick]').forEach((b) => {
      b.onclick = () => {
        const puzzle = forgePuzzles[forgeIdx % forgePuzzles.length];
        if (!puzzle || forgeStatus === 'won') return;
        const poolIdx = Number(b.dataset.forgePick);
        if (forgePlacedIndices.includes(poolIdx) || forgePlacedIndices.length >= puzzle.answerTiles.length) {
          return;
        }
        const tile = puzzle.poolTiles[poolIdx];
        if (tile) speak(tile, puzzle.lang);
        forgePlacedIndices = [...forgePlacedIndices, poolIdx];
        evaluateForgeTray(puzzle);
        render();
      };
    });
    container.querySelectorAll<HTMLButtonElement>('[data-forge-remove]').forEach((b) => {
      b.onclick = () => {
        if (forgeStatus === 'won') return;
        const slotIdx = Number(b.dataset.forgeRemove);
        forgePlacedIndices = forgePlacedIndices.filter((_, i) => i !== slotIdx);
        forgeStatus = 'playing';
        render();
      };
    });
    const clearForge = () => {
      forgePlacedIndices = [];
      forgeStatus = 'playing';
      render();
    };
    container.querySelector('#forge-clear')?.addEventListener('click', clearForge);
    container.querySelector('#forge-clear-btn')?.addEventListener('click', clearForge);
    container.querySelector('#forge-undo')?.addEventListener('click', () => {
      if (forgePlacedIndices.length === 0 || forgeStatus === 'won') return;
      forgePlacedIndices = forgePlacedIndices.slice(0, -1);
      forgeStatus = 'playing';
      render();
    });
    container.querySelector('#forge-peek')?.addEventListener('click', () => {
      const puzzle = forgePuzzles[forgeIdx % forgePuzzles.length];
      if (!puzzle || forgeStatus === 'won') return;
      // Find the earliest slot that doesn't match and place the right unused tile!
      let mismatchAt = forgePlacedIndices.findIndex(
        (pIdx, sIdx) => puzzle.poolTiles[pIdx] !== puzzle.answerTiles[sIdx],
      );
      if (mismatchAt >= 0) {
        forgePlacedIndices = forgePlacedIndices.slice(0, mismatchAt);
      }
      const nextSlot = forgePlacedIndices.length;
      if (nextSlot >= puzzle.answerTiles.length) return;
      const needed = puzzle.answerTiles[nextSlot];
      const used = new Set(forgePlacedIndices);
      const foundIdx = puzzle.poolTiles.findIndex((t, i) => t === needed && !used.has(i));
      if (foundIdx >= 0) {
        forgePlacedIndices = [...forgePlacedIndices, foundIdx];
        evaluateForgeTray(puzzle);
        render();
      }
    });
    container.querySelector('#forge-prev')?.addEventListener('click', () => {
      resetForgePuzzle(forgeIdx - 1);
      render();
    });
    container.querySelector('#forge-skip')?.addEventListener('click', () => {
      resetForgePuzzle(forgeIdx + 1);
      render();
    });
    container.querySelector('#forge-next')?.addEventListener('click', () => {
      resetForgePuzzle(forgeIdx + 1);
      render();
    });
    container.querySelector('#forge-send-decoder')?.addEventListener('click', () => {
      const puzzle = forgePuzzles[forgeIdx % forgePuzzles.length];
      if (puzzle) customText = puzzle.targetNative;
      activeTab = 'decoder';
      render();
    });

    // 11-Lang Bridge wiring
    container.querySelectorAll<HTMLButtonElement>('[data-bridge-id]').forEach((b) => {
      b.onclick = () => {
        bridgeConceptId = b.dataset.bridgeId ?? bridgeConceptId;
        render();
      };
    });
    container.querySelectorAll<HTMLButtonElement>('[data-bridge-open]').forEach((b) => {
      b.onclick = () => {
        const key = b.dataset.bridgeOpen ?? pack.id;
        const word = b.dataset.bridgeWord ?? '';
        activeTab = 'decoder';
        switchScript(key, word);
      };
    });

    // Quiz wiring
    container.querySelectorAll<HTMLButtonElement>('[data-ak-ans]').forEach((b) => {
      b.onclick = () => {
        if (qSelected !== null) return;
        qSelected = b.dataset.akAns ?? '';
        if (qSelected === quiz[qIdx].correctRoman) qScore++;
        render();
      };
    });
    container.querySelector('#ak-quiz-next')?.addEventListener('click', () => {
      qSelected = null;
      qIdx++;
      if (qIdx >= quiz.length) {
        qDone = true;
        opts.onQuizComplete?.(qScore, quiz.length);
      }
      render();
    });
    container.querySelector('#ak-quiz-retry')?.addEventListener('click', () => {
      qIdx = 0;
      qScore = 0;
      qSelected = null;
      qDone = false;
      render();
    });
  }

  render();

  return {
    close,
    setTab: (tab: AksharaTab) => {
      activeTab = tab;
      render();
    },
    setScript: (scriptKey: string) => {
      switchScript(scriptKey);
    },
  };
}
