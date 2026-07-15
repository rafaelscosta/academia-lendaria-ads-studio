import { performance } from 'node:perf_hooks';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  createSupabaseProjectRepository,
  type ProjectRepository,
  type ProjectWorkspaceOverview,
} from '../src/lib/project-repository.ts';

const WORKSPACE_ID = '00000000-0000-0000-0000-000000000018';
const TIMESTAMP = '2026-07-15T00:00:00.000Z';

export interface ControlledQueryExecution {
  table: string;
  selectedColumns: string[];
  filters: Array<[string, unknown]>;
  cursor?: string;
  limit: number;
}

export interface ControlledWorkspaceClient {
  client: SupabaseClient;
  executions: ControlledQueryExecution[];
  resetExecutions(): void;
}

function repeatToBytes(seed: string, targetBytes: number): string {
  return seed.repeat(Math.ceil(targetBytes / seed.length)).slice(0, targetBytes);
}

function syntheticTables(projectCount: number): Record<string, Array<Record<string, unknown>>> {
  const ids = Array.from({ length: projectCount }, (_, index) => String(index + 1).padStart(6, '0'));
  return {
    marketing_projects: ids.map((id) => ({
      id: `project-${id}`, workspace_id: WORKSPACE_ID, slug: `project-${id}`, name: `Project ${id}`,
      status: 'active', active_brief_revision_id: `brief-${id}`, created_at: TIMESTAMP, updated_at: TIMESTAMP,
    })),
    project_brief_revisions: ids.map((id, index) => ({
      id: `brief-${id}`, workspace_id: WORKSPACE_ID, project_id: `project-${id}`, revision: index + 1,
      schema_version: '1.0.0', status: 'active',
      data: { summary: repeatToBytes('brief-', 512) }, field_sources: {},
      created_at: TIMESTAMP, updated_at: TIMESTAMP,
    })),
    project_artifacts: ids.map((id) => ({
      id: `artifact-${id}`, workspace_id: WORKSPACE_ID, project_id: `project-${id}`,
      artifact_type: 'offerbook', title: `Artifact ${id}`, path: `artifact-${id}.md`, format: 'markdown',
      state: 'real', verification: 'confirmed', source: 'skill_run',
      content: repeatToBytes('artifact-', 4_096), content_hash: `hash-${id}`, skill_run_id: `run-${id}`,
      created_at: TIMESTAMP, updated_at: TIMESTAMP,
    })),
    skill_runs: ids.map((id) => ({
      id: `run-${id}`, workspace_id: WORKSPACE_ID, project_id: `project-${id}`, skill_id: 'offerbook',
      skill_hash: `skill-${id}`, status: 'done', input_snapshot: { jobId: `job-${id}` },
      proposal: { content: repeatToBytes('proposal-', 8_192) }, proposal_hash: `proposal-${id}`,
      proposal_revision: 1, error: null, created_at: TIMESTAMP, updated_at: TIMESTAMP,
    })),
    skill_run_jobs: ids.map((id) => ({
      id: `job-${id}`, workspace_id: WORKSPACE_ID, project_id: `project-${id}`,
      status: 'succeeded', attempt: 1,
      attempts: [{ attempt: 1, status: 'succeeded', startedAt: TIMESTAMP, endedAt: TIMESTAMP }],
      updated_at: TIMESTAMP,
    })),
    campaign_plan_revisions: ids.map((id, index) => ({
      id: `plan-${id}`, workspace_id: WORKSPACE_ID, project_id: `project-${id}`,
      campaign_id: `campaign-${id}`, revision: index + 1, schema_version: '1.0.0', data: {},
      created_at: TIMESTAMP, updated_at: TIMESTAMP,
    })),
    ads_weekly_panels: ids.map((id, index) => ({
      id: `panel-${id}`, workspace_id: WORKSPACE_ID, project_id: `project-${id}`,
      campaign_id: `campaign-${id}`, week_start: '2026-07-14', revision: index + 1,
      schema_version: '1.0.0', status: 'draft', data: {}, created_at: TIMESTAMP, updated_at: TIMESTAMP,
    })),
  };
}

function compare(left: unknown, right: unknown): number {
  return String(left).localeCompare(String(right), 'en');
}

