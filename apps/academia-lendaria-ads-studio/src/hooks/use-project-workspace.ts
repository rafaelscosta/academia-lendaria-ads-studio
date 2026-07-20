import { useCallback, useEffect, useRef } from 'react';
import type { StoreApi, UseBoundStore } from 'zustand';
import { DEMO_AUTH_ENABLED } from '@/lib/demo-mode';
import {
  RevisionConflictError,
  createSupabaseProjectRepository,
  type ProjectRepository,
  type ProjectDetailProjection,
  type UpsertArtifactInput,
  type UpdateSkillRunInput,
} from '@/lib/project-repository';
import {
  LEGACY_BRIEF_SCHEMA_VERSION,
  materializeProjectBriefImport,
  slugifyProjectName,
  type CampaignPlanRevision,
  type ProjectArtifact,
  type ProjectBriefData,
  type ProjectBriefRevision,
  type SkillRun,
  type SkillRunRecoveryProvenance,
  type WeeklyPanel,
} from '@/lib/project-domain';
import { adaptPrivateProjectBriefInput } from '@/lib/private-project-brief-adapter';
import {
  provisionProjectWorkspace,
  type ProvisionProjectInput,
  type ProvisionProjectResult,
} from '@/lib/project-provisioning';
import {
  activeBriefFor,
  useProjectStore,
  type HydrationConflict,
  type HydrationStatus,
  type ProjectPersistenceSink,
  type ProjectState,
} from '@/stores/project-store';

/**
 * Controller de hidratação/persistência do workspace de projetos
 * (STORY-8.W2.1 — AC1/AC3/AC5).
 *
 * Fora do modo demo, o Zustand (`useProjectStore`) é só cache: este módulo é
 * quem fala com o `ProjectRepository` (Supabase, SOT) e replica o resultado
 * no cache. Autosave dos campos do briefing é debounced com flush explícito;
 * um conflito de revisão (OCC) NUNCA sobrescreve — ele bloqueia via
 * `flagConflict` até uma reconciliação explícita (`resolveConflict`).
 */
export const AUTOSAVE_DEBOUNCE_MS = 800;

/**
 * Hash sentinela de um skill run recém-iniciado (STORY-8.W2.2 / QA-W2B1-02): o
 * hash real da SKILL.md só é conhecido quando o backend conclui (`onDone`), então
 * o pointer durável nasce com este valor e é sobrescrito na transição terminal.
 */
export const PENDING_SKILL_HASH = 'pending';

class ProjectArchivingError extends Error {
  constructor() {
    super('O projeto está sendo arquivado e não aceita novas alterações.');
    this.name = 'ProjectArchivingError';
  }
}

function canonicalJsonValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalJsonValue);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, child]) => [key, canonicalJsonValue(child)]),
    );
  }
  return value;
}

function sameJsonValue(left: unknown, right: unknown): boolean {
  return JSON.stringify(canonicalJsonValue(left)) === JSON.stringify(canonicalJsonValue(right));
}

/** Entrada para persistir o INÍCIO de um skill run como pointer durável da UI. */
export interface PersistSkillRunStartInput {
  projectId: string;
  skillId: string;
  /** Deve carregar o `jobId` do backend para reidratar/reatar o run após reload. */
  inputSnapshot: Record<string, unknown>;
}

/** Converte um patch do repository no patch de cache (`error: null` → `undefined`). */
export function toCacheRunPatch(patch: UpdateSkillRunInput): Partial<SkillRun> {
  const next: Partial<SkillRun> = {};
  if (patch.status !== undefined) next.status = patch.status;
  if (patch.skillHash !== undefined) next.skillHash = patch.skillHash;
  if (patch.proposal !== undefined) next.proposal = patch.proposal;
  if (patch.proposalHash !== undefined) next.proposalHash = patch.proposalHash;
  if (patch.proposalRevision !== undefined) next.proposalRevision = patch.proposalRevision;
  if (patch.error !== undefined) next.error = patch.error ?? undefined;
  return next;
}

export interface ProjectWorkspaceDeps {
  workspaceId: string;
  repository?: ProjectRepository;
  store?: UseBoundStore<StoreApi<ProjectState>>;
  demoEnabled?: boolean;
  debounceMs?: number;
  /** BFF transacional. Testes com repository explícito mantêm o fake legado. */
  provisionProject?: (input: ProvisionProjectInput) => Promise<ProvisionProjectResult>;
}

export interface ProjectWorkspaceController {
  hydrate: () => Promise<void>;
  /** Revalida conteúdo pesado no repository quando um projeto é aberto. */
  loadProjectDetail: (projectId: string) => Promise<void>;
  createProject: (name: string, options?: { adoptExisting?: boolean }) => Promise<string>;
  /** Arquiva sem apagar histórico nem tocar na raiz física do projeto. */
  archiveProject: (projectId: string) => Promise<void>;
  importProjectBrief: (input: unknown) => Promise<string>;
  /** Força o flush imediato do autosave pendente de um projeto (ignora o debounce). */
  flush: (projectId: string) => Promise<void>;
  /** Recarrega a revisão ativa do repository e limpa o conflito, sem sobrescrever o servidor. */
  resolveConflict: (projectId: string) => Promise<void>;
  /**
   * Persiste o pointer durável de um skill run recém-iniciado (STORY-8.W2.2 /
   * QA-W2B1-02): em modo real grava via `ProjectRepository` (status `running`) e
   * só então espelha no cache com o `id` do banco; em modo demo permanece local.
   * O run devolvido carrega o `id` que a UI usa para reatar e atualizar.
   */
  persistSkillRunStart: (input: PersistSkillRunStartInput) => Promise<SkillRun>;
  /**
   * Persiste uma transição do skill run (running/needs_review/failed/cancelled) —
   * repository + cache em modo real; só cache em modo demo.
   */
  persistSkillRunUpdate: (runId: string, patch: UpdateSkillRunInput) => Promise<void>;
  supersedeSkillRun: (parentRunId: string, continuationRunId: string) => Promise<void>;
  /** Persiste uma revisão do plano de campanha e atualiza o cache autoritativo. */
  persistCampaignPlan: (plan: CampaignPlanRevision) => Promise<CampaignPlanRevision>;
  /** Persiste uma revisão do painel semanal e atualiza o cache autoritativo. */
  persistWeeklyPanel: (panel: WeeklyPanel) => Promise<WeeklyPanel>;
  /** Persiste um artefato criado por uma superfície legada/unificada. */
  persistArtifact: (artifact: ProjectArtifact) => Promise<ProjectArtifact>;
  retry: () => Promise<void>;
  destroy: () => void;
}

const PROJECT_RUN_FORWARD_TRANSITIONS: Readonly<Record<SkillRun['status'], ReadonlySet<SkillRun['status']>>> = {
  queued: new Set(['running', 'needs_review', 'done', 'failed', 'cancelled']),
  running: new Set(['needs_review', 'done', 'failed', 'cancelled']),
  needs_review: new Set(['done', 'cancelled']),
  done: new Set(),
  failed: new Set(['running']),
  cancelled: new Set(),
};

