import { createHash, randomUUID } from 'node:crypto'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { z } from 'zod'
import {
  redactEvidence,
  type EvidencePrivacyMetadata,
} from '../evidence-privacy.js'

export type RuntimeCorrelationScope = 'request' | 'job' | 'project' | 'artifact'
export type RuntimeMetricType = 'counter' | 'gauge' | 'histogram'

export interface RuntimeMetricDefinition {
  type: RuntimeMetricType
  unit: string
  origin: string
  labels: readonly string[]
  description: string
}

export const RUNTIME_METRIC_CATALOG = {
  runtime_query_duration_ms: {
    type: 'histogram', unit: 'milliseconds', origin: 'http-query', labels: ['route', 'outcome'],
    description: 'Tempo das queries HTTP do runtime.',
  },
  runtime_stream_connections: {
    type: 'gauge', unit: 'connections', origin: 'sse', labels: ['outcome'],
    description: 'Conexões SSE observadas pelo processo.',
  },
  runtime_journal_operations_total: {
    type: 'counter', unit: 'operations', origin: 'skill-run-journal', labels: ['operation', 'outcome'],
    description: 'Operações no journal durável de skill runs.',
  },
  runtime_errors_total: {
    type: 'counter', unit: 'errors', origin: 'runtime', labels: ['route', 'errorClass'],
    description: 'Erros tratados pelo runtime.',
  },
  runtime_recovery_runs_total: {
    type: 'counter', unit: 'runs', origin: 'startup-recovery', labels: ['outcome'],
    description: 'Runs examinados ou retomados durante recovery.',
  },
} as const satisfies Record<string, RuntimeMetricDefinition>

export type RuntimeMetricName = keyof typeof RUNTIME_METRIC_CATALOG

export interface RuntimeMetricLabelsByName {
  runtime_query_duration_ms: { route: string; outcome: 'ok' | 'error' }
  runtime_stream_connections: { outcome: 'open' | 'closed' }
  runtime_journal_operations_total: { operation: 'create' | 'view' | 'retry'; outcome: 'ok' | 'error' }
  runtime_errors_total: { route: string; errorClass: 'validation' | 'http' | 'runtime' }
  runtime_recovery_runs_total: { outcome: 'ok' | 'warning' }
}

const BOUNDED_ROUTES = new Set([
  'unmatched', '/health', '/healthz', '/api/local/readiness', '/api/local/bootstrap/status', '/api/local/bootstrap',
  '/api/local/project-intake/sources', '/api/local/project-intake/preview', '/api/local/project-intake/confirm',
  '/api/local/projects/:projectId/status', '/api/local/environment-bootstrap', '/api/local/environment-bootstrap/recover',
  '/api/local/artifact-approvals/plan', '/api/local/artifact-approvals', '/api/local/artifact-approvals/:id/repair',
  '/api/local/creative-factory/packs', '/api/local/creative-factory/catalog',
  '/api/local/creative-factory/brand-packs/preview', '/api/local/creative-factory/brand-packs',
  '/api/local/creative-factory/batches/:batchId/assets/:assetId', '/api/local/creative-factory/batches/:batchId/promote',
  '/api/local/skills/:skillId/run', '/api/local/skill-runs/:jobId', '/api/local/skill-runs/:jobId/stream',
  '/api/local/skill-runs/:jobId/cancel', '/api/local/skill-runs/:jobId/retry',
])

const runtimeObservabilityConfigSchema = z.object({
  querySlowMs: z.number().int().positive().max(300_000),
  streamWarningConnections: z.number().int().positive().max(100_000),
  journalSlowMs: z.number().int().positive().max(300_000),
  recoveryWarningRuns: z.number().int().positive().max(1_000_000),
}).strict()

export type RuntimeObservabilityConfig = z.infer<typeof runtimeObservabilityConfigSchema>

export function parseRuntimeObservabilityConfig(input: unknown): RuntimeObservabilityConfig {
  return runtimeObservabilityConfigSchema.parse(input)
}

