/// <reference types="node" />

import { describe, expect, it } from 'vitest';
import { createSupabaseProjectRepository } from '@/lib/project-repository';
import { createControlledWorkspaceClient } from '../../scripts/workspace-hydration-benchmark';

const WORKSPACE_ID = '00000000-0000-0000-0000-000000000018';

describe('workspace hydration — controlled repository integration smoke', () => {
  it('executa seis projeções leves e três detalhadas somente ao abrir o projeto', async () => {
    const fixture = createControlledWorkspaceClient(10);
    const repository = createSupabaseProjectRepository(fixture.client);

    const overview = await repository.getWorkspaceOverview(WORKSPACE_ID);

    expect(fixture.executions).toHaveLength(6);
    expect(overview.projects).toHaveLength(10);
    expect(overview.artifacts).toHaveLength(10);
    expect(overview.skillRuns).toHaveLength(10);
    expect(overview.artifacts.every((artifact) => !('content' in artifact))).toBe(true);
    expect(overview.skillRuns.every((run) => !('proposal' in run))).toBe(true);
    const overviewArtifact = fixture.executions.find((execution) => execution.table === 'project_artifacts');
    const overviewRun = fixture.executions.find((execution) => execution.table === 'skill_runs');
    expect(overviewArtifact?.selectedColumns).not.toContain('content');
    expect(overviewRun?.selectedColumns).not.toContain('proposal');

    fixture.resetExecutions();
    const detail = await repository.getProjectDetail(WORKSPACE_ID, 'project-000001');

    expect(fixture.executions).toHaveLength(3);
    expect(fixture.executions.map((execution) => execution.table)).toEqual([
      'project_artifacts', 'skill_runs', 'skill_run_jobs',
    ]);
    expect(detail.artifacts[0]?.content).toHaveLength(4_096);
    expect(detail.skillRuns[0]?.proposal).toMatchObject({ content: expect.any(String) });
    expect(detail.skillRuns[0]?.recovery).toMatchObject({ jobId: 'job-000001', status: 'succeeded', attempt: 1 });
  });
});
