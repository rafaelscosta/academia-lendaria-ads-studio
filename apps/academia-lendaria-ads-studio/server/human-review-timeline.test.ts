import { describe, expect, it, vi } from 'vitest'
import { buildApp } from './app.js'
import {
  createHumanReviewTimelineService,
  createSupabaseHumanReviewTimelineStore,
  type HumanReviewSourceRecord,
} from './human-review-timeline.js'
import { LOCAL_RUNNER_TOKEN_HEADER } from './local-runner-security.js'

const privateOwnerEmail = ['owner', '@example.com'].join('')
const privateRawError = [
  ['password', '=hunter2'].join(''),
  ['/', 'Users/', 'private/', 'proposal.md'].join(''),
  privateOwnerEmail,
].join(' ')

const WORKSPACE_ID = '10000000-0000-4000-8000-000000000001'
const PROJECT_ID = '20000000-0000-4000-8000-000000000001'
const RUN_ID = '30000000-0000-4000-8000-000000000001'

function source(overrides: Partial<HumanReviewSourceRecord> = {}): HumanReviewSourceRecord {
  return {
    id: '40000000-0000-4000-8000-000000000001',
    workspaceId: WORKSPACE_ID,
    projectId: PROJECT_ID,
    skillRunId: RUN_ID,
    decision: 'approve',
    proposalRevision: 1,
    state: 'done',
    outcome: 'written',
    updatedAt: '2026-07-15T12:00:01.000Z',
    ...overrides,
  }
}

