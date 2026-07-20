import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEMO_PROJECT_ID, DEMO_WORKSPACE_ID, useProjectStore } from '@/stores/project-store';
import {
  publicSkillCatalog,
  publicSkillContract,
  skillCatalog,
  skillReadinessContractRefs,
} from '@/generated/skill-catalog';
import type { SkillRun } from '@/lib/project-domain';
import {
  ProjectWorkspaceActionsProvider,
  type ProjectWorkspaceActions,
} from '@/components/project-hydration-boundary';
import { AUTOSAVE_DEBOUNCE_MS, toCacheRunPatch } from '@/hooks/use-project-workspace';
import type { ObserveSkillRunHandlers } from '@/lib/skill-runtime';

type SkillRuntimeModule = typeof import('@/lib/skill-runtime');

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <a href="#" className={className}>{children}</a>
  ),
}));

const observeSkillRun = vi.fn<SkillRuntimeModule['observeSkillRun']>(() => () => {});
const startSkillRun = vi.fn<SkillRuntimeModule['startSkillRun']>(
  async () => ({ jobId: 'job-new', status: 'queued' as const }),
);
const cancelSkillRun = vi.fn<SkillRuntimeModule['cancelSkillRun']>(async () => {});
const retrySkillRun = vi.fn<SkillRuntimeModule['retrySkillRun']>(
  async () => ({ jobId: 'job-1', attempt: 2, status: 'queued' as const }),
);

vi.mock('@/lib/skill-runtime', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/skill-runtime')>();
  return {
    ...actual,
    observeSkillRun: (...args: Parameters<SkillRuntimeModule['observeSkillRun']>) => observeSkillRun(...args),
    startSkillRun: (...args: Parameters<SkillRuntimeModule['startSkillRun']>) => startSkillRun(...args),
    cancelSkillRun: (...args: Parameters<SkillRuntimeModule['cancelSkillRun']>) => cancelSkillRun(...args),
    retrySkillRun: (...args: Parameters<SkillRuntimeModule['retrySkillRun']>) => retrySkillRun(...args),
  };
});

import { ProjectJourney } from '@/components/project-journey';

const SKILL_ID = 'offerbook';
const SKILL_TITLE = skillCatalog.skills.find((skill) => skill.id === SKILL_ID)?.title ?? SKILL_ID;
const SHA = 'a'.repeat(64);

function journeyPayload(nextSkillId: string | null = 'avatar-funil') {
  const rule = nextSkillId
    ? (publicSkillCatalog.skills.find((skill) => skill.id === nextSkillId) ? nextSkillId : null)
    : null;
  return {
    schemaVersion: 'project-journey-v1', readOnly: true,
    contractRefs: JSON.parse(JSON.stringify({ ...publicSkillContract, ...skillReadinessContractRefs })),
    decision: {
      schemaVersion: 'skill-readiness-decision-v1',
      state: rule ? 'available' : 'done',
      nextSkill: rule ? { id: rule, command: `/${rule}`, state: 'available', priority: 1 } : null,
      metRequirements: { fields: [], artifacts: [], paths: [] },
      missingRequirements: { fields: [], artifacts: [], paths: [], recommended: [] },
      evidence: {
        projectBrief: { present: true, contract: 'project-brief-v1', status: 'active' },
        artifactIndex: { present: true, contract: 'artifact-index-v1', total: 0, confirmed: 0, pendingConfirmation: 0 },
      },
      reason: 'fixture pública',
    },
    skills: publicSkillCatalog.skills.map((skill) => ({
      skillId: skill.id, state: rule ? 'available' : 'done', requirements: [],
    })),
    sourceHashes: {
      projectBrief: SHA, artifactIndex: SHA,
      catalog: publicSkillContract.catalogSha256,
      rules: publicSkillContract.rulesSha256,
    },
  };
}

async function waitForPublicJourney() {
  await screen.findByRole('heading', { name: /Mapa do/i });
}

/** Seed a durable run in the store with a backend jobId, as a reload would rehydrate. */
function seedRun(status: 'running' | 'failed', jobId = 'job-1'): string {
  const store = useProjectStore.getState();
  const runId = store.startSkillRun(DEMO_PROJECT_ID, SKILL_ID, { jobId });
  store.updateSkillRun(runId, { status, error: status === 'failed' ? 'boom' : undefined });
  return runId;
}

