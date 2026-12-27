// Lane D (27 Dec 2026): LIVE CALLS BROKEN on the test deploy.
// Root cause: deploy had SARVAM_MODE unset (mock) + no server key, so a
// validated BYOK key still produced mock/seed NPC replies with no voice,
// while UI pills claimed "Live". These tests pin the fix:
//  - BYOK header alone (no server key, no SARVAM_MODE env) => live health
//  - keyless => honest mock; speak mock has no audioUrl
//  - BYOK speak attempts the live path and fails honestly (502), never
//    returns a mock line dressed as live
//  - status/badge derivation never claims live without server evidence
// No real key anywhere: a fake key + unreachable SARVAM_BASE_URL.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import handler, { enableLiveForByok } from '../api/turn';
import { deriveLiveStatus, flightBadgeLabel } from '../src/ui/sarvamHud';
import { dialogueLiveBadge } from '../src/ui/dialogue';
import { clearStoredApiKey, getStoredApiKey, sarvamAuthHeaders, setStoredApiKey } from '../src/ui/byok';

const FAKE_KEY = 'fake-test-key-0123456789';
const savedEnv = { ...process.env };

function mockRes() {
  const res: Record<string, unknown> = {
    statusCode: 0,
    headersSent: false,
    headers: {} as Record<string, string>,
    body: '',
    setHeader(k: string, v: string) { (this.headers as Record<string, string>)[k] = v; },
    end(body?: string) { this.body = body ?? ''; this.headersSent = true; },
  };
  return res as never as {
    statusCode: number; body: string;
    setHeader: (k: string, v: string) => void; end: (b?: string) => void;
  };
}

async function callApi(opts: {
  method: string; body?: unknown; key?: string;
}): Promise<{ status: number; json: Record<string, unknown> }> {
  const req = {
    method: opts.method,
    url: '/api/turn',
    headers: opts.key ? { 'x-sarvam-api-key': opts.key } : {},
    body: opts.body,
  } as never;
  const res = mockRes();
  await handler(req, res as never);
  return { status: res.statusCode, json: JSON.parse(res.body || '{}') };
}

beforeAll(() => {
  delete process.env.SARVAM_MODE;
  delete process.env.SARVAM_API_KEY;
  delete process.env.SARVAM_REQUIRE_KEY;
  // Live attempts must fail fast locally, never reach the real Sarvam API.
  process.env.SARVAM_BASE_URL = 'http://127.0.0.1:9';
});

afterAll(() => {
  process.env = savedEnv;
});

describe('api/turn BYOK live opt-in', () => {
  it('keyless health is honest mock (the test-deploy state)', async () => {
    const { status, json } = await callApi({ method: 'GET' });
    expect(status).toBe(200);
    expect(json.live).toBe(false);
    expect(json.mode).toBe('mock');
    expect(json.hasServerKey).toBe(false);
    expect(json.byokKeyPresent).toBe(false);
    expect(json.liveVia).toBeNull();
  });

  it('BYOK header alone flips health to live, via byok', async () => {
    const { status, json } = await callApi({ method: 'GET', key: FAKE_KEY });
    expect(status).toBe(200);
    expect(json.live).toBe(true);
    expect(json.mode).toBe('live');
    expect(json.byokKeyPresent).toBe(true);
    expect(json.liveVia).toBe('byok');
    // key is never echoed back
    expect(JSON.stringify(json)).not.toContain(FAKE_KEY);
  });

  it('keyless speak stays mock with no audio (never faked voice)', async () => {
    const { status, json } = await callApi({
      method: 'POST',
      body: { kind: 'speak', text: 'test line', lang: 'kn-IN', npc: 'Ajji', coach: 'B2' },
    });
    expect(status).toBe(200);
    expect(json.source).toBe('mock');
    expect(json.audioUrl).toBeUndefined();
  });

  it('BYOK speak attempts live Bulbul and fails honestly, not mock-as-live', async () => {
    const { status, json } = await callApi({
      method: 'POST',
      key: FAKE_KEY,
      body: { kind: 'speak', text: 'ನಮಸ್ಕಾರ, ಹೇಗಿದ್ದೀರಿ?', lang: 'kn-IN', npc: 'Ajji', coach: 'B2' },
    });
    // Unreachable Sarvam base => retryable live failure, no seed audio.
    expect(status).toBe(502);
    expect(json.error).toBe('live_call_failed');
    expect(json.audioUrl).toBeUndefined();
  });

  it('enableLiveForByok refuses short keys and never overrides a server-key deploy', () => {
    expect(enableLiveForByok(undefined)).toBe(false);
    expect(enableLiveForByok('short')).toBe(false);
    process.env.SARVAM_API_KEY = 'server-key-placeholder';
    process.env.SARVAM_MODE = 'mock';
    expect(enableLiveForByok(FAKE_KEY)).toBe(false);
    expect(process.env.SARVAM_MODE).toBe('mock'); // operator mode untouched
    delete process.env.SARVAM_API_KEY;
    delete process.env.SARVAM_MODE;
  });
});

