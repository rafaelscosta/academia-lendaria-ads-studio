import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchHumanReviewTimeline } from '@/lib/human-review-timeline'

const PROJECT_ID = '20000000-0000-4000-8000-000000000001'

function payload() {
  return {
    schemaVersion: 'human-review-timeline-v1',
    readOnly: true,
    journeyRef: { schemaVersion: 'project-journey-v1', publicRelease: 'cohort-de-marketing@ff1e014' },
    events: [{
      eventId: 'approval:1:done:1', type: 'review.approved', state: 'done',
      actor: { kind: 'human', ref: 'local-review-boundary' },
      timestamp: '2026-07-15T12:00:01.000Z', projectId: PROJECT_ID,
      skillRunId: '30000000-0000-4000-8000-000000000001', proposalRevision: 1,
      reference: { kind: 'skill_run', id: '30000000-0000-4000-8000-000000000001', href: `/projects/${PROJECT_ID}/journey?run=30000000-0000-4000-8000-000000000001` },
      provenance: { source: 'artifact_approval_outbox', recordId: '40000000-0000-4000-8000-000000000001', privacyPolicyVersion: 'central-evidence-redaction.v1' },
    }],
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
    ]
    for (const candidate of invalid) {
      vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(candidate), { status: 200 })))
      await expect(fetchHumanReviewTimeline(PROJECT_ID)).rejects.toThrow(/timeline|contrato/i)
    }
    vi.stubGlobal('fetch', vi.fn(async () => new Response('unavailable', { status: 503 })))
    await expect(fetchHumanReviewTimeline(PROJECT_ID)).rejects.toThrow(/indisponível|503/i)
  })
})
