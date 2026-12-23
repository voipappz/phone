// Demo only: signs a VoipAppz user in from the browser and fetches the phone
// token for their extension. A production app keeps this exchange on its
// backend (see phone-token-route.js) so the browser never holds an API session.
const fail = (message, status) => { throw Object.assign(new Error(message), { status }); };

export async function loginPhoneToken({ origin, email, password }) {
  const base = URL.parse(origin);
  if (base?.protocol !== 'https:' || base.username || base.password) fail('Use an https:// server address');
  const api = (path, options) => fetch(new URL(path, base), { ...options, cache: 'no-store', redirect: 'error' });

  const login = await api('/auth/user_login', { method: 'POST', body: new URLSearchParams({ email, password }) });
  if (!login.ok) fail(login.status === 401 || login.status === 403 ? 'Wrong username or password' : `Login returned HTTP ${login.status}`, login.status);
  const session = await login.json();
  if (session.otp_sent) fail('This user needs a one-time code, which the example does not support', 403);
  if (typeof session.token !== 'string' || !session.token) fail('Login returned no session');

  try {
    const device = session.user?.extension?.uuid;
    if (!device) fail('This user has no phone extension', 403);
    const response = await api(`/api/devices/${encodeURIComponent(device)}/phone`, {
      headers: { Authorization: `Bearer ${session.token}`, Accept: 'application/json' },
    });
    if (!response.ok) fail(`Phone token request returned HTTP ${response.status}`, response.status);
    return await response.json();
  } finally {
    // The phone token is all the page needs; don't leave the API session open.
    await api('/auth/logout', { method: 'POST', body: new URLSearchParams({ token: session.token }) }).catch(() => {});
  }
}
