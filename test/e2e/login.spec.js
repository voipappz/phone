// Live: one real user signs in to the built example app with a username and
// password, registers, and places a call that the switch accepts.
import { expect, test } from '@playwright/test';

const email = process.env.PHONE_E2E_LOGIN_EMAIL;
const password = process.env.PHONE_E2E_LOGIN_PASSWORD;
// Defaults to the user's own extension, so no other person's phone rings.
const target = process.env.PHONE_E2E_LOGIN_DIAL || email?.split('@')[0];
test('a user signs in with a username and password and places a call', async ({ page }) => {
  expect(Boolean(email && password), 'Set PHONE_E2E_LOGIN_EMAIL and PHONE_E2E_LOGIN_PASSWORD').toBe(true);
  const inviteReplies = []; // SIP status codes answering our INVITE
  // What the server answered our REGISTER: the status line and the headers that
  // explain a refusal. Never the challenge (WWW-Authenticate) or our own request.
  const registerReplies = [];
  page.on('websocket', (ws) => ws.on('framereceived', ({ payload }) => {
    const text = String(payload);
    const reply = /^SIP\/2\.0 (\d{3})[\s\S]*^CSeq:\s*\d+ INVITE/mi.exec(text);
    if (reply) inviteReplies.push(Number(reply[1]));
    if (/^SIP\/2\.0 \d{3}[\s\S]*^CSeq:\s*\d+ REGISTER/mi.test(text)) {
      registerReplies.push(text.split(/\r?\n/).filter((line) => /^(SIP\/2\.0|Warning|Reason|Server|User-Agent|Retry-After|P-[\w-]+|X-[\w-]+):?/i.test(line)).join(' | '));
    }
  }));

  await page.goto('/crm.html');
  if (process.env.PHONE_E2E_API_ORIGIN) await page.getByLabel('VoipAppz server').fill(process.env.PHONE_E2E_API_ORIGIN);
  await page.getByLabel('Username').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Use this user' }).click();
  await page.getByRole('button', { name: 'Sign in' }).click();
  const status = page.getByRole('region', { name: 'Phone' }).getByRole('status');
  try {
    await expect(status).toHaveText('Ready', { timeout: 30_000 });
  } catch (error) {
    // Built after the wait, so it holds what the server answered and what the phone showed.
    const shown = await page.getByRole('region', { name: 'Phone' }).getByRole('alert').allTextContents().catch(() => []);
    throw new Error(`The phone did not register. It showed: ${shown.join(' / ') || 'no error'}. REGISTER replies: ${registerReplies.join(' ;; ') || 'none'}`, { cause: error });
  }
  await expect(page.getByRole('button', { name: /^Call Omar Haddad/ })).toBeEnabled();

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
  await expect(page.getByLabel('Password')).toHaveValue(''); // back at the empty login form
});
