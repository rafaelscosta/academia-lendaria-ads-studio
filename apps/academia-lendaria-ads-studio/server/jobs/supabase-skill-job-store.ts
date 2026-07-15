/**
 * Supabase-backed skill-run job store — the DURABLE journal (STORY-8.W2.2, AC2).
 *
 * Backend-only (service-role, NFR10): the public host never reaches this code.
 * Rows live in `public.skill_run_jobs` (RLS by `workspace_id` — see the
 * migration + pgTAP test). The state transitions reuse the SAME pure helpers as
 * the in-memory fake (`store.ts`) so the two adapters stay byte-identical; only
 * the persistence + atomic-claim guard differ here.
 *
 * The claim is optimistic-atomic at the DB: the UPDATE carries a WHERE guard
 * (non-terminal AND lease free/expired/self) so two workers can never both win a
 * claim — the loser's UPDATE matches zero rows. This is what makes recovery
 * (AC5) safe without a duplicated side effect.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import type {
  LocalSkillRunInput,
  SkillProposal,
  SkillRunAttempt,
  SkillRunJobError,
  SkillRunJobRecord,
  SkillRunLogLine,
  SkillRunStep,
} from './types.js'
import { SKILL_RUN_TERMINAL_STATUSES, projectSkillRun } from './types.js'
import {
  computeSkillRunCancel,
  computeSkillRunClaim,
  computeSkillRunRetry,
  type CreateSkillRunJobInput,
  type SkillRunCompletion,
  type SkillRunJobStore,
} from './store.js'

export const SKILL_RUN_JOBS_TABLE = 'skill_run_jobs'
export const SKILL_RUN_JOB_JOURNAL_TABLE = 'skill_run_job_journal'
export const SKILL_RUN_JOB_JOURNAL_RPC = 'append_skill_run_job_journal'
export const SKILL_RUN_JOB_TERMINAL_RPC = 'finalize_skill_run_job'
export const SKILL_RUN_JOB_JOURNAL_PAGE_SIZE = 500
export const SKILL_RUN_JOB_JOURNAL_MAX_ENTRY_BYTES = 256 * 1024

/** The persisted row shape (snake_case) of `public.skill_run_jobs`. */
interface SkillRunJobRow {
  id: string
  workspace_id: string
  project_id: string
  skill_id: string
  skill_hash: string | null
  status: SkillRunJobRecord['status']
  attempt: number
  attempts: SkillRunAttempt[]
  steps: SkillRunStep[]
  logs: SkillRunLogLine[]
  input: LocalSkillRunInput
  proposal: SkillProposal | null
  model: string | null
  error: SkillRunJobError | null
  lease_owner: string | null
  lease_expires_at: string | null
  retry_eligible_until?: string | null
  journal_sequence?: number
  journal_cutover_sequence?: number
  created_at: string
  updated_at: string
}

interface SkillRunJobJournalRow {
  sequence: number
  attempt: number
  kind: 'step' | 'log'
  entry: SkillRunStep | SkillRunLogLine
}

const SELECT_COLUMNS =
  'id, workspace_id, project_id, skill_id, skill_hash, status, attempt, attempts, steps, logs, input, proposal, model, error, lease_owner, lease_expires_at, retry_eligible_until, journal_sequence, journal_cutover_sequence, created_at, updated_at'

