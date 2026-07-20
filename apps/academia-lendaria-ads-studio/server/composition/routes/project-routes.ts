import type { FastifyInstance, FastifyRequest, RouteHandlerMethod } from 'fastify'
import { z } from 'zod'
import { ProjectIntakeError, type ProjectIntakeErrorCode, type ProjectIntakeService } from '../../project-intake.js'
import { ProjectStatusError, type ProjectStatusService } from '../../project-status/service.js'
import { HumanReviewTimelineError, type HumanReviewTimelineService } from '../../human-review-timeline.js'
import { EnvironmentBootstrapError, type EnvironmentBootstrapService } from '../../environment-bootstrap/service.js'
import {
  ProjectProvisioningError,
  type ProjectProvisioningServiceOverride,
} from '../../project-provisioning.js'
import { ProjectsRootError, type ProjectsRootService } from '../../projects-root.js'
import type { RuntimeGuards } from '../runtime-guards.js'

type FailureLogger = (request: FastifyRequest, level: 'error' | 'warn', event: string, error: unknown) => void

function intakeStatus(code: ProjectIntakeErrorCode): number {
  if (code === 'project-not-found' || code === 'source-not-found') return 404
  if (code === 'binding-missing') return 404
  if (code === 'manifest-stale') return 409
  if (['path-traversal', 'symlink-rejected', 'secret-rejected', 'allowlist-violation'].includes(code)) return 400
  return 500
}

function provisioningStatus(error: ProjectProvisioningError): number {
  if (error.code === 'unauthenticated') return 401
  if (error.code === 'forbidden') return 403
  if (error.code === 'conflict') return 409
  // Soft adopt offer: folder exists — client may confirm and retry (23.W3.2).
  if (error.code === 'root-adopt-available') return 409
  if (error.code === 'root-provision-failed') {
    const causeCode = error.cause && typeof error.cause === 'object' && 'code' in error.cause
      ? String(error.cause.code)
      : ''
    return ['invalid-slug', 'symlink-escape', 'not-a-directory', 'root-ownership-conflict'].includes(causeCode)
      ? 422
      : 503
  }
  return 503
}