describe('human review timeline projection', () => {
  it('orders deterministically, preserves mixed terminal states and deduplicates exact replays', async () => {
    const rows = [
      source({ id: '40000000-0000-4000-8000-000000000004', state: 'failed', outcome: null, updatedAt: '2026-07-15T12:00:03.000Z' }),
      source({ id: '40000000-0000-4000-8000-000000000003', state: 'failed', outcome: null, updatedAt: '2026-07-15T12:00:02.000Z' }),
      source({ id: '40000000-0000-4000-8000-000000000002', decision: 'reject', state: 'rejected', outcome: 'rejected' }),
      source(),
      source(),
    ]
    const service = createHumanReviewTimelineService({ store: { listByProject: vi.fn(async () => rows) } })

    const snapshot = await service.read({ workspaceId: WORKSPACE_ID, projectId: PROJECT_ID })

    expect(snapshot.schemaVersion).toBe('human-review-timeline-v1')
    expect(snapshot.readOnly).toBe(true)
    expect(snapshot.journeyRef).toMatchObject({ schemaVersion: 'project-journey-v1', publicRelease: 'cohort-de-marketing@ff1e014' })
    expect(snapshot.events.map((event) => event.type)).toEqual([
      'review.approved',
      'review.rejected',
      'review.failed',
      'review.failed',
    ])
    expect(snapshot.events[0]).toMatchObject({
      projectId: PROJECT_ID,
      skillRunId: RUN_ID,
      proposalRevision: 1,
      actor: { kind: 'human', ref: 'local-review-boundary' },
      reference: { kind: 'skill_run', id: RUN_ID },
      provenance: { source: 'artifact_approval_outbox', recordId: '40000000-0000-4000-8000-000000000001' },
    })
    expect(snapshot.events[2]?.actor).toEqual({ kind: 'system', ref: 'approval-saga' })
    expect(new Set(snapshot.events.map((event) => event.eventId)).size).toBe(snapshot.events.length)
  })

  it('returns only minimized/redacted fields and never leaks raw journal material', async () => {
    const poison = source({
      // The adapter may receive a legacy/non-minimal row at runtime; the public
      // projection must remain an allow-list rather than spreading it.
      rawError: privateRawError,
      idempotencyKey: 'secret-replay-key',
      plan: [{ content: 'PRIVATE PROPOSAL' }],
    } as Partial<HumanReviewSourceRecord>)
    const service = createHumanReviewTimelineService({ store: { listByProject: async () => [poison] } })

    const serialized = JSON.stringify(await service.read({ workspaceId: WORKSPACE_ID, projectId: PROJECT_ID }))

    expect(serialized).not.toContain('hunter2')
    expect(serialized).not.toContain('/Users/')
    expect(serialized).not.toContain(privateOwnerEmail)
    expect(serialized).not.toContain('secret-replay-key')
    expect(serialized).not.toContain('PRIVATE PROPOSAL')
    expect(serialized).not.toContain('rawError')
  })

  it('fails closed for malformed identity, timestamp, unsupported state or an incoherent terminal matrix', async () => {
    const invalid = [
      source({ workspaceId: 'wrong-tenant' }),
      source({ updatedAt: '15/07/2026' }),
      source({ state: 'mystery' as HumanReviewSourceRecord['state'] }),
      source({ state: 'done', outcome: null }),
      source({ decision: 'reject', state: 'done', outcome: 'written' }),
      source({ decision: 'approve', state: 'rejected', outcome: 'rejected' }),
      source({ decision: 'reject', state: 'failed', outcome: 'rejected' }),
      source({ updatedAt: '2026-02-30T12:00:00Z' }),
      source({ updatedAt: '2025-02-29T12:00:00Z' }),
      source({ updatedAt: '2026-07-15T24:00:00Z' }),
      source({ updatedAt: '2026-07-15T12:00:00+24:00' }),
      source({ updatedAt: '2026-07-15T12:00:00+02:60' }),
    ]
    for (const row of invalid) {
      const service = createHumanReviewTimelineService({ store: { listByProject: async () => [row] } })
      await expect(service.read({ workspaceId: WORKSPACE_ID, projectId: PROJECT_ID }))
        .rejects.toThrow(/timeline|contrato|tenant/i)
    }
  })

  it('pushes mandatory workspace+project filters to the Supabase query and selects no raw payload columns', async () => {
    const calls: Array<[string, unknown]> = []
    const query = {
      select(columns: string) { calls.push(['select', columns]); return this },
      eq(column: string, value: string) { calls.push([`eq:${column}`, value]); return this },
      order(column: string, options: unknown) { calls.push([`order:${column}`, options]); return this },
      range(from: number, to: number) { calls.push(['range', [from, to]]); return Promise.resolve({ data: [], error: null }) },
    }
    const client = { from: vi.fn(() => query) }

    await createSupabaseHumanReviewTimelineStore(client as never).listByProject({ workspaceId: WORKSPACE_ID, projectId: PROJECT_ID })

    expect(calls).toContainEqual(['eq:workspace_id', WORKSPACE_ID])
    expect(calls).toContainEqual(['eq:project_id', PROJECT_ID])
    const columns = String(calls.find(([name]) => name === 'select')?.[1])
    expect(columns).not.toMatch(/plan|audit_event|idempotency_key|proposal_hash|error|created_at/)
  })

  it('orders by epoch milliseconds and then eventId, independent of RFC3339 offsets', async () => {
    const rows = [
      source({ id: '40000000-0000-4000-8000-000000000002', updatedAt: '2026-07-15T10:30:00.000Z' }),
      source({ id: '40000000-0000-4000-8000-000000000003', updatedAt: '2026-07-15T12:00:00.000+02:00' }),
      source({ id: '40000000-0000-4000-8000-000000000001', updatedAt: '2026-07-15T10:00:00.000Z' }),
    ]
    const service = createHumanReviewTimelineService({ store: { listByProject: async () => rows } })

    const snapshot = await service.read({ workspaceId: WORKSPACE_ID, projectId: PROJECT_ID })

    expect(snapshot.events.map((event) => event.provenance.recordId)).toEqual([
      '40000000-0000-4000-8000-000000000001',
      '40000000-0000-4000-8000-000000000003',
      '40000000-0000-4000-8000-000000000002',
    ])
  })

  it('preserves a strict RFC3339 lexeme and orders sub-millisecond instants without Date normalization', async () => {
    const exact = '2024-02-29T12:00:00.123456789+02:30'
    const rows = [
      source({ id: '40000000-0000-4000-8000-000000000002', updatedAt: '2026-07-15T10:00:00.000000002Z' }),
      source({ id: '40000000-0000-4000-8000-000000000003', updatedAt: '2026-07-15T10:00:00.000000001Z' }),
      source({ id: '40000000-0000-4000-8000-000000000004', updatedAt: exact }),
    ]
    const service = createHumanReviewTimelineService({ store: { listByProject: async () => rows } })

    const snapshot = await service.read({ workspaceId: WORKSPACE_ID, projectId: PROJECT_ID })

    expect(snapshot.events[0]?.timestamp).toBe(exact)
    expect(snapshot.events.slice(1).map((event) => event.provenance.recordId)).toEqual([
      '40000000-0000-4000-8000-000000000003',
      '40000000-0000-4000-8000-000000000002',
    ])
  })

  it('binds a selected run to the visible tenant-scoped event set and rejects unknown runs', async () => {
    const service = createHumanReviewTimelineService({ store: { listByProject: async () => [source()] } })
    await expect(service.read({ workspaceId: WORKSPACE_ID, projectId: PROJECT_ID, selectedRunId: RUN_ID } as never))
      .resolves.toMatchObject({ events: [expect.objectContaining({ skillRunId: RUN_ID })] })
    await expect(service.read({ workspaceId: WORKSPACE_ID, projectId: PROJECT_ID, selectedRunId: 'foreign-run' } as never))
      .rejects.toThrow(/run|execução|timeline/i)
  })
})

