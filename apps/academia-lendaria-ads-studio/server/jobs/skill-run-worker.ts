/**
 * Skill-run worker — the async lifecycle owner of a durable Codex run.
 * STORY-8.W2.2 (AC1/AC4/AC5).
 *
 * The worker is the ONLY holder of the ephemeral process handle. Everything
 * durable lives in the {@link SkillRunJobStore}; the worker keeps just an
 * `AbortController` per in-flight job so a cancel can propagate to the Codex
 * child. It:
 *   - claims a job (lease) before executing — recovery-safe (AC5);
 *   - streams progress to the {@link SkillRunEventBus} AND persists it (AC3);
 *   - renews the lease on each step (heartbeat) so a live run is not reclaimed;
 *   - records a terminal state on success/failure/cancel (AC4);
 *   - never duplicates side effects: a reclaimed crashed run starts a fresh
 *     attempt and the proposal is only ever written by `store.complete` (AC5).
 *
 * Concurrency admission (the W1.2 429 boundary) and the queue pump live in
 * `app.ts` — the worker executes exactly one job per `run()` call.
 */
import type { LocalSkillRunner, LocalSkillRunStep } from '../local-skill-runner.js'
import { isLocalSkillRunAbortError, isLocalSkillRunTimeoutError } from '../local-skill-runner.js'
import { redactEvidence } from '../evidence-privacy.js'
import type { SkillRunJobStore } from './store.js'
import type { SkillRunEventBus } from './events.js'
import {
  isSkillRunTerminal,
  type SkillRunJobError,
  type SkillRunJobRecord,
  type SkillRunStep,
} from './types.js'

export interface SkillRunWorkerDeps {
  store: SkillRunJobStore
  runner: LocalSkillRunner
  bus: SkillRunEventBus
  /** Stable id for this worker/process — the lease owner. */
  ownerId: string
  /** Lease duration in ms; renewed on every step. */
  leaseMs: number
  /** Injectable clock for deterministic tests. */
  now?: () => string
}

export interface SkillRunCancelResult {
  ok: boolean
  reason?: string
}

export interface SkillRunWorker {
  /**
   * Claim + execute the job to a terminal state. No-op (resolves immediately)
   * when the job is unclaimable (terminal, or lease held by another owner).
   */
  run(jobId: string): Promise<void>
  /** Cancel an in-flight run (abort child) or a still-queued job. */
  cancel(jobId: string): Promise<SkillRunCancelResult>
  /** True while this worker holds an active Codex child for the job. */
  isRunning(jobId: string): boolean
}

const CANCEL_REASON = 'Execução cancelada pelo operador.'

/** Build the one treatable envelope shared by durable state and SSE. */
function sanitizeRunnerFailure(error: unknown): SkillRunJobError {
  const source = error && typeof error === 'object'
    ? error as { message?: unknown; code?: unknown; capabilityUnavailable?: unknown }
    : undefined
  const raw: SkillRunJobError = {
    reason: error instanceof Error ? error.message : 'Falha inesperada no runner local.',
    capabilityUnavailable: source?.capabilityUnavailable === true,
    ...(typeof source?.code === 'string' ? { code: source.code } : {}),
    kind: isLocalSkillRunTimeoutError(error) ? 'timeout' : 'runner_error',
  }
  return redactEvidence(raw, { category: 'failure' }).value
}

