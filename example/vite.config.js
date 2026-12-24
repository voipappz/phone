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
    tailwindcss(),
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
      { find: /^@\//, replacement: fileURLToPath(new URL('../registry/', import.meta.url)) },
      { find: '@voipappz/phone', replacement: fileURLToPath(new URL('../src/index.js', import.meta.url)) },
    ],
  },
  build: { rollupOptions: { input: [`${root}index.html`, `${root}crm.html`, `${root}frame.html`] } },
  server: { host: '127.0.0.1' },
}));
