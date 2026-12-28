// PERF lane D: status pill must not linger on "Checking Sarvam…".
import { describe, expect, it } from 'vitest';
import {
  STATUS_CACHE_MS,
  STATUS_CHECK_TIMEOUT_MS,
  deriveLiveStatus,
  isStatusCacheFresh,
} from '../src/ui/sarvamHud';

describe('status pill timeout + cache', () => {
  it('check budget is 2.5s, cache window 60s', () => {
    expect(STATUS_CHECK_TIMEOUT_MS).toBe(2_500);
    expect(STATUS_CACHE_MS).toBe(60_000);
  });
  it('timeout shows an honest fallback, not "offline" or "checking"', () => {
    const st = deriveLiveStatus({ health: null, hasKey: false, timedOut: true });
    expect(st.label).toContain('timed out');
    expect(st.label).not.toContain('Checking');
    expect(st.offerKey).toBe(true);
  });
  it('cache is fresh inside 60s and stale after', () => {
    expect(isStatusCacheFresh(1_000, 1_000 + 59_999)).toBe(true);
    expect(isStatusCacheFresh(1_000, 1_000 + 60_000)).toBe(false);
    expect(isStatusCacheFresh(5_000, 1_000)).toBe(false);
  });
});