function recoveryJobId(run: SkillRun): string | undefined {
  const candidate = run.inputSnapshot.jobId;
  return typeof candidate === 'string' && candidate.length > 0 ? candidate : undefined;
}

function isValidTimestamp(value: string): boolean {
  return Number.isFinite(Date.parse(value));
}

function assertRecoveryProvenance(run: SkillRun): void {
  const recovery = run.recovery;
  if (!recovery) return;
  const jobId = recoveryJobId(run);
  if (!jobId || recovery.jobId !== jobId) {
    throw new Error('Recovery recusado: proveniência aponta para outro jobId.');
  }
  if (!Number.isInteger(recovery.attempt) || recovery.attempt < 1 || !isValidTimestamp(recovery.updatedAt)) {
    throw new Error('Recovery recusado: tentativa/proveniência inválida.');
  }
  // A queued attempt has not been claimed yet. A cancellation may likewise
  // close the queued job before any worker creates that attempt journal entry.
  const unclaimedCurrentAttempt = (
    recovery.status === 'queued' || recovery.status === 'cancelled'
  ) && recovery.attempts.length === recovery.attempt - 1;
  const expectedAttemptCount = unclaimedCurrentAttempt ? recovery.attempt - 1 : recovery.attempt;
  if (
    recovery.attempts.length !== expectedAttemptCount ||
    (recovery.status === 'queued' && !unclaimedCurrentAttempt)
  ) {
    throw new Error('Recovery recusado: journal não contém a sequência coerente de tentativas.');
  }
  recovery.attempts.forEach((attempt, index) => {
    if (
      attempt.attempt !== index + 1 ||
      !isValidTimestamp(attempt.startedAt) ||
      (attempt.endedAt !== undefined && !isValidTimestamp(attempt.endedAt)) ||
      (attempt.endedAt !== undefined && Date.parse(attempt.endedAt) < Date.parse(attempt.startedAt))
    ) {
      throw new Error('Recovery recusado: journal contém tentativa inválida.');
    }
    const isLatest = index === recovery.attempts.length - 1;
    if (!isLatest && (attempt.status === 'running' || attempt.endedAt === undefined)) {
      throw new Error('Recovery recusado: tentativa anterior permanece aberta.');
    }
    if (attempt.status === 'running' ? attempt.endedAt !== undefined : attempt.endedAt === undefined) {
      throw new Error('Recovery recusado: término da tentativa diverge do status auditado.');
    }
  });
  if (!unclaimedCurrentAttempt) {
    const latest = recovery.attempts.at(-1);
    if (!latest || latest.status !== recovery.status) {
      throw new Error('Recovery recusado: status do journal diverge da tentativa atual.');
    }
  }
  const latestAudit = recovery.attempts.at(-1);
  const latestAuditTime = latestAudit?.endedAt ?? latestAudit?.startedAt;
  if (latestAuditTime && Date.parse(recovery.updatedAt) < Date.parse(latestAuditTime)) {
    throw new Error('Recovery recusado: relógio da proveniência antecede o journal da tentativa.');
  }
  const coherentStatuses: Readonly<Record<SkillRun['status'], ReadonlySet<SkillRunRecoveryProvenance['status']>>> = {
    queued: new Set(['queued']),
    running: new Set(['queued', 'running']),
    needs_review: new Set(['succeeded']),
    done: new Set(['succeeded']),
    failed: new Set(['failed']),
    // `cancelled` is also the durable domain decision for a human rejection
    // after the backend job itself already succeeded.
    cancelled: new Set(['cancelled', 'succeeded']),
  };
  if (!coherentStatuses[run.status].has(recovery.status)) {
    throw new Error('Recovery recusado: status do run diverge da proveniência do job.');
  }
}

function assertProposalPreserved(current: SkillRun, incoming: SkillRun): void {
  if (
    (current.proposal !== undefined && !sameJsonValue(current.proposal, incoming.proposal)) ||
    (current.proposalHash !== undefined && current.proposalHash !== incoming.proposalHash) ||
    (current.proposalRevision !== undefined && current.proposalRevision !== incoming.proposalRevision)
  ) {
    throw new Error('Recovery recusado: proposta/revisão foi substituída durante a transição.');
  }
}

function projectedArtifactValue(artifact: ProjectArtifact, key: keyof ProjectArtifact): unknown {
  return Object.prototype.hasOwnProperty.call(artifact, key) ? artifact[key] : undefined;
}

function assertRunArtifactsPreserved(
  runId: string,
  currentArtifacts: ProjectArtifact[],
  incomingArtifacts: ProjectArtifact[],
  options: { allowConfirmedAdditions?: boolean } = {},
): void {
  const current = currentArtifacts.filter((artifact) => artifact.skillRunId === runId);
  const incoming = incomingArtifacts.filter((artifact) => artifact.skillRunId === runId);
  if (current.length > incoming.length || (!options.allowConfirmedAdditions && current.length !== incoming.length)) {
    throw new Error('Recovery recusado: conjunto de artefatos do run foi substituído.');
  }
  const comparableKeys: Array<keyof ProjectArtifact> = [
    'id', 'workspaceId', 'projectId', 'artifactType', 'title', 'path', 'format', 'state',
    'verification', 'source', 'hash', 'content', 'skillRunId', 'createdAt', 'updatedAt',
  ];
  for (const currentArtifact of current) {
    const incomingArtifact = incoming.find((artifact) => artifact.id === currentArtifact.id);
    if (!incomingArtifact || comparableKeys.some((key) => (
      Object.prototype.hasOwnProperty.call(currentArtifact, key) &&
      !sameJsonValue(projectedArtifactValue(currentArtifact, key), projectedArtifactValue(incomingArtifact, key))
    ))) {
      throw new Error('Recovery recusado: artefato ligado ao run não foi preservado.');
    }
  }
  const currentIds = new Set(current.map((artifact) => artifact.id));
  const invalidAddition = incoming.find((artifact) => (
    !currentIds.has(artifact.id) &&
    (artifact.source !== 'skill_run' || artifact.state !== 'confirmed' || artifact.verification !== 'confirmed')
  ));
  if (invalidAddition) {
    throw new Error('Recovery recusado: novo artefato não preserva o vínculo confirmado com o run.');
  }
}

function assertHumanDecisionTransition(current: SkillRun, incoming: SkillRun): void {
  const provenance = incoming.recovery;
  if (!provenance || provenance.status !== 'succeeded' || provenance.jobId !== recoveryJobId(current)) {
    throw new Error('Recovery recusado: decisão humana sem proveniência de sucesso da mesma tentativa.');
  }
  if (current.recovery && (
    provenance.attempt !== current.recovery.attempt ||
    !sameJsonValue(provenance.attempts, current.recovery.attempts)
  )) {
    throw new Error('Recovery recusado: decisão humana pertence a outra tentativa.');
  }
}

