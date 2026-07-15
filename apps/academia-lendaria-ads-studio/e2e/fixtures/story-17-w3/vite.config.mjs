import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [react()],
  define: {
    'import.meta.env.VITE_DEMO_AUTH': JSON.stringify('true'),
    'import.meta.env.VITE_TRAFFIC_SIMULATION': JSON.stringify('true'),
    'import.meta.env.VITE_BFF_URL': JSON.stringify('http://127.0.0.1:5221'),
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('http://127.0.0.1:54321'),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('synthetic-browser-contract-key'),
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('../../../src', import.meta.url)),
    },
  },
  build: {
    outDir: process.env.STORY_17_W3_DIST_DIR || 'dist',
    emptyOutDir: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 5222,
    strictPort: true,
  },
});
