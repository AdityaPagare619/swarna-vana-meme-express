// Content index — Swarna Vana Express.
// Aggregates the 10 route packs (one per Bulbul target language), flagship
// routes first, and validates them against the frozen contracts.
// Each routes/*.ts lane exports `export const pack: RoutePack`.
import { ACTS, COACHES } from '../../shared/contracts';
import type { CoachId, LangCode, Phrase, RoutePack, SpeechAct } from '../../shared/contracts';

import { pack as kannada } from './routes/kannada';
import { pack as tamil } from './routes/tamil';
import { pack as marathi } from './routes/marathi';
import { pack as bengali } from './routes/bengali';
import { pack as malayalam } from './routes/malayalam';
import { pack as telugu } from './routes/telugu';
import { pack as gujarati } from './routes/gujarati';
import { pack as punjabi } from './routes/punjabi';
import { pack as odia } from './routes/odia';
import { pack as hindi } from './routes/hindi';

/** Authored order: 5 flagship deep routes, then 5 new/template routes. */
const AUTHORED: RoutePack[] = [
  kannada,
  tamil,
  marathi,
  bengali,
  malayalam,
  telugu,
  gujarati,
  punjabi,
  odia,
  hindi,
];

/**
 * All playable routes, flagship first. Stable within each tier, so the
 * departure board shows Kannada/Tamil/Marathi/Bengali/Malayalam (flagship)
 * ahead of Telugu/Gujarati/Punjabi/Odia/Hindi (new), whatever order a
 * future pack declares its tier in.
 */
export const ROUTES: RoutePack[] = [
  ...AUTHORED.filter((r) => r.tier === 'flagship'),
  ...AUTHORED.filter((r) => r.tier !== 'flagship'),
];

export const FLAGSHIP_ROUTES: RoutePack[] = ROUTES.filter((r) => r.tier === 'flagship');
export const NEW_ROUTES: RoutePack[] = ROUTES.filter((r) => r.tier !== 'flagship');

/** The 10 Bulbul target languages every build must ship (en-IN is a native-tongue choice, not a target). */
export const EXPECTED_LANGS: LangCode[] = [
  'kn-IN', 'ta-IN', 'mr-IN', 'bn-IN', 'ml-IN',
  'te-IN', 'gu-IN', 'pa-IN', 'od-IN', 'hi-IN',
];

/**
 * Look a route up by pack id (e.g. 'kannada'). Falls back to a
 * case-insensitive match on id, language name, or lang code ('kn-IN')
 * so callers holding any of those identifiers still land on the pack.
 */
export function routeById(id: string): RoutePack | undefined {
  const exact = ROUTES.find((r) => r.id === id);
  if (exact) return exact;
  const needle = id.trim().toLowerCase();
  return ROUTES.find(
    (r) =>
      r.id.toLowerCase() === needle ||
      r.language.toLowerCase() === needle ||
      r.lang.toLowerCase() === needle,
  );
}

function resolve(route: RoutePack | string): RoutePack | undefined {
  return typeof route === 'string' ? routeById(route) : route;
}

/** Phrases authored for one coach/register of a route, in authored order. */
export function phrasesForCoach(route: RoutePack | string, coach: CoachId): Phrase[] {
  return resolve(route)?.phrases.filter((p) => p.coach === coach) ?? [];
}

/** Every phrase teaching one speech act on a route, in authored order. */
export function phrasesByAct(route: RoutePack | string, act: SpeechAct): Phrase[] {
  return resolve(route)?.phrases.filter((p) => p.act === act) ?? [];
}

/** First phrase teaching one speech act on a route (the canonical clip/use line). */
export function phraseByAct(route: RoutePack | string, act: SpeechAct): Phrase | undefined {
  return phrasesByAct(route, act)[0];
}

const blank = (v: unknown): boolean => typeof v !== 'string' || v.trim() === '';

/**
 * Validate route packs against the contract promises: 10 routes covering
 * the 10 target languages, unique ids, all 8 speech acts per route,
 * phrase-count floors (>=16 flagship, >=10 new), and no empty native /
 * phonetic / gloss text anywhere a player would read or hear it.
 * Returns human-readable issues; [] means the content is shippable.
 */