function assertRetryTransition(current: SkillRun, incoming: SkillRun): void {
  const provenance = incoming.recovery;
  if (!provenance || provenance.status !== 'running' || provenance.jobId !== recoveryJobId(current)) {
    throw new Error('Recovery recusado: retry sem proveniência running do mesmo job.');
  }
  const previousAttempt = provenance.attempts.at(-2);
  const currentAttempt = provenance.attempts.at(-1);
  if (
    provenance.attempt < 2 ||
    previousAttempt?.attempt !== provenance.attempt - 1 ||
    previousAttempt.status !== 'failed' ||
    currentAttempt?.attempt !== provenance.attempt ||
    currentAttempt.status !== 'running'
  ) {
    throw new Error('Recovery recusado: nova tentativa não sucede uma falha auditada.');
  }
  if (current.recovery && (
    provenance.attempt !== current.recovery.attempt + 1 ||
    !sameJsonValue(provenance.attempts.slice(0, -1), current.recovery.attempts)
  )) {
    throw new Error('Recovery recusado: retry rompeu a sequência de tentativas.');
  }
}

export interface ProjectRecoveryDetailInput {
  workspaceId: string;
  projectId: string;
  currentArtifacts: ProjectArtifact[];
  currentRuns: SkillRun[];
  detail: ProjectDetailProjection;
}

/**
 * Reconciles one authoritative project-detail read without accepting tenant
 * drift, duplicate job pointers, older snapshots or terminal regressions.
 */
export function reconcileProjectRecoveryDetail(input: ProjectRecoveryDetailInput): {
  artifacts: ProjectArtifact[];
  skillRuns: SkillRun[];
} {
  const { workspaceId, projectId, detail } = input;
  for (const entity of [...detail.artifacts, ...detail.skillRuns]) {
    if (entity.workspaceId !== workspaceId || entity.projectId !== projectId) {
      throw new Error('Recovery recusado: vínculo de workspace/projeto divergente.');
    }
  }
  const artifactIds = new Set<string>();
  for (const artifact of detail.artifacts) {
    if (artifactIds.has(artifact.id)) throw new Error('Recovery recusado: artefato duplicado.');
    artifactIds.add(artifact.id);
  }
  const runIds = new Set<string>();
  const jobIds = new Set<string>();
  for (const run of detail.skillRuns) {
    if (runIds.has(run.id)) throw new Error('Recovery recusado: run duplicado.');
    runIds.add(run.id);
    const jobId = recoveryJobId(run);
    if (jobId && jobIds.has(jobId)) throw new Error('Recovery recusado: jobId duplicado.');
    if (jobId) jobIds.add(jobId);
    assertRecoveryProvenance(run);
    const current = input.currentRuns.find((candidate) => candidate.id === run.id);
    if (!current) continue;
    assertRecoveryProvenance(current);
    const currentTime = Date.parse(current.updatedAt);
    const incomingTime = Date.parse(run.updatedAt);
    if (!Number.isFinite(incomingTime) || !Number.isFinite(currentTime) || incomingTime < currentTime) {
      throw new Error('Recovery recusado: snapshot autoritativo mais antigo que o cache observado.');
    }
    if (current.status === run.status) continue;
    if (incomingTime <= currentTime) {
      throw new Error('Recovery recusado: transição exige snapshot autoritativo mais novo.');
    }
    if (!PROJECT_RUN_FORWARD_TRANSITIONS[current.status].has(run.status)) {
      throw new Error('Recovery recusado: transição regride, ressuscita ou substitui um estado terminal.');
    }
    if (current.status === 'needs_review') {
      assertHumanDecisionTransition(current, run);
      assertProposalPreserved(current, run);
      assertRunArtifactsPreserved(run.id, input.currentArtifacts, detail.artifacts, {
        allowConfirmedAdditions: run.status === 'done',
      });
    }
    if (current.status === 'failed') {
      assertRetryTransition(current, run);
      assertProposalPreserved(current, run);
      assertRunArtifactsPreserved(run.id, input.currentArtifacts, detail.artifacts);
    }
  }
  for (const artifact of detail.artifacts) {
    if (artifact.skillRunId && !runIds.has(artifact.skillRunId)) {
      throw new Error('Recovery recusado: artefato aponta para um skill run ausente do detalhe.');
    }
  }
  return {
    artifacts: [
      ...input.currentArtifacts.filter((artifact) => artifact.projectId !== projectId),
      ...detail.artifacts,
    ],
    skillRuns: [
      ...input.currentRuns.filter((run) => run.projectId !== projectId),
      ...detail.skillRuns,
    ],
  };
}

function isNetworkError(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  return error instanceof TypeError;
}

function messageFor(error: unknown): string {
  if (error instanceof Error) return error.message;
  return 'Falha ao carregar os dados do projeto.';
}

function emptyBriefData(slug: string, name: string, now: string): ProjectBriefData {
  return {
    schemaVersion: LEGACY_BRIEF_SCHEMA_VERSION,
    meta: { createdAt: now, updatedAt: now, completionStatus: 'draft' },
    project: { slug, name },
    market: {},
    offer: {},
    brand: {},
    funnel: {},
    channels: {},
    data: {},
    integrations: {},
    fieldMeta: {},
  };
}

/**
 * Factory pura e injetável do controller — sem React. Usada pelo hook
 * `useProjectWorkspace` e diretamente pelos testes (round-trip entre duas
 * instâncias de controller sobre o mesmo repository fake prova a "nova sessão").
 */
