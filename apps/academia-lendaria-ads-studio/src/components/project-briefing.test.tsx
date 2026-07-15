import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, waitFor } from '@testing-library/react';
import { ProjectBriefing, formatBriefValidationIssues } from '@/components/project-briefing';
import { ProjectWorkspaceActionsProvider, type ProjectWorkspaceActions } from '@/components/project-hydration-boundary';
import { useProjectStore } from '@/stores/project-store';

const { navigateMock } = vi.hoisted(() => ({ navigateMock: vi.fn() }));

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => navigateMock,
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));

const NOW = '2026-07-09T00:00:00.000Z';
const currentProject = {
  id: 'project-current', workspaceId: 'workspace-1', slug: 'current', name: 'Current', status: 'active' as const,
  activeBriefRevisionId: 'brief-current', createdAt: NOW, updatedAt: NOW,
};
const currentBrief = {
  schemaVersion: '1.0.0' as const,
  id: 'brief-current', workspaceId: 'workspace-1', projectId: 'project-current', revision: 1,
  status: 'active' as const, createdAt: NOW, updatedAt: NOW,
  data: { schemaVersion: '0.1.0' as const, project: { slug: 'current', name: 'Current' } },
  fieldSources: {},
};

function seedCurrentProject() {
  useProjectStore.getState().replaceAll({
    projects: [currentProject], briefRevisions: [currentBrief], artifacts: [], skillRuns: [],
    campaignPlans: [], weeklyPanels: [], activeProjectId: currentProject.id,
  });
}

function jsonFile(payload: unknown, name: string): File {
  return {
    name,
    type: 'application/json',
    text: vi.fn().mockResolvedValue(typeof payload === 'string' ? payload : JSON.stringify(payload)),
  } as unknown as File;
}

describe('ProjectBriefing importação', () => {
  beforeEach(() => {
    navigateMock.mockReset();
    seedCurrentProject();
  });

  afterEach(() => useProjectStore.getState().clearAll());

  it('apresenta os campos inválidos sem reduzir o diagnóstico a erro genérico', () => {
    expect(formatBriefValidationIssues([
      { path: 'project.slug', message: 'é obrigatório.' },
      { path: 'artifacts.offerbook', message: 'deve ser booleano.' },
    ])).toBe('Briefing inválido: project.slug (é obrigatório.); artifacts.offerbook (deve ser booleano.)');
  });

  it('entrega um ProjectBrief v1 válido ao workspace persistente e navega para o projeto autoritativo', async () => {
    const importProjectBrief = vi.fn().mockResolvedValue('project-imported');
    const actions = { importProjectBrief } as unknown as ProjectWorkspaceActions;
    const input = {
      schemaVersion: '1.0.0', id: 'public-brief', workspaceId: 'standalone', projectId: 'public-project',
      revision: 1, status: 'active', createdAt: NOW, updatedAt: NOW,
      data: { schemaVersion: '0.1.0', project: { slug: 'imported', name: 'Imported' } },
      fieldSources: { 'project.slug': { source: 'user', confirmation: 'confirmed', updatedAt: NOW } },
    };
    const view = render(
      <ProjectWorkspaceActionsProvider value={actions}>
        <ProjectBriefing projectId={currentProject.id} sectionId="project" />
      </ProjectWorkspaceActionsProvider>,
    );
    const fileInput = view.container.querySelector('input[type="file"]');
    expect(fileInput).not.toBeNull();
    fireEvent.change(fileInput!, { target: { files: [jsonFile(input, 'project-brief-v1.json')] } });

    await waitFor(() => expect(importProjectBrief).toHaveBeenCalledWith(input));
    expect(navigateMock).toHaveBeenCalledWith({
      to: '/projects/$projectId/overview', params: { projectId: 'project-imported' },
    });
  });

  it('bloqueia envelope v1 inválido antes da action persistente', async () => {
    const importProjectBrief = vi.fn();
    const view = render(
      <ProjectWorkspaceActionsProvider value={{ importProjectBrief } as unknown as ProjectWorkspaceActions}>
        <ProjectBriefing projectId={currentProject.id} sectionId="project" />
      </ProjectWorkspaceActionsProvider>,
    );
    const fileInput = view.container.querySelector('input[type="file"]');
    fireEvent.change(fileInput!, { target: { files: [jsonFile('{"schemaVersion":"2.0.0"}', 'future.json')] } });

    await waitFor(() => expect(view.getByText(/versão não suportada: 2.0.0/)).toBeTruthy());
    expect(importProjectBrief).not.toHaveBeenCalled();
  });
});
