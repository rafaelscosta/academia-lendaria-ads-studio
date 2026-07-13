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
import { isLocalSkillRunAbortError } from '../local-skill-runner.js'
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

export function createSkillRunWorker(deps: SkillRunWorkerDeps): SkillRunWorker {
  const { store, runner, bus, ownerId, leaseMs } = deps
  const now = deps.now ?? (() => new Date().toISOString())
  const controllers = new Map<string, AbortController>()
  // Jobs already durably cancelled by this worker but whose child has not unwound
  // yet — keeps a repeated cancel from emitting a second terminal event. Only ever
  // holds a job whose `cancelled` state the store CONFIRMED.
  const cancelling = new Set<string>()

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

  return {
    async run(jobId) {
      const claimed = await store.claim(jobId, ownerId, leaseMs)
      if (!claimed) return

      const controller = new AbortController()
      controllers.set(jobId, controller)
      // Serialize journal writes so every step/log is persisted before the
      // terminal transition (ordering matters for the snapshot projection).
      let writes: Promise<unknown> = Promise.resolve()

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
        writes = writes
          .then(() => store.recordStep(jobId, full))
          .then(() => store.renewLease(jobId, ownerId, leaseMs))
        bus.publish(jobId, {
          type: 'progress',
          payload: { jobId, status: 'running', attempt: claimed.attempt, step: full, timestamp: full.timestamp },
        })
      }

      const onLog = (line: { level: 'info' | 'warn' | 'error'; message: string }) => {
        const full = { level: line.level, message: line.message, timestamp: now() }
        writes = writes.then(() => store.recordLog(jobId, full))
        bus.publish(jobId, {
          type: 'progress',
          payload: { jobId, status: 'running', attempt: claimed.attempt, log: full, timestamp: full.timestamp },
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
        const completed = await store.complete(jobId, ownerId, {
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
        if (isLocalSkillRunAbortError(error)) {
          // Aborted by something other than `cancel()` (the runner raised it on its
          // own): nobody has persisted a terminal yet, so close it here — once.
          await store.cancel(jobId, CANCEL_REASON)
          bus.publish(jobId, {
            type: 'error',
            payload: {
              jobId,
              status: 'cancelled',
              error: { reason: CANCEL_REASON, capabilityUnavailable: false },
              timestamp: now(),
            },
          })
          return
        }
        const failure: SkillRunJobError = {
          reason: error instanceof Error ? error.message : 'Falha inesperada no runner local.',
          capabilityUnavailable: false,
        }
        const failed = await store.fail(jobId, ownerId, failure)
        if (!failed) return // Lost the lease: not ours to fail either.
        bus.publish(jobId, {
          type: 'error',
          payload: { jobId, status: 'failed', error: failure, timestamp: now() },
        })
      } finally {
        controllers.delete(jobId)
        cancelling.delete(jobId)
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
        if (cancelling.has(jobId)) return { ok: true } // Already durably cancelled; do not re-emit.
        cancelling.add(jobId)
        let cancelled: SkillRunJobRecord | undefined
        try {
          cancelled = await store.cancel(jobId, CANCEL_REASON)
        } catch (error) {
          // The write failed: the operator has NO durable cancel. Release the marker
          // so a retried POST /cancel is not silently answered with a stale ok.
          cancelling.delete(jobId)
          throw error
        }
        if (cancelled?.status !== 'cancelled') {
          // We LOST the race: a terminal transition landed between the store's read
          // and its guarded UPDATE. The journal says succeeded/failed — so we must
          // not claim a cancel that never happened. Abort our now-worthless child,
          // but publish nothing: the transition that won already emitted its event.
          cancelling.delete(jobId)
          controller.abort()
          return rejectCancel(jobId, cancelled)
        }
        controller.abort()
        publishCancelled(jobId)
        return { ok: true }
      }
      const current = await store.get(jobId)
      if (!current) return { ok: false, reason: `run ${jobId} não encontrado` }
      if (isSkillRunTerminal(current.status)) {
        return { ok: false, reason: `run ${jobId} já está em estado terminal (${current.status})` }
      }
      // Queued but not yet executing on this worker: cancel durably. Same rule as
      // the in-flight path — the event follows the journal, never the intent.
      const cancelled = await store.cancel(jobId, CANCEL_REASON)
      if (cancelled?.status !== 'cancelled') return rejectCancel(jobId, cancelled)
      publishCancelled(jobId)
      return { ok: true }
    },

    isRunning(jobId) {
      return controllers.has(jobId)
    },
  }
}