export function createProjectWorkspaceController(deps: ProjectWorkspaceDeps): ProjectWorkspaceController {
  const store = deps.store ?? useProjectStore;
  const repository = deps.repository ?? createSupabaseProjectRepository();
  const demoEnabled = deps.demoEnabled ?? DEMO_AUTH_ENABLED;
  const debounceMs = deps.debounceMs ?? AUTOSAVE_DEBOUNCE_MS;
  const projectProvisioner = deps.provisionProject ?? (deps.repository ? null : provisionProjectWorkspace);
  const { workspaceId } = deps;

  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const planTimers = new Map<string, ReturnType<typeof setTimeout>>();
  const panelTimers = new Map<string, ReturnType<typeof setTimeout>>();
  const pendingPlans = new Map<string, CampaignPlanRevision>();
  const pendingPanels = new Map<string, WeeklyPanel>();
  const planPipelines = new Map<string, Promise<void>>();
  const panelPipelines = new Map<string, Promise<void>>();
  const artifactPipelines = new Map<string, Promise<void>>();
  const artifactPipelineProjects = new Map<string, string>();
  const artifactDurableIds = new Map<string, string>();
  const projectMutationTails = new Map<string, Promise<void>>();
  const archivingProjects = new Set<string>();
  const projectPersistenceErrors = new Map<string, Map<string, string>>();
  const detailRequestGenerations = new Map<string, number>();
  let destroyed = false;

  function invalidateProjectDetail(projectId: string): void {
    detailRequestGenerations.set(projectId, (detailRequestGenerations.get(projectId) ?? 0) + 1);
  }

  function planPersistenceKey(campaignId: string): string {
    return `plan:${campaignId}`;
  }

  function panelPersistenceKey(campaignId: string, weekStart: string): string {
    return `panel:${campaignId}:${weekStart}`;
  }

  function artifactPersistenceKey(artifact: ProjectArtifact): string {
    return `artifact:${artifact.id || artifact.path}`;
  }

  function clearRecoveredPersistenceError(projectId: string, persistenceKey: string): void {
    const projectErrors = projectPersistenceErrors.get(projectId);
    if (!projectErrors?.has(persistenceKey)) return;
    const persistenceMessagesBeforeClear = new Set(
      [...projectPersistenceErrors.values()].flatMap((errors) => [...errors.values()]),
    );
    projectErrors.delete(persistenceKey);
    if (projectErrors.size === 0) projectPersistenceErrors.delete(projectId);

    const remainingMessage = [...projectPersistenceErrors.values()]
      .flatMap((errors) => [...errors.values()])
      .at(-1);
    if (remainingMessage) {
      store.getState().setHydrationError(remainingMessage);
      return;
    }
    const hydration = store.getState().hydration;
    if (hydration.status === 'error' && hydration.error && persistenceMessagesBeforeClear.has(hydration.error)) {
      store.getState().clearConflict();
    }
  }

  async function persistForProject<T>(
    projectId: string,
    mutation: () => Promise<T>,
    options: { allowDuringArchive?: boolean } = {},
  ): Promise<T> {
    if (archivingProjects.has(projectId) && !options.allowDuringArchive) {
      throw new ProjectArchivingError();
    }

    const previous = projectMutationTails.get(projectId) ?? Promise.resolve();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const tail = previous.catch(() => undefined).then(() => gate);
    projectMutationTails.set(projectId, tail);
    await previous.catch(() => undefined);

    if (archivingProjects.has(projectId) && !options.allowDuringArchive) {
      release();
      if (projectMutationTails.get(projectId) === tail) projectMutationTails.delete(projectId);
      throw new ProjectArchivingError();
    }

    try {
      const persisted = await mutation();
      // O commit no repository acontece antes do cache. Invalide imediatamente
      // qualquer detail request iniciado contra a versão anterior.
      invalidateProjectDetail(projectId);
      return persisted;
    } finally {
      release();
      if (projectMutationTails.get(projectId) === tail) projectMutationTails.delete(projectId);
    }
  }

  async function loadWorkspaceSnapshot() {
    const overview = await repository.getWorkspaceOverview(workspaceId);
    const projects = overview.projects.filter((project) => project.status === 'active' && Boolean(project.activeBriefRevisionId));
    const activeProjectIds = new Set(projects.map((project) => project.id));
    return {
      projects,
      briefRevisions: overview.briefRevisions.filter((revision) => activeProjectIds.has(revision.projectId)),
      artifacts: overview.artifacts.filter((artifact) => activeProjectIds.has(artifact.projectId)),
      skillRuns: overview.skillRuns.filter((run) => activeProjectIds.has(run.projectId)),
      campaignPlans: overview.campaignPlans.filter((plan) => activeProjectIds.has(plan.projectId)),
      weeklyPanels: overview.weeklyPanels.filter((panel) => activeProjectIds.has(panel.projectId)),
    };
  }

  async function hydrate(): Promise<void> {
    if (demoEnabled) return; // fixtures já carregadas no cache (hydration inicial = 'ready').
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      store.getState().setHydrationOffline();
      return;
    }
    store.getState().beginHydration();
    try {
      const snapshot = await loadWorkspaceSnapshot();
      if (destroyed) return;
      const currentActiveId = store.getState().activeProjectId;
      store.getState().replaceAll({
        ...snapshot,
        activeProjectId: currentActiveId && snapshot.projects.some((project) => project.id === currentActiveId)
          ? currentActiveId
          : null,
      });
    } catch (error) {
      if (destroyed) return;
      if (isNetworkError(error)) store.getState().setHydrationOffline();
      else store.getState().setHydrationError(messageFor(error));
    }
  }

  async function loadProjectDetail(projectId: string): Promise<void> {
    if (demoEnabled || destroyed) return;
    const generation = (detailRequestGenerations.get(projectId) ?? 0) + 1;
    detailRequestGenerations.set(projectId, generation);
    try {
      // Sem memoização intencional: o repository é a fonte autoritativa e cada
      // abertura/retry deve revalidar o detalhe, não confiar no Zustand.
      const detail = await repository.getProjectDetail(workspaceId, projectId);
      if (destroyed || archivingProjects.has(projectId) || detailRequestGenerations.get(projectId) !== generation) return;
      const state = store.getState();
      const reconciled = reconcileProjectRecoveryDetail({
        workspaceId,
        projectId,
        currentArtifacts: state.artifacts,
        currentRuns: state.skillRuns,
        detail,
      });
      state.replaceAll({
        projects: state.projects,
        briefRevisions: state.briefRevisions,
        artifacts: reconciled.artifacts,
        skillRuns: reconciled.skillRuns,
        campaignPlans: state.campaignPlans,
        weeklyPanels: state.weeklyPanels,
        activeProjectId: state.activeProjectId,
      });
    } catch (error) {
      if (destroyed || detailRequestGenerations.get(projectId) !== generation) return;
      // Uma falha de detalhe não invalida o overview já hidratado. Offline é
      // mantido como estado global porque impede qualquer nova revalidação.
      if (isNetworkError(error)) store.getState().setHydrationOffline();
      throw error;
    }
  }

  async function createProject(name: string, options?: { adoptExisting?: boolean }): Promise<string> {
    if (demoEnabled) return store.getState().createProject(workspaceId, name);

    const normalizedName = name.trim();
    const slug = slugifyProjectName(normalizedName);
    const now = new Date().toISOString();
    const briefData = emptyBriefData(slug, normalizedName, now);
    if (projectProvisioner) {
      const provisioned = await projectProvisioner({
        workspaceId,
        slug,
        name: normalizedName,
        briefData,
        fieldSources: {},
        ...(options?.adoptExisting ? { adoptExisting: true } : {}),
      });
      invalidateProjectDetail(provisioned.project.id);
      store.getState().applyCreatedProject(provisioned.project, provisioned.brief);
      return provisioned.project.id;
    }
    const project = await repository.createProject({ workspaceId, slug, name: normalizedName });
    invalidateProjectDetail(project.id);
    const brief = await persistForProject(project.id, () => repository.createBriefRevision({
      workspaceId,
      projectId: project.id,
      revision: 1,
      status: 'active',
      data: briefData,
      fieldSources: {},
    }));
    const updatedProject = await persistForProject(project.id, () => repository.updateProject(workspaceId, project.id, {
      activeBriefRevisionId: brief.id,
    }));
    store.getState().applyCreatedProject(updatedProject, brief);
    return updatedProject.id;
  }

  async function importProjectBrief(input: unknown): Promise<string> {
    const now = new Date().toISOString();
    const projectId = `import-${crypto.randomUUID()}`;
    const briefId = `import-brief-${crypto.randomUUID()}`;
    // Validação e materialização sempre antecedem a primeira consulta/escrita.
    // Assim versões desconhecidas e envelopes inválidos falham fechado mesmo
    // quando o repository está offline ou parcialmente disponível.
    const adapted = adaptPrivateProjectBriefInput(input);
    const migrated = materializeProjectBriefImport(adapted.document, { id: briefId, workspaceId, projectId, now });
    if (demoEnabled) {
      if (adapted.document.schemaVersion !== LEGACY_BRIEF_SCHEMA_VERSION) {
        throw new Error('Importação ProjectBrief v1 exige um workspace persistente para preservar a proveniência autoritativa.');
      }
      return store.getState().importLegacyBrief(workspaceId, {
        ...adapted.document,
        artifacts: Object.fromEntries(adapted.declaredArtifactTypes.map((artifactType) => [artifactType, true])),
      });
    }
    const slug = String(migrated.document.data.project.slug);
    const name = String(migrated.document.data.project.name || slug);
    const existing = await repository.getProjectBySlug(workspaceId, slug);

    // `activeBriefRevisionId` funciona como commit marker. Um projeto sem esse
    // pointer é uma importação interrompida e pode ser retomado; um projeto já
    // ativo só é idempotente se o briefing for semanticamente igual.
    if (existing && existing.name !== name) {
      throw new RevisionConflictError('marketing_projects');
    }
    // Uma importação nova precisa atravessar a mesma saga transacional de
    // criação: o commit do briefing só fica visível depois que a raiz física
    // confinada foi criada. O fallback de repository permanece para os
    // controllers de teste/compatibilidade que injetam um repository explícito.
    const provisioned = !existing && projectProvisioner
      ? await projectProvisioner({
        workspaceId,
        slug,
        name,
        briefData: migrated.document.data,
        fieldSources: migrated.document.fieldSources,
      })
      : null;
    const project = existing ?? provisioned?.project ?? await repository.createProject({ workspaceId, slug, name });
    if (!existing) invalidateProjectDetail(project.id);
    const persistedRevisions = provisioned
      ? [provisioned.brief]
      : existing
        ? await repository.listBriefRevisions(workspaceId, project.id)
        : [];
    if (persistedRevisions.length > 1) throw new RevisionConflictError('project_brief_revisions');
    const persistedBrief = provisioned?.brief ?? (existing?.activeBriefRevisionId
      ? persistedRevisions.find((revision) => revision.id === existing.activeBriefRevisionId)
      : persistedRevisions[0]);
    if (existing?.activeBriefRevisionId && !persistedBrief) {
      throw new RevisionConflictError('project_brief_revisions');
    }
    if (persistedBrief && (
      persistedBrief.revision !== 1
      || !sameJsonValue(persistedBrief.data, migrated.document.data)
      || !sameJsonValue(persistedBrief.fieldSources, migrated.document.fieldSources)
    )) {
      throw new RevisionConflictError('project_brief_revisions');
    }
    const brief = persistedBrief ?? await persistForProject(project.id, () => repository.createBriefRevision({
      workspaceId,
      projectId: project.id,
      revision: 1,
      status: 'active',
      data: migrated.document.data,
      fieldSources: migrated.document.fieldSources,
    }));
    const persistedArtifacts = existing ? await repository.listArtifacts(workspaceId, project.id) : [];
    const declarations = await Promise.all(
      adapted.declaredArtifactTypes.map((artifactType) => {
        const persisted = persistedArtifacts.find((artifact) =>
          artifact.artifactType === artifactType && artifact.source === 'migration');
        return persistForProject(project.id, () => repository.upsertArtifact({
          ...(persisted ? { id: persisted.id } : {}),
          workspaceId,
          projectId: project.id,
          artifactType,
          title: artifactType,
          format: 'other',
          state: 'proposal',
          verification: 'pending',
          source: 'migration',
        }));
      }),
    );
    const updatedProject = project.activeBriefRevisionId
      ? project
      : await persistForProject(project.id, () => repository.updateProject(workspaceId, project.id, { activeBriefRevisionId: brief.id }));
    if (!destroyed && !store.getState().projects.some((candidate) => candidate.id === updatedProject.id)) {
      store.getState().applyCreatedProject(updatedProject, brief);
    }
    for (const artifact of declarations) {
      if (!destroyed) store.getState().upsertArtifact(artifact, false);
    }
    return updatedProject.id;
  }

  async function archiveProject(projectId: string): Promise<void> {
    if (destroyed) throw new Error('Workspace indisponível.');
    const project = store.getState().projects.find((candidate) => candidate.id === projectId);
    if (!project) throw new Error('Projeto não encontrado neste workspace.');
    if (demoEnabled) {
      store.getState().applyArchivedProject(projectId);
      return;
    }

    if (archivingProjects.has(projectId)) throw new ProjectArchivingError();
    archivingProjects.add(projectId);
    let projectionsSafelyDrained = false;
    try {
      // Fecha a entrada para novas mutações, cancela autosaves ainda não iniciados
      // e drena a última edição do briefing antes do commit do archive.
      const pendingBrief = timers.get(projectId);
      if (pendingBrief) {
        clearTimeout(pendingBrief);
        timers.delete(projectId);
        await flush(projectId, true);
      }

      const drainedPlans: CampaignPlanRevision[] = [];
      const drainedPanels: WeeklyPanel[] = [];
      for (const [key, plan] of pendingPlans) {
        if (plan.projectId !== projectId) continue;
        pendingPlans.delete(key);
        const timer = planTimers.get(key);
        if (timer) clearTimeout(timer);
        planTimers.delete(key);
        drainedPlans.push(plan);
      }
      for (const [key, panel] of pendingPanels) {
        if (panel.projectId !== projectId) continue;
        pendingPanels.delete(key);
        const timer = panelTimers.get(key);
        if (timer) clearTimeout(timer);
        panelTimers.delete(key);
        drainedPanels.push(panel);
      }

      for (const plan of drainedPlans) {
        try {
          await persistCampaignPlan(plan, true);
        } catch (error) {
          reportPersistenceError(error, plan.projectId, planPersistenceKey(plan.campaignId));
          throw error;
        }
      }
      for (const panel of drainedPanels) {
        try {
          await persistWeeklyPanel(panel, true);
        } catch (error) {
          reportPersistenceError(
            error,
            panel.projectId,
            panelPersistenceKey(panel.campaignId, panel.weekStart),
          );
          throw error;
        }
      }

      // Timers que já dispararam carregam a própria cópia da projeção. Aguarde
      // esses pipelines também; persistForProject os ordena antes do archive.
      const projectionState = store.getState();
      const inFlightProjectionWrites = [
        ...projectionState.campaignPlans
          .filter((plan) => plan.projectId === projectId)
          .map((plan) => planPipelines.get(plan.campaignId)),
        ...projectionState.weeklyPanels
          .filter((panel) => panel.projectId === projectId)
          .map((panel) => panelPipelines.get(`${panel.campaignId}:${panel.weekStart}`)),
        ...[...artifactPipelines.entries()]
          .filter(([key]) => artifactPipelineProjects.get(key) === projectId)
          .map(([, pipeline]) => pipeline),
      ].filter((pipeline): pipeline is Promise<void> => Boolean(pipeline));
      await Promise.all(inFlightProjectionWrites);

      const persistenceError = [...(projectPersistenceErrors.get(projectId)?.values() ?? [])].at(-1);
      if (persistenceError) throw new Error(persistenceError);
      const hydration = store.getState().hydration;
      if (hydration.status === 'error' || hydration.status === 'offline' || hydration.status === 'conflict') {
        throw new Error(hydration.error ?? hydration.conflict?.message ?? 'Não foi possível salvar antes de arquivar.');
      }
      projectionsSafelyDrained = true;
      await persistForProject(
        projectId,
        () => repository.updateProject(workspaceId, projectId, { status: 'archived' }),
        { allowDuringArchive: true },
      );
      if (!destroyed) store.getState().applyArchivedProject(projectId);
    } catch (error) {
      archivingProjects.delete(projectId);
      if (!projectionsSafelyDrained && !destroyed) {
        const current = store.getState();
        const failedKeys = projectPersistenceErrors.get(projectId);
        current.campaignPlans
          .filter((plan) => plan.projectId === projectId && failedKeys?.has(planPersistenceKey(plan.campaignId)))
          .forEach((plan) => schedulePlanPersist(plan));
        current.weeklyPanels
          .filter((panel) => (
            panel.projectId === projectId &&
            failedKeys?.has(panelPersistenceKey(panel.campaignId, panel.weekStart))
          ))
          .forEach((panel) => schedulePanelPersist(panel));
        current.artifacts
          .filter((artifact) => (
            artifact.projectId === projectId && failedKeys?.has(artifactPersistenceKey(artifact))
          ))
          .forEach((artifact) => scheduleArtifactPersist(artifact));
      }
      throw error;
    }
  }

  function scheduleFlush(projectId: string) {
    if (demoEnabled || destroyed || archivingProjects.has(projectId)) return;
    const existing = timers.get(projectId);
    if (existing) clearTimeout(existing);
    timers.set(
      projectId,
      setTimeout(() => {
        timers.delete(projectId);
        void flush(projectId).catch(() => undefined);
      }, debounceMs),
    );
  }

  async function flush(projectId: string, allowDuringArchive = false): Promise<void> {
    const acceptedBeforeArchive = allowDuringArchive || !archivingProjects.has(projectId);
    const pending = timers.get(projectId);
    if (pending) {
      clearTimeout(pending);
      timers.delete(projectId);
    }
    if (demoEnabled || destroyed) return;
    if (!acceptedBeforeArchive) throw new ProjectArchivingError();

    const state = store.getState();
    if (state.hydration.status === 'conflict') {
      throw new Error('O briefing está em conflito. Recarregue a versão atual antes de salvar.');
    }
    const project = state.projects.find((candidate) => candidate.id === projectId);
    const brief = activeBriefFor(projectId, state.briefRevisions);
    if (!project || !brief) return;

    try {
      const created = await persistForProject(projectId, () => repository.createBriefRevision({
        workspaceId: project.workspaceId,
        projectId,
        revision: brief.revision + 1,
        status: 'active',
        data: brief.data,
        fieldSources: brief.fieldSources,
      }), { allowDuringArchive: acceptedBeforeArchive });
      await persistForProject(
        projectId,
        () => repository.updateProject(project.workspaceId, projectId, { activeBriefRevisionId: created.id }),
        { allowDuringArchive: acceptedBeforeArchive },
      );
      if (destroyed || archivingProjects.has(projectId)) return;
      store.getState().applyBriefRevision(projectId, created);
    } catch (error) {
      if (destroyed || error instanceof ProjectArchivingError) return;
      if (error instanceof RevisionConflictError) {
        store.getState().flagConflict(projectId, error.message);
      } else if (isNetworkError(error)) {
        store.getState().setHydrationOffline();
      } else {
        store.getState().setHydrationError(messageFor(error));
      }
      throw error;
    }
  }

  async function resolveConflict(projectId: string): Promise<void> {
    const state = store.getState();
    const project = state.projects.find((candidate) => candidate.id === projectId);
    if (!project) {
      store.getState().clearConflict();
      return;
    }
    try {
      // Não usamos `getActiveBrief` (filtra por `status='active'`): a
      // exclusividade de uma única revisão ativa por projeto é um risco P3
      // conhecido (deferido em 8.W1.1, fora do ownership desta story) — o
      // repository não expõe forma de "superseder" a revisão anterior.
      // O `revision` mais alto é a garantia real (índice único do OCC), então
      // reconciliamos por ele em vez de confiar no campo `status` da linha.
      const revisions = await repository.listBriefRevisions(project.workspaceId, projectId);
      if (destroyed) return;
      const latest = revisions.reduce<ProjectBriefRevision | null>(
        (acc, candidate) => (!acc || candidate.revision > acc.revision ? candidate : acc),
        null,
      );
      if (latest) store.getState().applyBriefRevision(projectId, { ...latest, status: 'active' });
      else store.getState().clearConflict();
    } catch (error) {
      if (destroyed) return;
      if (isNetworkError(error)) store.getState().setHydrationOffline();
      else store.getState().setHydrationError(messageFor(error));
    }
  }

  async function persistSkillRunStart(input: PersistSkillRunStartInput): Promise<SkillRun> {
    if (demoEnabled) {
      const local = store.getState();
      const runId = local.startSkillRun(input.projectId, input.skillId, input.inputSnapshot);
      local.updateSkillRun(runId, { status: 'running' });
      const run = store.getState().skillRuns.find((candidate) => candidate.id === runId);
      if (!run) throw new Error('Skill run demo não encontrado após criação.');
      return run;
    }
    // Modo real: o repository é o SOT — cria o pointer (status running) e só então
    // espelha no cache com o id autoritativo do banco (upsert pós-sucesso).
    const run = await persistForProject(input.projectId, () => repository.createSkillRun({
      workspaceId,
      projectId: input.projectId,
      skillId: input.skillId,
      skillHash: PENDING_SKILL_HASH,
      status: 'running',
      inputSnapshot: input.inputSnapshot,
    }));
    if (!destroyed && !archivingProjects.has(input.projectId)) store.getState().upsertSkillRun(run);
    return run;
  }

  async function persistSkillRunUpdate(runId: string, patch: UpdateSkillRunInput): Promise<void> {
    if (demoEnabled) {
      store.getState().updateSkillRun(runId, toCacheRunPatch(patch));
      return;
    }
    const cachedRun = store.getState().skillRuns.find((candidate) => candidate.id === runId);
    const run = cachedRun
      ? await persistForProject(cachedRun.projectId, () => repository.updateSkillRun(workspaceId, runId, patch))
      : await repository.updateSkillRun(workspaceId, runId, patch);
    if (!cachedRun) invalidateProjectDetail(run.projectId);
    if (!destroyed && !archivingProjects.has(run.projectId)) store.getState().upsertSkillRun(run);
  }

  async function supersedeSkillRun(parentRunId: string, continuationRunId: string): Promise<void> {
    if (demoEnabled) {
      store.getState().updateSkillRun(parentRunId, { status: 'cancelled', error: `Continuação registrada no run ${continuationRunId}.` });
      return;
    }
    const cachedRun = store.getState().skillRuns.find((candidate) => candidate.id === parentRunId);
    const run = cachedRun
      ? await persistForProject(cachedRun.projectId, () => repository.supersedeSkillRun(workspaceId, parentRunId, continuationRunId))
      : await repository.supersedeSkillRun(workspaceId, parentRunId, continuationRunId);
    if (!cachedRun) invalidateProjectDetail(run.projectId);
    if (!destroyed && !archivingProjects.has(run.projectId)) store.getState().upsertSkillRun(run);
  }

  async function persistCampaignPlan(plan: CampaignPlanRevision, allowDuringArchive = false): Promise<CampaignPlanRevision> {
    if (demoEnabled) return plan;
    const persisted = await persistForProject(plan.projectId, async () => {
      const latest = await repository.getLatestCampaignPlan(workspaceId, plan.campaignId);
      const now = new Date().toISOString();
      return repository.createCampaignPlanRevision({
        workspaceId,
        projectId: plan.projectId,
        campaignId: plan.campaignId,
        revision: (latest?.revision ?? 0) + 1,
        data: { ...plan, updatedAt: now },
      });
    }, { allowDuringArchive });
    clearRecoveredPersistenceError(plan.projectId, planPersistenceKey(plan.campaignId));
    if (!destroyed && !archivingProjects.has(plan.projectId)) store.getState().upsertCampaignPlan(persisted, false);
    return persisted;
  }

  async function persistWeeklyPanel(panel: WeeklyPanel, allowDuringArchive = false): Promise<WeeklyPanel> {
    if (demoEnabled) return panel;
    const persisted = await persistForProject(panel.projectId, async () => {
      const latest = await repository.getLatestWeeklyPanel(workspaceId, panel.campaignId, panel.weekStart);
      return repository.createWeeklyPanelRevision({
        workspaceId,
        projectId: panel.projectId,
        campaignId: panel.campaignId,
        weekStart: panel.weekStart,
        revision: (latest?.revision ?? 0) + 1,
        status: panel.status,
        data: { ...panel },
      });
    }, { allowDuringArchive });
    clearRecoveredPersistenceError(panel.projectId, panelPersistenceKey(panel.campaignId, panel.weekStart));
    if (!destroyed && !archivingProjects.has(panel.projectId)) store.getState().upsertWeeklyPanel(persisted, false);
    return persisted;
  }

  async function persistArtifact(artifact: ProjectArtifact, allowDuringArchive = false): Promise<ProjectArtifact> {
    if (demoEnabled) return artifact;
    const persistenceKey = artifactPersistenceKey(artifact);
    const durableId = artifactDurableIds.get(persistenceKey)
      ?? (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(artifact.id)
        ? artifact.id
        : undefined);
    const input: UpsertArtifactInput = {
      ...(durableId ? { id: durableId } : {}),
      workspaceId: artifact.workspaceId,
      projectId: artifact.projectId,
      artifactType: artifact.artifactType,
      title: artifact.title,
      path: artifact.path,
      format: artifact.format,
      state: artifact.state,
      verification: artifact.verification,
      source: artifact.source,
      ...(artifact.content !== undefined ? { content: artifact.content } : {}),
      ...(artifact.hash !== undefined ? { hash: artifact.hash } : {}),
      ...(artifact.skillRunId !== undefined ? { skillRunId: artifact.skillRunId } : {}),
    };
    const persisted = await persistForProject(
      artifact.projectId,
      () => repository.upsertArtifact(input),
      { allowDuringArchive },
    );
    artifactDurableIds.set(persistenceKey, persisted.id);
    artifactDurableIds.set(artifactPersistenceKey(persisted), persisted.id);
    clearRecoveredPersistenceError(artifact.projectId, persistenceKey);
    if (!destroyed && !archivingProjects.has(artifact.projectId)) store.getState().upsertArtifact(persisted, false);
    return persisted;
  }

  function reportPersistenceError(error: unknown, projectId: string, persistenceKey: string): void {
    if (destroyed || error instanceof ProjectArchivingError) return;
    const message = messageFor(error);
    const projectErrors = projectPersistenceErrors.get(projectId) ?? new Map<string, string>();
    projectErrors.set(persistenceKey, message);
    projectPersistenceErrors.set(projectId, projectErrors);
    store.getState().setHydrationError(message);
  }

  function enqueuePlanPersist(key: string): void {
    const latest = pendingPlans.get(key);
    pendingPlans.delete(key);
    const acceptedBeforeArchive = latest ? !archivingProjects.has(latest.projectId) : false;
    const previous = planPipelines.get(key) ?? Promise.resolve();
    const next = previous
      .catch(() => undefined)
      .then(async () => {
        if (latest) await persistCampaignPlan(latest, acceptedBeforeArchive);
        if (pendingPlans.has(key)) enqueuePlanPersist(key);
      })
      .catch((error) => {
        if (latest) reportPersistenceError(error, latest.projectId, planPersistenceKey(latest.campaignId));
      });
    planPipelines.set(key, next);
  }

  function schedulePlanPersist(plan: CampaignPlanRevision, immediate = false): void {
    if (demoEnabled || destroyed || archivingProjects.has(plan.projectId)) return;
    const key = plan.campaignId;
    pendingPlans.set(key, plan);
    const existing = planTimers.get(key);
    if (existing) clearTimeout(existing);
    if (immediate) {
      planTimers.delete(key);
      enqueuePlanPersist(key);
      return;
    }
    planTimers.set(key, setTimeout(() => {
      planTimers.delete(key);
      enqueuePlanPersist(key);
    }, AUTOSAVE_DEBOUNCE_MS));
  }

  function schedulePanelPersist(panel: WeeklyPanel): void {
    if (demoEnabled || destroyed || archivingProjects.has(panel.projectId)) return;
    const key = `${panel.campaignId}:${panel.weekStart}`;
    pendingPanels.set(key, panel);
    const existing = panelTimers.get(key);
    if (existing) clearTimeout(existing);
    panelTimers.set(key, setTimeout(() => {
      panelTimers.delete(key);
      const latest = pendingPanels.get(key);
      pendingPanels.delete(key);
      const acceptedBeforeArchive = latest ? !archivingProjects.has(latest.projectId) : false;
      const previous = panelPipelines.get(key) ?? Promise.resolve();
      const next = previous
        .catch(() => undefined)
        .then(async () => {
          if (latest) await persistWeeklyPanel(latest, acceptedBeforeArchive);
          if (pendingPanels.has(key)) schedulePanelPersist(pendingPanels.get(key)!);
        })
        .catch((error) => {
          if (latest) reportPersistenceError(
            error,
            latest.projectId,
            panelPersistenceKey(latest.campaignId, latest.weekStart),
          );
        });
      panelPipelines.set(key, next);
    }, AUTOSAVE_DEBOUNCE_MS));
  }

  function scheduleArtifactPersist(artifact: ProjectArtifact): void {
    if (demoEnabled || destroyed || archivingProjects.has(artifact.projectId)) return;
    const key = artifactPersistenceKey(artifact);
    const acceptedBeforeArchive = !archivingProjects.has(artifact.projectId);
    const previous = artifactPipelines.get(key) ?? Promise.resolve();
    const next = previous
      .catch(() => undefined)
      .then(() => persistArtifact(artifact, acceptedBeforeArchive))
      .then(() => undefined)
      .catch((error) => reportPersistenceError(error, artifact.projectId, key));
    artifactPipelines.set(key, next);
    artifactPipelineProjects.set(key, artifact.projectId);
  }

  async function retry(): Promise<void> {
    await hydrate();
  }

  const sink: ProjectPersistenceSink = {
    onBriefFieldChange: (projectId) => scheduleFlush(projectId),
    onFieldNotApplicable: (projectId) => scheduleFlush(projectId),
    onCampaignPlanChange: schedulePlanPersist,
    onWeeklyPanelChange: schedulePanelPersist,
    onArtifactChange: scheduleArtifactPersist,
  };
  if (!demoEnabled) store.getState().bindPersistence(sink);

  function destroy(): void {
    destroyed = true;
    for (const timer of timers.values()) clearTimeout(timer);
    timers.clear();
    for (const timer of planTimers.values()) clearTimeout(timer);
    planTimers.clear();
    for (const timer of panelTimers.values()) clearTimeout(timer);
    panelTimers.clear();
    pendingPlans.clear();
    pendingPanels.clear();
    artifactPipelines.clear();
    artifactPipelineProjects.clear();
    artifactDurableIds.clear();
    projectMutationTails.clear();
    archivingProjects.clear();
    projectPersistenceErrors.clear();
    detailRequestGenerations.clear();
    if (!demoEnabled) store.getState().bindPersistence(null);
  }

  return {
    hydrate,
    loadProjectDetail,
    createProject,
    archiveProject,
    importProjectBrief,
    flush,
    resolveConflict,
    persistSkillRunStart,
    persistSkillRunUpdate,
    supersedeSkillRun,
    persistCampaignPlan,
    persistWeeklyPanel,
    persistArtifact,
    retry,
    destroy,
  };
}

