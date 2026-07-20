import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Button, Icon } from '@/lib/lendaria-ds';
import { skillCatalog } from '@/generated/skill-catalog';
import { projectBriefSchema } from '@/generated/project-brief-schema';
import {
  executionParityForSkill,
  panelActionLabel,
  SKILL_ADAPTER_GAP_LABELS,
  SKILL_PARITY_DESCRIPTIONS,
  SKILL_PARITY_LABELS,
  capabilityGapLabel,
} from '@/lib/skill-execution-parity';
import type { SkillEvaluation } from '@/lib/readiness';
import {
  fetchProjectStatus,
  isProjectJourneyContractError,
  type ProjectJourneyMismatchReport,
  type ProjectStatusView,
} from '@/lib/project-status';
import {
  briefFieldLabel,
  briefFieldValue,
  flattenBriefSection,
  validateBriefField,
  type BriefFieldDefinition,
  type BriefJsonSchema,
} from '@/lib/briefing-fields';
import { activeBriefFor, useProjectStore } from '@/stores/project-store';
import { artifactPathBelongsToCampaign, buildTrafficPanelContext } from '@/lib/traffic-panel';
import { trafficApprovalBlockReason, trafficWorkflowBlockReason } from '@/lib/traffic-workflow';
import { TrafficSimulationBanner } from '@/components/traffic-simulation-banner';
import type { ProjectArtifact, ProjectBriefRevision, SkillRun } from '@/lib/project-domain';
import { FieldControl } from '@/components/project-briefing';
import { useOptionalProjectWorkspaceActions } from '@/components/project-hydration-boundary';
import { AUTOSAVE_DEBOUNCE_MS, toCacheRunPatch, type PersistSkillRunStartInput } from '@/hooks/use-project-workspace';
import type { UpdateSkillRunInput } from '@/lib/project-repository';
import { appendElicitationHistory, buildElicitationContinuation, pendingElicitationQuestions } from '@/lib/skill-elicitation';
import { ArtifactApprovalReview } from '@/components/artifact-approval-review';
import { VisualProductionReview } from '@/components/visual-production-review';
import { ProjectActivity } from '@/components/project-activity';
import { promotionArtifact } from '@/lib/creative-factory-runtime';
import {
  buildInvalidations,
  decideArtifactApproval,
  makeIdempotencyKey,
  planArtifactApproval,
  resolveApprovalArtifacts,
  type ApprovalArtifactInput,
  type ApprovalPlan,
} from '@/lib/artifact-approval';
import {
  cancelSkillRun,
  getSkillRunView,
  isSkillProposal,
  observeSkillRun,
  retrySkillRun,
  startSkillRun,
  type SkillProposal,
  type SkillRunTransportState,
  type SkillRunView,
} from '@/lib/skill-runtime';

/** The backend jobId lives inside the local run's inputSnapshot (survives reload). */
function jobIdOf(run: SkillRun): string | undefined {
  const value = (run.inputSnapshot as { jobId?: unknown } | undefined)?.jobId;
  return typeof value === 'string' ? value : undefined;
}

/** Extract campaignId from generated/squad-trafego/{campaignId}/… paths (W1.4 SoT). */
function campaignIdFromTrafficPath(path: string | undefined): string | undefined {
  if (!path) return undefined;
  const match = path.match(/(?:^|\/)generated\/squad-trafego\/([^/]+)\//);
  return match?.[1];
}

/**
 * Resolve campaign scope for traffic panel / workflow gates on the journey.
 * Prefers the most recent traffic artifact path; falls back to campaign plans.
 */
function resolveTrafficCampaignId(
  artifacts: ReadonlyArray<{ path?: string; updatedAt?: string }>,
  planCampaignIds: readonly string[],
): string | undefined {
  const sorted = [...artifacts]
    .filter((artifact) => artifact.path?.includes('squad-trafego/'))
    .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));
  for (const artifact of sorted) {
    const id = campaignIdFromTrafficPath(artifact.path);
    if (id) return id;
  }
  return planCampaignIds[0];
}

function artifactsScopedToCampaign<T extends { path?: string }>(
  artifacts: readonly T[],
  campaignId: string | undefined,
): T[] {
  if (!campaignId) return [...artifacts];
  return artifacts.filter((artifact) => artifactPathBelongsToCampaign(artifact.path, campaignId));
}

/** The step currently in flight (or the latest reported), for the progress line. */
function currentStepLabel(view: SkillRunView | undefined): string | null {
  if (!view || view.steps.length === 0) return null;
  const running = [...view.steps].reverse().find((step) => step.status === 'running');
  if (running) return running.label;
  const pending = view.steps.find((step) => step.status === 'pending');
  if (pending) return `Preparando: ${pending.label}`;
  return 'Finalizando execução';
}

function fieldDefinitionForPath(path: string): BriefFieldDefinition | undefined {
  const sectionId = path.split('.')[0] ?? 'project';
  return flattenBriefSection(PROJECT_BRIEF_SCHEMA, sectionId).find((field) => field.path === path);
}

function inlineFieldId(path: string): string {
  return `journey-inline-${path.replace(/[^a-z0-9]+/gi, '-')}`;
}

function formatRemainingTime(seconds: number | null): string {
  if (seconds == null) return 'Estimativa após a primeira etapa';
  if (seconds <= 0) return 'Quase concluído';
  if (seconds < 60) return 'menos de 1 min';
  if (seconds < 3_600) return `${Math.ceil(seconds / 60)} min restantes`;
  return `${Math.floor(seconds / 3_600)} h ${Math.ceil((seconds % 3_600) / 60)} min restantes`;
}

function progressFor(view: SkillRunView | undefined, now: number): {
  done: number;
  total: number;
  percent: number | null;
  etaSeconds: number | null;
} {
  if (!view) return { done: 0, total: 0, percent: null, etaSeconds: null };
  const total = view.steps.length;
  const done = view.steps.filter((step) => step.status === 'done').length;
  const percent = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : null;
  const startedAt = view.attempts.at(-1)?.startedAt;
  const started = startedAt ? Date.parse(startedAt) : Number.NaN;
  const elapsedSeconds = Number.isFinite(started) ? Math.max(0, (now - started) / 1_000) : 0;
  const etaSeconds = percent != null && done > 0 && done < total
    ? Math.max(0, Math.round((elapsedSeconds / done) * (total - done)))
    : percent === 100 ? 0 : null;
  return { done, total, percent, etaSeconds };
}

const TRANSPORT_LABELS: Record<SkillRunTransportState, string> = {
  connecting: 'Conectando',
  streaming: 'Transmissão ao vivo',
  degraded: 'Conexão degradada',
  closed: 'Acompanhamento encerrado',
};

type ViewMode = 'flow' | 'grid';

type InlineSavePending = {
  timer: number;
  resolve: () => void;
  reject: (reason?: unknown) => void;
};

const STATE_LABELS: Record<string, string> = {
  ready: 'Pronta',
  recommended: 'Pronta com ressalvas',
  almost: 'Quase pronta',
  locked: 'Bloqueada',
  not_applicable: 'Não se aplica',
  running: 'Em execução',
  needs_review: 'Aguardando revisão',
  done: 'Concluída',
  stale: 'Desatualizada',
  failed: 'Falhou',
  idle: 'Não iniciada',
};

function stateFor(evaluation: SkillEvaluation) {
  return evaluation.lifecycle === 'idle' ? evaluation.readiness : evaluation.lifecycle;
}

function evaluationsFromSnapshot(snapshot: ProjectStatusView, runs: SkillRun[]): SkillEvaluation[] {
  const readiness = {
    available: 'ready', recommended: 'recommended', almost: 'almost', blocked: 'locked',
    not_applicable: 'not_applicable', done: 'ready',
  } as const;
  return snapshot.skills.map((projected) => {
    const latest = runs.filter((run) => run.skillId === projected.skillId)
      .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))[0];
    // 23.W4.1 / audit 3.1: a successful run must not fall through to idle when the
    // server already marks the skill done (on-disk primary) or the run finished.
    const runtimeLifecycle = latest?.status === 'running' || latest?.status === 'queued' ? 'running'
      : latest?.status === 'needs_review' ? 'needs_review'
        : latest?.status === 'failed' ? 'failed'
          : latest?.status === 'done' || projected.state === 'done' ? 'done'
            : null;
    const activeLifecycle: SkillEvaluation['lifecycle'] = runtimeLifecycle
      ? runtimeLifecycle
      : projected.state === 'done' ? 'done' : 'idle';
    const missing = (role: string) => projected.requirements
      .filter((item) => item.role === role && item.status === 'missing').map((item) => item.name);
    const missingFields = missing('required_field');
    const missingArtifacts = missing('required_artifact');
    const missingAlternatives = missing('alternative');
    const recommendedMissing = projected.requirements
      .filter((item) => item.status === 'missing' && item.role.startsWith('recommended_')).map((item) => item.name);
    const action: SkillEvaluation['action'] = activeLifecycle === 'running' ? 'resume'
      : activeLifecycle === 'needs_review' ? 'review'
        : activeLifecycle === 'failed' ? 'resume'
          : activeLifecycle === 'done' ? 'open_result'
            : missingFields.length ? 'fill_field'
              : missingArtifacts.length ? 'open_artifact'
                : projected.state === 'available' || projected.state === 'recommended' ? 'run' : 'fill_field';
    return {
      skillId: projected.skillId, readiness: readiness[projected.state], lifecycle: activeLifecycle,
      missingFields, missingArtifacts, missingAlternatives, recommendedMissing,
      reason: projected.reason, action,
    };
  });
}

