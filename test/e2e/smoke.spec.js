import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('the example signs in from a token endpoint, shows a refusal, and tears down', async ({ page }) => {
  await page.goto('/crm.html');
  await page.getByRole('button', { name: 'Manual token' }).click();
  await page.getByLabel('Phone token or endpoint URL').fill('/api/phone-token/smoke');
  await page.getByRole('button', { name: 'Use token source' }).click();
  const phone = page.getByRole('region', { name: 'Phone' });
  await expect(phone.getByRole('status')).toHaveText('Signed out');

  const [response] = await Promise.all([
    page.waitForResponse((res) => new URL(res.url()).pathname === '/api/phone-token/smoke'),
    phone.getByRole('button', { name: 'Sign in' }).click(),
  ]);
  expect(response.status()).toBe(403);
  await expect(phone.getByRole('alert')).toHaveText('Phone access denied');

  await page.getByRole('button', { name: 'Diagnostics' }).click();
  await expect(page.getByRole('region', { name: 'Diagnostics' }).getByText('failed')).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download report' }).click(),
  ]);
  const report = JSON.parse(await readFile(await download.path(), 'utf8'));
  expect(report).toMatchObject({ tokenState: 'failed', status: 'idle', registererState: null, media: null });
  expect(report).not.toHaveProperty('lastError');

  await page.getByRole('button', { name: 'Change token source' }).click();
  await expect(phone).toHaveCount(0);
});

test('the standalone embed mounts in a plain HTML page, styled, and tears down', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(String(error)));
  await page.goto('/embed.html');
  await page.getByLabel('Phone token or endpoint URL').fill('/api/phone-token/smoke');
  await page.getByRole('button', { name: 'Mount the phone' }).click();
  const phone = page.getByRole('region', { name: 'Phone' }); // inside the shadow root
  await expect(phone.getByRole('status')).toHaveText('Signed out');
  // The page reads the phone's state through the handle mountPhone returned.
  await expect(page.locator('#host-status')).toHaveText('idle');
  // Styled from inside the shadow root: a real border, and the Call button's green.
  await expect(phone).toHaveCSS('border-top-width', '1px');
  await expect(phone).toHaveCSS('border-top-style', 'solid');
  const green = await page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.color = 'oklch(62.7% 0.194 149.214)'; // Tailwind's green-600
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  });
  await expect(phone.getByRole('button', { name: 'Call', exact: true })).toHaveCSS('background-color', green);
  await phone.getByRole('button', { name: 'Sign in' }).click();
  await expect(phone.getByRole('alert')).toHaveText('Phone access denied');

  // Remounting destroys the first phone: its error is gone and one phone is left.
  await page.getByRole('button', { name: 'Mount the phone' }).click();
  await expect(phone.getByRole('alert')).toHaveCount(0);
  await expect(phone.getByRole('status')).toHaveText('Signed out');
  await expect(phone).toHaveCount(1);
  expect(await page.locator('#phone > [data-voipappz-phone]').count()).toBe(1);
  expect(pageErrors).toEqual([]);
});

test('the iframe phone shows its sign-in form and ignores an unnamed site', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(String(error)));
  await page.goto('/iframe.html');
  const frame = page.frameLocator('#phone');
  await expect(frame.getByLabel('Username')).toBeVisible();
  await expect(frame.getByLabel('Password')).toBeVisible();
  await expect(page.locator('#tag')).toContainText('allow="microphone; autoplay"');
  // A command before sign-in does nothing and breaks nothing.
  await page.getByRole('button', { name: 'Dial' }).click();
  await expect(frame.getByRole('button', { name: 'Sign in' })).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test('the help page links every example and the LLM instructions', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('VoipAppz Browser Phone');
  for (const href of ['./iframe.html', './embed.html', './crm.html', './llms.txt']) {
    expect((await request.get(new URL(href, page.url()).href)).status()).toBe(200);
  }
  await expect(page.locator('#prompt')).toContainText('llms.txt');
  // The page installs the phone with the one-line script, as a customer would.
  await expect(page.frameLocator('iframe[title="Phone"]').getByLabel('Username')).toBeVisible();
  expect(await page.evaluate(() => typeof window.VoipAppz.dial)).toBe('function');
});

test('a refused sign-in in the frame returns to the form with the username kept', async ({ page }) => {
  await page.route('https://signin.voipappz.io/**', (route) =>
    route.fulfill({ status: 401, headers: { 'access-control-allow-origin': '*' }, body: '{}' }));
  await page.goto('/frame.html?server=https://signin.voipappz.io');
  await page.getByLabel('Username').fill('1001');
  await page.getByLabel('Password').fill('wrong');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert')).toContainText('Wrong username or password');
  await expect(page.getByLabel('Username')).toHaveValue('1001');
  await expect(page.getByLabel('Password')).toHaveValue('');
});

test('the frame refuses a link that points sign-in at another server', async ({ page }) => {
  await page.goto('/frame.html?server=https://voipappz.io.example.com');
  await expect(page.getByRole('alert')).toContainText('VoipAppz servers only');
  await expect(page.getByLabel('Password')).toHaveCount(0);
});