export interface UseProjectWorkspaceResult {
  status: HydrationStatus;
  error: string | null;
  conflict: HydrationConflict | null;
  loadProjectDetail: (projectId: string) => Promise<void>;
  /** Força o flush do autosave do briefing antes de uma leitura autoritativa. */
  flush: (projectId: string) => Promise<void>;
  /** Cria um projeto persistente (repository) fora do demo; local no demo. */
  createProject: (name: string, options?: { adoptExisting?: boolean }) => Promise<string>;
  /** Arquiva o projeto; dados e filesystem permanecem preservados. */
  archiveProject: (projectId: string) => Promise<void>;
  importProjectBrief: (input: unknown) => Promise<string>;
  /** Persiste o pointer durável de um skill run recém-iniciado (repo+cache real; cache no demo). */
  persistSkillRunStart: (input: PersistSkillRunStartInput) => Promise<SkillRun>;
  /** Persiste uma transição do skill run (repo+cache real; cache no demo). */
  persistSkillRunUpdate: (runId: string, patch: UpdateSkillRunInput) => Promise<void>;
  supersedeSkillRun: (parentRunId: string, continuationRunId: string) => Promise<void>;
  retry: () => void;
  resolveConflict: () => void;
}

/**
 * Hook React do controller — hidrata ao montar/trocar de workspace e expõe
 * as ações que a UI (boundary, ProjectsHome) precisa disparar.
 */
