// Signs a VoipAppz user in from the browser and fetches the phone token for
// their extension. The browser holds an API session in memory while signed in;
// an app with its own backend keeps this exchange there (phone-token-route.js)
// so the browser only ever holds the short-lived phone token.
const fail = (message, status) => { throw Object.assign(new Error(message), { status }); };

function apiFor(origin) {
  const base = URL.parse(origin);
  if (base?.protocol !== 'https:' || base.username || base.password) fail('Use an https:// server address');
  return (path, options) => fetch(new URL(path, base), { ...options, cache: 'no-store', redirect: 'error' });
}

async function phoneTokenFor(api, session) {
  const device = session.user?.extension?.uuid;
  if (!device) fail('This user has no phone extension', 403);
  const response = await api(`/api/devices/${encodeURIComponent(device)}/phone`, {
    headers: { Authorization: `Bearer ${session.token}`, Accept: 'application/json' },
  });
  if (!response.ok) fail(`Phone token request returned HTTP ${response.status}`, response.status);
  return response.json();
}

// Sign-in by invitation: the QR link or typed code an admin issues for a user
// (VoipAppz console, Users, Sign-in QR). It works once and lasts ten minutes,
// so it is traded for a session on the first call, and that session, kept in
// memory only, fetches every later phone token.
// `onSession` receives the session once, so the page can also open the cable.
export function invitePhoneToken({ origin, code, onSession }) {
  let session;
  return async () => {
    const api = apiFor(origin);
    session ??= (async () => {
      // A pasted QR link carries the code as ?login_token=.
      const token = URL.parse(code.trim())?.searchParams.get('login_token') || code.trim();
      const login = await api('/auth/user_qr_login', { method: 'POST', body: new URLSearchParams({ token }) });
      if (!login.ok) fail(login.status === 401 || login.status === 403 ? 'This sign-in code is wrong, used or expired' : `Sign-in returned HTTP ${login.status}`, login.status);
      const body = await login.json();
      if (typeof body.token !== 'string' || !body.token) fail('Sign-in returned no session');
      onSession?.(body);
      return body;
    })();
    return phoneTokenFor(api, await session);
  };
}

// Sign-in with a username and password. The password is sent once, when this is
// called, and is not kept: the session it buys, held in memory only, fetches
// every later phone token. When the session ends the user signs in again.
// Returns the getPhoneToken function; `signOut()` on it ends the session.
// `onSession` receives the session once, so the page can also open the cable.
export function loginPhoneToken({ origin, email, password, onSession }) {
  const session = (async () => {
    const api = apiFor(origin);
    const login = await api('/auth/user_login', { method: 'POST', body: new URLSearchParams({ email, password }) });
    if (!login.ok) fail(login.status === 401 || login.status === 403 ? 'Wrong username or password' : `Login returned HTTP ${login.status}`, login.status);
    const body = await login.json();
    if (body.otp_sent) fail('This user needs a one-time code, which the example does not support', 403);
    if (typeof body.token !== 'string' || !body.token) fail('Login returned no session');
    onSession?.(body);
    return { api, body };
  })();
  session.catch(() => {}); // reported to whoever asks for a token
  const getPhoneToken = async () => {
    const { api, body } = await session;
    return phoneTokenFor(api, body);
  };
  getPhoneToken.signOut = async () => {
    const { api, body } = await session;
    await api('/auth/logout', { method: 'POST', body: new URLSearchParams({ token: body.token }) }).catch(() => {});
  };
  return getPhoneToken;
}
