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

  await page.getByRole('button', { name: 'Remove phone' }).click();
  await expect(phone).toHaveCount(0);
});
