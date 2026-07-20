import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildIntakeTimelineEvents, ProjectActivity } from '@/components/project-activity'
import type { ProjectStatusView } from '@/lib/project-status'
import { useProjectStore } from '@/stores/project-store'

const PROJECT_ID = '20000000-0000-4000-8000-000000000001'
const journey = { schemaVersion: 'project-journey-v1', contractRefs: { publicRelease: 'cohort-de-marketing@ff1e014' } } as ProjectStatusView

describe('ProjectActivity', () => {
  beforeEach(() => {
    useProjectStore.setState({ artifacts: [] })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('builds intake timeline events for imported material (23.W4.1 / 3.5)', () => {
    const events = buildIntakeTimelineEvents(PROJECT_ID, [{
      id: 'art-1',
      projectId: PROJECT_ID,
      title: 'Offerbook importado',
      path: 'offerbook.md',
      verification: 'pending',
      source: 'filesystem',
      createdAt: '2026-07-15T12:00:00.000Z',
      updatedAt: '2026-07-15T12:00:00.000Z',
    }])
    expect(events).toHaveLength(1)
    expect(events[0]?.type).toBe('intake.pending')
  })

  it('renders loading, then mixed states with links to the authorized run', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      schemaVersion: 'human-review-timeline-v1', readOnly: true,
      journeyRef: { schemaVersion: 'project-journey-v1', publicRelease: 'cohort-de-marketing@ff1e014' },
      events: [{
        eventId: 'approval:40000000-0000-4000-8000-000000000001:rejected:1', type: 'review.rejected', state: 'rejected',
        actor: { kind: 'human', ref: 'local-review-boundary' }, timestamp: '2026-07-15T12:00:00.000Z',
        projectId: PROJECT_ID, skillRunId: '30000000-0000-4000-8000-000000000001', proposalRevision: 1,
        reference: { kind: 'skill_run', id: '30000000-0000-4000-8000-000000000001', href: `/projects/${PROJECT_ID}/journey?run=30000000-0000-4000-8000-000000000001` },
        provenance: { source: 'artifact_approval_outbox', recordId: '40000000-0000-4000-8000-000000000001', privacyPolicyVersion: 'central-evidence-redaction.v1' },
      }],
    }), { status: 200 })))
    render(<ProjectActivity projectId={PROJECT_ID} journeySnapshot={journey} />)
    expect(screen.getByRole('status', { name: /Carregando histórico/i })).toBeInTheDocument()
    expect(await screen.findByText('Rejeitada')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Abrir revisão/i })).toHaveAttribute('href', expect.stringContaining('run='))
  })

  it('explains unavailable history instead of silent empty (23.W4.1 / 3.5)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('unavailable', { status: 503 })))
    render(<ProjectActivity projectId={PROJECT_ID} journeySnapshot={journey} />)
    expect(await screen.findByTestId('activity-unavailable-explained')).toBeInTheDocument()
    expect(screen.getByText(/Projetos importados podem ainda não ter decisões/i)).toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  it('shows intake events when review timeline is empty', async () => {
    useProjectStore.setState({
      artifacts: [{
        id: 'art-import',
        workspaceId: 'ws',
        projectId: PROJECT_ID,
        artifactType: 'offerbook',
        title: 'Offerbook importado',
        path: 'offerbook.md',
        format: 'markdown',
        state: 'proposal',
        verification: 'pending',
        source: 'filesystem',
        createdAt: '2026-07-15T12:00:00.000Z',
        updatedAt: '2026-07-15T12:00:00.000Z',
      }],
    })
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      schemaVersion: 'human-review-timeline-v1', readOnly: true,
      journeyRef: { schemaVersion: 'project-journey-v1', publicRelease: 'cohort-de-marketing@ff1e014' },
      events: [],
    }), { status: 200 })))
    render(<ProjectActivity projectId={PROJECT_ID} journeySnapshot={journey} />)
    expect(await screen.findByTestId('intake-timeline')).toBeInTheDocument()
    expect(screen.getByText('Offerbook importado')).toBeInTheDocument()
    expect(screen.getByText(/Pendente de confirmação/i)).toBeInTheDocument()
  })

  it('rejects a timeline pinned to a different journey snapshot', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      schemaVersion: 'human-review-timeline-v1', readOnly: true,
      journeyRef: { schemaVersion: 'project-journey-v1', publicRelease: 'cohort-de-marketing@different' },
      events: [],
    }), { status: 200 })))
    render(<ProjectActivity projectId={PROJECT_ID} journeySnapshot={journey} />)
    expect(await screen.findByRole('status', { name: /Histórico indisponível/i })).toBeInTheDocument()
  })

  it('shows the authorized selected review context and marks only its durable event', async () => {
    const runId = '30000000-0000-4000-8000-000000000001'
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      schemaVersion: 'human-review-timeline-v1', readOnly: true,
      journeyRef: { schemaVersion: 'project-journey-v1', publicRelease: 'cohort-de-marketing@ff1e014' },
      events: [{
        eventId: 'approval:40000000-0000-4000-8000-000000000001:done:1', type: 'review.approved', state: 'done',
        actor: { kind: 'human', ref: 'local-review-boundary' }, timestamp: '2026-07-15T12:00:00.000Z',
        projectId: PROJECT_ID, skillRunId: runId, proposalRevision: 1,
        reference: { kind: 'skill_run', id: runId, href: `/projects/${PROJECT_ID}/journey?run=${runId}` },
        provenance: { source: 'artifact_approval_outbox', recordId: '40000000-0000-4000-8000-000000000001', privacyPolicyVersion: 'central-evidence-redaction.v1' },
      }],
    }), { status: 200 })))
    render(<ProjectActivity projectId={PROJECT_ID} journeySnapshot={journey} selectedRunId={runId} />)
    const context = await screen.findByRole('status', { name: /Revisão selecionada/i })
    expect(context).toHaveTextContent('Aprovada')
    expect(context).toHaveTextContent('Revisão 1')
    expect(context).toHaveTextContent(runId)
    expect(screen.getByRole('listitem')).toHaveAttribute('aria-current', 'true')
  })
})
