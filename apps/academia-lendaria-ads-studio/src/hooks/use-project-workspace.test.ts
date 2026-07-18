/// <reference types="node" />

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  RevisionConflictError,
  type ProjectDetailProjection,
  type ProjectRepository,
} from '@/lib/project-repository';
import {
  PROJECT_BRIEF_SCHEMA_VERSION,
  getPath,
  validateLegacyBrief,
  type CampaignPlanRevision,
  type MarketingProject,
  type ProjectArtifact,
  type ProjectBriefData,
  type ProjectBriefImport,
  type ProjectBriefRevision,
  type SkillRun,
  type WeeklyPanel,
} from '@/lib/project-domain';
import { activeBriefFor, createProjectStore } from '@/stores/project-store';
import { adaptPrivateProjectBriefInput } from '@/lib/private-project-brief-adapter';
import {
  AUTOSAVE_DEBOUNCE_MS,
  createProjectWorkspaceController,
  reconcileProjectRecoveryDetail,
  type ProjectWorkspaceController,
} from '@/hooks/use-project-workspace';
import type { ProvisionProjectInput, ProvisionProjectResult } from '@/lib/project-provisioning';

/**
 * Repository fake em memória — implementa a interface completa para permitir
 * duas instâncias de controller (duas "sessões") apontarem para o MESMO
 * banco fake e provarem round-trip (AC5) e conflito de revisão (AC3).
 */
function createFakeRepository(): ProjectRepository {
  let seq = 0;
  const nextId = (prefix: string) => `${prefix}-${++seq}`;
  const now = () => '2026-07-09T12:00:00.000Z';

  const projects: MarketingProject[] = [];
  const briefRevisions: ProjectBriefRevision[] = [];
  const artifacts: ProjectArtifact[] = [];
  const skillRuns: SkillRun[] = [];
  const campaignPlans: CampaignPlanRevision[] = [];
  const weeklyPanels: WeeklyPanel[] = [];

  return {
    async listProjects(workspaceId) {
      return projects.filter((p) => p.workspaceId === workspaceId);
    },
    async listProjectSummaries(workspaceId) {
      return projects.filter((p) => p.workspaceId === workspaceId);
    },
    async getWorkspaceOverview(workspaceId) {
      const workspaceProjects = projects.filter((project) => project.workspaceId === workspaceId);
      const projectIds = new Set(workspaceProjects.map((project) => project.id));
      return {
        projects: workspaceProjects,
        briefRevisions: briefRevisions.filter((revision) => projectIds.has(revision.projectId)),
        artifacts: artifacts.filter((artifact) => projectIds.has(artifact.projectId)).map((artifact) => {
          const summary = { ...artifact };
          delete summary.content;
          return summary;
        }),
        skillRuns: skillRuns.filter((run) => projectIds.has(run.projectId)).map((run) => {
          const summary = { ...run };
          delete summary.proposal;
          return summary;
        }),
        campaignPlans: campaignPlans.filter((plan) => projectIds.has(plan.projectId)),
        weeklyPanels: weeklyPanels.filter((panel) => projectIds.has(panel.projectId)),
      };
    },
    async getProjectDetail(workspaceId, projectId) {
      const belongsToWorkspace = projects.some((project) => project.id === projectId && project.workspaceId === workspaceId);
      if (!belongsToWorkspace) return { artifacts: [], skillRuns: [] };
      return {
        artifacts: artifacts.filter((artifact) => artifact.projectId === projectId),
        skillRuns: skillRuns.filter((run) => run.projectId === projectId),
      };
    },
    async getProject(workspaceId, id) {
      return projects.find((p) => p.workspaceId === workspaceId && p.id === id) ?? null;
    },
    async getProjectBySlug(workspaceId, slug) {
      return projects.find((p) => p.workspaceId === workspaceId && p.slug === slug) ?? null;
    },
    async createProject(input) {
      const project: MarketingProject = {
        id: nextId('project'),
        workspaceId: input.workspaceId,
        slug: input.slug,
        name: input.name,
        status: input.status ?? 'active',
        activeBriefRevisionId: '',
        createdAt: now(),
        updatedAt: now(),
      };
      projects.push(project);
      return project;
    },
    async updateProject(workspaceId, id, patch) {
      const index = projects.findIndex((p) => p.workspaceId === workspaceId && p.id === id);
      if (index === -1) throw new Error(`Projeto não encontrado: ${id}`);
      const current = projects[index]!;
      const updated: MarketingProject = {
        ...current,
        ...(patch.name !== undefined ? { name: patch.name } : {}),
        ...(patch.status !== undefined ? { status: patch.status } : {}),
        ...(patch.activeBriefRevisionId !== undefined
          ? { activeBriefRevisionId: patch.activeBriefRevisionId ?? '' }
          : {}),
        updatedAt: now(),
      };
      projects[index] = updated;
      return updated;
    },
    async listBriefRevisions(workspaceId, projectId) {
      return briefRevisions
        .filter((r) => r.workspaceId === workspaceId && r.projectId === projectId)
        .sort((a, b) => b.revision - a.revision);
    },
    async getActiveBrief(workspaceId, projectId) {
      return (
        briefRevisions.find(
          (r) => r.workspaceId === workspaceId && r.projectId === projectId && r.status === 'active',
        ) ?? null
      );
    },
    async createBriefRevision(input) {
      const collides = briefRevisions.some(
        (r) => r.workspaceId === input.workspaceId && r.projectId === input.projectId && r.revision === input.revision,
      );
      if (collides) throw new RevisionConflictError('project_brief_revisions');
      // Simula a exclusividade de "1 revisão ativa por projeto" que o schema
      // real garante no backend (fora do escopo desta story).
      if (input.status === 'active') {
        for (const revision of briefRevisions) {
          if (revision.workspaceId === input.workspaceId && revision.projectId === input.projectId && revision.status === 'active') {
            revision.status = 'superseded';
          }
        }
      }
      const row: ProjectBriefRevision = {
        schemaVersion: PROJECT_BRIEF_SCHEMA_VERSION,
        id: nextId('brief'),
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        revision: input.revision,
        status: input.status,
        createdAt: now(),
        updatedAt: now(),
        data: input.data,
        fieldSources: input.fieldSources ?? {},
      };
      briefRevisions.push(row);
      return row;
    },
    async listArtifacts(workspaceId, projectId) {
      return artifacts.filter((a) => a.workspaceId === workspaceId && a.projectId === projectId);
    },
    async upsertArtifact(input) {
      const row: ProjectArtifact = {
        id: input.id ?? nextId('artifact'),
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        artifactType: input.artifactType,
        title: input.title,
        path: input.path ?? '',
        format: input.format,
        state: input.state,
        verification: input.verification,
        source: input.source,
        ...(input.content !== undefined ? { content: input.content } : {}),
        ...(input.hash !== undefined ? { hash: input.hash } : {}),
        ...(input.skillRunId !== undefined ? { skillRunId: input.skillRunId } : {}),
        createdAt: now(),
        updatedAt: now(),
      };
      const index = artifacts.findIndex((a) => a.id === row.id);
      if (index === -1) artifacts.push(row);
      else artifacts[index] = row;
      return row;
    },
    async listSkillRuns(workspaceId, projectId) {
      return skillRuns.filter((r) => r.workspaceId === workspaceId && r.projectId === projectId);
    },
    async createSkillRun(input) {
      const row: SkillRun = {
        id: nextId('run'),
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        skillId: input.skillId,
        status: input.status,
        skillHash: input.skillHash,
        inputSnapshot: input.inputSnapshot ?? {},
        createdAt: now(),
        updatedAt: now(),
      };
      skillRuns.push(row);
      return row;
    },
    async updateSkillRun(workspaceId, id, patch) {
      const index = skillRuns.findIndex((r) => r.workspaceId === workspaceId && r.id === id);
      if (index === -1) throw new Error(`Skill run não encontrado: ${id}`);
      const updated = { ...skillRuns[index]!, ...patch, updatedAt: now() } as SkillRun;
      skillRuns[index] = updated;
      return updated;
    },
    async supersedeSkillRun(workspaceId, parentRunId, continuationRunId) {
      const parentIndex = skillRuns.findIndex((run) => run.workspaceId === workspaceId && run.id === parentRunId);
      const continuation = skillRuns.find((run) => run.workspaceId === workspaceId && run.id === continuationRunId);
      if (parentIndex === -1 || !continuation) throw new Error('Continuação inválida.');
      const updated: SkillRun = {
        ...skillRuns[parentIndex]!,
        status: 'cancelled',
        error: `Continuação registrada no run ${continuationRunId}.`,
        updatedAt: now(),
      };
      skillRuns[parentIndex] = updated;
      return updated;
    },
    async listCampaignPlanRevisions(workspaceId, campaignId) {
      return campaignPlans
        .filter((p) => p.campaignId === campaignId && projects.some((proj) => proj.id === p.projectId && proj.workspaceId === workspaceId))
        .sort((a, b) => b.revision - a.revision);
    },
    async getLatestCampaignPlan(workspaceId, campaignId) {
      const matches = campaignPlans
        .filter((p) => p.campaignId === campaignId && projects.some((proj) => proj.id === p.projectId && proj.workspaceId === workspaceId))
        .sort((a, b) => b.revision - a.revision);
      return matches[0] ?? null;
    },
    async createCampaignPlanRevision(input) {
      const row: CampaignPlanRevision = { ...input.data, id: nextId('campaign-plan'), projectId: input.projectId, campaignId: input.campaignId, revision: input.revision };
      campaignPlans.push(row);
      return row;
    },
    async listCampaignPlanRevisionsForProject(workspaceId, projectId) {
      return campaignPlans
        .filter((p) => p.projectId === projectId && projects.some((proj) => proj.id === projectId && proj.workspaceId === workspaceId))
        .sort((a, b) => b.revision - a.revision);
    },
    async listWeeklyPanels(workspaceId, campaignId) {
      return weeklyPanels
        .filter((p) => p.campaignId === campaignId && projects.some((proj) => proj.id === p.projectId && proj.workspaceId === workspaceId))
        .sort((a, b) => (a.weekStart < b.weekStart ? 1 : a.weekStart > b.weekStart ? -1 : b.revision - a.revision));
    },
    async getLatestWeeklyPanel(workspaceId, campaignId, weekStart) {
      const matches = weeklyPanels
        .filter(
          (p) =>
            p.campaignId === campaignId &&
            p.weekStart === weekStart &&
            projects.some((proj) => proj.id === p.projectId && proj.workspaceId === workspaceId),
        )
        .sort((a, b) => b.revision - a.revision);
      return matches[0] ?? null;
    },
    async createWeeklyPanelRevision(input) {
      const row: WeeklyPanel = {
        ...input.data,
        id: nextId('weekly-panel'),
        projectId: input.projectId,
        campaignId: input.campaignId,
        weekStart: input.weekStart,
        revision: input.revision,
        status: input.status,
      };
      weeklyPanels.push(row);
      return row;
    },
    async listWeeklyPanelsForProject(workspaceId, projectId) {
      return weeklyPanels
        .filter((p) => p.projectId === projectId && projects.some((proj) => proj.id === projectId && proj.workspaceId === workspaceId))
        .sort((a, b) => (a.weekStart < b.weekStart ? 1 : a.weekStart > b.weekStart ? -1 : b.revision - a.revision));
    },
  };
}

