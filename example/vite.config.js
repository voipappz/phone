import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { createPhoneTokenRoute } from './phone-token-route.js';

const root = fileURLToPath(new URL('.', import.meta.url));
const envDir = fileURLToPath(new URL('..', import.meta.url));

export default defineConfig(({ mode }) => ({
  root,
  base: './', // Works under a GitHub Pages project path.
  envDir,
  plugins: [
    react(),
    tailwindcss(), // only shadcn.css imports Tailwind, so the Material UI pages are untouched
    {
      name: 'example-phone-token',
      apply: 'serve',
      configureServer(server) {
        server.middlewares.use(createPhoneTokenRoute(loadEnv(mode, envDir, 'VOIPAPPZ_')));
      },
    },
  ],
  resolve: {
    alias: [
      { find: '@voipappz/phone/headless', replacement: fileURLToPath(new URL('../src/headless.js', import.meta.url)) },
      { find: /^@\//, replacement: fileURLToPath(new URL('../registry/', import.meta.url)) },
      { find: '@voipappz/phone/embed', replacement: fileURLToPath(new URL('../src/embed.jsx', import.meta.url)) },
      { find: '@voipappz/phone', replacement: fileURLToPath(new URL('../src/index.js', import.meta.url)) },
    ],
  },
  server: { host: '127.0.0.1' },
  build: {
    rollupOptions: {
      input: {
        react: fileURLToPath(new URL('./index.html', import.meta.url)),
        embed: fileURLToPath(new URL('./embed.html', import.meta.url)),
        shadcn: fileURLToPath(new URL('./shadcn.html', import.meta.url)),
      },
    },
  },
}));
