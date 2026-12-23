import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { jwtDecode } from 'jwt-decode';

const host = '127.0.0.1';
const port = 4581;
const bundle = await readFile(new URL('../../dist/voipappz-phone-embed.js', import.meta.url));
const roles = new Set(['caller', 'callee']);

function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

async function upstream(origin, path, options = {}) {
  return fetch(new URL(path, origin), {
    ...options,
    redirect: 'error',
    signal: AbortSignal.timeout(8_000),
  });
}

async function phoneToken(role, res) {
  const origin = URL.parse(process.env.PHONE_E2E_API_ORIGIN || '');
  const prefix = `PHONE_E2E_${role.toUpperCase()}`;
  const email = process.env[`${prefix}_EMAIL`];
  const password = process.env[`${prefix}_PASSWORD`];
  const trustedDevice = process.env[`${prefix}_TRUSTED_DEVICE`];
  if (origin?.protocol !== 'https:' || origin.username || origin.password || !email || !password) {
    return sendJson(res, 503, { error: 'Configure the live test HTTPS origin and dedicated user credentials.' });
  }

  const credentials = new URLSearchParams({ email, password });
  if (trustedDevice) credentials.set('device_token', trustedDevice);
  const login = await upstream(origin, '/auth/user_login', { method: 'POST', body: credentials });
  if (!login.ok) return sendJson(res, login.status, { error: `Test user login returned HTTP ${login.status}.` });
  const session = await login.json();
  if (session.otp_sent) {
    return sendJson(res, 403, { error: 'Test user requires OTP. Configure an authorized trusted device for this test user.' });
  }
  if (typeof session.token !== 'string' || !session.token) {
    return sendJson(res, 502, { error: 'User login returned no session token.' });
  }

  try {
    const device = session.user?.extension?.uuid;
    if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(device || '')) {
      return sendJson(res, 422, { error: 'The test user has no assigned device UUID.' });
    }
    const response = await upstream(origin, `/api/devices/${device}/phone`, {
      headers: { Authorization: `Bearer ${session.token}`, Accept: 'application/json' },
    });
    if (!response.ok) return sendJson(res, response.status, { error: `Phone token request returned HTTP ${response.status}.` });
    const { token } = await response.json();
    if (typeof token !== 'string' || !token) return sendJson(res, 502, { error: 'The API returned no phone token.' });
    const { domain, wss_server: transport } = jwtDecode(token);
    if (typeof domain !== 'string' || domain.toLowerCase() !== process.env.PHONE_E2E_SIP_DOMAIN?.toLowerCase()) {
      return sendJson(res, 403, { error: 'The assigned device is outside the configured test SIP domain.' });
    }
    if (URL.parse(transport || '')?.protocol !== 'wss:') {
      return sendJson(res, 422, { error: 'The test device must provide a secure SIP WebSocket endpoint.' });
    }
    return sendJson(res, 200, { token });
  } finally {
    await upstream(origin, '/auth/logout', {
      method: 'POST', body: new URLSearchParams({ token: session.token }),
    }).catch(() => {});
  }
}

function testPage(role) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Phone E2E</title></head>
<body><main><div id="phone"></div><button id="remove">Remove phone</button></main>
<script type="module">
  import { mountPhone } from '/phone.js';
  const phone = mountPhone(document.querySelector('#phone'), {
    diagnostics: ${role === 'smoke'},
    async getPhoneToken() {
      const response = await fetch('/api/phone-token/${role}', { cache: 'no-store' });
      const payload = await response.json();
      if (!response.ok) throw Object.assign(new Error(payload.error), { status: response.status });
      return payload;
    },
  });
  document.querySelector('#remove').onclick = () => phone.destroy();
</script></body></html>`;
}

createServer(async (req, res) => {
  const fetchSite = req.headers['sec-fetch-site'];
  if (req.headers.host !== `${host}:${port}` || (fetchSite && !['same-origin', 'none'].includes(fetchSite))) {
    return sendJson(res, 403, { error: 'The test server accepts localhost requests only.' });
  }
  if (req.method !== 'GET') return sendJson(res, 405, { error: 'Use GET with the test server.' });
  if (req.url === '/phone.js') {
    res.writeHead(200, { 'Content-Type': 'text/javascript' });
    return res.end(bundle);
  }
  if (req.url === '/api/phone-token/smoke') return sendJson(res, 403, { error: 'Phone access denied' });

  const role = req.url === '/' ? 'smoke' : req.url?.split('/').at(-1);
  if ((role === 'smoke' || roles.has(role)) && (req.url === '/' || req.url === `/${role}`)) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(testPage(role));
  }
  if (roles.has(role) && req.url === `/api/phone-token/${role}`) {
    try {
      return await phoneToken(role, res);
    } catch {
      return sendJson(res, 502, { error: 'Could not reach the VoipAppz API or read its response.' });
    }
  }
  return sendJson(res, 404, { error: 'Unknown test route.' });
}).listen(port, host);
