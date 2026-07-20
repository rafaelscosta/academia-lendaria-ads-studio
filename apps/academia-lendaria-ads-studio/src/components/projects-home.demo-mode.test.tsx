import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEMO_PROJECT_ID, useProjectStore } from '@/stores/project-store';
import { useSpokeStore } from '@/stores/spoke-store';
import {
  DEMO_MODE_LIMITATION,
  getDemoModeLimitationBannerText,
} from '@/lib/demo-mode';

const { navigateMock, createProjectMock, archiveProjectMock, signOutMock } = vi.hoisted(() => ({
  navigateMock: vi.fn(),
  createProjectMock: vi.fn().mockResolvedValue('project-new'),
  archiveProjectMock: vi.fn(),
  signOutMock: vi.fn().mockResolvedValue({ error: null }),
}));

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => navigateMock,
}));

vi.mock('@/components/project-hydration-boundary', () => ({
  useProjectWorkspaceActions: () => ({ createProject: createProjectMock, archiveProject: archiveProjectMock }),
}));

vi.mock('@/lib/supabase', () => ({
  supabase: { auth: { signOut: signOutMock } },
}));

/** STORY-23.W3.4 — força demo auth para validar banner de limitação. */
vi.mock('@/lib/demo-mode', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/demo-mode')>();
  return {
    ...actual,
    DEMO_AUTH_ENABLED: true,
  };
});

import { ProjectsHome } from '@/components/projects-home';

describe('ProjectsHome demo mode honesty (STORY-23.W3.4)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useProjectStore.getState().resetDemo();
    useSpokeStore.getState().reset();
    navigateMock.mockReset();
    createProjectMock.mockReset();
    archiveProjectMock.mockReset();
    signOutMock.mockReset();
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new Error('fetch should not run in demo mode for projects-root/intake');
    }));
  });

  it('exibe banner de limitação quando VITE_DEMO_AUTH / DEMO_AUTH_ENABLED está ativo', () => {
    render(<ProjectsHome />);

    const banner = screen.getByTestId('demo-mode-limitation-banner');
    expect(banner).toBeInTheDocument();
    expect(banner).toHaveAttribute('role', 'status');
    expect(banner).toHaveTextContent(DEMO_MODE_LIMITATION.title);
    expect(banner).toHaveTextContent('Intake real de pastas');
    expect(banner).toHaveTextContent('não prova o fluxo de turma');
    expect(banner).toHaveTextContent(getDemoModeLimitationBannerText());
  });

  it('oculta intake e pasta de projetos e não promete fluxo de turma no empty state', () => {
    useProjectStore.getState().applyArchivedProject(DEMO_PROJECT_ID);
    render(<ProjectsHome />);

    expect(screen.getByTestId('demo-mode-limitation-banner')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /trazer materiais/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /pasta de projetos/i })).not.toBeInTheDocument();
    expect(screen.getByTestId('projects-empty-state')).toHaveTextContent('modo demo local');
    expect(screen.getByTestId('projects-empty-state')).toHaveTextContent('VITE_DEMO_AUTH');
    expect(screen.getByTestId('projects-empty-state')).not.toHaveTextContent(
      'você poderá trazer seus materiais',
    );
  });
});