describe('ProjectJourney — durable async runs (AC6)', () => {
  beforeEach(() => {
    useProjectStore.getState().resetDemo();
    observeSkillRun.mockClear();
    startSkillRun.mockClear();
    cancelSkillRun.mockClear();
    retrySkillRun.mockClear();
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(journeyPayload('offerbook')), { status: 200 })));
  });

  afterEach(() => vi.unstubAllGlobals());

  it('renders the journey map', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => undefined)));
    render(<ProjectJourney projectId={DEMO_PROJECT_ID} />);
    expect(screen.queryByRole('heading', { name: /Mapa do/i })).not.toBeInTheDocument();
    expect(screen.getByText(/Carregando.*contrato público/i)).toBeInTheDocument();
  });

  it('fails closed without the snapshot instead of rendering local readiness', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('unavailable', { status: 503 })));
    render(<ProjectJourney projectId={DEMO_PROJECT_ID} />);
    expect(await screen.findByRole('status', { name: /Jornada indisponível/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Mapa do/i })).not.toBeInTheDocument();
  });

  it('shows fail-soft pin mismatch report in read-only mode instead of vanishing', async () => {
    const { publicSkillContract } = await import('@/generated/skill-catalog');
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      code: 'public-contract-mismatch',
      message: 'Catálogo ou regras divergem da release pública pinada.',
      report: {
        schemaVersion: 'project-journey-contract-mismatch-v1',
        summary: 'Catálogo ou regras divergem da release pública pinada.',
        readOnly: true,
        pinnedRelease: publicSkillContract.publicRelease,
        mismatches: [{
          file: 'data/contracts/public-skill-catalog.1.0.0.json',
          field: 'sha256',
          expected: publicSkillContract.catalogSha256,
          found: 'f'.repeat(64),
        }],
      },
    }), { status: 409 })));
    render(<ProjectJourney projectId={DEMO_PROJECT_ID} />);
    expect(await screen.findByRole('status', { name: /somente-leitura/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Jornada em modo somente-leitura/i })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /Relatório de divergência/i })).toBeInTheDocument();
    expect(screen.getByText('data/contracts/public-skill-catalog.1.0.0.json')).toBeInTheDocument();
    expect(screen.getByText(publicSkillContract.catalogSha256)).toBeInTheDocument();
    expect(screen.getByText('f'.repeat(64))).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Mapa do/i })).not.toBeInTheDocument();
  });

  it('renders the authoritative completed journey and its timeline when nextSkill is null', async () => {
    const timeline = {
      schemaVersion: 'human-review-timeline-v1', readOnly: true,
      journeyRef: { schemaVersion: 'project-journey-v1', publicRelease: 'cohort-de-marketing@ff1e014' },
      events: [],
    };
    vi.stubGlobal('fetch', vi.fn(async (request: RequestInfo | URL) => {
      const url = String(request);
      return new Response(JSON.stringify(url.includes('/review-timeline') ? timeline : journeyPayload(null)), { status: 200 });
    }));
    render(<ProjectJourney projectId={DEMO_PROJECT_ID} />);
    expect(await screen.findByRole('heading', { name: /Mapa do/i })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: /Histórico do projeto/i })).toBeInTheDocument();
    // 23.W4.1: empty human-review still surfaces intake/on-disk events for imported/demo material
    expect(screen.getByTestId('project-activity')).toBeInTheDocument();
    expect(screen.queryByRole('status', { name: /Jornada indisponível/i })).not.toBeInTheDocument();
  });

  it('traduz requisitos públicos, separa recomendações e comunica anyOf como uma escolha', async () => {
    const payload = journeyPayload('offerbook');
    payload.decision.state = 'almost';
    payload.decision.nextSkill!.state = 'almost';
    const offerbook = payload.skills.find((skill) => skill.skillId === 'offerbook')!;
    offerbook.state = 'almost';
    offerbook.requirements = [
      { name: 'project.slug', role: 'required_field', status: 'met', reason: 'required_field:met' },
      { name: 'offer.name', role: 'required_field', status: 'missing', reason: 'required_field:missing' },
      { name: 'market.niche', role: 'recommended_field', status: 'missing', reason: 'recommended_field:missing' },
      { name: 'Projeto com alvo definido', role: 'alternative', status: 'missing', reason: 'alternative:missing' },
      { name: 'Afiliado', role: 'alternative', status: 'missing', reason: 'alternative:missing' },
      { name: 'Pesquisa inicial', role: 'alternative', status: 'missing', reason: 'alternative:missing' },
    ] as never;
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(payload), { status: 200 })));
    render(<ProjectJourney projectId={DEMO_PROJECT_ID} />);
    await waitForPublicJourney();
    fireEvent.click(screen.getAllByText(SKILL_TITLE)[0]!);
    expect(await screen.findByRole('heading', { name: 'Antes de começar' })).toBeInTheDocument();
    expect(screen.getByText('1 requisito atendido.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Para liberar esta etapa' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Nome da oferta.*Falta completar/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Escolha uma destas opções' })).toBeInTheDocument();
    expect(screen.getByText('Basta concluir uma opção para liberar esta etapa.')).toBeInTheDocument();
    expect(screen.getByText('Projeto com alvo definido')).toBeInTheDocument();
    expect(screen.getByText('Afiliado')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Recomendado para melhorar o resultado' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Nicho.*Falta completar/i })).toBeInTheDocument();
    expect(screen.getByText('Projeto identificado')).toBeInTheDocument();
    expect(screen.queryByText(/required_field|recommended_field|\bmet\b|\bmissing\b/)).not.toBeInTheDocument();
  });

  it('resume anyOf satisfeito sem afirmar que todas as alternativas foram concluídas', async () => {
    const payload = journeyPayload('offerbook');
    const offerbook = payload.skills.find((skill) => skill.skillId === 'offerbook')!;
    offerbook.requirements = [
      { name: 'project.slug', role: 'required_field', status: 'met', reason: 'required_field:met' },
      { name: 'Projeto com alvo definido', role: 'alternative', status: 'met', reason: 'alternative:met' },
      { name: 'Afiliado', role: 'alternative', status: 'met', reason: 'alternative:met' },
      { name: 'Pesquisa inicial', role: 'alternative', status: 'met', reason: 'alternative:met' },
    ] as never;
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(payload), { status: 200 })));
    render(<ProjectJourney projectId={DEMO_PROJECT_ID} />);
    await waitForPublicJourney();
    fireEvent.click(screen.getAllByText(SKILL_TITLE)[0]!);

    expect(await screen.findByRole('heading', { name: 'Uma destas opções já foi atendida' })).toBeInTheDocument();
    expect(screen.getByText('Uma opção atendida. Esta condição já está liberada.')).toBeInTheDocument();
    expect(screen.getByText('1 requisito atendido.')).toBeInTheDocument();
    expect(screen.queryByText('3 itens concluídos')).not.toBeInTheDocument();
    expect(screen.queryByText('Afiliado')).not.toBeInTheDocument();
  });

  it('collects a structured external-research request from the friendly panel controls', async () => {
    useProjectStore.setState((state) => ({
      artifacts: state.artifacts.filter((artifact) => artifact.artifactType !== 'avatar'),
      skillRuns: state.skillRuns.filter((run) => run.skillId !== 'avatar-funil'),
    }));
    render(<ProjectJourney projectId={DEMO_PROJECT_ID} />);
    await waitForPublicJourney();
    fireEvent.click(screen.getAllByText('avatar-funil')[0]);

    expect(screen.getByRole('group', { name: 'Modo da pesquisa' })).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText('Tema, @perfil, hashtag ou URL'), { target: { value: 'gestores de tráfego sobrecarregados' } });
    fireEvent.click(screen.getByRole('button', { name: /Executar skill|Gerar proposta|Executar etapa guiada/i }));

    await waitFor(() => expect(startSkillRun).toHaveBeenCalledWith(
      'avatar-funil',
      expect.objectContaining({
        context: expect.objectContaining({
          externalResearch: expect.objectContaining({
            mode: 'network',
            query: 'gestores de tráfego sobrecarregados',
            maxBillableCalls: 1,
            sources: [expect.objectContaining({
              provider: 'apify',
              kind: 'google-search',
              target: 'gestores de tráfego sobrecarregados',
              limit: 10,
            })],
          }),
        }),
      }),
    ));
  });

  it('requires literal material before starting offline research', async () => {
    useProjectStore.setState((state) => ({
      artifacts: state.artifacts.filter((artifact) => artifact.artifactType !== 'avatar'),
      skillRuns: state.skillRuns.filter((run) => run.skillId !== 'avatar-funil'),
    }));
    render(<ProjectJourney projectId={DEMO_PROJECT_ID} />);
    await waitForPublicJourney();
    fireEvent.click(screen.getAllByText('avatar-funil')[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Material colado' }));
    fireEvent.click(screen.getByRole('button', { name: /Executar skill|Gerar proposta|Executar etapa guiada/i }));

    expect(await screen.findByText('Cole o material que será analisado no modo offline ou híbrido.')).toBeInTheDocument();
    expect(startSkillRun).not.toHaveBeenCalled();
  });

  it('continues external research from the frozen checkpoint without collecting the source again', async () => {
    const store = useProjectStore.getState();
    const parentRunId = store.startSkillRun(DEMO_PROJECT_ID, 'avatar-funil', { jobId: 'avatar-checkpoint' });
    store.updateSkillRun(parentRunId, {
      status: 'needs_review',
      proposal: {
        summary: 'Snapshot congelado; falta uma decisão.', resultMarkdown: '# Checkpoint', fields: [], warnings: [],
        questions: ['Confirma o recorte do avatar?'],
        artifacts: [{ artifactType: 'researchSnapshot', title: 'Snapshot', path: 'research/avatar/snapshot.json', format: 'json', content: '{"frozen":true}' }],
      },
    });
    render(<ProjectJourney projectId={DEMO_PROJECT_ID} />);
    await waitForPublicJourney();
    fireEvent.click(screen.getAllByText('avatar-funil')[0]);
    fireEvent.change(screen.getByLabelText('Confirma o recorte do avatar?'), { target: { value: 'Confirmo.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continuar com respostas' }));

    await waitFor(() => expect(startSkillRun).toHaveBeenCalledWith(
      'avatar-funil',
      expect.objectContaining({
        context: expect.not.objectContaining({ externalResearch: expect.anything() }),
        operatorInput: expect.stringContaining('Resposta: Confirmo.'),
      }),
    ));
  });

  it('collects a public brand URL for design-md without exposing credentials', async () => {
    useProjectStore.setState((state) => ({
      artifacts: state.artifacts.filter((artifact) => artifact.artifactType !== 'design'),
      skillRuns: state.skillRuns.filter((run) => run.skillId !== 'design-md'),
    }));
    render(<ProjectJourney projectId={DEMO_PROJECT_ID} />);
    await waitForPublicJourney();
    fireEvent.click(screen.getAllByText('design-md')[0]);
    fireEvent.click(screen.getByRole('button', { name: 'URL pública' }));
    fireEvent.change(screen.getByLabelText('URL pública da marca'), { target: { value: 'https://marca.example/identidade' } });
    fireEvent.click(screen.getByRole('button', { name: /Executar skill|Gerar proposta|Executar etapa guiada/i }));

    await waitFor(() => expect(startSkillRun).toHaveBeenCalledWith(
      'design-md',
      expect.objectContaining({
        context: expect.objectContaining({
          brandDesign: { mode: 'url', url: 'https://marca.example/identidade', maxBytes: 1_000_000 },
        }),
      }),
    ));
  });

  it('encodes a local moodboard for design-md and caps the upload to five images', async () => {
    useProjectStore.setState((state) => ({
      artifacts: state.artifacts.filter((artifact) => artifact.artifactType !== 'design'),
      skillRuns: state.skillRuns.filter((run) => run.skillId !== 'design-md'),
    }));
    render(<ProjectJourney projectId={DEMO_PROJECT_ID} />);
    await waitForPublicJourney();
    fireEvent.click(screen.getAllByText('design-md')[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Moodboard' }));
    const files = Array.from({ length: 6 }, (_, index) => new File(
      [new Uint8Array([137, 80, 78, 71, index])],
      `referencia-${index}.png`,
      { type: 'image/png' },
    ));
    fireEvent.change(screen.getByLabelText('Imagens do moodboard (até 5)'), { target: { files } });
    expect(await screen.findByText('5 imagem(ns) pronta(s) para análise local.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Executar skill|Gerar proposta|Executar etapa guiada/i }));

    await waitFor(() => expect(startSkillRun).toHaveBeenCalledWith(
      'design-md',
      expect.objectContaining({
        context: expect.objectContaining({
          brandDesign: expect.objectContaining({
            mode: 'moodboard',
            maxImageBytes: 2 * 1024 * 1024,
            images: expect.arrayContaining([expect.objectContaining({ kind: 'base64', data: expect.any(String) })]),
          }),
        }),
      }),
    ));
    const payload = startSkillRun.mock.calls.at(-1)?.[1] as { context?: { brandDesign?: { images?: unknown[] } } };
    expect(payload.context?.brandDesign?.images).toHaveLength(5);
  });

  it('collects a three-format visual-production request without likeness data', async () => {
    useProjectStore.setState((state) => ({
      artifacts: state.artifacts.filter((artifact) => artifact.artifactType !== 'creatives'),
      skillRuns: state.skillRuns.filter((run) => run.skillId !== 'criativos-funil'),
    }));
    render(<ProjectJourney projectId={DEMO_PROJECT_ID} />);
    await waitForPublicJourney();
    fireEvent.click(screen.getAllByText('criativos-funil')[0]!);

    expect(screen.getByLabelText('Configuração da produção visual')).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText('Tema, @perfil, hashtag ou URL'), { target: { value: 'Marca Referência' } });
    fireEvent.change(screen.getByLabelText('URL pública do áudio ou vídeo'), { target: { value: 'https://cdn.example.com/anuncio.mp4' } });
    fireEvent.change(screen.getByLabelText('Idioma da mídia'), { target: { value: 'en' } });
    fireEvent.change(screen.getByLabelText('Transcript literal (opcional)'), { target: { value: 'Fala literal do anúncio fornecida pelo operador.' } });
    fireEvent.change(screen.getByPlaceholderText('Headline ou nome do produto'), { target: { value: 'Pare de improvisar seus anúncios' } });
    fireEvent.change(screen.getByPlaceholderText('Descreva o conteúdo, a promessa permitida e o que deve aparecer.'), { target: { value: 'Banner tipográfico com contraste alto e legenda completa.' } });
    fireEvent.click(screen.getByRole('button', { name: /Executar skill|Gerar proposta|Executar etapa guiada/i }));

    await waitFor(() => expect(startSkillRun).toHaveBeenCalledWith(
      'criativos-funil',
      expect.objectContaining({
        context: expect.objectContaining({
          mediaIntake: {
            items: [{
              id: 'media-primary',
              role: 'competitor-ad',
              source: { origin: 'url', url: 'https://cdn.example.com/anuncio.mp4' },
              pastedTranscript: 'Fala literal do anúncio fornecida pelo operador.',
              language: 'en',
            }],
          },
          visualProduction: {
            formats: ['feed', 'story', 'square'],
            archetypes: ['dark_editorial', 'light_clean', 'didactic_compare'],
            variants: 1,
            items: [{ id: 'visual-1', title: 'Pare de improvisar seus anúncios', description: 'Banner tipográfico com contraste alto e legenda completa.' }],
            cta: 'Saiba mais',
            personas: [],
            likenessAuthorizations: [],
          },
        }),
      }),
    ));
  });

  it('resumes a non-terminal run by jobId after reload, without the original request', () => {
    seedRun('running', 'job-resume');
    render(<ProjectJourney projectId={DEMO_PROJECT_ID} />);
    expect(observeSkillRun).toHaveBeenCalledWith('job-resume', expect.any(Object));
  });

  it('transitions the store run to needs_review when the run completes (done)', () => {
    const runId = seedRun('running', 'job-done');
    render(<ProjectJourney projectId={DEMO_PROJECT_ID} />);
    const handlers = observeSkillRun.mock.calls[0][1] as unknown as ObserveSkillRunHandlers;
    act(() => {
      handlers.onDone?.({
        jobId: 'job-done',
        proposal: { summary: 'pronto', resultMarkdown: '# r', artifacts: [], fields: [], questions: [], warnings: [] },
        skillHash: 'hash-1',
        model: 'test-model',
      });
    });
    const run = useProjectStore.getState().skillRuns.find((candidate) => candidate.id === runId);
    expect(run?.status).toBe('needs_review');
    expect(run?.skillHash).toBe('hash-1');
  });

  it('marks the run cancelled when the run reports a cancel (error)', () => {
    const runId = seedRun('running', 'job-cancel');
    render(<ProjectJourney projectId={DEMO_PROJECT_ID} />);
    const handlers = observeSkillRun.mock.calls[0][1] as unknown as ObserveSkillRunHandlers;
    act(() => {
      handlers.onError?.({ reason: 'Execução cancelada pelo operador.', capabilityUnavailable: false }, 'cancelled');
    });
    const run = useProjectStore.getState().skillRuns.find((candidate) => candidate.id === runId);
    expect(run?.status).toBe('cancelled');
  });

  it('shows a Cancelar control and persists the confirmed cancellation (AC4)', async () => {
    const runId = seedRun('running', 'job-active');
    render(<ProjectJourney projectId={DEMO_PROJECT_ID} />);
    await waitForPublicJourney();
    // Select the seeded skill so its run surfaces in the detail panel.
    fireEvent.click(screen.getAllByText(SKILL_TITLE)[0]);
    const cancelButton = screen.getByRole('button', { name: /Cancelar/i });
    fireEvent.click(cancelButton);
    expect(cancelSkillRun).toHaveBeenCalledWith('job-active');
    await waitFor(() => {
      expect(useProjectStore.getState().skillRuns.find((run) => run.id === runId)?.status).toBe('cancelled');
    });
  });

  it('shows a Repetir control for a failed run and calls retry on click (AC4)', async () => {
    seedRun('failed', 'job-failed');
    render(<ProjectJourney projectId={DEMO_PROJECT_ID} />);
    await waitForPublicJourney();
    fireEvent.click(screen.getAllByText(SKILL_TITLE)[0]);
    const retryButton = screen.getByRole('button', { name: /Repetir/i });
    fireEvent.click(retryButton);
    expect(retrySkillRun).toHaveBeenCalledWith('job-failed');
  });

  it('does not issue overlapping retry POSTs on a double-click (in-flight guard, QA-W2B1-01)', async () => {
    seedRun('failed', 'job-guard');
    render(<ProjectJourney projectId={DEMO_PROJECT_ID} />);
    await waitForPublicJourney();
    fireEvent.click(screen.getAllByText(SKILL_TITLE)[0]);
    const retryButton = screen.getByRole('button', { name: /Repetir/i });
    // Dois cliques na mesma janela síncrona: o guard duro deixa passar só um POST.
    fireEvent.click(retryButton);
    fireEvent.click(retryButton);
    expect(retrySkillRun).toHaveBeenCalledTimes(1);
  });

  it('reattaches the stream when retrying a run whose previous observer is stale', async () => {
    const runId = seedRun('running', 'job-stale-observer');
    render(<ProjectJourney projectId={DEMO_PROJECT_ID} />);
    expect(observeSkillRun).toHaveBeenCalledTimes(1);

    act(() => {
      useProjectStore.getState().updateSkillRun(runId, { status: 'cancelled' });
    });
    await waitForPublicJourney();
    fireEvent.click(screen.getAllByText(SKILL_TITLE)[0]);
    fireEvent.click(screen.getByRole('button', { name: /Repetir/i }));

    await waitFor(() => expect(observeSkillRun).toHaveBeenCalledTimes(2));
    expect(observeSkillRun).toHaveBeenLastCalledWith('job-stale-observer', expect.any(Object));
  });

  it('exibe transporte, loader, percentual, etapa atual e estimativa durante a execução', async () => {
    seedRun('running', 'job-progress');
    render(<ProjectJourney projectId={DEMO_PROJECT_ID} />);
    await waitForPublicJourney();

    const handlers = observeSkillRun.mock.calls[0][1] as unknown as ObserveSkillRunHandlers;
    const now = new Date().toISOString();
    const startedAt = new Date(Date.now() - 120_000).toISOString();
    act(() => {
      handlers.onTransportChange?.('streaming', 'stream-open');
      handlers.onSnapshot?.({
        jobId: 'job-progress',
        skillId: SKILL_ID,
        status: 'running',
        attempt: 1,
        attempts: [{ attempt: 1, status: 'running', startedAt }],
        steps: [
          { id: 'one', label: 'Preparar briefing', status: 'done', timestamp: now },
          { id: 'two', label: 'Minerar sinais', status: 'running', timestamp: now },
          { id: 'three', label: 'Cruzar evidências', status: 'pending', timestamp: now },
          { id: 'four', label: 'Montar proposta', status: 'pending', timestamp: now },
        ],
        logs: [], proposal: null, skillHash: null, model: null, error: null, updatedAt: now,
      });
    });

    expect(screen.getByText('Transmissão ao vivo')).toBeInTheDocument();
    expect(screen.getByText('25% concluído')).toBeInTheDocument();
    expect(screen.getByText('1 de 4 etapas')).toBeInTheDocument();
    expect(screen.getByText('Minerar sinais')).toBeInTheDocument();
    expect(screen.getByText(/min restantes/)).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Progresso da execução' })).toHaveAttribute('aria-valuenow', '25');
    expect(document.querySelector('.cms-run-loader')).toBeInTheDocument();

    act(() => handlers.onTransportChange?.('degraded', 'heartbeat-timeout'));
    expect(screen.getByText('Conexão degradada')).toBeInTheDocument();
    expect(screen.getByText(/Conexão instável/)).toBeInTheDocument();
  });

  it('não inventa a última etapa como atual quando o journal ainda está preparando', async () => {
    seedRun('running', 'job-queued-steps');
    render(<ProjectJourney projectId={DEMO_PROJECT_ID} />);
    await waitForPublicJourney();

    const handlers = observeSkillRun.mock.calls[0][1] as unknown as ObserveSkillRunHandlers;
    const now = new Date().toISOString();
    act(() => handlers.onSnapshot?.({
      jobId: 'job-queued-steps',
      skillId: SKILL_ID,
      status: 'running',
      attempt: 1,
      attempts: [{ attempt: 1, status: 'running', startedAt: now }],
      steps: [
        { id: 'first', label: 'Preparar briefing', status: 'pending', timestamp: now },
        { id: 'last', label: 'Montar proposta', status: 'pending', timestamp: now },
      ],
      logs: [], proposal: null, skillHash: null, model: null, error: null, updatedAt: now,
    }));

    expect(screen.getByText('Preparando: Preparar briefing')).toBeInTheDocument();
    expect(screen.queryByText('Montar proposta')).not.toBeInTheDocument();
  });

  it('abre requisito recomendado na própria Jornada e persiste o valor no briefing', async () => {
    const payload = journeyPayload('offerbook');
    const offerbook = payload.skills.find((skill) => skill.skillId === 'offerbook')!;
    offerbook.requirements = [
      { name: 'market.researchMode', role: 'recommended_field', status: 'missing', reason: 'recommended_field:missing' },
    ] as never;
    const updatedPayload = JSON.parse(JSON.stringify(payload)) as typeof payload;
    updatedPayload.skills.find((skill) => skill.skillId === 'offerbook')!.requirements = [
      { name: 'market.researchMode', role: 'recommended_field', status: 'met', reason: 'recommended_field:met' },
    ] as never;
    let statusReads = 0;
    vi.stubGlobal('fetch', vi.fn(async () => {
      statusReads += 1;
      return new Response(JSON.stringify(statusReads > 1 ? updatedPayload : payload), { status: 200 });
    }));

    render(<ProjectJourney projectId={DEMO_PROJECT_ID} />);
    await waitForPublicJourney();
    const statusReadsBeforeEdit = statusReads;
    const routeBeforeEdit = window.location.pathname;
    fireEvent.click(screen.getAllByText(SKILL_TITLE)[0]!);
    fireEvent.click(screen.getByRole('button', { name: /Modo de pesquisa.*Falta completar/i }));

    expect(await screen.findByRole('region', { name: 'Modo de pesquisa' })).toBeInTheDocument();
    expect(screen.getByText(/sem sair do mapa/i)).toBeInTheDocument();
    const control = screen.getByRole('combobox', { name: 'Modo de pesquisa' });
    fireEvent.change(control, { target: { value: 'web' } });
    expect(useProjectStore.getState().briefRevisions.find((revision) => revision.projectId === DEMO_PROJECT_ID)?.data.market?.researchMode).toBe('web');
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /Modo de pesquisa.*Falta completar/i })).not.toBeInTheDocument();
      expect(statusReads).toBeGreaterThan(statusReadsBeforeEdit);
    }, { timeout: 4_000 });
    expect(screen.getByText('1 requisito atendido.')).toBeInTheDocument();
    expect(statusReads).toBeGreaterThan(statusReadsBeforeEdit);
    expect(window.location.pathname).toBe(routeBeforeEdit);
  });
});

