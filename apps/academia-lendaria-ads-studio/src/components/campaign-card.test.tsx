import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { AdsCampaign } from '@/lib/types';
import type { WeeklyPanel } from '@/lib/project-domain';
import {
  CampaignCard,
  pickLatestWeeklyPanel,
  resolveCampaignCardMetrics,
} from '@/components/campaign-card';

const CAMPAIGN: AdsCampaign = {
  id: 'camp-1',
  workspace_id: 'ws-1',
  name: 'Campanha Teste',
  status: 'live',
  step_current: 8,
  created_at: '2026-07-01T00:00:00Z',
};

function panel(overrides: Partial<WeeklyPanel> = {}): WeeklyPanel {
  return {
    schemaVersion: '1.0.0',
    id: 'panel-1',
    projectId: 'proj-1',
    campaignId: 'camp-1',
    weekStart: '2026-07-07',
    revision: 1,
    status: 'reading_ready',
    metrics: [
      {
        name: 'CPA',
        value: 42.5,
        seal: 'Real',
        source: 'Meta',
        attributionWindow: '7d',
        premise: null,
        confirmedByHuman: true,
      },
      {
        name: 'ROAS',
        value: 3.2,
        seal: 'Estimado',
        source: 'checkout',
        attributionWindow: null,
        premise: 'amostra parcial',
        confirmedByHuman: false,
      },
      {
        name: 'Gasto',
        value: 1200,
        seal: 'Real',
        source: 'Meta',
        attributionWindow: null,
        premise: null,
        confirmedByHuman: true,
      },
    ],
    reader: { literalOnly: true, sampleSufficientForCpa: true, note: 'ok' },
    diagnosis: null,
    decision: { status: 'pending' },
    events: [],
    ...overrides,
  };
}

describe('campaign-card metrics (23.W6.5 / 4.14)', () => {
  it('pickLatestWeeklyPanel escolhe o mais recente por weekStart e revision', () => {
    const panels = [
      panel({ id: 'old', weekStart: '2026-06-30', revision: 9 }),
      panel({ id: 'new', weekStart: '2026-07-07', revision: 1 }),
      panel({ id: 'newer-rev', weekStart: '2026-07-07', revision: 3 }),
      panel({ id: 'other', campaignId: 'camp-other', weekStart: '2026-08-01', revision: 1 }),
    ];
    expect(pickLatestWeeklyPanel(panels, 'camp-1')?.id).toBe('newer-rev');
    expect(pickLatestWeeklyPanel(panels, 'camp-missing')).toBeNull();
  });

  it('resolveCampaignCardMetrics usa painel quando houver valores; senão placeholders', () => {
    const withData = resolveCampaignCardMetrics(panel());
    expect(withData.hasMetrics).toBe(true);
    expect(withData.cpa).toMatch(/42/);
    expect(withData.roas).toMatch(/3/);
    expect(withData.spend).toMatch(/1\.?200|1200/);
    expect(withData.sealNote).toMatch(/Real|Estimado/);

    const empty = resolveCampaignCardMetrics(null);
    expect(empty.hasMetrics).toBe(false);
    expect(empty.cpa).toBe('—');
    expect(empty.roas).toBe('—');
    expect(empty.spend).toBe('—');
  });

  it('render: placeholders honestos sem weeklyPanels', () => {
    render(<CampaignCard campaign={CAMPAIGN} />);
    expect(screen.getByText('Campanha Teste')).toBeInTheDocument();
    expect(screen.getByText(/aguardando publicação/i)).toBeInTheDocument();
    expect(screen.queryByText(/R\$/)).not.toBeInTheDocument();
  });

  it('render: exibe métricas do weeklyPanel quando existem', () => {
    render(<CampaignCard campaign={CAMPAIGN} weeklyPanels={[panel()]} />);
    expect(screen.getByText('Campanha Teste')).toBeInTheDocument();
    expect(screen.queryByText(/aguardando publicação/i)).not.toBeInTheDocument();
    expect(screen.getByText(/painel semanal/i)).toBeInTheDocument();
    // ROAS 3,2 or 3.2 depending on locale
    expect(screen.getByText(/3[,.]2/)).toBeInTheDocument();
  });
});
