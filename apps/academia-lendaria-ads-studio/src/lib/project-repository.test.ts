import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  RepositoryForbiddenError,
  RevisionConflictError,
  artifactUpsert,
  briefRevisionInsert,
  createSupabaseProjectRepository,
  projectInsert,
  rowToArtifact,
  rowToBriefRevision,
  rowToCampaignPlan,
  rowToProject,
  rowToSkillRun,
  rowToWeeklyPanel,
  skillRunUpdate,
  toRepositoryError,
  type ProjectRepository,
} from '@/lib/project-repository';
import type { CampaignPlanRevision, WeeklyPanel } from '@/lib/project-domain';

// ---------------------------------------------------------------------------
// Fake Supabase client — builder encadeável que registra os filtros e resolve
// para um resultado pré-configurado. Reproduz a superfície usada pelo adapter
// (`from().select().eq()...single()/maybeSingle()` e o builder "thenable").
// ---------------------------------------------------------------------------

interface FakeResult {
  data: unknown;
  error: { code?: string; message?: string } | null;
}

function makeClient(result: FakeResult) {
  const eqCalls: Array<[string, unknown]> = [];
  const builder: Record<string, unknown> = {};
  const chain = () => builder;

  for (const method of ['select', 'insert', 'update', 'upsert', 'order', 'limit', 'gt']) {
    builder[method] = vi.fn(chain);
  }
  builder.eq = vi.fn((column: string, value: unknown) => {
    eqCalls.push([column, value]);
    return builder;
  });
  builder.single = vi.fn(() => Promise.resolve(result));
  builder.maybeSingle = vi.fn(() => Promise.resolve(result));
  // O builder é awaitable diretamente (queries de lista): resolve ao resultado.
  builder.then = (onFulfilled: (r: FakeResult) => unknown) => Promise.resolve(result).then(onFulfilled);

  const rpc = vi.fn(() => builder);
  const client = { from: vi.fn(() => builder), rpc } as unknown as SupabaseClient;
  return { client, eqCalls, builder, rpc };
}

interface PaginatedExecution {
  table: string;
  selectedColumns: string;
  cursor?: string;
  limit: number;
  orders: Array<{ column: string; ascending: boolean }>;
}

function makePaginatedClient(rowsByTable: Record<string, Array<Record<string, unknown>>>) {
  const executions: PaginatedExecution[] = [];
  const from = vi.fn((table: string) => {
    let selectedColumns = '*';
    let cursor: string | undefined;
    let requestedLimit = 1_000;
    const filters: Array<[string, unknown]> = [];
    const orders: Array<{ column: string; ascending: boolean }> = [];
    const builder: Record<string, unknown> = {};

    builder.select = vi.fn((columns: string) => {
      selectedColumns = columns;
      return builder;
    });
    builder.eq = vi.fn((column: string, value: unknown) => {
      filters.push([column, value]);
      return builder;
    });
    builder.order = vi.fn((column: string, options?: { ascending?: boolean }) => {
      orders.push({ column, ascending: options?.ascending ?? true });
      return builder;
    });
    builder.gt = vi.fn((column: string, value: string) => {
      if (column === 'id') cursor = value;
      return builder;
    });
    builder.limit = vi.fn((count: number) => {
      requestedLimit = count;
      return builder;
    });
    builder.then = (
      onFulfilled: (result: FakeResult) => unknown,
      onRejected?: (reason: unknown) => unknown,
    ) => {
      const filtered = (rowsByTable[table] ?? [])
        .filter((row) => filters.every(([column, value]) => row[column] === value))
        .filter((row) => cursor === undefined || String(row.id) > cursor)
        .sort((left, right) => String(left.id).localeCompare(String(right.id)));
      executions.push({
        table,
        selectedColumns,
        ...(cursor ? { cursor } : {}),
        limit: requestedLimit,
        orders: [...orders],
      });
      return Promise.resolve({ data: filtered.slice(0, requestedLimit), error: null })
        .then(onFulfilled, onRejected);
    };

    return builder;
  });

  return {
    client: { from } as unknown as SupabaseClient,
    executions,
    from,
  };
}

