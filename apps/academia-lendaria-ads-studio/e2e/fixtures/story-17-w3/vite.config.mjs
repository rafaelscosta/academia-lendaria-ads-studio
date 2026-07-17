import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';

const boundaryModuleId = '\0story-17-w3-project-boundary.tsx';

function syntheticProjectBoundary() {
  return {
    name: 'story-17-w3-project-boundary',
    enforce: 'pre',
    resolveId(source) {
      return source === '@/components/project-hydration-boundary'
        || source.endsWith('/src/components/project-hydration-boundary.tsx')
        ? boundaryModuleId
        : null;
    },
    load(id) {
      if (id !== boundaryModuleId) return null;
      return `
        import React, { createContext, useContext } from 'react';
        import { useProjectStore } from '@/stores/project-store';

        export type ProjectWorkspaceActions = Record<string, (...args: any[]) => any>;
        const Context = createContext<ProjectWorkspaceActions | null>(null);
        export function useProjectWorkspaceActions() {
          const value = useContext(Context);
          if (!value) throw new Error('Boundary sintético ausente.');
          return value;
        }
        export function useOptionalProjectWorkspaceActions() { return useContext(Context); }
        export function ProjectWorkspaceActionsProvider({ value, children }) {
          return <Context.Provider value={value}>{children}</Context.Provider>;
        }
        export function ProjectHydrationBoundary({ workspaceId, children }) {
          const value = {
            createProject: async (name) => useProjectStore.getState().createProject(workspaceId, name),
            loadProjectDetail: async () => undefined,
            importProjectBrief: async (input) => {
              const legacy = input?.schemaVersion === '1.0.0' ? input.data : input;
              return useProjectStore.getState().importLegacyBrief(workspaceId, legacy);
            },
            persistSkillRunStart: async (input) => {
              const store = useProjectStore.getState();
              const runId = store.startSkillRun(input.projectId, input.skillId, input.inputSnapshot);
              store.updateSkillRun(runId, { status: 'running' });
              return useProjectStore.getState().skillRuns.find((run) => run.id === runId);
            },
            persistSkillRunUpdate: async (runId, patch) => useProjectStore.getState().updateSkillRun(runId, patch),
            supersedeSkillRun: async () => undefined,
          };
          return <ProjectWorkspaceActionsProvider value={value}>{children}</ProjectWorkspaceActionsProvider>;
        }
      `;
    },
  };
}

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [syntheticProjectBoundary(), react()],
  define: {
    'import.meta.env.VITE_DEMO_AUTH': JSON.stringify('true'),
    'import.meta.env.VITE_TRAFFIC_SIMULATION': JSON.stringify('true'),
    'import.meta.env.VITE_BFF_URL': JSON.stringify('http://127.0.0.1:5221'),
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('http://127.0.0.1:54321'),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('synthetic-browser-contract-key'),
  },
  resolve: {
    alias: [
      { find: '@/components/project-hydration-boundary', replacement: boundaryModuleId },
      { find: '@', replacement: fileURLToPath(new URL('../../../src', import.meta.url)) },
    ],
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
