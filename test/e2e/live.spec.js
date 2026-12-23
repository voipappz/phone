import { expect, test } from '@playwright/test';
import { jwtDecode } from 'jwt-decode';

const configuration = [
  'PHONE_E2E_API_ORIGIN', 'PHONE_E2E_SIP_DOMAIN',
  'PHONE_E2E_CALLER_EMAIL', 'PHONE_E2E_CALLER_PASSWORD',
  'PHONE_E2E_CALLEE_EMAIL', 'PHONE_E2E_CALLEE_PASSWORD',
];

async function newPhone(context) {
  await context.addInitScript(() => {
    const connections = new Set();
    const NativePeerConnection = window.RTCPeerConnection;
    window.RTCPeerConnection = class extends NativePeerConnection {
      constructor(...args) {
        super(...args);
        connections.add(this);
      }
    };
    window.phoneTestConnections = connections;
  });
  return context.newPage();
}

async function register(page, role) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Manual token' }).click();
  await page.getByLabel('Phone token or endpoint URL').fill(`/api/phone-token/${role}`);
  await page.getByRole('button', { name: 'Use token source' }).click();
  const [response] = await Promise.all([
    page.waitForResponse((res) => new URL(res.url()).pathname === `/api/phone-token/${role}`),
    page.getByRole('button', { name: 'Sign in' }).click(),
  ]);
  const payload = await response.json();
  expect(response.ok(), `${role}: ${payload.error || 'expected a phone token'}`).toBe(true);
  let claims;
  try {
    claims = jwtDecode(payload.token);
  } catch {
    throw new Error(`${role}: could not decode the phone token`);
  }
  await expect(page.getByRole('region', { name: 'Phone' }).getByRole('status')).toHaveText('Ready', { timeout: 30_000 });
  return { device: claims.sub, username: String(claims.username ?? ''), domain: claims.domain };
}

async function receivingAudio(page) {
  return page.evaluate(async () => {
    for (const connection of window.phoneTestConnections) {
      if (connection.connectionState === 'closed') continue;
      const stats = await connection.getStats();
      for (const report of stats.values()) {
        if (report.type === 'inbound-rtp' && report.kind === 'audio'
          && report.packetsReceived > 20 && report.totalAudioEnergy > 0) return true;
      }
    }
    return false;
  });
}

test('two real users register, call, exchange audio, and hang up', async ({ baseURL, browser, context }) => {
  const missing = configuration.filter((name) => !process.env[name]);
  expect(missing, 'Configure the test environment before running the live suite').toEqual([]);
  const domain = process.env.PHONE_E2E_SIP_DOMAIN.toLowerCase();
  expect(/^[a-z0-9.-]+$/.test(domain), 'Use the test SIP domain only, without a scheme or port').toBe(true);

  const calleeContext = await browser.newContext({ baseURL, permissions: ['microphone'] });
  try {
    const [caller, callee] = await Promise.all([newPhone(context), newPhone(calleeContext)]);
    const [from, to] = await Promise.all([register(caller, 'caller'), register(callee, 'callee')]);
    expect(Boolean(from.device && to.device && from.device !== to.device), 'Use two separate test devices').toBe(true);
    expect(from.domain?.toLowerCase() === domain && to.domain?.toLowerCase() === domain,
      'Both users must belong to the configured test SIP domain').toBe(true);
    expect(/^[a-z\d_.+-]+$/i.test(to.username), 'The callee must have a valid internal extension').toBe(true);
    expect(from.username !== to.username, 'Use two different internal extensions').toBe(true);

    await caller.getByRole('textbox', { name: 'Number or extension' }).fill(`sip:${to.username}@${domain}`);
    await caller.getByRole('button', { name: 'Call', exact: true }).click();
    const answer = callee.getByRole('button', { name: 'Answer' });
    await expect(answer).toBeVisible({ timeout: 30_000 });
    await answer.click();

    await expect.poll(async () => {
      const [callerAudio, calleeAudio] = await Promise.all([receivingAudio(caller), receivingAudio(callee)]);
      return { callerAudio, calleeAudio };
    }, { message: 'Both browsers should receive non-silent RTP audio', timeout: 30_000 })
      .toEqual({ callerAudio: true, calleeAudio: true });

    await caller.getByRole('button', { name: 'Hang up' }).click();
    await expect(caller.getByRole('button', { name: 'Call', exact: true })).toBeVisible();
    await expect(callee.getByRole('button', { name: 'Call', exact: true })).toBeVisible();
    await caller.getByRole('button', { name: 'Sign out' }).click();
    await callee.getByRole('button', { name: 'Sign out' }).click();
    await expect(caller.getByRole('region', { name: 'Phone' }).getByRole('status')).toHaveText('Signed out');
    await expect(callee.getByRole('region', { name: 'Phone' }).getByRole('status')).toHaveText('Signed out');
  } finally {
    await calleeContext.close();
  }
});
