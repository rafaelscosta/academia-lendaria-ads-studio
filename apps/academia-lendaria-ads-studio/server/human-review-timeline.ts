import type { SupabaseClient } from '@supabase/supabase-js'
import { EVIDENCE_PRIVACY_POLICY_VERSION, redactEvidence } from './evidence-privacy.js'
import { PUBLIC_PROJECT_JOURNEY_CONTRACT } from './project-status/status.js'
import { compareStrictRfc3339, parseStrictRfc3339 } from './timeline-rfc3339.js'

export const HUMAN_REVIEW_TIMELINE_SCHEMA_VERSION = 'human-review-timeline-v1' as const
const SOURCE_COLUMNS = 'id, workspace_id, project_id, skill_run_id, decision, proposal_revision, state, outcome, updated_at'
const PAGE_SIZE = 1_000

export type HumanReviewEventType =
  | 'review.approved'
  | 'review.rejected'
  | 'review.failed'

export type HumanReviewSourceState =
  | 'pending'
  | 'materializing'
  | 'materialized'
  | 'recording'
  | 'done'
  | 'rejected'
  | 'failed'

export interface HumanReviewSourceRecord {
  id: string
  workspaceId: string
  projectId: string
  skillRunId: string
  decision: 'approve' | 'reject'
  proposalRevision: number
  state: HumanReviewSourceState
  outcome: 'written' | 'unchanged' | 'conflict' | 'rejected' | null
  updatedAt: string
}

export interface HumanReviewTimelineStore {
  listByProject(input: { workspaceId: string; projectId: string }): Promise<HumanReviewSourceRecord[]>
}

export interface HumanReviewTimelineEvent {
  eventId: string
  type: HumanReviewEventType
  state: HumanReviewSourceState
  actor: { kind: 'human' | 'system'; ref: 'local-review-boundary' | 'approval-saga' }
  timestamp: string
  projectId: string
  skillRunId: string
  proposalRevision: number
  reference: { kind: 'skill_run'; id: string; href: string }
  provenance: {
    source: 'artifact_approval_outbox'
    recordId: string
    privacyPolicyVersion: typeof EVIDENCE_PRIVACY_POLICY_VERSION
  }
}

export interface HumanReviewTimelineSnapshot {
  schemaVersion: typeof HUMAN_REVIEW_TIMELINE_SCHEMA_VERSION
  readOnly: true
  journeyRef: {
    schemaVersion: 'project-journey-v1'
    publicRelease: typeof PUBLIC_PROJECT_JOURNEY_CONTRACT.publicRelease
  }
  events: HumanReviewTimelineEvent[]
}

export interface HumanReviewTimelineService {
  read(input: { workspaceId: string; projectId: string; selectedRunId?: string }): Promise<HumanReviewTimelineSnapshot>
}

export class HumanReviewTimelineError extends Error {
  readonly code: 'invalid-input' | 'invalid-source' | 'tenant-mismatch' | 'store-failed' | 'run-not-found'

  constructor(code: HumanReviewTimelineError['code'], message: string) {
    super(message)
    this.name = 'HumanReviewTimelineError'
    this.code = code
  }
}

const SOURCE_STATES = new Set<HumanReviewSourceState>([
  'pending', 'materializing', 'materialized', 'recording', 'done', 'rejected', 'failed',
])
const SOURCE_DECISIONS = new Set(['approve', 'reject'])
const SOURCE_OUTCOMES = new Set(['written', 'unchanged', 'conflict', 'rejected'])
const APPROVAL_OUTCOMES = new Set(['written', 'unchanged', 'conflict'])

function assertIdentity(value: string, field: string): void {
  const containsControl = typeof value === 'string' && [...value].some((character) => {
    const code = character.charCodeAt(0)
    return code <= 31 || code === 127
  })
  if (typeof value !== 'string' || value.length === 0 || value.length > 200 || containsControl) {
    throw new HumanReviewTimelineError('invalid-input', `Identidade inválida no contrato da timeline: ${field}.`)
  }
}