function workspaceRows(count: number): Record<string, Array<Record<string, unknown>>> {
  const timestamp = '2026-07-15T00:00:00.000Z';
  const ids = Array.from({ length: count }, (_, index) => String(index + 1).padStart(6, '0'));
  return {
    marketing_projects: ids.map((id) => ({
      id: `project-${id}`, workspace_id: 'ws1', slug: `project-${id}`, name: `Project ${id}`,
      status: 'active', active_brief_revision_id: `brief-${id}`, created_at: timestamp, updated_at: timestamp,
    })),
    project_brief_revisions: ids.map((id, index) => ({
      id: `brief-${id}`, workspace_id: 'ws1', project_id: `project-${id}`, revision: index + 1,
      schema_version: '1.0.0', status: 'active', data: {}, field_sources: {},
      created_at: timestamp, updated_at: timestamp,
    })),
    project_artifacts: ids.map((id) => ({
      id: `artifact-${id}`, workspace_id: 'ws1', project_id: `project-${id}`, artifact_type: 'offerbook',
      title: `Artifact ${id}`, path: `artifact-${id}.md`, format: 'markdown', state: 'real',
      verification: 'confirmed', source: 'skill_run', content_hash: `hash-${id}`, skill_run_id: null,
      created_at: timestamp, updated_at: timestamp,
    })),
    skill_runs: ids.map((id) => ({
      id: `run-${id}`, workspace_id: 'ws1', project_id: `project-${id}`, skill_id: 'offerbook',
      skill_hash: `skill-${id}`, status: 'done', input_snapshot: {}, proposal_hash: `proposal-${id}`,
      proposal_revision: 1, error: null, created_at: timestamp, updated_at: timestamp,
    })),
    campaign_plan_revisions: ids.map((id, index) => ({
      id: `plan-${id}`, workspace_id: 'ws1', project_id: `project-${id}`, campaign_id: `campaign-${id}`,
      revision: index + 1, schema_version: '1.0.0', data: {}, created_at: timestamp, updated_at: timestamp,
    })),
    ads_weekly_panels: ids.map((id, index) => ({
      id: `panel-${id}`, workspace_id: 'ws1', project_id: `project-${id}`, campaign_id: `campaign-${id}`,
      week_start: '2026-07-14', revision: index + 1, schema_version: '1.0.0', status: 'draft',
      data: {}, created_at: timestamp, updated_at: timestamp,
    })),
  };
}

// ---------------------------------------------------------------------------
// Fixtures de linhas (snake_case) — o formato bruto que a RLS entrega
// ---------------------------------------------------------------------------

const PROJECT_ROW = {
  id: 'p1',
  workspace_id: 'ws1',
  slug: 'lendaria',
  name: 'Lendária',
  status: 'active' as const,
  active_brief_revision_id: null,
  created_at: '2026-07-09T00:00:00.000Z',
  updated_at: '2026-07-09T01:00:00.000Z',
};

