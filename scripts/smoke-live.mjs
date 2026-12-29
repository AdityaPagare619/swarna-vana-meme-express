#!/usr/bin/env node
// smoke:live — honest smoke check of the deployed Swarna Express site.
//
//   npm run smoke:live
//   SMOKE_BASE_URL=https://swarna-meme-express.vercel.app npm run smoke:live
//   node scripts/smoke-live.mjs https://swarna-meme-express.vercel.app
//
// Default target is the live test deploy (host key, live AI). Point
// SMOKE_BASE_URL (or argv[2]) at the public play link to smoke that instead —
// note it currently reports requireKey=true / no server key, so keyless it
// is honestly NOT LIVE (live only via a player's own BYOK key).
//
// What it checks (keyless, ₹0, no credits spent):
//   GET /              -> 200 HTML for this app + its JS bundle is reachable
//   GET /api/turn      -> 200 JSON health { ok, mode, live, ... }
//   GET /api/conductor -> 200 JSON health { ok, route:'conductor', live, ... }
//
// Honesty rules (NO FAKE, same as api/turn.ts):
//   - "Reachable" is never reported as "live". If health says mock/scripted,
//     this prints NOT LIVE in plain words — that is the deployment's real
//     state (e.g. SARVAM_MODE / server key not set on that deploy), not a pass
//     dressed up as live AI.
//   - No API key is read from, or written to, any file. This script sends no
//     key at all by default. The only key path is opt-in BYOK from the
//     caller's own environment (see below); it is sent only as the
//     X-Sarvam-Api-Key header to the target site and never printed/logged.
//   - POST checks are opt-in (SMOKE_POST=1) because a live POST can spend
//     host/BYOK credits and charge the hybrid caps. Default run is GET-only.
//
// Exit codes:
//   0  site + both API health endpoints reachable and well-formed.
//      (May still be mock/scripted — read the verdict line.)
//   1  unreachable / non-200 / malformed response, OR SMOKE_REQUIRE_LIVE=1
//      and the deploy does not report live, OR an opt-in POST fails /
//      mislabels its source.
//   2  bad usage (unparseable base URL).
//
// Env knobs:
//   SMOKE_BASE_URL     target origin (default https://swarna-adhuri-test.vercel.app)
//   SMOKE_TIMEOUT_MS   per-request timeout (default 15000)
//   SMOKE_REQUIRE_LIVE=1  fail unless /api/turn reports live:true
//   SMOKE_POST=1       also POST one minimal turn + one conductor beat and
//                      verify the returned `source` label is honest
//                      (mock/scripted vs live). May spend credits if live.
//   SMOKE_BYOK=1       with SMOKE_POST=1, send SARVAM_API_KEY from the
//                      environment as X-Sarvam-Api-Key (never printed).
//                      Without it, POSTs are keyless (401 is then an honest
//                      outcome on require-key deploys, reported as such).

const DEFAULT_BASE = 'https://swarna-adhuri-test.vercel.app';
const timeoutMs = Number(process.env.SMOKE_TIMEOUT_MS) > 0
  ? Number(process.env.SMOKE_TIMEOUT_MS) : 15_000;
const requireLive = process.env.SMOKE_REQUIRE_LIVE === '1';
const doPost = process.env.SMOKE_POST === '1';
const useByok = process.env.SMOKE_BYOK === '1';

let base;
try {
  base = new URL(process.argv[2] || process.env.SMOKE_BASE_URL || DEFAULT_BASE);
  if (base.protocol !== 'https:' && base.hostname !== '127.0.0.1' && base.hostname !== 'localhost') {
    throw new Error('base URL must be https (http allowed only for localhost)');
  }
} catch (err) {
  console.error(`smoke:live: bad base URL: ${err.message}`);
  process.exit(2);
}
const origin = base.origin;

// BYOK key: environment only, only when explicitly opted in, never printed.
const byokKey = useByok ? (process.env.SARVAM_API_KEY || '').trim() : '';
if (useByok && !byokKey) {
  console.error('smoke:live: SMOKE_BYOK=1 but SARVAM_API_KEY is not set in the environment.');
  process.exit(2);
}
const authHeaders = byokKey ? { 'X-Sarvam-Api-Key': byokKey } : {};