export type RuntimeMetricSample = {
  [Name in RuntimeMetricName]: {
  name: Name
  value: number
  labels: Readonly<RuntimeMetricLabelsByName[Name]>
  correlation: Readonly<Partial<Record<RuntimeCorrelationScope, string>>>
  }
}[RuntimeMetricName]

export interface RuntimeTelemetrySink {
  observe(sample: RuntimeMetricSample): void
}

function normalizedLabels<Name extends RuntimeMetricName>(
  name: Name,
  labels: RuntimeMetricLabelsByName[Name],
): RuntimeMetricLabelsByName[Name] {
  const expected = RUNTIME_METRIC_CATALOG[name].labels
  const actual = Object.keys(labels)
  if (actual.length !== expected.length || actual.some((key) => !(expected as readonly string[]).includes(key))) {
    throw new Error(`invalid label keys for metric ${name}`)
  }
  const value = { ...labels } as Record<string, string>
  if ('route' in value && !BOUNDED_ROUTES.has(value.route)) value.route = 'unmatched'
  const allowed: Record<RuntimeMetricName, Record<string, readonly string[]>> = {
    runtime_query_duration_ms: { outcome: ['ok', 'error'] },
    runtime_stream_connections: { outcome: ['open', 'closed'] },
    runtime_journal_operations_total: { operation: ['create', 'view', 'retry'], outcome: ['ok', 'error'] },
    runtime_errors_total: { errorClass: ['validation', 'http', 'runtime'] },
    runtime_recovery_runs_total: { outcome: ['ok', 'warning'] },
  }
  for (const [key, choices] of Object.entries(allowed[name])) {
    if (!choices.includes(value[key]!)) throw new Error(`invalid label value for metric ${name}.${key}`)
  }
  return value as unknown as RuntimeMetricLabelsByName[Name]
}

export function createRuntimeMetricEmitter(sink?: RuntimeTelemetrySink) {
  return function emit<Name extends RuntimeMetricName>(
    name: Name,
    value: number,
    labels: RuntimeMetricLabelsByName[Name],
    correlation: Readonly<Partial<Record<RuntimeCorrelationScope, string>>>,
  ): void {
    if (!(name in RUNTIME_METRIC_CATALOG)) throw new Error(`unknown metric: ${String(name)}`)
    if (!Number.isFinite(value)) throw new Error(`invalid metric value for ${name}`)
    const sample = sanitizeTelemetry({ name, value, labels: normalizedLabels(name, labels), correlation }).value as RuntimeMetricSample
    try { sink?.observe(sample) } catch { /* telemetry cannot break the runtime */ }
  }
}

export interface RuntimeTelemetrySanitized<T> {
  value: T
  metadata: EvidencePrivacyMetadata
}

export function createOpaqueCorrelationId(scope: RuntimeCorrelationScope, source?: string): string {
  const seed = source && source.length > 0 ? source : randomUUID()
  const digest = createHash('sha256').update(`runtime-correlation:${scope}:${seed}`).digest('hex').slice(0, 24)
  return `corr_${scope}_${digest}`
}

function replaceIdentityFields(value: unknown): unknown {
  if (!value || typeof value !== 'object') return value
  const source = value as Record<string, unknown>
  const target: Record<string, unknown> = {}
  for (const [key, entry] of Object.entries(source)) {
    if (key === 'projectId' && typeof entry === 'string') {
      target.projectCorrelationId = createOpaqueCorrelationId('project', entry)
    } else if (key === 'artifactId' && typeof entry === 'string') {
      target.artifactCorrelationId = createOpaqueCorrelationId('artifact', entry)
    } else if (key === 'jobId' && typeof entry === 'string') {
      target.jobCorrelationId = createOpaqueCorrelationId('job', entry)
    } else if (Array.isArray(entry)) {
      target[key] = entry.map(replaceIdentityFields)
    } else if (entry && typeof entry === 'object') {
      target[key] = replaceIdentityFields(entry)
    } else {
      target[key] = entry
    }
  }
  return target
}

/** Central W2.2 policy is the single sanitizer for every emitted telemetry value. */
export function sanitizeTelemetry<T>(value: T): RuntimeTelemetrySanitized<T> {
  return redactEvidence(replaceIdentityFields(value) as T, { category: 'log' })
}