describe('ProjectJourney — persistência real-mode via ações do workspace (QA-W2B1-02)', () => {
  /** Ações fake do workspace (dentro da boundary): espelham o cache como o controller real faz. */
  function makeFakeActions(): ProjectWorkspaceActions {
    return {
      createProject: vi.fn(async () => 'project-x'),
      archiveProject: vi.fn(async () => undefined),
      persistSkillRunStart: vi.fn(async (input) => {
        const run: SkillRun = {
          id: 'real-run-1',
          workspaceId: DEMO_WORKSPACE_ID,
          projectId: input.projectId,
          skillId: input.skillId,
          status: 'running',
          skillHash: 'pending',
          inputSnapshot: input.inputSnapshot,
          createdAt: '2026-07-09T12:00:00.000Z',
          updatedAt: '2026-07-09T12:00:00.000Z',
        };
        useProjectStore.getState().upsertSkillRun(run);
        return run;
      }),
      persistSkillRunUpdate: vi.fn(async (runId, patch) => {
        useProjectStore.getState().updateSkillRun(runId, toCacheRunPatch(patch));
      }),
      supersedeSkillRun: vi.fn(async (parentRunId, continuationRunId) => {
        useProjectStore.getState().updateSkillRun(parentRunId, {
          status: 'cancelled',
          error: `Continuação registrada no run ${continuationRunId}.`,
        });
      }),
    };
  }

  beforeEach(() => {
    useProjectStore.getState().resetDemo();
    observeSkillRun.mockClear();
    startSkillRun.mockClear();
    cancelSkillRun.mockClear();
    retrySkillRun.mockClear();
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(journeyPayload('offerbook')), { status: 200 })));
  });

  afterEach(() => vi.unstubAllGlobals());

  it('não confirma nem relê o snapshot quando o flush autoritativo falha', async () => {
    const payload = journeyPayload('offerbook');
    const offerbook = payload.skills.find((skill) => skill.skillId === 'offerbook')!;
    offerbook.requirements = [
      { name: 'market.researchMode', role: 'recommended_field', status: 'missing', reason: 'recommended_field:missing' },
    ] as never;
    let statusReads = 0;
    vi.stubGlobal('fetch', vi.fn(async () => {
      statusReads += 1;
      return new Response(JSON.stringify(payload), { status: 200 });
    }));
    const flush = vi.fn(async () => { throw new Error('Falha durável no briefing.'); });
    const actions = { ...makeFakeActions(), flush };

    render(
      <ProjectWorkspaceActionsProvider value={actions}>
        <ProjectJourney projectId={DEMO_PROJECT_ID} />
      </ProjectWorkspaceActionsProvider>,
    );
    await waitForPublicJourney();
    const readsBeforeEdit = statusReads;
    fireEvent.click(await screen.findByRole('button', { name: /Modo de pesquisa.*Falta completar/i }));
    fireEvent.change(await screen.findByRole('combobox', { name: 'Modo de pesquisa' }), { target: { value: 'web' } });

    expect(await screen.findByText('Salvando...')).toBeInTheDocument();
    expect(await screen.findByText('Falha durável no briefing.')).toBeInTheDocument();
    expect(flush).toHaveBeenCalledWith(DEMO_PROJECT_ID);
    expect(statusReads).toBe(readsBeforeEdit);
    expect(screen.queryByText('Salvo automaticamente.')).not.toBeInTheDocument();
  });

  it('não aplica uma gravação inline antiga depois da troca de projeto', async () => {
    const projectB = useProjectStore.getState().createProject(DEMO_WORKSPACE_ID, 'Projeto B');
    const payloadA = journeyPayload('offerbook');
    const payloadB = journeyPayload('offerbook');
    const offerbookA = payloadA.skills.find((skill) => skill.skillId === 'offerbook')!;
    const offerbookB = payloadB.skills.find((skill) => skill.skillId === 'offerbook')!;
    offerbookA.requirements = [
      { name: 'market.researchMode', role: 'recommended_field', status: 'missing', reason: 'recommended_field:missing' },
    ] as never;
    offerbookB.requirements = [
      { name: 'market.researchMode', role: 'recommended_field', status: 'met', reason: 'recommended_field:met' },
    ] as never;
    vi.stubGlobal('fetch', vi.fn(async (request: RequestInfo | URL) => {
      const projectId = decodeURIComponent(String(request).split('/projects/')[1]?.split('/')[0] ?? '');
      return new Response(JSON.stringify(projectId === projectB ? payloadB : payloadA), { status: 200 });
    }));
    let releaseFirstFlush!: () => void;
    const flush = vi.fn(async () => {
      if (flush.mock.calls.length === 1) await new Promise<void>((resolve) => { releaseFirstFlush = resolve; });
    });
    const actions = { ...makeFakeActions(), flush };
    const { rerender } = render(
      <ProjectWorkspaceActionsProvider value={actions}>
        <ProjectJourney projectId={DEMO_PROJECT_ID} />
      </ProjectWorkspaceActionsProvider>,
    );
    await waitForPublicJourney();
    fireEvent.click(await screen.findByRole('button', { name: /Modo de pesquisa.*Falta completar/i }));
    const control = await screen.findByRole('combobox', { name: 'Modo de pesquisa' });
    fireEvent.change(control, { target: { value: 'web' } });
    expect(useProjectStore.getState().briefRevisions.find((revision) => revision.projectId === DEMO_PROJECT_ID)?.data.market?.researchMode).toBe('web');
    await waitFor(() => expect(flush).toHaveBeenCalledTimes(1), { timeout: 2_000 });
    fireEvent.change(control, { target: { value: 'usuario-envia' } });
    expect(useProjectStore.getState().briefRevisions.find((revision) => revision.projectId === DEMO_PROJECT_ID)?.data.market?.researchMode).toBe('usuario-envia');
    await act(async () => {
      await new Promise<void>((resolve) => window.setTimeout(resolve, AUTOSAVE_DEBOUNCE_MS + 100));
    });

    rerender(
      <ProjectWorkspaceActionsProvider value={actions}>
        <ProjectJourney projectId={projectB} />
      </ProjectWorkspaceActionsProvider>,
    );
    await waitFor(() => expect(screen.queryByRole('button', { name: /Modo de pesquisa.*Falta completar/i })).not.toBeInTheDocument());
    await act(async () => {
      releaseFirstFlush();
      await Promise.resolve();
    });
    await waitFor(() => expect(flush).toHaveBeenCalledTimes(1));

    expect(useProjectStore.getState().briefRevisions.find((revision) => revision.projectId === DEMO_PROJECT_ID)?.data.market?.researchMode).toBe('usuario-envia');
    expect(screen.queryByRole('button', { name: /Modo de pesquisa.*Falta completar/i })).not.toBeInTheDocument();
  });

  it('reata pelo jobId e persiste a transição terminal pelo repository (ações do workspace)', () => {
    const runId = seedRun('running', 'job-real');
    const actions = makeFakeActions();
    render(
      <ProjectWorkspaceActionsProvider value={actions}>
        <ProjectJourney projectId={DEMO_PROJECT_ID} />
      </ProjectWorkspaceActionsProvider>,
    );
    // Reidratou o run e reatou o stream pelo jobId (sem a requisição original).
    expect(observeSkillRun).toHaveBeenCalledWith('job-real', expect.any(Object));

    const handlers = observeSkillRun.mock.calls[0][1] as unknown as ObserveSkillRunHandlers;
    act(() => {
      handlers.onDone?.({
        jobId: 'job-real',
        proposal: { summary: 'pronto', resultMarkdown: '# r', artifacts: [], fields: [], questions: [], warnings: [] },
        skillHash: 'hash-real',
        model: 'test-model',
      });
    });

    // A transição needs_review foi ROTEADA pelo repositório (não só cache), com o skillHash real.
    expect(actions.persistSkillRunUpdate).toHaveBeenCalledWith(
      runId,
      expect.objectContaining({ status: 'needs_review', skillHash: 'hash-real' }),
    );
    const run = useProjectStore.getState().skillRuns.find((candidate) => candidate.id === runId);
    expect(run?.status).toBe('needs_review');
    expect(run?.skillHash).toBe('hash-real');
  });

  it('executa uma skill persistindo o início pelo repository com o jobId, e reata o stream (QA-W2B1-02)', async () => {
    const actions = makeFakeActions();
    render(
      <ProjectWorkspaceActionsProvider value={actions}>
        <ProjectJourney projectId={DEMO_PROJECT_ID} />
      </ProjectWorkspaceActionsProvider>,
    );
    await waitForPublicJourney();
    fireEvent.click(screen.getByRole('button', { name: /Executar etapa guiada|Executar skill/i }));

    // 202 primeiro (jobId durável), depois o pointer via repository carregando o jobId.
    await waitFor(() => expect(actions.persistSkillRunStart).toHaveBeenCalled());
    expect(startSkillRun).toHaveBeenCalled();
    expect(actions.persistSkillRunStart).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: DEMO_PROJECT_ID,
        inputSnapshot: expect.objectContaining({ jobId: 'job-new' }),
      }),
    );
    // Reatou o run recém-criado pelo jobId devolvido pelo backend.
    await waitFor(() => expect(observeSkillRun).toHaveBeenCalledWith('job-new', expect.any(Object)));
  });

  it('continua uma elicitação pelo painel e supersede o checkpoint anterior de forma auditável', async () => {
    const store = useProjectStore.getState();
    const parentRunId = store.startSkillRun(DEMO_PROJECT_ID, SKILL_ID, {
      jobId: 'job-question',
      elicitationHistory: 'Pergunta anterior: Qual é o público?\nResposta: Gestores de tráfego.',
    });
    store.updateSkillRun(parentRunId, {
      status: 'needs_review',
      proposal: {
        summary: 'Falta uma decisão da oferta.',
        resultMarkdown: 'Responda para continuar.',
        artifacts: [{ artifactType: 'offerbook', title: 'Amostra', path: 'amostra.md', format: 'markdown', content: '# Amostra provisória' }],
        fields: [],
        questions: ['Qual é a oferta principal?'],
        warnings: [],
      },
    });
    const actions = makeFakeActions();
    render(
      <ProjectWorkspaceActionsProvider value={actions}>
        <ProjectJourney projectId={DEMO_PROJECT_ID} />
      </ProjectWorkspaceActionsProvider>,
    );
    await waitForPublicJourney();
    fireEvent.click(screen.getAllByText(SKILL_TITLE)[0]);
    fireEvent.change(screen.getByLabelText('Qual é a oferta principal?'), { target: { value: 'Cohort de Marketing' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continuar com respostas' }));

    await waitFor(() => expect(startSkillRun).toHaveBeenCalledWith(
      SKILL_ID,
      expect.objectContaining({
        operatorInput: expect.stringContaining('Resposta: Cohort de Marketing'),
        context: expect.objectContaining({ artifacts: expect.arrayContaining([expect.objectContaining({ path: 'amostra.md', content: '# Amostra provisória' })]) }),
      }),
    ));
    expect(startSkillRun).toHaveBeenCalledWith(
      SKILL_ID,
      expect.objectContaining({ operatorInput: expect.stringContaining('Resposta: Gestores de tráfego.') }),
    );
    expect(actions.persistSkillRunStart).toHaveBeenCalledWith(expect.objectContaining({
      inputSnapshot: expect.objectContaining({
        elicitationParentRunId: parentRunId,
        jobId: 'job-new',
        elicitationHistory: expect.stringContaining('Resposta: Cohort de Marketing'),
      }),
    }));
    await waitFor(() => expect(actions.supersedeSkillRun).toHaveBeenCalledWith(parentRunId, 'real-run-1'));
    expect(screen.getByText('Em execução')).toBeInTheDocument();
    expect(screen.queryByText('Cancelada')).not.toBeInTheDocument();
  });

  it('mantém a continuação ativa visível mesmo quando o checkpoint supersedido recebe updatedAt mais novo', async () => {
    const store = useProjectStore.getState();
    const parentRunId = store.startSkillRun(DEMO_PROJECT_ID, SKILL_ID, { jobId: 'job-parent' });
    store.updateSkillRun(parentRunId, { status: 'cancelled' });
    const continuationRunId = store.startSkillRun(DEMO_PROJECT_ID, SKILL_ID, {
      jobId: 'job-continuation',
      elicitationParentRunId: parentRunId,
    });
    store.updateSkillRun(continuationRunId, { status: 'running' });
    store.updateSkillRun(parentRunId, { status: 'cancelled', error: `Continuação registrada no run ${continuationRunId}.` });

    render(<ProjectJourney projectId={DEMO_PROJECT_ID} />);
    await waitForPublicJourney();
    fireEvent.click(screen.getAllByText(SKILL_TITLE)[0]);

    expect(screen.getByText('Em execução')).toBeInTheDocument();
    expect(screen.queryByText('Cancelada')).not.toBeInTheDocument();
    expect(observeSkillRun).toHaveBeenCalledWith('job-continuation', expect.any(Object));
  });
});