describe('mappers snake_case -> camelCase (AC2)', () => {
  it('projeta null active_brief_revision_id para a sentinela vazia', () => {
    expect(rowToProject(PROJECT_ROW)).toEqual({
      id: 'p1',
      workspaceId: 'ws1',
      slug: 'lendaria',
      name: 'Lendária',
      status: 'active',
      activeBriefRevisionId: '',
      createdAt: '2026-07-09T00:00:00.000Z',
      updatedAt: '2026-07-09T01:00:00.000Z',
    });
  });

  it('mapeia revisão de briefing com fieldSources default', () => {
    const brief = rowToBriefRevision({
      id: 'b1',
      workspace_id: 'ws1',
      project_id: 'p1',
      revision: 3,
      schema_version: '1.0.0',
      status: 'active',
      data: { schemaVersion: '0.1.0', project: { slug: 'lendaria' } },
      field_sources: null as never,
      created_at: '2026-07-09T00:00:00.000Z',
      updated_at: '2026-07-09T00:00:00.000Z',
    });
    expect(brief.revision).toBe(3);
    expect(brief.workspaceId).toBe('ws1');
    expect(brief.projectId).toBe('p1');
    expect(brief.fieldSources).toEqual({});
  });

  it('omite campos opcionais ausentes do artefato', () => {
    const artifact = rowToArtifact({
      id: 'a1',
      workspace_id: 'ws1',
      project_id: 'p1',
      artifact_type: 'offerbook',
      title: 'Offerbook',
      path: null,
      format: 'markdown',
      state: 'real',
      verification: 'confirmed',
      source: 'skill_run',
      content: null,
      content_hash: null,
      skill_run_id: null,
      created_at: '2026-07-09T00:00:00.000Z',
      updated_at: '2026-07-09T00:00:00.000Z',
    });
    expect(artifact.path).toBe('');
    expect('hash' in artifact).toBe(false);
    expect('content' in artifact).toBe(false);
    expect('skillRunId' in artifact).toBe(false);
  });

  it('preserva hash e skillRunId quando presentes', () => {
    const artifact = rowToArtifact({
      id: 'a1',
      workspace_id: 'ws1',
      project_id: 'p1',
      artifact_type: 'offerbook',
      title: 'Offerbook',
      path: 'projetos/lendaria/offerbook.md',
      format: 'markdown',
      state: 'confirmed',
      verification: 'confirmed',
      source: 'skill_run',
      content: '# Offerbook',
      content_hash: 'sha256:abc',
      skill_run_id: 'run-1',
      created_at: '2026-07-09T00:00:00.000Z',
      updated_at: '2026-07-09T00:00:00.000Z',
    });
    expect(artifact.hash).toBe('sha256:abc');
    expect(artifact.skillRunId).toBe('run-1');
    expect(artifact.content).toBe('# Offerbook');
  });

  it('mapeia skill run omitindo proposal/hash/revisão/error nulos', () => {
    const run = rowToSkillRun({
      id: 'r1',
      workspace_id: 'ws1',
      project_id: 'p1',
      skill_id: 'offerbook',
      skill_hash: 'h1',
      status: 'running',
      input_snapshot: { a: 1 },
      proposal: null,
      proposal_hash: null,
      proposal_revision: null,
      error: null,
      created_at: '2026-07-09T00:00:00.000Z',
      updated_at: '2026-07-09T00:00:00.000Z',
    });
    expect(run.inputSnapshot).toEqual({ a: 1 });
    expect('proposal' in run).toBe(false);
    expect('proposalHash' in run).toBe(false);
    expect('proposalRevision' in run).toBe(false);
    expect('error' in run).toBe(false);
  });

  it('mapeia hash e revisão da proposta em revisão (STORY-8.W2.3)', () => {
    const run = rowToSkillRun({
      id: 'r2',
      workspace_id: 'ws1',
      project_id: 'p1',
      skill_id: 'offerbook',
      skill_hash: 'h1',
      status: 'needs_review',
      input_snapshot: {},
      proposal: { summary: 'ok' },
      proposal_hash: 'proposal-hash-abc',
      proposal_revision: 2,
      error: null,
      created_at: '2026-07-09T00:00:00.000Z',
      updated_at: '2026-07-09T00:00:00.000Z',
    });
    expect(run.proposalHash).toBe('proposal-hash-abc');
    expect(run.proposalRevision).toBe(2);
  });

  it('reconcilia a identidade do plano de campanha a partir das colunas da linha', () => {
    const data = { schemaVersion: '1.0.0', platform: 'meta', objective: 'sales', revision: 1 } as unknown as CampaignPlanRevision;
    const plan = rowToCampaignPlan({
      id: 'cp1',
      workspace_id: 'ws1',
      project_id: 'p1',
      campaign_id: 'c1',
      revision: 5,
      schema_version: '1.0.0',
      data,
      created_at: '2026-07-09T00:00:00.000Z',
      updated_at: '2026-07-09T00:00:00.000Z',
    });
    expect(plan.id).toBe('cp1');
    expect(plan.projectId).toBe('p1');
    expect(plan.campaignId).toBe('c1');
    // A coluna autoritativa vence o valor embutido no jsonb.
    expect(plan.revision).toBe(5);
  });

  it('reconcilia identidade e status do painel semanal a partir das colunas', () => {
    const data = { schemaVersion: '1.0.0', status: 'draft', metrics: [] } as unknown as WeeklyPanel;
    const panel = rowToWeeklyPanel({
      id: 'wp1',
      workspace_id: 'ws1',
      project_id: 'p1',
      campaign_id: 'c1',
      week_start: '2026-07-06',
      revision: 2,
      schema_version: '1.0.0',
      status: 'reading_ready',
      data,
      created_at: '2026-07-09T00:00:00.000Z',
      updated_at: '2026-07-09T00:00:00.000Z',
    });
    expect(panel.weekStart).toBe('2026-07-06');
    expect(panel.revision).toBe(2);
    expect(panel.status).toBe('reading_ready');
  });
});

