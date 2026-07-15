import type { FastifyInstance, FastifyRequest, RouteHandlerMethod } from 'fastify'
import { z } from 'zod'
import { parseSkillRunEventCursor, type SkillRunEventBus } from '../../jobs/events.js'
import type { SkillRunJobStore } from '../../jobs/store.js'
import type { SkillRunWorker } from '../../jobs/skill-run-worker.js'
import { WorkspaceMismatchError, type LocalRunnerLimits } from '../../local-runner-security.js'
import { createOpaqueCorrelationId, type RuntimeObservabilityConfig } from '../../observability/runtime-observability.js'
import { admitRuntimeSkillRun } from '../runtime-admission.js'
import type { RuntimeGuards } from '../runtime-guards.js'
import type { RuntimeScheduler } from '../runtime-scheduler.js'

type JournalObserver = (request: FastifyRequest, operation: 'create' | 'view' | 'retry', startedAt: number, outcome: 'ok' | 'error') => void
type StreamObserver = (value: number, outcome: 'open' | 'closed', request: FastifyRequest) => void
type FailureLogger = (request: FastifyRequest, level: 'error' | 'warn', event: string, error: unknown) => void

export function registerSkillRunRoutes(app: FastifyInstance, input: {
  limits: LocalRunnerLimits
  guards: RuntimeGuards
  scheduler: RuntimeScheduler | null
  worker: SkillRunWorker | null
  store: SkillRunJobStore
  bus: SkillRunEventBus
  stream: { heartbeatIntervalMs: number; replayLimit: number }
  observability: RuntimeObservabilityConfig
  resolveWorkspaceId(projectId: string, provided?: string): Promise<string>
  observeJournal: JournalObserver
  observeStream: StreamObserver
  logFailure: FailureLogger
}): void {
  let activeStreamConnections = 0
  const runSchema = z.object({
    workspaceId: z.string().min(1).optional(), projectId: z.string().min(1), brief: z.record(z.unknown()),
    context: z.record(z.unknown()).optional(), operatorInput: z.string().max(20_000).optional(),
  })
  const create: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.skillRun(req, reply)) return reply
    const parsed = runSchema.safeParse(req.body)
    if (!parsed.success) return reply.status(400).send({ code: 'INVALID_SKILL_INPUT', issues: parsed.error.issues })
    const { skillId } = req.params as { skillId: string }
    const startedAt = performance.now()
    const admission = await admitRuntimeSkillRun({
      lifecycle: input.scheduler!.lifecycle, store: input.store,
      request: { ...parsed.data, skillId }, resolveWorkspaceId: input.resolveWorkspaceId,
    })
    if (admission.status === 'busy') return reply.status(429).send({ code: 'LOCAL_SKILL_RUNNER_BUSY', message: `Limite de execuções simultâneas atingido (${input.limits.maxConcurrency}). Tente novamente em instantes.` })
    if (admission.status === 'accepted') {
      req.runtimeCorrelation.job = createOpaqueCorrelationId('job', admission.job.jobId)
      input.observeJournal(req, 'create', startedAt, 'ok')
      return reply.status(202).send({ jobId: admission.job.jobId, status: admission.job.status })
    }
    input.observeJournal(req, 'create', startedAt, 'error')
    if (admission.error instanceof WorkspaceMismatchError) return reply.status(400).send({ code: 'SKILL_RUN_WORKSPACE_MISMATCH', message: admission.error.message })
    input.logFailure(req, 'error', 'local-skill-enqueue-failed', admission.error)
    return reply.status(500).send({ code: 'LOCAL_SKILL_ENQUEUE_FAILED', message: admission.error instanceof Error ? admission.error.message : 'Falha ao registrar a execução da skill.' })
  }
  const view: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.skillRun(req, reply)) return reply
    const { jobId } = req.params as { jobId: string }
    const startedAt = performance.now()
    const result = await input.store.view(jobId)
    input.observeJournal(req, 'view', startedAt, result ? 'ok' : 'error')
    if (!result) return reply.status(404).send({ code: 'SKILL_RUN_NOT_FOUND', message: `Run ${jobId} não encontrado.` })
    return reply.status(200).send(result)
  }
  const stream: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.skillRun(req, reply)) return reply
    const { jobId } = req.params as { jobId: string }
    const cursorHeader = Array.isArray(req.headers['last-event-id']) ? req.headers['last-event-id'][0] : req.headers['last-event-id']
    const cursorQuery = (req.query as { cursor?: unknown }).cursor
    if (cursorQuery !== undefined && typeof cursorQuery !== 'string') return reply.status(400).send({ code: 'INVALID_SKILL_RUN_CURSOR', message: 'Cursor SSE inválido.' })
    let queryCursor: number | undefined
    let headerCursor: number | undefined
    try {
      queryCursor = cursorQuery === undefined ? undefined : parseSkillRunEventCursor(cursorQuery)
      headerCursor = cursorHeader === undefined ? undefined : parseSkillRunEventCursor(cursorHeader)
    } catch { return reply.status(400).send({ code: 'INVALID_SKILL_RUN_CURSOR', message: 'Cursor SSE inválido.' }) }
    if (queryCursor !== undefined && headerCursor !== undefined && queryCursor !== headerCursor) return reply.status(400).send({ code: 'SKILL_RUN_CURSOR_CONFLICT', message: 'Cursor SSE da query diverge de Last-Event-ID.' })
    const requestedCursor = queryCursor ?? headerCursor
    const latestCursor = parseSkillRunEventCursor(input.bus.latestEventId(jobId))
    const resetCursor = requestedCursor !== undefined && requestedCursor > latestCursor
    const replayAfter = String(resetCursor ? latestCursor : requestedCursor ?? latestCursor)
    const startedAt = performance.now()
    const result = await input.store.view(jobId)
    input.observeJournal(req, 'view', startedAt, result ? 'ok' : 'error')
    if (!result) return reply.status(404).send({ code: 'SKILL_RUN_NOT_FOUND', message: `Run ${jobId} não encontrado.` })
    reply.raw.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' })
    if (resetCursor) reply.raw.write(`event: cursor-reset\ndata: ${JSON.stringify({ type: 'cursor-reset', payload: { cursor: String(latestCursor), reason: 'stream-generation-reset' } })}\n\n`)
    reply.raw.write(`event: snapshot\ndata: ${JSON.stringify({ type: 'snapshot', payload: result })}\n\n`)
    const unsubscribe = input.bus.subscribe(jobId, (event, eventId) => reply.raw.write(`id: ${eventId}\nevent: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`), replayAfter)
    activeStreamConnections += 1
    input.observeStream(activeStreamConnections, 'open', req)
    if (activeStreamConnections >= input.observability.streamWarningConnections) req.log.warn({ correlation: req.runtimeCorrelation, connections: activeStreamConnections }, 'runtime-stream-capacity-warning')
    const keepAlive = setInterval(() => {
      if (!reply.raw.destroyed) reply.raw.write(`event: heartbeat\ndata: ${JSON.stringify({ type: 'heartbeat', payload: { timestamp: new Date().toISOString() } })}\n\n`)
    }, input.stream.heartbeatIntervalMs)
    req.raw.on('close', () => {
      clearInterval(keepAlive); unsubscribe(); activeStreamConnections = Math.max(0, activeStreamConnections - 1)
      input.observeStream(activeStreamConnections, 'closed', req)
    })
    return reply
  }
  const cancel: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.skillRun(req, reply)) return reply
    const { jobId } = req.params as { jobId: string }
    input.scheduler!.removeQueued(jobId)
    const result = await input.worker!.cancel(jobId)
    if (!result.ok) {
      const notFound = result.reason?.includes('não encontrado')
      return reply.status(notFound ? 404 : 409).send({ code: notFound ? 'SKILL_RUN_NOT_FOUND' : 'SKILL_RUN_CANCEL_REJECTED', message: result.reason ?? 'Não foi possível cancelar o run.' })
    }
    return reply.status(200).send({ ok: true })
  }
  const retry: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.skillRun(req, reply)) return reply
    const { jobId } = req.params as { jobId: string }
    const startedAt = performance.now()
    const retried = await input.store.startRetry(jobId)
    input.observeJournal(req, 'retry', startedAt, retried ? 'ok' : 'error')
    if (!retried) {
      const existing = await input.store.get(jobId)
      if (!existing) return reply.status(404).send({ code: 'SKILL_RUN_NOT_FOUND', message: `Run ${jobId} não encontrado.` })
      return reply.status(409).send({ code: 'SKILL_RUN_RETRY_REJECTED', message: `Run ${jobId} não está em estado terminal (${existing.status}).` })
    }
    input.scheduler!.schedule(retried.jobId)
    return reply.status(202).send({ jobId: retried.jobId, attempt: retried.attempt, status: retried.status })
  }
  app.post('/api/local/skills/:skillId/run', { bodyLimit: input.limits.bodyLimitBytes }, create)
  app.get('/api/local/skill-runs/:jobId', view)
  app.get('/api/local/skill-runs/:jobId/stream', stream)
  app.post('/api/local/skill-runs/:jobId/cancel', cancel)
  app.post('/api/local/skill-runs/:jobId/retry', retry)
}
