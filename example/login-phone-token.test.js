import { afterEach, expect, it, vi } from 'vitest';
import { invitePhoneToken, loginPhoneToken } from './login-phone-token.js';

const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
const creds = { origin: 'https://pbx.example', email: 'dana@pbx.example', password: 'pw' };

afterEach(() => vi.unstubAllGlobals());

it('logs in, fetches the phone token for the user extension, and logs out', async () => {
  const fetch = vi.fn()
    .mockResolvedValueOnce(json({ token: 'session', user: { extension: { uuid: 'dev-1' } } }))
    .mockResolvedValueOnce(json({ token: 'phone-token' }))
    .mockResolvedValueOnce(json({}));
  vi.stubGlobal('fetch', fetch);

  await expect(loginPhoneToken(creds)).resolves.toEqual({ token: 'phone-token' });
  expect(fetch.mock.calls.map(([url]) => url.href)).toEqual([
    'https://pbx.example/auth/user_login',
    'https://pbx.example/api/devices/dev-1/phone',
    'https://pbx.example/auth/logout',
  ]);
  expect(fetch.mock.calls[1][1].headers.Authorization).toBe('Bearer session');
});

it('rejects a wrong password, an OTP user, and a non-https server', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(json({}, 401)).mockResolvedValueOnce(json({ otp_sent: true })));
  await expect(loginPhoneToken(creds)).rejects.toMatchObject({ message: 'Wrong username or password', status: 401 });
  await expect(loginPhoneToken(creds)).rejects.toMatchObject({ status: 403 });
  await expect(loginPhoneToken({ ...creds, origin: 'http://pbx.example' })).rejects.toThrow('https://');
});

it('trades a QR link for a session once, then reuses the session for every phone token', async () => {
  const fetch = vi.fn()
    .mockResolvedValueOnce(json({ token: 'session', user: { extension: { uuid: 'dev-1' } } }))
    .mockImplementation(async () => json({ token: 'phone-token' }));
  vi.stubGlobal('fetch', fetch);

  const onSession = vi.fn();
  const getPhoneToken = invitePhoneToken({ origin: 'https://pbx.example', code: ' https://console.example/?login_token=one-time ', onSession });
  await expect(getPhoneToken()).resolves.toEqual({ token: 'phone-token' });
  await expect(getPhoneToken()).resolves.toEqual({ token: 'phone-token' });
  expect(fetch.mock.calls.map(([url]) => url.pathname)).toEqual(['/auth/user_qr_login', '/api/devices/dev-1/phone', '/api/devices/dev-1/phone']);
  expect(fetch.mock.calls[0][1].body.get('token')).toBe('one-time');
  expect(onSession).toHaveBeenCalledOnce();
});

it('reports a spent sign-in code', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(json({}, 401)));
  await expect(invitePhoneToken({ origin: 'https://pbx.example', code: 'ABC123' })()).rejects.toMatchObject({ message: 'This sign-in code is wrong, used or expired', status: 401 });
});
