import { useEffect, useMemo, useState } from 'react'
import type { ProjectStatusView } from '@/lib/project-status'
import {
  fetchHumanReviewTimeline,
  HUMAN_REVIEW_JOURNEY_RELEASE,
  type HumanReviewTimelineSnapshot,
} from '@/lib/human-review-timeline'
import { useProjectStore } from '@/stores/project-store'

const LABELS = {
  'review.approved': 'Aprovada',
  'review.rejected': 'Rejeitada',
  'review.failed': 'Falha registrada',
  'intake.registered': 'Material importado',
  'intake.pending': 'Pendente de confirmação',
  'intake.confirmed': 'Confirmado no disco',
} as const

type IntakeTimelineEvent = {
  eventId: string
  type: 'intake.registered' | 'intake.pending' | 'intake.confirmed'
  timestamp: string
  title: string
  path: string
  verification: 'pending' | 'confirmed' | 'missing'
}

/**
 * 23.W4.1 / audit 3.5 — build explanatory intake events from registered artifacts
 * so imported projects never render a bare "unavailable" without context.
 */
export function buildIntakeTimelineEvents(
  projectId: string,
  artifacts: Array<{
    id: string
    projectId: string
    title: string
    path: string
    verification: 'pending' | 'confirmed' | 'missing'
    source: string
    createdAt: string
    updatedAt: string
  }>,
): IntakeTimelineEvent[] {
  return artifacts
    .filter((artifact) => artifact.projectId === projectId)
    .filter((artifact) => artifact.source === 'filesystem' || artifact.source === 'skill_run' || artifact.source === 'user' || artifact.source === 'demo')
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
    .slice(0, 20)
    .map((artifact) => {
      const type: IntakeTimelineEvent['type'] = artifact.verification === 'confirmed'
        ? 'intake.confirmed'
        : artifact.verification === 'pending'
          ? 'intake.pending'
          : 'intake.registered'
      return {
        eventId: `intake:${artifact.id}:${artifact.verification}`,
        type,
        timestamp: artifact.updatedAt || artifact.createdAt,
        title: artifact.title,
        path: artifact.path || 'caminho não informado',
        verification: artifact.verification,
      }
    })
}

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
  const [state, setState] = useState<'loading' | 'ready' | 'empty' | 'unavailable'>('loading')
  const artifacts = useProjectStore((store) => store.artifacts)
  const intakeEvents = useMemo(
    () => buildIntakeTimelineEvents(projectId, artifacts),
    [projectId, artifacts],
  )

  useEffect(() => {
    const controller = new AbortController()
    setSnapshot(null)
    setState('loading')
    fetchHumanReviewTimeline(projectId, selectedRunId, controller.signal)
      .then((next) => {
        if (controller.signal.aborted) return
        if (next.journeyRef.schemaVersion !== journeySnapshot.schemaVersion
          || next.journeyRef.publicRelease !== journeySnapshot.contractRefs.publicRelease
          || next.journeyRef.publicRelease !== HUMAN_REVIEW_JOURNEY_RELEASE) {
          throw new Error('A timeline não pertence ao snapshot público ativo.')
        }
        setSnapshot(next)
        setState(next.events.length === 0 ? 'empty' : 'ready')
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return
        if (controller.signal.aborted) return
        setSnapshot(null)
        // Prefer explanatory empty (intake events) over bare unavailable.
        setState(intakeEvents.length > 0 ? 'empty' : 'unavailable')
      })
    return () => controller.abort()
  }, [projectId, selectedRunId, journeySnapshot.schemaVersion, journeySnapshot.contractRefs.publicRelease, intakeEvents.length])

  if (state === 'loading') {
    return <section className="cms-section" role="status" aria-label="Carregando histórico de revisão" aria-live="polite" aria-atomic="true"><p>Carregando histórico de revisão…</p></section>
  }

  const reviewEvents = snapshot?.events ?? []
  const hasReview = reviewEvents.length > 0
  const hasIntake = intakeEvents.length > 0

  if (state === 'unavailable' && !hasIntake) {
    return (
      <section className="cms-section" role="status" aria-label="Histórico indisponível" aria-live="polite" aria-atomic="true" data-testid="activity-unavailable-explained">
        <span className="cms-kicker">Atividade</span>
        <h2>Histórico do projeto</h2>
        <p>
          Histórico de revisão humana indisponível neste momento.
          Projetos importados podem ainda não ter decisões de aprovação registradas —
          use o rescan da pasta e confirme os artefatos pendentes na aba de fontes.
        </p>
      </section>
    )
  }

  const selectedEvent = selectedRunId
    ? reviewEvents.find((event) => event.skillRunId === selectedRunId)
    : undefined

  return (
    <section className="cms-section cms-project-activity" aria-labelledby="project-activity-title" data-testid="project-activity">
      <span className="cms-kicker">Atividade</span>
      <h2 id="project-activity-title">Histórico do projeto</h2>

      {selectedEvent ? (
        <div role="status" aria-label="Revisão selecionada" aria-live="polite" aria-atomic="true" className="cms-project-activity__selection">
          <strong>Revisão selecionada</strong>
          <span>{LABELS[selectedEvent.type]} · Revisão {selectedEvent.proposalRevision}</span>
          <span>Execução {selectedEvent.skillRunId}</span>
        </div>
      ) : null}

      {!hasReview && !hasIntake ? (
        <p data-testid="activity-empty-explained" role="status">
          Nenhuma decisão humana nem evento de intake registrado ainda.
          Projetos importados ficam sem timeline até o primeiro rescan/confirmação de artefato
          ou até uma aprovação de proposta.
        </p>
      ) : null}

      {hasReview ? (
        <>
          <h3 className="cms-project-activity__subtitle">Revisão humana</h3>
          <ol className="cms-project-activity__list" aria-label="Histórico de decisões">
            {reviewEvents.map((event) => (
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
        </>
      ) : null}

      {hasIntake ? (
        <>
          <h3 className="cms-project-activity__subtitle">Intake / material no disco</h3>
          <ol className="cms-project-activity__list" aria-label="Eventos de intake" data-testid="intake-timeline">
            {intakeEvents.map((event) => (
              <li key={event.eventId} data-verification={event.verification}>
                <div>
                  <strong>{LABELS[event.type]}</strong>
                  <span>{event.title}</span>
                  <small>{event.path}</small>
                </div>
                <time dateTime={event.timestamp}>{new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(event.timestamp))}</time>
              </li>
            ))}
          </ol>
        </>
      ) : null}
    </section>
  )
}