function validateTimestamp(value: string): string {
  if (!parseStrictRfc3339(value)) {
    throw new HumanReviewTimelineError('invalid-source', 'Timestamp inválido no contrato da timeline.')
  }
  return value
}

function typeFor(record: HumanReviewSourceRecord): HumanReviewEventType | null {
  if (!['done', 'rejected', 'failed'].includes(record.state)) return null
  if (record.state === 'done'
    && record.decision === 'approve'
    && record.outcome !== null
    && APPROVAL_OUTCOMES.has(record.outcome)) return 'review.approved'
  if (record.state === 'rejected'
    && record.decision === 'reject'
    && record.outcome === 'rejected') return 'review.rejected'
  if (record.state === 'failed'
    && ((record.decision === 'approve' && (record.outcome === null || APPROVAL_OUTCOMES.has(record.outcome)))
      || (record.decision === 'reject' && record.outcome === null))) return 'review.failed'
  throw new HumanReviewTimelineError(
    'invalid-source',
    'Decisão, estado e outcome terminais são incoerentes no contrato da timeline.',
  )
}

function projectRecord(record: HumanReviewSourceRecord, input: { workspaceId: string; projectId: string }): HumanReviewTimelineEvent | null {
  assertIdentity(record.id, 'recordId')
  assertIdentity(record.workspaceId, 'workspaceId')
  assertIdentity(record.projectId, 'projectId')
  assertIdentity(record.skillRunId, 'skillRunId')
  if (record.workspaceId !== input.workspaceId || record.projectId !== input.projectId) {
    throw new HumanReviewTimelineError('tenant-mismatch', 'O store retornou um registro fora do tenant/projeto solicitado.')
  }
  if (!SOURCE_DECISIONS.has(record.decision) || !SOURCE_STATES.has(record.state)) {
    throw new HumanReviewTimelineError('invalid-source', 'Estado ou decisão desconhecida no contrato da timeline.')
  }
  if (!Number.isSafeInteger(record.proposalRevision) || record.proposalRevision < 1) {
    throw new HumanReviewTimelineError('invalid-source', 'Revisão inválida no contrato da timeline.')
  }
  if (record.outcome !== null && !SOURCE_OUTCOMES.has(record.outcome)) {
    throw new HumanReviewTimelineError('invalid-source', 'Outcome desconhecido no contrato da timeline.')
  }
  const type = typeFor(record)
  if (!type) return null
  const timestamp = validateTimestamp(record.updatedAt)
  const eventId = `approval:${record.id}:${record.state}:${record.proposalRevision}`
  const system = type === 'review.failed'
  const event: HumanReviewTimelineEvent = {
    eventId,
    type,
    state: record.state,
    actor: system
      ? { kind: 'system', ref: 'approval-saga' }
      : { kind: 'human', ref: 'local-review-boundary' },
    timestamp,
    projectId: record.projectId,
    skillRunId: record.skillRunId,
    proposalRevision: record.proposalRevision,
    reference: {
      kind: 'skill_run',
      id: record.skillRunId,
      href: `/projects/${encodeURIComponent(record.projectId)}/journey?run=${encodeURIComponent(record.skillRunId)}`,
    },
    provenance: {
      source: 'artifact_approval_outbox',
      recordId: record.id,
      privacyPolicyVersion: EVIDENCE_PRIVACY_POLICY_VERSION,
    },
  }
  const sanitized = redactEvidence(event, { category: 'decision' })
  if (sanitized.metadata.total > 0) {
    throw new HumanReviewTimelineError('invalid-source', 'Uma identidade da timeline violou a política central de privacidade.')
  }
  return sanitized.value
}

