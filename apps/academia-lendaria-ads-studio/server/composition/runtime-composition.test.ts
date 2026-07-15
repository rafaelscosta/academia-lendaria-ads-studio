import { access, readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { buildApp } from '../app.js'
import { RUNTIME_COMPOSITION_GRAPH, validateRuntimeCompositionGraph } from './runtime-composition.js'
import { LOCAL_RUNNER_TOKEN_HEADER } from '../local-runner-security.js'
import type { RuntimeMetricSample } from '../observability/runtime-observability.js'

describe('explicit runtime composition root', () => {
  it('keeps concrete adapters behind the composition boundary', async () => {
    const appSource = await readFile(new URL('../app.ts', import.meta.url), 'utf8')
    expect(appSource).not.toContain('supabase-skill-job-store')
    expect(appSource).not.toContain('createBackendSupabaseClient')
    expect(appSource).not.toContain('createSkillRunWorker')
    expect(appSource).toContain('./composition/runtime-composition.js')
  })

  it('declares an acyclic graph with no domain-to-adapter dependency', () => {
    expect(validateRuntimeCompositionGraph(RUNTIME_COMPOSITION_GRAPH)).toEqual({ ok: true })
    expect(RUNTIME_COMPOSITION_GRAPH.edges.some((edge) =>
      edge.from.startsWith('domain:') && edge.to.startsWith('adapter:'),
    )).toBe(false)
  })

  it('maps graph nodes to real bounded modules imported by the composition root', async () => {
    const source = await readFile(new URL('./runtime-composition.ts', import.meta.url), 'utf8')
    for (const module of [
      './runtime-adapters.js',
      './runtime-guards.js',
      './runtime-scheduler.js',
      './runtime-recovery.js',
      './runtime-governance.js',
      './routes/health-bootstrap-routes.js',
      './routes/project-routes.js',
      './routes/artifact-approval-routes.js',
      './routes/creative-factory-routes.js',
      './routes/skill-run-routes.js',
    ]) expect(source).toContain(module)
    for (const node of RUNTIME_COMPOSITION_GRAPH.nodes) {
      expect(node.module.length).toBeGreaterThan(0)
      await expect(access(new URL(node.module, import.meta.url))).resolves.toBeUndefined()
    }
  })

  it('preserves the HTTP surface while propagating an opaque request id', async () => {
    const app = await buildApp({ skillRunner: null, recoverOnBoot: false })
    const response = await app.inject({
      method: 'GET',
      url: '/health',
      headers: { 'x-request-id': 'customer@example.com-/Users/operator/private' },
    })
    await app.close()

    expect(response.statusCode).toBe(200)
    expect(response.headers['x-request-id']).toMatch(/^corr_request_[a-f0-9]{24}$/)
    expect(response.body).toContain('"status":"ok"')
  })

  it('emits correlated query and journal samples without entity ids as labels', async () => {
    const samples: RuntimeMetricSample[] = []
    const app = await buildApp({
      localRunnerToken: 'observability-test-token',
      recoverOnBoot: false,
      telemetrySink: { observe: (sample) => samples.push(sample) },
      skillRunner: {
        async run(skillId) {
          return {
            skillId, skillHash: 'hash', model: 'test',
            proposal: { summary: 'ok', resultMarkdown: 'ok', artifacts: [], fields: [], questions: [], warnings: [] },
          }
        },
      },
    })
    const response = await app.inject({
      method: 'POST',
      url: '/api/local/skills/offerbook/run',
      headers: { [LOCAL_RUNNER_TOKEN_HEADER]: 'observability-test-token' },
      payload: { projectId: 'private-project-id', brief: {} },
    })
    expect(response.statusCode).toBe(202)
    await new Promise((resolve) => setTimeout(resolve, 10))
    await app.close()

    expect(samples.some((sample) => sample.name === 'runtime_query_duration_ms')).toBe(true)
    expect(samples.some((sample) => sample.name === 'runtime_journal_operations_total')).toBe(true)
    expect(JSON.stringify(samples.map((sample) => sample.labels))).not.toContain('private-project-id')
    expect(samples.every((sample) => sample.correlation.request?.startsWith('corr_request_'))).toBe(true)
  })
})