type JourneyRequirement = ProjectStatusView['skills'][number]['requirements'][number];
const PROJECT_BRIEF_SCHEMA = projectBriefSchema as unknown as BriefJsonSchema;

function requirementLabel(requirement: JourneyRequirement): string {
  return requirement.name.includes('.')
    ? briefFieldLabel(PROJECT_BRIEF_SCHEMA, requirement.name)
    : requirement.name;
}

function RequirementAction({
  requirement,
  projectId,
  inlinePath,
  onFieldSelect,
}: {
  requirement: JourneyRequirement;
  projectId: string;
  inlinePath: string | null;
  onFieldSelect: (path: string) => void;
}) {
  const label = requirementLabel(requirement);
  if (requirement.role.endsWith('_field') && requirement.name.includes('.')) {
    return (
      <button
        type="button"
        className="cms-requirement-action"
        aria-expanded={inlinePath === requirement.name}
        aria-controls={inlinePath === requirement.name ? inlineFieldId(requirement.name) : undefined}
        onClick={() => onFieldSelect(inlinePath === requirement.name ? '' : requirement.name)}
      >
        {label}<span>Falta completar</span>
      </button>
    );
  }
  if (requirement.role.endsWith('_artifact')) {
    return (
      <Link to="/projects/$projectId/artifacts" params={{ projectId }}>
        {label}<span>Falta completar</span>
      </Link>
    );
  }
  return <span>{label}<small>Falta completar</small></span>;
}

