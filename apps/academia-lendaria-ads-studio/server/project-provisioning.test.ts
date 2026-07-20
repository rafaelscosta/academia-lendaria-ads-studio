import { describe, expect, it, vi } from 'vitest'
import { buildApp } from './app.js'
import { LOCAL_RUNNER_TOKEN_HEADER } from './local-runner-security.js'
import {
  ProjectProvisioningError,
  createProjectProvisioningService,
  type ProjectProvisioningInput,
  type ProjectProvisioningStore,
} from './project-provisioning.js'

const IDS = {
  workspaceId: '11111111-1111-4111-8111-111111111111',
  projectId: '22222222-2222-4222-8222-222222222222',
  briefId: '33333333-3333-4333-8333-333333333333',
  idempotencyKey: '44444444-4444-4444-8444-444444444444',
}

const request: ProjectProvisioningInput = {
  accessToken: 'synthetic-user-session',
  ...IDS,
  slug: 'projeto-novo',
  name: 'Projeto Novo',
  briefData: { schemaVersion: '0.1.0', project: { slug: 'projeto-novo', name: 'Projeto Novo' } },
  fieldSources: {},
}

function httpPayload() {
  return {
    workspaceId: request.workspaceId,
    projectId: request.projectId,
    briefId: request.briefId,
    slug: request.slug,
    name: request.name,
    briefData: request.briefData,
    fieldSources: request.fieldSources,
  }
}

function store(): ProjectProvisioningStore {
  return {
    async authenticate() { return { userId: '55555555-5555-4555-8555-555555555555' } },
    async inspect() { return { exists: false } },
    async prepare(input) {
      return {
        replayed: false,
        project: {
          id: input.projectId, workspaceId: input.workspaceId, slug: input.slug,
          name: input.name, status: 'active', activeBriefRevisionId: null,
          createdAt: '2026-07-15T17:30:00.000Z', updatedAt: '2026-07-15T17:30:00.000Z',
        },
        brief: {
          id: input.briefId, workspaceId: input.workspaceId, projectId: input.projectId,
          revision: 1, schemaVersion: '1.0.0', status: 'draft', data: input.briefData,
          fieldSources: input.fieldSources, createdAt: '2026-07-15T17:30:00.000Z', updatedAt: '2026-07-15T17:30:00.000Z',
        },
      }
    },
    async complete(input) {
      return {
        replayed: false,
        project: { ...input.prepared.project, activeBriefRevisionId: input.prepared.brief.id },
        brief: { ...input.prepared.brief, status: 'active' },
      }
    },
    async abort() {},
  }
}

