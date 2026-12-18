import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: process.env.GITHUB_PAGES_BASE || '/',
  plugins: [react()],
  server: {
    fs: {
      allow: [resolve(__dirname, '../..')],
    },
  },
  resolve: {
    alias: {
      '@codeframe/react/styles.css': resolve(
        __dirname,
        '../../packages/react/src/styles/codeframe.css',
      ),
      '@codeframe/react': resolve(__dirname, '../../packages/react/src/index.ts'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('@codemirror') || id.includes('@lezer')) {
            return 'codemirror';
          }
          if (id.includes('sucrase')) {
            return 'sucrase';
          }
        },
      },
    },
  },
});