describe('mappers camelCase -> snake_case (AC2)', () => {
  it('converte input de projeto com status default active', () => {
    expect(projectInsert({ workspaceId: 'ws1', slug: 'lendaria', name: 'Lendária' })).toEqual({
      workspace_id: 'ws1',
      slug: 'lendaria',
      name: 'Lendária',
      status: 'active',
    });
  });

  it('converte input de revisão de briefing', () => {
    const row = briefRevisionInsert({
      workspaceId: 'ws1',
      projectId: 'p1',
      revision: 2,
      status: 'draft',
      data: { schemaVersion: '0.1.0', project: { slug: 'lendaria' } },
    });
    expect(row).toMatchObject({
      workspace_id: 'ws1',
      project_id: 'p1',
      revision: 2,
      status: 'draft',
      field_sources: {},
    });
  });

  it('converte a decisão de revisão do skill run (proposta/hash/revisão) para colunas', () => {
    const patch = skillRunUpdate({
      status: 'done',
      proposalHash: 'proposal-hash-xyz',
      proposalRevision: 3,
    });
    expect(patch).toEqual({
      status: 'done',
      proposal_hash: 'proposal-hash-xyz',
      proposal_revision: 3,
    });
    // Campos ausentes não entram no patch (update parcial).
    expect(skillRunUpdate({ status: 'cancelled' })).toEqual({ status: 'cancelled' });
  });

  it('converte hash do artefato para a coluna content_hash', () => {
    const row = artifactUpsert({
      workspaceId: 'ws1',
      projectId: 'p1',
      artifactType: 'offerbook',
      title: 'Offerbook',
      format: 'markdown',
      state: 'real',
      verification: 'pending',
      source: 'skill_run',
      hash: 'sha256:abc',
    });
    expect(row.content_hash).toBe('sha256:abc');
    expect(row.path).toBeNull();
  });
});

describe('mapeamento de erros tipados', () => {
  it('23505 vira RevisionConflictError (AC3)', () => {
    const err = toRepositoryError({ code: '23505' }, 'project_brief_revisions');
    expect(err).toBeInstanceOf(RevisionConflictError);
    expect(err.code).toBe('conflict');
    expect(err.entity).toBe('project_brief_revisions');
  });

  it('42501 (RLS) vira RepositoryForbiddenError (AC4)', () => {
    const err = toRepositoryError({ code: '42501' }, 'marketing_projects');
    expect(err).toBeInstanceOf(RepositoryForbiddenError);
    expect(err.code).toBe('forbidden');
  });

  it('PGRST116 vira not_found', () => {
    const err = toRepositoryError({ code: 'PGRST116' }, 'marketing_projects');
    expect(err.code).toBe('not_found');
  });

  it('código desconhecido preserva a mensagem original', () => {
    const err = toRepositoryError({ code: 'XX000', message: 'boom' }, 'skill_runs');
    expect(err.code).toBe('unknown');
    expect(err.message).toBe('boom');
  });
});

