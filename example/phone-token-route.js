const path = '/api/phone-token';
const localHost = /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/;
const localAddresses = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

function json(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(body));
}

// This route serves one configured device for local development. A customer
// backend resolves the device from its authenticated user session instead.
export function createPhoneTokenRoute(env) {
  const { VOIPAPPZ_API_ORIGIN: origin, VOIPAPPZ_API_TOKEN: accessToken, VOIPAPPZ_DEVICE_UUID: device } = env;
  const api = URL.parse(origin || '');

  return async (req, res, next) => {
    if (req.url?.split('?')[0] !== path) return next();
    const fetchSite = req.headers['sec-fetch-site'];
    if (!localHost.test(req.headers.host || '') || !localAddresses.has(req.socket.remoteAddress)
      || (fetchSite && fetchSite !== 'same-origin')) {
      return json(res, 403, { error: 'The example token endpoint accepts same-origin localhost requests.' });
    }
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      return json(res, 405, { error: 'Use GET for the phone token.' });
    }
    if (api?.protocol !== 'https:' || api.username || api.password || !accessToken || !device) {
      return json(res, 404, { error: 'Set the VoipAppz API settings in .env.local or paste a phone token.' });
    }

    const url = new URL(`/api/devices/${encodeURIComponent(device)}/phone`, api);
    try {
      const response = await fetch(url, {
        headers: { Accept: 'application/json', Authorization: `Bearer ${accessToken}` },
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) {
        return json(res, response.status, { error: `VoipAppz returned HTTP ${response.status}.` });
      }
      const { token } = await response.json();
      if (typeof token === 'string' && token) return json(res, 200, { token });
    } catch {
      // Avoid exposing upstream URLs, credentials, or response bodies.
    }
    return json(res, 502, { error: 'Could not get a phone token from VoipAppz.' });
  };
}
