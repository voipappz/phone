import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('the example signs in from a token endpoint, shows a refusal, and tears down', async ({ page }) => {
  await page.goto('/');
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
  await page.goto('/embed.html');
  await page.getByLabel('Phone token or endpoint URL').fill('/api/phone-token/smoke');
  await page.getByRole('button', { name: 'Mount the phone' }).click();
  const phone = page.getByRole('region', { name: 'Phone' }); // inside the shadow root
  await expect(phone.getByRole('status')).toHaveText('Signed out');
  // Styled from inside the shadow root: the panel has its border and the Call button its green.
  await expect(phone).toHaveCSS('border-top-style', 'solid');
  await expect(phone.getByRole('button', { name: 'Call', exact: true })).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await phone.getByRole('button', { name: 'Sign in' }).click();
  await expect(phone.getByRole('alert')).toHaveText('Phone access denied');

  await page.getByRole('button', { name: 'Mount the phone' }).click(); // remounts: the old phone is destroyed
  await expect(page.getByRole('region', { name: 'Phone' })).toHaveCount(1);
});
