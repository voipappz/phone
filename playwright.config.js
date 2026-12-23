import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4581';
const tone = fileURLToPath(new URL('./test/e2e/tone.wav', import.meta.url));

const liveBrowser = {
  channel: 'chromium',
  permissions: ['microphone'],
  // Feed a looping tone so RTP energy assertions never depend on a physical mic.
  launchOptions: { args: ['--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${tone}`] },
};

export default defineConfig({
  testDir: './test/e2e',
  workers: 1,
  globalTimeout: 180_000,
  reporter: 'line',
  use: {
    baseURL,
    browserName: 'chromium',
    trace: 'off',
    screenshot: 'off',
    video: 'off',
  },
  projects: [
    { name: 'smoke', testMatch: '**/smoke.spec.js' },
    { name: 'live', testMatch: '**/live.spec.js', timeout: 120_000, use: liveBrowser },
    { name: 'login', testMatch: '**/login.spec.js', timeout: 120_000, use: liveBrowser },
  ],
  webServer: {
    command: 'node test/e2e/server.js',
    url: baseURL,
    reuseExistingServer: false,
  },
});