const WORKSPACE_ID = 'ws-1';

function locatePilotBrief(startDirectory = process.cwd()): string {
  let current = resolve(startDirectory);
  while (true) {
    const candidate = join(current, 'data/pilots/academia-lendaria-project-brief.json');
    if (existsSync(candidate)) return candidate;
    const parent = dirname(current);
    if (parent === current) throw new Error('Pacote piloto não encontrado a partir do diretório do teste.');
    current = parent;
  }
}

const PILOT_BRIEF_PATH = locatePilotBrief();

describe('use-project-workspace — hidratação e criação', () => {
  it('rejeita snapshot de recovery estrangeiro, duplicado ou capaz de reviver terminal', () => {
    const terminal: SkillRun = {
      id: 'run-1', workspaceId: WORKSPACE_ID, projectId: 'project-1', skillId: 'offerbook',
      status: 'done', skillHash: 'hash', inputSnapshot: { jobId: 'job-1' },
      createdAt: '2026-07-09T12:00:00.000Z', updatedAt: '2026-07-09T12:05:00.000Z',
    };
    const olderRunning = {
      ...terminal, status: 'running' as const, updatedAt: '2026-07-09T12:04:00.000Z',
    };
    expect(() => reconcileProjectRecoveryDetail({
      workspaceId: WORKSPACE_ID, projectId: 'project-1', currentArtifacts: [], currentRuns: [terminal],
      detail: { artifacts: [], skillRuns: [olderRunning] },
    })).toThrow(/terminal|antigo/i);

    expect(() => reconcileProjectRecoveryDetail({
      workspaceId: WORKSPACE_ID, projectId: 'project-1', currentArtifacts: [], currentRuns: [],
      detail: { artifacts: [], skillRuns: [{ ...olderRunning, workspaceId: 'ws-foreign' }] },
    })).toThrow(/workspace|vínculo/i);

    expect(() => reconcileProjectRecoveryDetail({
      workspaceId: WORKSPACE_ID, projectId: 'project-1', currentArtifacts: [], currentRuns: [],
      detail: { artifacts: [], skillRuns: [olderRunning, { ...olderRunning, id: 'run-2' }] },
    })).toThrow(/jobId duplicado/i);
  });

  it('aceita terminal autoritativo mais novo e remove projeções antigas do mesmo projeto', () => {
    const running: SkillRun = {
      id: 'run-1', workspaceId: WORKSPACE_ID, projectId: 'project-1', skillId: 'offerbook',
      status: 'running', skillHash: 'pending', inputSnapshot: { jobId: 'job-1' },
      createdAt: '2026-07-09T12:00:00.000Z', updatedAt: '2026-07-09T12:04:00.000Z',
    };
    const terminal = { ...running, status: 'done' as const, skillHash: 'hash', updatedAt: '2026-07-09T12:05:00.000Z' };
    const reconciled = reconcileProjectRecoveryDetail({
      workspaceId: WORKSPACE_ID, projectId: 'project-1', currentArtifacts: [], currentRuns: [running],
      detail: { artifacts: [], skillRuns: [terminal] },
    });
    expect(reconciled.skillRuns).toEqual([terminal]);
  });

  it.each(['done', 'cancelled'] as const)(
    'aceita decisão humana autoritativa needs_review -> %s somente na mesma tentativa e preserva proposta/artefato',
    (status) => {
      const runtime = {
        jobId: 'job-1', status: 'succeeded' as const, attempt: 1,
        attempts: [{ attempt: 1, status: 'succeeded' as const, startedAt: '2026-07-09T12:00:00.000Z', endedAt: '2026-07-09T12:05:00.000Z' }],
        updatedAt: '2026-07-09T12:05:00.000Z',
      };
      const current = {
        id: 'run-1', workspaceId: WORKSPACE_ID, projectId: 'project-1', skillId: 'offerbook',
        status: 'needs_review' as const, skillHash: 'hash', inputSnapshot: { jobId: 'job-1' },
        proposal: { artifact: 'approved' }, proposalHash: 'proposal-hash', proposalRevision: 2,
        recovery: runtime,
        createdAt: '2026-07-09T12:00:00.000Z', updatedAt: '2026-07-09T12:05:00.000Z',
      } as SkillRun;
      const incoming = { ...current, status, updatedAt: '2026-07-09T12:06:00.000Z' };
      const artifact: ProjectArtifact = {
        id: 'artifact-1', workspaceId: WORKSPACE_ID, projectId: 'project-1',
        artifactType: 'offerbook', title: 'Offerbook', path: 'offerbook.md', format: 'markdown',
        state: 'confirmed', verification: 'confirmed', source: 'skill_run', skillRunId: 'run-1',
        hash: 'artifact-hash', createdAt: '2026-07-09T12:05:00.000Z', updatedAt: '2026-07-09T12:05:00.000Z',
      };
      const reconciled = reconcileProjectRecoveryDetail({
        workspaceId: WORKSPACE_ID, projectId: 'project-1', currentArtifacts: [artifact], currentRuns: [current],
        detail: { artifacts: [artifact], skillRuns: [incoming] },
      });
      expect(reconciled.skillRuns).toEqual([incoming]);
      expect(reconciled.artifacts).toEqual([artifact]);
      if (status === 'done') {
        const approvedArtifact: ProjectArtifact = {
          ...artifact,
          id: 'artifact-approved-during-decision',
          title: 'Offerbook aprovado',
          path: 'offerbook-approved.md',
        };
        expect(reconcileProjectRecoveryDetail({
          workspaceId: WORKSPACE_ID,
          projectId: 'project-1',
          currentArtifacts: [artifact],
          currentRuns: [current],
          detail: { artifacts: [artifact, approvedArtifact], skillRuns: [incoming] },
        }).artifacts).toEqual([artifact, approvedArtifact]);
      }
    },
  );

  it('aceita failed -> running apenas quando o journal prova uma nova tentativa ligada à falha anterior', () => {
    const artifact: ProjectArtifact = {
      id: 'artifact-1', workspaceId: WORKSPACE_ID, projectId: 'project-1',
      artifactType: 'offerbook', title: 'Offerbook', path: 'offerbook.md', format: 'markdown',
      state: 'proposal', verification: 'pending', source: 'skill_run', skillRunId: 'run-1',
      hash: 'artifact-hash', createdAt: '2026-07-09T12:00:00.000Z', updatedAt: '2026-07-09T12:00:00.000Z',
    };
    const current = {
      id: 'run-1', workspaceId: WORKSPACE_ID, projectId: 'project-1', skillId: 'offerbook',
      status: 'failed' as const, skillHash: 'hash', inputSnapshot: { jobId: 'job-1' },
      proposal: { artifact: 'preserved' },
      recovery: {
        jobId: 'job-1', status: 'failed' as const, attempt: 1,
        attempts: [{ attempt: 1, status: 'failed' as const, reason: 'runner_failed', startedAt: '2026-07-09T12:00:00.000Z', endedAt: '2026-07-09T12:01:00.000Z' }],
        updatedAt: '2026-07-09T12:01:00.000Z',
      },
      createdAt: '2026-07-09T12:00:00.000Z', updatedAt: '2026-07-09T12:01:00.000Z',
    } as SkillRun;
    const incoming = {
      ...current, status: 'running' as const, error: undefined,
      recovery: {
        jobId: 'job-1', status: 'running' as const, attempt: 2,
        attempts: [
          ...current.recovery!.attempts,
          { attempt: 2, status: 'running' as const, startedAt: '2026-07-09T12:02:00.000Z' },
        ],
        updatedAt: '2026-07-09T12:02:00.000Z',
      },
      updatedAt: '2026-07-09T12:02:00.000Z',
    };
    const reconciled = reconcileProjectRecoveryDetail({
      workspaceId: WORKSPACE_ID, projectId: 'project-1', currentArtifacts: [artifact], currentRuns: [current],
      detail: { artifacts: [artifact], skillRuns: [incoming] },
    });
    expect(reconciled.skillRuns).toEqual([incoming]);

    for (const forged of [
      { ...incoming, recovery: { ...incoming.recovery, attempt: 1, attempts: current.recovery!.attempts } },
      { ...incoming, recovery: { ...incoming.recovery, jobId: 'job-foreign' } },
      { ...incoming, proposal: { artifact: 'overwritten' } },
    ]) {
      expect(() => reconcileProjectRecoveryDetail({
        workspaceId: WORKSPACE_ID, projectId: 'project-1', currentArtifacts: [artifact], currentRuns: [current],
        detail: { artifacts: [artifact], skillRuns: [forged] },
      })).toThrow(/tentativa|proveniência|proposta|recovery/i);
    }
  });
  it.each([1, 10, 50])('hidrata %i projetos por uma projeção agregada, sem fan-out 1+5N', async (projectCount) => {
    const base = createFakeRepository();
    const projects = Array.from({ length: projectCount }, (_, index): MarketingProject => ({
      id: `project-${index + 1}`,
      workspaceId: WORKSPACE_ID,
      slug: `project-${index + 1}`,
      name: `Project ${index + 1}`,
      status: 'active',
      activeBriefRevisionId: `brief-${index + 1}`,
      createdAt: '2026-07-09T12:00:00.000Z',
      updatedAt: '2026-07-09T12:00:00.000Z',
    }));
    const getWorkspaceOverview = vi.fn().mockResolvedValue({
      projects,
      briefRevisions: [],
      artifacts: [],
      skillRuns: [],
      campaignPlans: [],
      weeklyPanels: [],
    });
    const repository = Object.assign(base, { getWorkspaceOverview });
    const listProjects = vi.spyOn(repository, 'listProjects');
    const listBriefRevisions = vi.spyOn(repository, 'listBriefRevisions');
    const store = createProjectStore({ demoEnabled: false });
    const controller = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store, demoEnabled: false });

    await controller.hydrate();

    expect(getWorkspaceOverview).toHaveBeenCalledTimes(1);
    expect(listProjects).not.toHaveBeenCalled();
    expect(listBriefRevisions).not.toHaveBeenCalled();
    expect(store.getState().projects).toHaveLength(projectCount);
    controller.destroy();
  });

  it('arquiva por update, limpa o cache e mantém o projeto invisível após nova hidratação', async () => {
    const repository = createFakeRepository();
    const project = await repository.createProject({ workspaceId: WORKSPACE_ID, slug: 'antigo', name: 'Antigo' });
    const brief = await repository.createBriefRevision({
      workspaceId: WORKSPACE_ID,
      projectId: project.id,
      revision: 1,
      status: 'active',
      data: { schemaVersion: '0.1.0', project: { slug: 'antigo', name: 'Antigo' } },
      fieldSources: {},
    });
    await repository.updateProject(WORKSPACE_ID, project.id, { activeBriefRevisionId: brief.id });
    const updateProject = vi.spyOn(repository, 'updateProject');
    const store = createProjectStore({ demoEnabled: false });
    const controller = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store, demoEnabled: false });
    await controller.hydrate();
    store.getState().setActiveProject(project.id);

    const pendingPlan = {
      id: 'pending-plan', projectId: project.id, campaignId: 'campaign-archive', revision: 0,
      schemaVersion: '1.0.0', sourceBrief: { id: brief.id, revision: 1 }, platform: 'meta',
      objective: 'sales', budget: { daily: 100, periodDays: 7, currency: 'BRL' }, angles: [], finalists: [],
      tracking: { status: 'PENDING', criticalItemsConfirmed: false, checks: {} }, structure: null,
      manualSubmission: { status: 'not_ready' }, overrides: {}, updatedAt: '2026-07-15T12:00:00.000Z',
    } as unknown as CampaignPlanRevision;
    const pendingPanel = {
      id: 'pending-panel', projectId: project.id, campaignId: 'campaign-archive', weekStart: '2026-07-13',
      revision: 0, schemaVersion: '1.0.0', status: 'draft', metrics: [],
      reader: { literalOnly: true, sampleSufficientForCpa: false, note: '' }, diagnosis: null,
      decision: { status: 'pending' }, events: [],
    } as unknown as WeeklyPanel;
    store.getState().upsertCampaignPlan(pendingPlan);
    store.getState().upsertWeeklyPanel(pendingPanel);

    await controller.archiveProject(project.id);

    expect(updateProject).toHaveBeenCalledWith(WORKSPACE_ID, project.id, { status: 'archived' });
    expect(store.getState().projects).toEqual([]);
    expect(store.getState().activeProjectId).toBeNull();
    expect((await repository.getProject(WORKSPACE_ID, project.id))?.status).toBe('archived');
    expect(await repository.listCampaignPlanRevisionsForProject(WORKSPACE_ID, project.id)).toHaveLength(1);
    expect(await repository.listWeeklyPanels(WORKSPACE_ID, 'campaign-archive')).toHaveLength(1);

    const freshStore = createProjectStore({ demoEnabled: false });
    const freshController = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store: freshStore, demoEnabled: false });
    await freshController.hydrate();
    expect(freshStore.getState().projects).toEqual([]);
    freshController.destroy();
    controller.destroy();
  });

  it('drena autosave já em voo antes do archive sem ressuscitar projeções no cache', async () => {
    vi.useFakeTimers();
    try {
      const repository = createFakeRepository();
      const store = createProjectStore({ demoEnabled: false });
      const controller = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store, demoEnabled: false });
      const projectId = await controller.createProject('Archive Race');
      const originalCreateBriefRevision = repository.createBriefRevision;
      let mutationStarted!: () => void;
      let releaseMutation!: () => void;
      const started = new Promise<void>((resolve) => { mutationStarted = resolve; });
      const blocked = new Promise<void>((resolve) => { releaseMutation = resolve; });
      repository.createBriefRevision = vi.fn(async (input) => {
        if (input.projectId === projectId && input.revision === 2) {
          mutationStarted();
          await blocked;
        }
        return originalCreateBriefRevision(input);
      });

      store.getState().updateBriefField(projectId, 'offer.promise', 'Edição imediatamente anterior ao archive');
      vi.advanceTimersByTime(AUTOSAVE_DEBOUNCE_MS + 1);
      await started;

      const archive = controller.archiveProject(projectId);
      expect(store.getState().projects.some((project) => project.id === projectId)).toBe(true);
      releaseMutation();
      await archive;

      expect((await repository.getProject(WORKSPACE_ID, projectId))?.status).toBe('archived');
      expect(await repository.listBriefRevisions(WORKSPACE_ID, projectId)).toHaveLength(2);
      expect(store.getState().projects.some((project) => project.id === projectId)).toBe(false);
      expect(store.getState().briefRevisions.some((revision) => revision.projectId === projectId)).toBe(false);
      expect(store.getState().hydration.status).not.toBe('error');
      controller.destroy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('mantém a projeção pendente agendada quando o drain do archive falha', async () => {
    vi.useFakeTimers();
    try {
      const base = createFakeRepository();
      const createCampaignPlanRevision = vi.fn()
        .mockRejectedValueOnce(new Error('plan persistence unavailable'))
        .mockImplementation(base.createCampaignPlanRevision);
      const repository: ProjectRepository = { ...base, createCampaignPlanRevision };
      const store = createProjectStore({ demoEnabled: false });
      const controller = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store, demoEnabled: false });
      const projectId = await controller.createProject('Archive Retry');
      const plan = {
        id: 'retry-plan', projectId, campaignId: 'campaign-retry', revision: 0,
        schemaVersion: '1.0.0', sourceBrief: { id: 'brief-retry', revision: 1 }, platform: 'meta',
        objective: 'sales', budget: { daily: 100, periodDays: 7, currency: 'BRL' }, angles: [], finalists: [],
        tracking: { status: 'PENDING', criticalItemsConfirmed: false, checks: {} }, structure: null,
        manualSubmission: { status: 'not_ready' }, overrides: {}, updatedAt: '2026-07-15T12:00:00.000Z',
      } as unknown as CampaignPlanRevision;
      store.getState().upsertCampaignPlan(plan);

      await expect(controller.archiveProject(projectId)).rejects.toThrow('plan persistence unavailable');
      expect((await repository.getProject(WORKSPACE_ID, projectId))?.status).toBe('active');

      await vi.advanceTimersByTimeAsync(AUTOSAVE_DEBOUNCE_MS + 10);
      expect(await repository.listCampaignPlanRevisionsForProject(WORKSPACE_ID, projectId)).toHaveLength(1);
      expect(createCampaignPlanRevision).toHaveBeenCalledTimes(2);
      controller.destroy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('recupera pipelines em voo de plano e painel antes de permitir novo archive', async () => {
    vi.useFakeTimers();
    try {
      const base = createFakeRepository();
      const createCampaignPlanRevision = vi.fn()
        .mockRejectedValueOnce(new Error('plan pipeline unavailable'))
        .mockImplementation(base.createCampaignPlanRevision);
      const createWeeklyPanelRevision = vi.fn()
        .mockRejectedValueOnce(new Error('panel pipeline unavailable'))
        .mockImplementation(base.createWeeklyPanelRevision);
      const repository: ProjectRepository = {
        ...base,
        createCampaignPlanRevision,
        createWeeklyPanelRevision,
      };
      const store = createProjectStore({ demoEnabled: false });
      const controller = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store, demoEnabled: false });
      const projectId = await controller.createProject('Archive Pipeline Retry');
      const plan = {
        id: 'pipeline-retry-plan', projectId, campaignId: 'campaign-pipeline-retry', revision: 0,
        schemaVersion: '1.0.0', sourceBrief: { id: 'brief-pipeline-retry', revision: 1 }, platform: 'meta',
        objective: 'sales', budget: { daily: 100, periodDays: 7, currency: 'BRL' }, angles: [], finalists: [],
        tracking: { status: 'PENDING', criticalItemsConfirmed: false, checks: {} }, structure: null,
        manualSubmission: { status: 'not_ready' }, overrides: {}, updatedAt: '2026-07-15T12:00:00.000Z',
      } as unknown as CampaignPlanRevision;
      const panel = {
        id: 'pipeline-retry-panel', projectId, campaignId: 'campaign-pipeline-retry', weekStart: '2026-07-13',
        revision: 0, schemaVersion: '1.0.0', status: 'draft', metrics: [],
        reader: { literalOnly: true, sampleSufficientForCpa: false, note: '' }, diagnosis: null,
        decision: { status: 'pending' }, events: [],
      } as unknown as WeeklyPanel;
      store.getState().upsertCampaignPlan(plan);
      store.getState().upsertWeeklyPanel(panel);

      await vi.advanceTimersByTimeAsync(AUTOSAVE_DEBOUNCE_MS + 10);
      expect(store.getState().hydration.status).toBe('error');

      await expect(controller.archiveProject(projectId)).rejects.toThrow(/pipeline unavailable/);
      expect((await repository.getProject(WORKSPACE_ID, projectId))?.status).toBe('active');

      await vi.advanceTimersByTimeAsync(AUTOSAVE_DEBOUNCE_MS + 10);
      expect(store.getState().hydration.status).toBe('ready');
      expect(await repository.listCampaignPlanRevisionsForProject(WORKSPACE_ID, projectId)).toHaveLength(1);
      expect(await repository.listWeeklyPanels(WORKSPACE_ID, 'campaign-pipeline-retry')).toHaveLength(1);

      await controller.archiveProject(projectId);
      expect((await repository.getProject(WORKSPACE_ID, projectId))?.status).toBe('archived');
      expect(createCampaignPlanRevision).toHaveBeenCalledTimes(2);
      expect(createWeeklyPanelRevision).toHaveBeenCalledTimes(2);
      controller.destroy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('não deixa o sucesso do painel mascarar uma falha pendente do plano', async () => {
    vi.useFakeTimers();
    try {
      const base = createFakeRepository();
      const createCampaignPlanRevision = vi.fn()
        .mockRejectedValueOnce(new Error('asymmetric plan unavailable'))
        .mockImplementation(base.createCampaignPlanRevision);
      const createWeeklyPanelRevision = vi.fn(base.createWeeklyPanelRevision);
      const repository: ProjectRepository = {
        ...base,
        createCampaignPlanRevision,
        createWeeklyPanelRevision,
      };
      const store = createProjectStore({ demoEnabled: false });
      const controller = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store, demoEnabled: false });
      const projectId = await controller.createProject('Archive Asymmetric Retry');
      store.getState().upsertCampaignPlan({
        id: 'asymmetric-plan', projectId, campaignId: 'campaign-asymmetric', revision: 0,
        schemaVersion: '1.0.0', sourceBrief: { id: 'brief-asymmetric', revision: 1 }, platform: 'meta',
        objective: 'sales', budget: { daily: 100, periodDays: 7, currency: 'BRL' }, angles: [], finalists: [],
        tracking: { status: 'PENDING', criticalItemsConfirmed: false, checks: {} }, structure: null,
        manualSubmission: { status: 'not_ready' }, overrides: {}, updatedAt: '2026-07-15T12:00:00.000Z',
      } as unknown as CampaignPlanRevision);
      store.getState().upsertWeeklyPanel({
        id: 'asymmetric-panel', projectId, campaignId: 'campaign-asymmetric', weekStart: '2026-07-13',
        revision: 0, schemaVersion: '1.0.0', status: 'draft', metrics: [],
        reader: { literalOnly: true, sampleSufficientForCpa: false, note: '' }, diagnosis: null,
        decision: { status: 'pending' }, events: [],
      } as unknown as WeeklyPanel);

      await vi.advanceTimersByTimeAsync(AUTOSAVE_DEBOUNCE_MS + 10);
      expect(createWeeklyPanelRevision).toHaveBeenCalledTimes(1);
      expect(store.getState().hydration.error).toBe('asymmetric plan unavailable');
      await expect(controller.archiveProject(projectId)).rejects.toThrow('asymmetric plan unavailable');

      await vi.advanceTimersByTimeAsync(AUTOSAVE_DEBOUNCE_MS + 10);
      expect(store.getState().hydration.status).toBe('ready');
      await controller.archiveProject(projectId);
      expect((await repository.getProject(WORKSPACE_ID, projectId))?.status).toBe('archived');
      expect(await repository.listCampaignPlanRevisionsForProject(WORKSPACE_ID, projectId)).toHaveLength(1);
      expect(await repository.listWeeklyPanels(WORKSPACE_ID, 'campaign-asymmetric')).toHaveLength(1);
      controller.destroy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('reagenda artefato falho sem deixar outro sucesso mascarar sua perda', async () => {
    vi.useFakeTimers();
    try {
      const base = createFakeRepository();
      const upsertArtifact = vi.fn()
        .mockRejectedValueOnce(new Error('artifact persistence unavailable'))
        .mockImplementation(base.upsertArtifact);
      const repository: ProjectRepository = { ...base, upsertArtifact };
      const store = createProjectStore({ demoEnabled: false });
      const controller = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store, demoEnabled: false });
      const projectId = await controller.createProject('Archive Artifact Retry');
      store.getState().upsertArtifact({
        id: 'artifact-retry', workspaceId: WORKSPACE_ID, projectId, artifactType: 'offerbook',
        title: 'Offerbook pendente', path: 'offerbook.md', format: 'markdown', state: 'proposal',
        verification: 'pending', source: 'skill_run', createdAt: '2026-07-15T12:00:00.000Z',
        updatedAt: '2026-07-15T12:00:00.000Z',
      });
      store.getState().upsertCampaignPlan({
        id: 'artifact-companion-plan', projectId, campaignId: 'campaign-artifact-retry', revision: 0,
        schemaVersion: '1.0.0', sourceBrief: { id: 'brief-artifact-retry', revision: 1 }, platform: 'meta',
        objective: 'sales', budget: { daily: 100, periodDays: 7, currency: 'BRL' }, angles: [], finalists: [],
        tracking: { status: 'PENDING', criticalItemsConfirmed: false, checks: {} }, structure: null,
        manualSubmission: { status: 'not_ready' }, overrides: {}, updatedAt: '2026-07-15T12:00:00.000Z',
      } as unknown as CampaignPlanRevision);

      await vi.advanceTimersByTimeAsync(AUTOSAVE_DEBOUNCE_MS + 10);
      expect(store.getState().hydration.error).toBe('artifact persistence unavailable');
      await expect(controller.archiveProject(projectId)).rejects.toThrow('artifact persistence unavailable');

      await vi.advanceTimersByTimeAsync(AUTOSAVE_DEBOUNCE_MS + 10);
      expect(store.getState().hydration.status).toBe('ready');
      expect(await repository.listArtifacts(WORKSPACE_ID, projectId)).toHaveLength(1);
      expect(await repository.listCampaignPlanRevisionsForProject(WORKSPACE_ID, projectId)).toHaveLength(1);
      await controller.archiveProject(projectId);
      expect((await repository.getProject(WORKSPACE_ID, projectId))?.status).toBe('archived');
      expect(upsertArtifact).toHaveBeenCalledTimes(2);
      expect(await repository.listCampaignPlanRevisionsForProject(WORKSPACE_ID, projectId)).toHaveLength(1);
      controller.destroy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('drena versões de artefato aceitas antes do archive mesmo quando ainda aguardam o pipeline', async () => {
    const base = createFakeRepository();
    let releaseFirst!: () => void;
    let firstStarted!: () => void;
    const blocked = new Promise<void>((resolve) => { releaseFirst = resolve; });
    const started = new Promise<void>((resolve) => { firstStarted = resolve; });
    let artifactCalls = 0;
    const durableOrder: string[] = [];
    const upsertArtifact = vi.fn(async (input: Parameters<ProjectRepository['upsertArtifact']>[0]) => {
      artifactCalls += 1;
      if (artifactCalls === 1) {
        firstStarted();
        await blocked;
      }
      const persisted = await base.upsertArtifact(input);
      durableOrder.push(`artifact:${input.title}`);
      return persisted;
    });
    const updateProject = vi.fn(async (...args: Parameters<ProjectRepository['updateProject']>) => {
      const updated = await base.updateProject(...args);
      if (args[2].status === 'archived') durableOrder.push('project:archived');
      return updated;
    });
    const repository: ProjectRepository = { ...base, upsertArtifact, updateProject };
    const store = createProjectStore({ demoEnabled: false });
    const controller = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store, demoEnabled: false });
    const projectId = await controller.createProject('Archive Artifact Queue');
    const artifact: ProjectArtifact = {
      id: 'artifact-queued', workspaceId: WORKSPACE_ID, projectId, artifactType: 'offerbook',
      title: 'Versão 1', path: 'offerbook.md', format: 'markdown', state: 'proposal',
      verification: 'pending', source: 'skill_run', createdAt: '2026-07-15T12:00:00.000Z',
      updatedAt: '2026-07-15T12:00:00.000Z',
    };
    store.getState().upsertArtifact(artifact);
    await started;
    store.getState().upsertArtifact({ ...artifact, title: 'Versão 2' });

    const archive = controller.archiveProject(projectId);
    releaseFirst();
    await archive;

    expect(upsertArtifact).toHaveBeenCalledTimes(2);
    expect(durableOrder).toEqual(['artifact:Versão 1', 'artifact:Versão 2', 'project:archived']);
    expect((await repository.listArtifacts(WORKSPACE_ID, projectId))[0]?.title).toBe('Versão 2');
    controller.destroy();
  });

  it('mantém conteúdo pesado fora do overview e revalida detalhe no repository a cada carga', async () => {
    const base = createFakeRepository();
    const project: MarketingProject = {
      id: 'project-detail',
      workspaceId: WORKSPACE_ID,
      slug: 'project-detail',
      name: 'Project Detail',
      status: 'active',
      activeBriefRevisionId: 'brief-detail',
      createdAt: '2026-07-09T12:00:00.000Z',
      updatedAt: '2026-07-09T12:00:00.000Z',
    };
    const artifactSummary: ProjectArtifact = {
      id: 'artifact-1', workspaceId: WORKSPACE_ID, projectId: project.id, artifactType: 'offerbook',
      title: 'Offerbook', path: 'offerbook.md', format: 'markdown', state: 'real', verification: 'confirmed',
      source: 'skill_run', createdAt: project.createdAt, updatedAt: project.updatedAt,
    };
    const runSummary: SkillRun = {
      id: 'run-1', workspaceId: WORKSPACE_ID, projectId: project.id, skillId: 'offerbook', status: 'needs_review',
      skillHash: 'hash', inputSnapshot: {}, createdAt: project.createdAt, updatedAt: project.updatedAt,
    };
    const staleArtifact = { ...artifactSummary, id: 'artifact-stale', title: 'Removido depois' };
    const staleRun = { ...runSummary, id: 'run-stale', skillId: 'removed-skill' };
    const getWorkspaceOverview = vi.fn().mockResolvedValue({
      projects: [project], briefRevisions: [], artifacts: [artifactSummary], skillRuns: [runSummary],
      campaignPlans: [], weeklyPanels: [],
    });
    const getProjectDetail = vi.fn()
      .mockResolvedValueOnce({
        artifacts: [{ ...artifactSummary, content: 'versão 1' }, staleArtifact],
        skillRuns: [{ ...runSummary, proposal: { version: 1 } }, staleRun],
      })
      .mockResolvedValueOnce({
        artifacts: [{ ...artifactSummary, content: 'versão 2' }],
        skillRuns: [{ ...runSummary, proposal: { version: 2 } }],
      });
    const repository = Object.assign(base, { getWorkspaceOverview, getProjectDetail });
    const store = createProjectStore({ demoEnabled: false });
    const controller = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store, demoEnabled: false }) as ProjectWorkspaceController & {
      loadProjectDetail(projectId: string): Promise<void>;
    };

    await controller.hydrate();
    expect(store.getState().artifacts[0]?.content).toBeUndefined();
    expect(store.getState().skillRuns[0]?.proposal).toBeUndefined();

    await controller.loadProjectDetail(project.id);
    expect(store.getState().artifacts[0]?.content).toBe('versão 1');
    expect(store.getState().skillRuns[0]?.proposal).toEqual({ version: 1 });

    await controller.loadProjectDetail(project.id);
    expect(getProjectDetail).toHaveBeenCalledTimes(2);
    expect(store.getState().artifacts[0]?.content).toBe('versão 2');
    expect(store.getState().skillRuns[0]?.proposal).toEqual({ version: 2 });
    expect(store.getState().artifacts.some((artifact) => artifact.id === staleArtifact.id)).toBe(false);
    expect(store.getState().skillRuns.some((run) => run.id === staleRun.id)).toBe(false);
    controller.destroy();
  });

  it('descarta resposta de detalhe obsoleta e mantém falha localizada fora do status global', async () => {
    const base = createFakeRepository();
    const project = await base.createProject({ workspaceId: WORKSPACE_ID, slug: 'race', name: 'Race' });
    const activeProject = await base.updateProject(WORKSPACE_ID, project.id, { activeBriefRevisionId: 'brief-race' });
    let resolveFirst!: (detail: ProjectDetailProjection) => void;
    const first = new Promise<ProjectDetailProjection>((resolvePromise) => {
      resolveFirst = resolvePromise;
    });
    const newerArtifact: ProjectArtifact = {
      id: 'artifact-new', workspaceId: WORKSPACE_ID, projectId: project.id, artifactType: 'offerbook',
      title: 'Novo', path: 'novo.md', format: 'markdown', state: 'real', verification: 'confirmed',
      source: 'skill_run', content: 'novo', createdAt: activeProject.createdAt, updatedAt: activeProject.updatedAt,
    };
    const getWorkspaceOverview = vi.fn().mockResolvedValue({
      projects: [activeProject], briefRevisions: [], artifacts: [], skillRuns: [], campaignPlans: [], weeklyPanels: [],
    });
    const getProjectDetail = vi.fn()
      .mockReturnValueOnce(first)
      .mockResolvedValueOnce({ artifacts: [newerArtifact], skillRuns: [] });
    const repository = Object.assign(base, { getWorkspaceOverview, getProjectDetail });
    const store = createProjectStore({ demoEnabled: false });
    const controller = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store, demoEnabled: false });
    await controller.hydrate();

    const staleLoad = controller.loadProjectDetail(project.id);
    await controller.loadProjectDetail(project.id);
    resolveFirst({ artifacts: [{ ...newerArtifact, id: 'artifact-old', content: 'antigo' }], skillRuns: [] });
    await staleLoad;

    expect(store.getState().artifacts.map((artifact) => artifact.id)).toEqual(['artifact-new']);
    getProjectDetail.mockRejectedValueOnce(new Error('detalhe indisponível'));
    await expect(controller.loadProjectDetail(project.id)).rejects.toThrow('detalhe indisponível');
    expect(store.getState().hydration.status).toBe('ready');
    controller.destroy();
  });

  it('não deixa resposta de detalhe iniciada antes de persistArtifact apagar a escrita confirmada', async () => {
    const base = createFakeRepository();
    const project = await base.createProject({ workspaceId: WORKSPACE_ID, slug: 'artifact-race', name: 'Artifact Race' });
    const activeProject = await base.updateProject(WORKSPACE_ID, project.id, { activeBriefRevisionId: 'brief-artifact' });
    let resolveDetail!: (detail: ProjectDetailProjection) => void;
    const pendingDetail = new Promise<ProjectDetailProjection>((resolvePromise) => { resolveDetail = resolvePromise; });
    const persistedArtifact: ProjectArtifact = {
      id: 'artifact-persisted', workspaceId: WORKSPACE_ID, projectId: project.id, artifactType: 'offerbook',
      title: 'Persistido', path: 'persistido.md', format: 'markdown', state: 'real', verification: 'confirmed',
      source: 'skill_run', content: 'conteúdo confirmado', createdAt: activeProject.createdAt, updatedAt: activeProject.updatedAt,
    };
    const repository = Object.assign(base, {
      getWorkspaceOverview: vi.fn().mockResolvedValue({
        projects: [activeProject], briefRevisions: [], artifacts: [], skillRuns: [], campaignPlans: [], weeklyPanels: [],
      }),
      getProjectDetail: vi.fn().mockReturnValue(pendingDetail),
      upsertArtifact: vi.fn().mockResolvedValue(persistedArtifact),
    });
    const store = createProjectStore({ demoEnabled: false });
    const controller = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store, demoEnabled: false });
    await controller.hydrate();

    const staleLoad = controller.loadProjectDetail(project.id);
    await controller.persistArtifact(persistedArtifact);
    resolveDetail({
      artifacts: [{ ...persistedArtifact, id: 'artifact-stale', content: 'snapshot antigo' }],
      skillRuns: [],
    });
    await staleLoad;

    expect(store.getState().artifacts.map((artifact) => artifact.id)).toEqual(['artifact-persisted']);
    controller.destroy();
  });

  it('não deixa resposta de detalhe iniciada antes de persistSkillRunStart apagar o run confirmado', async () => {
    const base = createFakeRepository();
    const project = await base.createProject({ workspaceId: WORKSPACE_ID, slug: 'run-race', name: 'Run Race' });
    const activeProject = await base.updateProject(WORKSPACE_ID, project.id, { activeBriefRevisionId: 'brief-run' });
    let resolveDetail!: (detail: ProjectDetailProjection) => void;
    const pendingDetail = new Promise<ProjectDetailProjection>((resolvePromise) => { resolveDetail = resolvePromise; });
    const persistedRun: SkillRun = {
      id: 'run-persisted', workspaceId: WORKSPACE_ID, projectId: project.id, skillId: 'offerbook',
      skillHash: 'pending', status: 'running', inputSnapshot: {},
      createdAt: activeProject.createdAt, updatedAt: activeProject.updatedAt,
    };
    const repository = Object.assign(base, {
      getWorkspaceOverview: vi.fn().mockResolvedValue({
        projects: [activeProject], briefRevisions: [], artifacts: [], skillRuns: [], campaignPlans: [], weeklyPanels: [],
      }),
      getProjectDetail: vi.fn().mockReturnValue(pendingDetail),
      createSkillRun: vi.fn().mockResolvedValue(persistedRun),
    });
    const store = createProjectStore({ demoEnabled: false });
    const controller = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store, demoEnabled: false });
    await controller.hydrate();

    const staleLoad = controller.loadProjectDetail(project.id);
    await controller.persistSkillRunStart({ projectId: project.id, skillId: 'offerbook', inputSnapshot: {} });
    resolveDetail({
      artifacts: [],
      skillRuns: [{ ...persistedRun, id: 'run-stale', status: 'done' }],
    });
    await staleLoad;

    expect(store.getState().skillRuns.map((run) => run.id)).toEqual(['run-persisted']);
    controller.destroy();
  });

  it('hidrata um workspace vazio como empty (sem fixture)', async () => {
    const repository = createFakeRepository();
    const store = createProjectStore({ demoEnabled: false });
    const controller = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store, demoEnabled: false });

    await controller.hydrate();

    expect(store.getState().hydration.status).toBe('empty');
    expect(store.getState().projects).toEqual([]);
    controller.destroy();
  });

  it('createProject persiste no repository e atualiza o cache antes de retornar', async () => {
    const repository = createFakeRepository();
    const store = createProjectStore({ demoEnabled: false });
    const controller = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store, demoEnabled: false });

    const projectId = await controller.createProject('Novo Projeto');

    const project = store.getState().projects.find((p) => p.id === projectId);
    expect(project?.slug).toBe('novo-projeto');
    expect(project?.activeBriefRevisionId).toBeTruthy();

    const brief = activeBriefFor(projectId, store.getState().briefRevisions);
    expect(brief?.revision).toBe(1);
    expect(await repository.getProject(WORKSPACE_ID, projectId)).toMatchObject({ slug: 'novo-projeto' });
    controller.destroy();
  });

  it('createProject só publica no cache depois que o provisionamento distribuído conclui', async () => {
    const store = createProjectStore({ demoEnabled: false });
    let complete!: (value: { project: MarketingProject; brief: ProjectBriefRevision; replayed: boolean }) => void;
    const provisionProject = vi.fn(() => new Promise<{
      project: MarketingProject; brief: ProjectBriefRevision; replayed: boolean;
    }>((resolve) => { complete = resolve; }));
    const controller = createProjectWorkspaceController({
      workspaceId: WORKSPACE_ID,
      repository: createFakeRepository(),
      store,
      demoEnabled: false,
      provisionProject,
    });

    const pending = controller.createProject('Provisionado');
    expect(store.getState().projects).toEqual([]);
    const createdAt = '2026-07-15T17:30:00.000Z';
    const project: MarketingProject = {
      id: 'project-provisioned', workspaceId: WORKSPACE_ID, slug: 'provisionado', name: 'Provisionado',
      status: 'active', activeBriefRevisionId: 'brief-provisioned', createdAt, updatedAt: createdAt,
    };
    const brief: ProjectBriefRevision = {
      id: 'brief-provisioned', workspaceId: WORKSPACE_ID, projectId: project.id, revision: 1,
      schemaVersion: PROJECT_BRIEF_SCHEMA_VERSION, status: 'active', data: {
        schemaVersion: '0.1.0', project: { slug: project.slug, name: project.name },
      }, fieldSources: {}, createdAt, updatedAt: createdAt,
    };
    complete({ project, brief, replayed: false });

    await expect(pending).resolves.toBe(project.id);
    expect(provisionProject).toHaveBeenCalledWith(expect.objectContaining({
      workspaceId: WORKSPACE_ID, slug: 'provisionado', name: 'Provisionado',
    }));
    expect(store.getState().projects).toEqual([project]);
    expect(store.getState().activeProjectId).toBe(project.id);
    controller.destroy();
  });

  it('importProjectBrief persiste projeto, revisão e artefatos antes de atualizar o cache', async () => {
    const repository = createFakeRepository();
    const store = createProjectStore({ demoEnabled: false });
    const controller = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store, demoEnabled: false });
    const input = {
      schemaVersion: '0.1.0' as const,
      project: { slug: 'importado', name: 'Projeto Importado' },
      data: { visitors: 0 },
      brand: { approvedDirection: false },
      integrations: { apifyStatus: 'unknown' },
      fieldMeta: { 'brand.approvedDirection': { source: 'user' } },
      artifacts: { offerbook: true },
    };
    const projectId = await controller.importProjectBrief(input);
    expect(projectId).toBeTruthy();
    expect(store.getState().projects).toHaveLength(1);
    expect(store.getState().briefRevisions[0]?.data.data).toEqual(input.data);
    expect(store.getState().artifacts[0]?.artifactType).toBe('offerbook');
    const persisted = await repository.getProject(WORKSPACE_ID, projectId);
    expect(persisted?.activeBriefRevisionId).toBe(store.getState().briefRevisions[0]?.id);
    controller.destroy();

    const nextStore = createProjectStore({ demoEnabled: false });
    const nextController = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store: nextStore, demoEnabled: false });
    await nextController.hydrate();
    expect(nextStore.getState().projects).toHaveLength(1);
    expect(nextStore.getState().projects[0]?.id).toBe(projectId);
    expect(nextStore.getState().briefRevisions[0]?.data.data).toEqual(input.data);
    nextController.destroy();
  });

  it('importProjectBrief usa provisionamento transacional quando o controller real não tem projeto', async () => {
    const repository = createFakeRepository();
    const store = createProjectStore({ demoEnabled: false });
    const provisionProject = vi.fn(async (input: ProvisionProjectInput): Promise<ProvisionProjectResult> => {
      const createdAt = '2026-07-09T12:00:00.000Z';
      const project = {
        id: 'project-import-provisioned', workspaceId: input.workspaceId, slug: input.slug,
        name: input.name, status: 'active' as const, activeBriefRevisionId: 'brief-import-provisioned',
        createdAt, updatedAt: createdAt,
      };
      const brief = {
        schemaVersion: PROJECT_BRIEF_SCHEMA_VERSION, id: 'brief-import-provisioned',
        workspaceId: input.workspaceId, projectId: project.id, revision: 1, status: 'active' as const,
        createdAt, updatedAt: createdAt, data: input.briefData, fieldSources: input.fieldSources,
      };
      return { project, brief, replayed: false };
    });
    const controller = createProjectWorkspaceController({
      workspaceId: WORKSPACE_ID, repository, store, demoEnabled: false, provisionProject,
    });

    const projectId = await controller.importProjectBrief({
      schemaVersion: '0.1.0' as const,
      project: { slug: 'importado-provisionado', name: 'Projeto Importado Provisionado' },
      artifacts: { offerbook: true },
    });

    expect(projectId).toBe('project-import-provisioned');
    expect(provisionProject).toHaveBeenCalledWith(expect.objectContaining({
      workspaceId: WORKSPACE_ID, slug: 'importado-provisionado', name: 'Projeto Importado Provisionado',
      briefData: expect.objectContaining({ project: expect.objectContaining({ slug: 'importado-provisionado' }) }),
    }));
    expect(store.getState().projects[0]?.activeBriefRevisionId).toBe('brief-import-provisioned');
    expect(store.getState().briefRevisions[0]?.id).toBe('brief-import-provisioned');
    controller.destroy();
  });

  it('importa ProjectBrief v1, preserva proveniência e permanece idempotente após nova sessão', async () => {
    const repository = createFakeRepository();
    const input: ProjectBriefImport = {
      schemaVersion: '1.0.0',
      id: 'public-brief-v1',
      workspaceId: 'standalone',
      projectId: 'project-public-v1',
      revision: 7,
      status: 'active',
      createdAt: '2026-07-09T00:00:00.000Z',
      updatedAt: '2026-07-09T00:00:00.000Z',
      data: { schemaVersion: '0.1.0', project: { slug: 'import-v1', name: 'Import V1' } },
      fieldSources: {
        'project.slug': {
          source: 'artifact', confirmation: 'confirmed',
          sourceArtifactId: 'projetos/import-v1/avatar/avatar-funil.md',
          updatedAt: '2026-07-09T00:00:00.000Z',
        },
        'offer.promise': {
          source: 'user', confirmation: 'pending', updatedAt: '2026-07-09T00:00:00.000Z',
        },
      },
    };
    const firstStore = createProjectStore({ demoEnabled: false });
    const first = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store: firstStore, demoEnabled: false });

    const projectId = await first.importProjectBrief(input);
    expect(activeBriefFor(projectId, firstStore.getState().briefRevisions)?.fieldSources).toEqual(input.fieldSources);
    first.destroy();

    const resumedStore = createProjectStore({ demoEnabled: false });
    const resumed = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store: resumedStore, demoEnabled: false });
    await resumed.hydrate();
    expect(activeBriefFor(projectId, resumedStore.getState().briefRevisions)?.fieldSources).toEqual(input.fieldSources);
    await expect(resumed.importProjectBrief(input)).resolves.toBe(projectId);
    expect(await repository.listProjects(WORKSPACE_ID)).toHaveLength(1);
    expect(await repository.listBriefRevisions(WORKSPACE_ID, projectId)).toHaveLength(1);
    resumed.destroy();
  });

  it('rejeita versão desconhecida antes de consultar ou escrever no repository', async () => {
    const base = createFakeRepository();
    const getProjectBySlug = vi.fn(base.getProjectBySlug);
    const createProject = vi.fn(base.createProject);
    const createBriefRevision = vi.fn(base.createBriefRevision);
    const repository: ProjectRepository = { ...base, getProjectBySlug, createProject, createBriefRevision };
    const controller = createProjectWorkspaceController({
      workspaceId: WORKSPACE_ID, repository, store: createProjectStore({ demoEnabled: false }), demoEnabled: false,
    });

    await expect(controller.importProjectBrief({ schemaVersion: '2.0.0' } as unknown as ProjectBriefImport))
      .rejects.toThrow('versão não suportada');
    expect(getProjectBySlug).not.toHaveBeenCalled();
    expect(createProject).not.toHaveBeenCalled();
    expect(createBriefRevision).not.toHaveBeenCalled();
    controller.destroy();
  });

  it('não atualiza cache quando a persistência da primeira revisão falha', async () => {
    const base = createFakeRepository();
    const createBriefRevision = vi.fn()
      .mockRejectedValueOnce(new Error('falha parcial'))
      .mockImplementation(base.createBriefRevision);
    const repository: ProjectRepository = {
      ...base,
      createBriefRevision,
    };
    const store = createProjectStore({ demoEnabled: false });
    const controller = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store, demoEnabled: false });
    const input = { schemaVersion: '0.1.0' as const, project: { slug: 'falha' } };
    await expect(controller.importProjectBrief(input)).rejects.toThrow('falha parcial');
    expect(store.getState().projects).toHaveLength(0);
    expect(store.getState().briefRevisions).toHaveLength(0);

    const projectId = await controller.importProjectBrief(input);
    expect(projectId).toBeTruthy();
    expect(store.getState().projects).toHaveLength(1);
    expect(createBriefRevision).toHaveBeenCalledTimes(2);
    controller.destroy();
  });

  it('retoma declarações de artefato após falha sem sobrescrever um projeto completo', async () => {
    const base = createFakeRepository();
    const upsertArtifact = vi.fn()
      .mockImplementationOnce(base.upsertArtifact)
      .mockRejectedValueOnce(new Error('artefato indisponível'))
      .mockImplementation(base.upsertArtifact);
    const repository: ProjectRepository = { ...base, upsertArtifact };
    const firstStore = createProjectStore({ demoEnabled: false });
    const first = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store: firstStore, demoEnabled: false });
    const input = { schemaVersion: '0.1.0' as const, project: { slug: 'retomavel' }, artifacts: { offerbook: true, design: true } };

    await expect(first.importProjectBrief(input)).rejects.toThrow('artefato indisponível');
    expect(firstStore.getState().projects).toHaveLength(0);
    first.destroy();

    const interruptedStore = createProjectStore({ demoEnabled: false });
    const interrupted = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store: interruptedStore, demoEnabled: false });
    await interrupted.hydrate();
    expect(interruptedStore.getState().projects).toHaveLength(0);
    interrupted.destroy();

    const retryStore = createProjectStore({ demoEnabled: false });
    const retry = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store: retryStore, demoEnabled: false });
    const projectId = await retry.importProjectBrief(input);
    expect(retryStore.getState().projects[0]?.id).toBe(projectId);
    expect(new Set(retryStore.getState().artifacts.map((artifact) => artifact.artifactType))).toEqual(new Set(['offerbook', 'design']));
    const persistedArtifacts = await repository.listArtifacts(WORKSPACE_ID, projectId);
    expect(persistedArtifacts).toHaveLength(2);
    expect(new Set(persistedArtifacts.map((artifact) => artifact.artifactType))).toEqual(new Set(['offerbook', 'design']));

    await expect(retry.importProjectBrief(input)).resolves.toBe(projectId);
    expect(await repository.listProjects(WORKSPACE_ID)).toHaveLength(1);
    expect(await repository.listBriefRevisions(WORKSPACE_ID, projectId)).toHaveLength(1);
    expect(await repository.listArtifacts(WORKSPACE_ID, projectId)).toHaveLength(2);
    retry.destroy();
  });

  it('reconcilia resposta perdida depois do commit sem duplicar projeto ou revisão', async () => {
    const base = createFakeRepository();
    const updateProject = vi.fn(async (...args: Parameters<ProjectRepository['updateProject']>) => {
      const committed = await base.updateProject(...args);
      if (updateProject.mock.calls.length === 1) throw new Error('resposta perdida');
      return committed;
    });
    const repository: ProjectRepository = { ...base, updateProject };
    const store = createProjectStore({ demoEnabled: false });
    const controller = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store, demoEnabled: false });
    const input = { schemaVersion: '0.1.0' as const, project: { slug: 'commit-incerto', name: 'Commit Incerto' } };

    await expect(controller.importProjectBrief(input)).rejects.toThrow('resposta perdida');
    expect(store.getState().projects).toHaveLength(0);

    const projectId = await controller.importProjectBrief(input);
    expect(store.getState().projects.map((project) => project.id)).toEqual([projectId]);
    expect(await repository.listProjects(WORKSPACE_ID)).toHaveLength(1);
    expect(await repository.listBriefRevisions(WORKSPACE_ID, projectId)).toHaveLength(1);
    controller.destroy();
  });

  it('recusa slug duplicado sem sobrescrever o projeto existente', async () => {
    const repository = createFakeRepository();
    const first = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store: createProjectStore({ demoEnabled: false }), demoEnabled: false });
    await first.importProjectBrief({ schemaVersion: '0.1.0', project: { slug: 'duplicado' } });
    const store = createProjectStore({ demoEnabled: false });
    const second = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store, demoEnabled: false });
    await expect(second.importProjectBrief({ schemaVersion: '0.1.0', project: { slug: 'duplicado', name: 'Sobrescrita' } })).rejects.toThrow('marketing_projects');
    expect(store.getState().projects).toHaveLength(0);
    first.destroy();
    second.destroy();
  });

  it('importa o pacote piloto da Academia Lendária pela jornada W1 sem seed oculto', async () => {
    const repository = createFakeRepository();
    const store = createProjectStore({ demoEnabled: false });
    const controller = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store, demoEnabled: false });
    const input = JSON.parse(readFileSync(PILOT_BRIEF_PATH, 'utf8')) as ProjectBriefData & { artifacts?: Record<string, boolean> };

    expect(validateLegacyBrief(input)).not.toEqual([]);
    expect(validateLegacyBrief(adaptPrivateProjectBriefInput(input).document)).toEqual([]);

    const projectId = await controller.importProjectBrief(input);
    const project = store.getState().projects.find((candidate) => candidate.id === projectId);
    const brief = activeBriefFor(projectId, store.getState().briefRevisions);
    const artifacts = store.getState().artifacts.filter((artifact) => artifact.projectId === projectId);

    expect(project).toMatchObject({
      workspaceId: WORKSPACE_ID,
      slug: 'maquina-de-receita-com-ia',
      name: 'A Máquina de Receita com IA',
    });
    expect(brief?.data.project.currentStage).toBe('trafego');
    expect(brief?.data.integrations).toEqual({
      apifyStatus: 'unknown',
      openRouterStatus: 'unknown',
      activeCampaignStatus: 'unknown',
      calendarStatus: 'unknown',
    });
    expect(new Set(artifacts.map((artifact) => artifact.artifactType))).toEqual(
      new Set(['curriculum', 'offerbook', 'a3-prd', 'squad-trafego-readme', 'copy']),
    );

    controller.destroy();
  });
});

