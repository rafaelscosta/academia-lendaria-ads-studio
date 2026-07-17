import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchHumanReviewTimeline } from '@/lib/human-review-timeline'

const PROJECT_ID = '20000000-0000-4000-8000-000000000001'

const RUN_ID = '30000000-0000-4000-8000-000000000001'
const RECORD_ID = '40000000-0000-4000-8000-000000000001'

function approvedEvent(overrides: Record<string, unknown> = {}) {
  return {
    eventId: `approval:${RECORD_ID}:done:1`, type: 'review.approved', state: 'done',
    actor: { kind: 'human', ref: 'local-review-boundary' },
    timestamp: '2026-07-15T12:00:01.000Z', projectId: PROJECT_ID,
    skillRunId: RUN_ID, proposalRevision: 1,
    reference: { kind: 'skill_run', id: RUN_ID, href: `/projects/${PROJECT_ID}/journey?run=${RUN_ID}` },
    provenance: { source: 'artifact_approval_outbox', recordId: RECORD_ID, privacyPolicyVersion: 'central-evidence-redaction.v1' },
    ...overrides,
  }
}

function payload(events = [approvedEvent()]) {
  return {
    schemaVersion: 'human-review-timeline-v1',
    readOnly: true,
    journeyRef: { schemaVersion: 'project-journey-v1', publicRelease: 'cohort-de-marketing@ff1e014' },
    events,
  }
}

describe('human review timeline client', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('accepts the exact pinned read-only contract', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(payload()), { status: 200 })))
    await expect(fetchHumanReviewTimeline(PROJECT_ID)).resolves.toEqual(payload())
  })

  it('fails closed on extra keys, unknown types, invalid timestamps and HTTP errors', async () => {
    const invalid = [
      { ...payload(), extra: true },
      { ...payload(), events: [{ ...payload().events[0], type: 'review.invented' }] },
      { ...payload(), events: [{ ...payload().events[0], timestamp: 'today' }] },
      { ...payload(), events: [{ ...payload().events[0], timestamp: '2026-02-30T12:00:00Z' }] },
      { ...payload(), events: [{ ...payload().events[0], timestamp: '2025-02-29T12:00:00Z' }] },
      { ...payload(), events: [{ ...payload().events[0], timestamp: '2026-07-15T24:00:00Z' }] },
      { ...payload(), events: [{ ...payload().events[0], timestamp: '2026-07-15T12:00:00+24:00' }] },
      { ...payload(), events: [{ ...payload().events[0], timestamp: '2026-07-15T12:00:00+02:60' }] },
    ]
    for (const candidate of invalid) {
      vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(candidate), { status: 200 })))
      await expect(fetchHumanReviewTimeline(PROJECT_ID)).rejects.toThrow(/timeline|contrato/i)
    }
    vi.stubGlobal('fetch', vi.fn(async () => new Response('unavailable', { status: 503 })))
    await expect(fetchHumanReviewTimeline(PROJECT_ID)).rejects.toThrow(/indisponível|503/i)
  })

  it('binds every event to the requested project and rejects incoherent identity, actor or provenance', async () => {
    const foreignProject = '20000000-0000-4000-8000-000000000099'
    const invalid = [
      payload([approvedEvent({
        projectId: foreignProject,
        reference: { kind: 'skill_run', id: RUN_ID, href: `/projects/${foreignProject}/journey?run=${RUN_ID}` },
      })]),
      payload([approvedEvent({ actor: { kind: 'human', ref: 'approval-saga' } })]),
      payload([approvedEvent({ eventId: 'approval:forged:done:1' })]),
      payload([approvedEvent({ provenance: { source: 'artifact_approval_outbox', recordId: 'foreign-record', privacyPolicyVersion: 'central-evidence-redaction.v1' } })]),
    ]
    for (const candidate of invalid) {
      vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(candidate), { status: 200 })))
      await expect(fetchHumanReviewTimeline(PROJECT_ID)).rejects.toThrow(/timeline|contrato|projeto/i)
    }
  })

  it('orders by epoch milliseconds and eventId instead of comparing RFC3339 strings', async () => {
    const secondRecord = '40000000-0000-4000-8000-000000000002'
    const chronologicallyOrdered = payload([
      approvedEvent({ timestamp: '2026-07-15T12:00:00.000+02:00' }),
      approvedEvent({
        eventId: `approval:${secondRecord}:done:1`,
        timestamp: '2026-07-15T10:30:00.000Z',
        provenance: { source: 'artifact_approval_outbox', recordId: secondRecord, privacyPolicyVersion: 'central-evidence-redaction.v1' },
      }),
    ])
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(chronologicallyOrdered), { status: 200 })))
    await expect(fetchHumanReviewTimeline(PROJECT_ID)).resolves.toEqual(chronologicallyOrdered)

    const reversed = payload([...chronologicallyOrdered.events].reverse())
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(reversed), { status: 200 })))
    await expect(fetchHumanReviewTimeline(PROJECT_ID)).rejects.toThrow(/determinístico/i)
  })

  it('preserves RFC3339 lexemes and orders sub-millisecond instants exactly', async () => {
    const firstRecord = '40000000-0000-4000-8000-000000000003'
    const secondRecord = '40000000-0000-4000-8000-000000000002'
    const exact = '2024-02-29T12:00:00.123456789+02:30'
    const events = [
      approvedEvent({ timestamp: exact }),
      approvedEvent({
        eventId: `approval:${firstRecord}:done:1`, timestamp: '2026-07-15T10:00:00.000000001Z',
        provenance: { source: 'artifact_approval_outbox', recordId: firstRecord, privacyPolicyVersion: 'central-evidence-redaction.v1' },
      }),
      approvedEvent({
        eventId: `approval:${secondRecord}:done:1`, timestamp: '2026-07-15T10:00:00.000000002Z',
        provenance: { source: 'artifact_approval_outbox', recordId: secondRecord, privacyPolicyVersion: 'central-evidence-redaction.v1' },
      }),
    ]
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(payload(events)), { status: 200 })))
    const result = await fetchHumanReviewTimeline(PROJECT_ID)
    expect(result.events[0]?.timestamp).toBe(exact)
    expect(result.events.slice(1).map((event) => event.provenance.recordId)).toEqual([firstRecord, secondRecord])
  })

  it('requests and validates a selected run from the project timeline visible set', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      void input
      return new Response(JSON.stringify(payload()), { status: 200 })
    })
    vi.stubGlobal('fetch', fetchMock)
    await expect(fetchHumanReviewTimeline(PROJECT_ID, RUN_ID as never)).resolves.toEqual(payload())
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(`run=${RUN_ID}`)

    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(payload()), { status: 200 })))
    await expect(fetchHumanReviewTimeline(PROJECT_ID, 'foreign-run' as never)).rejects.toThrow(/run|execução|timeline/i)
  })
})