function boundedRoute(request: FastifyRequest): string {
  return request.routeOptions.url || 'unmatched'
}

function boundedErrorClass(error: Error): 'validation' | 'http' | 'runtime' {
  if (error.name.includes('Zod') || error.name.includes('Validation')) return 'validation'
  if ('statusCode' in error && typeof error.statusCode === 'number') return 'http'
  return 'runtime'
}

function requestCorrelation(request: FastifyRequest): Record<RuntimeCorrelationScope, string> {
  const header = request.headers['x-request-id']
  const source = Array.isArray(header) ? header[0] : header
  const params = request.params as Record<string, unknown> | undefined
  return {
    request: createOpaqueCorrelationId('request', source),
    job: createOpaqueCorrelationId('job', typeof params?.jobId === 'string' ? params.jobId : `${request.id}:job`),
    project: createOpaqueCorrelationId('project', `${request.id}:project`),
    artifact: createOpaqueCorrelationId('artifact', typeof params?.id === 'string' ? params.id : `${request.id}:artifact`),
  }
}

declare module 'fastify' {
  interface FastifyRequest {
    runtimeCorrelation: Record<RuntimeCorrelationScope, string>
    runtimeStartedAt: number
  }
}

export function registerRuntimeObservability(
  app: FastifyInstance,
  options: { config: RuntimeObservabilityConfig; sink?: RuntimeTelemetrySink },
): RuntimeObservabilityConfig {
  const config = parseRuntimeObservabilityConfig(options.config)
  const emit = createRuntimeMetricEmitter(options.sink)

  app.decorateRequest('runtimeCorrelation', null as unknown as Record<RuntimeCorrelationScope, string>)
  app.decorateRequest('runtimeStartedAt', 0)
  app.addHook('onRequest', async (request, reply) => {
    request.runtimeStartedAt = performance.now()
    request.runtimeCorrelation = requestCorrelation(request)
    reply.header('x-request-id', request.runtimeCorrelation.request)
  })
  app.addHook('preHandler', async (request) => {
    const params = request.params as Record<string, unknown> | undefined
    const body = request.body as Record<string, unknown> | undefined
    const projectId = typeof params?.projectId === 'string' ? params.projectId : body?.projectId
    const jobId = typeof params?.jobId === 'string' ? params.jobId : body?.jobId
    const artifactId = typeof params?.artifactId === 'string'
      ? params.artifactId
      : typeof params?.id === 'string' ? params.id : body?.artifactId
    if (typeof projectId === 'string') request.runtimeCorrelation.project = createOpaqueCorrelationId('project', projectId)
    if (typeof jobId === 'string') request.runtimeCorrelation.job = createOpaqueCorrelationId('job', jobId)
    if (typeof artifactId === 'string') request.runtimeCorrelation.artifact = createOpaqueCorrelationId('artifact', artifactId)
  })
  app.addHook('onResponse', async (request, reply) => {
    const durationMs = Math.max(0, performance.now() - request.runtimeStartedAt)
    emit('runtime_query_duration_ms', durationMs,
      { route: boundedRoute(request), outcome: reply.statusCode < 500 ? 'ok' : 'error' }, request.runtimeCorrelation)
    const event = sanitizeTelemetry({
      event: durationMs >= config.querySlowMs ? 'runtime-query-slow' : 'runtime-query-complete',
      route: boundedRoute(request),
      outcome: reply.statusCode < 500 ? 'ok' : 'error',
      durationMs: Math.round(durationMs),
    })
    const level = durationMs >= config.querySlowMs ? 'warn' : 'info'
    request.log[level]({ telemetry: event.value, correlation: request.runtimeCorrelation }, event.value.event)
  })
  app.addHook('onError', async (request, _reply, error) => {
    const errorClass = boundedErrorClass(error)
    const sanitized = sanitizeTelemetry({ errorClass, message: error.message })
    request.log.error({ telemetry: sanitized.value, correlation: request.runtimeCorrelation }, 'runtime request failed')
    emit('runtime_errors_total', 1, { route: boundedRoute(request), errorClass }, request.runtimeCorrelation)
  })
  return config
}