describe('project provisioning saga', () => {
  it('autentica, prepara, provisiona a raiz e só então ativa', async () => {
    const calls: string[] = []
    const base = store()
    const service = createProjectProvisioningService({
      store: {
        ...base,
        async authenticate(token) { calls.push(`auth:${token}`); return base.authenticate(token) },
        async prepare(input) { calls.push('prepare'); return base.prepare(input) },
        async complete(input) { calls.push('complete'); return base.complete(input) },
      },
      provisionRoot: async (slug) => { calls.push(`root:${slug}`) },
    })

    const result = await service.provision(request)
    expect(calls).toEqual(['auth:synthetic-user-session', 'prepare', 'root:projeto-novo', 'complete'])
    expect(result.project.activeBriefRevisionId).toBe(IDS.briefId)
  })

  it('não ativa quando o filesystem falha e mantém erro tratável', async () => {
    const complete = vi.fn()
    const base = store()
    const service = createProjectProvisioningService({
      store: { ...base, complete },
      provisionRoot: async () => { throw Object.assign(new Error('root ocupado'), { code: 'not-a-directory' }) },
    })

    await expect(service.provision(request)).rejects.toMatchObject({ code: 'root-provision-failed' } satisfies Partial<ProjectProvisioningError>)
    expect(complete).not.toHaveBeenCalled()
  })

  it('rejeita sessão inválida antes de preparar', async () => {
    const base = store()
    const prepare = vi.fn()
    const service = createProjectProvisioningService({
      store: { ...base, authenticate: async () => { throw new ProjectProvisioningError('unauthenticated', 'sessão inválida') }, prepare },
      provisionRoot: vi.fn(),
    })
    await expect(service.provision(request)).rejects.toMatchObject({ code: 'unauthenticated' })
    expect(prepare).not.toHaveBeenCalled()
  })

  it('aborta a preparação quando a raiz aparece sem ownership durante a corrida', async () => {
    const base = store()
    const abort = vi.fn(base.abort)
    const service = createProjectProvisioningService({
      store: { ...base, abort },
      inspectRoot: async () => false,
      provisionRoot: async () => ({ created: false }),
    })
    await expect(service.provision(request)).rejects.toMatchObject({
      code: 'root-provision-failed',
      cause: { code: 'root-ownership-conflict' },
    })
    expect(abort).toHaveBeenCalledOnce()
  })

  it('não aborta a preparação compartilhada por duas chamadas idempotentes concorrentes', async () => {
    const base = store()
    const abort = vi.fn(base.abort)
    let prepares = 0
    let roots = 0
    let releaseFirstRoot!: () => void
    const secondRootEntered = new Promise<void>((resolve) => { releaseFirstRoot = resolve })
    const service = createProjectProvisioningService({
      store: {
        ...base,
        abort,
        async prepare(input) {
          const prepared = await base.prepare(input)
          prepares += 1
          return { ...prepared, replayed: prepares > 1 }
        },
      },
      provisionRoot: async () => {
        roots += 1
        if (roots === 1) {
          await secondRootEntered
          return { created: true }
        }
        releaseFirstRoot()
        return { created: false }
      },
    })

    const results = await Promise.all([service.provision(request), service.provision(request)])
    expect(results).toHaveLength(2)
    expect(results.some((result) => result.replayed)).toBe(true)
    expect(abort).not.toHaveBeenCalled()
  })

  it('classifica falha estrutural do preflight antes de preparar', async () => {
    const base = store()
    const prepare = vi.fn(base.prepare)
    const provisionRoot = vi.fn()
    const service = createProjectProvisioningService({
      store: { ...base, prepare },
      inspectRoot: async () => { throw Object.assign(new Error('arquivo ocupante'), { code: 'not-a-directory' }) },
      provisionRoot,
    })

    await expect(service.provision(request)).rejects.toMatchObject({
      code: 'root-provision-failed',
      cause: { code: 'not-a-directory' },
    })
    expect(prepare).not.toHaveBeenCalled()
    expect(provisionRoot).not.toHaveBeenCalled()
  })

  it('oferece adoção quando a pasta já existe em vez de ownership-conflict genérico (STORY-23.W3.2)', async () => {
    const base = store()
    const prepare = vi.fn(base.prepare)
    const provisionRoot = vi.fn()
    const service = createProjectProvisioningService({
      store: { ...base, prepare },
      inspectRoot: async () => true,
      provisionRoot,
    })

    await expect(service.provision(request)).rejects.toMatchObject({
      code: 'root-adopt-available',
      message: expect.stringContaining('projeto-novo'),
      cause: { code: 'root-adopt-available', slug: 'projeto-novo' },
    } satisfies Partial<ProjectProvisioningError>)
    expect(prepare).not.toHaveBeenCalled()
    expect(provisionRoot).not.toHaveBeenCalled()
  })

  it('adota pasta existente com confirmação explícita e não aborta { created: false } (STORY-23.W3.2)', async () => {
    const base = store()
    const abort = vi.fn(base.abort)
    const calls: string[] = []
    const service = createProjectProvisioningService({
      store: {
        ...base,
        abort,
        async prepare(input) {
          calls.push('prepare')
          return base.prepare(input)
        },
        async complete(input) {
          calls.push('complete')
          return base.complete(input)
        },
      },
      inspectRoot: async () => true,
      provisionRoot: async (slug) => {
        calls.push(`root:${slug}`)
        return { created: false }
      },
    })

    const result = await service.provision({ ...request, adoptExisting: true })
    expect(result.project.slug).toBe('projeto-novo')
    expect(result.project.activeBriefRevisionId).toBe(IDS.briefId)
    expect(abort).not.toHaveBeenCalled()
    expect(calls).toEqual(['prepare', 'root:projeto-novo', 'complete'])
  })

  it('rejeita resposta completa incoerente e não a promove', async () => {
    const base = store()
    const service = createProjectProvisioningService({
      store: {
        ...base,
        async complete(input) {
          const result = await base.complete(input)
          return { ...result, project: { ...result.project, workspaceId: 'workspace-forged' } }
        },
      },
      provisionRoot: async () => ({ created: true }),
    })
    await expect(service.provision(request)).rejects.toMatchObject({ code: 'invalid-response' })
  })
})

