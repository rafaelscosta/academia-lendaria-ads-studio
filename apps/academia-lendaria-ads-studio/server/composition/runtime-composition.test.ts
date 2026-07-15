import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { buildApp } from '../app.js'
import { RUNTIME_COMPOSITION_GRAPH, validateRuntimeCompositionGraph } from './runtime-composition.js'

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
})