describe('use-project-workspace — autosave e conflito', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('agrupa múltiplas edições rápidas em um único flush debounced e preserva 0/false/not_applicable', async () => {
    vi.useFakeTimers();
    const repository = createFakeRepository();
    const store = createProjectStore({ demoEnabled: false });
    const controller = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store, demoEnabled: false });

    const projectId = await controller.createProject('Projeto Autosave');

    store.getState().updateBriefField(projectId, 'offer.exactPrice', 0);
    store.getState().updateBriefField(projectId, 'brand.approvedDirection', false);
    store.getState().markFieldNotApplicable(projectId, 'data.analyticsVariant');

    await vi.advanceTimersByTimeAsync(AUTOSAVE_DEBOUNCE_MS + 10);

    const revisions = await repository.listBriefRevisions(WORKSPACE_ID, projectId);
    // Uma única revisão nova (2) — as 3 edições foram agrupadas pelo debounce.
    expect(revisions.map((r) => r.revision).sort()).toEqual([1, 2]);

    const active = revisions.find((r) => r.status === 'active');
    expect(getPath(active?.data, 'offer.exactPrice').value).toBe(0);
    expect(getPath(active?.data, 'brand.approvedDirection').value).toBe(false);
    expect(active?.fieldSources['data.analyticsVariant']?.confirmation).toBe('not_applicable');

    controller.destroy();
  });

  it('flush explícito ignora o debounce e escreve imediatamente', async () => {
    const repository = createFakeRepository();
    const store = createProjectStore({ demoEnabled: false });
    const controller = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store, demoEnabled: false });

    const projectId = await controller.createProject('Projeto Flush');
    store.getState().updateBriefField(projectId, 'project.name', 'Projeto Flush Editado');

    await controller.flush(projectId);

    const revisions = await repository.listBriefRevisions(WORKSPACE_ID, projectId);
    expect(revisions).toHaveLength(2);
    controller.destroy();
  });

  it('um conflito de revisão concorrente bloqueia sem sobrescrever, e resolveConflict reconcilia explicitamente', async () => {
    const repository = createFakeRepository();
    const store = createProjectStore({ demoEnabled: false });
    const controller = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store, demoEnabled: false });

    const projectId = await controller.createProject('Projeto Conflito');
    store.getState().updateBriefField(projectId, 'offer.exactPrice', 500);

    // Simula outra sessão gravando a revisão 2 primeiro.
    const concurrent = await repository.createBriefRevision({
      workspaceId: WORKSPACE_ID,
      projectId,
      revision: 2,
      status: 'active',
      data: { schemaVersion: '0.1.0', project: { slug: 'projeto-conflito', name: 'Projeto Conflito (outra sessão)' } },
      fieldSources: {},
    });

    // Nosso flush local também tenta gravar a revisão 2 → colide.
    await expect(controller.flush(projectId)).rejects.toThrow('revision');

    expect(store.getState().hydration.status).toBe('conflict');
    expect(store.getState().hydration.conflict?.projectId).toBe(projectId);
    // A revisão concorrente NÃO foi sobrescrita.
    expect((await repository.getActiveBrief(WORKSPACE_ID, projectId))?.id).toBe(concurrent.id);

    await controller.resolveConflict(projectId);

    expect(store.getState().hydration.status).toBe('ready');
    const reconciled = activeBriefFor(projectId, store.getState().briefRevisions);
    expect(reconciled?.id).toBe(concurrent.id);
    expect(getPath(reconciled?.data, 'project.name').value).toBe('Projeto Conflito (outra sessão)');

    controller.destroy();
  });
});