describe('project provisioning HTTP boundary', () => {
  it('exige loopback, token local e bearer antes de provisionar', async () => {
    const provision = vi.fn(async () => ({ ok: true }))
    const app = await buildApp({
      projectProvisioningService: { provision },
      localRunnerToken: 'boundary-token', skillRunner: null, campaignRepo: null, recoverOnBoot: false,
    })
    try {
      expect((await app.inject({ method: 'POST', url: '/api/local/projects/provision', payload: IDS })).statusCode).toBe(401)
      const missingBearer = await app.inject({
        method: 'POST', url: '/api/local/projects/provision',
        headers: { [LOCAL_RUNNER_TOKEN_HEADER]: 'boundary-token' }, payload: { ...request, accessToken: undefined },
      })
      expect(missingBearer.statusCode).toBe(401)
      expect(provision).not.toHaveBeenCalled()
    } finally { await app.close() }
  })

  it('mapeia sucesso, replay, validação, conflito e falhas estruturais/transientes', async () => {
    const base = store()
    const complete = await base.complete({
      actorId: '55555555-5555-4555-8555-555555555555', idempotencyKey: IDS.idempotencyKey,
      requestHash: 'a'.repeat(64), prepared: await base.prepare({ ...request, actorId: 'actor', requestHash: 'a'.repeat(64) }),
    })
    const provision = vi.fn(async () => complete as unknown)
    const app = await buildApp({
      projectProvisioningService: { provision },
      localRunnerToken: 'boundary-token', skillRunner: null, campaignRepo: null, recoverOnBoot: false,
    })
    const headers = {
      [LOCAL_RUNNER_TOKEN_HEADER]: 'boundary-token',
      authorization: 'Bearer synthetic-user-session',
      'idempotency-key': IDS.idempotencyKey,
    }
    try {
      expect((await app.inject({
        method: 'POST', url: '/api/local/projects/provision', remoteAddress: '203.0.113.10', headers, payload: httpPayload(),
      })).statusCode).toBe(403)
      expect((await app.inject({
        method: 'POST', url: '/api/local/projects/provision', remoteAddress: '127.0.0.1',
        headers: { ...headers, [LOCAL_RUNNER_TOKEN_HEADER]: 'wrong' }, payload: httpPayload(),
      })).statusCode).toBe(403)
      const { 'idempotency-key': idempotencyKey, ...headersWithoutIdempotency } = headers
      void idempotencyKey
      expect((await app.inject({
        method: 'POST', url: '/api/local/projects/provision', headers: headersWithoutIdempotency, payload: httpPayload(),
      })).statusCode).toBe(400)
      expect((await app.inject({
        method: 'POST', url: '/api/local/projects/provision',
        headers: { ...headers, 'idempotency-key': 'not-a-uuid' }, payload: httpPayload(),
      })).statusCode).toBe(400)
      expect((await app.inject({
        method: 'POST', url: '/api/local/projects/provision',
        headers: { ...headers, authorization: 'Bearer invalid token' }, payload: httpPayload(),
      })).statusCode).toBe(401)
      expect((await app.inject({
        method: 'POST', url: '/api/local/projects/provision', headers, payload: {
          ...httpPayload(), briefData: { ...request.briefData, project: { slug: 'divergente', name: request.name } },
        },
      })).statusCode).toBe(400)

      provision.mockRejectedValueOnce(new ProjectProvisioningError('unauthenticated', 'sessão rejeitada'))
      expect((await app.inject({ method: 'POST', url: '/api/local/projects/provision', headers, payload: httpPayload() })).statusCode).toBe(401)
      provision.mockRejectedValueOnce(new ProjectProvisioningError('forbidden', 'tenant negado'))
      expect((await app.inject({ method: 'POST', url: '/api/local/projects/provision', headers, payload: httpPayload() })).statusCode).toBe(403)

      const created = await app.inject({ method: 'POST', url: '/api/local/projects/provision', headers, payload: httpPayload() })
      expect(created.statusCode).toBe(201)
      provision.mockResolvedValueOnce({ ...complete, replayed: true })
      expect((await app.inject({ method: 'POST', url: '/api/local/projects/provision', headers, payload: httpPayload() })).statusCode).toBe(200)

      provision.mockRejectedValueOnce(new ProjectProvisioningError('conflict', 'slug ocupado'))
      expect((await app.inject({ method: 'POST', url: '/api/local/projects/provision', headers, payload: httpPayload() })).statusCode).toBe(409)
      provision.mockRejectedValueOnce(new ProjectProvisioningError(
        'root-adopt-available',
        'Já existe a pasta "projeto-novo". Confirme a adoção para reutilizar a pasta existente.',
        { code: 'root-adopt-available', slug: 'projeto-novo' },
      ))
      const adoptOffer = await app.inject({ method: 'POST', url: '/api/local/projects/provision', headers, payload: httpPayload() })
      expect(adoptOffer.statusCode).toBe(409)
      expect(adoptOffer.json().code).toBe('root-adopt-available')
      provision.mockRejectedValueOnce(new ProjectProvisioningError('root-provision-failed', 'arquivo ocupado', { code: 'not-a-directory' }))
      expect((await app.inject({ method: 'POST', url: '/api/local/projects/provision', headers, payload: httpPayload() })).statusCode).toBe(422)
      provision.mockRejectedValueOnce(new ProjectProvisioningError('root-provision-failed', 'worker caiu', { code: 'write-failed' }))
      expect((await app.inject({ method: 'POST', url: '/api/local/projects/provision', headers, payload: httpPayload() })).statusCode).toBe(503)
    } finally { await app.close() }
  })
})
