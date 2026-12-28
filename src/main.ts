import './ui/theme.css';
import './ui/design-system.css';
import {
  COACHES,
  type CoachId,
  type Phrase,
  type PlayerState,
  type RhymeClashResult,
  type RhymeClashSlipPair,
  type RoutePack,
  type TurnResponse,
} from '../shared/contracts';
import { ROUTES, routeById } from './content/index';
import { CULTURAL_GUESTS, lessonForPhrase, type CulturalGuest } from './content/lessons';
import { Soundscape } from './audio/soundscape';
import { bgmGate } from './audio/bgmGate';
import {
  BogieChatterBed,
  ProximityVoiceEngine,
  type ChatterLine,
  type ChorusKind,
} from './audio/proximityVoices';
import { MicCapture, MicError } from './audio/mic';
import { renderDepartureBoard } from './ui/panels';
import {
  renderLens,
  renderDialogue,
  renderTwinModal,
  updateMicWaveform,
  type DialogueHistoryEntry,
  type TeachingLesson,
} from './ui/dialogue';
import { renderSkillsDrawer, computeSpeechActStats } from './ui/skillsDrawer';
import { renderJourneyHub, type JourneyProgress } from './ui/worldActivities';
import type { LogbookHandle } from './ui/logbook';
import type { RhymeClashHandle } from './ui/rhymeClash';
import type { AksharaCompanionHandle, AksharaTab } from './ui/aksharaCompanion';
import type { AddaArcadeHandle, AddaTab } from './ui/addaArcade';
import { renderByokModal, getStoredApiKey, sarvamAuthHeaders, BYOK_CHANGED_EVENT } from './ui/byok';
import { startPreload, prefetchTier } from './game/preload';
import { renderOpeningCutscene } from './ui/openingCutscene';
import { homeButtonAction, isSveHistoryState, popAction, type SveView } from './ui/homeNav';
import { renderColdOpen } from './ui/coldOpen';
import { RADIO_STATIONS, stationIdForRoute, TrainRadio } from './audio/radio';
import type { KhidkiWindowHandle } from './ui/khidkiWindow';
import {
  checkDialogueAppliesKhidkiWord, KHIDKI_SONGS, khidkiSongForRouteOrCoach, loadKhidkiProgress,
} from './content/khidkiSongs';
import type { NotebookTab, QuestNotebookHandle } from './ui/questNotebook';
import {
  mountFlightRecorder,
  recordSarvamCall,
  type FlightRecorderHandle,
} from './ui/sarvamHud';
import { addWordToSrs, getAllSrsWords, getDueSrsWords, openChaiQuizModal } from './game/spacedRepetition';
import {
  anchorWordsForRoute,
  checkRecallMatch,
  funnyMisunderstanding,
  getRouteMasteryMap,
  getWordStage,
  hintLevelForStage,
  recordWordProgress,
  sarviNextStepText,
  type JourneyScene,
} from './game/wordMastery';
import { openArrivalFinalTest } from './ui/arrivalTest';
import type { RepairNotice } from './ui/dialogue';
import { openPostcardModal } from './ui/postcard';
import { openVoiceLabModal, playCoachDrama } from './ui/voiceLab';
import type { ScriptLangCode } from './content/aksharaData';
import { BOGIE_MYSTERIES } from './content/mysteries';
import {
  JOURNEY_OBJECTIVES,
  phraseForRole,
  officerOpenerForRole,
  choicesForRole,
  resolveNpcRole,
  type JourneyObjective,
  type MiniGameKind,
} from './content/npcGames';
import {
  renderCardDuelGame,
  renderTteCheckGame,
  renderTiffinGame,
  renderChaiRushGame,
} from './ui/miniGames';
import { resolveBulbulTransportLang, voiceForNpc } from './content/voices';
import { createState, applyAction, currentObjective, type GameAction } from './game/quests';
import { saveState, loadState } from './state/store';
import {
  addBadge,
  addRumor,
  addTelegram,
  loadApnaState,
  mergeServerApna,
  recordWordUse,
  registerOverheardWord,
  saveApnaState,
  seedLogbookWords,
  type ApnaState,
} from './state/apnaState';
import { hawkerOrder, tteCheck, dilemmaChoice } from './game/events';
import { announce, isTypingTarget } from './ui/access';
import { registerPanel, openPanelExclusive, closeAllPanels } from './ui/panelManager';
import {
  TopDownGame,
  type BiomeKind,
  type CoachZoneId,
  type NearestNpcInfo,
  type TopDownDebugStats,
} from './game/topdownEngine';

const app = document.getElementById('app')!;