describe('honest status derivation', () => {
  it('deriveLiveStatus covers live / error / key-mock / scripted / offline', () => {
    expect(deriveLiveStatus({ health: undefined, hasKey: false }).kind).toBe('checking');
    expect(deriveLiveStatus({ health: null, hasKey: false })).toMatchObject({ kind: 'offline', offerKey: true });
    expect(deriveLiveStatus({ health: { live: true }, hasKey: true }).kind).toBe('live-byok');
    expect(deriveLiveStatus({ health: { live: true }, hasKey: true, lastSource: 'error' }).kind).toBe('live-error');
    const keyMock = deriveLiveStatus({ health: { live: false }, hasKey: true });
    expect(keyMock.kind).toBe('key-mock');
    expect(keyMock.label).toContain('server still mock');
    const scripted = deriveLiveStatus({ health: { live: false }, hasKey: false });
    expect(scripted).toMatchObject({ kind: 'scripted', offerKey: true });
  });

  it('flight badge never says Live with zero or mock calls', () => {
    expect(flightBadgeLabel(undefined, 0, 0)).not.toContain('LIVE');
    expect(flightBadgeLabel({ source: 'mock', latencyMs: 12 }, 1, 0)).toContain('MOCK');
    expect(flightBadgeLabel({ source: 'live', latencyMs: 900 }, 2, 0.5)).toContain('LIVE');
    expect(flightBadgeLabel({ source: 'error', latencyMs: 5 }, 3, 0)).toContain('ERROR');
  });

  it('dialogue badge follows the actual reply source, not the prop', () => {
    // The bug: prop true (key entered) but reply was mock.
    expect(dialogueLiveBadge(true, [{ role: 'npc', source: 'mock' }]).live).toBe(false);
    expect(dialogueLiveBadge(false, [{ role: 'npc', source: 'live' }]).live).toBe(true);
    expect(dialogueLiveBadge(true, []).live).toBe(true);
    expect(dialogueLiveBadge(undefined, [{ role: 'player', source: 'live' }]).live).toBe(false);
  });
});

describe('byok storage (enter once, sticks per site)', () => {
  it('remembered key persists in localStorage and feeds auth headers', () => {
    const store = new Map<string, string>();
    const fake = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
    };
    const g = globalThis as Record<string, unknown>;
    const prevLocal = g.localStorage;
    const prevSession = g.sessionStorage;
    g.localStorage = fake;
    g.sessionStorage = fake;
    try {
      setStoredApiKey(`  "${FAKE_KEY}"  `, true);
      expect(getStoredApiKey()).toBe(FAKE_KEY);
      expect(sarvamAuthHeaders()).toEqual({ 'X-Sarvam-Api-Key': FAKE_KEY });
      clearStoredApiKey();
      expect(getStoredApiKey()).toBeNull();
      expect(sarvamAuthHeaders()).toEqual({});
    } finally {
      g.localStorage = prevLocal;
      g.sessionStorage = prevSession;
    }
  });
});
