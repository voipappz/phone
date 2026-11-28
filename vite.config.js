import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const src = fileURLToPath(new URL('./src/index.js', import.meta.url));

export default defineConfig({
  plugins: [react()],
  // `npm run dev` serves example/ and imports the phone from source.
  resolve: { alias: { '@voipappz/phone': src } },
  build: {
    outDir: fileURLToPath(new URL('./dist', import.meta.url)),
    emptyOutDir: true,
    lib: { entry: src, formats: ['es'], fileName: () => 'voipappz-phone.js' },
    rollupOptions: {
      // Your app provides these; the phone never bundles its own copy.
      external: [/^react($|\/)/, /^react-dom($|\/)/, /^@mui\//, /^@emotion\//, 'sip.js', 'jwt-decode'],
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./test/setup.js'],
    include: ['src/**/*.test.{js,jsx}'],
  },
});