function ProjectJourneyRequirements({
  requirements,
  projectId,
  skillId,
  brief,
  inlinePath,
  onFieldSelect,
  onFieldSave,
}: {
  requirements: JourneyRequirement[];
  projectId: string;
  skillId: string;
  brief: ProjectBriefRevision;
  inlinePath: string | null;
  onFieldSelect: (path: string) => void;
  onFieldSave: (path: string, value: unknown) => Promise<void>;
}) {
  const missing = requirements.filter((requirement) => requirement.status === 'missing');
  const blockers = missing.filter((requirement) => requirement.role === 'required_field' || requirement.role === 'required_artifact');
  const alternatives = requirements.filter((requirement) => requirement.role === 'alternative');
  const alternativeSatisfied = alternatives.some((requirement) => requirement.status === 'met');
  const recommended = missing.filter((requirement) => requirement.role === 'recommended_field' || requirement.role === 'recommended_artifact');
  const completed = requirements.filter((requirement) => requirement.role !== 'alternative' && requirement.status === 'met');
  const headingId = `requirements-${skillId.replace(/[^a-z0-9-]/gi, '-')}`;

  function requirementItem(requirement: JourneyRequirement) {
    const canEditInline = requirement.role.endsWith('_field') && requirement.name.includes('.');
    return (
      <li key={`${requirement.role}:${requirement.name}`} className={inlinePath === requirement.name ? 'is-inline-open' : undefined}>
        <RequirementAction
          requirement={requirement}
          projectId={projectId}
          inlinePath={inlinePath}
          onFieldSelect={onFieldSelect}
        />
        {canEditInline && inlinePath === requirement.name ? (
          <InlineBriefField brief={brief} path={requirement.name} onClose={() => onFieldSelect('')} onSave={onFieldSave} />
        ) : null}
      </li>
    );
  }

  return (
    <section className="cms-detail-block cms-public-requirements" aria-labelledby={headingId}>
      <h3 id={headingId}>Antes de começar</h3>
      <p>{completed.length} {completed.length === 1 ? 'requisito atendido' : 'requisitos atendidos'}.</p>

      {blockers.length > 0 ? (
        <div className="cms-requirement-group">
          <h4>Para liberar esta etapa</h4>
          <ul>
            {blockers.map(requirementItem)}
          </ul>
        </div>
      ) : null}

      {alternatives.length > 0 ? (
        <div className="cms-requirement-group">
          <h4>{alternativeSatisfied ? 'Uma destas opções já foi atendida' : 'Escolha uma destas opções'}</h4>
          {alternativeSatisfied ? (
            <p role="status">Uma opção atendida. Esta condição já está liberada.</p>
          ) : (
            <>
              <p>Basta concluir uma opção para liberar esta etapa.</p>
              <ul>
                {alternatives.map(requirementItem)}
              </ul>
            </>
          )}
        </div>
      ) : null}

      {recommended.length > 0 ? (
        <div className="cms-requirement-group is-recommended">
          <h4>Recomendado para melhorar o resultado</h4>
          <ul>
            {recommended.map(requirementItem)}
          </ul>
        </div>
      ) : null}

      {completed.length > 0 ? (
        <details className="cms-requirements-completed">
          <summary>{completed.length} {completed.length === 1 ? 'item concluído' : 'itens concluídos'}</summary>
          <ul>
            {completed.map((requirement) => (
              <li key={`${requirement.role}:${requirement.name}`}>{requirementLabel(requirement)} <span>Concluído</span></li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}

function InlineBriefField({
  brief,
  path,
  onClose,
  onSave,
}: {
  brief: ProjectBriefRevision;
  path: string;
  onClose: () => void;
  onSave: (path: string, value: unknown) => Promise<void>;
}) {
  const saveRequestRef = useRef(0);
  const [touched, setTouched] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const definition = fieldDefinitionForPath(path);
  if (!definition) return null;

  const inputId = inlineFieldId(path);
  const labelId = `${inputId}-label`;
  const feedbackId = `${inputId}-feedback`;
  const label = briefFieldLabel(PROJECT_BRIEF_SCHEMA, path);
  const value = briefFieldValue(brief.data, path);
  const error = touched ? validateBriefField(definition, value) : null;

  return (
    <div className="cms-inline-brief-field" id={inputId} role="region" aria-labelledby={labelId}>
      <div className="cms-inline-brief-field__head">
        <div>
          <span className="cms-kicker">Preencher na Jornada</span>
          <strong id={labelId}>{label}</strong>
        </div>
        <button type="button" className="cms-inline-brief-field__close" onClick={onClose} aria-label={`Fechar edição de ${label}`}>
          Fechar
        </button>
      </div>
      <p>Complete este campo sem sair do mapa. A alteração é salva automaticamente no briefing.</p>
      <FieldControl
        id={`${inputId}-control`}
        labelledBy={labelId}
        definition={definition}
        value={value}
        disabled={false}
        describedBy={feedbackId}
        invalid={Boolean(error)}
        onChange={(nextValue) => {
          setTouched(true);
          setSaveState('saving');
          setSaveError(null);
          const requestId = saveRequestRef.current + 1;
          saveRequestRef.current = requestId;
          void onSave(path, nextValue)
            .then(() => {
              if (saveRequestRef.current === requestId) setSaveState('saved');
            })
            .catch((saveFailure: unknown) => {
              if (saveRequestRef.current !== requestId) return;
              setSaveState('error');
              setSaveError(saveFailure instanceof Error ? saveFailure.message : 'Falha ao salvar este campo.');
            });
        }}
      />
      <small id={feedbackId} className={error || saveError ? 'cms-inline-brief-field__feedback is-error' : 'cms-inline-brief-field__feedback'} role={error || saveError ? 'alert' : 'status'}>
        {error ?? saveError ?? (saveState === 'saving' ? 'Salvando...' : saveState === 'saved' ? 'Salvo automaticamente.' : 'Edite este campo para salvar.')}
      </small>
    </div>
  );
}

function SkillNode({
  evaluation,
  selected,
  onSelect,
}: {
  evaluation: SkillEvaluation;
  selected: boolean;
  onSelect: () => void;
}) {
  const skill = skillCatalog.skills.find((candidate) => candidate.id === evaluation.skillId);
  const state = stateFor(evaluation);
  return (
    <button
      type="button"
      className={`cms-skill-node is-${state} ${selected ? 'is-selected' : ''}`}
      aria-pressed={selected}
      onClick={onSelect}
    >
      <span className={`cms-state-dot is-${state}`} />
      <span className="cms-skill-node__copy">
        <strong>{skill?.title}</strong>
        <small>{STATE_LABELS[state]}</small>
      </span>
      {evaluation.lifecycle === 'done' ? <Icon name="check" size={13} /> : <Icon name="nav-arrow-right" size={13} />}
    </button>
  );
}

export function ProjectJourney({ projectId, selectedRunId }: { projectId: string; selectedRunId?: string }) {
  const revisions = useProjectStore((state) => state.briefRevisions);
  const brief = activeBriefFor(projectId, revisions);
  const allArtifacts = useProjectStore((state) => state.artifacts);
  const allRuns = useProjectStore((state) => state.skillRuns);
  const allCampaignPlans = useProjectStore((state) => state.campaignPlans);
  const artifacts = useMemo(() => allArtifacts.filter((artifact) => artifact.projectId === projectId), [allArtifacts, projectId]);
  const runs = useMemo(() => allRuns.filter((run) => run.projectId === projectId), [allRuns, projectId]);
  const planCampaignIds = useMemo(
    () => allCampaignPlans.filter((plan) => plan.projectId === projectId).map((plan) => plan.campaignId),
    [allCampaignPlans, projectId],
  );
  const updateBriefField = useProjectStore((state) => state.updateBriefField);
  const startRun = useProjectStore((state) => state.startSkillRun);
  const updateRun = useProjectStore((state) => state.updateSkillRun);
  const addArtifact = useProjectStore((state) => state.addArtifact);
  const upsertArtifact = useProjectStore((state) => state.upsertArtifact);
  // Seam opcional (QA-W2B1-02): dentro da boundary (modo real) as ações do
  // workspace persistem o skill run pelo repository; fora dela (demo/testes
  // isolados) é `null` e caímos no cache local — sem enfraquecer a persistência real.
  const workspaceActions = useOptionalProjectWorkspaceActions();
  const [viewMode, setViewMode] = useState<ViewMode>('flow');
  const [query, setQuery] = useState('');
  const [phase, setPhase] = useState('all');
  const [executing, setExecuting] = useState(false);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [journeySnapshot, setJourneySnapshot] = useState<ProjectStatusView | null>(null);
  const [journeyLoadState, setJourneyLoadState] = useState<'loading' | 'ready' | 'unavailable' | 'contract_mismatch'>('loading');
  const [contractMismatch, setContractMismatch] = useState<ProjectJourneyMismatchReport | null>(null);
  const [operatorInput, setOperatorInput] = useState('');
  const [researchMode, setResearchMode] = useState<'network' | 'offline' | 'hybrid'>('network');
  const [researchSource, setResearchSource] = useState<'google-search' | 'instagram-profile' | 'instagram-hashtag' | 'tiktok-profile' | 'tiktok-hashtag' | 'meta-ad-library' | 'public-url'>('google-search');
  const [researchTarget, setResearchTarget] = useState('');
  const [researchMaterial, setResearchMaterial] = useState('');
  const [researchSourceLabel, setResearchSourceLabel] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaTranscript, setMediaTranscript] = useState('');
  const [mediaLanguage, setMediaLanguage] = useState<'pt' | 'en' | 'es'>('pt');
  const [brandInputMode, setBrandInputMode] = useState<'none' | 'url' | 'moodboard'>('none');
  const [brandSourceUrl, setBrandSourceUrl] = useState('');
  const [moodboardImages, setMoodboardImages] = useState<string[]>([]);
  const [visualFormats, setVisualFormats] = useState<Array<'feed' | 'story' | 'square'>>(['feed', 'story', 'square']);
  const [visualVariants, setVisualVariants] = useState(1);
  const [visualTitle, setVisualTitle] = useState('');
  const [visualDescription, setVisualDescription] = useState('');
  const [visualCta, setVisualCta] = useState('Saiba mais');
  const [visualLinkDescription, setVisualLinkDescription] = useState('');
  const [elicitationAnswers, setElicitationAnswers] = useState<string[]>([]);
  // jobId com retry em voo — desabilita o botão Repetir (guard visual). O guard
  // duro (síncrono, contra double-click) vive em `retryInFlightRef`.
  const [retryingJobId, setRetryingJobId] = useState<string | null>(null);
  const retryInFlightRef = useRef<Set<string>>(new Set());
  // Live progress projection per jobId (SSE/polling). Persisted status/proposal
  // live in the store; this is the ephemeral timeline rehydrated on reload.
  const [runViews, setRunViews] = useState<Record<string, SkillRunView>>({});
  const [runTransportStates, setRunTransportStates] = useState<Record<string, SkillRunTransportState>>({});
  const [runClock, setRunClock] = useState(() => Date.now());
  const [inlineRequirementPath, setInlineRequirementPath] = useState<string | null>(null);
  const observedRef = useRef<Set<string>>(new Set());
  const unsubsRef = useRef<Map<string, () => void>>(new Map());
  const inlineSavePendingRef = useRef<Map<string, InlineSavePending>>(new Map());
  const inlineSaveLatestValuesRef = useRef<Map<string, unknown>>(new Map());
  const inlineSaveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const inlineSaveGenerationRef = useRef(0);

  // Início durável de um skill run: repository+cache em modo real (ações do
  // workspace presentes); só cache quando renderizado fora da boundary.
  const persistRunStart = useCallback(async (input: PersistSkillRunStartInput): Promise<SkillRun> => {
    if (workspaceActions) return workspaceActions.persistSkillRunStart(input);
    const runId = startRun(input.projectId, input.skillId, input.inputSnapshot);
    updateRun(runId, { status: 'running' });
    const run = useProjectStore.getState().skillRuns.find((candidate) => candidate.id === runId);
    if (!run) throw new Error('Skill run local não encontrado após criação.');
    return run;
  }, [workspaceActions, startRun, updateRun]);

  // Transição durável de um skill run: repository+cache em modo real; só cache
  // fora da boundary. Falha da escrita real é tratável (o journal do backend
  // permanece íntegro e a reidratação reconcilia), então é apenas superficializada.
  const persistRunUpdate = useCallback((runId: string, patch: UpdateSkillRunInput) => {
    if (workspaceActions) {
      void workspaceActions.persistSkillRunUpdate(runId, patch).catch((error: unknown) => {
        setRuntimeError(error instanceof Error ? error.message : 'Falha ao salvar o estado da execução.');
      });
    } else {
      updateRun(runId, toCacheRunPatch(patch));
    }
  }, [workspaceActions, updateRun]);

  const attach = useCallback((runId: string, jobId: string) => {
    if (observedRef.current.has(jobId)) return;
    observedRef.current.add(jobId);
    const release = () => {
      unsubsRef.current.get(jobId)?.();
      unsubsRef.current.delete(jobId);
      observedRef.current.delete(jobId);
    };
    const unsubscribe = observeSkillRun(jobId, {
      onSnapshot: (view) => {
        setRunViews((prev) => ({ ...prev, [jobId]: view }));
        // Terminal snapshots are reconciled exactly once by settleTerminal via
        // onDone/onError below. Only a recovered non-terminal needs this mirror.
        if (view.status === 'queued' || view.status === 'running') {
          persistRunUpdate(runId, { status: 'running', error: null });
        }
      },
      onProgress: (payload) => setRunViews((prev) => {
        const current = prev[jobId];
        if (!current) return prev;
        const steps = payload.step
          ? (() => {
              const idx = current.steps.findIndex((step) => step.id === payload.step!.id);
              const next = [...current.steps];
              if (idx >= 0) next[idx] = payload.step!;
              else next.push(payload.step!);
              return next;
            })()
          : current.steps;
        const logs = payload.log ? [...current.logs, payload.log] : current.logs;
        return { ...prev, [jobId]: { ...current, status: payload.status, attempt: payload.attempt, steps, logs } };
      }),
      onTransportChange: (state) => setRunTransportStates((prev) => ({ ...prev, [jobId]: state })),
      onDone: ({ proposal, skillHash }) => {
        // Persiste a transição terminal com a proposta e o skillHash REAL
        // devolvido pelo journal durável (QA-W2B1-02).
        persistRunUpdate(runId, {
          status: 'needs_review',
          skillHash,
          proposal: proposal as unknown as Record<string, unknown>,
        });
        release();
      },
      onError: (error, status) => {
        persistRunUpdate(runId, { status: status === 'cancelled' ? 'cancelled' : 'failed', error: error.reason });
        release();
      },
      onRecoveryError: (error) => {
        setRuntimeError(error.message);
        release();
      },
    });
    unsubsRef.current.set(jobId, unsubscribe);
  }, [persistRunUpdate]);

  // Resume non-terminal runs by jobId — no dependency on the original request (AC6).
  useEffect(() => {
    for (const run of runs) {
      if (run.status === 'running' || run.status === 'queued') {
        const jobId = jobIdOf(run);
        if (jobId) attach(run.id, jobId);
      }
    }
  }, [runs, attach]);

  // Tear down every stream only on unmount.
  useEffect(() => {
    const unsubs = unsubsRef.current;
    return () => {
      for (const unsubscribe of unsubs.values()) unsubscribe();
      unsubs.clear();
    };
  }, []);

  const loadJourneySnapshot = useCallback(async (signal?: AbortSignal, generation?: number): Promise<ProjectStatusView> => {
    // 23.W4.1 / audit 3.7 — AbortSignal on project switch: never apply a stale response.
    const snapshot = await fetchProjectStatus(projectId, signal);
    if (signal?.aborted) return snapshot;
    if (generation !== undefined && inlineSaveGenerationRef.current !== generation) return snapshot;
    setJourneySnapshot(snapshot);
    setJourneyLoadState('ready');
    return snapshot;
  }, [projectId]);

  const saveInlineField = useCallback(async (path: string, value: unknown): Promise<void> => {
    updateBriefField(projectId, path, value);
    inlineSaveLatestValuesRef.current.set(path, value);
    const previous = inlineSavePendingRef.current.get(path);
    if (previous) {
      window.clearTimeout(previous.timer);
      inlineSavePendingRef.current.delete(path);
      previous.resolve();
    }
    const generation = inlineSaveGenerationRef.current;
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        inlineSavePendingRef.current.delete(path);
        const saveOperation = {
          projectId,
          path,
          value: inlineSaveLatestValuesRef.current.get(path),
          generation,
        };
        const operation = inlineSaveQueueRef.current
          .catch(() => undefined)
          .then(async () => {
            if (inlineSaveGenerationRef.current !== saveOperation.generation) return;
            const latestValue = inlineSaveLatestValuesRef.current.has(saveOperation.path)
              ? inlineSaveLatestValuesRef.current.get(saveOperation.path)
              : saveOperation.value;
            updateBriefField(saveOperation.projectId, saveOperation.path, latestValue);
            if (workspaceActions?.flush) await workspaceActions.flush(saveOperation.projectId);
            if (inlineSaveGenerationRef.current !== saveOperation.generation) return;
            await loadJourneySnapshot(undefined, saveOperation.generation);
          });
        inlineSaveQueueRef.current = operation.catch(() => undefined);
        operation.then(resolve, reject);
      }, AUTOSAVE_DEBOUNCE_MS);
      inlineSavePendingRef.current.set(path, { timer, resolve, reject });
    });
  }, [loadJourneySnapshot, projectId, updateBriefField, workspaceActions]);

  useEffect(() => () => {
    inlineSaveGenerationRef.current += 1;
    for (const pending of inlineSavePendingRef.current.values()) {
      window.clearTimeout(pending.timer);
      pending.reject(new Error('Edição inline encerrada antes do salvamento.'));
    }
    inlineSavePendingRef.current.clear();
    inlineSaveLatestValuesRef.current.clear();
  }, [projectId]);

  useEffect(() => {
    const controller = new AbortController();
    setJourneySnapshot(null);
    setContractMismatch(null);
    setJourneyLoadState('loading');
    void loadJourneySnapshot(controller.signal)
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setJourneySnapshot(null);
        if (isProjectJourneyContractError(error)) {
          setContractMismatch(error.report);
          setJourneyLoadState('contract_mismatch');
          return;
        }
        setContractMismatch(null);
        setJourneyLoadState('unavailable');
      });
    return () => controller.abort();
  }, [loadJourneySnapshot]);

  const evaluations = useMemo(
    () => journeySnapshot ? evaluationsFromSnapshot(journeySnapshot, runs) : [],
    [journeySnapshot, runs],
  );
  const next = journeySnapshot?.decision.nextSkill
    ? evaluations.find((evaluation) => evaluation.skillId === journeySnapshot.decision.nextSkill?.id)
    : undefined;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedEvaluation = evaluations.find((evaluation) => evaluation.skillId === selectedId)
    ?? next
    ?? evaluations[0];
  const selectedSkill = skillCatalog.skills.find((skill) => skill.id === selectedEvaluation?.skillId);
  const selectedJourneySkill = journeySnapshot?.skills.find((skill) => skill.skillId === selectedEvaluation?.skillId);
  const selectedParity = selectedEvaluation ? executionParityForSkill(selectedEvaluation.skillId) : null;

  // Latest run of the selected skill (guarded so the hooks below stay above the
  // early return — rules of hooks). Drives the two-phase approval review.
  const latestRunForSelected = selectedEvaluation
    ? (() => {
        const skillRuns = runs.filter((run) => run.skillId === selectedEvaluation.skillId);
        const supersededCheckpoints = new Set(
          skillRuns
            .map((run) => run.inputSnapshot?.elicitationParentRunId)
            .filter((runId): runId is string => typeof runId === 'string' && runId.length > 0),
        );
        return skillRuns
          .filter((run) => !supersededCheckpoints.has(run.id))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.updatedAt.localeCompare(a.updatedAt))[0];
      })()
    : undefined;
  const selectedProposal = latestRunForSelected && isSkillProposal(latestRunForSelected.proposal)
    ? latestRunForSelected.proposal
    : null;
  const pendingQuestions = latestRunForSelected?.status === 'needs_review' && selectedProposal
    ? pendingElicitationQuestions(selectedProposal.questions)
    : [];

  useEffect(() => {
    setElicitationAnswers([]);
  }, [latestRunForSelected?.id]);

  useEffect(() => {
    setInlineRequirementPath(null);
  }, [selectedEvaluation?.skillId]);

  useEffect(() => {
    const status = latestRunForSelected?.status;
    if (status !== 'running' && status !== 'queued') return undefined;
    const timer = window.setInterval(() => setRunClock(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, [latestRunForSelected?.id, latestRunForSelected?.status]);

  const [approvalPlan, setApprovalPlan] = useState<ApprovalPlan | null>(null);
  const [approvalPlanLoading, setApprovalPlanLoading] = useState(false);
  const [approvalBusy, setApprovalBusy] = useState(false);
  const [approvalError, setApprovalError] = useState<string | null>(null);

  const reviewRunId = latestRunForSelected?.status === 'needs_review' ? latestRunForSelected.id : undefined;
  const reviewRunRevision = latestRunForSelected?.proposalRevision;

  // Phase 1 (real mode): fetch the accurate filesystem plan for the proposal in
  // review. Demo mode (no workspace actions) skips the backend and reviews locally.
  useEffect(() => {
    if (!workspaceActions || !reviewRunId) {
      setApprovalPlan(null);
      return;
    }
    const run = latestRunForSelected;
    if (!run || !isSkillProposal(run.proposal)) {
      setApprovalPlan(null);
      return;
    }
    if (pendingElicitationQuestions(run.proposal.questions).length > 0) {
      setApprovalPlan(null);
      return;
    }
    const skill = skillCatalog.skills.find((candidate) => candidate.id === run.skillId);
    const artifacts = resolveApprovalArtifacts(run.proposal, {
      artifactType: skill?.primaryArtifacts[0] ?? run.skillId,
      title: skill?.title ?? run.skillId,
      path: `generated/${run.skillId}/${run.id}.md`,
    });
    if (artifacts.length === 0) {
      setApprovalPlan(null);
      return;
    }
    let active = true;
    setApprovalPlanLoading(true);
    setApprovalError(null);
    planArtifactApproval({ skillRunId: run.id, artifacts })
      .then((result) => {
        if (active) setApprovalPlan(result);
      })
      .catch((error: unknown) => {
        if (active) {
          setApprovalPlan(null);
          setApprovalError(error instanceof Error ? error.message : 'Falha ao planejar a aprovação.');
        }
      })
      .finally(() => {
        if (active) setApprovalPlanLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the run identity + revision, not the recomputed object.
  }, [workspaceActions, reviewRunId, reviewRunRevision]);

  const phases = [...new Set(skillCatalog.skills.map((skill) => skill.phase))];
  const filtered = evaluations.filter((evaluation) => {
    const skill = skillCatalog.skills.find((candidate) => candidate.id === evaluation.skillId);
    const matchesQuery = !query.trim() || `${skill?.title} ${skill?.description}`.toLowerCase().includes(query.trim().toLowerCase());
    const matchesPhase = phase === 'all' || skill?.phase === phase;
    return matchesQuery && matchesPhase;
  });
  const grouped = phases
    .map((phaseName) => ({
      phase: phaseName,
      skills: filtered.filter((evaluation) => skillCatalog.skills.find((skill) => skill.id === evaluation.skillId)?.phase === phaseName),
    }))
    .filter((group) => group.skills.length > 0);

  if (!brief) return null;
  if (journeyLoadState === 'contract_mismatch' && contractMismatch) {
    return (
      <div className="asx-page cms-page">
        <section
          className="cms-section"
          role="status"
          aria-label="Jornada em modo somente-leitura por divergência de contrato"
        >
          <span className="cms-kicker">Contrato público · somente-leitura</span>
          <h1>Jornada em modo somente-leitura</h1>
          <p>
            Divergência de pin/contrato detectada. A jornada permanece visível com diagnóstico;
            ações de escrita e execução ficam bloqueadas até realinhar a release pública
            ({contractMismatch.pinnedRelease}).
          </p>
          <p><strong>{contractMismatch.summary}</strong></p>
          <div className="cms-table-wrap" role="region" aria-label="Relatório de divergência de contrato">
            <table>
              <thead>
                <tr>
                  <th scope="col">Arquivo</th>
                  <th scope="col">Campo</th>
                  <th scope="col">Esperado</th>
                  <th scope="col">Encontrado</th>
                </tr>
              </thead>
              <tbody>
                {contractMismatch.mismatches.map((entry) => (
                  <tr key={`${entry.file}:${entry.field}:${entry.expected}:${entry.found}`}>
                    <td><code>{entry.file}</code></td>
                    <td><code>{entry.field}</code></td>
                    <td><code>{entry.expected}</code></td>
                    <td><code>{entry.found}</code></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    );
  }
  if (journeyLoadState !== 'ready' || !journeySnapshot || !selectedEvaluation || !selectedSkill) {
    const loading = journeyLoadState === 'loading';
    return (
      <div className="asx-page cms-page">
        <section
          className="cms-section"
          role="status"
          aria-label={loading ? 'Carregando contrato público' : 'Jornada indisponível'}
        >
          <span className="cms-kicker">Contrato público</span>
          <h1>{loading ? 'Carregando contrato público' : 'Jornada indisponível'}</h1>
          <p>{loading
            ? 'Aguardando o snapshot determinístico do serviço.'
            : 'O snapshot público está ausente ou inválido. Nenhuma regra local foi usada.'}</p>
        </section>
      </div>
    );
  }
  const briefRevisionId = brief.id;
  const briefWorkspaceId = brief.workspaceId;
  const briefData = brief.data as unknown as Record<string, unknown>;
  const activeSkill = selectedSkill;
  const isExternalResearchSelected = ['avatar-funil', 'espiao-do-concorrente', 'trend-hunting', 'conteudo-funil', 'criativos-funil'].includes(selectedEvaluation.skillId);
  const isMediaIntakeSelected = ['conteudo-funil', 'criativos-funil'].includes(selectedEvaluation.skillId);
  const isBrandDesignSelected = selectedEvaluation.skillId === 'design-md';
  const isVisualProductionSelected = ['criativos-funil', 'mockup-produto-funil'].includes(selectedEvaluation.skillId);

  const selectedState = stateFor(selectedEvaluation);
  const sectionId = selectedEvaluation.missingFields[0]?.split('.')[0] ?? 'project';
  const latestRun = latestRunForSelected;
  const latestJobId = latestRun ? jobIdOf(latestRun) : undefined;
  const latestLiveView = latestJobId ? runViews[latestJobId] : undefined;
  const latestTransport = latestJobId ? runTransportStates[latestJobId] : undefined;
  const latestRunProgress = latestRun && (latestRun.status === 'running' || latestRun.status === 'queued')
    ? progressFor(latestLiveView, runClock)
    : null;

  // Two-phase approval review data (AC1): the exact artifacts the human approves
  // + the downstream artifacts this decision would invalidate (client graph).
  const reviewProposal = selectedProposal;
  const hasVisualBatch = reviewProposal?.artifacts.some((artifact) => artifact.artifactType === 'creativeFactoryBatch') ?? false;
  const reviewArtifacts: ApprovalArtifactInput[] = reviewProposal
    ? resolveApprovalArtifacts(reviewProposal, {
        artifactType: activeSkill.primaryArtifacts[0] ?? activeSkill.id,
        title: activeSkill.title,
        path: `generated/${activeSkill.id}/${latestRun!.id}.md`,
      })
    : [];
  const invalidations = latestRun ? buildInvalidations(latestRun.skillId, artifacts) : [];

  async function executeRun(customOperatorInput?: string, elicitationParentRunId?: string) {
    setRuntimeError(null);
    setExecuting(true);
    try {
      const confirmedArtifacts = artifacts.filter((artifact) => artifact.verification === 'confirmed');
      const artifactContext = [
        ...confirmedArtifacts.map((artifact) => ({
          artifactType: artifact.artifactType,
          title: artifact.title,
          path: artifact.path,
          content: artifact.content,
        })),
        ...(elicitationParentRunId && reviewProposal ? reviewProposal.artifacts.map((artifact) => ({
          artifactType: artifact.artifactType,
          title: artifact.title,
          path: artifact.path,
          content: artifact.content,
        })) : []),
      ].filter((artifact, index, collection) => collection.findIndex((candidate) => candidate.artifactType === artifact.artifactType && candidate.path === artifact.path) === index);
      const trafficCampaignId = resolveTrafficCampaignId(confirmedArtifacts, planCampaignIds);
      const trafficScopedArtifacts = artifactsScopedToCampaign(confirmedArtifacts, trafficCampaignId);
      const workflowBlock = trafficWorkflowBlockReason(selectedEvaluation.skillId, trafficScopedArtifacts);
      if (workflowBlock) {
        setRuntimeError(workflowBlock);
        return;
      }
      const trafficPanel = buildTrafficPanelContext(confirmedArtifacts, trafficCampaignId);
      const shouldCollectExternalResearch = isExternalResearchSelected && !elicitationParentRunId;
      if (shouldCollectExternalResearch && researchMode !== 'offline' && !researchTarget.trim()) {
        setRuntimeError('Informe o alvo da coleta externa.');
        return;
      }
      if (shouldCollectExternalResearch && researchMode !== 'network' && !researchMaterial.trim()) {
        setRuntimeError('Cole o material que será analisado no modo offline ou híbrido.');
        return;
      }
      const researchProvider = researchSource === 'meta-ad-library'
        ? 'meta'
        : researchSource === 'public-url'
          ? 'public-url'
          : 'apify';
      const externalResearch = shouldCollectExternalResearch
        ? {
            mode: researchMode,
            query: researchTarget.trim() || undefined,
            pastedMaterial: researchMode === 'network' ? undefined : researchMaterial.trim(),
            pastedSourceLabel: researchMode === 'network' ? undefined : researchSourceLabel.trim() || 'Material fornecido no painel',
            sources: researchMode === 'offline' ? [] : [{
              id: `${researchSource}-primary`,
              provider: researchProvider,
              kind: researchSource,
              target: researchTarget.trim(),
              limit: 10,
            }],
            maxBillableCalls: researchMode === 'offline' ? 0 : 1,
          }
        : undefined;
      if (isVisualProductionSelected && (!visualTitle.trim() || !visualDescription.trim() || !visualCta.trim())) {
        setRuntimeError('Informe o título, o briefing e o CTA da peça visual.');
        return;
      }
      if (isVisualProductionSelected && visualFormats.length === 0) {
        setRuntimeError('Selecione ao menos um formato visual.');
        return;
      }
      const visualProduction = isVisualProductionSelected ? {
        formats: visualFormats,
        archetypes: selectedEvaluation.skillId === 'mockup-produto-funil'
          ? ['mockup_product']
          : ['dark_editorial', 'light_clean', 'didactic_compare'],
        variants: visualVariants,
        items: [{ id: 'visual-1', title: visualTitle.trim(), description: visualDescription.trim() }],
        cta: visualCta.trim(),
        ...(visualLinkDescription.trim() ? { linkDescription: visualLinkDescription.trim() } : {}),
        personas: [],
        likenessAuthorizations: [],
      } : undefined;
      const mediaIntake = isMediaIntakeSelected && mediaUrl.trim() ? {
        items: [{
          id: 'media-primary',
          role: selectedEvaluation.skillId === 'criativos-funil' ? 'competitor-ad' : 'reference-content',
          source: { origin: 'url', url: mediaUrl.trim() },
          pastedTranscript: mediaTranscript.trim() || undefined,
          language: mediaLanguage,
        }],
      } : undefined;
      if (isBrandDesignSelected && brandInputMode === 'url' && !brandSourceUrl.trim()) {
        setRuntimeError('Informe a URL pública da marca.');
        return;
      }
      if (isBrandDesignSelected && brandInputMode === 'moodboard' && moodboardImages.length === 0) {
        setRuntimeError('Selecione ao menos uma imagem para o moodboard.');
        return;
      }
      if (isBrandDesignSelected && brandInputMode === 'none'
        && (selectedEvaluation.missingFields.length > 0 || selectedEvaluation.missingAlternatives.length > 0)) {
        setRuntimeError('Escolha uma URL pública ou um moodboard, ou complete a referência visual no briefing.');
        return;
      }
      const brandDesign = isBrandDesignSelected && brandInputMode !== 'none'
        ? brandInputMode === 'url'
          ? { mode: 'url', url: brandSourceUrl.trim(), maxBytes: 1_000_000 }
          : { mode: 'moodboard', images: moodboardImages.map((data) => ({ kind: 'base64', data })), maxImageBytes: 2 * 1024 * 1024 }
        : undefined;
      // Persist + 202 first (AC1): we get a durable jobId before the long run.
      const start = await startSkillRun(selectedEvaluation.skillId, {
        workspaceId: briefWorkspaceId,
        projectId,
        brief: briefData,
        context: {
          artifacts: artifactContext,
          trafficPanel,
          ...(externalResearch ? { externalResearch } : {}),
          ...(mediaIntake ? { mediaIntake } : {}),
          ...(brandDesign ? { brandDesign } : {}),
          ...(visualProduction ? { visualProduction } : {}),
        },
        operatorInput: customOperatorInput?.trim() || operatorInput.trim() || undefined,
      });
      // Pointer durável da UI (QA-W2B1-02): grava o skill run pelo repository
      // carregando o jobId, ANTES de reatar. Se o pointer falhar, o job de
      // backend já é durável → compensa cancelando-o para não deixar órfão rodando.
      let run: SkillRun;
      try {
        run = await persistRunStart({
          projectId,
          skillId: selectedEvaluation.skillId,
          inputSnapshot: {
            briefRevisionId,
            artifactIds: confirmedArtifacts.map((artifact) => artifact.id),
            jobId: start.jobId,
            ...(elicitationParentRunId ? { elicitationParentRunId } : {}),
            ...(elicitationParentRunId && customOperatorInput ? { elicitationHistory: customOperatorInput } : {}),
          },
        });
      } catch {
        try {
          await cancelSkillRun(start.jobId);
        } catch {
          // best-effort: o journal registra o cancelamento; nada a recuperar aqui.
        }
        throw new Error('Não foi possível registrar a execução para retomada. A execução foi cancelada; tente de novo.');
      }
      if (elicitationParentRunId) {
        if (workspaceActions) await workspaceActions.supersedeSkillRun(elicitationParentRunId, run.id);
        else updateRun(elicitationParentRunId, { status: 'cancelled', error: `Continuação registrada no run ${run.id}.` });
      }
      attach(run.id, start.jobId);
      setElicitationAnswers([]);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Falha ao executar a skill.';
      setRuntimeError(message);
    } finally {
      setExecuting(false);
    }
  }

  async function continueElicitation() {
    if (!latestRun || !reviewProposal || pendingQuestions.length === 0) return;
    try {
      const round = buildElicitationContinuation({
        skillId: latestRun.skillId,
        priorSummary: reviewProposal.summary,
        questions: pendingQuestions,
        answers: pendingQuestions.map((_, index) => elicitationAnswers[index] ?? ''),
      });
      const continuation = appendElicitationHistory(latestRun.inputSnapshot.elicitationHistory, round);
      setRuntimeError(null);
      await executeRun(continuation, latestRun.id);
    } catch (error) {
      setRuntimeError(error instanceof Error ? error.message : 'Falha ao continuar a elicitação.');
    }
  }

  async function cancelRun(run: SkillRun) {
    const jobId = jobIdOf(run);
    if (!jobId) return;
    setRuntimeError(null);
    try {
      if (workspaceActions) {
        const before = await getSkillRunView(jobId);
        if (before.status === 'succeeded' || before.status === 'failed' || before.status === 'cancelled') {
          throw new Error(`A execução já está em estado terminal (${before.status}). Atualize a jornada antes de agir.`);
        }
      }
      await cancelSkillRun(jobId);
      if (workspaceActions) {
        const confirmed = await getSkillRunView(jobId);
        if (confirmed.status !== 'cancelled') {
          throw new Error('O journal não confirmou o cancelamento. A jornada foi mantida sem alteração.');
        }
      }
      persistRunUpdate(run.id, { status: 'cancelled', error: null });
      unsubsRef.current.get(jobId)?.();
      unsubsRef.current.delete(jobId);
      observedRef.current.delete(jobId);
    } catch (error) {
      setRuntimeError(error instanceof Error ? error.message : 'Falha ao cancelar a execução.');
    }
  }

  async function retryRun(run: SkillRun) {
    const jobId = jobIdOf(run);
    if (!jobId) return;
    // Guard duro síncrono (QA-W2B1-01): um double-click não pode emitir dois
    // POST /retry concorrentes deste cliente. O `retryInFlightRef` fecha a janela
    // antes de qualquer re-render; `retryingJobId` desabilita o botão.
    if (retryInFlightRef.current.has(jobId)) return;
    retryInFlightRef.current.add(jobId);
    setRetryingJobId(jobId);
    setRuntimeError(null);
    try {
      const before = workspaceActions ? await getSkillRunView(jobId) : null;
      if (before && !['succeeded', 'failed', 'cancelled'].includes(before.status)) {
        throw new Error(`Retry recusado: o journal está em ${before.status}. Atualize a jornada.`);
      }
      const retry = await retrySkillRun(jobId);
      if (before && retry.attempt <= before.attempt) {
        throw new Error('Retry recusado: a nova tentativa não avançou o histórico autoritativo.');
      }
      persistRunUpdate(run.id, { status: 'running', error: null });
      observedRef.current.delete(jobId);
      unsubsRef.current.get(jobId)?.();
      unsubsRef.current.delete(jobId);
      attach(run.id, jobId);
    } catch (error) {
      setRuntimeError(error instanceof Error ? error.message : 'Falha ao repetir a execução.');
    } finally {
      retryInFlightRef.current.delete(jobId);
      setRetryingJobId((current) => (current === jobId ? null : current));
    }
  }

  // Phase 2 — approve. Real mode routes the whole transaction through the BFF
  // saga (materialize + DB + audit, one proposal hash across surfaces), then
  // mirrors the authoritative result into the cache. Demo mode materializes
  // locally (cache-only), keeping the same UX.
  async function approveProposal() {
    const run = latestRun;
    if (!run || !reviewProposal || reviewArtifacts.length === 0) return;
    const approvalArtifacts = [...artifacts, ...reviewArtifacts];
    const trafficCampaignId = resolveTrafficCampaignId(approvalArtifacts, planCampaignIds);
    const workflowBlock = trafficApprovalBlockReason(
      run.skillId,
      artifactsScopedToCampaign(approvalArtifacts, trafficCampaignId),
    );
    if (workflowBlock) {
      setApprovalError(workflowBlock);
      return;
    }
    setApprovalError(null);
    setApprovalBusy(true);
    try {
      if (workspaceActions) {
        if (!approvalPlan) throw new Error('O plano de aprovação ainda está carregando.');
        const record = await decideArtifactApproval({
          skillRunId: run.id,
          decision: 'approve',
          expectedProposalHash: approvalPlan.proposalHash,
          expectedProposalRevision: approvalPlan.proposalRevision,
          idempotencyKey: makeIdempotencyKey(run.id, approvalPlan.proposalHash, 'approve'),
          artifacts: reviewArtifacts,
        });
        // The BFF is the SOT and already persisted; mirror it into the cache.
        const now = new Date().toISOString();
        for (const entry of record.plan) {
          upsertArtifact({
            id: entry.artifactId,
            workspaceId: run.workspaceId,
            projectId,
            artifactType: entry.artifactType,
            title: entry.title,
            path: entry.path,
            format: entry.format as ProjectArtifact['format'],
            state: 'confirmed',
            verification: 'confirmed',
            source: 'skill_run',
            skillRunId: run.id,
            ...(entry.contentHash ? { hash: entry.contentHash } : {}),
            ...(entry.contentEncoding === 'base64' ? {} : { content: entry.content }),
            createdAt: now,
            updatedAt: now,
          }, false);
        }
        updateRun(run.id, { status: 'done', proposalHash: record.proposalHash });
      } else {
        for (const artifact of reviewArtifacts) {
          addArtifact({
            workspaceId: run.workspaceId,
            projectId,
            artifactType: artifact.artifactType,
            title: artifact.title,
            path: artifact.path,
            format: artifact.format as ProjectArtifact['format'],
            state: 'confirmed',
            verification: 'confirmed',
            source: 'skill_run',
            skillRunId: run.id,
            content: artifact.content,
          });
        }
        updateRun(run.id, { status: 'done' });
      }
    } catch (error) {
      setApprovalError(error instanceof Error ? error.message : 'Falha ao aprovar a proposta.');
    } finally {
      setApprovalBusy(false);
    }
  }

  // Phase 2 — reject. Persists the decision (skill_run → cancelled) WITHOUT
  // writing any file (AC5). Real mode records it through the BFF; demo cache-only.
  async function rejectProposal() {
    const run = latestRun;
    // Guard against a stale/non-`needs_review` run (P3-02): the button is
    // already gated by the UI, but a decision must never be issued outside it.
    if (!run || run.status !== 'needs_review') return;
    setApprovalError(null);
    setApprovalBusy(true);
    try {
      if (workspaceActions) {
        if (!approvalPlan) throw new Error('O plano de aprovação ainda está carregando.');
        await decideArtifactApproval({
          skillRunId: run.id,
          decision: 'reject',
          expectedProposalHash: approvalPlan.proposalHash,
          expectedProposalRevision: approvalPlan.proposalRevision,
          idempotencyKey: makeIdempotencyKey(run.id, approvalPlan.proposalHash, 'reject'),
        });
      }
      // Cache reflection only AFTER the real-mode decision is persisted (or in
      // demo mode, where there is no backend to persist against) — the cache
      // must never claim `cancelled` before the BFF confirms it (P3-02).
      updateRun(run.id, { status: 'cancelled' });
    } catch (error) {
      setApprovalError(error instanceof Error ? error.message : 'Falha ao rejeitar a proposta.');
    } finally {
      setApprovalBusy(false);
    }
  }

  // Editing creates a NEW proposal revision (AC5): bumping the revision + hash
  // invalidates any stale in-flight approval that still carries the old ones.
  async function editProposal(edited: ApprovalArtifactInput[]) {
    const run = latestRun;
    if (!run || !reviewProposal) return;
    setApprovalError(null);
    setApprovalBusy(true);
    try {
      const editedProposal: SkillProposal = {
        ...reviewProposal,
        artifacts: edited.map((artifact) => ({
          artifactType: artifact.artifactType,
          title: artifact.title,
          path: artifact.path,
          format: artifact.format,
          content: artifact.content,
        })),
      };
      const nextRevision = (run.proposalRevision ?? 1) + 1;
      if (workspaceActions) {
        const nextPlan = await planArtifactApproval({ skillRunId: run.id, artifacts: edited });
        await workspaceActions.persistSkillRunUpdate(run.id, {
          proposal: editedProposal as unknown as Record<string, unknown>,
          proposalHash: nextPlan.proposalHash,
          proposalRevision: nextRevision,
          expectedProposalRevision: run.proposalRevision ?? 1,
        });
        // The persisted revision is the new authoritative one for the approval gate.
        setApprovalPlan({ ...nextPlan, proposalRevision: nextRevision });
      } else {
        updateRun(run.id, {
          proposal: editedProposal as unknown as Record<string, unknown>,
          proposalRevision: nextRevision,
        } as Partial<SkillRun>);
      }
    } catch (error) {
      setApprovalError(error instanceof Error ? error.message : 'Falha ao editar a proposta.');
    } finally {
      setApprovalBusy(false);
    }
  }

  return (
    <div className="asx-page cms-page cms-journey-page">
      <div className="asx-page-head">
        <div>
          <div className="asx-page-head__eyebrow">Jornada · {skillCatalog.skills.length} skills</div>
          <h1 className="asx-page-head__title">Mapa do <em>trabalho</em></h1>
        </div>
        <div className="cms-segmented" aria-label="Visualização">
          <button type="button" className={viewMode === 'flow' ? 'is-active' : ''} aria-pressed={viewMode === 'flow'} onClick={() => setViewMode('flow')} title="Fluxo" aria-label="Fluxo">
            <Icon name="network" size={15} />
          </button>
          <button type="button" className={viewMode === 'grid' ? 'is-active' : ''} aria-pressed={viewMode === 'grid'} onClick={() => setViewMode('grid')} title="Grade" aria-label="Grade">
            <Icon name="view-grid" size={15} />
          </button>
        </div>
      </div>

      <TrafficSimulationBanner />

      <ProjectActivity projectId={projectId} journeySnapshot={journeySnapshot} selectedRunId={selectedRunId} />

      <div className="cms-journey-toolbar">
        <label className="cms-search-control">
          <Icon name="search" size={14} />
          <input aria-label="Buscar skill" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar skill" />
        </label>
        <select className="al-input" value={phase} onChange={(event) => setPhase(event.target.value)} aria-label="Filtrar por fase">
          <option value="all">Todas as fases</option>
          {phases.map((phaseName) => <option key={phaseName} value={phaseName}>{phaseName}</option>)}
        </select>
        <div className="cms-journey-summary">
          <span><i className="cms-state-dot is-done" />{evaluations.filter((item) => item.lifecycle === 'done').length} concluídas</span>
          <span><i className="cms-state-dot is-ready" />{evaluations.filter((item) => item.lifecycle === 'idle' && ['ready', 'recommended'].includes(item.readiness)).length} prontas</span>
          <span><i className="cms-state-dot is-locked" />{evaluations.filter((item) => item.readiness === 'locked').length} bloqueadas</span>
        </div>
      </div>

      <div className="cms-journey-layout">
        <section className={`cms-skill-map is-${viewMode}`} aria-label="Mapa de skills">
          {viewMode === 'flow' ? grouped.map((group, groupIndex) => (
            <div key={group.phase} className="cms-skill-phase">
              <div className="cms-skill-phase__head">
                <span>{String(groupIndex + 1).padStart(2, '0')}</span>
                <div><strong>{group.phase}</strong><small>{group.skills.length} skills</small></div>
              </div>
              <div className="cms-skill-phase__nodes">
                {group.skills.map((evaluation) => (
                  <SkillNode
                    key={evaluation.skillId}
                    evaluation={evaluation}
                    selected={selectedEvaluation.skillId === evaluation.skillId}
                    onSelect={() => setSelectedId(evaluation.skillId)}
                  />
                ))}
              </div>
            </div>
          )) : (
            <div className="cms-skill-grid">
              {filtered.map((evaluation) => (
                <SkillNode
                  key={evaluation.skillId}
                  evaluation={evaluation}
                  selected={selectedEvaluation.skillId === evaluation.skillId}
                  onSelect={() => setSelectedId(evaluation.skillId)}
                />
              ))}
            </div>
          )}
        </section>

        <aside className="cms-skill-detail">
          <div className="cms-skill-detail__status">
            <span className={`cms-state-dot is-${selectedState}`} />
            {STATE_LABELS[selectedState]}
          </div>
          <span className="cms-kicker">{selectedSkill.phase} · {selectedSkill.level}</span>
          <h2>{selectedSkill.title}</h2>
          <p>{selectedSkill.description}</p>

          {selectedParity ? (
            <div className={`cms-skill-parity is-${selectedParity.parity}`}>
              <Icon name={selectedParity.parity === 'full_e2e' ? 'check-circle' : 'info-circle'} size={15} />
              <div>
                <strong>{SKILL_PARITY_LABELS[selectedParity.parity]}</strong>
                <span>{SKILL_PARITY_DESCRIPTIONS[selectedParity.parity]}</span>
              </div>
            </div>
          ) : null}

          {selectedParity && selectedParity.missingCapabilities.length > 0 ? (
            <div className="cms-detail-block cms-parity-gaps">
              <strong>Para equivalência completa</strong>
              {selectedParity.parity === 'partial' ? (
                <ul>
                  {selectedParity.missingCapabilities.map((capability) => (
                    <li key={capability}>{capabilityGapLabel(capability)}</li>
                  ))}
                </ul>
              ) : (
                <span>{SKILL_ADAPTER_GAP_LABELS[selectedParity.adapter]}</span>
              )}
            </div>
          ) : null}

          {selectedSkill.guard ? (
            <div className="cms-skill-guard">
              <Icon name="shield-check" size={15} />
              <span>{selectedSkill.guard}</span>
            </div>
          ) : null}

          {selectedJourneySkill?.requirements.length ? (
            <ProjectJourneyRequirements
              requirements={selectedJourneySkill.requirements}
              projectId={projectId}
              skillId={selectedJourneySkill.skillId}
              brief={brief}
              inlinePath={inlineRequirementPath}
              onFieldSelect={(path) => setInlineRequirementPath(path || null)}
              onFieldSave={saveInlineField}
            />
          ) : null}

          {latestRun ? (
            <div className={`cms-run-status is-${latestRun.status} ${latestTransport === 'degraded' ? 'is-degraded' : ''}`} aria-live="polite">
              <div className="cms-run-status__heading">
                <span>Execução</span>
                {(latestRun.status === 'running' || latestRun.status === 'queued') ? (
                  <small className={`cms-run-transport is-${latestTransport ?? 'connecting'}`}>
                    <i className="cms-run-loader" aria-hidden="true" />
                    {TRANSPORT_LABELS[latestTransport ?? 'connecting']}
                  </small>
                ) : null}
              </div>
              <strong>{STATE_LABELS[latestRun.status] ?? latestRun.status}</strong>
              {latestRunProgress ? (
                <div className="cms-run-progress" role="status" aria-label="Progresso da execução" aria-atomic="true">
                  <div className="cms-run-progress__meta">
                    <span>{latestRunProgress.percent == null ? 'Aguardando primeira etapa' : `${latestRunProgress.percent}% concluído`}</span>
                    <span>{latestRunProgress.total > 0 ? `${latestRunProgress.done} de ${latestRunProgress.total} etapas` : 'Etapas sendo preparadas'}</span>
                  </div>
                  <div className={`cms-run-progress__track ${latestRunProgress.percent == null ? 'is-indeterminate' : ''}`} role="progressbar" aria-label="Progresso da execução" aria-valuemin={0} aria-valuemax={100} aria-valuenow={latestRunProgress.percent ?? undefined}>
                    <span style={latestRunProgress.percent == null ? undefined : { width: `${latestRunProgress.percent}%` }} />
                  </div>
                  <div className="cms-run-progress__details">
                    <span>{currentStepLabel(latestLiveView) ?? 'Preparando execução'}</span>
                    <span>{formatRemainingTime(latestRunProgress.etaSeconds)}</span>
                  </div>
                  {latestTransport === 'degraded' ? (
                    <small className="cms-run-progress__notice">Conexão instável. Continuamos conferindo o journal e atualizamos esta tela assim que houver novidade.</small>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          {latestRun && (latestRun.status === 'running' || latestRun.status === 'queued') && latestJobId ? (
            <div className="cms-run-controls">
              <Button size="sm" variant="outline" onClick={() => void cancelRun(latestRun)}>
                <Icon name="cancel" size={12} /> Cancelar
              </Button>
            </div>
          ) : null}

          {latestRun && (latestRun.status === 'failed' || latestRun.status === 'cancelled') && latestJobId ? (
            <div className="cms-run-controls">
              {latestRun.error ? <span className="cms-inline-error">{latestRun.error}</span> : null}
              <Button size="sm" variant="outline" disabled={retryingJobId === latestJobId} onClick={() => void retryRun(latestRun)}>
                <Icon name="refresh-double" size={12} /> Repetir
              </Button>
            </div>
          ) : null}

          {latestRun?.status === 'needs_review' && reviewProposal && pendingQuestions.length > 0 ? (
            <section className="cms-elicitation" aria-label="Perguntas pendentes da skill">
              <div>
                <strong>Decisões necessárias</strong>
                <span>{reviewProposal.summary}</span>
              </div>
              {pendingQuestions.map((question, index) => (
                <label key={question}>
                  <span>{question}</span>
                  <textarea
                    value={elicitationAnswers[index] ?? ''}
                    onChange={(event) => setElicitationAnswers((current) => {
                      const next = [...current];
                      next[index] = event.target.value;
                      return next;
                    })}
                  />
                </label>
              ))}
              <Button onClick={() => void continueElicitation()} disabled={executing}>
                <Icon name={executing ? 'refresh-double' : 'nav-arrow-right'} size={13} />
                {executing ? 'Continuando...' : 'Continuar com respostas'}
              </Button>
            </section>
          ) : null}

          {latestRun?.status === 'needs_review' && reviewProposal && hasVisualBatch && pendingQuestions.length === 0 ? (
            <VisualProductionReview
              proposal={reviewProposal}
              projectId={projectId}
              skillRunId={latestRun.id}
              artifactType={activeSkill.primaryArtifacts[0] ?? activeSkill.id}
              artifactTitle={`${activeSkill.title} aprovado`}
              onPromoted={(response) => {
                addArtifact(promotionArtifact({
                  workspaceId: briefWorkspaceId,
                  projectId,
                  response,
                  artifactType: activeSkill.primaryArtifacts[0] ?? activeSkill.id,
                  title: `${activeSkill.title} aprovado`,
                }));
                updateRun(latestRun.id, { status: 'done' });
              }}
            />
          ) : null}

          {latestRun?.status === 'needs_review' && reviewProposal && reviewArtifacts.length && pendingQuestions.length === 0 && !hasVisualBatch ? (
            <ArtifactApprovalReview
              proposalSummary={reviewProposal.summary}
              artifacts={reviewArtifacts}
              workflowHint={latestRun.skillId === 'briefista'
                ? 'Curadoria humana: edite o Painel da Semana e registre 2 a 3 valores em finalistas_curados antes de aprovar.'
                : undefined}
              plan={approvalPlan}
              planLoading={approvalPlanLoading}
              proposalWarnings={reviewProposal.warnings}
              invalidations={invalidations}
              onApprove={() => void approveProposal()}
              onReject={() => void rejectProposal()}
              onEdit={(edited) => void editProposal(edited)}
              busy={approvalBusy || (!!workspaceActions && !approvalPlan)}
              error={approvalError}
            />
          ) : null}

          {runtimeError ? <div className="cms-inline-error cms-runtime-error" role="alert">{runtimeError}</div> : null}

          {pendingQuestions.length === 0 ? <div className="cms-skill-detail__actions">
            {selectedEvaluation.action === 'fill_field' && !isExternalResearchSelected && !isVisualProductionSelected && !isBrandDesignSelected ? (
              <Link to="/projects/$projectId/briefing/$sectionId" params={{ projectId, sectionId }} className="al-btn al-btn--primary">
                Completar briefing <Icon name="nav-arrow-right" size={13} />
              </Link>
            ) : (selectedEvaluation.action === 'open_artifact' || selectedEvaluation.action === 'open_result') && !isExternalResearchSelected && !isVisualProductionSelected && !isBrandDesignSelected ? (
              <Link to="/projects/$projectId/artifacts" params={{ projectId }} className="al-btn al-btn--primary">
                Abrir artefatos <Icon name="nav-arrow-right" size={13} />
              </Link>
            ) : (
              <>
                {isExternalResearchSelected ? (
                  <section className="cms-research-input" aria-label="Fontes da pesquisa">
                    <div className="cms-research-input__heading">
                      <strong>Fontes da pesquisa</strong>
                      <span>A coleta fica congelada antes da análise.</span>
                    </div>
                    <div className="cms-segmented" role="group" aria-label="Modo da pesquisa">
                      {([
                        ['network', 'Rede'],
                        ['offline', 'Material colado'],
                        ['hybrid', 'Híbrido'],
                      ] as const).map(([mode, label]) => (
                        <button key={mode} type="button" className={researchMode === mode ? 'is-active' : ''} onClick={() => setResearchMode(mode)}>{label}</button>
                      ))}
                    </div>
                    {researchMode !== 'offline' ? (
                      <div className="cms-research-input__grid">
                        <label>
                          <span>Fonte</span>
                          <select value={researchSource} onChange={(event) => setResearchSource(event.target.value as typeof researchSource)}>
                            <option value="google-search">Busca pública</option>
                            <option value="instagram-profile">Perfil do Instagram</option>
                            <option value="instagram-hashtag">Hashtag do Instagram</option>
                            <option value="tiktok-profile">Perfil do TikTok</option>
                            <option value="tiktok-hashtag">Hashtag do TikTok</option>
                            <option value="meta-ad-library">Meta Ad Library</option>
                            <option value="public-url">URL pública</option>
                          </select>
                        </label>
                        <label>
                          <span>Alvo</span>
                          <input value={researchTarget} onChange={(event) => setResearchTarget(event.target.value)} placeholder="Tema, @perfil, hashtag ou URL" />
                        </label>
                      </div>
                    ) : null}
                    {researchMode !== 'network' ? (
                      <>
                        <label>
                          <span>Origem do material</span>
                          <input value={researchSourceLabel} onChange={(event) => setResearchSourceLabel(event.target.value)} placeholder="Ex.: reviews enviados pelo cliente" />
                        </label>
                        <label>
                          <span>Material literal</span>
                          <textarea value={researchMaterial} onChange={(event) => setResearchMaterial(event.target.value)} placeholder="Cole reviews, comentários, transcrições ou textos, sem reescrever." />
                        </label>
                      </>
                    ) : null}
                  </section>
                ) : null}
                {isMediaIntakeSelected ? (
                  <section className="cms-research-input" aria-label="Mídia de referência">
                    <div className="cms-research-input__heading"><strong>Mídia de referência</strong><span>O arquivo fica local; o Codex recebe somente hash e transcript.</span></div>
                    <label><span>URL pública do áudio ou vídeo</span><input type="url" value={mediaUrl} onChange={(event) => setMediaUrl(event.target.value)} placeholder="https://.../video.mp4" /></label>
                    <label><span>Idioma da mídia</span><select value={mediaLanguage} onChange={(event) => setMediaLanguage(event.target.value as 'pt' | 'en' | 'es')}><option value="pt">Português</option><option value="en">Inglês</option><option value="es">Espanhol</option></select></label>
                    <label><span>Transcript literal (opcional)</span><textarea value={mediaTranscript} onChange={(event) => setMediaTranscript(event.target.value)} placeholder="Cole a fala real quando não houver transcritor local." /></label>
                  </section>
                ) : null}
                {isBrandDesignSelected ? (
                  <section className="cms-research-input" aria-label="Referência da marca">
                    <div className="cms-research-input__heading"><strong>Referência da marca</strong><span>Escolha a origem visual que será congelada antes da geração.</span></div>
                    <div className="cms-segmented" role="group" aria-label="Modo da referência visual">
                      {([['none', 'Briefing atual'], ['url', 'URL pública'], ['moodboard', 'Moodboard']] as const).map(([mode, label]) => (
                        <button key={mode} type="button" className={brandInputMode === mode ? 'is-active' : ''} onClick={() => setBrandInputMode(mode)}>{label}</button>
                      ))}
                    </div>
                    {brandInputMode === 'url' ? <label><span>URL pública da marca</span><input type="url" value={brandSourceUrl} onChange={(event) => setBrandSourceUrl(event.target.value)} placeholder="https://marca.com.br" /></label> : null}
                    {brandInputMode === 'moodboard' ? <label><span>Imagens do moodboard (até 5)</span><input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={(event) => {
                      const files = [...(event.target.files ?? [])].slice(0, 5).filter((file) => file.size <= 2 * 1024 * 1024);
                      Promise.all(files.map((file) => new Promise<string>((resolveFile, rejectFile) => {
                        const reader = new FileReader();
                        reader.onload = () => resolveFile(String(reader.result).split(',').at(-1) ?? '');
                        reader.onerror = () => rejectFile(reader.error ?? new Error('Falha lendo imagem.'));
                        reader.readAsDataURL(file);
                      }))).then(setMoodboardImages).catch(() => setRuntimeError('Não foi possível ler as imagens do moodboard.'));
                    }} /></label> : null}
                    {brandInputMode === 'moodboard' && moodboardImages.length > 0 ? <small>{moodboardImages.length} imagem(ns) pronta(s) para análise local.</small> : null}
                  </section>
                ) : null}
                {isVisualProductionSelected ? (
                  <section className="cms-research-input cms-visual-input" aria-label="Configuração da produção visual">
                    <div className="cms-research-input__heading"><strong>Produção visual</strong><span>As imagens ficam em revisão até você selecionar.</span></div>
                    <fieldset><legend>Formatos</legend><div className="cms-visual-formats">{([
                      ['feed', '4:5'], ['story', '9:16'], ['square', '1:1'],
                    ] as const).map(([format, label]) => <label key={format}><input type="checkbox" checked={visualFormats.includes(format)} onChange={() => setVisualFormats((current) => current.includes(format) ? current.filter((item) => item !== format) : [...current, format])} /><span>{label}</span></label>)}</div></fieldset>
                    <label><span>Título da peça</span><input value={visualTitle} onChange={(event) => setVisualTitle(event.target.value)} placeholder="Headline ou nome do produto" /></label>
                    <label><span>Briefing visual e copy</span><textarea value={visualDescription} onChange={(event) => setVisualDescription(event.target.value)} placeholder="Descreva o conteúdo, a promessa permitida e o que deve aparecer." /></label>
                    <label><span>CTA</span><input value={visualCta} maxLength={80} onChange={(event) => setVisualCta(event.target.value)} /></label>
                    <label><span>Descrição do link</span><input value={visualLinkDescription} maxLength={180} onChange={(event) => setVisualLinkDescription(event.target.value)} placeholder="Opcional" /></label>
                    <label><span>Variações por direção</span><select value={visualVariants} onChange={(event) => setVisualVariants(Number(event.target.value))}><option value={1}>1</option><option value={2}>2</option><option value={3}>3</option></select></label>
                    <p className="cms-visual-consent-note"><Icon name="lock" size={12} /> Pessoas reais ficam desativadas sem foto e autorização verificadas.</p>
                  </section>
                ) : null}
                <label className="cms-operator-input">
                  <span>Contexto adicional</span>
                  <textarea value={operatorInput} onChange={(event) => setOperatorInput(event.target.value)} placeholder="Opcional: decisão, material ou pedido específico para esta execução." />
                </label>
                <Button onClick={() => void executeRun()} disabled={executing || latestRun?.status === 'running' || latestRun?.status === 'needs_review'}>
                  <Icon name={executing ? 'refresh-double' : 'play'} size={13} /> {executing ? 'Executando...' : panelActionLabel(selectedParity?.parity ?? 'proposal_only')}
                </Button>
              </>
            )}
          </div> : null}
        </aside>
      </div>
    </div>
  );
}