function getOrCreateSessionId(): string {
  const key = 'sve_session_id';
  try {
    const existing = sessionStorage.getItem(key);
    if (existing && existing.trim()) return existing.trim().slice(0, 64);
  } catch {
    // ignore storage errors
  }
  const generated =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `sve-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  try {
    sessionStorage.setItem(key, generated);
  } catch {
    // ignore storage errors
  }
  return generated;
}

const sessionId = getOrCreateSessionId();

let route: RoutePack = ROUTES[0];
let state: PlayerState;
let apnaState: ApnaState = loadApnaState(ROUTES[0].id);
let game: TopDownGame | null = null;
let sound: Soundscape | null = null;
let proximityVoices: ProximityVoiceEngine | null = null;
let chatterBed: BogieChatterBed | null = null;
let trainRadio: TrainRadio | null = null;
let radioPanelOpen = false;
let cutsceneCleanup: (() => void) | null = null;
let lastProximityUpdateAt = 0;
const warmedVoiceKeys = new Set<string>();
let mic = new MicCapture();

let soundOn = false;
let voicesOn = true;
let serverKeyAvailable = false;
let requireKeyMode = false;
let liveMode = false;
let liveCapped = false;
let zoomMode: 'close' | 'fit' = 'close';
let debugOn = false;
let started = false;
let haltLeft = 0;
let haltDone = false;
let haltTimerId: number | null = null;
let toastTimer = 0;

let activeNpc: NearestNpcInfo | null = null;
let nearestNpcInfo: NearestNpcInfo | null = null;
let activeCoachZone: CoachZoneId = 'S2';
let currentPhrase: Phrase | null = null;
let currentAudio: HTMLAudioElement | null = null;
// Master mute silences live voices/chatter instantly, not just BGM layers.
bgmGate.subscribe((gate) => {
  if (!gate.masterMuted) { syncPauseState(); return; }
  try { window.speechSynthesis?.cancel(); } catch { /* no synth */ }
  if (currentAudio) { currentAudio.pause(); currentAudio = null; }
  proximityVoices?.setPaused(true);
  chatterBed?.setPaused(true);
});
let dialogueOpen = false;
let skillsOpen = false;
let modalOpen = false;
let activeMiniGameCleanup: (() => void) | null = null;
let activeLogbook: LogbookHandle | null = null;
let activeRhymeClash: RhymeClashHandle | null = null;
let activeAkshara: AksharaCompanionHandle | null = null;
let activeAdda: AddaArcadeHandle | null = null;
let activeKhidki: KhidkiWindowHandle | null = null;
let activeNotebook: QuestNotebookHandle | null = null;
let flightRecorder: FlightRecorderHandle | null = null;

// Code-splitting (PERF lane C): heavy panels dynamic-import() at first open
// instead of riding the initial bundle. overlayGen invalidates a pending
// panel load whenever another overlay opens/closes first, so a slow chunk
// can never render over whatever superseded it.
let overlayGen = 0;
const PANEL_LOADING_HTML =
  '<div role="status" style="padding:28px 36px;border-radius:16px;background:#f6ecd9;color:#3d2c17;font:600 15px system-ui,sans-serif">Loading…</div>';
function lazyPanel<T>(
  load: () => Promise<T>,
  render: (mod: T) => void,
  onDrop?: () => void,
): void {
  const gen = ++overlayGen;
  const host = document.getElementById('modal')!;
  host.innerHTML = PANEL_LOADING_HTML;
  load().then(
    (mod) => {
      if (gen !== overlayGen) { onDrop?.(); return; }
      host.innerHTML = ''; // logbook/rhymeClash appendChild without clearing
      render(mod);
    },
    () => {
      if (gen !== overlayGen) { onDrop?.(); return; }
      host.innerHTML = '';
      modalOpen = false;
      onDrop?.();
      syncPauseState();
      toast('That panel could not load — check your connection and tap again.');
    },
  );
}

// bolIntegration (Vanu + word powers + Conductor) loads at first boarding,
// not on the homepage. Coach entries before it lands queue in order and
// replay after mount (the module dedupes seen coaches itself).
type BolModule = typeof import('./ui/bolIntegration');
let bolModule: BolModule | null = null;
let bolLoad: Promise<BolModule> | null = null;
let bolMountGen = 0;
const bolCoachQueue: string[] = [];
function loadBol(): Promise<BolModule> {
  bolLoad ??= import('./ui/bolIntegration').then(
    (m) => { bolModule = m; return m; },
    (e: unknown) => { bolLoad = null; throw e; },
  );
  return bolLoad;
}
function bolCoachEnteredLazy(zone: string): void {
  if (bolModule) bolModule.bolCoachEntered(zone);
  else bolCoachQueue.push(zone);
}

// Quest HUD counter lives in the lazy questNotebook chunk; the button keeps
// its default label until the chunk lands, then updateSkillsBtn re-runs.
type QuestCountFn = typeof import('./ui/questNotebook')['mainQuestProgressCount'];
let questCountFn: QuestCountFn | null = null;
let questCountLoading = false;
function ensureQuestCount(): void {
  if (questCountFn || questCountLoading) return;
  questCountLoading = true;
  void import('./ui/questNotebook').then(
    (m) => { questCountFn = m.mainQuestProgressCount; questCountLoading = false; updateSkillsBtn(); },
    () => { questCountLoading = false; },
  );
}
let activeDramaStop: (() => void) | null = null;
let lastRepairNotice: RepairNotice | undefined;
let lastPronunciation: { heard: string; target: string; ratio: number; slowText?: string; product?: 'dictate' | 'saaras' } | undefined;
let docMenuClickHandler: ((ev: MouseEvent) => void) | null = null;
const completedObjectivesByRoute = new Map<string, Set<string>>();
let isRecording = false;
let micMessage = '';
let micIsError = false;
let spaceHeldForMic = false;

const histories = new Map<string, DialogueHistoryEntry[]>();
const hist = (npcName: string): DialogueHistoryEntry[] => {
  if (!histories.has(npcName)) histories.set(npcName, []);
  return histories.get(npcName)!;
};

const litKeys = new Set<string>();

// Check server mode honestly on load (zero credits spent)
let healthSeq = 0;
function refreshServerHealth(): void {
  // BYOK save fires the changed event twice (clear, then set): only the
  // latest request may write liveMode, so a stale no-key reply landing
  // last cannot clobber the truth.
  const seq = ++healthSeq;
  fetch('/api/turn', { headers: { ...sarvamAuthHeaders() } })
    .then((r) => r.json())
    .then((j) => {
      if (seq !== healthSeq) return;
      liveMode = !!(j?.live ?? j?.mode === 'live');
      liveCapped = !!j?.capped;
      serverKeyAvailable = !!j?.hasServerKey;
      requireKeyMode = !!j?.requireKey;
      updateModePill();
      if (liveMode && started && voicesOn && state) {
        void warmAmbientVoices(state.coach, route.halt);
      }
    })
    .catch(() => {
      if (seq !== healthSeq) return;
      liveMode = false;
      updateModePill();
    });
}
refreshServerHealth();
// Key saved/removed anywhere (modal, other tab flow) → re-ask the server
// with the new header state; liveMode is only ever what health reports.
window.addEventListener(BYOK_CHANGED_EVENT, () => refreshServerHealth());

function coachIndex(c: CoachId): number {
  return Math.max(0, COACHES.findIndex((k) => k.id === c));
}

function normalizeCoach(c: string | undefined): CoachId {
  const upper = (c ?? 'S2').toUpperCase();
  if (upper === 'D1') return 'S2';
  if (upper === 'A1' || upper === 'B2' || upper === 'S2' || upper === 'PC' || upper === 'PLATFORM') {
    return upper;
  }
  return 'S2';
}

function normalizeCoachZone(c: string | undefined): CoachZoneId {
  const upper = (c ?? 'S2').toUpperCase();
  if (
    upper === 'A1' ||
    upper === 'B2' ||
    upper === 'S2' ||
    upper === 'D1' ||
    upper === 'PC' ||
    upper === 'PLATFORM'
  ) {
    return upper;
  }
  return 'S2';
}

const CHALLENGE_LABELS: Record<string, string> = {
  haggle: 'Haggle Duel',
  'berth-swap': 'Berth Swap',
  'cinema-punchline': 'Cinema Punchline',
  antakshari: 'Antakshari Rhyme',
  'tte-check': 'TTE Check',
  'tiffin-etiquette': 'Tiffin Etiquette',
};

function findGuestForNpc(npc: NearestNpcInfo): CulturalGuest | undefined {
  const idLow = (npc.archetypeId || npc.id || '').toLowerCase();
  const nameLow = npc.name.toLowerCase();
  return CULTURAL_GUESTS.find((g) => {
    const gId = g.id.toLowerCase();
    const gName = g.name.toLowerCase();
    return (
      idLow === gId ||
      idLow.includes(gId) ||
      gId.includes(idLow) ||
      nameLow.includes(gName) ||
      gName.includes(nameLow)
    );
  });
}

function getCompletedObjectives(): Set<string> {
  let set = completedObjectivesByRoute.get(route.id);
  if (!set) {
    set = new Set<string>();
    try {
      const raw = localStorage.getItem(`sve_obj_${route.id}`);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) arr.forEach((id) => { if (typeof id === 'string') set!.add(id); });
      }
    } catch { /* ignore storage errors */ }
    completedObjectivesByRoute.set(route.id, set);
  }
  return set;
}

function saveCompletedObjectives(): void {
  try {
    localStorage.setItem(`sve_obj_${route.id}`, JSON.stringify([...getCompletedObjectives()]));
  } catch { /* ignore storage errors */ }
}

function getActiveObjective(): JourneyObjective | null {
  const done = getCompletedObjectives();
  return JOURNEY_OBJECTIVES.find((o) => !done.has(o.id)) ?? null;
}

function markObjectiveComplete(_gameKind: MiniGameKind): void {
  updateObjectiveUi();
  if (state) toast(`Next: ${currentObjective(state).label}`);
}

function objectivePillLabel(obj: JourneyObjective): string {
  switch (obj.gameKind) {
    case 'card-duel': return 'Beat Card Squad (S2)';
    case 'tiffin': return "Ajji's Tiffin Feast (B2)";
    case 'chai-rush': return 'Hawker Haggle (Aisle)';
    case 'tte-check': return 'TTE Ticket Stamp (PC)';
    default: return obj.shortTitle;
  }
}

function updateObjectiveUi(): void {
  const obj = state ? currentObjective(state) : null;
  const active = obj && !obj.complete
    ? JOURNEY_OBJECTIVES.find((o) => o.stampIndex === obj.stampIndex) ?? null : null;
  game?.setObjectiveNpc(active ? active.npcMatch[0] : null);
  const pausedOverlay = dialogueOpen || skillsOpen || modalOpen;
  game?.setSarviHint(pausedOverlay || !state ? null : sarviNextStepText(state, route, normalizeCoach(activeCoachZone)));
  const el = document.getElementById('objective-pill');
  if (!el || !obj) return;
  const pips = [0,1,2].map((i) =>
    `<span class="sve-objective-pip${state.stamps[i] ? ' is-done' : ''}"></span>`).join('');
  if (obj.complete) {
    el.classList.add('is-complete');
    el.innerHTML = `<span class="sve-objective-dot" aria-hidden="true"></span><span class="sve-objective-pips" aria-hidden="true">${pips}</span><span class="sve-objective-text"><strong>${obj.label}</strong></span>`;
    return;
  }
  el.classList.remove('is-complete');
  el.innerHTML = `<span class="sve-objective-dot" aria-hidden="true"></span><span class="sve-objective-pips" aria-hidden="true">${pips}</span><span class="sve-objective-text">${obj.label}</span>${active ? '<button type="button" class="sve-objective-go" id="btn-objective-go">Go →</button>' : ''}`;
  const goBtn = document.getElementById('btn-objective-go');
  if (goBtn && active) {
    goBtn.onclick = () => {
      if (!game) return;
      const focused = game.focusNpc(active.npcMatch[0]);
      if (focused) { updateLens(nearestNpcInfo); openMiniGame(active.gameKind, focused); }
      else { game.jumpToCoach(active.coach === 'AISLE' ? 'S2' : active.coach); toast(`Head to Coach ${active.coach} to find ${active.npcName}!`); }
    };
  }
}

function phraseForNpc(npc: NearestNpcInfo): Phrase {
  return phraseForRole(route, npc.archetypeId || npc.id || npc.name);
}

function choicesForNpc(npc: NearestNpcInfo): Phrase[] {
  return choicesForRole(route, npc.archetypeId || npc.id || npc.name);
}

function miniGameKindForNpc(npc: NearestNpcInfo): MiniGameKind | null {
  const role = resolveNpcRole(npc.archetypeId || npc.id || npc.name);
  if (role === 'card-squad') return 'card-duel';
  if (role === 'ajji') return 'tiffin';
  if (role === 'chai-wallah') return 'chai-rush';
  if (role === 'tte') return 'tte-check';
  return null;
}

function fallbackSpeechSynth(
  text: string,
  npcName?: string,
  langOverride?: ScriptLangCode,
): void {
  if (!voicesOn || bgmGate.isMasterMuted) return;
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const targetLang: ScriptLangCode = langOverride ?? route.lang;
    const voice = voiceForNpc(npcName ?? 'Passenger', targetLang);
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = targetLang;
    utter.rate = Math.max(0.75, Math.min(1.25, voice.pace));
    utter.pitch = Math.max(0.75, Math.min(1.25, 1 + voice.pitch * 0.4));
    window.speechSynthesis.speak(utter);
  } catch {
    // Graceful no-op if Web Speech API is unavailable
  }
}

// rhymeClashes content loads lazily (seeding + rhyme panel only). The seed
// callback is registered on the shared promise before any panel open can
// register its render, so logbook/rhyme always see seeded state; the ref
// guard drops a seed whose route was already switched away from.
type RhymeContent = typeof import('./content/rhymeClashes');
let rhymeContentLoad: Promise<RhymeContent> | null = null;
function loadRhymeContent(): Promise<RhymeContent> {
  rhymeContentLoad ??= import('./content/rhymeClashes').catch((e: unknown) => {
    rhymeContentLoad = null;
    throw e;
  });
  return rhymeContentLoad;
}

function initApnaStateForRoute(routeId: string): void {
  apnaState = loadApnaState(routeId);
  const seededState = apnaState;
  void loadRhymeContent().then(
    ({ logbookWordsForRoute, telegramsForRoute }) => {
      if (apnaState !== seededState) return; // route switched while loading
      seedLogbookWords(apnaState, logbookWordsForRoute(routeId));
      if (apnaState.telegrams.length === 0) {
        const seeded = telegramsForRoute(routeId);
        for (let i = seeded.length - 1; i >= 0; i--) {
          addTelegram(apnaState, seeded[i]);
        }
      }
      saveApnaState(routeId, apnaState);
    },
    () => { /* seeding retries on next board; panels surface load errors */ },
  );
  saveApnaState(routeId, apnaState);
}

function openByokGate(required: boolean, reason?: string, onReady?: () => void): void {
  let host = document.getElementById('byok-host');
  if (!host) {
    host = document.createElement('div');
    host.id = 'byok-host';
    document.body.appendChild(host);
  }
  modalOpen = started;
  if (started) syncPauseState();
  renderByokModal(host, {
    required,
    serverKeyAvailable,
    reason,
    onValidated: (key) => {
      modalOpen = false;
      if (started) syncPauseState();
      if (key) {
        // Honest: liveMode comes from /api/turn health with the new key
        // header, never assumed from validation alone.
        refreshServerHealth();
        toast('🔑 Sarvam API key verified! Live express unlocked.');
        onReady?.();
      }
    },
    onClose: () => {
      modalOpen = false;
      if (started) syncPauseState();
    },
  });
}

async function postTurnApi(payload: Record<string, unknown>): Promise<Response> {
  const t0 = performance.now();
  const kind = typeof payload.kind === 'string' ? payload.kind : 'turn';
  const npc = typeof payload.npc === 'string' ? payload.npc : undefined;
  const res = await fetch('/api/turn', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...sarvamAuthHeaders() },
    body: JSON.stringify({ ...payload, sessionId }),
  });
  const latencyMs = Math.round(performance.now() - t0);
  if (res.status === 401) {
    recordSarvamCall({ kind, models: ['auth'], npc, source: 'error', latencyMs, creditsSpent: 0, note: 'API key required' });
    // Background kinds never wall the player; only explicit live actions prompt.
    const background = ['apna_state','ambient','ambient_voices','generate_event','models'].includes(kind);
    if (!background) openByokGate(false, 'That live conversation needs your Sarvam key — the scripted journey keeps running without it.');
    return res;
  }
  void res.clone().json().then((j: Record<string, unknown>) => {
    const models = new Set<string>();
    if (typeof j.modelUsed === 'string' && j.modelUsed) models.add(j.modelUsed);
    if (kind === 'turn') {
      if (j.prism) models.add('sarvam-prism');
      if (j.audioUrl || j.speakerUsed) models.add('bulbul:v4-flash');
      if (Array.isArray(j.reviewWords) && j.reviewWords.length) models.add('embeddinggemma-2');
      if (!models.size) models.add('sarvam-105b-conversations');
    } else if (kind === 'speak') {
      models.add('bulbul:v4-flash');
    } else if (kind === 'transcribe') {
      models.add(j.product === 'dictate' ? 'dictate:v1' : 'saaras:v4');
    } else if (kind === 'khidki_explain' || kind === 'khidki_verse' || kind === 'ambient_voices' || kind === 'ambient') {
      models.add('sarvam-105b-conversations');
    } else if (kind === 'ivc_clone' || kind === 'ivc_speak' || kind === 'ivc_delete') {
      models.add('ivc');
    }
    const rawSrc = j.capped === true ? 'mock' : j.cached === true ? 'cache' : j.source === 'live' ? 'live' : j.source === 'mock' ? 'mock' : res.ok ? 'mock' : 'error';
    const speaker = typeof j.speakerUsed === 'string' ? j.speakerUsed : undefined;
    const creditsSpent = typeof j.creditsSpent === 'number' ? j.creditsSpent : 0;
    recordSarvamCall({
      kind,
      models: [...models],
      speaker,
      npc,
      source: rawSrc,
      latencyMs,
      creditsSpent,
      note: Array.isArray(j.reviewWords) && j.reviewWords.length
        ? `EmbedGemma recalled ${j.reviewWords.length} word(s)`
        : j.product === 'dictate'
          ? 'Dictate vocabulary-cleaned'
          : undefined,
    });
    if (npc && (speaker || models.size > 0)) {
      game?.setNpcVoiceMeta(npc, {
        speaker,
        latencyMs,
        source: rawSrc,
        models: [...models].slice(0, 2).join(' + '),
      });
    }
  }).catch(() => { /* ignore non-JSON body */ });
  return res;
}

async function auditionVoiceLine(input: {
  text: string;
  lang: ScriptLangCode;
  npc: string;
  coach: CoachId;
  speaker?: string;
  pace?: number;
  pitch?: number;
  /**
   * Default true: play the synthesized line here. Callers that play the
   * returned audioUrl themselves (Coach Drama's panned player) pass
   * false — otherwise the line sounds twice, overlapping (fix round 2).
   */
  play?: boolean;
}): Promise<{ audioUrl?: string; speakerUsed?: string; latencyMs: number; source: string } | null> {
  const t0 = performance.now();
  try {
    const res = await postTurnApi({
      kind: 'speak',
      text: input.text,
      lang: resolveBulbulTransportLang(input.lang),
      npc: input.npc,
      coach: input.coach,
      speaker: input.speaker,
      pace: input.pace,
      pitch: input.pitch,
    });
    if (!res.ok) return null;
    const j = (await res.json()) as { audioUrl?: string; speakerUsed?: string; source?: string; cached?: boolean };
    if (j.audioUrl && input.play !== false) playAudio(j.audioUrl, 1);
    return {
      audioUrl: j.audioUrl,
      speakerUsed: j.speakerUsed,
      latencyMs: Math.round(performance.now() - t0),
      source: j.cached ? 'cache' : (j.source ?? 'mock'),
    };
  } catch {
    return null;
  }
}

function openVoiceLab(initialNpc?: string, initialText?: string): void {
  if (!started) return;
  closeDialogue();
  closeActiveOverlays();
  modalOpen = true;
  syncPauseState();
  const host = document.getElementById('modal')!;
  const cleanup = openVoiceLabModal(host, {
    route,
    initialNpc,
    initialText,
    onAudition: async ({ text, speakerId, npcLabel, pace, pitch }) => {
      const r = await auditionVoiceLine({
        text,
        lang: route.lang,
        npc: npcLabel,
        coach: normalizeCoach(activeCoachZone),
        speaker: speakerId,
        pace,
        pitch,
      });
      return r ? { speakerUsed: r.speakerUsed, latencyMs: r.latencyMs, source: r.source } : null;
    },
    onClose: () => {
      activeMiniGameCleanup = null;
      modalOpen = false;
      syncPauseState();
    },
  });
  activeMiniGameCleanup = cleanup;
}

function openPostcard(): void {
  if (!started) return;
  closeDialogue();
  closeActiveOverlays();
  modalOpen = true;
  syncPauseState();
  const host = document.getElementById('modal')!;
  activeMiniGameCleanup = openPostcardModal(host, {
    state,
    route,
    apnaState,
    onClose: () => {
      activeMiniGameCleanup = null;
      modalOpen = false;
      syncPauseState();
    },
  });
}

function openChaiQuiz(hostEl?: HTMLElement): void {
  const words = [...getDueSrsWords(), ...getAllSrsWords().filter((w) => !getDueSrsWords().some((d) => d.id === w.id))];
  if (words.length === 0) {
    toast('Clip a word off any fogged window first — then your 30-sec Chai Quiz unlocks!');
    return;
  }
  const host = hostEl ?? document.getElementById('modal');
  if (!host) return;
  if (started) {
    closeDialogue();
    closeActiveOverlays();
    modalOpen = true;
    syncPauseState();
  }
  const cleanup = openChaiQuizModal(host, {
    words,
    onPlayWord: (w, pace) => {
      void auditionVoiceLine({
        text: w.native,
        lang: w.lang,
        npc: 'Ajji',
        coach: 'B2',
        pace: pace ?? 1,
      });
    },
    onComplete: (score, total) => {
      if (started) {
        state.xp = (state.xp ?? 0) + score * 15;
        saveState(state);
        updateSkillsBtn();
      }
      toast(`☕ Chai Quiz done: ${score}/${total} recalled (+${score * 15} XP)!`);
    },
    onClose: () => {
      if (started) {
        activeMiniGameCleanup = null;
        modalOpen = false;
        syncPauseState();
      }
    },
  });
  if (started) activeMiniGameCleanup = cleanup;
}

function toggleCoachDrama(): void {
  if (!started) return;
  if (activeDramaStop) {
    activeDramaStop();
    activeDramaStop = null;
    return;
  }
  const stage = document.getElementById('stage-wrap');
  if (!stage) return;
  const coach = normalizeCoach(activeCoachZone);
  void playCoachDrama({
    host: stage,
    route,
    coach,
    voicesEnabled: () => voicesOn && !bgmGate.isMasterMuted,
    fetchAudioUrl: async (line) => {
      // Voices-off: don't synthesize (or spend) for a line that must
      // stay silent; the drama bar still shows the line as text.
      if (!voicesOn || bgmGate.isMasterMuted) return {};
      const res = await auditionVoiceLine({
        text: line.native,
        lang: route.lang,
        npc: line.npc,
        coach,
        // Drama plays the returned URL through its panned player;
        // audition must not also play it here (double-play).
        play: false,
      });
      return { audioUrl: res?.audioUrl, speakerUsed: res?.speakerUsed };
    },
    onSpeakerChange: (npc) => game?.setSpeakingNpc(npc),
    onStop: () => { activeDramaStop = null; },
  }).then((stop) => {
    activeDramaStop = stop;
  });
}

function toggleXRayMode(): void {
  if (!game) return;
  const next = !game.getXRayMode();
  game.setXRayMode(next);
  document.getElementById('btn-xray')?.classList.toggle('is-on', next);
  toast(next ? '🔬 Sarvam X-Ray ON — showing every NPC’s live model & Bulbul voice!' : 'Sarvam X-Ray OFF — auto-badges on active speaker only.');
}

async function warmAmbientVoices(coach: CoachId, stationName?: string): Promise<void> {
  if (!liveMode || !voicesOn || !chatterBed) return;
  const st = (stationName ?? route.halt).trim();
  const key = `${route.id}|${route.lang}|${coach}|${st}`;
  if (warmedVoiceKeys.has(key)) return;
  warmedVoiceKeys.add(key);
  try {
    const res = await postTurnApi({
      kind: 'ambient_voices',
      routeId: route.id,
      lang: route.lang,
      coach,
      stationName: st,
    });
    if (!res.ok) return;
    const data = (await res.json()) as { lines?: ChatterLine[] };
    if (Array.isArray(data?.lines) && data.lines.length > 0 && chatterBed) {
      chatterBed.feedAiLines(data.lines);
    }
  } catch {
    // Graceful no-op when offline
  }
}

async function hydrateApnaStateFromServer(routeId: string): Promise<void> {
  try {
    const res = await postTurnApi({ kind: 'apna_state' });
    if (!res.ok) return;
    const snap = await res.json();
    if (route.id !== routeId) return;
    mergeServerApna(apnaState, snap);
    saveApnaState(routeId, apnaState);
  } catch {
    // Graceful no-op when offline
  }
}

function recordOverheardFromPhrase(
  p: Phrase,
  npc: NearestNpcInfo | null,
  includeGloss: boolean,
): void {
  const native = p.word.native.trim();
  if (!native) return;
  const existing = Object.values(apnaState.logbook).find(
    (e) => e.native === native || e.wordId === p.id,
  );
  const wordId = existing?.wordId ?? p.id;
  const prevClueCount = existing?.heardClues.length ?? 0;
  const speaker = npc?.name ?? p.speaker;
  const coach = npc?.coach ?? p.coach;
  const heardLine = (npc?.line || p.native).trim();
  const clue = heardLine ? `${coach} · ${speaker}: overheard "${heardLine}"` : undefined;
  const entry = registerOverheardWord(apnaState, {
    wordId,
    native,
    phonetic: p.word.phonetic,
    ...(includeGloss ? { gloss: p.word.gloss } : {}),
    coach,
    speaker,
    ...(clue ? { clue } : {}),
  });
  if (!existing || entry.heardClues.length !== prevClueCount) {
    saveApnaState(route.id, apnaState);
  }
}

function markSealedWordInApna(word: string): void {
  const clean = word.trim();
  if (!clean) return;
  const match =
    apnaState.logbook[clean] ??
    Object.values(apnaState.logbook).find((e) => e.native === clean || e.wordId === clean);
  recordWordUse(apnaState, match?.wordId ?? clean, true);
  saveApnaState(route.id, apnaState);
}

function updateSoundBtn(): void {
  const btn = document.getElementById('btn-sound');
  if (!btn) return;
  btn.textContent = soundOn ? '🔊 Sound' : '🔇 Sound';
  btn.classList.toggle('is-on', soundOn);
  btn.setAttribute('aria-pressed', String(soundOn));
}

function updateVoiceBtn(): void {
  const btn = document.getElementById('btn-voice');
  if (!btn) return;
  btn.textContent = voicesOn ? '🔊 Voices' : '🔇 Voices';
  btn.classList.toggle('is-on', voicesOn);
  btn.setAttribute('aria-pressed', String(voicesOn));
}

async function speakForNpc(
  text: string,
  npcName?: string,
  langOverride?: ScriptLangCode,
): Promise<void> {
  const clean = text.trim();
  if (!clean || !voicesOn || bgmGate.isMasterMuted) return;

  const requestedLang: ScriptLangCode = langOverride ?? route.lang;
  const transportLang = resolveBulbulTransportLang(requestedLang);
  const coach = normalizeCoach(
    npcName?.toLowerCase().includes('tte') ? 'PC'
      : npcName?.toLowerCase().includes('ajji') ? 'B2'
        : state?.coach ?? 'S2',
  );

  if (proximityVoices && voicesOn) {
    const ok = await proximityVoices.speakDirect(
      npcName ?? 'Passenger',
      clean,
      transportLang,
      coach,
    );
    if (ok) return;
  }
  if (bgmGate.isMasterMuted) return; // muted mid-fetch: stay silent
  fallbackSpeechSynth(clean, npcName, requestedLang);
}

function closeActiveOverlays(): void {
  closeAllPanels();
  overlayGen++; // a panel chunk still in flight must not render after this
  if (activeLogbook) {
    const handle = activeLogbook;
    activeLogbook = null;
    handle.close();
  }
  if (activeRhymeClash) {
    const handle = activeRhymeClash;
    activeRhymeClash = null;
    handle.close();
  }
  if (activeAkshara) {
    const handle = activeAkshara;
    activeAkshara = null;
    handle.close();
  }
  if (activeAdda) {
    const handle = activeAdda;
    activeAdda = null;
    handle.close();
  }
  if (activeKhidki) {
    const handle = activeKhidki;
    activeKhidki = null;
    handle.destroy();
    trainRadio?.duck(false);
  }
  if (activeNotebook) {
    const handle = activeNotebook;
    activeNotebook = null;
    handle.destroy();
  }
  if (activeMiniGameCleanup) {
    activeMiniGameCleanup();
    activeMiniGameCleanup = null;
  }
  if (relayCleanup) {
    // Esc during Adhuri relay: remove the full-screen host too, or the
    // player is trapped under an empty cream sheet with modalOpen=false.
    const cleanup = relayCleanup;
    relayCleanup = null;
    cleanup();
  }
  const modal = document.getElementById('modal');
  if (modal) modal.innerHTML = '';
}

function closeMiniGame(): void {
  closeActiveOverlays();
  modalOpen = false;
  syncPauseState();
}

function syntheticNpcForKind(kind: MiniGameKind): NearestNpcInfo {
  if (kind === 'card-duel') {
    return {
      id: 'card-squad', archetypeId: 'college-card-squad', name: 'College Card Squad',
      role: 'Coach S2 · Side Berth 15', coach: 'S2', sprite: 'card_squad',
      line: '', gloss: '', x: 0, y: 0, dist: 0,
    };
  }
  if (kind === 'tiffin') {
    return {
      id: 'ajji', archetypeId: 'ajji', name: 'Grandmother Ajji',
      role: 'Coach B2 · Bay 2', coach: 'B2', sprite: 'ajji_seated',
      line: '', gloss: '', x: 0, y: 0, dist: 0,
    };
  }
  if (kind === 'chai-rush') {
    return {
      id: 'chai-wallah', archetypeId: 'chai-wallah', name: 'Chai Wallah',
      role: 'Roaming Aisle', coach: 'AISLE', sprite: 'chai_right_a',
      line: route.hawkerCry.native, gloss: route.hawkerCry.gloss, x: 0, y: 0, dist: 0,
    };
  }
  return {
    id: 'tte', archetypeId: 'tte', name: 'TTE · Ticket Checker',
    role: 'Coach PC · Vestibule', coach: 'PC', sprite: 'tte_stand',
    line: '', gloss: '', x: 0, y: 0, dist: 0,
  };
}

function openMiniGame(kind: MiniGameKind, npc?: NearestNpcInfo): void {
  const targetNpc = npc ?? syntheticNpcForKind(kind);
  closeDialogue();
  closeActiveOverlays();
  if (kind === 'chai-rush') sound?.cupClink();

  modalOpen = true;
  syncPauseState();
  sound?.duck(true);

  const host = document.getElementById('modal')!;
  const baseOpts = {
    route,
    npcName: targetNpc.name,
    onSpeak: (text: string, npcName?: string) => speakForNpc(text, npcName ?? targetNpc.name),
    onSwitchToChat: () => {
      closeMiniGame();
      if (kind === 'chai-rush') {
        openChatForHawker();
      } else {
        openDialogue(targetNpc);
      }
    },
    onClose: () => {
      closeMiniGame();
      sound?.duck(false);
    },
    onStampSound: () => sound?.stampThud(),
    onCoinSound: () => sound?.coinClink(),
    onCardSound: () => sound?.cardSlap(),
    onChimeSound: () => sound?.coinClink(),
  };

  if (kind === 'card-duel') {
    activeMiniGameCleanup = renderCardDuelGame(host, {
      ...baseOpts,
      onComplete: (res) => {
        if (!res.won) return;
        state.xp = (state.xp ?? 0) + res.xp;
        state.wallet = (state.wallet ?? 0) + res.bonusCoins;
        sound?.coinClink();
        checkMysteryAdvance(targetNpc.name);
        saveState(state);
        updateSkillsBtn();
        markObjectiveComplete('card-duel');
        toast(`🃏 Card Squad beaten! +${res.xp} XP · +₹${res.bonusCoins}`);
      },
    });
  } else if (kind === 'tiffin') {
    activeMiniGameCleanup = renderTiffinGame(host, {
      ...baseOpts,
      onComplete: (res) => {
        if (!res.won) return;
        state.xp = (state.xp ?? 0) + res.xp;
        sound?.stampThud();
        if (!state.stamps[1]) {
          act({ type: 'dilemma', success: true, coach: 'B2' });
        }
        checkMysteryAdvance(targetNpc.name);
        saveState(state);
        updateSkillsBtn();
        markObjectiveComplete('tiffin');
        toast(`🍱 Ajji's Tiffin Feast cleared! +${res.xp} XP · Brass Pickle Clue!`);
      },
    });
  } else if (kind === 'chai-rush') {
    activeMiniGameCleanup = renderChaiRushGame(host, {
      ...baseOpts,
      onComplete: (res) => {
        if (!res.won) return;
        state.xp = (state.xp ?? 0) + res.xp;
        sound?.coinClink();
        const phrase = phraseForRole(route, 'chai-wallah');
        if (!state.stamps[0]) {
          act({ type: 'order', item: route.foods[0].name, price: res.total, coach: 'S2', word: phrase.word });
          act({ type: 'negotiate', coach: 'S2', word: phrase.word, saved: res.saved });
        }
        checkMysteryAdvance(targetNpc.name);
        saveState(state);
        updateSkillsBtn();
        markObjectiveComplete('chai-rush');
        toast(`☕ Haggle won! Saved ₹${res.saved} · +${res.xp} XP`);
      },
    });
  } else if (kind === 'tte-check') {
    activeMiniGameCleanup = renderTteCheckGame(host, {
      ...baseOpts,
      coach: 'PC',
      onComplete: (res) => {
        if (!res.won) return;
        state.xp = (state.xp ?? 0) + res.xp;
        sound?.stampThud();
        if (!state.stamps[2]) {
          act({ type: 'tte', success: true, coach: 'PC' });
        }
        checkMysteryAdvance(targetNpc.name);
        saveState(state);
        updateSkillsBtn();
        markObjectiveComplete('tte-check');
        toast(`STAMPED ✓ TTE Verified all 3 gates! +${res.xp} XP`);
      },
    });
  }
}