let failures = 0;
const pass = (label, detail = '') => console.log(`  PASS  ${label}${detail ? ` — ${detail}` : ''}`);
const fail = (label, detail = '') => { failures += 1; console.log(`  FAIL  ${label}${detail ? ` — ${detail}` : ''}`); };
const warn = (label, detail = '') => console.log(`  WARN  ${label}${detail ? ` — ${detail}` : ''}`);

async function request(path, init = {}) {
  const started = Date.now();
  const res = await fetch(new URL(path, origin), {
    ...init,
    headers: { accept: 'application/json, text/html', ...authHeaders, ...(init.headers || {}) },
    redirect: 'follow',
    signal: AbortSignal.timeout(timeoutMs),
  });
  return { res, ms: Date.now() - started };
}

// Print only allowlisted health fields — never echo a whole payload, so a
// stray field can never leak a key/handle into smoke logs.
function pick(obj, keys) {
  const out = {};
  for (const k of keys) if (obj && obj[k] !== undefined) out[k] = obj[k];
  return out;
}

async function checkJsonHealth(path, label, validate, fields) {
  try {
    const { res, ms } = await request(path);
    const text = await res.text();
    let json;
    try { json = JSON.parse(text); } catch { /* handled below */ }
    if (res.status !== 200) {
      fail(label, `HTTP ${res.status} in ${ms}ms${json?.error ? ` (${json.error})` : ''}`);
      return null;
    }
    if (!json || typeof json !== 'object') {
      fail(label, `HTTP 200 but body is not JSON (${text.slice(0, 80).replace(/\s+/g, ' ')}…)`);
      return null;
    }
    const problem = validate(json);
    if (problem) { fail(label, problem); return json; }
    pass(label, `HTTP 200 in ${ms}ms ${JSON.stringify(pick(json, fields))}`);
    return json;
  } catch (err) {
    fail(label, `unreachable: ${err.cause?.code || err.name}: ${err.message}`);
    return null;
  }
}

console.log(`smoke:live -> ${origin}${doPost ? ' (with opt-in POST checks)' : ' (GET-only, no credits spent)'}`);

// 1. Homepage + bundle -------------------------------------------------------
let homeOk = false;
try {
  const { res, ms } = await request('/');
  const html = await res.text();
  if (res.status !== 200) {
    fail('GET /', `HTTP ${res.status} in ${ms}ms`);
  } else if (!/Swarna Express/i.test(html)) {
    fail('GET /', `HTTP 200 in ${ms}ms but HTML does not mention Swarna Express (wrong site?)`);
  } else {
    homeOk = true;
    pass('GET /', `HTTP 200 in ${ms}ms, ${html.length} bytes`);
    const bundle = html.match(/<script[^>]+src="(\/assets\/[^"]+\.js)"/)?.[1];
    if (!bundle) {
      warn('JS bundle', 'no /assets/*.js script tag found in HTML (dev build?)');
    } else {
      try {
        let { res: bRes, ms: bMs } = await request(bundle, { method: 'HEAD' });
        if (bRes.status === 405) ({ res: bRes, ms: bMs } = await request(bundle));
        if (bRes.status === 200) pass(`GET ${bundle}`, `HTTP 200 in ${bMs}ms`);
        else fail(`GET ${bundle}`, `HTTP ${bRes.status} in ${bMs}ms`);
      } catch (err) {
        fail(`GET ${bundle}`, `unreachable: ${err.cause?.code || err.name}: ${err.message}`);
      }
    }
  }
} catch (err) {
  fail('GET /', `unreachable: ${err.cause?.code || err.name}: ${err.message}`);
}

// 2. API health --------------------------------------------------------------
const turn = await checkJsonHealth(
  '/api/turn', 'GET /api/turn',
  (j) => (j.ok === true ? null : `health ok !== true (ok=${JSON.stringify(j.ok)})`),
  ['ok', 'mode', 'live', 'requestedMode', 'keyPresent', 'hasServerKey', 'requireKey', 'liveVia', 'payer', 'capped'],
);
const conductor = await checkJsonHealth(
  '/api/conductor', 'GET /api/conductor',
  (j) => (j.ok === true && j.route === 'conductor'
    ? null : `expected {ok:true, route:'conductor'}, got ok=${JSON.stringify(j.ok)} route=${JSON.stringify(j.route)}`),
  ['ok', 'route', 'live', 'liveVia', 'payer'],
);

