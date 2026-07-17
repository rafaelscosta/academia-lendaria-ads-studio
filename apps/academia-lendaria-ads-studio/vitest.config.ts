import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'path'

// Dois ambientes: server (node — orchestration/jobs) e src (jsdom — React).
// Vitest 4 usa `projects` para múltiplos ambientes no mesmo run.
const alias = { '@': path.resolve(__dirname, './src') }

export default defineConfig({
  resolve: { alias },
  test: {
    projects: [
      {
        resolve: { alias },
        test: {
          name: 'server',
          // `shared/**` is environment-agnostic (no DOM, no `node:*`) and was
          // never picked up by either project's glob before STORY-12.W4.1 —
          // `shared/campaign-readiness.test.ts` (STORY-12.W1.1) silently never
          // ran. Fixed here rather than left silently broken (see Dev Notes,
          // STORY-12.W4.1): the `node` environment already suits pure modules.
          include: ['server/**/*.test.ts', 'shared/**/*.test.ts'],
          environment: 'node',
        },
      },
      {
        plugins: [react()],
        resolve: { alias },
        define: {
          // Unit tests must not depend on a developer's untracked `.env` file.
          'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('http://127.0.0.1:8100'),
          'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(
            'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlLWRlbW8iLCJpYXQiOjE2NDE3NjkyMDAsImV4cCI6MTc5OTUzNTYwMH0.dc_X5iR_VP_qT0zsiyj_I_OZ2T9FtRU2BBNWN8Bu4GE',
          ),
        },
        test: {
          name: 'client',
          include: ['src/**/*.test.{ts,tsx}'],
          environment: 'jsdom',
          setupFiles: ['./src/test/setup.ts'],
        },
      },
    ],
  },
})