export function validateRoutes(routes: RoutePack[] = ROUTES): string[] {
  const issues: string[] = [];

  if (routes.length !== EXPECTED_LANGS.length) {
    issues.push(`expected ${EXPECTED_LANGS.length} routes, found ${routes.length}`);
  }
  for (const lang of EXPECTED_LANGS) {
    if (!routes.some((r) => r.lang === lang)) issues.push(`missing route for language ${lang}`);
  }

  const seenRouteIds = new Set<string>();
  for (const route of routes) {
    const tag = route.id || route.lang || '(unnamed route)';
    if (blank(route.id)) issues.push(`${tag}: empty route id`);
    else if (seenRouteIds.has(route.id)) issues.push(`${tag}: duplicate route id '${route.id}'`);
    seenRouteIds.add(route.id);

    for (const field of ['language', 'nativeName', 'trainName', 'trainNo', 'from', 'to', 'halt', 'biome', 'biomeKind', 'accent'] as const) {
      if (blank(route[field])) issues.push(`${tag}: empty ${field}`);
    }
    if (!route.sky?.every((c) => !blank(c))) issues.push(`${tag}: sky must be two non-empty colours`);
    if (!route.foods?.length) issues.push(`${tag}: no foods`);
    for (const food of route.foods ?? []) {
      if (blank(food.name) || blank(food.native)) issues.push(`${tag}: food with empty name/native`);
      if (!(food.price > 0)) issues.push(`${tag}: food '${food.name}' has non-positive price ${food.price}`);
    }
    if (blank(route.hawkerCry?.native) || blank(route.hawkerCry?.phonetic) || blank(route.hawkerCry?.gloss)) {
      issues.push(`${tag}: hawkerCry missing native/phonetic/gloss`);
    }
    for (const field of ['title', 'setup', 'clue', 'resolution'] as const) {
      if (blank(route.dilemma?.[field])) issues.push(`${tag}: dilemma.${field} is empty`);
    }
    if (blank(route.haltSpecialty?.name) || blank(route.haltSpecialty?.native) || blank(route.haltSpecialty?.line)) {
      issues.push(`${tag}: haltSpecialty missing name/native/line`);
    }
    if (!(route.haltSpecialty?.price > 0)) issues.push(`${tag}: haltSpecialty has non-positive price`);
    if (!route.gossip?.length || route.gossip.some(blank)) issues.push(`${tag}: gossip missing or has empty lines`);

    const floor = route.tier === 'flagship' ? 16 : 10;
    if (!route.phrases || route.phrases.length < floor) {
      issues.push(`${tag}: ${route.phrases?.length ?? 0} phrases, ${route.tier} floor is ${floor}`);
    }

    const actsPresent = new Set<SpeechAct>();
    const seenPhraseIds = new Set<string>();
    for (const phrase of route.phrases ?? []) {
      const ptag = `${tag}/${phrase.id || '(unnamed phrase)'}`;
      if (blank(phrase.id)) issues.push(`${ptag}: empty phrase id`);
      else if (seenPhraseIds.has(phrase.id)) issues.push(`${tag}: duplicate phrase id '${phrase.id}'`);
      seenPhraseIds.add(phrase.id);

      if (!ACTS.includes(phrase.act)) issues.push(`${ptag}: invalid act '${phrase.act}'`);
      else actsPresent.add(phrase.act);
      if (!COACHES.some((c) => c.id === phrase.coach)) issues.push(`${ptag}: invalid coach '${phrase.coach}'`);

      for (const field of ['native', 'phonetic', 'gloss', 'speaker'] as const) {
        if (blank(phrase[field])) issues.push(`${ptag}: empty ${field}`);
      }
      for (const field of ['native', 'phonetic', 'gloss'] as const) {
        if (blank(phrase.word?.[field])) issues.push(`${ptag}: empty word.${field}`);
      }
      // Reply fields are optional, but a half-authored reply would strand the NPC turn.
      const replyParts = [phrase.replyNative, phrase.replyPhonetic, phrase.replyGloss].filter((v) => !blank(v)).length;
      if (replyParts > 0 && replyParts < 3) issues.push(`${ptag}: partial reply (native/phonetic/gloss must come together)`);
    }
    for (const act of ACTS) {
      if (!actsPresent.has(act)) issues.push(`${tag}: missing speech act '${act}'`);
    }
  }

  return issues;
}
