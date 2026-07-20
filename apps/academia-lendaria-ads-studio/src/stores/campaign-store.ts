import { create } from 'zustand';
import { DEMO_AUTH_ENABLED, getDemoCampaigns } from '@/lib/demo-mode';
import { supabase } from '@/lib/supabase';
import type { AdsCampaign } from '@/lib/types';

/**
 * Cache compartilhado de campanhas (Finding 4.4 / STORY-23.W4.4).
 *
 * Dashboard, ProjectCampaigns e ProjectWeeks leem o mesmo store em vez de
 * disparar três queries diretas a `ads_campaigns`. Chave = workspaceId;
 * filtros por projectId são derivados no cliente.
 */
interface CampaignCacheState {
  /** Campanhas por workspace_id. */
  byWorkspace: Record<string, AdsCampaign[]>;
  loadingByWorkspace: Record<string, boolean>;
  errorByWorkspace: Record<string, string | null>;
  /** Garante carregamento (idempotente enquanto já loading/pronto). */
  ensureWorkspaceCampaigns: (workspaceId: string) => Promise<void>;
  /** Substitui a lista do workspace (após create local, etc.). */
  setWorkspaceCampaigns: (workspaceId: string, campaigns: AdsCampaign[]) => void;
  /** Upsert de uma campanha no cache do seu workspace. */
  upsertCampaign: (campaign: AdsCampaign) => void;
  /** Invalida para forçar re-fetch. */
  invalidateWorkspace: (workspaceId: string) => void;
  getWorkspaceCampaigns: (workspaceId: string) => AdsCampaign[];
  getProjectCampaigns: (workspaceId: string, projectId: string) => AdsCampaign[];
  isLoading: (workspaceId: string) => boolean;
  getError: (workspaceId: string) => string | null;
  reset: () => void;
}

const inFlight = new Map<string, Promise<void>>();
/** Referência estável para seletores Zustand (evita loop getSnapshot com `[]` novo). */
const EMPTY_CAMPAIGNS: AdsCampaign[] = [];

async function fetchWorkspaceCampaigns(workspaceId: string): Promise<{ data: AdsCampaign[]; error: string | null }> {
  if (DEMO_AUTH_ENABLED) {
    return { data: getDemoCampaigns(workspaceId), error: null };
  }
  const { data, error } = await supabase
    .from('ads_campaigns')
    .select('id, workspace_id, project_id, name, status, step_current, created_at')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false });
  if (error) return { data: [], error: error.message };
  return { data: (data ?? []) as AdsCampaign[], error: null };
}

export const useCampaignStore = create<CampaignCacheState>((set, get) => ({
  byWorkspace: {},
  loadingByWorkspace: {},
  errorByWorkspace: {},

  getWorkspaceCampaigns: (workspaceId) => get().byWorkspace[workspaceId] ?? EMPTY_CAMPAIGNS,

  getProjectCampaigns: (workspaceId, projectId) => {
    const all = get().byWorkspace[workspaceId] ?? EMPTY_CAMPAIGNS;
    if (!all.length) return EMPTY_CAMPAIGNS;
    return all.filter((campaign) => !campaign.project_id || campaign.project_id === projectId);
  },

  isLoading: (workspaceId) => Boolean(get().loadingByWorkspace[workspaceId]),

  getError: (workspaceId) => get().errorByWorkspace[workspaceId] ?? null,

  setWorkspaceCampaigns: (workspaceId, campaigns) =>
    set((state) => ({
      byWorkspace: { ...state.byWorkspace, [workspaceId]: campaigns },
      loadingByWorkspace: { ...state.loadingByWorkspace, [workspaceId]: false },
      errorByWorkspace: { ...state.errorByWorkspace, [workspaceId]: null },
    })),

  upsertCampaign: (campaign) =>
    set((state) => {
      const current = state.byWorkspace[campaign.workspace_id] ?? [];
      const next = [campaign, ...current.filter((candidate) => candidate.id !== campaign.id)];
      return {
        byWorkspace: { ...state.byWorkspace, [campaign.workspace_id]: next },
      };
    }),

  invalidateWorkspace: (workspaceId) => {
    inFlight.delete(workspaceId);
    set((state) => {
      const byWorkspace = { ...state.byWorkspace };
      const loadingByWorkspace = { ...state.loadingByWorkspace };
      const errorByWorkspace = { ...state.errorByWorkspace };
      delete byWorkspace[workspaceId];
      delete loadingByWorkspace[workspaceId];
      delete errorByWorkspace[workspaceId];
      return { byWorkspace, loadingByWorkspace, errorByWorkspace };
    });
  },

  ensureWorkspaceCampaigns: async (workspaceId) => {
    if (!workspaceId) return;
    const state = get();
    if (state.byWorkspace[workspaceId] && !state.loadingByWorkspace[workspaceId]) {
      return;
    }
    const existing = inFlight.get(workspaceId);
    if (existing) {
      await existing;
      return;
    }

    set((prev) => ({
      loadingByWorkspace: { ...prev.loadingByWorkspace, [workspaceId]: true },
      errorByWorkspace: { ...prev.errorByWorkspace, [workspaceId]: null },
    }));

    const promise = (async () => {
      try {
        const { data, error } = await fetchWorkspaceCampaigns(workspaceId);
        set((prev) => ({
          byWorkspace: { ...prev.byWorkspace, [workspaceId]: data },
          loadingByWorkspace: { ...prev.loadingByWorkspace, [workspaceId]: false },
          errorByWorkspace: { ...prev.errorByWorkspace, [workspaceId]: error },
        }));
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Falha ao carregar campanhas.';
        set((prev) => ({
          loadingByWorkspace: { ...prev.loadingByWorkspace, [workspaceId]: false },
          errorByWorkspace: { ...prev.errorByWorkspace, [workspaceId]: message },
        }));
      } finally {
        inFlight.delete(workspaceId);
      }
    })();

    inFlight.set(workspaceId, promise);
    await promise;
  },

  reset: () => {
    inFlight.clear();
    set({ byWorkspace: {}, loadingByWorkspace: {}, errorByWorkspace: {} });
  },
}));
