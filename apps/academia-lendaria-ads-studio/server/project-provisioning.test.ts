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

function store(): ProjectProvisioningStore {
  return {
    async authenticate() { return { userId: '55555555-5555-4555-8555-555555555555' } },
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
          revision: 1, schemaVersion: '1.0.0', status: 'active', data: input.briefData,
          fieldSources: input.fieldSources, createdAt: '2026-07-15T17:30:00.000Z', updatedAt: '2026-07-15T17:30:00.000Z',
        },
      }
    },
    async complete(input) {
      return {
        replayed: false,
        project: { ...input.prepared.project, activeBriefRevisionId: input.prepared.brief.id },
        brief: input.prepared.brief,
      }
    },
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
})

