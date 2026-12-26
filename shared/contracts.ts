// FROZEN CONTRACTS — Wave 0. Lanes build against these; changes via coordinator only.
export type LangCode = 'kn-IN'|'ta-IN'|'mr-IN'|'bn-IN'|'ml-IN'|'te-IN'|'gu-IN'|'pa-IN'|'od-IN'|'hi-IN'|'en-IN';
export type CoachId = 'A1'|'B2'|'S2'|'PC'|'PLATFORM';
export type SpeechAct = 'greet'|'ask-where'|'numbers'|'order'|'polite'|'time'|'negotiate'|'thank';
export interface WordClip { native:string; phonetic:string; gloss:string }
export interface Phrase { id:string; act:SpeechAct; coach:CoachId; native:string; phonetic:string; gloss:string; word:WordClip; speaker:string; replyNative?:string; replyPhonetic?:string; replyGloss?:string }
export interface FoodItem { name:string; native:string; price:number }
export interface RoutePack {
  id:string; language:string; lang:LangCode; nativeName:string; trainName:string; trainNo:string;
  from:string; to:string; halt:string; tier:'flagship'|'new'; biome:string; biomeKind:string;
  accent:string; sky:[string,string]; foods:FoodItem[];
  hawkerCry:{native:string;phonetic:string;gloss:string};
  phrases:Phrase[]; // >=16 flagship, >=10 template; cover all 8 acts
  dilemma:{ title:string; setup:string; clue:string; resolution:string };
  haltSpecialty:{ name:string; native:string; price:number; line:string };
  gossip:string[]; // ambient one-liners (English narration w/ native sprinkle ok)
}
export interface PlayerState { routeId:string; nativeTongue:string; wallet:number; stamps:boolean[]; clipped:Record<string,WordClip&{mastered:boolean}>; inventory:string[]; coach:CoachId; x:number; questStage:number; startedAt:number; masteredActs?:Record<string,number>; memoryFacts?:string[]; xp?:number }
export interface LessonBreakdownItem { token:string; phonetic:string; meaning:string }
export interface LessonCard { breakdown:LessonBreakdownItem[]; grammarTip:string; culturalHook:string; registerNote:string; challengePrompt?:string; challengeAnswerHint?:string }
export interface RecastHint { gently:string; betterNative:string; betterPhonetic:string; betterGloss:string; tryEcho:string }
export interface TurnEvaluation { verdict:string; score:number; nextHint:string; speechAct?:string }
export type SarvamProduct = 'saaras'|'dictate'|'prism'|'llm105b'|'bulbul'|'mayura'|'ivc'|'embedding';
export interface ChatTurn { role:'player'|'npc'; text:string }
export interface TurnRequest { routeId:string; lang:LangCode; coach:CoachId; npc:string; playerText:string; mode:'voice'|'domino'|'type';
  clippedWords:string[]; masteredWords?:string[]; history?:ChatTurn[]; questState?:string; inventory?:string[]; wallet?:number; sessionId?:string }
export type KinshipTier = 'Stranger'|'Acquaintance'|'Friend'|'Apna';
export interface GossipBadge {
  id:string; title:string; icon:string; story:string; earnedAt:number; triggeredBy:string;
}
export interface GossipRumor {
  id:string; text:string; targetNpc:string; sourceNpc:string; solved:boolean;
}
export interface CliffhangerTelegram {
  id:string; headline:string; body:string; targetCoach:CoachId; station:string;
  createdAt?:number; source?:'mock'|'live';
}
export interface ApnaSnapshot {
  sessionId:string;
  kinship:Record<string,number>;
  tiers:Record<string,KinshipTier>;
  badges:GossipBadge[];
  activeRumors:GossipRumor[];
  sealedWords:string[];
  telegrams:CliffhangerTelegram[];
  eventHistory:string[];
}
export interface RhymeClashSlipPair {
  heard:string; intended:string; badgeTitle:string; badgeIcon?:string; rumorText?:string;
}
export interface RhymeClashRequest {
  routeId:string; lang:LangCode; coach:CoachId; npc:string;
  hookPrompt:string; expectedHint:string; acceptedTerms:string[];
  slipPairs?:RhymeClashSlipPair[];
  playerText:string; mode:'voice'|'type'|'bluff';
  hintStripped?:boolean; sessionId?:string;
}
export interface RhymeClashResult {
  passed:boolean;
  register:'respect'|'adda'|'jugaad'|'blunt';
  hookMatch:number;
  slipDetected:boolean;
  slipTerm?:string;
  chorusEvent:'cheer'|'laugh'|'gasp'|'snap'|'none';
  npcNative:string; npcPhonetic:string; npcGloss:string;
  audioUrl?:string; speakerUsed?:string;
  kinshipDelta:number;
  apna:ApnaSnapshot;
  newBadge?:GossipBadge;
  newRumor?:string;
  sealedWord?:string;
  modelUsed?:string;
  source:'mock'|'live'|'seed-fallback';
  creditsSpent:number;
}
export interface TurnResponse { npcNative:string; npcPhonetic:string; npcGloss:string; prism:{intent:string;politeness:number;masteredWord?:string};
  reaction?:'nod'|'laugh'|'lean'|'surprise'|'warm'; questSignals?:{usedClippedWord?:string;questProgress?:string};
  lesson?:LessonCard; recast?:RecastHint; evaluation?:TurnEvaluation;
  audioUrl?:string; slowAudioUrl?:string; detectedMix?:string[]; modelUsed?:string;
  speakerUsed?:string; apna?:ApnaSnapshot; newBadge?:GossipBadge; newRumor?:string; sealedWord?:string;
  source:'mock'|'live'|'seed-fallback'; creditsSpent:number }
export const COACHES:{id:CoachId;label:string;register:string;pace:number}[]=[
 {id:'A1',label:'A1 · 2AC',register:'Polite / Slow',pace:0.85},
 {id:'B2',label:'B2 · 3AC',register:'Family Gossip',pace:1.0},
 {id:'S2',label:'S2 · Sleeper',register:'Hawkers / Fast',pace:1.12},
 {id:'PC',label:'PC · Pantry Car',register:'Chaos / Mystery',pace:1.05},
 {id:'PLATFORM',label:'Platform Halt',register:'60-second rush',pace:1.15}];
export const ACTS:SpeechAct[]=['greet','ask-where','numbers','order','polite','time','negotiate','thank'];
