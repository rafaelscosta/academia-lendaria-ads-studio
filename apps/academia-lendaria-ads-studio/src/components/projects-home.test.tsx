import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEMO_PROJECT_ID, useProjectStore } from '@/stores/project-store';
import { useSpokeStore } from '@/stores/spoke-store';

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

import { ProjectsHome } from '@/components/projects-home';

const DEFAULT_PROJECTS_ROOT = {
  projectsRoot: '/Users/aluno/projetos',
  absolutePath: '/Users/aluno/projetos',
  source: 'default' as const,
  exists: true,
  writable: true,
  candidates: [
    { slug: 'pasta-disco', path: '/Users/aluno/projetos/pasta-disco', label: 'pasta-disco' },
  ],
  configPath: '/repo/.marketing-studio/config.json',
  preferencePath: null,
  cohortRepoRoot: '/repo',
  restartRequired: false,
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status });
}

/** URL-aware fetch: always serves projects-root + unbound binding; queues other responses in order. */
function stubFetch(queue: Array<{ match?: RegExp | string; response: Response }>) {
  const remaining = [...queue];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes('/api/local/projects-root')) {
      if (init?.method === 'PUT') {
        const body = JSON.parse(String(init.body ?? '{}')) as { projectsRoot: string | null };
        return jsonResponse({
          ...DEFAULT_PROJECTS_ROOT,
          savedPath: body.projectsRoot,
          restartRequired: true,
          absolutePath: DEFAULT_PROJECTS_ROOT.absolutePath,
        });
      }
      return jsonResponse(DEFAULT_PROJECTS_ROOT);
    }
    // Default unbound binding so existing intake tests remain isolated (STORY-23.W3.3).
    if (url.includes('/api/local/project-intake/binding/') && (!init?.method || init.method === 'GET')) {
      const queued = remaining.find((item) => {
        if (!item.match) return false;
        return typeof item.match === 'string' ? url.includes(item.match) : item.match.test(url);
      });
      if (queued) {
        remaining.splice(remaining.indexOf(queued), 1);
        return queued.response;
      }
      return jsonResponse({
        projectId: DEMO_PROJECT_ID,
        projectSlug: 'maquina-de-receita-com-ia',
        sourceFolderSlug: null,
        sourcePath: null,
        boundAt: null,
      });
    }
    const next = remaining.shift();
    if (!next) {
      throw new Error(`Unexpected fetch: ${url}`);
    }
    if (next.match) {
      const matched = typeof next.match === 'string' ? url.includes(next.match) : next.match.test(url);
      if (!matched) throw new Error(`Expected fetch matching ${String(next.match)}, got ${url}`);
    }
    return next.response;
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('ProjectsHome filesystem intake', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useProjectStore.getState().resetDemo();
    useSpokeStore.getState().reset();
    navigateMock.mockReset();
    createProjectMock.mockReset();
    archiveProjectMock.mockReset();
    archiveProjectMock.mockImplementation(async (projectId: string) => {
      useProjectStore.getState().applyArchivedProject(projectId);
    });
    signOutMock.mockReset();
    // Default: projects-root available; other calls fail closed unless a test overrides.
    stubFetch([]);
  });

  it('confirma arquivamento seguro, explicita recuperação por suporte e remove o card após o commit', async () => {
    const user = userEvent.setup();
    render(<ProjectsHome />);

    await user.click(screen.getByRole('button', { name: 'Arquivar projeto Máquina de Receita com IA' }));
    const dialog = screen.getByRole('dialog', { name: 'Arquivar projeto?' });
    expect(dialog).toHaveTextContent('Dados, histórico e arquivos permanecem preservados');
    expect(dialog).toHaveTextContent('a recuperação depende de suporte técnico');
    expect(dialog).toHaveTextContent('maquina-de-receita-com-ia');

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(archiveProjectMock).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Arquivar projeto Máquina de Receita com IA' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Arquivar projeto Máquina de Receita com IA' }));
    await user.click(screen.getByRole('button', { name: 'Arquivar projeto' }));

    await waitFor(() => expect(archiveProjectMock).toHaveBeenCalledWith(DEMO_PROJECT_ID));
    expect(screen.queryByText('Máquina de Receita com IA')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Crie seu primeiro projeto' })).toBeInTheDocument();
  });

  it('contém o foco no modal, fecha com Escape e restaura o foco no invocador ou fallback', async () => {
    const user = userEvent.setup();
    render(<ProjectsHome />);

    const archiveButton = screen.getByRole('button', { name: 'Arquivar projeto Máquina de Receita com IA' });
    await user.click(archiveButton);
    const cancelButton = screen.getByRole('button', { name: 'Cancelar' });
    const confirmButton = screen.getByRole('button', { name: 'Arquivar projeto' });
    expect(cancelButton).toHaveFocus();

    confirmButton.focus();
    await user.tab();
    expect(cancelButton).toHaveFocus();
    await user.tab({ shift: true });
    expect(confirmButton).toHaveFocus();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(archiveButton).toHaveFocus());

    await user.click(archiveButton);
    await user.click(screen.getByRole('button', { name: 'Arquivar projeto' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Novo projeto' })).toHaveFocus());
  });

  it('mantém o card e oferece retry quando o archive falha', async () => {
    archiveProjectMock.mockRejectedValueOnce(new Error('database unavailable'));
    const user = userEvent.setup();
    render(<ProjectsHome />);

    await user.click(screen.getByRole('button', { name: 'Arquivar projeto Máquina de Receita com IA' }));
    await user.click(screen.getByRole('button', { name: 'Arquivar projeto' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('O projeto continua disponível');
    expect(screen.getByRole('button', { name: 'Arquivar projeto Máquina de Receita com IA' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeInTheDocument();
  });

  it('shows absolute scanned path in empty state and disk candidates (STORY-23.W3.1)', async () => {
    useProjectStore.getState().applyArchivedProject(DEMO_PROJECT_ID);
    render(<ProjectsHome />);

    expect(await screen.findByTestId('projects-empty-scanned-path')).toHaveTextContent('/Users/aluno/projetos');
    expect(screen.getByTestId('projects-root-scanned-path')).toHaveTextContent('/Users/aluno/projetos');
    expect(screen.getByTestId('projects-disk-candidates')).toHaveTextContent('pasta-disco');
    expect(screen.getByTestId('projects-disk-candidates')).toHaveTextContent('/Users/aluno/projetos/pasta-disco');
  });

  it('lists local directories, renders the preview and confirms the intake', async () => {
    const fetchMock = stubFetch([
      {
        match: '/api/local/project-intake/sources',
        response: jsonResponse([{ slug: 'academia-lendaria', root: 'projetos/academia-lendaria' }]),
      },
      {
        match: '/api/local/project-intake/preview',
        response: jsonResponse({
          projectId: DEMO_PROJECT_ID,
          projectSlug: 'maquina-de-receita-com-ia',
          manifest: {
            hash: 'manifest-hash',
            sourcePath: 'projetos/academia-lendaria',
            fileCount: 1,
            allowlist: ['**/*.md'],
            allowlistVersion: 'filesystem-project-intake-allowlist.v1',
          },
          files: [
            {
              path: 'offerbook.md',
              artifactType: 'offerbook',
              format: 'markdown',
              hash: 'abc123',
              sizeBytes: 42,
              conflict: 'conflict',
              existingHash: 'old123',
            },
          ],
          conflicts: [
            {
              path: 'offerbook.md',
              existingHash: 'old123',
              incomingHash: 'abc123',
            },
          ],
        }),
      },
      {
        match: '/api/local/project-intake/confirm',
        response: jsonResponse({
          manifestHash: 'manifest-hash',
          imported: 1,
          unchanged: 0,
        }),
      },
    ]);

    const user = userEvent.setup();
    render(<ProjectsHome />);

    await user.click(screen.getByRole('button', { name: /trazer materiais/i }));
    expect(await screen.findByRole('option', { name: 'Academia Lendaria' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /revisar materiais/i }));

    expect(await screen.findByText('Pronto para revisar')).toBeInTheDocument();
    expect(screen.getByText('offerbook.md')).toBeInTheDocument();
    expect(screen.getByText('Será atualizado')).toBeInTheDocument();
    expect(screen.queryByText('abc123')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /adicionar materiais/i }));

    expect(await screen.findByText('Materiais adicionados')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ver minha próxima ação' })).toBeInTheDocument();
    await waitFor(() => expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/local/project-intake/confirm',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          projectId: DEMO_PROJECT_ID,
          sourceSlug: 'academia-lendaria',
          expectedManifestHash: 'manifest-hash',
        }),
      }),
    ));
  });

  it('surfaces preview rejections from the backend', async () => {
    const fetchMock = stubFetch([
      {
        match: '/api/local/project-intake/sources',
        response: jsonResponse([{ slug: 'academia-lendaria', root: 'projetos/academia-lendaria' }]),
      },
      {
        match: '/api/local/project-intake/preview',
        response: jsonResponse({
          code: 'secret-rejected',
          message: 'Arquivo rejeitado por conter segredo conhecido: .env',
        }, 400),
      },
      {
        match: '/api/local/project-intake/preview',
        response: jsonResponse({
          projectId: DEMO_PROJECT_ID,
          projectSlug: 'maquina-de-receita-com-ia',
          manifest: {
            hash: 'manifest-retry',
            sourcePath: 'projetos/academia-lendaria',
            fileCount: 0,
            allowlist: ['**/*.md'],
            allowlistVersion: 'filesystem-project-intake-allowlist.v1',
          },
          files: [],
          conflicts: [],
        }),
      },
    ]);

    const user = userEvent.setup();
    render(<ProjectsHome />);

    await user.click(screen.getByRole('button', { name: /trazer materiais/i }));
    await screen.findByRole('option', { name: 'Academia Lendaria' });
    await user.click(screen.getByRole('button', { name: /revisar materiais/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Essa pasta contém um arquivo privado');
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(await screen.findByText('Pronto para revisar')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/local/project-intake/preview',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('retries confirmation without discarding the approved preview', async () => {
    const preview = {
      projectId: DEMO_PROJECT_ID,
      projectSlug: 'maquina-de-receita-com-ia',
      manifest: {
        hash: 'manifest-hash',
        sourcePath: 'projetos/academia-lendaria',
        fileCount: 0,
        allowlist: ['**/*.md'],
        allowlistVersion: 'filesystem-project-intake-allowlist.v1',
      },
      files: [],
      conflicts: [],
    };
    const fetchMock = stubFetch([
      {
        match: '/api/local/project-intake/sources',
        response: jsonResponse([{ slug: 'academia-lendaria', root: 'projetos/academia-lendaria' }]),
      },
      { match: '/api/local/project-intake/preview', response: jsonResponse(preview) },
      {
        match: '/api/local/project-intake/confirm',
        response: jsonResponse({
          code: 'persist-failed',
          message: 'hash constraint temporarily unavailable',
        }, 503),
      },
      {
        match: '/api/local/project-intake/confirm',
        response: jsonResponse({
          manifestHash: 'manifest-hash', imported: 1, unchanged: 0,
        }),
      },
    ]);

    const user = userEvent.setup();
    render(<ProjectsHome />);
    await user.click(screen.getByRole('button', { name: /trazer materiais/i }));
    await screen.findByRole('option', { name: 'Academia Lendaria' });
    await user.click(screen.getByRole('button', { name: /revisar materiais/i }));
    await screen.findByText('Pronto para revisar');
    await user.click(screen.getByRole('button', { name: /adicionar materiais/i }));
    await user.click(await screen.findByRole('button', { name: 'Tentar novamente' }));

    expect(await screen.findByText('Materiais adicionados')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/local/project-intake/confirm',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('returns to preview when confirmation detects a changed manifest', async () => {
    const preview = {
      projectId: DEMO_PROJECT_ID,
      projectSlug: 'maquina-de-receita-com-ia',
      manifest: {
        hash: 'manifest-old',
        sourcePath: 'projetos/academia-lendaria',
        fileCount: 0,
        allowlist: ['**/*.md'],
        allowlistVersion: 'filesystem-project-intake-allowlist.v1',
      },
      files: [],
      conflicts: [],
    };
    const refreshedPreview = {
      ...preview,
      manifest: { ...preview.manifest, hash: 'manifest-new' },
    };
    const fetchMock = stubFetch([
      {
        match: '/api/local/project-intake/sources',
        response: jsonResponse([{ slug: 'academia-lendaria', root: 'projetos/academia-lendaria' }]),
      },
      { match: '/api/local/project-intake/preview', response: jsonResponse(preview) },
      {
        match: '/api/local/project-intake/confirm',
        response: jsonResponse({
          code: 'manifest-stale',
          message: 'manifest hash conflict',
        }, 409),
      },
      { match: '/api/local/project-intake/preview', response: jsonResponse(refreshedPreview) },
    ]);

    const user = userEvent.setup();
    render(<ProjectsHome />);
    await user.click(screen.getByRole('button', { name: /trazer materiais/i }));
    await screen.findByRole('option', { name: 'Academia Lendaria' });
    await user.click(screen.getByRole('button', { name: /revisar materiais/i }));
    await screen.findByText('Pronto para revisar');
    await user.click(screen.getByRole('button', { name: /adicionar materiais/i }));
    await user.click(await screen.findByRole('button', { name: 'Tentar novamente' }));

    await waitFor(() => expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/local/project-intake/preview',
      expect.objectContaining({ method: 'POST' }),
    ));
    expect(screen.getByText('Pronto para revisar')).toBeInTheDocument();
  });

  it('keeps project data and offers an in-place retry when creation fails', async () => {
    useSpokeStore.getState().setActiveSpoke('demo-workspace');
    createProjectMock.mockRejectedValueOnce(new Error('database unavailable'));
    const user = userEvent.setup();
    render(<ProjectsHome />);

    await user.click(screen.getByRole('button', { name: 'Novo projeto' }));
    await user.type(screen.getByLabelText('Nome do projeto'), 'Minha campanha');
    await user.click(screen.getByRole('button', { name: 'Criar e abrir' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Seus dados continuam aqui');
    expect(screen.getByLabelText('Nome do projeto')).toHaveValue('Minha campanha');
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeInTheDocument();
  });

  it('lists soft-skipped files with path and reason in intake preview (STORY-23.W3.2)', async () => {
    stubFetch([
      {
        match: '/api/local/project-intake/sources',
        response: jsonResponse([{ slug: 'academia-lendaria', root: 'projetos/academia-lendaria' }]),
      },
      {
        match: '/api/local/project-intake/preview',
        response: jsonResponse({
          projectId: DEMO_PROJECT_ID,
          projectSlug: 'maquina-de-receita-com-ia',
          manifest: {
            hash: 'manifest-mixed',
            sourcePath: 'projetos/academia-lendaria',
            fileCount: 1,
            allowlist: ['**/*.md'],
            allowlistVersion: 'filesystem-project-intake-allowlist.v1',
          },
          files: [
            {
              path: 'offerbook.md',
              artifactType: 'offerbook',
              format: 'markdown',
              hash: 'abc123',
              sizeBytes: 42,
              conflict: 'new',
              existingHash: null,
            },
          ],
          conflicts: [],
          skipped: [
            {
              path: 'offerbook-cliente.docx',
              reason: 'allowlist-violation',
              message: 'Arquivo fora da allowlist: offerbook-cliente.docx',
            },
            {
              path: 'link.md',
              reason: 'symlink-rejected',
              message: 'Symlink ignorado no intake: link.md',
            },
          ],
        }),
      },
    ]);

    const user = userEvent.setup();
    render(<ProjectsHome />);
    await user.click(screen.getByRole('button', { name: /trazer materiais/i }));
    await screen.findByRole('option', { name: 'Academia Lendaria' });
    await user.click(screen.getByRole('button', { name: /revisar materiais/i }));

    expect(await screen.findByText('offerbook.md')).toBeInTheDocument();
    expect(screen.getByTestId('intake-skipped-count')).toHaveTextContent('2 arquivo(s) ignorado(s)');
    expect(screen.getByTestId('intake-skipped-list')).toHaveTextContent('offerbook-cliente.docx');
    expect(screen.getByTestId('intake-skipped-list')).toHaveTextContent('Arquivo fora da allowlist: offerbook-cliente.docx');
    expect(screen.getByTestId('intake-skipped-list')).toHaveTextContent('link.md');
  });

  it('offers explicit adopt confirmation when project name matches disk folder (STORY-23.W3.2)', async () => {
    useSpokeStore.getState().setActiveSpoke('demo-workspace');
    createProjectMock.mockResolvedValueOnce('project-adopted');
    const user = userEvent.setup();
    render(<ProjectsHome />);

    await user.click(screen.getByRole('button', { name: 'Novo projeto' }));
    await user.type(screen.getByLabelText('Nome do projeto'), 'Pasta Disco');
    await user.click(screen.getByRole('button', { name: 'Criar e abrir' }));

    expect(await screen.findByTestId('project-adopt-confirm')).toHaveTextContent('pasta-disco');
    expect(createProjectMock).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Adotar pasta e criar' }));
    await waitFor(() => expect(createProjectMock).toHaveBeenCalledWith('Pasta Disco', { adoptExisting: true }));
    expect(navigateMock).toHaveBeenCalled();
  });

  it('shows bound folder and rescan detects new/changed materials (STORY-23.W3.3)', async () => {
    const fetchMock = stubFetch([
      {
        match: '/api/local/project-intake/sources',
        response: jsonResponse([{ slug: 'pasta-bound', root: 'projetos/pasta-bound' }]),
      },
      {
        match: '/api/local/project-intake/binding/',
        response: jsonResponse({
          projectId: DEMO_PROJECT_ID,
          projectSlug: 'maquina-de-receita-com-ia',
          sourceFolderSlug: 'pasta-bound',
          sourcePath: 'projetos/pasta-bound',
          boundAt: '2026-07-10T12:00:00.000Z',
        }),
      },
      {
        match: '/api/local/project-intake/rescan',
        response: jsonResponse({
          projectId: DEMO_PROJECT_ID,
          projectSlug: 'maquina-de-receita-com-ia',
          binding: {
            projectId: DEMO_PROJECT_ID,
            projectSlug: 'maquina-de-receita-com-ia',
            sourceFolderSlug: 'pasta-bound',
            sourcePath: 'projetos/pasta-bound',
            boundAt: '2026-07-10T12:00:00.000Z',
          },
          preview: {
            projectId: DEMO_PROJECT_ID,
            projectSlug: 'maquina-de-receita-com-ia',
            manifest: {
              hash: 'manifest-rescan',
              sourcePath: 'projetos/pasta-bound',
              fileCount: 2,
              allowlist: ['**/*.md'],
              allowlistVersion: 'filesystem-project-intake-allowlist.v1',
            },
            files: [
              {
                path: 'offerbook.md',
                artifactType: 'offerbook',
                format: 'markdown',
                hash: 'new-hash',
                sizeBytes: 40,
                conflict: 'conflict',
                existingHash: 'old-hash',
              },
              {
                path: 'avatar.md',
                artifactType: 'avatar',
                format: 'markdown',
                hash: 'avatar-hash',
                sizeBytes: 20,
                conflict: 'new',
                existingHash: null,
              },
            ],
            conflicts: [
              { path: 'offerbook.md', existingHash: 'old-hash', incomingHash: 'new-hash' },
            ],
            skipped: [],
          },
          summary: {
            newCount: 1,
            changedCount: 1,
            unchangedCount: 0,
            skippedCount: 0,
          },
        }),
      },
    ]);

    const user = userEvent.setup();
    render(<ProjectsHome />);
    await user.click(screen.getByRole('button', { name: /trazer materiais/i }));

    expect(await screen.findByTestId('intake-binding-path')).toHaveTextContent('projetos/pasta-bound');
    const rescanButton = screen.getByTestId('intake-rescan-button');
    expect(rescanButton).toBeEnabled();
    await user.click(rescanButton);

    expect(await screen.findByTestId('intake-rescan-summary')).toHaveTextContent('1 novo(s)');
    expect(screen.getByTestId('intake-rescan-summary')).toHaveTextContent('1 alterado(s)');
    expect(screen.getByText('offerbook.md')).toBeInTheDocument();
    expect(screen.getByText('avatar.md')).toBeInTheDocument();
    expect(screen.getByText('Será atualizado')).toBeInTheDocument();
    expect(screen.getByText('Novo material')).toBeInTheDocument();

    const rescanCall = fetchMock.mock.calls.find(([url]) => String(url).includes('/api/local/project-intake/rescan'));
    expect(rescanCall).toBeTruthy();
    expect(JSON.parse(String(rescanCall?.[1]?.body ?? '{}'))).toEqual({ projectId: DEMO_PROJECT_ID });
  });
});
