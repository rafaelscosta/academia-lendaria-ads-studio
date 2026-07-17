export type RuntimeLifecycleState = 'running' | 'stopping' | 'stopped'

export interface RuntimeLifecycleOptions {
  maxConcurrency: number
  run(jobId: string): Promise<void>
  cleanup?(): Promise<void>
  onFailure?(jobId: string, error: unknown): void
}

export interface RuntimeLifecycle {
  schedule(jobId: string): void
  trySchedule(jobId: string): boolean
  tryReserve(): { commit(jobId: string): void; release(): void } | null
  removeQueued(jobId: string): boolean
  whenIdle(): Promise<void>
  shutdown(): Promise<void>
  snapshot(): { active: number; queued: number; state: RuntimeLifecycleState }
}

export function createRuntimeLifecycle(options: RuntimeLifecycleOptions): RuntimeLifecycle {
  if (!Number.isInteger(options.maxConcurrency) || options.maxConcurrency < 1) {
    throw new Error('maxConcurrency must be a positive integer')
  }
  const queue: string[] = []
  const idleWaiters = new Set<() => void>()
  let active = 0
  let reserved = 0
  let state: RuntimeLifecycleState = 'running'
  let shutdownPromise: Promise<void> | null = null

  function resolveIdle(): void {
    if (active !== 0 || reserved !== 0 || queue.length !== 0) return
    for (const resolve of idleWaiters) resolve()
    idleWaiters.clear()
  }

  function drain(): void {
    while (state !== 'stopped' && active < options.maxConcurrency && queue.length > 0) {
      const jobId = queue.shift()!
      active += 1
      void options.run(jobId).catch((error) => options.onFailure?.(jobId, error)).finally(() => {
        active -= 1
        drain()
        resolveIdle()
      })
    }
    resolveIdle()
  }

  return {
    schedule(jobId) {
      if (state !== 'running') throw new Error('Runtime is shutting down; new work is refused')
      queue.push(jobId)
      drain()
    },
    trySchedule(jobId) {
      if (state !== 'running') return false
      if (active + reserved >= options.maxConcurrency || queue.length > 0) return false
      queue.push(jobId)
      drain()
      return true
    },
    tryReserve() {
      if (state !== 'running' || active + reserved >= options.maxConcurrency || queue.length > 0) return null
      reserved += 1
      let settled = false
      const settle = (): void => {
        if (settled) throw new Error('Runtime reservation already settled')
        settled = true
        reserved -= 1
      }
      return {
        commit(jobId) {
          settle()
          if (state === 'stopped') {
            resolveIdle()
            throw new Error('Runtime is shutting down; reserved work is refused')
          }
          queue.push(jobId)
          drain()
        },
        release() {
          if (settled) return
          settle()
          resolveIdle()
        },
      }
    },
    removeQueued(jobId) {
      const index = queue.indexOf(jobId)
      if (index < 0) return false
      queue.splice(index, 1)
      resolveIdle()
      return true
    },
    whenIdle() {
      if (active === 0 && reserved === 0 && queue.length === 0) return Promise.resolve()
      return new Promise<void>((resolve) => idleWaiters.add(resolve))
    },
    shutdown() {
      if (shutdownPromise) return shutdownPromise
      state = 'stopping'
      // Work accepted before the stop boundary remains durable and is drained
      // FIFO. Reservations in-flight may still commit into this drain.
      drain()
      shutdownPromise = (async () => {
        await this.whenIdle()
        await options.cleanup?.()
        state = 'stopped'
      })()
      return shutdownPromise
    },
    snapshot: () => ({ active, queued: queue.length, state }),
  }
}
