import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEMO_PROJECT_ID, useProjectStore } from '@/stores/project-store';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <a href="#" className={className}>{children}</a>
  ),
}));

const fetchProjectStatus = vi.fn();
vi.mock('@/lib/project-status', async () => {
  const actual = await vi.importActual<typeof import('@/lib/project-status')>('@/lib/project-status');
  return {
    ...actual,
    fetchProjectStatus: (...args: unknown[]) => fetchProjectStatus(...args),
  };
});

import { ProjectOverview } from '@/components/project-overview';

describe('ProjectOverview', () => {
  beforeEach(() => {
    useProjectStore.getState().resetDemo();
    fetchProjectStatus.mockReset();
    fetchProjectStatus.mockRejectedValue(new DOMException('aborted', 'AbortError'));
  });

  it('renders the unified project snapshot without an unstable Zustand selector loop', () => {
    render(<ProjectOverview projectId={DEMO_PROJECT_ID} />);

    expect(screen.getByRole('heading', { name: /Próximo passo do projeto/i })).toBeInTheDocument();
    expect(screen.getByText('etapas concluídas')).toBeInTheDocument();
    expect(screen.getByText(/Vamos conferir o que já está pronto/)).toBeInTheDocument();
    expect(screen.queryByText(/Git|Apify|Node|primeiro comando/i)).not.toBeInTheDocument();
    expect(screen.getByText('campanhas')).toBeInTheDocument();
  });

  it('uses server journey snapshot as single source for overview counts (23.W4.1 / 3.2)', async () => {
    fetchProjectStatus.mockResolvedValue({
      schemaVersion: 'project-journey-v1',
      readOnly: true,
      contractRefs: { publicRelease: 'cohort-de-marketing@ff1e014' },
      decision: {
        schemaVersion: 'skill-readiness-decision-v1',
        state: 'available',
        nextSkill: { id: 'comecar', command: '/comecar', state: 'available', priority: 1 },
        reason: 'ok',
        metRequirements: { fields: [], artifacts: [], paths: [] },
        missingRequirements: { fields: [], artifacts: [], paths: [], recommended: [] },
        evidence: {
          projectBrief: { present: true, contract: 'project-brief-v1', status: 'active' },
          artifactIndex: { present: true, contract: 'artifact-index-v1', total: 2, confirmed: 1, pendingConfirmation: 1 },
        },
      },
      skills: [
        { skillId: 'comecar', state: 'done', requirements: [] },
        { skillId: 'offerbook', state: 'available', requirements: [] },
        { skillId: 'avatar-funil', state: 'recommended', requirements: [] },
      ],
      sourceHashes: { projectBrief: 'a', artifactIndex: 'b', catalog: 'c', rules: 'd' },
      nextCommand: '/offerbook',
      completed: 1,
      total: 3,
      pending: { open: 1 },
      divergences: [],
    });

    render(<ProjectOverview projectId={DEMO_PROJECT_ID} />);

    await waitFor(() => {
      expect(screen.getByTestId('overview-stat-strip').getAttribute('data-source')).toBe('server-journey');
    });
    expect(screen.getByTestId('overview-server-counts')).toHaveTextContent('1/3 peças no disco');
    const root = screen.getByTestId('overview-stat-strip').closest('[data-overview-source]');
    expect(root?.getAttribute('data-overview-source')).toBe('server-journey');
  });
});