export function createSkillRunWorker(deps: SkillRunWorkerDeps): SkillRunWorker {
  const { store, runner, bus, ownerId, leaseMs } = deps
  const now = deps.now ?? (() => new Date().toISOString())
  const controllers = new Map<string, AbortController>()
  // The in-flight durable-cancel operation per job — NOT a "already cancelled"
  // marker. A boolean flag here would be a lie: it would have to be set BEFORE the
  // store round-trip, so a concurrent cancel would read it and answer ok:true while
  // the persistence is still pending (and may yet fail or lose the CAS). Sharing the
  // PROMISE instead means every concurrent caller awaits the same durable outcome —
  // nobody is told "cancelled" before the journal says so.
  const cancellations = new Map<string, Promise<SkillRunCancelResult>>()

  /** The single terminal cancel event — emitted only once the journal confirms it. */
  function publishCancelled(jobId: string): void {
    bus.publish(jobId, {
      type: 'error',
      payload: {
        jobId,
        status: 'cancelled',
        error: { reason: CANCEL_REASON, capabilityUnavailable: false },
        timestamp: now(),
      },
    })
  }

  /**
   * An honest rejection when the store did NOT hand us a cancelled job: either a
   * concurrent terminal won the compare-and-swap (`undefined`), or the job was
   * already terminal under another status. Never reported as a successful cancel.
   */
  function rejectCancel(jobId: string, record: SkillRunJobRecord | undefined): SkillRunCancelResult {
    return {
      ok: false,
      reason: record
        ? `run ${jobId} já está em estado terminal (${record.status})`
        : `run ${jobId} atingiu um estado terminal concorrente e não pôde ser cancelado`,
    }
  }

  /**
   * The ONE path that may cancel an in-flight run: it alone calls `store.cancel`,
   * aborts the child and publishes the terminal event. Concurrent callers never run
   * a second copy — they await this same promise (see {@link cancellations}), so the
   * durable outcome is decided exactly once and reported identically to everyone.
   *
   * Clears its own map entry when it FAILS or LOSES, so a later POST /cancel can try
   * again; a successful cancel keeps the entry, which is what makes a repeated cancel
   * idempotent (answered from the confirmed outcome, without re-emitting the event).
   */
  async function runCancellation(
    jobId: string,
    controller: AbortController,
  ): Promise<SkillRunCancelResult> {
    // Throws propagate: nothing durable happened, so every awaiting caller must see
    // the failure rather than a fabricated ok.
    const cancelled = await store.cancel(jobId, CANCEL_REASON)
    if (!cancelled?.transitioned || cancelled.record.status !== 'cancelled') {
      // Lost the CAS: a terminal transition landed first, so the journal says the job
      // closed some other way. Abort the now-worthless child, but publish NOTHING —
      // the transition that won already emitted its own event.
      controller.abort()
      return rejectCancel(jobId, cancelled?.record)
    }
    controller.abort()
    publishCancelled(jobId)
    return { ok: true }
  }

  function startCancellation(jobId: string, controller: AbortController): Promise<SkillRunCancelResult> {
    const operation = runCancellation(jobId, controller)
    cancellations.set(jobId, operation)
    // Release the slot when the cancel FAILED or LOST, so a later POST /cancel can try
    // again. A successful cancel keeps its entry — that is what makes a repeated cancel
    // idempotent (answered from the confirmed outcome, without re-emitting the event).
    // Registered after `set` so the cleanup can never outrun the insert.
    void operation.then(
      (result) => {
        if (!result.ok) cancellations.delete(jobId)
      },
      () => cancellations.delete(jobId),
    )
    return operation
  }

  return {
    async run(jobId) {
      const claimed = await store.claim(jobId, ownerId, leaseMs)
      if (!claimed) return

      const controller = new AbortController()
      controllers.set(jobId, controller)
      // Serialize journal writes so every step/log is persisted before the
      // terminal transition (ordering matters for the snapshot projection).
      let writes: Promise<unknown> = Promise.resolve()
      // A rejected append is authoritative proof that this worker no longer owns
      // the attempt (expired/reclaimed lease, cancel, or terminal transition).
      // Once tripped, this run may neither persist a proposal/terminal state nor
      // publish a terminal event; recovery owns the still-running job from here.
      let lostExecutionRight = false

      // Announce the queued→running transition to already-connected subscribers.
      bus.publish(jobId, {
        type: 'progress',
        payload: { jobId, status: 'running', attempt: claimed.attempt, timestamp: now() },
      })

      const onStep = (step: LocalSkillRunStep) => {
        const full: SkillRunStep = {
          id: step.id,
          label: step.label,
          status: step.status,
          timestamp: now(),
        }
        writes = writes.then(async () => {
          if (lostExecutionRight) return
          const appended = await store.recordStep(jobId, ownerId, claimed.attempt, full)
          if (!appended) {
            lostExecutionRight = true
            return
          }
          await store.renewLease(jobId, ownerId, leaseMs)
          bus.publish(jobId, {
            type: 'progress',
            payload: { jobId, status: 'running', attempt: claimed.attempt, step: full, timestamp: full.timestamp },
          })
        })
      }

      const onLog = (line: { level: 'info' | 'warn' | 'error'; message: string }) => {
        const full = { level: line.level, message: line.message, timestamp: now() }
        writes = writes.then(async () => {
          if (lostExecutionRight) return
          const appended = await store.recordLog(jobId, ownerId, claimed.attempt, full)
          if (!appended) {
            lostExecutionRight = true
            return
          }
          bus.publish(jobId, {
            type: 'progress',
            payload: { jobId, status: 'running', attempt: claimed.attempt, log: full, timestamp: full.timestamp },
          })
        })
      }

      try {
        const previousFailureReason = [...claimed.attempts]
          .reverse()
          .find((attempt) => attempt.attempt < claimed.attempt && attempt.status === 'failed' && attempt.reason)
          ?.reason
        const result = await runner.run(claimed.skillId, claimed.input, {
          jobId,
          attempt: claimed.attempt,
          previousFailureReason,
          signal: controller.signal,
          onStep,
          onLog,
        })
        await writes
        // The runner resolved — but it may have IGNORED the abort, and the lease
        // may have been reclaimed while it ran. Neither the proposal nor the
        // `done` event may exist unless the store confirms we still own the run.
        if (controller.signal.aborted) return // `cancel()` already made this terminal.
        if (lostExecutionRight) return
        const completed = await store.complete(jobId, ownerId, claimed.attempt, {
          proposal: result.proposal,
          skillHash: result.skillHash,
          model: result.model,
        })
        if (!completed) return // Lost the lease: another executor owns this job now.
        bus.publish(jobId, {
          type: 'done',
          payload: {
            jobId,
            status: 'succeeded',
            attempt: claimed.attempt,
            proposal: result.proposal,
            skillHash: result.skillHash,
            model: result.model,
            timestamp: now(),
          },
        })
      } catch (error) {
        await writes.catch(() => undefined)
        // `cancel()` owns the durable transition AND the single terminal event for
        // an operator cancel — republishing here would double-emit on the stream.
        if (controller.signal.aborted) return
        if (lostExecutionRight) return
        if (isLocalSkillRunAbortError(error)) {
          // Aborted by something other than `cancel()` (the runner raised it on its
          // own): nobody has persisted a terminal yet, so close it here — once.
          const cancelled = await store.cancel(jobId, CANCEL_REASON)
          if (cancelled?.transitioned && cancelled.record.status === 'cancelled') publishCancelled(jobId)
          return
        }
        // Sanitize ONCE before either durable persistence or event export. The
        // store may apply its idempotent defense again, and its returned envelope
        // is the exact object published so polling and SSE cannot diverge.
        const failure = sanitizeRunnerFailure(error)
        const failed = await store.fail(jobId, ownerId, claimed.attempt, failure)
        if (!failed) return // Lost the lease: not ours to fail either.
        const exportedFailure = failed.error ?? failure
        bus.publish(jobId, {
          type: 'error',
          payload: { jobId, status: 'failed', error: exportedFailure, timestamp: now() },
        })
      } finally {
        controllers.delete(jobId)
        cancellations.delete(jobId)
      }
    },

    async cancel(jobId) {
      const controller = controllers.get(jobId)
      if (controller) {
        // In-flight. The cancel must be DURABLE before we answer the operator: a
        // runner that ignores its AbortSignal must not be able to resolve later and
        // land a proposal the operator already rejected. So persist the terminal
        // FIRST, then abort the child — after this, `store.complete` can no longer
        // win (the job is no longer `running`), whatever the child does.
        //
        // A concurrent cancel joins the SAME operation instead of starting a second
        // one: it awaits the in-flight promise, so it is answered by the durable
        // outcome — never by the mere fact that someone else asked first.
        return cancellations.get(jobId) ?? startCancellation(jobId, controller)
      }
      const current = await store.get(jobId)
      if (!current) return { ok: false, reason: `run ${jobId} não encontrado` }
      if (isSkillRunTerminal(current.status)) {
        return { ok: false, reason: `run ${jobId} já está em estado terminal (${current.status})` }
      }
      // Queued but not yet executing on this worker: cancel durably. Same rule as
      // the in-flight path — the event follows the journal, never the intent.
      const cancelled = await store.cancel(jobId, CANCEL_REASON)
      if (!cancelled?.transitioned || cancelled.record.status !== 'cancelled') {
        return rejectCancel(jobId, cancelled?.record)
      }
      publishCancelled(jobId)
      return { ok: true }
    },

    isRunning(jobId) {
      return controllers.has(jobId)
    },
  }
}
