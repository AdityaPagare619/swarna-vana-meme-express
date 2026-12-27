import { beforeEach, describe, expect, it } from 'vitest';
import { capConfig, capCost, chargeHostCall, decodeSession, encodeSession, resetCapsForTests } from '../server/caps';
import { deriveLiveStatus } from '../src/ui/sarvamHud';

const cfg = { ipPerMin: 3, sessionTurns: 5, dailyTurns: 8 };
const cookieOf = (setCookie: string) => setCookie.split(';')[0];

describe('hybrid caps', () => {
  beforeEach(() => resetCapsForTests());

  it('defaults: 15/min/IP, 40/session, 600/day; clone costs 5', () => {
    expect(capConfig({} as NodeJS.ProcessEnv)).toEqual({ ipPerMin: 15, sessionTurns: 40, dailyTurns: 600 });
    expect(capCost('ivc_clone')).toBe(5);
    expect(capCost(undefined)).toBe(1);
    expect(capCost('validate_key')).toBe(0);
  });

  it('session cap: signed cookie accumulates, then denies without charging', () => {
    let cookie: string | undefined;
    for (let i = 0; i < 5; i++) {
      const d = chargeHostCall({ ip: `1.1.1.${i}`, cookieHeader: cookie, config: cfg });
      expect(d.allowed).toBe(true);
      cookie = cookieOf(d.setCookie);
    }
    const denied = chargeHostCall({ ip: '9.9.9.9', cookieHeader: cookie, config: cfg });
    expect(denied).toMatchObject({ allowed: false, reason: 'session', sessionUsed: 5 });
  });

  it('ip rate cap within a minute', () => {
    for (let i = 0; i < 3; i++) {
      expect(chargeHostCall({ ip: '2.2.2.2', config: cfg }).allowed).toBe(true);
    }
    expect(chargeHostCall({ ip: '2.2.2.2', config: cfg }))
      .toMatchObject({ allowed: false, reason: 'ip_rate' });
    expect(chargeHostCall({ ip: '3.3.3.3', config: cfg }).allowed).toBe(true);
  });

  it('daily ceiling across sessions/IPs', () => {
    const big = { ipPerMin: 100, sessionTurns: 100, dailyTurns: 8 };
    for (let i = 0; i < 8; i++) {
      expect(chargeHostCall({ ip: `4.4.4.${i}`, config: big }).allowed).toBe(true);
    }
    expect(chargeHostCall({ ip: '5.5.5.5', config: big }))
      .toMatchObject({ allowed: false, reason: 'daily' });
  });

  it('clone costs 5 session turns', () => {
    const d = chargeHostCall({ kind: 'ivc_clone', ip: '6.6.6.6', config: { ipPerMin: 15, sessionTurns: 40, dailyTurns: 600 } });
    expect(d).toMatchObject({ allowed: true, cost: 5, sessionUsed: 5 });
  });

  it('forged cookie resets to a fresh session (no crash, no free pass beyond cap)', () => {
    const forged = `sve_cap=${Buffer.from(JSON.stringify({ sid: 'x', used: 0, day: new Date().toISOString().slice(0, 10) })).toString('base64url')}.forgedsig`;
    const s = decodeSession(forged, Date.now());
    expect(s.used).toBe(0);
    expect(s.sid).not.toBe('x');
    const round = decodeSession(`sve_cap=${encodeSession({ sid: 'abc', used: 7, day: new Date().toISOString().slice(0, 10) })}`, Date.now());
    expect(round).toMatchObject({ sid: 'abc', used: 7 });
  });

  it('status labels: host / byok / capped / scripted', () => {
    expect(deriveLiveStatus({ health: { live: true, liveVia: 'host' }, hasKey: false }).label).toContain('Live (host)');
    expect(deriveLiveStatus({ health: { live: true, liveVia: 'byok' }, hasKey: true }).label).toContain('Live (your key)');
    expect(deriveLiveStatus({ health: { live: true, liveVia: 'host', capped: true }, hasKey: false }))
      .toMatchObject({ kind: 'capped', offerKey: true });
    expect(deriveLiveStatus({ health: { live: false }, hasKey: false }).kind).toBe('scripted');
  });
});