describe('adapter Supabase', () => {
  it('hidrata o overview do workspace com número constante de consultas e projeções leves', async () => {
    const { client, builder } = makeClient({ data: [], error: null });
    const repo = createSupabaseProjectRepository(client) as ProjectRepository & {
      getWorkspaceOverview(workspaceId: string): Promise<unknown>;
    };

    await repo.getWorkspaceOverview('ws1');

    expect(client.from).toHaveBeenCalledTimes(6);
    expect(client.from).toHaveBeenNthCalledWith(1, 'marketing_projects');
    expect(client.from).toHaveBeenNthCalledWith(2, 'project_brief_revisions');
    expect(client.from).toHaveBeenNthCalledWith(3, 'project_artifacts');
    expect(client.from).toHaveBeenNthCalledWith(4, 'skill_runs');
    expect(client.from).toHaveBeenNthCalledWith(5, 'campaign_plan_revisions');
    expect(client.from).toHaveBeenNthCalledWith(6, 'ads_weekly_panels');

    const select = builder.select as ReturnType<typeof vi.fn>;
    const selectedColumns = select.mock.calls.map(([columns]) =>
      String(columns).split(',').map((column) => column.trim()));
    expect(selectedColumns[2]).not.toContain('content');
    expect(selectedColumns[3]).not.toContain('proposal');
  });

  it('pagina as seis projeções por cursor imutável e não perde linhas acima do limite PostgREST', async () => {
    const rows = workspaceRows(1_005);
    const { client, executions, from } = makePaginatedClient(rows);
    const repo = createSupabaseProjectRepository(client);

    const overview = await repo.getWorkspaceOverview('ws1');

    expect(overview.projects).toHaveLength(1_005);
    expect(overview.briefRevisions).toHaveLength(1_005);
    expect(overview.artifacts).toHaveLength(1_005);
    expect(overview.skillRuns).toHaveLength(1_005);
    expect(overview.campaignPlans).toHaveLength(1_005);
    expect(overview.weeklyPanels).toHaveLength(1_005);
    expect(new Set(overview.projects.map((project) => project.id)).size).toBe(1_005);
    expect(new Set(overview.briefRevisions.map((brief) => brief.id)).size).toBe(1_005);
    expect(new Set(overview.artifacts.map((artifact) => artifact.id)).size).toBe(1_005);
    expect(new Set(overview.skillRuns.map((run) => run.id)).size).toBe(1_005);
    expect(new Set(overview.campaignPlans.map((plan) => plan.id)).size).toBe(1_005);
    expect(new Set(overview.weeklyPanels.map((panel) => panel.id)).size).toBe(1_005);
    expect(from).toHaveBeenCalledTimes(12);
    for (const table of Object.keys(rows)) {
      const tableExecutions = executions.filter((execution) => execution.table === table);
      expect(tableExecutions).toHaveLength(2);
      expect(tableExecutions[0]).not.toHaveProperty('cursor');
      expect(tableExecutions[1].cursor).toBe(rows[table][999].id);
      expect(tableExecutions.every((execution) => execution.limit === 1_000)).toBe(true);
      expect(tableExecutions.every((execution) =>
        execution.orders.length === 1 && execution.orders[0].column === 'id')).toBe(true);
    }
  });

  it('carrega conteúdo, proposals e proveniência de recovery somente na projeção de detalhe', async () => {
    const { client, builder } = makeClient({ data: [], error: null });
    const repo = createSupabaseProjectRepository(client) as ProjectRepository & {
      getProjectDetail(workspaceId: string, projectId: string): Promise<unknown>;
    };

    await repo.getProjectDetail('ws1', 'p1');

    expect(client.from).toHaveBeenCalledTimes(3);
    expect(client.from).toHaveBeenNthCalledWith(1, 'project_artifacts');
    expect(client.from).toHaveBeenNthCalledWith(2, 'skill_runs');
    expect(client.from).toHaveBeenNthCalledWith(3, 'skill_run_jobs');
    const select = builder.select as ReturnType<typeof vi.fn>;
    const selectedColumns = select.mock.calls.map(([columns]) =>
      String(columns).split(',').map((column) => column.trim()));
    expect(selectedColumns[0]).toContain('content');
    expect(selectedColumns[1]).toContain('proposal');
    expect(selectedColumns[2]).toEqual(expect.arrayContaining(['attempt', 'attempts']));
  });

  it('liga o journal backend-only ao skill run pelo jobId sem cruzar workspace/projeto', async () => {
    const timestamp = '2026-07-15T12:00:00.000Z';
    const attempts = [{
      attempt: 1,
      status: 'failed',
      reason: 'runner_failed',
      startedAt: '2026-07-15T11:59:00.000Z',
      endedAt: timestamp,
    }];
    const { client, executions } = makePaginatedClient({
      project_artifacts: [],
      skill_runs: [{
        id: 'run-1', workspace_id: 'ws1', project_id: 'p1', skill_id: 'offerbook',
        skill_hash: 'hash', status: 'failed', input_snapshot: { jobId: 'job-1' }, proposal: null,
        proposal_hash: null, proposal_revision: null, error: 'runner_failed',
        created_at: timestamp, updated_at: timestamp,
      }],
      skill_run_jobs: [
        { id: 'job-1', workspace_id: 'ws1', project_id: 'p1', status: 'failed', attempt: 1, attempts, updated_at: timestamp },
        { id: 'job-foreign', workspace_id: 'ws2', project_id: 'p1', status: 'failed', attempt: 1, attempts, updated_at: timestamp },
        { id: 'job-other-project', workspace_id: 'ws1', project_id: 'p2', status: 'failed', attempt: 1, attempts, updated_at: timestamp },
      ],
    });
    const repo = createSupabaseProjectRepository(client);

    const detail = await repo.getProjectDetail('ws1', 'p1');

    expect(detail.skillRuns).toHaveLength(1);
    expect(detail.skillRuns[0]?.recovery).toEqual({
      jobId: 'job-1', status: 'failed', attempt: 1, attempts, updatedAt: timestamp,
    });
    expect(executions.filter((execution) => execution.table === 'skill_run_jobs')).toHaveLength(1);
  });

  it('createBriefRevision converte conflito de revisão em RevisionConflictError (AC3)', async () => {
    const { client } = makeClient({ data: null, error: { code: '23505' } });
    const repo = createSupabaseProjectRepository(client);

    await expect(
      repo.createBriefRevision({
        workspaceId: 'ws1',
        projectId: 'p1',
        revision: 2,
        status: 'active',
        data: { schemaVersion: '0.1.0', project: { slug: 'lendaria' } },
      }),
    ).rejects.toBeInstanceOf(RevisionConflictError);
  });

  it('toda query de projeto carrega o filtro workspace_id (AC4)', async () => {
    const { client, eqCalls } = makeClient({ data: [PROJECT_ROW], error: null });
    const repo = createSupabaseProjectRepository(client);

    const projects = await repo.listProjects('ws1');

    expect(projects).toHaveLength(1);
    expect(eqCalls).toContainEqual(['workspace_id', 'ws1']);
  });

  it('getProject retorna null quando a RLS não expõe a linha', async () => {
    const { client } = makeClient({ data: null, error: null });
    const repo = createSupabaseProjectRepository(client);
    expect(await repo.getProject('ws1', 'missing')).toBeNull();
  });

  it('updateSkillRun propaga a negação da RLS como RepositoryForbiddenError', async () => {
    const { client } = makeClient({ data: null, error: { code: '42501' } });
    const repo = createSupabaseProjectRepository(client);
    await expect(repo.updateSkillRun('ws1', 'r1', { status: 'done' })).rejects.toBeInstanceOf(
      RepositoryForbiddenError,
    );
  });

  it('edita proposta via RPC CAS, sem UPDATE direto dos campos sensíveis', async () => {
    const runRow = {
      id: 'r1',
      workspace_id: 'ws1',
      project_id: 'p1',
      skill_id: 'offerbook',
      skill_hash: 'skill-hash',
      status: 'needs_review' as const,
      input_snapshot: {},
      proposal: { artifacts: [] },
      proposal_hash: 'a'.repeat(64),
      proposal_revision: 2,
      error: null,
      created_at: '2026-07-09T00:00:00.000Z',
      updated_at: '2026-07-09T01:00:00.000Z',
    };
    const { client, builder, rpc } = makeClient({ data: runRow, error: null });
    const repo = createSupabaseProjectRepository(client);
    const proposal = { artifacts: [{ path: 'offerbook.md', content: 'editado' }] };

    const run = await repo.updateSkillRun('ws1', 'r1', {
      proposal,
      proposalHash: 'b'.repeat(64),
      proposalRevision: 2,
      expectedProposalRevision: 1,
    });

    expect(run.status).toBe('needs_review');
    expect(rpc).toHaveBeenCalledWith('review_skill_run_proposal', {
      p_workspace_id: 'ws1',
      p_skill_run_id: 'r1',
      p_expected_revision: 1,
      p_proposal: proposal,
      p_proposal_hash: 'b'.repeat(64),
    });
    expect(builder.update).not.toHaveBeenCalled();
  });

  it('supersede checkpoint de elicitação pela RPC tenant-safe', async () => {
    const runRow = {
      id: 'parent-run', workspace_id: 'ws1', project_id: 'p1', skill_id: 'offerbook', skill_hash: 'hash',
      status: 'cancelled' as const, input_snapshot: {}, proposal: null, proposal_hash: null, proposal_revision: 1,
      error: 'Continuação registrada no run continuation-run.', created_at: '2026-07-09T00:00:00.000Z', updated_at: '2026-07-09T01:00:00.000Z',
    };
    const { client, rpc } = makeClient({ data: runRow, error: null });
    const repo = createSupabaseProjectRepository(client);
    const result = await repo.supersedeSkillRun('ws1', 'parent-run', 'continuation-run');
    expect(result.status).toBe('cancelled');
    expect(rpc).toHaveBeenCalledWith('supersede_skill_run_checkpoint', {
      p_workspace_id: 'ws1', p_parent_run_id: 'parent-run', p_continuation_run_id: 'continuation-run',
    });
  });

  it('listCampaignPlanRevisionsForProject filtra por workspace_id + project_id, sem exigir campaignId (AC5)', async () => {
    const campaignPlanRow = {
      id: 'cp1',
      workspace_id: 'ws1',
      project_id: 'p1',
      campaign_id: 'c1',
      revision: 1,
      schema_version: '1.0.0',
      data: { schemaVersion: '1.0.0', platform: 'meta', objective: 'sales', revision: 1 },
      created_at: '2026-07-09T00:00:00.000Z',
      updated_at: '2026-07-09T00:00:00.000Z',
    };
    const { client, eqCalls } = makeClient({ data: [campaignPlanRow], error: null });
    const repo = createSupabaseProjectRepository(client);

    const plans = await repo.listCampaignPlanRevisionsForProject('ws1', 'p1');

    expect(plans).toHaveLength(1);
    expect(plans[0]).toMatchObject({ id: 'cp1', projectId: 'p1', campaignId: 'c1' });
    expect(eqCalls).toContainEqual(['workspace_id', 'ws1']);
    expect(eqCalls).toContainEqual(['project_id', 'p1']);
  });

  it('listWeeklyPanelsForProject filtra por workspace_id + project_id, sem exigir campaignId (AC5)', async () => {
    const weeklyPanelRow = {
      id: 'wp1',
      workspace_id: 'ws1',
      project_id: 'p1',
      campaign_id: 'c1',
      week_start: '2026-07-06',
      revision: 1,
      schema_version: '1.0.0',
      status: 'draft',
      data: { schemaVersion: '1.0.0', status: 'draft', metrics: [] },
      created_at: '2026-07-09T00:00:00.000Z',
      updated_at: '2026-07-09T00:00:00.000Z',
    };
    const { client, eqCalls } = makeClient({ data: [weeklyPanelRow], error: null });
    const repo = createSupabaseProjectRepository(client);

    const panels = await repo.listWeeklyPanelsForProject('ws1', 'p1');

    expect(panels).toHaveLength(1);
    expect(panels[0]).toMatchObject({ id: 'wp1', projectId: 'p1', campaignId: 'c1', weekStart: '2026-07-06' });
    expect(eqCalls).toContainEqual(['workspace_id', 'ws1']);
    expect(eqCalls).toContainEqual(['project_id', 'p1']);
  });
});
