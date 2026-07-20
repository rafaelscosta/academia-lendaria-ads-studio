/**
 * Fastify app factory for the Ads Studio BFF (+ co-located worker surface).
 *
 * In the MVP container (deploy-topology §1: "um container só") the BFF, the SSE
 * progress endpoint and the worker coabit one process.
 *
 * Boundary: this is ONLINE but it is the BFF/worker, NOT the public web host.
 * Secrets stay backend-only (AC4/NFR10). The public host never executes skills
 * nor holds secrets. Toda superfície de job exposta aqui passa pelo boundary
 * loopback+token de `/api/local/*` (Plano 005).
 *
 * Endpoints:
 *   POST     /api/local/skills/:id/run        → start durable async skill run → 202+jobId
 *   GET      /api/local/skill-runs/:jobId     → poll projection (fallback)
 *   GET      /api/local/skill-runs/:jobId/stream → SSE snapshot|progress|done|error
 *   POST     /api/local/skill-runs/:jobId/cancel → cancel (abort child)
 *   POST     /api/local/skill-runs/:jobId/retry  → new auditable attempt
 *   GET      /health, /healthz
 *
 * STORY-AL-ADS-1.3 (AC8, AC9). Durable async skill runs: STORY-8.W2.2.
 */
import Fastify, { LogController } from 'fastify'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import cors from '@fastify/cors'
import { randomUUID } from 'node:crypto'
import type { SkillRunJobStore } from '../jobs/store.js'
import type { SkillRunEventBus } from '../jobs/events.js'
import { createSkillRunWorker, type SkillRunWorker } from '../jobs/skill-run-worker.js'
import type { ArtifactApprovalService } from '../artifact-approval.js'
import { tmpdir } from 'node:os'
import { resolve as resolvePath } from 'node:path'
import type { CampaignEconomicsRepo } from '../lib/campaign-economics-repo.js'
import type { LocalSkillRunner } from '../local-skill-runner.js'
import {
  createBrandPackBuilderService,
  type BrandPackBuilderService,
} from '../creative-factory/brand-pack-builder.js'
import {
  LOCAL_RUNNER_TOKEN_HEADER,
  resolveLocalRunnerLimits,
  resolveLocalRunnerToken,
  resolveTenantWorkspaceId,
  type LocalRunnerLimits,
} from '../local-runner-security.js'
import { z } from 'zod'
import type { LocalBootstrapService } from '../local-bootstrap.js'
import type { ProjectIntakeService } from '../project-intake.js'
import type { ProjectStatusService } from '../project-status/service.js'
import type { HumanReviewTimelineService } from '../human-review-timeline.js'
import type { EnvironmentBootstrapService } from '../environment-bootstrap/service.js'
import type { ProjectProvisioningServiceOverride } from '../project-provisioning.js'
import {
  createCreativeCatalogService,
  type CreativeCatalogService,
} from '../creative-factory/catalog.js'
import { resolvePythonBinary } from '../creative-factory/resolve-python.js'
import { RUNTIME_COMPOSITION_GRAPH, validateRuntimeCompositionGraph } from './runtime-graph.js'
import {
  registerRuntimeObservability,
  sanitizeTelemetry,
  createOpaqueCorrelationId,
  createRuntimeMetricEmitter,
  parseRuntimeObservabilityConfig,
  type RuntimeMetricName,
  type RuntimeMetricLabelsByName,
  type RuntimeObservabilityConfig,
  type RuntimeTelemetrySink,
} from '../observability/runtime-observability.js'
import { loadRuntimeGovernance } from './runtime-governance.js'
import { composeRuntimeAdapters } from './runtime-adapters.js'
import { createRuntimeGuards } from './runtime-guards.js'
import { createRuntimeScheduler } from './runtime-scheduler.js'
import { recoverRuntime } from './runtime-recovery.js'
import { registerHealthBootstrapRoutes } from './routes/health-bootstrap-routes.js'
import { registerProjectRoutes } from './routes/project-routes.js'
import { registerArtifactApprovalRoutes } from './routes/artifact-approval-routes.js'
import { registerCreativeFactoryRoutes } from './routes/creative-factory-routes.js'
import { registerSkillRunRoutes } from './routes/skill-run-routes.js'
import {
  createProjectsRootService,
  resolveEffectiveProjectsRoot,
  type ProjectsRootService,
  type ProjectsRootSource,
} from '../projects-root.js'

