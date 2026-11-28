import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    emptyOutDir: false,
    lib: {
      entry: fileURLToPath(new URL('./src/embed.jsx', import.meta.url)),
      formats: ['es'],
      fileName: () => 'voipappz-phone-embed.js',
    },
    // The standalone module bundles the widget's dependencies for direct use in HTML.
    minify: true,
  },
});
