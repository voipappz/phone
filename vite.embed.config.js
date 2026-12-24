// The standalone embed: one ES module with React, the components and their CSS.
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const at = (path) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  resolve: {
    alias: [
      { find: /^@voipappz\/phone$/, replacement: at('./src/index.js') },
      { find: /^@\//, replacement: at('./registry/') },
    ],
  },
  publicDir: false,
  build: {
    outDir: at('./dist'),
    emptyOutDir: false,
    lib: { entry: at('./embed/embed.tsx'), formats: ['es'], fileName: () => 'voipappz-phone-embed.js' },
  },
});