export { RUNTIME_COMPOSITION_GRAPH, validateRuntimeCompositionGraph }

export interface SkillRunStreamConfig {
  heartbeatIntervalMs: number
  replayLimit: number
}

const MAX_TIMER_DELAY_MS = 2_147_483_647

const skillRunStreamConfigSchema = z.object({
  heartbeatIntervalMs: z.number().int().min(1).max(MAX_TIMER_DELAY_MS),
  replayLimit: z.number().int().positive().max(10_000),
}).strict()

function resolveSkillRunStreamConfig(input: Partial<SkillRunStreamConfig> = {}): SkillRunStreamConfig {
  return skillRunStreamConfigSchema.parse({
    heartbeatIntervalMs: 10_000,
    replayLimit: 256,
    ...input,
  })
}

export interface BuildAppOptions {
  /**
   * Gate#1 campaign/economics repo (STORY-AL-ADS-1.6). Seu único consumidor era
   * o contexto tRPC, desmontado no Plano 005; o campo segue aceito (e ignorado)
   * porque os testes internos o injetam como `null` para bootar sem DB (NFR9).
   * Reintroduzir uma superfície que o consuma exige identidade autoritativa e
   * tenant authorization explícitos.
   */
  campaignRepo?: CampaignEconomicsRepo | null
  /** CORS origin for the Vercel frontend. */
  corsOrigin?: string
  /** Runner LOCAL injetável. `null` mantém a capacidade explicitamente desligada. */
  skillRunner?: LocalSkillRunner | null
  /**
   * Segredo local do boundary do runner (AC2). Quando omitido, é resolvido do
   * ambiente (`LOCAL_SKILL_RUNNER_TOKEN`) ou gerado efêmero (fail-closed).
   */
  localRunnerToken?: string
  /** Override de limites operacionais do runner (AC5) — usado em testes. */
  localRunnerLimits?: Partial<LocalRunnerLimits>
  /**
   * Journal durável dos skill-runs (STORY-8.W2.2, AC2). Injetável para testes;
   * por padrão usa Supabase quando há credenciais, senão o fake in-memory durável
   * (mantém o BFF bootável sem DB — NFR9).
   */
  skillJobStore?: SkillRunJobStore
  /** Bus de progresso SSE injetável (testes). */
  skillRunEventBus?: SkillRunEventBus
  /** Política validada do SSE: heartbeat e janela de replay por cursor. */
  skillRunStream?: Partial<SkillRunStreamConfig>
  /** Id do owner do lease deste processo (recovery — AC5). */
  workerOwnerId?: string
  /** Duração do lease de recovery em ms. */
  skillRunLeaseMs?: number
  /** Recupera jobs não-terminais no boot (AC5). `false` desliga (testes). */
  recoverOnBoot?: boolean
  /**
   * Deriva o `workspace_id` autoritativo de um projeto (QA-W2B1-03). Injetável
   * para testes; por padrão consulta `marketing_projects` via Supabase backend
   * (ou `null` quando não há credenciais — fallback de dev sem writer service-role).
   */
  deriveProjectWorkspaceId?: (projectId: string) => Promise<string | null>
  /**
   * Serviço de aprovação de artefatos em duas fases (STORY-8.W2.3). Injetável
   * para testes; por padrão usa Supabase service-role + o materializador W1.3
   * quando há credenciais, senão fica `null` (capacidade desligada — NFR9).
   */
  artifactApprovalService?: ArtifactApprovalService | null
  /** Raiz do monorepo (para resolver `projetos/`). Default: env/`../..`. */
  cohortRepoRoot?: string
  /**
   * STORY-23.W2.4 + 23.W3.1 — pasta de projetos. Precedência:
   * option > env PROJECTS_ROOT > preferência local (`.marketing-studio/config.json`)
   * > `<cohortRepoRoot>/projetos`.
   */
  projectsRoot?: string
  /** Override do serviço de config/descoberta (testes). */
  projectsRootService?: ProjectsRootService | null
  /** Snapshot sanitizado produzido pelo launcher local (STORY-8.W3.3). */
  readinessFile?: string
  /** Bootstrap one-shot do operador local; injetável para testes. */
  localBootstrapService?: LocalBootstrapService | null
  /** Intake seguro de artefatos do filesystem; injetável para testes. */
  projectIntakeService?: ProjectIntakeService | null
  /** Status reconciliado e estritamente read-only do projeto. */
  projectStatusService?: ProjectStatusService | null
  /** Timeline humana minimizada e tenant-scoped; nunca recebe workspace do cliente. */
  humanReviewTimelineService?: HumanReviewTimelineService | null
  /** Diagnóstico canônico do /comecar e recuperações com consentimento. */
  environmentBootstrapService?: EnvironmentBootstrapService | null
  /** Saga autenticada que só publica o projeto após DB + raiz física. */
  projectProvisioningService?: ProjectProvisioningServiceOverride | null
  /** Runtime root for generated creative batches (injectable in tests). */
  creativeFactoryRuntimeRoot?: string
  /** Authoritative project slug resolver used by binary promotion. */
  resolveProjectSlug?: (projectId: string) => Promise<string | null>
  /** CLI-first Brand Pack bridge; injectable for route tests. */
  brandPackBuilderService?: BrandPackBuilderService | null
  /** Single CLI-backed source for the resolved Creative Factory catalog. */
  creativeCatalogService?: CreativeCatalogService | null
  /**
   * STORY-23.W2.3 — binário Python multi-OS para Creative Factory (catalog,
   * brand-pack, runner). Quando omitido, resolve via PYTHON/PYTHON_PATH ou
   * candidatos platform-aware (python3/python/py).
   */
  pythonPath?: string
  /** Validated thresholds for correlated runtime telemetry. */
  observability?: Partial<RuntimeObservabilityConfig>
  /** In-process metric adapter; omitted by default to keep the runtime backend-agnostic. */
  telemetrySink?: RuntimeTelemetrySink
}