test('the integration example shows its own code and enables Call only when the phone is ready', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(String(error)));
  await page.goto('/integrate.html');
  await expect(page.frameLocator('iframe[title="Phone"]').getByLabel('Username')).toBeVisible();
  await expect(page.locator('#source')).toContainText('VoipAppz.dial(row.dataset.number)');
  await expect(page.locator('#source')).toContainText('https://voipappz.github.io/phone/phone.js');
  await expect(page.getByRole('button', { name: 'Call' }).first()).toBeDisabled();
  for (const [tab, text] of [['React + Material UI', '@mui/material'], ['Vue', '<script setup>'], ['Angular', '@Component']]) {
    await page.getByRole('button', { name: tab, exact: true }).click();
    await expect(page.locator('#source')).toContainText(text);
    await expect(page.locator('#source')).toContainText('voipappz-dial');
  }
  expect(pageErrors).toEqual([]);
});

test('a registration the server refuses shows the reason, the SIP code and what to check', async ({ page }) => {
  // The SIP server is played here: it answers every REGISTER with 403, as a server does for a wrong SIP password.
  await page.routeWebSocket('wss://sip.smoke.invalid/', (socket) => {
    socket.onMessage((message) => {
      const lines = String(message).split('\r\n');
      if (!lines[0].startsWith('REGISTER ')) return;
      const header = (name) => lines.find((line) => line.toLowerCase().startsWith(`${name}:`));
      socket.send([
        'SIP/2.0 403 Forbidden', header('via'), header('from'), `${header('to')};tag=smoke`, header('call-id'), header('cseq'),
        'Content-Length: 0', '', '',
      ].join('\r\n'));
    });
  });
  const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const claims = { sub: 'smoke', username: '6006', password: 'not-the-password', domain: 'sip.smoke.invalid', wss_server: 'wss://sip.smoke.invalid/', exp: Math.floor(Date.now() / 1000) + 3600 };
  const token = `${part({ alg: 'none' })}.${part(claims)}.`;

  await page.goto('/crm.html');
  await page.getByRole('button', { name: 'Manual token' }).click();
  await page.getByLabel('Phone token or endpoint URL').fill(token);
  await page.getByRole('button', { name: 'Use token source' }).click();
  const phone = page.getByRole('region', { name: 'Phone' });
  await phone.getByRole('button', { name: 'Sign in' }).click();

  await expect(phone.getByRole('alert')).toHaveText('The server refused this extension (403 Forbidden)');
  await expect(phone.getByRole('status')).toHaveText('Connection failed');
  await expect(phone.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  await phone.getByRole('button', { name: 'Logs' }).click();
  await expect(phone.getByRole('log')).toContainText('SIP password or domain');
  await phone.getByRole('button', { name: 'Diagnostics' }).click();
  await expect(phone.getByRole('region', { name: 'Diagnostics' }).getByText('403')).toBeVisible();
});

test('a page that knows its user hands the phone token to the frame, with no sign-in form', async ({ page }) => {
  // The SIP server is played here: it accepts every REGISTER.
  await page.routeWebSocket('wss://smoke.voipappz.io/', (socket) => {
    socket.onMessage((message) => {
      const lines = String(message).split('\r\n');
      if (!lines[0].startsWith('REGISTER ')) return;
      const header = (name) => lines.find((line) => line.toLowerCase().startsWith(`${name}:`));
      socket.send([
        'SIP/2.0 200 OK', header('via'), header('from'), `${header('to')};tag=smoke`, header('call-id'), header('cseq'),
        `${header('contact')};expires=600`, 'Content-Length: 0', '', '',
      ].join('\r\n'));
    });
  });
  const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const claims = { sub: 'smoke', username: '1001', password: 'smoke', domain: 'smoke.voipappz.io', wss_server: 'wss://smoke.voipappz.io/', display_name: 'Dana', exp: Math.floor(Date.now() / 1000) + 3600 };
  const token = `${part({ alg: 'none' })}.${part(claims)}.`;

  await page.goto('/');
  const frame = page.frameLocator('iframe[title="Phone"]');
  await expect(frame.getByLabel('Username')).toBeVisible();
  const statuses = page.evaluate(() => new Promise((resolve) => {
    addEventListener('voipappz-status', (event) => event.detail.ready && resolve(event.detail.status));
  }));
  await page.evaluate((value) => window.VoipAppz.signIn(async () => ({ token: value })), token);

  expect(await statuses).toBe('registered');
  await expect(frame.getByLabel('Password')).toHaveCount(0);
  await expect(frame.getByRole('region', { name: 'Phone' })).toContainText('Dana');
  await expect(frame.getByRole('status')).toHaveText('Ready');

  // Signing out from the page returns the frame to its own sign-in form.
  await page.evaluate(() => window.VoipAppz.signOut());
  await expect(frame.getByLabel('Username')).toBeVisible();
});