function openLogbook(): void {
  if (!started) return;
  closeDialogue();
  closeActiveOverlays();
  if (skillsOpen) {
    const sd = document.getElementById('skills-drawer');
    if (sd) sd.innerHTML = '';
    skillsOpen = false;
  }

  modalOpen = true;
  syncPauseState();

  lazyPanel(() => Promise.all([import('./ui/logbook'), loadRhymeContent()]), ([{ renderLogbook }]) => {
    const host = document.getElementById('modal')!;
    activeLogbook = renderLogbook(host, {
      state: apnaState,
      route,
      lang: route.lang,
      knownNpcs: game?.getProximityNpcs().map((n) => n.name),
      onSpeak: (text, npcName) => speakForNpc(text, npcName),
      onGuessChange: () => saveApnaState(route.id, apnaState),
      onGenerateTelegram: async () => {
        const res = await postTurnApi({
          kind: 'generate_event',
          routeId: route.id,
          lang: route.lang,
          stationName: route.halt,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const j = await res.json();
        if (j?.apna) {
          mergeServerApna(apnaState, j.apna);
          saveApnaState(route.id, apnaState);
        }
        sound?.telegramChime();
        if (j?.telegram) {
          return { telegram: j.telegram, rumor: j.rumor, apna: j.apna };
        }
        return null;
      },
      onClose: () => {
        activeLogbook = null;
        modalOpen = false;
        syncPauseState();
      },
    });
  });
}

function openRhymeClash(npc?: NearestNpcInfo): void {
  if (!started) return;
  const target = npc ?? nearestNpcInfo ?? syntheticNpcForKind('card-duel');

  closeDialogue();
  closeActiveOverlays();
  if (skillsOpen) {
    const sd = document.getElementById('skills-drawer');
    if (sd) sd.innerHTML = '';
    skillsOpen = false;
  }

  modalOpen = true;
  syncPauseState();

  lazyPanel(
    () => Promise.all([import('./ui/rhymeClash'), loadRhymeContent()]),
    ([{ renderRhymeClash }, { rhymeClashForNpc }]) => {
      const clash = rhymeClashForNpc(route.id, target.archetypeId || target.id || target.name);
    const matchingEntry = Object.values(apnaState.logbook).find((entry) =>
      clash.acceptedTerms.some(
        (term) =>
          term.trim() &&
          (entry.native === term.trim() || entry.phonetic.toLowerCase() === term.trim().toLowerCase()),
      ),
    );
    const targetWordId = matchingEntry?.wordId;

    const slipPairs: RhymeClashSlipPair[] = [];
    const seenHeard = new Set<string>();
    for (const p of clash.slipPairs) {
      for (const candidate of [p.slipNative, p.slipPhonetic]) {
        const heard = candidate?.trim();
        if (!heard || seenHeard.has(heard) || slipPairs.length >= 20) continue;
        seenHeard.add(heard);
        slipPairs.push({
          heard,
          intended: heard === p.slipNative ? p.intendedNative : p.intendedPhonetic,
          badgeTitle: p.badgeTitle,
          badgeIcon: p.badgeIcon,
          rumorText: p.rumorLine,
        });
      }
    }

    let chorusPlayedForVerdict = false;
    const host = document.getElementById('modal')!;
    activeRhymeClash = renderRhymeClash(host, {
      clash: {
        id: clash.id,
        title: clash.title,
        npcKey: clash.npcKey,
        npcName: clash.npcName,
        coach: clash.coach,
        setupNative: clash.setupNative,
        setupPhonetic: clash.setupPhonetic,
        setupContext: `${clash.npcName} · Coach ${clash.coach} — finish the beat!`,
        blankLineNative: clash.blankLineNative,
        blankLinePhonetic: clash.blankLinePhonetic,
        blankSlotHint: clash.blankSlotHint,
        jugaadBluff: clash.jugaadBluff,
        targetWordId,
        targetNative: matchingEntry?.native ?? clash.acceptedTerms[0],
      },
      route,
      lang: route.lang,
      apnaState,
      onSubmit: async (text, mode) => {
        chorusPlayedForVerdict = false;
        const hintStripped = Boolean(targetWordId && apnaState.logbook[targetWordId]?.hintStripped);
        const res = await postTurnApi({
          kind: 'rhyme_clash',
          routeId: route.id,
          lang: route.lang,
          coach: normalizeCoach(clash.coach),
          npc: clash.npcName,
          hookPrompt: `${clash.setupNative}\n${clash.blankLineNative}`,
          expectedHint: clash.blankSlotHint,
          acceptedTerms: clash.acceptedTerms,
          slipPairs,
          playerText: text,
          mode,
          hintStripped,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const j = (await res.json()) as RhymeClashResult;

        if (j.apna) {
          mergeServerApna(apnaState, j.apna);
        }
        if (j.sealedWord) {
          markSealedWordInApna(j.sealedWord);
          toast(`✨ Sealed in gold! "${j.sealedWord}"`);
        }
        saveApnaState(route.id, apnaState);

        if (j.newBadge) {
          toast(`🏷️ Gossip Badge: ${j.newBadge.icon ? `${j.newBadge.icon} ` : ''}${j.newBadge.title}`);
        }
        if (j.newRumor) {
          toast(`🗣️ Rumor spread: ${j.newRumor}`);
        }

        if (
          j.chorusEvent === 'cheer' ||
          j.chorusEvent === 'laugh' ||
          j.chorusEvent === 'gasp' ||
          j.chorusEvent === 'snap'
        ) {
          chorusPlayedForVerdict = true;
          proximityVoices?.playChorus(j.chorusEvent as ChorusKind);
          if (j.chorusEvent === 'snap' || j.sealedWord) {
            sound?.epiphanySnap();
          } else if (j.chorusEvent === 'cheer') {
            sound?.chorusClap();
          }
        } else if (j.sealedWord) {
          sound?.epiphanySnap();
        }

        return j;
      },
      onSpeak: (text) => speakForNpc(text, clash.npcName),
      voicesEnabled: () => voicesOn && !bgmGate.isMasterMuted,
      onWahWah: () => {
        if (!chorusPlayedForVerdict) {
          proximityVoices?.playChorus('cheer');
          sound?.chorusClap();
        }
      },
      onSwitchToChat: () => openDialogue(target),
      onClose: () => {
        activeRhymeClash = null;
        modalOpen = false;
        syncPauseState();
      },
    });
  });
}

function openAksharaLab(
  initialWord?: string,
  initialScript?: string,
  initialTab?: AksharaTab,
): void {
  if (!started) return;
  closeDialogue();
  closeActiveOverlays();
  if (skillsOpen) {
    const sd = document.getElementById('skills-drawer');
    if (sd) sd.innerHTML = '';
    skillsOpen = false;
  }
  modalOpen = true;
  syncPauseState();
  lazyPanel(() => import('./ui/aksharaCompanion'), ({ renderAksharaCompanion }) => {
    const host = document.getElementById('modal')!;
    activeAkshara = renderAksharaCompanion(host, {
      route,
      initialTab: initialTab ?? 'decoder',
      initialScript,
      initialWord: initialWord ?? (initialScript ? undefined : currentPhrase?.native),
      onSpeak: (text, npcName, lang) => speakForNpc(text, npcName ?? 'Vanu', lang),
      onQuizComplete: (score, total) => {
        const gained = score * 12;
        state.xp = (state.xp ?? 0) + gained;
        saveState(state);
        updateSkillsBtn();
        sound?.epiphanySnap();
        proximityVoices?.playChorus(score >= total - 1 ? 'snap' : 'cheer');
        toast(`✨ Sarvi cheers! ${score}/${total} Aksharas decoded (+${gained} XP)!`);
      },
      onForgeComplete: (score, total, scriptId) => {
        const gained = score * 15;
        state.xp = (state.xp ?? 0) + gained;
        saveState(state);
        updateSkillsBtn();
        sound?.epiphanySnap();
        proximityVoices?.playChorus('snap');
        toast(`🧩 Shabd Forge cleared (${scriptId.toUpperCase()})! ${score}/${total} built (+${gained} XP)!`);
      },
      onClose: () => {
        activeAkshara = null;
        modalOpen = false;
        syncPauseState();
      },
    });
  });
}

function openAddaArcade(initialTab: AddaTab = 'meme-battle', initialMemeId?: string): void {
  if (!started) return;
  closeDialogue();
  closeActiveOverlays();
  if (skillsOpen) {
    const sd = document.getElementById('skills-drawer');
    if (sd) sd.innerHTML = '';
    skillsOpen = false;
  }
  modalOpen = true;
  syncPauseState();
  lazyPanel(() => import('./ui/addaArcade'), ({ renderAddaArcade }) => {
    const host = document.getElementById('modal')!;
    activeAdda = renderAddaArcade(host, {
      route,
      initialTab,
      initialMemeId,
      onSpeak: (text, npcName, lang) => speakForNpc(text, npcName ?? 'Card Squad', lang),
      onCheer: (kind) => {
        proximityVoices?.playChorus(kind);
        if (kind === 'snap') sound?.epiphanySnap();
        else if (kind === 'cheer') sound?.chorusClap();
      },
      onAwardXp: (xp, label) => {
        state.xp = (state.xp ?? 0) + xp;
        saveState(state);
        updateSkillsBtn();
        toast(`🎪 ${label} +${xp} XP`);
      },
      onOpenAkshara: (word, scriptKey) => openAksharaLab(word, scriptKey, 'decoder'),
      onMemeVictory: (meme) => {
        addBadge(apnaState, {
          id: `meme-${meme.id}`,
          title: meme.badgeTitle,
          icon: meme.badgeIcon,
          story: meme.gossipSeed,
          triggeredBy: meme.name,
        });
        addRumor(apnaState, meme.gossipSeed);
        saveApnaState(route.id, apnaState);
        sound?.epiphanySnap();
        proximityVoices?.playChorus('snap');
        toast(`🏆 Meme Legend Cleared! ${meme.badgeIcon} ${meme.badgeTitle}`);
      },
      onClose: () => {
        activeAdda = null;
        modalOpen = false;
        syncPauseState();
      },
    });
  });
}

function openKhidkiWindow(): void {
  if (!started) return;
  closeDialogue();
  closeActiveOverlays();
  if (skillsOpen) {
    const sd = document.getElementById('skills-drawer');
    if (sd) sd.innerHTML = '';
    skillsOpen = false;
  }
  modalOpen = true;
  syncPauseState();
  trainRadio?.duck(true);
  const initialSongId = khidkiSongForRouteOrCoach(route.id, activeCoachZone);
  lazyPanel(() => import('./ui/khidkiWindow'), ({ renderKhidkiWindow }) => {
    const host = document.getElementById('modal')!;
    activeKhidki = renderKhidkiWindow(host, {
      initialSongId,
      sessionId,
      onSpeak: (text, npcName, lang) => speakForNpc(text, npcName, lang),
      onOpenAkshara: (word, lang) => {
        // Keep the activeKhidki handle: openAksharaLab → closeActiveOverlays
        // destroys it (releasing the bgmGate suspend hold + un-ducking the
        // radio exactly once). Nulling the handle here leaked the suspend
        // hold, so radio BGM never restored after Khidki → Akshara.
        openAksharaLab(word, lang, 'decoder');
      },
      onAwardXp: (xp, msg) => {
        state.xp = (state.xp ?? 0) + xp;
        saveState(state);
        updateSkillsBtn();
        sound?.epiphanySnap();
        toast(msg);
      },
      onSongUnlocked: (id, title) => {
        void trainRadio?.setStation(id, false);
        addRumor(apnaState, `Amit hummed "${title}" by the window — the whole coach is smiling!`);
        saveApnaState(route.id, apnaState);
        toast(`📻 Vinyl unlocked! "${title}" added to Train FM!`);
      },
      onClose: () => {
        activeKhidki = null;
        modalOpen = false;
        trainRadio?.duck(false);
        syncPauseState();
      },
    });
  }, () => trainRadio?.duck(false));
}

function openQuestNotebook(initialTab: NotebookTab = 'quests'): void {
  if (!started) return;
  closeDialogue();
  closeActiveOverlays();
  if (skillsOpen) {
    const sd = document.getElementById('skills-drawer');
    if (sd) sd.innerHTML = '';
    skillsOpen = false;
  }
  modalOpen = true;
  syncPauseState();
  lazyPanel(() => import('./ui/questNotebook'), ({ renderQuestNotebook }) => {
    const host = document.getElementById('modal')!;
    activeNotebook = renderQuestNotebook(host, {
      state,
      apnaState,
      route,
      activeCoach: activeCoachZone,
      initialTab,
      onJumpCoach: (zone) => {
        game?.jumpToCoach(zone);
        toast(`Jumped to ${zone === 'PLATFORM' ? 'Platform Halt' : `Coach ${zone}`}`);
      },
      onOpenKhidki: () => openKhidkiWindow(),
      onOpenSarvi: () => openAksharaLab(),
      onOpenAdda: () => openAddaArcade(),
      onOpenHalt: () => openJourneyHub(),
      onAuditionNpc: (npcName, text) => {
        void auditionVoiceLine({ text, lang: route.lang, npc: npcName, coach: normalizeCoach(activeCoachZone) }).then((r) => {
          if (r?.speakerUsed) toast(`🔊 ${npcName} · bulbul:v4-flash (${r.speakerUsed}) · ${r.latencyMs}ms`);
        });
      },
      onOpenPostcard: () => openPostcard(),
      onClose: () => {
        activeNotebook = null;
        modalOpen = false;
        syncPauseState();
      },
    });
  });
}

function handleNpcInteract(npc: NearestNpcInfo): void {
  if (npc.memeId) {
    openAddaArcade('meme-battle', npc.memeId);
    return;
  }
  // Talk defaults to chat; mini-game is the dialogue's Play Game tab.
  openDialogue(npc);
}

function toast(msg: string): void {
  const el = document.getElementById('toast');
  if (!el) return;
  const clean = String(msg);
  el.textContent = clean;
  el.classList.add('show');
  announce(clean);
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove('show'), 4200);
}

function syncPauseState(): void {
  const paused = dialogueOpen || skillsOpen || modalOpen;
  const voicePaused = paused || bgmGate.isMasterMuted;
  game?.setPaused(paused);
  game?.setSarviHint(paused || !state ? null : sarviNextStepText(state, route, normalizeCoach(activeCoachZone)));
  proximityVoices?.setPaused(voicePaused);
  chatterBed?.setPaused(voicePaused);
}

function updateModePill(): void {
  const pill = document.getElementById('mode-pill');
  if (!pill) return;
  // One truth with the bottom status bar (deriveLiveStatus capped rule).
  pill.textContent = liveCapped ? 'Live limit reached — add your key for unlimited'
    : liveMode ? '● Live Sarvam' : 'Mock Rehearsal (₹0)';
  pill.classList.toggle('is-live', liveMode && !liveCapped);
}

function updateSkillsBtn(): void {
  const btn = document.getElementById('btn-skills');
  if (btn && state) {
    const stats = computeSpeechActStats(state, route, state.masteredActs);
    btn.textContent = `Skills (${stats.completed}/${stats.total})`;
  }
  const qbtn = document.getElementById('btn-quests');
  if (qbtn && state) {
    if (questCountFn) {
      const qp = questCountFn(state, apnaState);
      qbtn.textContent = `📓 Quests (${qp.done}/${qp.total})`;
    } else {
      ensureQuestCount();
    }
  }
}

function normalizeBiome(kind: string): BiomeKind {
  const k = kind.toLowerCase();
  if (k === 'deccan' || k === 'ghats' || k === 'coast' || k === 'delta' || k === 'plains' || k === 'river') {
    return k;
  }
  return 'deccan';
}

function updateCoachUi(coachZone: CoachZoneId, stats?: TopDownDebugStats): void {
  const pill = document.getElementById('coach-pill');
  if (pill) {
    if (coachZone === 'D1') {
      pill.textContent = 'D1 · MEME EXPRESS';
    } else if (coachZone === 'PLATFORM') {
      pill.textContent = `${route.halt} · Platform`;
    } else {
      const info = COACHES[coachIndex(coachZone)];
      pill.textContent = info ? `${info.label} · ${info.register}` : coachZone;
    }
  }
  const zoneEl = document.getElementById('zone-readout');
  if (zoneEl) {
    zoneEl.textContent =
      coachZone === 'PLATFORM'
        ? `${route.halt} Halt`
        : coachZone === 'D1'
          ? 'D1 · MEME EXPRESS'
          : `Coach ${coachZone}`;
  }
  document.querySelectorAll<HTMLButtonElement>('[data-jump-coach]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.jumpCoach === coachZone);
  });
  if (stats) {
    const pDot = document.getElementById('mini-player-dot');
    const hDot = document.getElementById('mini-hawker-dot');
    if (pDot && Number.isFinite(stats.playerPct)) {
      pDot.style.left = `${Math.max(2, Math.min(98, stats.playerPct))}%`;
    }
    if (hDot && Number.isFinite(stats.hawkerPct)) {
      hDot.style.left = `${Math.max(2, Math.min(98, stats.hawkerPct))}%`;
    }
  }
}

function act(action: GameAction): void {
  const res = applyAction(state, action);
  state = res.state;
  res.events.forEach((e) => toast(e));
  saveState(state);
  updateSkillsBtn();
  if (state.stamps.every(Boolean)) {
    victory();
  }
}

function playAudio(url: string, rate = 1): void {
  // All playAudio callers are voice lines (dialogue replies, audition,
  // twin/voice-lab playback): Voices-off silences them too.
  if (!url || !voicesOn || bgmGate.isMasterMuted) return;
  try {
    if (currentAudio) {
      currentAudio.pause();
      currentAudio = null;
    }
    const audio = new Audio(url);
    audio.playbackRate = Math.max(0.6, Math.min(1.5, rate));
    currentAudio = audio;
    void audio.play().catch(() => {
      // Autoplay blocked or unsupported codec — stay silent gracefully.
    });
  } catch {
    // Ignore audio construction failures in non-audio environments.
  }
}

function questText(): string { return currentObjective(state).label; }

function startHaltCountdown(): void {
  if (haltTimerId !== null) clearInterval(haltTimerId);
  haltLeft = 60;
  game?.setHaltActive(true);
  sound?.stationBell();
  const badge = document.getElementById('halt-pill');
  if (badge) {
    badge.hidden = false;
    badge.textContent = `⏱ ${route.halt} Halt · ${haltLeft}s`;
  }
  haltTimerId = window.setInterval(() => {
    if (dialogueOpen || skillsOpen || modalOpen) return;
    haltLeft = Math.max(0, haltLeft - 1);
    const el = document.getElementById('halt-pill');
    if (el) el.textContent = `⏱ ${route.halt} Halt · ${haltLeft}s`;
    if (haltLeft <= 0) {
      if (haltTimerId !== null) {
        clearInterval(haltTimerId);
        haltTimerId = null;
      }
      if (el) el.hidden = true;
      game?.setHaltActive(false);
      sound?.whistle();
      sound?.locomotiveHorn();
      toast('Guard whistle! Back aboard — the next halt is yours.');
    }
  }, 1000);
}

function stopHaltCountdown(): void {
  if (haltTimerId !== null) {
    clearInterval(haltTimerId);
    haltTimerId = null;
  }
  haltLeft = 0;
  game?.setHaltActive(false);
}

function destroyGame(): void {
  stopHaltCountdown();
  lastProximityUpdateAt = 0;
  closeActiveOverlays();
  if (mic.recording) mic.cancel();
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
  if (proximityVoices) {
    proximityVoices.destroy();
    proximityVoices = null;
  }
  if (chatterBed) {
    chatterBed.destroy();
    chatterBed = null;
  }
  if (trainRadio) {
    trainRadio.destroy();
    trainRadio = null;
  }
  if (flightRecorder) {
    flightRecorder.destroy();
    flightRecorder = null;
  }
  if (activeDramaStop) {
    activeDramaStop();
    activeDramaStop = null;
  }
  radioPanelOpen = false;
  if (game) {
    game.destroy();
    game = null;
  }
}

function showOpeningStory(): void {
  started = false;
  dialogueOpen = false;
  skillsOpen = false;
  modalOpen = false;
  destroyGame();
  if (cutsceneCleanup) { cutsceneCleanup(); cutsceneCleanup = null; }
  cutsceneCleanup = renderOpeningCutscene(app, {
    onStartBoard: () => {
      cutsceneCleanup = null;
      showDeparture();
    },
    onOpenByok: () => openByokGate(requireKeyMode && !serverKeyAvailable && !getStoredApiKey()),
  });
}

// ── Home navigation + browser history ───────────────────────────────────
// Homepage = base history entry; boarding pushes a train entry, so
// browser Back (and the 🏠 Home button) return to the route board
// instead of exiting the site. Progress is saved before leaving and
// restored on re-board. Back from homepage stays normal.
let currentView: SveView = 'home';
function goHome(): void {
  if (started && state) saveState(state);
  showDeparture();
}
let homeNavPending = false;
function onHomeButton(): void {
  if (currentView !== 'train' || homeNavPending) return;
  if (homeButtonAction(history.state) === 'history-back') {
    homeNavPending = true; // one Back only — never double-pop out of the site
    history.back();
  } else goHome();
}
window.addEventListener('popstate', (ev) => {
  const action = popAction(currentView, ev.state);
  if (action === 'go-home') goHome();
  else if (action === 'reboard' && isSveHistoryState(ev.state)) {
    // Browser Forward into the train entry: re-board, progress intact.
    boardRoute(ev.state.routeId ?? route.id, state?.nativeTongue ?? loadState()?.nativeTongue ?? 'en-IN');
  }
});

function showDeparture(): void {
  currentView = 'home';
  homeNavPending = false;
  started = false;
  dialogueOpen = false;
  skillsOpen = false;
  modalOpen = false;
  if (cutsceneCleanup) { cutsceneCleanup(); cutsceneCleanup = null; }
  destroyGame();

  app.innerHTML = `<div id="departure"></div><div style="position:fixed;top:10px;right:14px;z-index:80;display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:flex-end;max-width:min(96vw,860px);"><button type="button" id="dep-master-mute" title="Master mute — silence everything" style="appearance:none;white-space:nowrap;flex-shrink:0;padding:6px 13px;border-radius:999px;border:1.5px solid #f2b84b;background:#fcf5e3;color:#142038;font-weight:800;font-size:0.76rem;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,0.32);">🔊 Sound</button><button type="button" id="dep-voicemail-btn" title="Nani's voicemail — the 90-second Adhuri Baat intro. Optional, skippable anytime (Skip / Esc); the route board stays right here." style="appearance:none;white-space:nowrap;flex-shrink:0;padding:6px 13px;border-radius:999px;border:1.5px solid #f2b84b;background:#c93e16;color:#fff;font-weight:800;font-size:0.76rem;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,0.32);">🎙️ Nani's voicemail · 90s</button><button type="button" id="dep-relay-btn" title="Adhuri Baat — carry a sentence for someone" style="appearance:none;white-space:nowrap;flex-shrink:0;padding:6px 13px;border-radius:999px;border:1.5px solid #f2b84b;background:#fcf5e3;color:#142038;font-weight:800;font-size:0.76rem;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,0.32);">💌 Adhuri Baat</button><button type="button" id="dep-diary-btn" title="Nana's diary — sentences carried, stamps, unfinished baatein" style="appearance:none;white-space:nowrap;flex-shrink:0;padding:6px 13px;border-radius:999px;border:1.5px solid #f2b84b;background:#fcf5e3;color:#142038;font-weight:800;font-size:0.76rem;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,0.32);">📔 Diary</button><button type="button" id="dep-story-btn" style="appearance:none;white-space:nowrap;flex-shrink:0;padding:6px 13px;border-radius:999px;border:1.5px solid #f2b84b;background:#fcf5e3;color:#142038;font-weight:800;font-size:0.76rem;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,0.32);">🎬 Story</button><button type="button" id="dep-key-btn" style="appearance:none;white-space:nowrap;flex-shrink:0;padding:6px 13px;border-radius:999px;border:1.5px solid #f2b84b;background:#142038;color:#fce19a;font-weight:800;font-size:0.76rem;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,0.4);">🔑 API Key</button></div>`;
  const depMute = document.getElementById('dep-master-mute')!;
  const syncDepMute = () => { depMute.textContent = bgmGate.isMasterMuted ? '🔇 Muted' : '🔊 Sound'; };
  syncDepMute();
  depMute.onclick = () => { bgmGate.toggleMasterMuted(); syncDepMute(); };
  document.getElementById('dep-voicemail-btn')!.onclick = () => showColdOpenOverlay();
  document.getElementById('dep-relay-btn')!.onclick = () => showRelay(0);
  document.getElementById('dep-diary-btn')!.onclick = () => openDiaryOverlay('Swarna Vana Express · first journey');
  document.getElementById('dep-story-btn')!.onclick = () => showOpeningStory();
  document.getElementById('dep-key-btn')!.onclick = () => {
    openByokGate(requireKeyMode && !serverKeyAvailable && !getStoredApiKey());
  };
  renderDepartureBoard(
    document.getElementById('departure')!,
    ROUTES,
    (routeId, nativeTongue) => {
      route = routeById(routeId) ?? ROUTES[0];
      const saved = loadState();
      state =
        saved && saved.routeId === routeId
          ? saved
          : createState(routeId, nativeTongue);
      state.nativeTongue = nativeTongue;
      initApnaStateForRoute(route.id);
      startGame();
    },
    {
      dueSrsCount: getDueSrsWords().length,
      totalSrsCount: getAllSrsWords().length,
      onOpenChaiQuiz: () => openChaiQuiz(app),
      onAuditionRoute: (rt, btn) => {
        if (requireKeyMode && !serverKeyAvailable && !getStoredApiKey()) {
          openByokGate(true, 'Import your Sarvam API key to audition live Bulbul v4 voices!');
          return;
        }
        const orig = btn.textContent;
        btn.textContent = '…';
        void auditionVoiceLine({
          text: rt.hawkerCry.native,
          lang: rt.lang,
          npc: 'Chai Wallah',
          coach: 'S2',
        }).then((res) => {
          btn.textContent = res ? `🔊 ${res.speakerUsed?.split('_')[0] ?? 'OK'}` : '🔊 Retry';
          if (res?.speakerUsed) toast(`Heard ${rt.language} hawker via bulbul:v4-flash (${res.speakerUsed}) · ${res.latencyMs}ms`);
          window.setTimeout(() => { if (btn.isConnected) btn.textContent = orig; }, 2600);
        });
      },
    },
  );
}

function startGame(): void {
  destroyGame();
  started = true;
  currentView = 'train';
  // Push a train history entry (unless Forward already landed us on one)
  // so browser Back returns to the homepage instead of exiting the site.
  const hs = history.state;
  if (!(isSveHistoryState(hs) && hs.sveView === 'train' && hs.routeId === route.id)) {
    try { history.pushState({ sveView: 'train', routeId: route.id }, ''); } catch { /* sandboxed */ }
  }
  haltDone = false;
  dialogueOpen = false;
  skillsOpen = false;
  modalOpen = false;
  activeNpc = null;
  nearestNpcInfo = null;
  activeCoachZone = state.coach;
  currentPhrase = null;
  litKeys.clear();
  initApnaStateForRoute(route.id);
  void hydrateApnaStateFromServer(route.id);

  app.innerHTML = `
    <header id="toprail">
      <div class="sve-brand-group">
        <span class="sve-brand">${route.trainNo} · ${route.trainName.toUpperCase()}</span>
        <span id="coach-pill" class="sve-coach-pill">S2 · Sleeper</span>
      </div>

      <nav class="sve-minimap" aria-label="Jump to coach">
        <div class="sve-minimap-btns">
          <button type="button" class="sve-mini-btn" data-jump-coach="A1">A1</button>
          <button type="button" class="sve-mini-btn" data-jump-coach="B2">B2</button>
          <button type="button" class="sve-mini-btn is-active" data-jump-coach="S2">S2</button>
          <button type="button" class="sve-mini-btn" data-jump-coach="D1">D1</button>
          <button type="button" class="sve-mini-btn" data-jump-coach="PC">PC</button>
          <button type="button" class="sve-mini-btn" data-jump-coach="PLATFORM">HALT</button>
        </div>
        <div class="sve-minimap-track" aria-hidden="true">
          <span id="mini-hawker-dot" class="sve-mini-dot sve-mini-dot--hawker" style="left:55%"></span>
          <span id="mini-player-dot" class="sve-mini-dot sve-mini-dot--player" style="left:52%"></span>
        </div>
      </nav>

      <div class="sve-topbtns">
        <button type="button" id="btn-home" class="sve-rail-btn sve-rail-btn--home" title="Home — back to the route board (progress saved)" aria-label="Home — back to the main page">🏠 Home</button>
        <button type="button" id="btn-wordpowers" class="sve-rail-btn" title="Word Powers — gates, Vanu, Conductor [V]">🚪 Word Powers</button>
        <button type="button" id="btn-adhuri" class="sve-rail-btn" title="Adhuri Baat — carry a sentence for someone">💌 Adhuri Baat</button>
        <button type="button" id="btn-diary" class="sve-rail-btn" title="Nana's diary — sentences carried, stamps, unfinished baatein">📔 Diary</button>
        <button type="button" id="btn-quests" class="sve-rail-btn sve-rail-btn--quests" title="Main Quests, Achievements & Live Mini-Map [M]">📓 Quests (0/6)</button>
        <button type="button" id="btn-khidki" class="sve-rail-btn sve-rail-btn--khidki" title="Khidki Mode — Musical Train Window">🪟 Khidki</button>
        <button type="button" id="btn-akshara" class="sve-rail-btn sve-rail-btn--akshara" title="Vanu Akshara-Mitra (क→A) [K]">✨ Vanu</button>
        <button type="button" id="btn-adda" class="sve-rail-btn sve-rail-btn--adda" title="Antakshari, Meme Dub, Sanskari & Music">🎪 Adda</button>
        <button type="button" id="btn-radio" class="sve-rail-btn sve-rail-btn--radio is-on" title="In-Train 6-Language FM Radio">📻 HI</button>
        <div class="sve-more-wrap">
          <button type="button" id="btn-more" class="sve-rail-btn" aria-haspopup="true" aria-expanded="false" title="More tools & settings">☰ Tools</button>
          <div id="more-tools-pop" class="sve-more-pop" role="menu">
            <span id="mode-pill" class="sve-mode-pill">Mock Rehearsal (₹0)</span>
            <button type="button" id="btn-wordpowers-tools" class="sve-rail-btn">🚪 Word Powers</button>
            <button type="button" id="btn-logbook" class="sve-rail-btn sve-rail-btn--logbook">📓 Phrase Logbook</button>
            <button type="button" id="btn-rhyme" class="sve-rail-btn sve-rail-btn--rhyme">⚡ Rhyme Clash</button>
            <button type="button" id="btn-skills" class="sve-rail-btn sve-rail-btn--accent">Skills (0/8)</button>
            <button type="button" id="btn-journey" class="sve-rail-btn sve-rail-btn--accent" title="Heritage Halts & Mysteries" aria-label="Heritage Halts and Mysteries">🧭 Halts &amp; Mysteries</button>
            <button type="button" id="btn-voice" class="sve-rail-btn sve-rail-btn--voice is-on" aria-pressed="true" title="Toggle spatial NPC voices & bogie chatter">🔊 Voices</button>
            <button type="button" id="btn-sound" class="sve-rail-btn">🔇 Sound</button>
            <button type="button" id="btn-twin" class="sve-rail-btn">🎙 Native Twin (IVC)</button>
            <button type="button" id="btn-zoom" class="sve-rail-btn">Fit View</button>
            <button type="button" id="btn-xray" class="sve-rail-btn" title="Show Sarvam model & Bulbul voice over every NPC [X]">🔬 Sarvam X-Ray [X]</button>
            <button type="button" id="btn-flight" class="sve-rail-btn" title="Open Live Sarvam Flight Recorder">📡 Flight Log</button>
            <button type="button" id="btn-drama" class="sve-rail-btn" title="Play a 3-speaker stereo mini-drama for this coach">🎭 Coach Drama</button>
            <button type="button" id="btn-voicelab" class="sve-rail-btn" title="Swap any NPC's verified Bulbul v4 Flash voice live">🎛 Voice Lab</button>
            <button type="button" id="btn-chaiquiz" class="sve-rail-btn" title="30-sec spaced-repetition Chai Quiz">☕ Chai Quiz</button>
            <button type="button" id="btn-arrival" class="sve-rail-btn" title="Take the 3-turn Destination Cold Test & view your Word Receipt">🏁 Final Test</button>
            <button type="button" id="btn-postcard" class="sve-rail-btn" title="Download souvenir PNG Journey Postcard">🖼️ Postcard</button>
            <button type="button" id="btn-debug" class="sve-rail-btn" title="Toggle hitboxes" aria-label="Toggle hitboxes">Box (Debug)</button>
            <button type="button" id="btn-key" class="sve-rail-btn" title="Bring Your Own Sarvam API Key">🔑 Sarvam API Key</button>
            <button type="button" id="btn-home-tools" class="sve-rail-btn" title="Home — back to the route board (progress saved)">🏠 Home</button>
            <button type="button" id="btn-switch" class="sve-rail-btn" title="Switch Express" aria-label="Switch Express">⇄ Switch Express</button>
          </div>
        </div>
      </div>
    </header>

    <main id="stage-wrap">
      <canvas id="stage-canvas" aria-label="Top-down view of Swarna Vana Express. Walk with WASD or arrow keys, press E to talk, F for Chai Wallah."></canvas>
      <div id="objective-pill" class="sve-objective-pill" role="region" aria-label="Current objective"></div>
      <div id="halt-pill" class="sve-halt-pill" hidden></div>
      <div id="toast" role="status" aria-live="polite"></div>

      <div id="bottom-strip">
        <div class="sve-wasd-card" aria-hidden="true">
          <div class="sve-wasd-grid">
            <span class="sve-keycap sve-keycap--w" data-keycap="w">W</span>
            <span class="sve-keycap sve-keycap--a" data-keycap="a">A</span>
            <span class="sve-keycap sve-keycap--s" data-keycap="s">S</span>
            <span class="sve-keycap sve-keycap--d" data-keycap="d">D</span>
          </div>
          <div class="sve-zone-meta">
            <strong id="zone-readout">Coach S2</strong>
            <span>[E] Talk · [F] Chai</span>
          </div>
        </div>
        <section id="lensbar" aria-label="Overheard phrase lens"></section>
      </div>
    </main>

    <div id="drawer"></div>
    <div id="skills-drawer"></div>
    <div id="modal"></div>
  `;

  updateModePill();
  updateSkillsBtn();
  updateVoiceBtn();
  // Glyph mirrors the persisted soundscape mute, not a fresh false:
  // Soundscape's constructor restores sve_soundscape_muted_v1.
  if (!sound) sound = new Soundscape();
  soundOn = !sound.muted;
  updateSoundBtn();

  // Direct spatial proximity voices + zero-shanti multilingual bogie chatter bed + 6-station FM Radio
  const syncRadioBtn = () => {
    const rb = document.getElementById('btn-radio');
    if (!rb || !trainRadio) return;
    const snap = trainRadio.getSnapshot();
    rb.textContent = snap.enabled ? `📻 ${snap.station.id.toUpperCase()}` : '📻 Off';
    rb.classList.toggle('is-on', snap.enabled);
  };
  const renderRadioPanel = () => {
    let panel = document.getElementById('radio-popover');
    if (!radioPanelOpen || !trainRadio) {
      panel?.remove();
      return;
    }
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'radio-popover';
      panel.className = 'sve-radio-popover';
      document.getElementById('stage-wrap')?.appendChild(panel);
    }
    const snap = trainRadio.getSnapshot();
    panel.innerHTML = `
      <div class="sve-radio-head">
        <div>
          <strong>📻 Train FM · ${snap.station.freq} MHz</strong>
          <small>${snap.station.label} (${snap.station.nativeLabel}) · ${snap.station.vibe}</small>
        </div>
        <button type="button" class="sve-btn sve-btn--sm" id="rad-toggle">${snap.enabled ? 'Mute' : 'Turn On'}</button>
      </div>
      <div class="sve-radio-grid">
        ${RADIO_STATIONS.map((s) => `
          <button type="button" class="sve-radio-st${s.id === snap.station.id ? ' is-active' : ''}" data-rad-st="${s.id}" style="--st-col:${s.color};">
            <strong>${s.label}</strong>
            <span>${s.nativeLabel}</span>
            <small>${s.freq}</small>
          </button>
        `).join('')}
      </div>
      <label class="sve-radio-vol">
        <span>Volume</span>
        <input type="range" id="rad-vol" min="0" max="100" value="${Math.round(snap.volume * 100)}" />
      </label>
      ${snap.fileMissing ? `<p class="sve-radio-hint">Add <code>public/audio/radio/${snap.station.id}.mp3</code> to spin this Gemini track!</p>` : ''}
    `;
    panel.querySelector('#rad-toggle')?.addEventListener('click', () => {
      trainRadio?.setEnabled(!trainRadio.getSnapshot().enabled);
      syncRadioBtn();
      renderRadioPanel();
    });
    panel.querySelector('#rad-vol')?.addEventListener('input', (ev) => {
      const val = Number((ev.currentTarget as HTMLInputElement).value) / 100;
      trainRadio?.setVolume(val);
    });
    panel.querySelectorAll<HTMLButtonElement>('[data-rad-st]').forEach((b) => {
      b.onclick = () => {
        void trainRadio?.setStation(b.dataset.radSt as typeof RADIO_STATIONS[number]['id']);
        syncRadioBtn();
        renderRadioPanel();
      };
    });
  };
  trainRadio = new TrainRadio({
    initialStation: stationIdForRoute(route.id),
    onChange: () => {
      syncRadioBtn();
      if (radioPanelOpen) renderRadioPanel();
    },
  });
  void trainRadio.start();
  syncRadioBtn();
  registerPanel('train-fm', () => { if (radioPanelOpen) { radioPanelOpen = false; renderRadioPanel(); } });
  document.getElementById('btn-radio')!.onclick = () => {
    radioPanelOpen = !radioPanelOpen;
    if (radioPanelOpen) openPanelExclusive('train-fm'); // closes Tools etc.
    renderRadioPanel();
  };

  proximityVoices = new ProximityVoiceEngine({
    onDuck: (active) => {
      sound?.duck(active);
      trainRadio?.duck(active);
    },
    onSpeakStart: (ev) => {
      game?.setSpeakingNpc(ev.npc);
      chatterBed?.setForegroundSpeaking(true);
    },
    onSpeakEnd: () => {
      game?.setSpeakingNpc(null);
      chatterBed?.setForegroundSpeaking(false);
    },
    sessionId,
    enabled: voicesOn,
  });
  chatterBed = new BogieChatterBed({
    sessionId,
    coach: state.coach,
    routeLang: route.lang,
    maxUniqueFetches: 12,
    enabled: voicesOn,
  });
  chatterBed.setRoute(route.id, route.lang);
  chatterBed.setCoach(state.coach);
  chatterBed.setStation(route.halt, route.trainName);
  if (voicesOn) {
    void proximityVoices.unlock();
    void proximityVoices.prewarmChorus(route.lang, state.coach);
    void chatterBed.unlock();
    chatterBed.start();
    void warmAmbientVoices(state.coach, route.halt);
  }
  sound?.locomotiveHorn();

  // Wire top-rail buttons
  document.getElementById('btn-switch')!.onclick = () => {
    saveState(state);
    showDeparture();
  };
  document.getElementById('btn-home')!.onclick = onHomeButton;
  document.getElementById('btn-home-tools')!.onclick = onHomeButton;

  document.getElementById('btn-zoom')!.onclick = (e) => {
    zoomMode = zoomMode === 'close' ? 'fit' : 'close';
    game?.setZoom(zoomMode);
    (e.currentTarget as HTMLButtonElement).textContent = zoomMode === 'close' ? 'Fit' : 'Close';
  };

  document.getElementById('btn-debug')!.onclick = (e) => {
    debugOn = !debugOn;
    game?.setDebug(debugOn);
    (e.currentTarget as HTMLButtonElement).classList.toggle('is-on', debugOn);
  };

  document.getElementById('btn-sound')!.onclick = () => {
    if (!sound) sound = new Soundscape();
    // Persisted-on but not yet running (fresh load): first click starts
    // the bed the glyph already promises, instead of toggling it off.
    if (!(soundOn && !sound.isRunning)) soundOn = !soundOn;
    if (soundOn) {
      sound.setMuted(false);
      sound.start();
      sound.setCoach(state.coach);
    } else {
      sound.setMuted(true);
      sound.stop();
    }
    updateSoundBtn();
  };

  document.getElementById('btn-voice')!.onclick = () => {
    voicesOn = !voicesOn;
    updateVoiceBtn();
    if (voicesOn) {
      void proximityVoices?.unlock();
      void chatterBed?.unlock();
      proximityVoices?.setEnabled(true);
      chatterBed?.setEnabled(true);
      chatterBed?.start();
      void warmAmbientVoices(state.coach, route.halt);
    } else {
      proximityVoices?.setEnabled(false);
      chatterBed?.setEnabled(false);
      try { window.speechSynthesis?.cancel(); } catch { /* no synth */ }
      if (currentAudio) { currentAudio.pause(); currentAudio = null; }
    }
  };

  document.getElementById('btn-quests')!.onclick = () => openQuestNotebook('quests');
  const moreBtn = document.getElementById('btn-more')!;
  const morePop = document.getElementById('more-tools-pop')!;
  registerPanel('tools', () => {
    morePop.classList.remove('is-open');
    moreBtn.setAttribute('aria-expanded', 'false');
  });
  moreBtn.onclick = (ev) => {
    ev.stopPropagation();
    const open = morePop.classList.toggle('is-open');
    moreBtn.setAttribute('aria-expanded', String(open));
    if (open) openPanelExclusive('tools'); // closes Train FM etc.
  };
  morePop.querySelectorAll('button').forEach((b) => {
    b.addEventListener('click', () => {
      morePop.classList.remove('is-open');
      moreBtn.setAttribute('aria-expanded', 'false');
    });
  });
  if (docMenuClickHandler) {
    document.removeEventListener('click', docMenuClickHandler);
    docMenuClickHandler = null;
  }
  docMenuClickHandler = (ev: MouseEvent) => {
    if (morePop.classList.contains('is-open') && !morePop.contains(ev.target as Node) && ev.target !== moreBtn) {
      morePop.classList.remove('is-open');
      moreBtn.setAttribute('aria-expanded', 'false');
    }
  };
  document.addEventListener('click', docMenuClickHandler);
  document.getElementById('btn-logbook')!.onclick = () => openLogbook();
  document.getElementById('btn-khidki')!.onclick = () => openKhidkiWindow();
  document.getElementById('btn-rhyme')!.onclick = () => openRhymeClash();
  document.getElementById('btn-akshara')!.onclick = () => openAksharaLab();
  document.getElementById('btn-adda')!.onclick = () => openAddaArcade();
  document.getElementById('btn-skills')!.onclick = () => openSkillsDrawer();
  document.getElementById('btn-journey')!.onclick = () => openJourneyHub();
  document.getElementById('btn-xray')!.onclick = () => toggleXRayMode();
  document.getElementById('btn-flight')!.onclick = () => {
    if (!flightRecorder) {
      const sw = document.getElementById('stage-wrap');
      if (sw) flightRecorder = mountFlightRecorder(sw);
    }
    flightRecorder?.toggle(true);
  };
  document.getElementById('btn-drama')!.onclick = () => toggleCoachDrama();
  document.getElementById('btn-voicelab')!.onclick = () => openVoiceLab(activeNpc?.name ?? nearestNpcInfo?.name);
  document.getElementById('btn-chaiquiz')!.onclick = () => openChaiQuiz();
  document.getElementById('btn-arrival')!.onclick = () => victory();
  document.getElementById('btn-postcard')!.onclick = () => openPostcard();
  document.getElementById('btn-key')!.onclick = () => openByokGate(false);

  document.getElementById('btn-twin')!.onclick = () => {
    closeDialogue();
    closeActiveOverlays();
    modalOpen = true;
    syncPauseState();
    const opener = route.phrases[0];
    renderTwinModal(document.getElementById('modal')!, {
      liveMode: liveMode && !liveCapped,
      lang: route.lang,
      routeId: route.id,
      sampleText: opener?.native ?? route.hawkerCry.native,
      onAudioPlay: (url, rate) => playAudio(url, rate ?? 1),
      onClose: () => {
        modalOpen = false;
        syncPauseState();
      },
    });
  };

  document.querySelectorAll<HTMLButtonElement>('[data-jump-coach]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const zone = normalizeCoachZone(btn.dataset.jumpCoach);
      activeCoachZone = zone;
      if (zone === 'PLATFORM' && haltLeft <= 0) {
        startHaltCountdown();
      }
      game?.jumpToCoach(zone);
      updateCoachUi(zone);
    });
  });

  // Initialize Top-Down 3/4 Canvas Engine
  const canvas = document.getElementById('stage-canvas') as HTMLCanvasElement;
  const biomeKind = normalizeBiome(route.biomeKind);
  game = new TopDownGame({
    canvas,
    spriteBaseUrl: '/sprites/',
    initialRouteId: route.id,
    initialBiome: biomeKind,
    initialTrainName: route.trainName,
    initialHaltName: route.halt,
    initialHaltActive: false,
    onNearestNpcChange: (npc) => {
      nearestNpcInfo = npc;
      updateLens(npc);
      if (npc) {
        recordOverheardFromPhrase(phraseForNpc(npc), npc, false);
      }
    },
    onCoachChange: (coachInfo) => {
      const zone = normalizeCoachZone(coachInfo.id);
      const norm = normalizeCoach(zone);
      const zoneChanged = zone !== activeCoachZone;
      activeCoachZone = zone;
      if (norm !== state.coach) {
        state.coach = norm;
        sound?.setCoach(norm);
        chatterBed?.setCoach(norm);
        sound?.vestibuleClank();
        if (norm === 'PLATFORM' && haltLeft <= 0) {
          startHaltCountdown();
          chatterBed?.setStation(route.halt, route.trainName);
          void chatterBed?.playPaAnnouncement(undefined, route.lang);
          toast(`Platform halt: ${route.halt} — grab the ${route.haltSpecialty.name}!`);
        }
        void warmAmbientVoices(norm, route.halt);
        updateCoachUi(zone);
        bolCoachEnteredLazy(zone);
      } else if (zoneChanged) {
        sound?.vestibuleClank();
        updateCoachUi(zone);
      }
    },
    onDebugStats: (stats) => {
      updateCoachUi(activeCoachZone, stats);
      // Drive spatial proximity voice updates inside the existing RAF telemetry tick (>=420ms throttle)
      const now = performance.now();
      if (
        started &&
        !dialogueOpen &&
        !skillsOpen &&
        !modalOpen &&
        game &&
        proximityVoices &&
        now - lastProximityUpdateAt >= 420
      ) {
        lastProximityUpdateAt = now;
        const pos = game.getPlayerPosition();
        proximityVoices.update(pos.x, game.getProximityNpcs(), route.lang);
      }
    },
    onDoorSlide: () => {
      sound?.vestibuleClank();
    },
    onNpcClick: (npc) => {
      if (dialogueOpen || skillsOpen || modalOpen) return;
      handleNpcInteract(npc);
    },
    onSarviClick: () => { void openWordPowers(); },
  });
  game.setRouteBiome(biomeKind, route.trainName, route.halt);
  game.setRouteLanguage(route.id);
  game.setVoiceLang(route.lang);
  game.setZoom(zoomMode);
  game.start();

  // Flight recorder lazy-mounts behind Tools → Flight Log (no first-screen overload).
  // Suppress unused import guard if SRS helper isn't called directly in main.ts
  void addWordToSrs;

  updateCoachUi(activeCoachZone);
  updateLens(null);
  updateObjectiveUi();
  window.setTimeout(() => toast('💌 Someone on this train is carrying an unsaid sentence. Tap Adhuri Baat to carry it.'), 1200);
  const adhuriBtn = document.getElementById('btn-adhuri');
  if (adhuriBtn) adhuriBtn.onclick = () => showRelay(0);
  const diaryBtn = document.getElementById('btn-diary');
  if (diaryBtn) diaryBtn.onclick = () => openDiaryOverlay(`${route.trainName} · ${route.language}`);
  for (const id of ['btn-wordpowers', 'btn-wordpowers-tools']) {
    const b = document.getElementById(id);
    if (b) b.onclick = () => void openWordPowers();
  }
  const bolGen = ++bolMountGen;
  void loadBol().then(
    (bol) => {
      if (bolGen !== bolMountGen) return; // re-boarded while loading; latest mount wins
      bol.mountBol(document.getElementById('stage-wrap') ?? document.body, {
        speak: (text, lang) => { void auditionVoiceLine({ text, lang: (lang as typeof route.lang | undefined) ?? route.lang, npc: 'Vanu', coach: normalizeCoach(activeCoachZone) }); },
        toast, openTwin: () => document.getElementById('btn-twin')?.click(), openAkshara: () => openAksharaLab(),
        route: { id: route.id, lang: route.lang, language: route.language, nativeName: route.nativeName, trainName: route.trainName, accent: route.accent, coach: normalizeCoach(activeCoachZone) },
        isLive: () => document.getElementById('mode-pill')?.textContent?.includes('Live') ?? false,
      });
      for (const zone of bolCoachQueue.splice(0)) bol.bolCoachEntered(zone);
    },
    () => toast('Vanu could not load — check your connection and re-board to retry.'),
  );
}