export function useProjectWorkspace(workspaceId: string | null): UseProjectWorkspaceResult {
  const hydration = useProjectStore((state) => state.hydration);
  const activeProjectId = useProjectStore((state) => state.activeProjectId);
  const controllerRef = useRef<ProjectWorkspaceController | null>(null);

  useEffect(() => {
    if (!workspaceId) return undefined;
    const controller = createProjectWorkspaceController({ workspaceId });
    controllerRef.current = controller;
    void controller.hydrate();
    return () => {
      controller.destroy();
      controllerRef.current = null;
      useProjectStore.getState().clearAll();
    };
  }, [workspaceId]);

  useEffect(() => {
    if (!activeProjectId || (hydration.status !== 'ready' && hydration.status !== 'empty')) return;
    void controllerRef.current?.loadProjectDetail(activeProjectId).catch(() => undefined);
  }, [activeProjectId, hydration.status]);

  const loadProjectDetail = useCallback(async (projectId: string): Promise<void> => {
    if (!controllerRef.current) throw new Error('Workspace ainda não hidratado.');
    return controllerRef.current.loadProjectDetail(projectId);
  }, []);

  const flush = useCallback(async (projectId: string): Promise<void> => {
    if (!controllerRef.current) throw new Error('Workspace ainda não hidratado.');
    return controllerRef.current.flush(projectId);
  }, []);

  const createProject = useCallback(async (name: string, options?: { adoptExisting?: boolean }): Promise<string> => {
    if (!controllerRef.current) throw new Error('Workspace ainda não hidratado.');
    return controllerRef.current.createProject(name, options);
  }, []);

  const archiveProject = useCallback(async (projectId: string): Promise<void> => {
    if (!controllerRef.current) throw new Error('Workspace ainda não hidratado.');
    return controllerRef.current.archiveProject(projectId);
  }, []);

  const importProjectBrief = useCallback(async (input: unknown): Promise<string> => {
    if (!controllerRef.current) throw new Error('Workspace ainda não hidratado.');
    return controllerRef.current.importProjectBrief(input);
  }, []);

  const persistSkillRunStart = useCallback(async (input: PersistSkillRunStartInput): Promise<SkillRun> => {
    if (!controllerRef.current) throw new Error('Workspace ainda não hidratado.');
    return controllerRef.current.persistSkillRunStart(input);
  }, []);

  const persistSkillRunUpdate = useCallback(async (runId: string, patch: UpdateSkillRunInput): Promise<void> => {
    if (!controllerRef.current) throw new Error('Workspace ainda não hidratado.');
    return controllerRef.current.persistSkillRunUpdate(runId, patch);
  }, []);

  const supersedeSkillRun = useCallback(async (parentRunId: string, continuationRunId: string): Promise<void> => {
    if (!controllerRef.current) throw new Error('Workspace ainda não hidratado.');
    return controllerRef.current.supersedeSkillRun(parentRunId, continuationRunId);
  }, []);

  const retry = useCallback(() => {
    void controllerRef.current?.retry();
  }, []);

  const resolveConflict = useCallback(() => {
    const projectId = useProjectStore.getState().hydration.conflict?.projectId;
    if (projectId) void controllerRef.current?.resolveConflict(projectId);
  }, []);

  return {
    status: hydration.status,
    error: hydration.error,
    conflict: hydration.conflict,
    loadProjectDetail,
    flush,
    createProject,
    archiveProject,
    importProjectBrief,
    persistSkillRunStart,
    persistSkillRunUpdate,
    supersedeSkillRun,
    retry,
    resolveConflict,
  };
}
