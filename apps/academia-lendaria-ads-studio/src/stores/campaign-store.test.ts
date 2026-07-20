import { beforeEach, describe, expect, it } from 'vitest';
import { useCampaignStore } from '@/stores/campaign-store';
import type { AdsCampaign } from '@/lib/types';

function campaign(partial: Partial<AdsCampaign> & Pick<AdsCampaign, 'id' | 'workspace_id'>): AdsCampaign {
  return {
    name: partial.name ?? partial.id,
    status: partial.status ?? 'draft',
    step_current: partial.step_current ?? 1,
    created_at: partial.created_at ?? '2026-07-01T00:00:00.000Z',
    project_id: partial.project_id,
    id: partial.id,
    workspace_id: partial.workspace_id,
  };
}

describe('campaign-store (shared cache — finding 4.4)', () => {
  beforeEach(() => {
    useCampaignStore.getState().reset();
  });

  it('upsertCampaign deduplicates by id within workspace', () => {
    const store = useCampaignStore.getState();
    store.setWorkspaceCampaigns('ws-1', [
      campaign({ id: 'c1', workspace_id: 'ws-1', project_id: 'p1', name: 'A' }),
    ]);
    store.upsertCampaign(campaign({ id: 'c1', workspace_id: 'ws-1', project_id: 'p1', name: 'A revisada' }));
    store.upsertCampaign(campaign({ id: 'c2', workspace_id: 'ws-1', project_id: 'p1', name: 'B' }));

    const list = useCampaignStore.getState().getWorkspaceCampaigns('ws-1');
    expect(list).toHaveLength(2);
    expect(list.find((item) => item.id === 'c1')?.name).toBe('A revisada');
  });

  it('getProjectCampaigns filtra por project_id e mantém legado sem project_id', () => {
    useCampaignStore.getState().setWorkspaceCampaigns('ws-1', [
      campaign({ id: 'c1', workspace_id: 'ws-1', project_id: 'p1' }),
      campaign({ id: 'c2', workspace_id: 'ws-1', project_id: 'p2' }),
      campaign({ id: 'c3', workspace_id: 'ws-1' }),
    ]);
    const projectOnes = useCampaignStore.getState().getProjectCampaigns('ws-1', 'p1');
    expect(projectOnes.map((item) => item.id).sort()).toEqual(['c1', 'c3']);
  });

  it('invalidateWorkspace limpa cache e loading', () => {
    useCampaignStore.getState().setWorkspaceCampaigns('ws-1', [
      campaign({ id: 'c1', workspace_id: 'ws-1' }),
    ]);
    useCampaignStore.getState().invalidateWorkspace('ws-1');
    expect(useCampaignStore.getState().getWorkspaceCampaigns('ws-1')).toEqual([]);
    expect(useCampaignStore.getState().isLoading('ws-1')).toBe(false);
  });
});
