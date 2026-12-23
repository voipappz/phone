// Live: one real user signs in to the built example app with a username and
// password, registers, and places a call that the switch accepts.
import { expect, test } from '@playwright/test';
import { preview } from 'vite';

const email = process.env.PHONE_E2E_LOGIN_EMAIL;
const password = process.env.PHONE_E2E_LOGIN_PASSWORD;
// Defaults to the user's own extension, so no other person's phone rings.
const target = process.env.PHONE_E2E_LOGIN_DIAL || email?.split('@')[0];
const port = 4582;
let server;

test.beforeAll(async () => {
  server = await preview({ configFile: 'example/vite.config.js', preview: { port, strictPort: true } });
});
test.afterAll(() => server?.close());

test('a user signs in with a username and password and places a call', async ({ page }) => {
  expect(Boolean(email && password), 'Set PHONE_E2E_LOGIN_EMAIL and PHONE_E2E_LOGIN_PASSWORD').toBe(true);
  const inviteReplies = []; // SIP status codes answering our INVITE
  page.on('websocket', (ws) => ws.on('framereceived', ({ payload }) => {
    const reply = /^SIP\/2\.0 (\d{3})[\s\S]*^CSeq:\s*\d+ INVITE/mi.exec(String(payload));
    if (reply) inviteReplies.push(Number(reply[1]));
  }));

  await page.goto(`http://127.0.0.1:${port}/`);
  await page.getByRole('button', { name: 'Click to call' }).click();
  if (process.env.PHONE_E2E_API_ORIGIN) await page.getByLabel('VoipAppz server').fill(process.env.PHONE_E2E_API_ORIGIN);
  await page.getByLabel('Username').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Use this user' }).click();
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByTestId('voip-phone-status')).toHaveText('Ready', { timeout: 30_000 });
  await expect(page.getByRole('button', { name: /^Call Support/ })).toBeEnabled();

  await page.getByRole('textbox', { name: 'Number or extension' }).fill(target);
  await page.getByRole('button', { name: 'Call', exact: true }).click();
  await expect.poll(() => inviteReplies.some((code) => [180, 183, 200].includes(code)), {
    message: `The switch should ring or answer the call (INVITE replies: ${inviteReplies.join(', ') || 'none'})`,
    timeout: 30_000,
  }).toBe(true);

  // An unanswered call ends by itself, so Hang up may already be gone.
  await page.getByRole('button', { name: 'Hang up' }).click({ timeout: 2_000 }).catch(() => {});
  await expect(page.getByRole('button', { name: 'Call', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByTestId('voip-phone-status')).toHaveText('Signed out');
});