async function openWordPowers(): Promise<void> {
  const bol = await loadBol();
  bol.openBolPanel({
    speak: (text, lang) => { void auditionVoiceLine({ text, lang: (lang as typeof route.lang | undefined) ?? route.lang, npc: 'Vanu', coach: normalizeCoach(activeCoachZone) }); },
    toast, openTwin: () => document.getElementById('btn-twin')?.click(), openAkshara: () => openAksharaLab(),
    route: { id: route.id, lang: route.lang, language: route.language, nativeName: route.nativeName, trainName: route.trainName, accent: route.accent, coach: normalizeCoach(activeCoachZone) },
  });
}

function updateLens(npc: NearestNpcInfo | null): void {
  const el = document.getElementById('lensbar');
  if (!el) return;
  const p = npc ? phraseForNpc(npc) : null;
  const guest = npc ? findGuestForNpc(npc) : undefined;
  const challengeLabel = guest ? CHALLENGE_LABELS[guest.miniChallenge] : undefined;

  currentPhrase = p;
  renderLens(el, p, {
    clipped: !!(p && state.clipped[p.word.native]),
    npcLabel: npc?.name,
    challengeLabel,
    onClip: (ph) => {
      act({ type: 'clip', word: ph.word });
      recordWordProgress({
        route,
        native: ph.word.native,
        phonetic: ph.word.phonetic,
        gloss: ph.word.gloss,
        stage: 'seen',
      });
      recordOverheardFromPhrase(ph, npc, true);
      updateLens(npc);
    },
    onTalk: npc ? () => handleNpcInteract(npc) : undefined,
  });
}

