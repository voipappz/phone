import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const src = fileURLToPath(new URL('./src/index.js', import.meta.url));

export default defineConfig({
  plugins: [react()],
  // The examples import the package by name; tests run them against the source.
  resolve: {
    alias: [
      { find: /^@voipappz\/phone$/, replacement: src },
      { find: /^@\//, replacement: fileURLToPath(new URL('./registry/', import.meta.url)) }, // the shadcn components
    ],
  },
  build: {
    outDir: fileURLToPath(new URL('./dist', import.meta.url)),
    emptyOutDir: true,
    lib: { entry: src, formats: ['es'], fileName: () => 'voipappz-phone.js' },
    rollupOptions: {
      // Your app provides these; the phone never bundles its own copy.
      external: [/^react($|\/)/, /^react-dom($|\/)/, 'sip.js', 'jwt-decode'],
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./test/setup.js'],
    include: ['{src,example,registry}/**/*.test.{js,jsx,tsx}'],
  },
});
