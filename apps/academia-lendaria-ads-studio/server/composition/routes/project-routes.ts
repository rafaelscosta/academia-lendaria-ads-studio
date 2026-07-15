import type { FastifyInstance, FastifyRequest, RouteHandlerMethod } from 'fastify'
import { z } from 'zod'
import { ProjectIntakeError, type ProjectIntakeErrorCode, type ProjectIntakeService } from '../../project-intake.js'
import { ProjectStatusError, type ProjectStatusService } from '../../project-status/service.js'
import { HumanReviewTimelineError, type HumanReviewTimelineService } from '../../human-review-timeline.js'
import { EnvironmentBootstrapError, type EnvironmentBootstrapService } from '../../environment-bootstrap/service.js'
import type { RuntimeGuards } from '../runtime-guards.js'

type FailureLogger = (request: FastifyRequest, level: 'error' | 'warn', event: string, error: unknown) => void

function intakeStatus(code: ProjectIntakeErrorCode): number {
  if (code === 'project-not-found' || code === 'source-not-found') return 404
  if (code === 'manifest-stale') return 409
  if (['path-traversal', 'symlink-rejected', 'secret-rejected', 'allowlist-violation'].includes(code)) return 400
  return 500
}

export function registerProjectRoutes(app: FastifyInstance, input: {
  guards: RuntimeGuards
  projectIntakeService: ProjectIntakeService | null
  projectStatusService: ProjectStatusService | null
  humanReviewTimelineService: HumanReviewTimelineService | null
  environmentBootstrapService: EnvironmentBootstrapService | null
  deriveProjectWorkspaceId: (projectId: string) => Promise<string | null>
  logFailure: FailureLogger
}): void {
  const previewSchema = z.object({ projectId: z.string().min(1), sourceSlug: z.string().min(1) })
  const confirmSchema = previewSchema.extend({ expectedManifestHash: z.string().min(1) })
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
  const projectStatus: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.projectStatus(req, reply)) return reply
    const parsed = z.object({ projectId: z.string().min(1) }).safeParse(req.params)
    if (!parsed.success) return reply.status(400).send({ code: 'INVALID_PROJECT_STATUS_INPUT', issues: parsed.error.issues })
    reply.header('cache-control', 'no-store')
    try { return reply.status(200).send(await input.projectStatusService!.read(parsed.data.projectId)) }
    catch (error) {
      if (error instanceof ProjectStatusError) return reply.status(error.code === 'project-not-found' ? 404 : 400).send({ code: error.code, message: error.message })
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
  app.get('/api/local/project-intake/sources', intakeSources)
  app.post('/api/local/project-intake/preview', intakePreview)
  app.post('/api/local/project-intake/confirm', intakeConfirm)
  app.get('/api/local/projects/:projectId/status', projectStatus)
  app.get('/api/local/projects/:projectId/review-timeline', humanReviewTimeline)
  app.get('/api/local/environment-bootstrap', environmentStatus)
  app.post('/api/local/environment-bootstrap/recover', environmentRecover)
}