const journeyByRoute = new Map<string, JourneyProgress>();
function getJourneyProgress(): JourneyProgress {
  let jp = journeyByRoute.get(route.id);
  if (!jp) {
    try {
      const raw = localStorage.getItem(`sve_journey_${route.id}`);
      if (raw) jp = JSON.parse(raw) as JourneyProgress;
    } catch { /* ignore storage errors */ }
    if (!jp) {
      jp = {
        stationIdx: 0,
        artifacts: [],
        mysteryId: BOGIE_MYSTERIES[0].id,
        mysteryStep: 0,
        solvedMysteries: [],
        paDecodedCount: 0,
      };
    }
    journeyByRoute.set(route.id, jp);
  }
  return jp;
}
function saveJourneyProgress(): void {
  try {
    localStorage.setItem(`sve_journey_${route.id}`, JSON.stringify(getJourneyProgress()));
  } catch { /* ignore */ }
}

function checkMysteryAdvance(npcName: string): void {
  const jp = getJourneyProgress();
  const mystery = BOGIE_MYSTERIES.find((m) => m.id === jp.mysteryId);
  if (!mystery || jp.solvedMysteries.includes(mystery.id)) return;
  const step = mystery.steps[jp.mysteryStep];
  if (!step) return;
  if (npcName.toLowerCase().includes(step.npcMatch)) {
    jp.mysteryStep++;
    state.xp = (state.xp ?? 0) + 50;
    if (jp.mysteryStep >= mystery.steps.length) {
      jp.solvedMysteries.push(mystery.id);
      jp.artifacts.push({ name: mystery.souvenir, emoji: mystery.souvenirEmoji, station: 'Bogie Mystery' });
      state.xp = (state.xp ?? 0) + 100;
      toast(`🎉 Mystery Solved! ${mystery.souvenirEmoji} ${mystery.souvenir} added (+150 XP)!`);
    } else {
      toast(`🔍 Clue ${jp.mysteryStep}/${mystery.steps.length} unlocked! ${step.rewardLine}`);
    }
    saveJourneyProgress();
    saveState(state);
    updateSkillsBtn();
  }
}