export function registerProjectRoutes(app: FastifyInstance, input: {
  guards: RuntimeGuards
  projectProvisioningService: ProjectProvisioningServiceOverride | null
  projectIntakeService: ProjectIntakeService | null
  projectStatusService: ProjectStatusService | null
  humanReviewTimelineService: HumanReviewTimelineService | null
  environmentBootstrapService: EnvironmentBootstrapService | null
  projectsRootService?: ProjectsRootService | null
  deriveProjectWorkspaceId: (projectId: string) => Promise<string | null>
  logFailure: FailureLogger
}): void {
  const fieldSourceSchema = z.object({
    source: z.enum(['user', 'artifact', 'inferred', 'migration']),
    confirmation: z.enum(['confirmed', 'pending', 'not_applicable']),
    sourceArtifactId: z.string().min(1).optional(),
    sourceRevisionId: z.string().min(1).optional(),
    updatedAt: z.string().datetime(),
  }).strict()
  const briefDataSchema = z.object({
    schemaVersion: z.literal('0.1.0'),
    project: z.object({ slug: z.string(), name: z.string() }).passthrough(),
    meta: z.record(z.unknown()).optional(),
    market: z.record(z.unknown()).optional(),
    offer: z.record(z.unknown()).optional(),
    brand: z.record(z.unknown()).optional(),
    funnel: z.record(z.unknown()).optional(),
    channels: z.record(z.unknown()).optional(),
    data: z.record(z.unknown()).optional(),
    integrations: z.record(z.unknown()).optional(),
    fieldMeta: z.record(z.unknown()).optional(),
  }).strict()
  const provisioningSchema = z.object({
    workspaceId: z.string().uuid(),
    projectId: z.string().uuid(),
    briefId: z.string().uuid(),
    slug: z.string().min(1).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    name: z.string().trim().min(1).max(200),
    briefData: briefDataSchema,
    fieldSources: z.record(fieldSourceSchema),
    /** Confirma adoção de pasta física existente com o mesmo slug (23.W3.2). */
    adoptExisting: z.boolean().optional(),
  }).strict().superRefine((value, context) => {
    if (value.briefData.project.slug !== value.slug) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['briefData', 'project', 'slug'], message: 'Slug do brief diverge do projeto.' })
    }
    if (value.briefData.project.name !== value.name) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['briefData', 'project', 'name'], message: 'Nome do brief diverge do projeto.' })
    }
  })
  const projectProvisioning: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.projectProvisioning(req, reply)) return reply
    const authorization = Array.isArray(req.headers.authorization)
      ? req.headers.authorization[0]
      : req.headers.authorization
    const bearer = authorization?.match(/^Bearer ([^\s]+)$/)
    if (!bearer) {
      return reply.status(401).send({ code: 'PROJECT_PROVISIONING_UNAUTHENTICATED', message: 'Sessão de usuário obrigatória.' })
    }
    const idempotency = req.headers['idempotency-key']
    const idempotencyKey = Array.isArray(idempotency) ? idempotency[0] : idempotency
    if (!idempotencyKey || !z.string().uuid().safeParse(idempotencyKey).success) {
      return reply.status(400).send({ code: 'INVALID_IDEMPOTENCY_KEY', message: 'Idempotency-Key UUID é obrigatório.' })
    }
    const parsed = provisioningSchema.safeParse(req.body)
    if (!parsed.success) {
      return reply.status(400).send({ code: 'INVALID_PROJECT_PROVISIONING_INPUT', issues: parsed.error.issues })
    }
    try {
      const result = await input.projectProvisioningService!.provision(
        { ...parsed.data, accessToken: bearer[1], idempotencyKey },
        ({ phase, outcome }) => req.log.info({ phase, outcome }, 'project-provisioning-phase'),
      )
      reply.header('cache-control', 'no-store')
      const replayed = Boolean(result && typeof result === 'object' && 'replayed' in result && result.replayed === true)
      return reply.status(replayed ? 200 : 201).send(result)
    } catch (error) {
      if (error instanceof ProjectProvisioningError) {
        input.logFailure(req, error.code === 'persistence-failed' ? 'error' : 'warn', 'project-provisioning-rejected', error)
        return reply.status(provisioningStatus(error)).send({ code: error.code, message: error.message })
      }
      input.logFailure(req, 'error', 'project-provisioning-failed', error)
      return reply.status(503).send({ code: 'PROJECT_PROVISIONING_FAILED', message: 'Não foi possível provisionar o projeto.' })
    }
  }
  const previewSchema = z.object({ projectId: z.string().min(1), sourceSlug: z.string().min(1) })
  const confirmSchema = previewSchema.extend({ expectedManifestHash: z.string().min(1) })
  const bindSchema = previewSchema
  const rescanSchema = z.object({ projectId: z.string().min(1) })
  const intakeSources: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.projectIntake(req, reply)) return reply
    try { return reply.status(200).send(await input.projectIntakeService!.listSources()) }
    catch (error) {
      if (error instanceof ProjectIntakeError) return reply.status(intakeStatus(error.code)).send({ code: error.code, message: error.message })
      input.logFailure(req, 'error', 'project-intake-source-list-failed', error)
      return reply.status(500).send({ code: 'PROJECT_INTAKE_SOURCE_LIST_FAILED', message: error instanceof Error ? error.message : 'Falha ao listar diretórios para intake.' })
    }
  }
  const intakePreview: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.projectIntake(req, reply)) return reply
    const parsed = previewSchema.safeParse(req.body)
    if (!parsed.success) return reply.status(400).send({ code: 'INVALID_PROJECT_INTAKE_INPUT', issues: parsed.error.issues })
    try { return reply.status(200).send(await input.projectIntakeService!.preview(parsed.data)) }
    catch (error) {
      if (error instanceof ProjectIntakeError) return reply.status(intakeStatus(error.code)).send({ code: error.code, message: error.message })
      input.logFailure(req, 'error', 'project-intake-preview-failed', error)
      return reply.status(500).send({ code: 'PROJECT_INTAKE_PREVIEW_FAILED', message: error instanceof Error ? error.message : 'Falha ao gerar o preview do intake.' })
    }
  }
  const intakeConfirm: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.projectIntake(req, reply)) return reply
    const parsed = confirmSchema.safeParse(req.body)
    if (!parsed.success) return reply.status(400).send({ code: 'INVALID_PROJECT_INTAKE_INPUT', issues: parsed.error.issues })
    try { return reply.status(200).send(await input.projectIntakeService!.confirm(parsed.data)) }
    catch (error) {
      if (error instanceof ProjectIntakeError) return reply.status(intakeStatus(error.code)).send({ code: error.code, message: error.message })
      input.logFailure(req, 'error', 'project-intake-confirmation-failed', error)
      return reply.status(500).send({ code: 'PROJECT_INTAKE_CONFIRM_FAILED', message: error instanceof Error ? error.message : 'Falha ao confirmar o intake do projeto.' })
    }
  }
  // STORY-23.W3.3 — binding pasta↔projeto + re-scan on-demand (sem watcher).
  const intakeBindingGet: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.projectIntake(req, reply)) return reply
    const parsed = z.object({ projectId: z.string().min(1) }).safeParse(req.params)
    if (!parsed.success) return reply.status(400).send({ code: 'INVALID_PROJECT_INTAKE_INPUT', issues: parsed.error.issues })
    reply.header('cache-control', 'no-store')
    try { return reply.status(200).send(await input.projectIntakeService!.getBinding(parsed.data.projectId)) }
    catch (error) {
      if (error instanceof ProjectIntakeError) return reply.status(intakeStatus(error.code)).send({ code: error.code, message: error.message })
      input.logFailure(req, 'error', 'project-intake-binding-read-failed', error)
      return reply.status(500).send({ code: 'PROJECT_INTAKE_BINDING_FAILED', message: error instanceof Error ? error.message : 'Falha ao ler o vínculo da pasta.' })
    }
  }
  const intakeBind: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.projectIntake(req, reply)) return reply
    const parsed = bindSchema.safeParse(req.body)
    if (!parsed.success) return reply.status(400).send({ code: 'INVALID_PROJECT_INTAKE_INPUT', issues: parsed.error.issues })
    try { return reply.status(200).send(await input.projectIntakeService!.bind(parsed.data)) }
    catch (error) {
      if (error instanceof ProjectIntakeError) return reply.status(intakeStatus(error.code)).send({ code: error.code, message: error.message })
      input.logFailure(req, 'error', 'project-intake-bind-failed', error)
      return reply.status(500).send({ code: 'PROJECT_INTAKE_BIND_FAILED', message: error instanceof Error ? error.message : 'Falha ao vincular a pasta ao projeto.' })
    }
  }
  const intakeRescan: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.projectIntake(req, reply)) return reply
    const parsed = rescanSchema.safeParse(req.body)
    if (!parsed.success) return reply.status(400).send({ code: 'INVALID_PROJECT_INTAKE_INPUT', issues: parsed.error.issues })
    reply.header('cache-control', 'no-store')
    try { return reply.status(200).send(await input.projectIntakeService!.rescan(parsed.data)) }
    catch (error) {
      if (error instanceof ProjectIntakeError) return reply.status(intakeStatus(error.code)).send({ code: error.code, message: error.message })
      input.logFailure(req, 'error', 'project-intake-rescan-failed', error)
      return reply.status(500).send({ code: 'PROJECT_INTAKE_RESCAN_FAILED', message: error instanceof Error ? error.message : 'Falha ao verificar novos materiais.' })
    }
  }
  const projectStatus: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.projectStatus(req, reply)) return reply
    const parsed = z.object({ projectId: z.string().min(1) }).safeParse(req.params)
    if (!parsed.success) return reply.status(400).send({ code: 'INVALID_PROJECT_STATUS_INPUT', issues: parsed.error.issues })
    reply.header('cache-control', 'no-store')
    try { return reply.status(200).send(await input.projectStatusService!.read(parsed.data.projectId)) }
    catch (error) {
      if (error instanceof ProjectStatusError) {
        const status = error.code === 'project-not-found' ? 404
          : error.code === 'public-contract-mismatch' ? 409
            : 400
        return reply.status(status).send({
          code: error.code,
          message: error.message,
          ...(error.report ? { report: error.report } : {}),
        })
      }
      input.logFailure(req, 'error', 'project-status-read-failed', error)
      return reply.status(500).send({ code: 'PROJECT_STATUS_FAILED', message: 'Não foi possível reconciliar o status do projeto.' })
    }
  }
  const humanReviewTimeline: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.humanReviewTimeline(req, reply)) return reply
    const parsed = z.object({ projectId: z.string().min(1).max(200) }).strict().safeParse(req.params)
    if (!parsed.success) return reply.status(400).send({ code: 'INVALID_HUMAN_REVIEW_TIMELINE_INPUT', issues: parsed.error.issues })
    const query = z.object({
      run: z.string().min(1).max(200).refine((value) => ![...value].some((character) => {
        const code = character.charCodeAt(0)
        return code <= 31 || code === 127
      })).optional(),
    }).strict().safeParse(req.query)
    if (!query.success) return reply.status(400).send({ code: 'INVALID_HUMAN_REVIEW_TIMELINE_INPUT', issues: query.error.issues })
    reply.header('cache-control', 'private, no-store')
    try {
      const workspaceId = await input.deriveProjectWorkspaceId(parsed.data.projectId)
      if (!workspaceId) return reply.status(404).send({ code: 'HUMAN_REVIEW_PROJECT_NOT_FOUND', message: 'Projeto não encontrado para a timeline.' })
      return reply.status(200).send(await input.humanReviewTimelineService!.read({
        workspaceId,
        projectId: parsed.data.projectId,
        ...(query.data.run ? { selectedRunId: query.data.run } : {}),
      }))
    } catch (error) {
      if (error instanceof HumanReviewTimelineError) {
        input.logFailure(req, 'warn', 'human-review-timeline-rejected', error)
        return reply.status(error.code === 'tenant-mismatch' ? 403 : error.code === 'run-not-found' ? 404 : 422)
          .send({ code: error.code, message: 'O histórico de revisão não pôde ser validado.' })
      }
      input.logFailure(req, 'error', 'human-review-timeline-read-failed', error)
      return reply.status(503).send({ code: 'HUMAN_REVIEW_TIMELINE_UNAVAILABLE', message: 'Histórico de revisão indisponível.' })
    }
  }
  const environmentStatus: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.environment(req, reply)) return reply
    reply.header('cache-control', 'no-store')
    return reply.status(200).send(await input.environmentBootstrapService!.diagnose())
  }
  const environmentRecover: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.environment(req, reply)) return reply
    const parsed = z.object({ actionId: z.string().min(1), expectedDiagnosisHash: z.string().length(64), consent: z.literal(true), value: z.string().max(256).optional() }).safeParse(req.body)
    if (!parsed.success) return reply.status(400).send({ code: 'INVALID_ENVIRONMENT_RECOVERY_INPUT', issues: parsed.error.issues })
    try { return reply.status(200).send(await input.environmentBootstrapService!.recover(parsed.data)) }
    catch (error) {
      if (error instanceof EnvironmentBootstrapError) return reply.status(error.code === 'stale-diagnosis' ? 409 : 400).send({ code: error.code, message: error.message })
      input.logFailure(req, 'error', 'environment-recovery-failed', error)
      return reply.status(500).send({ code: 'ENVIRONMENT_RECOVERY_FAILED', message: 'Não foi possível aplicar a recuperação.' })
    }
  }
  // STORY-23.W3.1 — config + descoberta de projectsRoot (independente de Supabase).
  const projectsRootGet: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.projectsRoot(req, reply)) return reply
    reply.header('cache-control', 'no-store')
    try {
      return reply.status(200).send(await input.projectsRootService!.getSnapshot())
    } catch (error) {
      input.logFailure(req, 'error', 'projects-root-read-failed', error)
      return reply.status(500).send({ code: 'PROJECTS_ROOT_READ_FAILED', message: 'Não foi possível ler a pasta de projetos.' })
    }
  }
  const projectsRootCandidates: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.projectsRoot(req, reply)) return reply
    reply.header('cache-control', 'no-store')
    try {
      return reply.status(200).send(await input.projectsRootService!.listCandidates())
    } catch (error) {
      input.logFailure(req, 'error', 'projects-root-candidates-failed', error)
      return reply.status(500).send({ code: 'PROJECTS_ROOT_CANDIDATES_FAILED', message: 'Não foi possível listar pastas candidatas.' })
    }
  }
  const projectsRootPut: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.projectsRoot(req, reply)) return reply
    const parsed = z.object({
      projectsRoot: z.union([z.string().trim().min(1).max(1024), z.null()]),
    }).strict().safeParse(req.body)
    if (!parsed.success) {
      return reply.status(400).send({ code: 'INVALID_PROJECTS_ROOT_INPUT', issues: parsed.error.issues })
    }
    reply.header('cache-control', 'no-store')
    try {
      return reply.status(200).send(await input.projectsRootService!.setPreference(parsed.data.projectsRoot))
    } catch (error) {
      if (error instanceof ProjectsRootError) {
        const status = error.code === 'persist-failed' ? 500 : 400
        return reply.status(status).send({ code: error.code, message: error.message })
      }
      input.logFailure(req, 'error', 'projects-root-write-failed', error)
      return reply.status(500).send({ code: 'PROJECTS_ROOT_WRITE_FAILED', message: 'Não foi possível salvar a pasta de projetos.' })
    }
  }

  app.post('/api/local/projects/provision', projectProvisioning)
  app.get('/api/local/project-intake/sources', intakeSources)
  app.post('/api/local/project-intake/preview', intakePreview)
  app.post('/api/local/project-intake/confirm', intakeConfirm)
  app.get('/api/local/project-intake/binding/:projectId', intakeBindingGet)
  app.post('/api/local/project-intake/bind', intakeBind)
  app.post('/api/local/project-intake/rescan', intakeRescan)
  app.get('/api/local/projects-root', projectsRootGet)
  app.get('/api/local/projects-root/candidates', projectsRootCandidates)
  app.put('/api/local/projects-root', projectsRootPut)
  app.get('/api/local/projects/:projectId/status', projectStatus)
  app.get('/api/local/projects/:projectId/review-timeline', humanReviewTimeline)
  app.get('/api/local/environment-bootstrap', environmentStatus)
  app.post('/api/local/environment-bootstrap/recover', environmentRecover)
}
