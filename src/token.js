// The phone signs in with ONE short-lived token that the VoipAppz API issues
// for a device: GET /api/devices/:uuid/phone -> { token, expires_in, expires_at }.
// Your backend asks for it and hands only the token to the browser.
//
// The token is a JWT carrying { sub, username, password, domain, wss_server,
// display_name, exp }. Nothing else holds a SIP password: the phone asks for a
// fresh token before `exp`, through the getPhoneToken function you pass in.
import { jwtDecode } from 'jwt-decode';

// Ask for the next token this long before the current one expires.
export const REFRESH_BEFORE_S = 60;
// Never schedule a refresh sooner than this, so a token that is already near
// its end (or a clock that is off) cannot spin the refresh loop.
export const MIN_REFRESH_MS = 5000;

// getPhoneToken may return the token string, or the API's whole response.
export function tokenFrom(result) {
  const token = typeof result === 'string' ? result : (result?.token ?? result?.data?.token);
  if (!token) throw new Error('getPhoneToken returned no token');
  return token;
}

// Token -> what the phone registers with. Refuses a token without the SIP
// claims or one that has already expired.
export function settingsFromToken(token, nowS = Date.now() / 1000) {
  let c;
  try { c = jwtDecode(token); } catch { throw new Error('The phone token could not be read'); }
  if (!c?.username || !c?.password || !c?.domain) throw new Error('The phone token is missing its SIP claims');
  if (!c.exp || c.exp <= nowS) throw new Error('The phone token has expired');
  const username = String(c.username);
  return {
    deviceUuid: c.sub || null,
    username,
    password: c.password,
    domain: c.domain,
    wssUrl: c.wss_server || '',
    displayName: c.display_name || username,
    tokenExp: c.exp,
  };
}

// Milliseconds until the next token should be fetched.
export function refreshDelayMs(exp, nowMs = Date.now()) {
  return Math.max(MIN_REFRESH_MS, (exp - REFRESH_BEFORE_S) * 1000 - nowMs);
}

// A 401/403/404 will not change on retry: the device is gone or not yours.
export function isPermanentTokenError(err) {
  const status = err?.response?.status ?? err?.status;
  if ([401, 403, 404].includes(status)) return true;
  return /\b(401|403|404)\b|not allowed|forbidden|not found|unauthori[sz]ed/i.test(String(err?.message || ''));
}

// Retry with exponential backoff (1s, 2s, 4s, ... capped). Stops at once on
// a permanent error, or when shouldStop() says the caller no longer wants it.
export async function withRetry(fn, {
  attempts = 4, baseMs = 1000, maxMs = 30000,
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)), shouldStop = () => false,
} = {}) {
  let last;
  for (let i = 0; i < attempts; i += 1) {
    if (shouldStop()) throw new Error('Phone sign-in cancelled');
    try {
      return await fn(i);
    } catch (err) {
      last = err;
      if (isPermanentTokenError(err) || i === attempts - 1) break;
      await sleep(Math.min(maxMs, baseMs * 2 ** i));
    }
  }
  throw last;
}
