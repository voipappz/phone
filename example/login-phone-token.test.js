import { afterEach, expect, it, vi } from 'vitest';
import { loginPhoneToken } from './login-phone-token.js';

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