export function createHumanReviewTimelineService(input: { store: HumanReviewTimelineStore }): HumanReviewTimelineService {
  return {
    async read(identity) {
      assertIdentity(identity.workspaceId, 'workspaceId')
      assertIdentity(identity.projectId, 'projectId')
      if (identity.selectedRunId !== undefined) assertIdentity(identity.selectedRunId, 'selectedRunId')
      let records: HumanReviewSourceRecord[]
      try {
        records = await input.store.listByProject(identity)
      } catch (error) {
        if (error instanceof HumanReviewTimelineError) throw error
        throw new HumanReviewTimelineError('store-failed', 'Não foi possível ler o histórico de revisão autoritativo.')
      }
      if (!Array.isArray(records)) {
        throw new HumanReviewTimelineError('invalid-source', 'O store retornou um contrato inválido de timeline.')
      }
      const byId = new Map<string, HumanReviewTimelineEvent>()
      for (const record of records) {
        const event = projectRecord(record, identity)
        if (!event) continue
        const existing = byId.get(event.eventId)
        if (existing && JSON.stringify(existing) !== JSON.stringify(event)) {
          throw new HumanReviewTimelineError('invalid-source', 'A mesma identidade de evento possui conteúdos divergentes.')
        }
        byId.set(event.eventId, event)
      }
      const events = [...byId.values()].sort((left, right) => {
        const leftInstant = parseStrictRfc3339(left.timestamp)!
        const rightInstant = parseStrictRfc3339(right.timestamp)!
        return compareStrictRfc3339(leftInstant, rightInstant) || left.eventId.localeCompare(right.eventId)
      })
      if (identity.selectedRunId && !events.some((event) => event.skillRunId === identity.selectedRunId)) {
        throw new HumanReviewTimelineError('run-not-found', 'A execução selecionada não pertence à timeline visível do projeto.')
      }
      return {
        schemaVersion: HUMAN_REVIEW_TIMELINE_SCHEMA_VERSION,
        readOnly: true,
        journeyRef: {
          schemaVersion: 'project-journey-v1',
          publicRelease: PUBLIC_PROJECT_JOURNEY_CONTRACT.publicRelease,
        },
        events,
      }
    },
  }
}

interface HumanReviewSourceRow {
  id: unknown
  workspace_id: unknown
  project_id: unknown
  skill_run_id: unknown
  decision: unknown
  proposal_revision: unknown
  state: unknown
  outcome: unknown
  updated_at: unknown
}

function fromRow(row: HumanReviewSourceRow): HumanReviewSourceRecord {
  return {
    id: String(row.id ?? ''),
    workspaceId: String(row.workspace_id ?? ''),
    projectId: String(row.project_id ?? ''),
    skillRunId: String(row.skill_run_id ?? ''),
    decision: String(row.decision ?? '') as HumanReviewSourceRecord['decision'],
    proposalRevision: Number(row.proposal_revision),
    state: String(row.state ?? '') as HumanReviewSourceState,
    outcome: row.outcome == null ? null : String(row.outcome) as HumanReviewSourceRecord['outcome'],
    updatedAt: String(row.updated_at ?? ''),
  }
}

export function createSupabaseHumanReviewTimelineStore(client: SupabaseClient): HumanReviewTimelineStore {
  return {
    async listByProject(input) {
      const rows: HumanReviewSourceRecord[] = []
      for (let offset = 0; ; offset += PAGE_SIZE) {
        const { data, error } = await client.from('artifact_approval_outbox')
          .select(SOURCE_COLUMNS)
          .eq('workspace_id', input.workspaceId)
          .eq('project_id', input.projectId)
          .order('updated_at', { ascending: true })
          .order('id', { ascending: true })
          .range(offset, offset + PAGE_SIZE - 1)
        if (error) throw new Error(`[human-review-timeline] read failed: ${error.message}`)
        const page = (data ?? []) as HumanReviewSourceRow[]
        rows.push(...page.map(fromRow))
        if (page.length < PAGE_SIZE) return rows
      }
    },
  }
}
