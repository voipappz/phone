// The phone's settings: what you pass as `options`, over these defaults. No
// build variables and no tenant endpoint baked in: the phone server and the SIP
// domain normally come from the phone token.

// Public, vendor-neutral STUN. Pass your own STUN/TURN as `iceServers` so calls
// get through strict office and mobile networks.
export const DEFAULT_ICE_SERVERS = [{ urls: ['stun:stun.l.google.com:19302'] }];

export const DEFAULTS = {
  // 600s: every refresh is a REGISTER round trip. The transport is WSS, so the
  // TCP connection (not the refresh) keeps the NAT binding open, and 10 minutes
  // stays far inside a registrar's usual 3600s ceiling.
  registerExpires: 600,
  logLevel: 'warn',
  reconnectMax: 5,
  reconnectDelayMs: 3000,
  autoAnswer: false,
};

const loopbackHosts = new Set(['localhost', '127.0.0.1', '[::1]']);

export function sipWebSocketUrl(value, pageHostname = globalThis.location?.hostname) {
  if (typeof value !== 'string') return null;
  let url;
  try { url = new URL(value); } catch { return null; }
  if (url.username || url.password || url.hash) return null;
  if (url.protocol === 'wss:') return url.href;
  if (url.protocol === 'ws:' && loopbackHosts.has(pageHostname) && loopbackHosts.has(url.hostname)) return url.href;
  return null;
}

function hostFromWss(wss) {
  try { return new URL(wss).hostname; } catch { return ''; }
}

// SipConfig shape: { wssUrl, domain, iceServers, registerExpires, logLevel,
// reconnectMax, reconnectDelayMs }
export function loadSipConfig(overrides = {}) {
  const wssUrl = overrides.wssUrl || '';
  return {
    wssUrl,
    domain: overrides.domain || hostFromWss(wssUrl),
    iceServers: overrides.iceServers || DEFAULT_ICE_SERVERS,
    registerExpires: overrides.registerExpires ?? DEFAULTS.registerExpires,
    logLevel: ['error', 'warn', 'log', 'debug'].includes(overrides.logLevel) ? overrides.logLevel : DEFAULTS.logLevel,
    reconnectMax: overrides.reconnectMax ?? DEFAULTS.reconnectMax,
    reconnectDelayMs: overrides.reconnectDelayMs ?? DEFAULTS.reconnectDelayMs,
    autoAnswer: overrides.autoAnswer === true,
  };
}
