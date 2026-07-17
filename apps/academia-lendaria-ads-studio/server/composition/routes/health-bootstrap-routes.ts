import type { FastifyInstance, RouteHandlerMethod } from 'fastify'
import { getBffHealth } from '../../index.js'
import { getWorkerHealth } from '../../worker/index.js'
import { readReadinessSnapshot } from '../../readiness.js'
import { LocalBootstrapClosedError, localBootstrapInputSchema, type LocalBootstrapService } from '../../local-bootstrap.js'
import type { RuntimeGuards } from '../runtime-guards.js'

export function registerHealthBootstrapRoutes(app: FastifyInstance, input: {
  guards: RuntimeGuards
  localBootstrapService: LocalBootstrapService | null
  readinessFile?: string
}): void {
  const health: RouteHandlerMethod = async (_req, reply) => reply.status(200).send({
    status: 'ok', bff: getBffHealth(), worker: getWorkerHealth(), uptime: process.uptime(),
  })
  const healthz: RouteHandlerMethod = async (_req, reply) => reply.status(200).send({ status: 'ok' })
  const readiness: RouteHandlerMethod = async (_req, reply) => {
    reply.header('cache-control', 'no-store')
    return reply.status(200).send(await readReadinessSnapshot(input.readinessFile ?? process.env.MARKETING_STUDIO_READINESS_FILE))
  }
  const bootstrapStatus: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.bootstrap(req, reply)) return reply
    reply.header('cache-control', 'no-store')
    try { return reply.status(200).send(await input.localBootstrapService!.status()) }
    catch { return reply.status(503).send({ code: 'LOCAL_BOOTSTRAP_UNAVAILABLE', message: 'Não foi possível consultar o primeiro acesso.' }) }
  }
  const bootstrapCreate: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.bootstrap(req, reply)) return reply
    const parsed = localBootstrapInputSchema.safeParse(req.body)
    if (!parsed.success) return reply.status(400).send({ code: 'INVALID_LOCAL_BOOTSTRAP_INPUT', issues: parsed.error.issues })
    try { return reply.status(201).send(await input.localBootstrapService!.create(parsed.data)) }
    catch (error) {
      if (error instanceof LocalBootstrapClosedError) return reply.status(409).send({ code: 'LOCAL_BOOTSTRAP_CLOSED', message: error.message })
      return reply.status(500).send({ code: 'LOCAL_BOOTSTRAP_FAILED', message: 'Não foi possível concluir o primeiro acesso.' })
    }
  }
  app.get('/health', health)
  app.get('/healthz', healthz)
  app.get('/api/local/readiness', readiness)
  app.get('/api/local/bootstrap/status', bootstrapStatus)
  app.post('/api/local/bootstrap', bootstrapCreate)
}
