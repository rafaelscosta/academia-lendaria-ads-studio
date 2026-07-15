import { describe, expect, it, vi } from 'vitest'
import {
  provisionProjectWorkspace,
  type PendingProvisioningIntent,
  type ProjectProvisioningClientDeps,
} from '@/lib/project-provisioning'

describe('project provisioning client', () => {
  it('reenvia exatamente os mesmos IDs e chave após resposta perdida', async () => {
    const ids = [
      '61000000-0000-4000-8000-000000000001',
      '62000000-0000-4000-8000-000000000001',
      '63000000-0000-4000-8000-000000000001',
    ]
    const successPayload = {
      replayed: true,
      project: {
        id: ids[0], workspaceId: 'workspace-1', slug: 'projeto', name: 'Projeto', status: 'active',
        activeBriefRevisionId: ids[1], createdAt: '2026-07-15T18:00:00Z', updatedAt: '2026-07-15T18:00:00Z',
      },
      brief: {
        id: ids[1], workspaceId: 'workspace-1', projectId: ids[0], revision: 1, schemaVersion: '1.0.0',
        status: 'active', data: { schemaVersion: '0.1.0', project: { slug: 'projeto' } }, fieldSources: {},
        createdAt: '2026-07-15T18:00:00Z', updatedAt: '2026-07-15T18:00:00Z',
      },
    }
    const fetchMock = vi.fn<typeof fetch>()
      .mockRejectedValueOnce(new TypeError('socket reset'))
      .mockResolvedValueOnce(new Response(
        JSON.stringify(successPayload),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ))
    const deps: ProjectProvisioningClientDeps = {
      getAccessToken: async () => 'user-token',
      fetch: fetchMock,
      randomUUID: () => ids.shift()!,
    }

    const result = await provisionProjectWorkspace({
      workspaceId: 'workspace-1', slug: 'projeto', name: 'Projeto',
      briefData: { schemaVersion: '0.1.0', project: { slug: 'projeto' } }, fieldSources: {},
    }, deps)

    expect(result.replayed).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    const first = fetchMock.mock.calls[0]!
    const second = fetchMock.mock.calls[1]!
    expect(second[1]).toEqual(first[1])
    expect(new Headers(first[1]?.headers).get('idempotency-key')).toBe('63000000-0000-4000-8000-000000000001')
  })

  it('preserva a intenção entre duas submissões humanas após esgotar os retries', async () => {
    const values = [
      '71000000-0000-4000-8000-000000000001',
      '72000000-0000-4000-8000-000000000001',
      '73000000-0000-4000-8000-000000000001',
    ]
    const randomUUID = vi.fn(() => values.shift()!)
    let pending: PendingProvisioningIntent | null = null
    let calls = 0
    const fetchMock = vi.fn<typeof fetch>(async () => {
      calls += 1
      if (calls <= 2) throw new TypeError('offline')
      return new Response(JSON.stringify({
        replayed: true,
        project: {
          id: '71000000-0000-4000-8000-000000000001', workspaceId: 'workspace-2',
          slug: 'retomavel', name: 'Retomável', status: 'active',
          activeBriefRevisionId: '72000000-0000-4000-8000-000000000001',
          createdAt: '2026-07-15T18:00:00Z', updatedAt: '2026-07-15T18:00:00Z',
        },
        brief: {
          id: '72000000-0000-4000-8000-000000000001', workspaceId: 'workspace-2',
          projectId: '71000000-0000-4000-8000-000000000001', revision: 1,
          schemaVersion: '1.0.0', status: 'active',
          data: {
            schemaVersion: '0.1.0',
            meta: { createdAt: '2026-07-15T18:00:00Z', updatedAt: '2026-07-15T18:00:00Z', completionStatus: 'draft' },
            project: { slug: 'retomavel', name: 'Retomável' },
          },
          fieldSources: {}, createdAt: '2026-07-15T18:00:00Z', updatedAt: '2026-07-15T18:00:00Z',
        },
      }), { status: 200, headers: { 'content-type': 'application/json' } })
    })
    const deps: ProjectProvisioningClientDeps = {
      getAccessToken: async () => 'user-token', fetch: fetchMock, randomUUID,
      loadPending: () => pending,
      savePending: (_key, value) => { pending = value },
      clearPending: () => { pending = null },
    }
    const firstInput = {
      workspaceId: 'workspace-2', slug: 'retomavel', name: 'Retomável',
      briefData: {
        schemaVersion: '0.1.0' as const,
        meta: { createdAt: '2026-07-15T18:00:00Z', updatedAt: '2026-07-15T18:00:00Z', completionStatus: 'draft' },
        project: { slug: 'retomavel', name: 'Retomável' },
      },
      fieldSources: {},
    }
    const secondInput = {
      ...firstInput,
      briefData: {
        ...firstInput.briefData,
        meta: { ...firstInput.briefData.meta, createdAt: '2026-07-15T18:01:00Z', updatedAt: '2026-07-15T18:01:00Z' },
      },
    }

    await expect(provisionProjectWorkspace(firstInput, deps)).rejects.toMatchObject({ code: 'network-failed' })
    expect(pending).toMatchObject({
      idempotencyKey: '73000000-0000-4000-8000-000000000001',
      request: { briefData: { meta: { createdAt: '2026-07-15T18:00:00Z' } } },
    })
    await expect(provisionProjectWorkspace(secondInput, deps)).resolves.toMatchObject({ replayed: true })
    expect(randomUUID).toHaveBeenCalledTimes(3)
    const firstBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))
    const resumedBody = JSON.parse(String(fetchMock.mock.calls[2]?.[1]?.body))
    expect(resumedBody).toEqual(firstBody)
    expect(pending).toBeNull()
  })
})
