import { readFile } from 'node:fs/promises'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { buildApp } from '../app.js'
import { RUNTIME_COMPOSITION_GRAPH, validateRuntimeCompositionGraph } from './runtime-composition.js'
import { LOCAL_RUNNER_TOKEN_HEADER } from '../local-runner-security.js'
import type { RuntimeMetricSample } from '../observability/runtime-observability.js'

const GRAPH_SCOPE = [
  './routes/artifact-approval-routes.ts',
  './routes/creative-factory-routes.ts',
  './routes/health-bootstrap-routes.ts',
  './routes/project-routes.ts',
  './routes/skill-run-routes.ts',
  './runtime-adapters.ts',
  './runtime-admission.ts',
  './runtime-composition.ts',
  './runtime-governance.ts',
  './runtime-graph.ts',
  './runtime-guards.ts',
  './runtime-lifecycle.ts',
  './runtime-recovery.ts',
  './runtime-scheduler.ts',
  '../artifact-approval.ts',
  '../evidence-privacy.ts',
  '../jobs/events.ts',
  '../jobs/skill-run-worker.ts',
  '../jobs/store.ts',
  '../local-skill-runner.ts',
  '../observability/runtime-observability.ts',
] as const

async function deriveScopedImportGraph(): Promise<{
  nodes: string[]
  edges: Array<{ from: string; to: string }>
}> {
  const scopeByUrl = new Map(GRAPH_SCOPE.map((module) => [new URL(module, import.meta.url).href, module]))
  const edges = new Map<string, { from: string; to: string }>()
  for (const module of GRAPH_SCOPE) {
    const sourceUrl = new URL(module, import.meta.url)
    const source = await readFile(sourceUrl, 'utf8')
    const ast = ts.createSourceFile(sourceUrl.pathname, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
    for (const statement of ast.statements) {
      if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue
      const specifier = statement.moduleSpecifier.text
      if (!specifier.startsWith('.')) continue
      const targetUrl = new URL(specifier.replace(/\.js$/, '.ts'), sourceUrl)
      const target = scopeByUrl.get(targetUrl.href)
      if (target) edges.set(`${module}->${target}`, { from: module, to: target })
    }
  }
  return {
    nodes: [...GRAPH_SCOPE].sort(),
    edges: [...edges.values()].sort((left, right) => `${left.from}->${left.to}`.localeCompare(`${right.from}->${right.to}`)),
  }
}

describe('explicit runtime composition root', () => {
  it('keeps concrete adapters behind the composition boundary', async () => {
    const appSource = await readFile(new URL('../app.ts', import.meta.url), 'utf8')
    expect(appSource).not.toContain('supabase-skill-job-store')
    expect(appSource).not.toContain('createBackendSupabaseClient')
    expect(appSource).not.toContain('createSkillRunWorker')
    expect(appSource).toContain('./composition/runtime-composition.js')
  })

  it('resolves creative-factory TMP via os.tmpdir and honors PROJECTS_ROOT (STORY-23.W2.4)', async () => {
    const source = await readFile(new URL('./runtime-composition.ts', import.meta.url), 'utf8')
    // No fixed Unix /tmp fallback (invalid on Windows).
    expect(source).not.toMatch(/TMPDIR\s*\?\?\s*['"]\/tmp['"]/)
    expect(source).toMatch(/from 'node:os'/)
    expect(source).toMatch(/tmpdir\(\)/)
    // projectsRoot accepts operator override.
    expect(source).toMatch(/PROJECTS_ROOT/)
    expect(source).toMatch(/options\.projectsRoot/)
  })

  it('declares an acyclic graph with no domain-to-adapter dependency', () => {
    expect(validateRuntimeCompositionGraph(RUNTIME_COMPOSITION_GRAPH)).toEqual({ ok: true })
    expect(RUNTIME_COMPOSITION_GRAPH.edges.some((edge) =>
      edge.from.startsWith('domain:') && edge.to.startsWith('adapter:'),
    )).toBe(false)
  })

  it('exactly matches the scoped internal TypeScript import graph', async () => {
    const actual = await deriveScopedImportGraph()
    const moduleById = new Map(RUNTIME_COMPOSITION_GRAPH.nodes.map((node) => [node.id, node.module]))
    expect(new Set(moduleById.values()).size).toBe(RUNTIME_COMPOSITION_GRAPH.nodes.length)
    const declared = {
      nodes: RUNTIME_COMPOSITION_GRAPH.nodes.map((node) => node.module).sort(),
      edges: RUNTIME_COMPOSITION_GRAPH.edges.map((edge) => ({
        from: moduleById.get(edge.from)!,
        to: moduleById.get(edge.to)!,
      })).sort((left, right) => `${left.from}->${left.to}`.localeCompare(`${right.from}->${right.to}`)),
    }
    expect(declared).toEqual(actual)
    expect(actual.nodes).toContain('./runtime-lifecycle.ts')
    expect(actual.edges).toContainEqual({ from: './runtime-scheduler.ts', to: './runtime-lifecycle.ts' })
    expect(actual.edges).toContainEqual({ from: './runtime-composition.ts', to: '../jobs/skill-run-worker.ts' })
    expect(actual.edges).toContainEqual({ from: './runtime-composition.ts', to: './runtime-adapters.ts' })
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
