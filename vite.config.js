import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const src = fileURLToPath(new URL('./src/index.js', import.meta.url));
const headless = fileURLToPath(new URL('./src/headless.js', import.meta.url));

export default defineConfig({
  plugins: [react()],
  // The examples import the package by name; tests run them against the source.
  resolve: {
    alias: [
      { find: /^@voipappz\/phone$/, replacement: src },
      { find: /^@voipappz\/phone\/headless$/, replacement: headless },
      { find: /^@\//, replacement: fileURLToPath(new URL('./registry/', import.meta.url)) }, // the shadcn components
    ],
  },
  build: {
    outDir: fileURLToPath(new URL('./dist', import.meta.url)),
    emptyOutDir: true,
    // Two entries, one shared chunk: the widget and the headless entry use the same context.
    lib: {
      entry: { 'voipappz-phone': src, 'voipappz-phone-headless': headless },
      formats: ['es'],
      fileName: (_format, name) => `${name}.js`,
    },
    rollupOptions: {
      // Your app provides these; the phone never bundles its own copy.
      external: [/^react($|\/)/, /^react-dom($|\/)/, /^@mui\//, /^@emotion\//, 'sip.js', 'jwt-decode'],
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./test/setup.js'],
    include: ['{src,example,registry}/**/*.test.{js,jsx,tsx}'],
  },
});