function openJourneyHub(): void {
  if (!started) return;
  closeDialogue();
  closeActiveOverlays();
  modalOpen = true;
  syncPauseState();
  const host = document.getElementById('modal')!;
  renderJourneyHub(host, {
    route,
    state,
    progress: getJourneyProgress(),
    liveMode: liveMode && !liveCapped,
    onTriggerHalt: (station) => {
      modalOpen = false;
      syncPauseState();
      game?.setRouteBiome(normalizeBiome(route.biomeKind), route.trainName, station.name);
      chatterBed?.setStation(station.name, route.trainName);
      startHaltCountdown();
      void chatterBed?.playPaAnnouncement(undefined, route.lang);
      void warmAmbientVoices('PLATFORM', station.name);
      game?.jumpToCoach('PLATFORM');
      toast(`Arrived at ${station.name} (${station.nativeName})! Explore the platform & chai stall.`);
    },
    onJumpCoach: (coachId) => {
      modalOpen = false;
      syncPauseState();
      const zone = normalizeCoachZone(coachId);
      activeCoachZone = zone;
      if (zone === 'PLATFORM' && haltLeft <= 0) startHaltCountdown();
      game?.jumpToCoach(zone);
      updateCoachUi(zone);
    },
    onAwardArtifact: (station, bonusXp) => {
      const jp = getJourneyProgress();
      jp.paDecodedCount++;
      if (!jp.artifacts.some((a) => a.name === station.artifact)) {
        jp.artifacts.push({ name: station.artifact, emoji: station.artifactEmoji, station: station.name });
      }
      jp.stationIdx++; // Endless loop forward to the next real heritage station!
      state.xp = (state.xp ?? 0) + bonusXp;
      saveJourneyProgress();
      saveState(state);
      updateSkillsBtn();
      toast(`${station.artifactEmoji} Collected ${station.artifact}! Next stop queued.`);
    },
    onAdvanceMystery: (mysteryId, stepIdx) => {
      const jp = getJourneyProgress();
      jp.mysteryId = mysteryId;
      if (stepIdx < 0) {
        jp.mysteryStep = jp.solvedMysteries.includes(mysteryId) ? 3 : 0;
      }
      saveJourneyProgress();
    },
    onClose: () => {
      host.innerHTML = '';
      modalOpen = false;
      syncPauseState();
    },
  });
}

function openSkillsDrawer(): void {
  closeDialogue();
  closeActiveOverlays();
  skillsOpen = true;
  syncPauseState();
  const host = document.getElementById('skills-drawer')!;
  renderSkillsDrawer(host, {
    state,
    route,
    extraMastered: state.masteredActs,
    xp: state.xp,
    onClose: () => {
      host.innerHTML = '';
      skillsOpen = false;
      syncPauseState();
    },
  });
}