describe('human review timeline HTTP boundary', () => {
  it('derives the tenant on the backend and requires loopback+token', async () => {
    const read = vi.fn(async () => ({ schemaVersion: 'human-review-timeline-v1', readOnly: true, journeyRef: { schemaVersion: 'project-journey-v1', publicRelease: 'cohort-de-marketing@ff1e014' }, events: [] }))
    const app = await buildApp({
      localRunnerToken: 'timeline-token',
      humanReviewTimelineService: { read } as never,
      deriveProjectWorkspaceId: async () => WORKSPACE_ID,
      recoverOnBoot: false,
    })

    const unauthorized = await app.inject({ method: 'GET', url: `/api/local/projects/${PROJECT_ID}/review-timeline` })
    expect(unauthorized.statusCode).toBe(401)

    const forbidden = await app.inject({
      method: 'GET', url: `/api/local/projects/${PROJECT_ID}/review-timeline`,
      remoteAddress: '203.0.113.9', headers: { [LOCAL_RUNNER_TOKEN_HEADER]: 'timeline-token' },
    })
    expect(forbidden.statusCode).toBe(403)

    const response = await app.inject({
      method: 'GET', url: `/api/local/projects/${PROJECT_ID}/review-timeline`,
      headers: { [LOCAL_RUNNER_TOKEN_HEADER]: 'timeline-token' },
    })
    expect(response.statusCode).toBe(200)
    expect(response.headers['cache-control']).toBe('private, no-store')
    expect(read).toHaveBeenCalledWith({ workspaceId: WORKSPACE_ID, projectId: PROJECT_ID })
    await app.close()
  })

  it('fails closed when the authoritative project tenant cannot be resolved', async () => {
    const read = vi.fn()
    const app = await buildApp({
      localRunnerToken: 'timeline-token',
      humanReviewTimelineService: { read } as never,
      deriveProjectWorkspaceId: async () => null,
      recoverOnBoot: false,
    })
    const response = await app.inject({
      method: 'GET', url: `/api/local/projects/${PROJECT_ID}/review-timeline`,
      headers: { [LOCAL_RUNNER_TOKEN_HEADER]: 'timeline-token' },
    })
    expect(response.statusCode).toBe(404)
    expect(read).not.toHaveBeenCalled()
    expect(response.json()).not.toHaveProperty('events')
    await app.close()
  })

  it('validates the selected run query and binds it to the backend service input', async () => {
    const read = vi.fn(async () => ({ schemaVersion: 'human-review-timeline-v1', readOnly: true, journeyRef: { schemaVersion: 'project-journey-v1', publicRelease: 'cohort-de-marketing@ff1e014' }, events: [] }))
    const app = await buildApp({
      localRunnerToken: 'timeline-token', humanReviewTimelineService: { read } as never,
      deriveProjectWorkspaceId: async () => WORKSPACE_ID, recoverOnBoot: false,
    })
    const selected = await app.inject({
      method: 'GET', url: `/api/local/projects/${PROJECT_ID}/review-timeline?run=${RUN_ID}`,
      headers: { [LOCAL_RUNNER_TOKEN_HEADER]: 'timeline-token' },
    })
    expect(selected.statusCode).toBe(200)
    expect(read).toHaveBeenCalledWith({ workspaceId: WORKSPACE_ID, projectId: PROJECT_ID, selectedRunId: RUN_ID })
    const invalid = await app.inject({
      method: 'GET', url: `/api/local/projects/${PROJECT_ID}/review-timeline?run=${encodeURIComponent('bad\nrun')}`,
      headers: { [LOCAL_RUNNER_TOKEN_HEADER]: 'timeline-token' },
    })
    expect(invalid.statusCode).toBe(400)
    await app.close()
  })
})