describe('use-project-workspace — round-trip entre sessões', () => {
  it('um novo controller/store sobre o mesmo repository recupera projeto, briefing, artefatos e skill runs', async () => {
    const repository = createFakeRepository();

    const storeA = createProjectStore({ demoEnabled: false });
    const controllerA = createProjectWorkspaceController({
      workspaceId: WORKSPACE_ID,
      repository,
      store: storeA,
      demoEnabled: false,
    });
    const projectId = await controllerA.createProject('Projeto Sessão A');
    storeA.getState().updateBriefField(projectId, 'offer.exactPrice', 0);
    storeA.getState().markFieldNotApplicable(projectId, 'data.analyticsVariant');
    await controllerA.flush(projectId);
    await repository.upsertArtifact({
      workspaceId: WORKSPACE_ID,
      projectId,
      artifactType: 'offerbook',
      title: 'Offerbook',
      format: 'markdown',
      state: 'confirmed',
      verification: 'confirmed',
      source: 'skill_run',
    });
    await repository.createSkillRun({
      workspaceId: WORKSPACE_ID,
      projectId,
      skillId: 'offerbook',
      skillHash: 'catalog-v1-fake',
      status: 'done',
      inputSnapshot: { niche: 'marketing' },
    });
    controllerA.destroy();

    // "Nova sessão": store e controller completamente novos, mesmo repository fake.
    const storeB = createProjectStore({ demoEnabled: false });
    const controllerB = createProjectWorkspaceController({
      workspaceId: WORKSPACE_ID,
      repository,
      store: storeB,
      demoEnabled: false,
    });
    await controllerB.hydrate();

    expect(storeB.getState().projects.map((p) => p.id)).toEqual([projectId]);
    const brief = activeBriefFor(projectId, storeB.getState().briefRevisions);
    expect(getPath(brief?.data, 'offer.exactPrice').value).toBe(0);
    expect(brief?.fieldSources['data.analyticsVariant']?.confirmation).toBe('not_applicable');
    expect(storeB.getState().artifacts).toHaveLength(1);
    expect(storeB.getState().artifacts[0]?.artifactType).toBe('offerbook');
    expect(storeB.getState().skillRuns).toHaveLength(1);
    expect(storeB.getState().skillRuns[0]?.skillId).toBe('offerbook');

    controllerB.destroy();
  });

  it('persiste um skill run pelo repository e reidrata em nova sessão com jobId, status terminal, proposta e skillHash (QA-W2B1-02)', async () => {
    const repository = createFakeRepository();

    const storeA = createProjectStore({ demoEnabled: false });
    const controllerA = createProjectWorkspaceController({
      workspaceId: WORKSPACE_ID,
      repository,
      store: storeA,
      demoEnabled: false,
    });
    const projectId = await controllerA.createProject('Projeto Skill Run');

    // Início do run (202 → pointer durável): grava via repository e espelha no
    // cache só após sucesso, com o id AUTORITATIVO do banco.
    const started = await controllerA.persistSkillRunStart({
      projectId,
      skillId: 'offerbook',
      inputSnapshot: { jobId: 'job-42', briefRevisionId: 'brief-x', artifactIds: [] },
    });
    expect(started.status).toBe('running');
    expect(started.skillHash).toBe('pending');
    expect(storeA.getState().skillRuns.find((r) => r.id === started.id)?.status).toBe('running');

    // Transição terminal: needs_review com proposta e o skillHash REAL.
    await controllerA.persistSkillRunUpdate(started.id, {
      status: 'needs_review',
      skillHash: 'sha-real-123',
      proposal: { summary: 'ok', resultMarkdown: '# r', artifacts: [], fields: [], questions: [], warnings: [] },
    });
    controllerA.destroy();

    // "Nova sessão": store e controller completamente novos, mesmo repository fake.
    const storeB = createProjectStore({ demoEnabled: false });
    const controllerB = createProjectWorkspaceController({
      workspaceId: WORKSPACE_ID,
      repository,
      store: storeB,
      demoEnabled: false,
    });
    await controllerB.hydrate();

    const run = storeB.getState().skillRuns.find((r) => r.projectId === projectId);
    expect(run?.id).toBe(started.id);
    expect(run?.status).toBe('needs_review');
    expect(run?.skillHash).toBe('sha-real-123');
    expect((run?.inputSnapshot as { jobId?: string }).jobId).toBe('job-42');
    expect(run?.proposal).toBeUndefined();

    await controllerB.loadProjectDetail(projectId);
    expect(storeB.getState().skillRuns.find((candidate) => candidate.id === started.id)?.proposal).toMatchObject({ summary: 'ok' });

    controllerB.destroy();
  });

  // STORY-8.W2.3 — closes the explicit W2.2 residual: a persisted decision
  // (approve → done / reject → cancelled) survives a reload and NEVER reverts to
  // needs_review. The two-phase approval saga persists the terminal decision to
  // `skill_runs` (backend), so a fresh session hydrates it as terminal.
  it.each([
    ['done', 'proposal-hash-approved', 2] as const,
    ['cancelled', undefined, undefined] as const,
  ])('reidrata a decisão %s da revisão humana sem voltar para needs_review (W2.2 residual)', async (
    terminalStatus,
    proposalHash,
    proposalRevision,
  ) => {
    const repository = createFakeRepository();
    const storeA = createProjectStore({ demoEnabled: false });
    const controllerA = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store: storeA, demoEnabled: false });
    const projectId = await controllerA.createProject('Projeto Decisão Humana');

    const started = await controllerA.persistSkillRunStart({
      projectId,
      skillId: 'offerbook',
      inputSnapshot: { jobId: 'job-99' },
    });
    await controllerA.persistSkillRunUpdate(started.id, {
      status: 'needs_review',
      skillHash: 'sha-real',
      proposal: { summary: 'ok', resultMarkdown: '# r', artifacts: [], fields: [], questions: [], warnings: [] },
    });

    // The approval saga persists the terminal decision to skill_runs (backend
    // service-role). Represented here by the repository write to the same row.
    await repository.updateSkillRun(WORKSPACE_ID, started.id, {
      status: terminalStatus,
      ...(proposalHash ? { proposalHash } : {}),
      ...(proposalRevision ? { proposalRevision } : {}),
    });
    controllerA.destroy();

    // New session: fresh store + controller over the same durable repository.
    const storeB = createProjectStore({ demoEnabled: false });
    const controllerB = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store: storeB, demoEnabled: false });
    await controllerB.hydrate();

    const run = storeB.getState().skillRuns.find((r) => r.id === started.id);
    expect(run?.status).toBe(terminalStatus);
    expect(run?.status).not.toBe('needs_review');
    if (proposalHash) expect(run?.proposalHash).toBe(proposalHash);
    controllerB.destroy();
  });

  it('um novo controller/store sobre o mesmo repository recupera campaign plans e weekly panels do projeto (AC5)', async () => {
    const repository = createFakeRepository();

    const storeA = createProjectStore({ demoEnabled: false });
    const controllerA = createProjectWorkspaceController({
      workspaceId: WORKSPACE_ID,
      repository,
      store: storeA,
      demoEnabled: false,
    });
    const projectId = await controllerA.createProject('Projeto Sessão A — Campanhas');
    const campaignId = 'campaign-1';

    const planData = {
      schemaVersion: '1.0.0',
      sourceBrief: { id: 'brief-x', revision: 1 },
      platform: 'meta',
      objective: 'sales',
      budget: { daily: 100, periodDays: 7, currency: 'BRL' },
      angles: [],
      finalists: [],
      tracking: { status: 'PENDING', criticalItemsConfirmed: false, checks: {} },
      structure: null,
      manualSubmission: { status: 'not_ready' },
      overrides: {},
      updatedAt: '2026-07-09T12:00:00.000Z',
    } as unknown as CampaignPlanRevision;
    await repository.createCampaignPlanRevision({
      workspaceId: WORKSPACE_ID,
      projectId,
      campaignId,
      revision: 1,
      data: planData,
    });

    const panelData = {
      schemaVersion: '1.0.0',
      metrics: [],
      reader: { literalOnly: true, sampleSufficientForCpa: false, note: '' },
      diagnosis: null,
      decision: { status: 'pending' },
      events: [],
    } as unknown as WeeklyPanel;
    await repository.createWeeklyPanelRevision({
      workspaceId: WORKSPACE_ID,
      projectId,
      campaignId,
      weekStart: '2026-07-06',
      revision: 1,
      status: 'draft',
      data: panelData,
    });
    controllerA.destroy();

    // "Nova sessão": store e controller completamente novos, mesmo repository fake.
    const storeB = createProjectStore({ demoEnabled: false });
    const controllerB = createProjectWorkspaceController({
      workspaceId: WORKSPACE_ID,
      repository,
      store: storeB,
      demoEnabled: false,
    });
    await controllerB.hydrate();

    expect(storeB.getState().campaignPlans).toHaveLength(1);
    expect(storeB.getState().campaignPlans[0]).toMatchObject({ projectId, campaignId, revision: 1 });
    expect(storeB.getState().weeklyPanels).toHaveLength(1);
    expect(storeB.getState().weeklyPanels[0]).toMatchObject({
      projectId,
      campaignId,
      weekStart: '2026-07-06',
      revision: 1,
      status: 'draft',
    });

    controllerB.destroy();
  });
});

describe('use-project-workspace — offline', () => {
  let originalOnLine: boolean;

  beforeEach(() => {
    originalOnLine = navigator.onLine;
  });

  afterEach(() => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: originalOnLine });
  });

  it('marca offline sem chamar o repository quando o navegador está offline', async () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    const repository = createFakeRepository();
    const listProjects = vi.spyOn(repository, 'listProjects');
    const store = createProjectStore({ demoEnabled: false });
    const controller = createProjectWorkspaceController({ workspaceId: WORKSPACE_ID, repository, store, demoEnabled: false });

    await controller.hydrate();

    expect(store.getState().hydration.status).toBe('offline');
    expect(listProjects).not.toHaveBeenCalled();
    controller.destroy();
  });
});