async function runNpcTurn(
  npc: NearestNpcInfo,
  playerText: string,
  mode: 'domino' | 'type' | 'voice',
): Promise<TurnResponse | null> {
  const h = hist(npc.name);
  h.push({ role: 'player', text: playerText, viaVoice: mode === 'voice' });

  // Tier 3 Vinyl Mastery: did Amit actually APPLY a word learned from a Khidki song?
  const masteredSongId = checkDialogueAppliesKhidkiWord(loadKhidkiProgress(), playerText);
  if (masteredSongId) {
    const song = KHIDKI_SONGS[masteredSongId];
    state.xp = (state.xp ?? 0) + 50;
    saveState(state);
    updateSkillsBtn();
    addRumor(apnaState, `Amit used "${song.titleRom}" lyrics right inside coach ${activeCoachZone}!`);
    saveApnaState(route.id, apnaState);
    sound?.epiphanySnap();
    proximityVoices?.playChorus('cheer');
    toast(`★ Crystal Glass! Used "${song.titleRom}" in real chat (+50 XP)!`);
  }

  const coach = normalizeCoach(npc.coach);
  const phrase = phraseForNpc(npc);

  try {
    const res = await postTurnApi({
      routeId: route.id,
      lang: route.lang,
      coach,
      npc: npc.name,
      playerText,
      mode,
      clippedWords: Object.keys(state.clipped),
      masteredWords: Object.entries(state.clipped)
        .filter(([, w]) => w.mastered)
        .map(([k]) => k),
      history: h.slice(-12).map((item) => ({ role: item.role, text: item.text })),
      questState: questText(),
      inventory: state.inventory,
      wallet: state.wallet,
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const j = (await res.json()) as TurnResponse & { capped?: boolean };
    if (j.capped) { liveCapped = true; updateModePill(); }
    if (j.apna) {
      mergeServerApna(apnaState, j.apna);
      saveApnaState(route.id, apnaState);
    }
    if (j.newBadge) {
      toast(`🏷️ Gossip Badge: ${j.newBadge.icon ? `${j.newBadge.icon} ` : ''}${j.newBadge.title}`);
    }
    if (j.newRumor) {
      toast(`🗣️ Rumor spread: ${j.newRumor}`);
    }
    if (j.sealedWord) {
      markSealedWordInApna(j.sealedWord);
      toast(`✨ Sealed in gold! "${j.sealedWord}"`);
      sound?.epiphanySnap();
      proximityVoices?.playChorus('snap');
    }
    checkMysteryAdvance(npc.name);
    const lesson = (j.lesson ?? lessonForPhrase(route.id, phrase)) as TeachingLesson;
    const jExtra = j as TurnResponse & { speakerUsed?: string; reviewWords?: string[] };
    if (jExtra.reviewWords?.length) {
      toast(`🧠 EmbeddingGemma-2 recalled: ${jExtra.reviewWords.slice(0, 2).join(', ')}`);
    }

    h.push({
      role: 'npc',
      text: j.npcGloss ? `${j.npcNative} — ${j.npcGloss}` : j.npcNative,
      native: j.npcNative,
      phonetic: j.npcPhonetic,
      gloss: j.npcGloss,
      reaction: j.reaction ?? 'nod',
      audioUrl: j.audioUrl,
      slowAudioUrl: j.slowAudioUrl,
      lesson,
      recast: j.recast,
      evaluation: j.evaluation,
      detectedMix: j.detectedMix,
      modelUsed: j.modelUsed,
      source: j.capped ? 'capped' : j.source,
      speakerUsed: jExtra.speakerUsed,
      reviewWords: jExtra.reviewWords,
    });

    // Real Bulbul audio playback
    if (j.audioUrl) {
      playAudio(j.audioUrl, 1);
    }

    // Track speech act mastery + XP locally if server returns evaluation
    if (j.evaluation?.speechAct) {
      state.masteredActs = state.masteredActs ?? {};
      state.masteredActs[j.evaluation.speechAct] =
        (state.masteredActs[j.evaluation.speechAct] ?? 0) + 1;
    }
    if (typeof j.evaluation?.score === 'number' && j.evaluation.score > 0) {
      state.xp = (state.xp ?? 0) + Math.round(j.evaluation.score * 15);
    }

    return j;
  } catch {
    h.push({
      role: 'npc',
      text: liveMode
        ? 'Tunnel noise swallowed that reply — live call did not finish. Nothing canned was shown; please try again.'
        : 'Mock rehearsal engine did not respond just now — tap a phrase domino to continue.',
      reaction: 'lean',
      source: 'error',
    });
    return null;
  }
}

function renderActiveDialogue(thinking = false): void {
  if (!activeNpc) return;
  const npc = activeNpc;
  const drawer = document.getElementById('drawer')!;
  const phrase = officerOpenerForRole(route, npc.archetypeId || npc.id || npc.name);
  const gameKind = miniGameKindForNpc(npc);
  const guest = findGuestForNpc(npc);
  const coach = normalizeCoach(npc.coach);

  const handleTurn = async (
    playerText: string,
    mode: 'domino' | 'type' | 'voice',
    chosen?: Phrase,
  ) => {
    renderActiveDialogue(true);
    lastRepairNotice = undefined;
    const resp = await runNpcTurn(npc, playerText, mode);
    const anchors = anchorWordsForRoute(route);
    const recall = checkRecallMatch(playerText, anchors);
    const sceneKey: JourneyScene =
      coach === 'PLATFORM' ? 'halt'
        : npc.archetypeId === 'tte' || npc.name.toLowerCase().includes('tte') ? 'tte'
          : coach === 'B2' ? 'ajji'
            : 'hawker';

    if (chosen) {
      act({ type: 'use', word: chosen.word, phrase: chosen.word, coach });
      recordWordProgress({
        route,
        native: chosen.word.native,
        phonetic: chosen.word.phonetic,
        gloss: chosen.word.gloss,
        stage: mode === 'voice' ? 'spoken' : 'tried',
        viaVoice: mode === 'voice',
      });
    } else if (recall.matched && recall.matchedWord) {
      recordWordProgress({
        route,
        native: recall.matchedWord.native,
        phonetic: recall.matchedWord.phonetic,
        gloss: recall.matchedWord.gloss,
        stage: mode === 'voice' ? 'spoken' : 'tried',
        viaVoice: mode === 'voice',
      });
      const matched = route.phrases.find((x) => x.word.native === recall.matchedWord!.native);
      if (matched) act({ type: 'use', word: matched.word, phrase: matched.word, coach });
    } else if (resp?.questSignals?.usedClippedWord || resp?.prism?.masteredWord) {
      const targetWord = resp.questSignals?.usedClippedWord ?? resp.prism.masteredWord;
      const matched = route.phrases.find((x) => x.word.native === targetWord);
      if (matched) {
        act({ type: 'use', word: matched.word, phrase: matched.word, coach });
        recordWordProgress({
          route,
          native: matched.word.native,
          phonetic: matched.word.phonetic,
          gloss: matched.word.gloss,
          stage: mode === 'voice' ? 'spoken' : 'tried',
          viaVoice: mode === 'voice',
        });
      }
    }

    const recalled = Boolean(
      chosen || recall.matched || resp?.questSignals?.usedClippedWord || resp?.prism?.masteredWord,
    );

    if (!recalled && (recall.englishOnly || mode !== 'domino')) {
      const repair = funnyMisunderstanding(route, sceneKey, playerText);
      lastRepairNotice = {
        npcLine: repair.npcLine,
        npcPhonetic: repair.npcPhonetic,
        npcGloss: repair.npcGloss,
        retryPrompt: repair.retryPrompt,
        targetNative: repair.targetWord.native,
      };
    }

    // Strict recall gating: polite English alone never unlocks Stamp 2 or Stamp 3!
    if (coach === 'B2' && !state.stamps[1]) {
      const out = dilemmaChoice(route, 'help');
      act({ type: 'dilemma', success: true, coach: 'B2', strictRecall: true, recalled });
      if (recalled) {
        toast(`${route.dilemma.resolution} ${out.clue}`);
      } else {
        toast(`Ajji smiles warmly — try one ${route.language} word (like ${lastRepairNotice?.targetNative ?? 'a phrase'})!`);
      }
    }

    if (npc.archetypeId === 'tte' || npc.name.toLowerCase().includes('tte')) {
      const v = tteCheck(state, chosen ?? null);
      act({ type: 'tte', success: true, coach, strictRecall: true, recalled });
      if (recalled) {
        toast(v.warmthLine);
      } else {
        toast(`The TTE chuckles — show one ${route.language} word to earn Stamp 3!`);
      }
    }

    if (coach === 'PLATFORM' && !haltDone) {
      if (recalled) {
        haltDone = true;
        act({
          type: 'halt-buy',
          item: route.haltSpecialty.name,
          price: route.haltSpecialty.price,
          coach: 'PLATFORM',
          strictRecall: true,
          recalled: true,
        });
        toast(route.haltSpecialty.line);
      } else {
        act({
          type: 'halt-buy',
          item: route.haltSpecialty.name,
          price: route.haltSpecialty.price,
          coach: 'PLATFORM',
          strictRecall: true,
          recalled: false,
        });
      }
    }

    if (recalled) sound?.coinClink();
    renderActiveDialogue(false);
  };

  renderDialogue(drawer, {
    npcName: npc.name,
    cultureLabel: guest?.regionFlavor ?? `${coach} traveler`,
    challengeLabel: guest ? CHALLENGE_LABELS[guest.miniChallenge] : undefined,
    spriteUrl: npc.sprite
      ? `/sprites/${npc.sprite.endsWith('.png') ? npc.sprite : `${npc.sprite}.png`}`
      : undefined,
    phrase,
    choices: choicesForNpc(npc),
    history: hist(npc.name),
    thinking,
    liveMode: liveMode && !liveCapped,
    liveCapped,
    recording: isRecording,
    micMessage,
    micIsError,
    hintLevel: hintLevelForStage(
      getWordStage(route.id, phrase.word.native),
      coach === 'PLATFORM' ? 'halt' : undefined,
    ),
    wordStages: getRouteMasteryMap(route.id),
    repairNotice: lastRepairNotice,
    pronunciation: lastPronunciation,
    onPlaySlowTarget: (txt) => {
      void auditionVoiceLine({ text: txt, lang: route.lang, npc: npc.name, coach, pace: 0.72 });
    },
    onOpenVoiceLab: () => openVoiceLab(npc.name, phrase.native),
    onClose: () => closeDialogue(),
    onPlayAudio: (url, rate) => playAudio(url, rate),
    onEchoRecast: (text) => {
      void handleTurn(text, 'type');
    },
    onChoose: (chosen) => {
      void handleTurn(chosen.native, 'domino', chosen);
    },
    onFreeText: (text) => {
      void handleTurn(text, 'type');
    },
    onMicDown: () => {
      void startVoiceRecording(npc, (transcript) => handleTurn(transcript, 'voice'));
    },
    onMicUp: () => {
      void finishVoiceRecording(npc, (transcript) => handleTurn(transcript, 'voice'));
    },
    onSwitchToGame: gameKind
      ? () => {
          closeDialogue();
          openMiniGame(gameKind, npc);
        }
      : undefined,
  });
}

function openDialogue(npc: NearestNpcInfo): void {
  closeActiveOverlays();
  activeNpc = npc;
  dialogueOpen = true;
  micMessage = '';
  micIsError = false;
  lastRepairNotice = undefined;
  syncPauseState();
  sound?.duck(true);
  renderActiveDialogue(false);
}

function closeDialogue(): void {
  if (mic.recording) mic.cancel();
  isRecording = false;
  dialogueOpen = false;
  activeNpc = null;
  lastRepairNotice = undefined;
  const drawer = document.getElementById('drawer');
  if (drawer) {
    drawer.innerHTML = '';
    drawer.classList.remove('sve-open');
    drawer.removeAttribute('data-open');
  }
  sound?.duck(false);
  syncPauseState();
}

function flagHawker(): void {
  openMiniGame('chai-rush', syntheticNpcForKind('chai-rush'));
}

function openChatForHawker(): void {
  const orderPhrases = choicesForRole(route, 'chai-wallah');
  const hawkerNpc = syntheticNpcForKind('chai-rush');
  activeNpc = hawkerNpc;
  dialogueOpen = true;
  sound?.cupClink();
  syncPauseState();

  const drawer = document.getElementById('drawer')!;
  const cry: Phrase = {
    id: 'hawker-cry',
    act: 'order',
    coach: 'S2',
    native: route.hawkerCry.native,
    phonetic: route.hawkerCry.phonetic,
    gloss: route.hawkerCry.gloss,
    word: {
      native: route.foods[0].native,
      phonetic: route.foods[0].name,
      gloss: route.foods[0].name,
    },
    speaker: 'Chai Wallah',
  };

  const guest = findGuestForNpc(hawkerNpc);

  renderDialogue(drawer, {
    npcName: `Chai Wallah — ${route.foods.map((f) => `${f.name} ₹${f.price}`).join(' · ')}`,
    cultureLabel: guest?.regionFlavor ?? 'S2 Aisle Hawker',
    challengeLabel: 'Haggle Duel',
    spriteUrl: '/sprites/chai_right_a.png',
    phrase: cry,
    choices: orderPhrases.slice(0, 4),
    history: hist('Chai Wallah'),
    liveMode: liveMode && !liveCapped,
    liveCapped,
    recording: isRecording,
    micMessage,
    micIsError,
    hintLevel: hintLevelForStage(getWordStage(route.id, cry.word.native), 'hawker'),
    wordStages: getRouteMasteryMap(route.id),
    repairNotice: lastRepairNotice,
    pronunciation: lastPronunciation,
    onPlaySlowTarget: (txt) => {
      void auditionVoiceLine({ text: txt, lang: route.lang, npc: hawkerNpc.name, coach: 'S2', pace: 0.72 });
    },
    onOpenVoiceLab: () => openVoiceLab(hawkerNpc.name, cry.native),
    onClose: () => closeDialogue(),
    onPlayAudio: (url, rate) => playAudio(url, rate),
    onChoose: (chosen) => {
      const negotiated = chosen.act === 'negotiate';
      const items = [route.foods[0].name, route.foods[1]?.name ?? route.foods[0].name];
      const res = hawkerOrder(route, items, negotiated);
      const total = res.total ?? route.foods[0].price;
      const saved = Math.max(0, res.discount ?? 0);
      act({ type: 'order', item: route.foods[0].name, price: total, coach: 'S2', word: chosen.word });
      if (negotiated) {
        act({ type: 'negotiate', coach: 'S2', word: chosen.word, saved });
      }
      toast(res.warmthLine);
      sound?.coinClink();
      closeDialogue();
    },
    onFreeText: (text) => {
      void (async () => {
        renderActiveDialogue(true);
        await runNpcTurn(hawkerNpc, text, 'type');
        renderActiveDialogue(false);
      })();
    },
    onMicDown: () => {
      void startVoiceRecording(hawkerNpc, async (transcript) => {
        renderActiveDialogue(true);
        await runNpcTurn(hawkerNpc, transcript, 'voice');
        renderActiveDialogue(false);
      });
    },
    onMicUp: () => {
      void finishVoiceRecording(hawkerNpc, async (transcript) => {
        renderActiveDialogue(true);
        await runNpcTurn(hawkerNpc, transcript, 'voice');
        renderActiveDialogue(false);
      });
    },
    onSwitchToGame: () => {
      closeDialogue();
      openMiniGame('chai-rush', hawkerNpc);
    },
  });
}

/* ------------------------------------------------------------------ */
/* Real Push-to-Talk Mic Capture -> POST /api/turn kind:'transcribe'   */
/* ------------------------------------------------------------------ */

async function startVoiceRecording(
  npc: NearestNpcInfo,
  onTranscript: (text: string) => Promise<void>,
): Promise<void> {
  if (isRecording) return;
  try {
    micMessage = 'Listening… release when done (max 28s).';
    micIsError = false;
    isRecording = true;
    renderActiveDialogue(false);

    await mic.start({
      maxDurationSec: 28,
      onLevel: (rms) => updateMicWaveform(rms),
      onAutoStop: (rec) => {
        isRecording = false;
        void transcribeAndSend(npc, rec.audioBase64, rec.mimeType, rec.durationSec, onTranscript);
      },
      onError: (err) => {
        isRecording = false;
        micMessage = err.message;
        micIsError = true;
        renderActiveDialogue(false);
      },
    });
  } catch (err) {
    isRecording = false;
    micMessage =
      err instanceof MicError
        ? err.message
        : 'Could not open microphone — type freely or tap a domino instead.';
    micIsError = true;
    if (dialogueOpen) renderActiveDialogue(false);
    else toast(micMessage);
  }
}

async function finishVoiceRecording(
  npc: NearestNpcInfo,
  onTranscript: (text: string) => Promise<void>,
): Promise<void> {
  if (!isRecording && !mic.recording) return;
  try {
    const rec = await mic.stop();
    isRecording = false;
    updateMicWaveform(0);
    await transcribeAndSend(npc, rec.audioBase64, rec.mimeType, rec.durationSec, onTranscript);
  } catch (err) {
    isRecording = false;
    updateMicWaveform(0);
    micMessage =
      err instanceof MicError
        ? err.message
        : 'Did not catch that — try holding the mic a moment longer or type freely.';
    micIsError = true;
    if (dialogueOpen) renderActiveDialogue(false);
  }
}

async function transcribeAndSend(
  npc: NearestNpcInfo,
  audioBase64: string,
  mimeType: string,
  durationSec: number,
  onTranscript: (text: string) => Promise<void>,
): Promise<void> {
  micMessage = 'Transcribing your voice…';
  micIsError = false;
  if (dialogueOpen) renderActiveDialogue(false);

  const vocabulary = Object.keys(state.clipped).slice(0, 20);
  try {
    const res = await postTurnApi({
      kind: 'transcribe',
      routeId: route.id,
      lang: route.lang,
      coach: normalizeCoach(npc.coach),
      npc: npc.name,
      audioBase64,
      mimeType,
      durationSec,
      vocabulary,
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      micMessage = j?.error || `Could not transcribe (HTTP ${res.status}). Type or tap a domino!`;
      micIsError = true;
      if (dialogueOpen) renderActiveDialogue(false);
      return;
    }
    const text = String(j?.transcript ?? j?.text ?? '').trim();
    const product: 'dictate' | 'saaras' = j?.product === 'dictate' ? 'dictate' : 'saaras';
    if (!text) {
      micMessage = liveMode
        ? 'Could not make out clear words — try speaking a touch closer, or type freely.'
        : 'Mock mode (₹0): voice was captured safely, no live ASR key connected. Type or tap a domino to reply!';
      micIsError = false;
      if (dialogueOpen) renderActiveDialogue(false);
      return;
    }
    const targetPhrase = phraseForNpc(npc).word.native;
    const tToks = targetPhrase.toLowerCase().split(/\s+/).map((w) => w.replace(/[.,!?।]/g, '')).filter(Boolean);
    const hLow = text.toLowerCase();
    const hits = tToks.filter((w) => hLow.includes(w)).length;
    lastPronunciation = {
      heard: text,
      target: targetPhrase,
      ratio: tToks.length ? hits / tToks.length : 1,
      slowText: targetPhrase,
      product,
    };
    micMessage = `${product === 'dictate' ? '🎙 Dictate' : '🎙 Saaras'} heard: “${text}”`;
    micIsError = false;
    await onTranscript(text);
  } catch {
    micMessage = 'Network error transcribing audio — type freely or tap a domino.';
    micIsError = true;
    if (dialogueOpen) renderActiveDialogue(false);
  }
}

function victory(): void {
  closeDialogue();
  closeActiveOverlays();
  modalOpen = true;
  syncPauseState();
  const host = document.getElementById('modal')!;
  activeMiniGameCleanup = openArrivalFinalTest(host, {
    state,
    route,
    onPlayWord: (text, npcName, pace) => {
      void auditionVoiceLine({ text, lang: route.lang, npc: npcName, coach: 'PLATFORM', pace: pace ?? 0.92 });
    },
    onOpenPostcard: () => openPostcard(),
    onBoardAnother: () => {
      closeMiniGame();
      showDeparture();
    },
    onKeepRiding: () => {
      closeMiniGame();
    },
    onComplete: (passed, total) => {
      state.xp = (state.xp ?? 0) + passed * 30;
      saveState(state);
      updateSkillsBtn();
      toast(`🏁 Arrival test done! ${passed}/${total} recalled cold (+${passed * 30} XP)!`);
    },
  });
  sound?.stampThud();
}

/* ------------------------------------------------------------------ */
/* Global keyboard handling (P1-2 fixed: isTypingTarget + e.repeat)    */
/* ------------------------------------------------------------------ */

function syncKeycapLights(): void {
  document.querySelectorAll<HTMLElement>('[data-keycap]').forEach((el) => {
    const key = el.dataset.keycap ?? '';
    el.classList.toggle('is-lit', litKeys.has(key));
  });
}

window.addEventListener('keydown', (e) => {
  if (!started) return;

  // Always allow Escape to close drawers/modals even from inputs
  if (e.key === 'Escape') {
    if (skillsOpen) {
      document.getElementById('skills-drawer')!.innerHTML = '';
      skillsOpen = false;
      syncPauseState();
      return;
    }
    if (modalOpen) {
      closeMiniGame();
      return;
    }
    if (dialogueOpen) {
      closeDialogue();
      return;
    }
    return;
  }

  // P1-2: Never hijack typing inside INPUT / TEXTAREA / SELECT / contentEditable
  if (isTypingTarget(e.target)) return;
  if (e.repeat) return;

  const k = e.key.toLowerCase();

  // Light up WASD keycaps when moving on stage
  if (!dialogueOpen && !skillsOpen && !modalOpen) {
    if (k === 'w' || k === 'arrowup') litKeys.add('w');
    if (k === 'a' || k === 'arrowleft') litKeys.add('a');
    if (k === 's' || k === 'arrowdown') litKeys.add('s');
    if (k === 'd' || k === 'arrowright') litKeys.add('d');
    syncKeycapLights();
  }

  if (k === 'e' && !dialogueOpen && !skillsOpen && !modalOpen) {
    if (nearestNpcInfo) handleNpcInteract(nearestNpcInfo);
    else toast('Walk a little closer to a passenger to talk!');
    return;
  }

  if (k === 'f' && !dialogueOpen && !skillsOpen && !modalOpen) {
    flagHawker();
    return;
  }

  if (k === 'v' && !dialogueOpen && !skillsOpen && !modalOpen) {
    void openWordPowers();
    return;
  }

  if (k === 'k' && !dialogueOpen && !skillsOpen && !modalOpen) {
    openAksharaLab();
    return;
  }

  if (k === 'm' && !dialogueOpen && !skillsOpen && !modalOpen) {
    openQuestNotebook('map');
    return;
  }

  if (k === 'x' && !dialogueOpen && !skillsOpen && !modalOpen) {
    toggleXRayMode();
    return;
  }

  if (k === ' ') {
    e.preventDefault();
    if (!spaceHeldForMic) {
      spaceHeldForMic = true;
      const target = activeNpc ?? nearestNpcInfo;
      if (target) {
        if (!dialogueOpen) openDialogue(target);
        void startVoiceRecording(target, async (transcript) => {
          renderActiveDialogue(true);
          await runNpcTurn(target, transcript, 'voice');
          renderActiveDialogue(false);
        });
      } else {
        toast('Walk near a passenger first, then hold Space to speak!');
      }
    }
  }
});

window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'w' || k === 'arrowup') litKeys.delete('w');
  if (k === 'a' || k === 'arrowleft') litKeys.delete('a');
  if (k === 's' || k === 'arrowdown') litKeys.delete('s');
  if (k === 'd' || k === 'arrowright') litKeys.delete('d');
  syncKeycapLights();

  if (k === ' ' && spaceHeldForMic) {
    spaceHeldForMic = false;
    const target = activeNpc ?? nearestNpcInfo;
    if (target) {
      void finishVoiceRecording(target, async (transcript) => {
        renderActiveDialogue(true);
        await runNpcTurn(target, transcript, 'voice');
        renderActiveDialogue(false);
      });
    }
  }
});

