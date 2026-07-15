import { useEffect, useState } from 'react'
import type { ProjectStatusView } from '@/lib/project-status'
import {
  fetchHumanReviewTimeline,
  HUMAN_REVIEW_JOURNEY_RELEASE,
  type HumanReviewTimelineSnapshot,
} from '@/lib/human-review-timeline'

const LABELS = {
  'review.approved': 'Aprovada',
  'review.rejected': 'Rejeitada',
  'review.failed': 'Falha registrada',
} as const

export function ProjectActivity({
  projectId,
  journeySnapshot,
  selectedRunId,
}: {
  projectId: string
  journeySnapshot: ProjectStatusView
  selectedRunId?: string
}) {
  const [snapshot, setSnapshot] = useState<HumanReviewTimelineSnapshot | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'unavailable'>('loading')

  useEffect(() => {
    const controller = new AbortController()
    setSnapshot(null)
    setState('loading')
    fetchHumanReviewTimeline(projectId, selectedRunId, controller.signal)
      .then((next) => {
        if (next.journeyRef.schemaVersion !== journeySnapshot.schemaVersion
          || next.journeyRef.publicRelease !== journeySnapshot.contractRefs.publicRelease
          || next.journeyRef.publicRelease !== HUMAN_REVIEW_JOURNEY_RELEASE) {
          throw new Error('A timeline não pertence ao snapshot público ativo.')
        }
        setSnapshot(next)
        setState('ready')
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return
        setSnapshot(null)
        setState('unavailable')
      })
    return () => controller.abort()
  }, [projectId, selectedRunId, journeySnapshot.schemaVersion, journeySnapshot.contractRefs.publicRelease])

  if (state === 'loading') {
    return <section className="cms-section" role="status" aria-label="Carregando histórico de revisão" aria-live="polite" aria-atomic="true"><p>Carregando histórico de revisão…</p></section>
  }
  if (state === 'unavailable' || !snapshot) {
    return <section className="cms-section" role="status" aria-label="Histórico indisponível" aria-live="polite" aria-atomic="true"><p>Histórico indisponível. Nenhum evento local foi usado como fallback.</p></section>
  }
  const selectedEvent = selectedRunId
    ? snapshot.events.find((event) => event.skillRunId === selectedRunId)
    : undefined
  return (
    <section className="cms-section cms-project-activity" aria-labelledby="project-activity-title">
      <span className="cms-kicker">Revisão humana</span>
      <h2 id="project-activity-title">Histórico de decisões</h2>
      {selectedEvent ? (
        <div role="status" aria-label="Revisão selecionada" aria-live="polite" aria-atomic="true" className="cms-project-activity__selection">
          <strong>Revisão selecionada</strong>
          <span>{LABELS[selectedEvent.type]} · Revisão {selectedEvent.proposalRevision}</span>
          <span>Execução {selectedEvent.skillRunId}</span>
        </div>
      ) : null}
      {snapshot.events.length === 0 ? <p>Nenhuma decisão humana registrada.</p> : (
        <ol className="cms-project-activity__list" aria-label="Histórico de decisões">
          {snapshot.events.map((event) => (
            <li
              key={event.eventId}
              data-state={event.state}
              aria-current={event.skillRunId === selectedRunId ? 'true' : undefined}
            >
              <div>
                <strong>{LABELS[event.type]}</strong>
                <span>Revisão {event.proposalRevision}</span>
              </div>
              <time dateTime={event.timestamp}>{new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(event.timestamp))}</time>
              <a href={event.reference.href}>Abrir revisão</a>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