export function createControlledWorkspaceClient(projectCount: number): ControlledWorkspaceClient {
  const tables = syntheticTables(projectCount);
  const executions: ControlledQueryExecution[] = [];
  const from = (table: string) => {
    let selectedColumns = ['*'];
    let cursor: string | undefined;
    let requestedLimit = 1_000;
    const filters: Array<[string, unknown]> = [];
    const orders: Array<{ column: string; ascending: boolean }> = [];
    const builder: Record<string, unknown> = {};

    builder.select = (columns: string) => {
      selectedColumns = columns.split(',').map((column) => column.trim());
      return builder;
    };
    builder.eq = (column: string, value: unknown) => {
      filters.push([column, value]);
      return builder;
    };
    builder.order = (column: string, options?: { ascending?: boolean }) => {
      orders.push({ column, ascending: options?.ascending ?? true });
      return builder;
    };
    builder.gt = (column: string, value: string) => {
      if (column === 'id') cursor = value;
      return builder;
    };
    builder.limit = (count: number) => {
      requestedLimit = count;
      return builder;
    };
    builder.then = (
      onFulfilled: (result: { data: unknown; error: null }) => unknown,
      onRejected?: (reason: unknown) => unknown,
    ) => {
      let rows = (tables[table] ?? []).filter((row) =>
        filters.every(([column, value]) => row[column] === value));
      rows = rows.filter((row) => cursor === undefined || String(row.id) > cursor);
      rows = [...rows].sort((left, right) => {
        for (const order of orders) {
          const result = compare(left[order.column], right[order.column]);
          if (result !== 0) return order.ascending ? result : -result;
        }
        return 0;
      });
      const page = rows.slice(0, requestedLimit).map((row) =>
        selectedColumns[0] === '*'
          ? { ...row }
          : Object.fromEntries(selectedColumns.map((column) => [column, row[column]])));
      executions.push({
        table,
        selectedColumns: [...selectedColumns],
        filters: [...filters],
        ...(cursor ? { cursor } : {}),
        limit: requestedLimit,
      });
      return Promise.resolve({ data: page, error: null }).then(onFulfilled, onRejected);
    };
    return builder;
  };

  return {
    client: { from } as unknown as SupabaseClient,
    executions,
    resetExecutions: () => { executions.splice(0, executions.length); },
  };
}

async function legacyHydrate(repository: ProjectRepository): Promise<ProjectWorkspaceOverview> {
  const projects = await repository.listProjectSummaries(WORKSPACE_ID);
  const children = await Promise.all(projects.map(async (project) => {
    const [briefRevisions, artifacts, skillRuns, campaignPlans, weeklyPanels] = await Promise.all([
      repository.listBriefRevisions(WORKSPACE_ID, project.id),
      repository.listArtifacts(WORKSPACE_ID, project.id),
      repository.listSkillRuns(WORKSPACE_ID, project.id),
      repository.listCampaignPlanRevisionsForProject(WORKSPACE_ID, project.id),
      repository.listWeeklyPanelsForProject(WORKSPACE_ID, project.id),
    ]);
    return { briefRevisions, artifacts, skillRuns, campaignPlans, weeklyPanels };
  }));
  return {
    projects,
    briefRevisions: children.flatMap((child) => child.briefRevisions),
    artifacts: children.flatMap((child) => child.artifacts),
    skillRuns: children.flatMap((child) => child.skillRuns),
    campaignPlans: children.flatMap((child) => child.campaignPlans),
    weeklyPanels: children.flatMap((child) => child.weeklyPanels),
  };
}

function jsonBytes(value: unknown): number {
  return Buffer.byteLength(JSON.stringify(value), 'utf8');
}

async function measure<T>(operation: () => Promise<T>): Promise<{ value: T; durationMs: number }> {
  const startedAt = performance.now();
  const value = await operation();
  return { value, durationMs: Number((performance.now() - startedAt).toFixed(3)) };
}

export async function runWorkspaceHydrationBenchmark(projectCount: number) {
  const beforeFixture = createControlledWorkspaceClient(projectCount);
  const beforeRepository = createSupabaseProjectRepository(beforeFixture.client);
  const before = await measure(() => legacyHydrate(beforeRepository));

  const afterFixture = createControlledWorkspaceClient(projectCount);
  const afterRepository = createSupabaseProjectRepository(afterFixture.client);
  const after = await measure(() => afterRepository.getWorkspaceOverview(WORKSPACE_ID));
  const afterOverviewRequests = afterFixture.executions.length;
  afterFixture.resetExecutions();
  const detail = await measure(() => afterRepository.getProjectDetail(WORKSPACE_ID, 'project-000001'));
  const detailRequests = afterFixture.executions.length;

  return {
    projects: projectCount,
    before: {
      logicalQueries: 1 + (5 * projectCount),
      requests: beforeFixture.executions.length,
      bytes: jsonBytes(before.value),
      durationMs: before.durationMs,
    },
    afterOverview: {
      logicalQueries: 6,
      requests: afterOverviewRequests,
      bytes: jsonBytes(after.value),
      durationMs: after.durationMs,
    },
    onDemandDetail: {
      logicalQueries: 3,
      requests: detailRequests,
      bytes: jsonBytes(detail.value),
      durationMs: detail.durationMs,
    },
  };
}

export function parseBenchmarkSizes(raw = '1,10,50,250,1005'): number[] {
  const sizes = String(raw).split(',').map((value) => Number(value));
  if (sizes.some((value) => !Number.isSafeInteger(value) || value <= 0 || value > 5_000)) {
    throw new Error('Use --sizes com inteiros entre 1 e 5000, separados por vírgula.');
  }
  return sizes;
}
