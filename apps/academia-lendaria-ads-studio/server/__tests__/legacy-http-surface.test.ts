/**
 * Caracterização da superfície HTTP legada (Plano 005).
 *
 * O BFF montava `/trpc/*` e `/jobs/:jobId/stream` sem o boundary loopback+token
 * aplicado em `/api/local/*`. Estas rotas não têm consumidor no frontend nem no
 * E2E e foram desmontadas.
 *
 * As asserções abaixo exigem o contrato PADRÃO de not-found do Fastify (corpo
 * `{message, error, statusCode}`), não apenas o status 404: o SSE de AdsJob
 * respondia 404 com um corpo próprio (`{error: 'job ... not found'}`), então um
 * teste que checasse só o status passaria mesmo com a rota ainda montada.
 *
 * O boundary de `/api/local/*` é caracterizado junto para provar que a remoção
 * não tocou a superfície local em uso.
 */
import { afterEach, describe, expect, it } from 'vitest'
import type { LightMyRequestResponse } from 'fastify'
import { buildApp } from '../app.js'
import { LOCAL_RUNNER_TOKEN_HEADER } from '../local-runner-security.js'

const TOKEN = 'legacy-surface-test-token'
const AUTH = { [LOCAL_RUNNER_TOKEN_HEADER]: TOKEN }

type BuiltApp = Awaited<ReturnType<typeof buildApp>>

const apps: BuiltApp[] = []

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()))
})

async function buildTestApp(): Promise<BuiltApp> {
  const app = await buildApp({
    campaignRepo: null,
    skillRunner: null,
    localRunnerToken: TOKEN,
    recoverOnBoot: false,
  })
  apps.push(app)
  return app
}

/**
 * Not-found padrão do Fastify: prova que NENHUM handler respondeu — a rota não
 * existe. Um 404 com corpo customizado (o antigo SSE) falha aqui.
 */
function expectDefaultFastifyNotFound(
  response: LightMyRequestResponse,
  method: string,
  url: string,
): void {
  expect(response.statusCode).toBe(404)
  expect(response.headers['content-type']).toContain('application/json')
  expect(response.json()).toEqual({
    message: `Route ${method}:${url} not found`,
    error: 'Not Found',
    statusCode: 404,
  })
}

describe('superfície HTTP legada desmontada (Plano 005)', () => {
  it('não monta o adaptador tRPC em GET /trpc/*', async () => {
    const app = await buildTestApp()
    const response = await app.inject({ method: 'GET', url: '/trpc/jobs.get' })
    expectDefaultFastifyNotFound(response, 'GET', '/trpc/jobs.get')
  })

  it('não monta o adaptador tRPC em POST /trpc/*', async () => {
    const app = await buildTestApp()
    const response = await app.inject({ method: 'POST', url: '/trpc/jobs.enqueue', payload: {} })
    expectDefaultFastifyNotFound(response, 'POST', '/trpc/jobs.enqueue')
  })

  it('não monta o SSE de AdsJob em GET /jobs/:jobId/stream', async () => {
    const app = await buildTestApp()
    const response = await app.inject({ method: 'GET', url: '/jobs/nonexistent/stream' })
    expectDefaultFastifyNotFound(response, 'GET', '/jobs/nonexistent/stream')
  })
})

describe('superfície preservada pela remoção', () => {
  it('mantém /health em 200', async () => {
    const app = await buildTestApp()
    const response = await app.inject({ method: 'GET', url: '/health' })
    expect(response.statusCode).toBe(200)
    expect(response.json().status).toBe('ok')
  })

  it('mantém o contrato de /api/local/skill-runs com o runner desligado', async () => {
    const app = await buildTestApp()
    const response = await app.inject({
      method: 'GET',
      url: '/api/local/skill-runs/nonexistent',
      headers: AUTH,
    })
    expect(response.statusCode).toBe(503)
    expect(response.json().code).toBe('LOCAL_SKILL_RUNNER_DISABLED')
  })

  it('mantém o boundary loopback de /api/local/skill-runs', async () => {
    const app = await buildTestApp()
    const response = await app.inject({
      method: 'GET',
      url: '/api/local/skill-runs/nonexistent',
      remoteAddress: '192.168.1.20',
      headers: AUTH,
    })
    expect(response.statusCode).toBe(403)
    expect(response.json().code).toBe('LOCAL_SKILL_RUNNER_LOOPBACK_ONLY')
  })
})