let relayCleanup: (() => void) | null = null;
function showRelay(index: number): void {
  if (!route.id.includes('kannada')) {
    // Judge path: relays are authored Kannada-deep; take them there in one tap.
    toast('Adhuri Baat lives on the Kannada Kaveri route — boarding you there.');
    boardRoute('kannada', state?.nativeTongue ?? 'en-IN');
    window.setTimeout(() => showRelay(index), 600);
    return;
  }
  relayCleanup?.();
  modalOpen = true; syncPauseState();
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;inset:0;z-index:120;overflow:auto;background:#f6ecd9';
  host.innerHTML = PANEL_LOADING_HTML;
  document.body.appendChild(host);
  // Until the chunk lands, cleanup = cancel: a newer showRelay (or any
  // relayCleanup call) removes the placeholder and the late render is dropped.
  let relayCancelled = false;
  relayCleanup = () => { relayCancelled = true; host.remove(); };
  void Promise.all([
    import('./ui/relayPlayer'),
    import('./content/relays'),
    import('./game/relayEngine'),
  ]).then(
    ([{ renderRelayPlayer }, { KANNADA_RELAYS }, { saveAdhuri }]) => {
      if (relayCancelled) return;
      host.innerHTML = '';
      const innerCleanup = renderRelayPlayer(host, {
        relay: KANNADA_RELAYS[index],
        hasNextRelay: index < KANNADA_RELAYS.length - 1,
        onLedger: (entry, detail) => {
          try {
            const led = JSON.parse(localStorage.getItem('adhuri-relay-ledger') ?? '[]')
              .filter((e: { id?: string }) => e.id !== entry.relayId);
            led.push({
              id: entry.relayId, fromName: detail.fromName, toName: detail.toName,
              fromLanguage: 'Kannada', fromLang: 'kn-IN', toLanguage: 'Kannada', toLang: 'kn-IN',
              intent: detail.intent, amitSentence: detail.carryUtterance,
              amitSentenceRoman: entry.sentencePhonetic, gist: entry.diaryLine,
              station: detail.station, whenLabel: 'today', landedAs: detail.landedAs,
              direction: 'carried',
            });
            localStorage.setItem('adhuri-relay-ledger', JSON.stringify(led));
          } catch { /* private mode */ }
        },
        onSpeak: (text, lang) => { void speakForNpc(text, 'Ajji', lang as ScriptLangCode); },
        onAdhuri: (record) => { saveAdhuri(localStorage, record); },
        onDone: (result) => {
          relayCleanup = null;
          modalOpen = false; syncPauseState();
          host.remove();
          if (result.action === 'next-relay' && index < KANNADA_RELAYS.length - 1) showRelay(index + 1);
        },
      });
      relayCleanup = () => { innerCleanup(); host.remove(); };
    },
    () => {
      if (relayCancelled) return;
      relayCleanup = null;
      modalOpen = false; syncPauseState();
      host.remove();
      toast('Adhuri Baat could not load — check your connection and tap again.');
    },
  );
}

// ── Homepage onboarding (Adhuri Baat cold open) ─────────────────────────
// Aditya's verdict (27 Dec): the original intro film + homepage/landing
// (moving train, route/train selection) are the FIRST screen again. The
// ~6-page onboarding (Nani's voicemail → Ajji carry) lives ON/through the
// homepage as an overlay: launched from the homepage, always skippable
// (Skip button + Esc), and the route board stays mounted underneath —
// skipping returns straight to choosing a train, nothing is blocked.
let coldOpenCleanup: (() => void) | null = null;
function boardRoute(routeId: string, nativeTongue: string): void {
  route = routeById(routeId) ?? ROUTES[0];
  const saved = loadState();
  state = saved && saved.routeId === routeId ? saved : createState(routeId, nativeTongue);
  state.nativeTongue = nativeTongue;
  initApnaStateForRoute(route.id);
  startGame();
}
function openDiaryOverlay(label: string): void {
  const host = document.createElement('div');
  host.innerHTML = PANEL_LOADING_HTML;
  document.body.appendChild(host);
  void import('./ui/diary').then(
    ({ renderDiary, emptyDiaryData }) => {
      const data = emptyDiaryData(label);
      try {
        const raw = localStorage.getItem('adhuri-diary-first-proof');
        if (raw) { const e = JSON.parse(raw); data.firstProof = { id: e.phraseId, sentence: e.native, roman: e.phonetic, gist: e.gloss, language: e.language, lang: 'mr-IN' as never, withWhom: 'the chai wallah', headline: e.stamp }; }
        const led = localStorage.getItem('adhuri-relay-ledger');
        if (led) data.ledger = JSON.parse(led);
      } catch { /* private mode */ }
      // Real can-dos from completed relays (honest: only what was carried).
      data.canDos = (Array.isArray(data.ledger) ? data.ledger : []).map((e: any, i: number) => ({
        id: `cando-${e.id ?? i}`, statement: `Carry a sentence for ${e.fromName ?? 'a passenger'} in ${e.fromLanguage ?? 'Kannada'}`,
        language: e.fromLanguage ?? 'Kannada', lang: e.fromLang ?? 'kn-IN',
        sceneId: e.id ?? `relay-${i}`, sceneLabel: e.station ?? 'on the train',
        phraseUsed: e.amitSentence ?? '', whenLabel: e.whenLabel === 'today' ? 'this journey' : (e.whenLabel ?? 'this journey'),
      }));
      host.innerHTML = '';
      renderDiary(host, data, {
        onClose: () => host.remove(),
        onSpeak: (text, lang) => { void speakForNpc(text, 'Ajji', lang as ScriptLangCode); },
      });
    },
    () => {
      host.remove();
      toast('Your diary could not load — check your connection and tap again.');
    },
  );
}
function showColdOpenOverlay(): void {
  coldOpenCleanup?.();
  const host = document.createElement('div');
  host.id = 'cold-open-overlay';
  host.style.cssText = 'position:fixed;inset:0;z-index:110;overflow:auto';
  document.body.appendChild(host);
  const close = (): void => { coldOpenCleanup?.(); coldOpenCleanup = null; host.remove(); };
  coldOpenCleanup = renderColdOpen(host, {
    route: routeById('marathi-deccan-queen')!,
    serverKeyAvailable: () => serverKeyAvailable,
    // Skip / Esc → back to the homepage exactly as it was (route select live).
    onSkip: () => {
      close();
      document.getElementById('dep-voicemail-btn')?.focus({ preventScroll: true });
    },
    onOpenDiary: (entry) => {
      if (entry) {
        try { localStorage.setItem('adhuri-diary-first-proof', JSON.stringify(entry)); } catch { /* private mode */ }
      }
      openDiaryOverlay('Swarna Vana Express · first journey');
    },
    onDone: (r) => {
      close();
      if (r.diaryEntry) {
        try { localStorage.setItem('adhuri-diary-first-proof', JSON.stringify(r.diaryEntry)); } catch { /* private mode */ }
      }
      const tongue = loadState()?.nativeTongue ?? 'en-IN';
      boardRoute(r.language ?? 'marathi-deccan-queen', tongue);
    },
  });
}

// Boot with Aditya's original first screen: the cinematic intro film,
// then the homepage/landing (moving train + route/train selection).
// Onboarding is one tap from the homepage and skippable — never a wall.
// Static import so Vite bundles the preload module (the old ignored
// variable dynamic import 404'd in production and preload never ran).
try {
  startPreload();
  // Predictive: after homepage settles, idle-warm near tier (sprites,
  // paintings, Vanu expressions) at concurrency 2 / low priority so
  // boarding feels instant — never competes with first paint.
  const warm = () => { const c = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection; if (c?.saveData || c?.effectiveType === '2g' || c?.effectiveType === 'slow-2g') return; void prefetchTier('near'); };
  if ('requestIdleCallback' in window) requestIdleCallback(warm, { timeout: 6000 });
  else setTimeout(warm, 4000);
} catch { /* preload is an optimisation, never a gate */ }
// Base history entry = homepage (intro overlays it; Skip lands here).
// Boarding pushes a train entry on top, so Back returns home.
try { if (!isSveHistoryState(history.state)) history.replaceState({ sveView: 'home' }, ''); } catch { /* sandboxed */ }
showOpeningStory();