// 3. Opt-in POST checks ------------------------------------------------------
if (doPost) {
  const postJson = async (path, body) => {
    const { res, ms } = await request(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => null);
    return { res, ms, json };
  };
  try {
    const { res, ms, json } = await postJson('/api/turn', {
      routeId: 'smoke', lang: 'kn-IN', coach: 'B2', npc: 'Passenger',
      playerText: 'Namaskara', mode: 'type', sessionId: 'smoke-live',
    });
    if (res.status === 401 && json?.error === 'api_key_required' && !byokKey) {
      warn('POST /api/turn', 'HTTP 401 api_key_required — honest require-key deploy; re-run with SMOKE_BYOK=1 + SARVAM_API_KEY in env to test a real turn');
    } else if (res.status !== 200 || !json) {
      fail('POST /api/turn', `HTTP ${res.status} in ${ms}ms${json?.error ? ` (${json.error})` : ''}`);
    } else if (!['live', 'mock'].includes(json.source)) {
      fail('POST /api/turn', `HTTP 200 but source=${JSON.stringify(json.source)} (expected 'live' or 'mock')`);
    } else if (turn?.live && json.source !== 'live') {
      fail('POST /api/turn', `health claims live but turn source='${json.source}' — mislabelled`);
    } else {
      pass('POST /api/turn', `HTTP 200 in ${ms}ms source='${json.source}'${json.modelUsed ? ` model=${json.modelUsed}` : ''}`);
    }
  } catch (err) {
    fail('POST /api/turn', `unreachable: ${err.cause?.code || err.name}: ${err.message}`);
  }
  try {
    const { res, ms, json } = await postJson('/api/conductor', { trigger: { kind: 'manual' }, sessionId: 'smoke-live' });
    if (res.status !== 200 || !json) {
      fail('POST /api/conductor', `HTTP ${res.status} in ${ms}ms${json?.error ? ` (${json.error})` : ''}`);
    } else if (!['live', 'scripted'].includes(json.source) || !Array.isArray(json.calls)) {
      fail('POST /api/conductor', `HTTP 200 but source=${JSON.stringify(json.source)} calls=${Array.isArray(json.calls) ? 'array' : typeof json.calls}`);
    } else {
      pass('POST /api/conductor', `HTTP 200 in ${ms}ms source='${json.source}' calls=${json.calls.length}${json.capped ? ' (capped)' : ''}`);
    }
  } catch (err) {
    fail('POST /api/conductor', `unreachable: ${err.cause?.code || err.name}: ${err.message}`);
  }
}

// Verdict --------------------------------------------------------------------
const live = turn?.live === true;
console.log('');
if (failures > 0) {
  console.log(`smoke:live VERDICT: FAIL — ${failures} check(s) failed against ${origin}.`);
  process.exit(1);
}
if (!homeOk || !turn || !conductor) { // belt-and-braces; failures above cover this
  console.log(`smoke:live VERDICT: FAIL — incomplete checks against ${origin}.`);
  process.exit(1);
}
if (live) {
  console.log(`smoke:live VERDICT: PASS — ${origin} reachable and /api/turn reports LIVE (mode=${turn.mode}, liveVia=${turn.liveVia ?? 'unknown'}, payer=${turn.payer ?? 'unknown'}).`);
  process.exit(0);
}
const whyNotLive = turn.requireKey && !turn.hasServerKey
  ? 'No server key on this deploy and requireKey=true: keyless play is scripted/mock, ' +
    'live AI runs only for a player who brings their own Sarvam key (BYOK).'
  : turn.requestedMode === 'live' && !turn.keyPresent
    ? 'SARVAM_MODE=live is requested but no key is present on this deploy, so replies are scripted/mock.'
    : 'This deploy is in mock/scripted mode (SARVAM_MODE is not live with a key), so replies are scripted/mock.';
console.log(
  `smoke:live VERDICT: REACHABLE BUT NOT LIVE (keyless) — ${origin} serves the game and both APIs, ` +
  `but /api/turn reports mode=${turn.mode ?? 'unknown'} live=false` +
  `${turn.requestedMode ? ` (requestedMode=${turn.requestedMode})` : ''}. ` +
  `${whyNotLive} This is reported, not hidden.`,
);
process.exit(requireLive ? 1 : 0);
