import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('the standalone module mounts, requests a token on sign-in, and tears down', async ({ page }) => {
  await page.goto('/smoke');
  const phone = page.getByTestId('voip-phone');
  await expect(phone.getByTestId('voip-phone-status')).toHaveText('Signed out');

  const [response] = await Promise.all([
    page.waitForResponse((res) => new URL(res.url()).pathname === '/api/phone-token/smoke'),
    phone.getByRole('button', { name: 'Sign in' }).click(),
  ]);
  expect(response.status()).toBe(403);
  await expect(phone.getByRole('alert')).toHaveText('Phone access denied');

  await phone.getByRole('button', { name: 'Diagnostics' }).click();
  await expect(phone.getByRole('region', { name: 'Diagnostics' }).getByText('failed')).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    phone.getByRole('button', { name: 'Download report' }).click(),
  ]);
  const report = JSON.parse(await readFile(await download.path(), 'utf8'));
  expect(report).toMatchObject({ tokenState: 'failed', status: 'idle', registererState: null, media: null });
  expect(report).not.toHaveProperty('lastError');

  await page.getByRole('button', { name: 'Remove phone' }).click();
  await expect(phone).toHaveCount(0);
});
