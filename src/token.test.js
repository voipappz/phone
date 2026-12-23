import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  settingsFromToken, tokenFrom, refreshDelayMs, withRetry, isPermanentTokenError,
  REFRESH_BEFORE_S, MIN_REFRESH_MS, MAX_TIMEOUT_MS,
} from './token.js';
import { makeToken } from '../test/makeToken.js';

const now = 1_800_000_000;
const claims = { sub: 'dev-1', username: '305', password: 'sip-secret', domain: 'd.example', wss_server: 'wss://sbc.example:8443', display_name: 'Dana', exp: now + 3600 };

describe('settingsFromToken', () => {
  it('maps the token claims onto what the phone registers with', () => {
    expect(settingsFromToken(makeToken(claims), now)).toEqual({
      deviceUuid: 'dev-1', username: '305', password: 'sip-secret', domain: 'd.example',
      wssUrl: 'wss://sbc.example:8443', displayName: 'Dana', tokenExp: now + 3600,
    });
  });

  it('refuses an expired token, a token without SIP claims, and garbage', () => {
    expect(() => settingsFromToken(makeToken({ ...claims, exp: now - 1 }), now)).toThrow(/expired/);
    expect(() => settingsFromToken(makeToken({ ...claims, password: '' }), now)).toThrow(/SIP claims/);
    expect(() => settingsFromToken('not-a-jwt', now)).toThrow(/could not be read/);
  });

  it('rejects invalid expiry types and control characters in the SIP address', () => {
    expect(() => settingsFromToken(makeToken({ ...claims, exp: 'never' }), now)).toThrow(/invalid expiry/);
    expect(() => settingsFromToken(makeToken({ ...claims, username: '305\r\nX-Test: value' }), now)).toThrow(/invalid SIP claims/);
    expect(settingsFromToken(makeToken({ ...claims, display_name: 'Da\r\nna' }), now).displayName).toBe('Dana');
  });
});

describe('tokenFrom', () => {
  it('takes the token string, or the API response that holds it', () => {
    expect(tokenFrom('t1')).toBe('t1');
    expect(tokenFrom({ token: 't2', expires_in: 3600 })).toBe('t2');
    expect(tokenFrom({ data: { token: 't3' } })).toBe('t3');
    expect(() => tokenFrom({})).toThrow(/no token/);
  });
});

describe('refreshDelayMs', () => {
  it('renews REFRESH_BEFORE_S before expiry, never sooner than MIN_REFRESH_MS', () => {
    expect(refreshDelayMs(now + 3600, now * 1000)).toBe((3600 - REFRESH_BEFORE_S) * 1000);
    expect(refreshDelayMs(now + 10, now * 1000)).toBe(MIN_REFRESH_MS);
    expect(refreshDelayMs(now + 100_000_000, now * 1000)).toBe(MAX_TIMEOUT_MS);
  });
});

describe('withRetry', () => {
  const sleep = vi.fn(() => Promise.resolve());
  beforeEach(() => sleep.mockClear());

  it('retries a transient failure with doubling backoff, then succeeds', async () => {
    const fn = vi.fn().mockRejectedValueOnce(new Error('Network Error')).mockRejectedValueOnce(new Error('timeout')).mockResolvedValue('ok');
    await expect(withRetry(fn, { sleep })).resolves.toBe('ok');
    expect(fn).toHaveBeenCalledTimes(3);
    expect(sleep.mock.calls.map((c) => c[0])).toEqual([1000, 2000]);
  });

  it('does not retry a refusal', async () => {
    const refused = Object.assign(new Error('Not allowed'), { status: 403 });
    const fn = vi.fn().mockRejectedValue(refused);
    await expect(withRetry(fn, { sleep })).rejects.toBe(refused);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(isPermanentTokenError(refused)).toBe(true);
    expect(isPermanentTokenError(new Error('Network Error'))).toBe(false);
  });
});