export async function composeRuntimeApplication(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const governance = await loadRuntimeGovernance()
  const runtimeObservability = parseRuntimeObservabilityConfig({
    ...governance.observability.thresholds,
    ...options.observability,
  })
  const skillRunStream = resolveSkillRunStreamConfig(options.skillRunStream)
  // STORY-23.W2.4 + 23.W3.1 — option/env/preferência local > default; TMP via os.tmpdir().
  const cohortRepoRoot = options.cohortRepoRoot
    ?? (process.env.COHORT_REPO_ROOT?.trim() || resolvePath(process.cwd(), '../..'))
  const resolvedProjectsRoot = await resolveEffectiveProjectsRoot({
    cohortRepoRoot,
    optionProjectsRoot: options.projectsRoot,
    env: process.env,
  })
  const projectsRoot = resolvedProjectsRoot.absolutePath
  const projectsRootSource: ProjectsRootSource = resolvedProjectsRoot.source
  const projectsRootService = options.projectsRootService !== undefined
    ? options.projectsRootService
    : createProjectsRootService({
      cohortRepoRoot,
      effectiveProjectsRoot: projectsRoot,
      effectiveSource: projectsRootSource,
      configPath: resolvedProjectsRoot.configPath,
    })
  const creativeFactoryRuntimeRoot = options.creativeFactoryRuntimeRoot
    ?? process.env.MARKETING_STUDIO_CREATIVE_ROOT
    ?? resolvePath(process.env.TMPDIR || process.env.TEMP || tmpdir(), 'marketing-studio-creative-factory')
  // STORY-23.W2.3 — resolve once at composition root; inject into CF surfaces.
  // Prefer explicit option (tests); otherwise multi-OS lookup (env + PATH).
  const pythonPath = options.pythonPath ?? resolvePythonBinary()
  const adapters = composeRuntimeAdapters({
    overrides: options,
    cohortRepoRoot,
    projectsRoot,
    creativeFactoryRuntimeRoot,
    replayLimit: skillRunStream.replayLimit,
    pythonPath,
  })
  const {
    backendSupabase, localBootstrapService, skillRunner, skillJobStore, skillRunBus,
    artifactApprovalService, projectProvisioningService, projectIntakeService, projectStatusService, humanReviewTimelineService, environmentBootstrapService,
  } = adapters
  const workerOwnerId = options.workerOwnerId ?? `bff-${randomUUID()}`

  // Boundary de segurança do runner local (STORY-8.W1.2). O TOKEN é o segredo do
  // boundary `/api/local/*` inteiro (runner + aprovação de artefatos), então é
  // resolvido sempre — o limiter/worker do Codex só quando o runner está ligado.
  const runnerLimits: LocalRunnerLimits = { ...resolveLocalRunnerLimits(), ...options.localRunnerLimits }
  let runnerToken: string | null = null
  let runnerTokenEphemeral = false
  let skillWorker: SkillRunWorker | null = null
  if (options.localRunnerToken && options.localRunnerToken.length > 0) {
    runnerToken = options.localRunnerToken
  } else {
    const resolved = resolveLocalRunnerToken()
    runnerToken = resolved.token
    runnerTokenEphemeral = resolved.ephemeral
  }
  if (skillRunner) {
    // Lease > timeout + kill grace: uma execução viva nunca é reivindicada por
    // recovery; só um lease genuinamente expirado (processo morto) é reclamado.
    const leaseMs = options.skillRunLeaseMs ?? runnerLimits.timeoutMs + runnerLimits.killGraceMs + 30_000
    skillWorker = createSkillRunWorker({
      store: skillJobStore,
      runner: skillRunner,
      bus: skillRunBus,
      ownerId: workerOwnerId,
      leaseMs,
    })
  }

  // Explicit per-app lifecycle: no process-global queue or hidden mutable store.
  // New HTTP work uses fail-fast admission; retry/recovery enters the bounded FIFO.
  const scheduler = skillWorker ? createRuntimeScheduler(skillWorker, runnerLimits.maxConcurrency) : null
  const runtimeLifecycle = scheduler?.lifecycle ?? null
  const guards = createRuntimeGuards({
    token: runnerToken,
    contracts: {
      bootstrap: { enabled: Boolean(localBootstrapService), loopbackCode: 'LOCAL_BOOTSTRAP_LOOPBACK_ONLY', disabledCode: 'LOCAL_BOOTSTRAP_DISABLED', disabledMessage: 'Primeiro acesso local indisponível.' },
      skillRun: { enabled: Boolean(skillRunner && scheduler && skillWorker), loopbackCode: 'LOCAL_SKILL_RUNNER_LOOPBACK_ONLY', disabledCode: 'LOCAL_SKILL_RUNNER_DISABLED', disabledMessage: 'Runner local desabilitado. Defina LOCAL_SKILL_RUNNER_ENABLED=true e mantenha o Codex CLI autenticado.' },
      creativeFactory: { enabled: true, loopbackCode: 'CREATIVE_FACTORY_LOOPBACK_ONLY', disabledCode: 'CREATIVE_FACTORY_DISABLED', disabledMessage: 'Creative Factory local desabilitada.' },
      approval: { enabled: Boolean(artifactApprovalService), loopbackCode: 'ARTIFACT_APPROVAL_LOOPBACK_ONLY', disabledCode: 'ARTIFACT_APPROVAL_DISABLED', disabledMessage: 'Aprovação de artefatos desabilitada (sem backend de persistência configurado).' },
      projectProvisioning: { enabled: Boolean(projectProvisioningService), loopbackCode: 'PROJECT_PROVISIONING_LOOPBACK_ONLY', disabledCode: 'PROJECT_PROVISIONING_DISABLED', disabledMessage: 'Provisionamento de projeto indisponível.' },
      projectIntake: { enabled: Boolean(projectIntakeService), loopbackCode: 'PROJECT_INTAKE_LOOPBACK_ONLY', disabledCode: 'PROJECT_INTAKE_DISABLED', disabledMessage: 'Intake local desabilitado (sem backend de persistência configurado).' },
      projectStatus: { enabled: Boolean(projectStatusService), loopbackCode: 'PROJECT_STATUS_LOOPBACK_ONLY', disabledCode: 'PROJECT_STATUS_DISABLED', disabledMessage: 'Status local do projeto indisponível.' },
      humanReviewTimeline: { enabled: Boolean(humanReviewTimelineService), loopbackCode: 'HUMAN_REVIEW_TIMELINE_LOOPBACK_ONLY', disabledCode: 'HUMAN_REVIEW_TIMELINE_DISABLED', disabledMessage: 'Histórico de revisão indisponível.' },
      environment: { enabled: Boolean(environmentBootstrapService), loopbackCode: 'ENVIRONMENT_BOOTSTRAP_LOOPBACK_ONLY', disabledCode: 'ENVIRONMENT_BOOTSTRAP_DISABLED', disabledMessage: 'Diagnóstico do ambiente indisponível.' },
      // STORY-23.W3.1 — config/descoberta de projectsRoot (FS local; não exige Supabase).
      projectsRoot: { enabled: Boolean(projectsRootService), loopbackCode: 'PROJECTS_ROOT_LOOPBACK_ONLY', disabledCode: 'PROJECTS_ROOT_DISABLED', disabledMessage: 'Configuração da pasta de projetos indisponível.' },
    },
  })

  const app = Fastify({
    bodyLimit: 12 * 1024 * 1024,
    logController: new LogController({ disableRequestLogging: true }),
    logger: {
      level: process.env.LOG_LEVEL || 'info',
      base: null,
      // Nunca registrar o segredo do boundary, mesmo se headers forem logados (AC3).
      redact: {
        paths: [`req.headers["${LOCAL_RUNNER_TOKEN_HEADER}"]`, 'req.headers.authorization'],
        censor: '[REDACTED]',
      },
    },
  })
  const observabilityConfig = registerRuntimeObservability(app, { config: runtimeObservability, sink: options.telemetrySink })
  const emitMetric = createRuntimeMetricEmitter(options.telemetrySink)
  app.addHook('onClose', async () => runtimeLifecycle?.shutdown())

  function observeMetric<Name extends RuntimeMetricName>(
    name: Name,
    value: number,
    labels: RuntimeMetricLabelsByName[Name],
    request?: FastifyRequest,
  ): void {
    emitMetric(name, value, labels, request?.runtimeCorrelation ?? {
      request: createOpaqueCorrelationId('request', `startup:${workerOwnerId}`),
    })
  }

  function observeJournal(
    request: FastifyRequest,
    operation: 'create' | 'view' | 'retry',
    startedAt: number,
    outcome: 'ok' | 'error',
  ): void {
    observeMetric('runtime_journal_operations_total', 1, { operation, outcome }, request)
    const durationMs = performance.now() - startedAt
    if (durationMs >= observabilityConfig.journalSlowMs) {
      const event = sanitizeTelemetry({ event: 'runtime-journal-slow', operation, outcome, durationMs: Math.round(durationMs) })
      request.log.warn({ telemetry: event.value, correlation: request.runtimeCorrelation }, 'runtime-journal-slow')
    }
  }

  function logRuntimeFailure(
    request: FastifyRequest,
    level: 'error' | 'warn',
    event: string,
    error: unknown,
  ): void {
    const sanitized = sanitizeTelemetry({
      event,
      errorClass: error instanceof Error ? error.name : 'UnknownError',
      message: error instanceof Error ? error.message : 'Falha sem detalhe público.',
    })
    request.log[level]({ telemetry: sanitized.value, correlation: request.runtimeCorrelation }, event)
  }
  if (runnerTokenEphemeral && (skillRunner || artifactApprovalService)) {
    // Fail-closed: sem segredo compartilhado configurado o boundary local fica
    // efetivamente trancado (o proxy Vite não conhece o token efêmero). NÃO
    // logamos o valor (AC3).
    app.log.warn('local-runner-boundary-locked')
  }

  await app.register(cors, {
    origin: options.corsOrigin || process.env.CORS_ORIGIN || 'http://localhost:5173',
    credentials: true,
  })

  registerHealthBootstrapRoutes(app, { guards, localBootstrapService, readinessFile: options.readinessFile })

  // Derivação autoritativa do workspace do projeto (QA-W2B1-03): lê
  // `marketing_projects` via Supabase backend. Sem credenciais, resolve `null`
  // (fallback de dev in-memory, sem writer service-role a proteger).
  const deriveProjectWorkspaceId: (projectId: string) => Promise<string | null> =
    options.deriveProjectWorkspaceId ??
    (async (projectId: string) => {
      if (!backendSupabase) return null
      const { data, error } = await backendSupabase
        .from('marketing_projects')
        .select('workspace_id')
        .eq('id', projectId)
        .maybeSingle()
      if (error) {
        throw new Error(`[skill-run-jobs] project workspace lookup failed: ${error.message}`)
      }
      const workspaceId = data?.workspace_id as string | undefined
      if (!workspaceId) {
        throw new Error(`[skill-run-jobs] project ${projectId} has no authoritative workspace`)
      }
      return workspaceId
    })

  /**
   * Resolve o `workspace_id` (eixo RLS/tenant) para a escrita service-role no
   * journal durável. NUNCA confia num valor enviado pela UI contra o workspace
   * derivado do projeto: um `provided` divergente é rejeitado antes de qualquer
   * escrita (QA-W2B1-03). Sem DB, cai no fallback de dev (`provided`/`projectId`).
   */
  async function resolveWorkspaceId(projectId: string, provided?: string): Promise<string> {
    const derived = await deriveProjectWorkspaceId(projectId)
    return resolveTenantWorkspaceId(projectId, provided, derived)
  }

  const resolveProjectSlug = options.resolveProjectSlug ?? (async (projectId: string): Promise<string | null> => {
    if (!backendSupabase) return null
    const { data, error } = await backendSupabase
      .from('marketing_projects')
      .select('slug')
      .eq('id', projectId)
      .maybeSingle()
    if (error) throw new Error(`[creative-factory] project slug lookup failed: ${error.message}`)
    return typeof data?.slug === 'string' ? data.slug : null
  })
  const brandPackBuilderService = options.brandPackBuilderService !== undefined
    ? options.brandPackBuilderService
    : createBrandPackBuilderService({ repoRoot: cohortRepoRoot, projectsRoot, resolveProjectSlug, pythonPath })
  const creativeCatalogService = options.creativeCatalogService !== undefined
    ? options.creativeCatalogService
    : createCreativeCatalogService({ repoRoot: cohortRepoRoot, projectsRoot, pythonPath })


  registerProjectRoutes(app, {
    guards,
    projectProvisioningService,
    projectIntakeService,
    projectStatusService,
    humanReviewTimelineService,
    environmentBootstrapService,
    projectsRootService,
    deriveProjectWorkspaceId,
    logFailure: logRuntimeFailure,
  })
  registerArtifactApprovalRoutes(app, {
    bodyLimit: runnerLimits.bodyLimitBytes,
    guards,
    service: artifactApprovalService,
    logFailure: logRuntimeFailure,
  })
  registerCreativeFactoryRoutes(app, {
    bodyLimit: runnerLimits.bodyLimitBytes,
    guards,
    cohortRepoRoot,
    projectsRoot,
    runtimeRoot: creativeFactoryRuntimeRoot,
    store: skillJobStore,
    resolveProjectSlug,
    brandPackBuilderService,
    catalogService: creativeCatalogService,
    logFailure: logRuntimeFailure,
    pythonPath,
  })
  registerSkillRunRoutes(app, {
    limits: runnerLimits,
    guards,
    scheduler,
    worker: skillWorker,
    store: skillJobStore,
    bus: skillRunBus,
    stream: skillRunStream,
    observability: observabilityConfig,
    resolveWorkspaceId,
    observeJournal,
    observeStream: (value, outcome, request) =>
      observeMetric('runtime_stream_connections', value, { outcome }, request),
    logFailure: logRuntimeFailure,
  })
  if (options.recoverOnBoot !== false) {
    await recoverRuntime({
      store: skillJobStore,
      scheduler,
      artifactApprovalService,
      recoveryWarningRuns: observabilityConfig.recoveryWarningRuns,
      observeRecovery: (count, outcome) => observeMetric('runtime_recovery_runs_total', count, { outcome }),
      logger: app.log,
    })
  }

  return app
}
