export const HUMAN_REVIEW_TIMELINE_SCHEMA_VERSION = 'human-review-timeline-v1' as const
export const HUMAN_REVIEW_JOURNEY_RELEASE = 'cohort-de-marketing@ff1e014' as const
import { compareStrictRfc3339, parseStrictRfc3339 } from '../../server/timeline-rfc3339'

export type HumanReviewEventType =
  | 'review.approved'
  | 'review.rejected'
  | 'review.failed'

export interface HumanReviewTimelineEvent {
  eventId: string
  type: HumanReviewEventType
  state: 'done' | 'rejected' | 'failed'
  actor: { kind: 'human' | 'system'; ref: 'local-review-boundary' | 'approval-saga' }
  timestamp: string
  projectId: string
  skillRunId: string
  proposalRevision: number
  reference: { kind: 'skill_run'; id: string; href: string }
  provenance: {
    source: 'artifact_approval_outbox'
    recordId: string
    privacyPolicyVersion: 'central-evidence-redaction.v1'
  }
}

export interface HumanReviewTimelineSnapshot {
  schemaVersion: typeof HUMAN_REVIEW_TIMELINE_SCHEMA_VERSION
  readOnly: true
  journeyRef: { schemaVersion: 'project-journey-v1'; publicRelease: typeof HUMAN_REVIEW_JOURNEY_RELEASE }
  events: HumanReviewTimelineEvent[]
}

const EVENT_TYPES = new Set<HumanReviewEventType>([
  'review.approved', 'review.rejected', 'review.failed',
])
const STATES = new Set(['done', 'rejected', 'failed'])

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function exactKeys(value: unknown, expected: readonly string[]): value is Record<string, unknown> {
  return isRecord(value) && Object.keys(value).sort().join('|') === [...expected].sort().join('|')
}

function nonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 500
    && ![...value].some((character) => {
      const code = character.charCodeAt(0)
      return code <= 31 || code === 127
    })
}

function parseEvent(value: unknown, expectedProjectId: string): HumanReviewTimelineEvent | null {
  if (!exactKeys(value, [
    'eventId', 'type', 'state', 'actor', 'timestamp', 'projectId', 'skillRunId',
    'proposalRevision', 'reference', 'provenance',
  ])
    || !nonEmpty(value.eventId)
    || !EVENT_TYPES.has(value.type as HumanReviewEventType)
    || !STATES.has(String(value.state))
    || !exactKeys(value.actor, ['kind', 'ref'])
    || !['human', 'system'].includes(String(value.actor.kind))
    || !['local-review-boundary', 'approval-saga'].includes(String(value.actor.ref))
    || typeof value.timestamp !== 'string' || !parseStrictRfc3339(value.timestamp)
    || !nonEmpty(value.projectId) || value.projectId !== expectedProjectId || !nonEmpty(value.skillRunId)
    || !Number.isSafeInteger(value.proposalRevision) || Number(value.proposalRevision) < 1
    || !exactKeys(value.reference, ['kind', 'id', 'href'])
    || value.reference.kind !== 'skill_run'
    || value.reference.id !== value.skillRunId
    || !nonEmpty(value.reference.href)
    || value.reference.href !== `/projects/${encodeURIComponent(value.projectId)}/journey?run=${encodeURIComponent(value.skillRunId)}`
    || !exactKeys(value.provenance, ['source', 'recordId', 'privacyPolicyVersion'])
    || value.provenance.source !== 'artifact_approval_outbox'
    || !nonEmpty(value.provenance.recordId)
    || value.provenance.privacyPolicyVersion !== 'central-evidence-redaction.v1') return null
  const expectedEventId = `approval:${value.provenance.recordId}:${value.state}:${value.proposalRevision}`
  if (value.eventId !== expectedEventId
    || (value.type === 'review.approved'
      && (value.state !== 'done' || value.actor.kind !== 'human' || value.actor.ref !== 'local-review-boundary'))
    || (value.type === 'review.rejected'
      && (value.state !== 'rejected' || value.actor.kind !== 'human' || value.actor.ref !== 'local-review-boundary'))
    || (value.type === 'review.failed'
      && (value.state !== 'failed' || value.actor.kind !== 'system' || value.actor.ref !== 'approval-saga'))) return null
  return value as unknown as HumanReviewTimelineEvent
}

export function parseHumanReviewTimeline(
  value: unknown,
  expectedProjectId: string,
  selectedRunId?: string,
): HumanReviewTimelineSnapshot {
  if (!exactKeys(value, ['schemaVersion', 'readOnly', 'journeyRef', 'events'])
    || value.schemaVersion !== HUMAN_REVIEW_TIMELINE_SCHEMA_VERSION
    || value.readOnly !== true
    || !exactKeys(value.journeyRef, ['schemaVersion', 'publicRelease'])
    || value.journeyRef.schemaVersion !== 'project-journey-v1'
    || value.journeyRef.publicRelease !== HUMAN_REVIEW_JOURNEY_RELEASE
    || !Array.isArray(value.events)) {
    throw new Error('Contrato da timeline de revisão não suportado.')
  }
  if (!nonEmpty(expectedProjectId)) throw new Error('Projeto esperado para a timeline é inválido.')
  const events = value.events.map((event) => parseEvent(event, expectedProjectId))
  if (events.some((event) => event === null)) throw new Error('Contrato da timeline de revisão não suportado.')
  const parsed = events as HumanReviewTimelineEvent[]
  if (new Set(parsed.map((event) => event.eventId)).size !== parsed.length
    || parsed.some((event, index) => index > 0 && (
      compareStrictRfc3339(
        parseStrictRfc3339(parsed[index - 1]!.timestamp)!,
        parseStrictRfc3339(event.timestamp)!,
      ) > 0
      || (compareStrictRfc3339(
        parseStrictRfc3339(parsed[index - 1]!.timestamp)!,
        parseStrictRfc3339(event.timestamp)!,
      ) === 0
        && parsed[index - 1]!.eventId.localeCompare(event.eventId) > 0)
    ))) throw new Error('Contrato da timeline de revisão não é determinístico.')
  if (selectedRunId !== undefined && (!nonEmpty(selectedRunId)
    || !parsed.some((event) => event.skillRunId === selectedRunId))) {
    throw new Error('A execução selecionada não pertence à timeline visível do projeto.')
  }
  return { ...value, events: parsed } as HumanReviewTimelineSnapshot
}

function baseUrl(): string {
  return import.meta.env.VITE_BFF_URL?.replace(/\/$/, '') ?? ''
}

export async function fetchHumanReviewTimeline(
  projectId: string,
  selectedRunId?: string,
  signal?: AbortSignal,
): Promise<HumanReviewTimelineSnapshot> {
  const selection = selectedRunId ? `?run=${encodeURIComponent(selectedRunId)}` : ''
  const response = await fetch(`${baseUrl()}/api/local/projects/${encodeURIComponent(projectId)}/review-timeline${selection}`, {
    method: 'GET',
    cache: 'no-store',
    signal,
  })
  if (!response.ok) throw new Error(`Histórico de revisão indisponível (${response.status}).`)
  return parseHumanReviewTimeline(await response.json(), projectId, selectedRunId)
}