function rowToRecord(row: SkillRunJobRow): SkillRunJobRecord {
  return {
    jobId: row.id,
    workspaceId: row.workspace_id,
    projectId: row.project_id,
    skillId: row.skill_id,
    skillHash: row.skill_hash,
    status: row.status,
    attempt: row.attempt,
    attempts: row.attempts ?? [],
    steps: row.steps ?? [],
    logs: row.logs ?? [],
    input: row.input,
    proposal: row.proposal,
    model: row.model,
    error: row.error,
    leaseOwner: row.lease_owner,
    leaseExpiresAt: row.lease_expires_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

/**
 * Columns changed by state transitions. Steps/logs intentionally do not belong
 * here: they live in the append-only journal, so claim/terminal/retry CAS writes
 * stay constant-size instead of copying an ever-growing JSON array.
 */
function mutableColumns(record: SkillRunJobRecord): Partial<SkillRunJobRow> {
  return {
    skill_hash: record.skillHash,
    status: record.status,
    attempt: record.attempt,
    attempts: record.attempts,
    proposal: record.proposal,
    model: record.model,
    error: record.error,
    lease_owner: record.leaseOwner,
    lease_expires_at: record.leaseExpiresAt,
    updated_at: record.updatedAt,
  }
}

export interface SupabaseSkillRunJobStoreOptions {
  now?: () => string
}

export function createSupabaseSkillRunJobStore(
  client: SupabaseClient,
  options: SupabaseSkillRunJobStoreOptions = {},
): SkillRunJobStore {
  const now = options.now ?? (() => new Date().toISOString())
  const table = () => client.from(SKILL_RUN_JOBS_TABLE)

  function addMs(iso: string, ms: number): string {
    return new Date(new Date(iso).getTime() + ms).toISOString()
  }

  async function readRow(jobId: string): Promise<SkillRunJobRow | undefined> {
    const { data, error } = await table().select(SELECT_COLUMNS).eq('id', jobId).maybeSingle()
    if (error) throw new Error(`[skill-run-jobs] read failed: ${error.message}`)
    return (data as SkillRunJobRow | null) ?? undefined
  }

  async function hydrateJournal(row: SkillRunJobRow): Promise<SkillRunJobRecord> {
    const record = rowToRecord(row)
    // Rows created before the journal migration keep their legacy arrays. A zero
    // sequence means there is no append journal to project yet.
    if (!row.journal_sequence) return record

    const snapshotSequence = Number(row.journal_sequence)
    if (!Number.isSafeInteger(snapshotSequence) || snapshotSequence < 0) {
      throw new Error(`[skill-run-jobs] invalid journal sequence for ${row.id}`)
    }
    const entries: SkillRunJobJournalRow[] = []
    for (let from = 0; from < snapshotSequence; from += SKILL_RUN_JOB_JOURNAL_PAGE_SIZE) {
      const to = Math.min(from + SKILL_RUN_JOB_JOURNAL_PAGE_SIZE - 1, snapshotSequence - 1)
      const { data, error } = await client
        .from(SKILL_RUN_JOB_JOURNAL_TABLE)
        .select('sequence, attempt, kind, entry')
        .eq('job_id', row.id)
        .lte('sequence', snapshotSequence)
        .order('sequence', { ascending: true })
        .range(from, to)
      if (error) throw new Error(`[skill-run-jobs] journal read failed: ${error.message}`)
      entries.push(...(((data as SkillRunJobJournalRow[] | null) ?? [])))
    }

    if (
      entries.length !== snapshotSequence ||
      entries.some((entry, index) => Number(entry.sequence) !== index + 1)
    ) {
      throw new Error(
        `[skill-run-jobs] journal gap for ${row.id}: expected 1..${snapshotSequence}, received ${entries.length} ordered entries`,
      )
    }
    const steps = new Map<string, SkillRunStep>()
    const logs: SkillRunLogLine[] = []
    for (const journalEntry of entries) {
      if (journalEntry.kind === 'log') {
        logs.push(journalEntry.entry as SkillRunLogLine)
      } else if (journalEntry.attempt === record.attempt) {
        const step = journalEntry.entry as SkillRunStep
        steps.set(step.id, step)
      }
    }
    return { ...record, steps: [...steps.values()], logs }
  }

  async function readRecord(jobId: string): Promise<SkillRunJobRecord | undefined> {
    const row = await readRow(jobId)
    return row ? hydrateJournal(row) : undefined
  }

  async function appendJournal(
    jobId: string,
    owner: string,
    expectedAttempt: number,
    kind: 'step' | 'log',
    entry: SkillRunStep | SkillRunLogLine,
  ): Promise<boolean> {
    const entryBytes = new TextEncoder().encode(JSON.stringify(entry)).byteLength
    if (entryBytes > SKILL_RUN_JOB_JOURNAL_MAX_ENTRY_BYTES) {
      throw new Error(
        `[skill-run-jobs] journal payload exceeds ${SKILL_RUN_JOB_JOURNAL_MAX_ENTRY_BYTES} bytes`,
      )
    }
    const { data, error } = await client.rpc(SKILL_RUN_JOB_JOURNAL_RPC, {
      p_job_id: jobId,
      p_owner: owner,
      p_expected_attempt: expectedAttempt,
      p_kind: kind,
      p_entry: entry,
    })
    if (error) throw new Error(`[skill-run-jobs] ${kind} append failed: ${error.message}`)
    return data !== null
  }

  /**
   * Finalize inside PostgreSQL under one database-clock CAS. No application
   * timestamp participates in the fence: the RPC's UPDATE decides status, owner,
   * attempt and `lease_expires_at > now()` atomically, then returns its winning
   * row (or an empty set after lease expiry/reclaim/cancel).
   */
  async function finalizeTerminal(
    jobId: string,
    owner: string,
    expectedAttempt: number,
    terminal:
      | { status: 'succeeded'; completion: SkillRunCompletion }
      | { status: 'failed'; error: SkillRunJobError },
  ): Promise<SkillRunJobRecord | undefined> {
    // Validate the exact retained snapshot BEFORE any terminal mutation. The
    // captured counter is then part of the DB CAS, so an append between this read
    // and the RPC makes the terminal lose instead of hiding unvalidated entries.
    const snapshotRow = await readRow(jobId)
    if (!snapshotRow) return undefined
    const validatedSnapshot = await hydrateJournal(snapshotRow)
    const expectedJournalSequence = Number(snapshotRow.journal_sequence ?? 0)

    const succeeded = terminal.status === 'succeeded'
    const { data, error } = await client.rpc(SKILL_RUN_JOB_TERMINAL_RPC, {
      p_job_id: jobId,
      p_owner: owner,
      p_expected_attempt: expectedAttempt,
      p_expected_journal_sequence: expectedJournalSequence,
      p_terminal_status: terminal.status,
      p_proposal: succeeded ? terminal.completion.proposal : null,
      p_skill_hash: succeeded ? terminal.completion.skillHash : null,
      p_model: succeeded ? terminal.completion.model : null,
      p_error: succeeded ? null : terminal.error,
    })
    if (error) throw new Error(`[skill-run-jobs] ${terminal.status} failed: ${error.message}`)
    const row = Array.isArray(data) ? data[0] : data
    if (!row) return undefined

    // The watermark fence proves this is still the snapshot validated above.
    // Never re-read after commit: a post-commit validation exception would hide
    // a terminal transition that the database already made durable.
    return {
      ...rowToRecord(row as SkillRunJobRow),
      steps: validatedSnapshot.steps,
      logs: validatedSnapshot.logs,
    }
  }

  return {
    async create(input: CreateSkillRunJobInput) {
      const ts = now()
      const insertRow = {
        workspace_id: input.workspaceId,
        project_id: input.projectId,
        skill_id: input.skillId,
        status: 'queued' as const,
        attempt: 1,
        attempts: [] as SkillRunAttempt[],
        steps: [] as SkillRunStep[],
        logs: [] as SkillRunLogLine[],
        input: input.input,
        created_at: ts,
        updated_at: ts,
      }
      const { data, error } = await table().insert(insertRow).select(SELECT_COLUMNS).single()
      if (error) throw new Error(`[skill-run-jobs] create failed: ${error.message}`)
      return rowToRecord(data as SkillRunJobRow)
    },

    async get(jobId) {
      return readRecord(jobId)
    },

    async view(jobId) {
      const record = await readRecord(jobId)
      return record ? projectSkillRun(record) : undefined
    },

    async claim(jobId, owner, leaseMs) {
      const row = await readRow(jobId)
      if (!row) return undefined
      const ts = now()
      const next = computeSkillRunClaim(await hydrateJournal(row), owner, addMs(ts, leaseMs), ts)
      if (!next) return undefined
      // Atomic guard: only win if still non-terminal AND lease free/expired/self.
      // A concurrent winner makes this UPDATE match zero rows → claim fails (AC5).
      const { data, error } = await table()
        .update(mutableColumns(next))
        .eq('id', next.jobId)
        .in('status', ['queued', 'running'])
        .or(`lease_owner.is.null,lease_expires_at.lt.${ts},lease_owner.eq.${owner}`)
        .select(SELECT_COLUMNS)
        .maybeSingle()
      if (error) throw new Error(`[skill-run-jobs] claim failed: ${error.message}`)
      return data ? rowToRecord(data as SkillRunJobRow) : undefined
    },

    async renewLease(jobId, owner, leaseMs) {
      const ts = now()
      const { error } = await table()
        .update({ lease_expires_at: addMs(ts, leaseMs), updated_at: ts })
        .eq('id', jobId)
        .eq('lease_owner', owner)
      if (error) throw new Error(`[skill-run-jobs] lease renew failed: ${error.message}`)
    },

    async recordStep(jobId, owner, expectedAttempt, step: SkillRunStep) {
      return appendJournal(jobId, owner, expectedAttempt, 'step', step)
    },

    async recordLog(jobId, owner, expectedAttempt, line: SkillRunLogLine) {
      return appendJournal(jobId, owner, expectedAttempt, 'log', line)
    },

    async complete(jobId, owner, expectedAttempt, completion: SkillRunCompletion) {
      return finalizeTerminal(jobId, owner, expectedAttempt, { status: 'succeeded', completion })
    },

    async fail(jobId, owner, expectedAttempt, error: SkillRunJobError) {
      return finalizeTerminal(jobId, owner, expectedAttempt, { status: 'failed', error })
    },

    async cancel(jobId, reason) {
      const row = await readRow(jobId)
      if (!row) return undefined
      const record = await hydrateJournal(row)
      const next = computeSkillRunCancel(record, reason, now())
      // Already terminal at read time: hand back the REAL record (idempotent) —
      // never resurrect or relabel it. The caller decides by inspecting `status`.
      if (!next) return record
      const { data, error } = await table()
        .update(mutableColumns(next))
        .eq('id', next.jobId)
        .in('status', ['queued', 'running'])
        .select(SELECT_COLUMNS)
        .maybeSingle()
      if (error) throw new Error(`[skill-run-jobs] cancel failed: ${error.message}`)
      // CAS miss: a terminal transition (complete/fail) landed between our read and
      // this UPDATE. Returning the stale pre-update snapshot here would be a LIE —
      // the caller would read a non-terminal record as "cancelled" and publish a
      // cancelled event for a job the journal records as succeeded/failed.
      return data ? rowToRecord(data as SkillRunJobRow) : undefined
    },

    async startRetry(jobId) {
      const row = await readRow(jobId)
      if (!row) return undefined
      const ts = now()
      if (row.retry_eligible_until !== undefined && (
        row.retry_eligible_until === null || row.retry_eligible_until <= ts
      )) return undefined
      const next = computeSkillRunRetry(await hydrateJournal(row), ts)
      if (!next) return undefined
      // Atomic terminal-state compare-and-swap (QA-W2B1-01): only the retry that
      // observes the job STILL terminal flips it → queued. A concurrent second
      // retry (double-click / duplicate POST) races here: both read a terminal
      // row and both compute a fresh attempt, but only the first UPDATE matches
      // (WHERE status IN terminal); the loser's UPDATE hits zero rows → returns
      // undefined, so the endpoint replies 409 and never schedules a duplicate
      // Codex child. Same guard shape as cancel()/claim().
      let query = table()
        .update(mutableColumns(next))
        .eq('id', next.jobId)
        .in('status', [...SKILL_RUN_TERMINAL_STATUSES])
      if (row.retry_eligible_until !== undefined) query = query.gt('retry_eligible_until', ts)
      const { data, error } = await query
        .select(SELECT_COLUMNS)
        .maybeSingle()
      if (error) throw new Error(`[skill-run-jobs] retry failed: ${error.message}`)
      return data ? rowToRecord(data as SkillRunJobRow) : undefined
    },

    async findRecoverable() {
      const ts = now()
      const { data, error } = await table()
        .select(SELECT_COLUMNS)
        .in('status', ['queued', 'running'])
        .or(`lease_owner.is.null,lease_expires_at.lt.${ts}`)
      if (error) throw new Error(`[skill-run-jobs] recovery scan failed: ${error.message}`)
      return Promise.all(((data as SkillRunJobRow[] | null) ?? []).map(hydrateJournal))
    },
  }
}
