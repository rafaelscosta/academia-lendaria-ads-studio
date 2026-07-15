import { describe, expect, it, vi } from 'vitest'
import { createRuntimeLifecycle } from './runtime-lifecycle.js'

describe('runtime lifecycle', () => {
  it('queues jobs without hidden global state and drains in order', async () => {
    const releases: string[] = []
    const lifecycle = createRuntimeLifecycle({
      maxConcurrency: 1,
      run: async (jobId) => { releases.push(jobId) },
    })

    lifecycle.schedule('job-1')
    lifecycle.schedule('job-2')
    await lifecycle.whenIdle()

    expect(releases).toEqual(['job-1', 'job-2'])
    expect(lifecycle.snapshot()).toEqual({ active: 0, queued: 0, state: 'running' })
  })

  it('performs idempotent shutdown and refuses work after closing', async () => {
    const cleanup = vi.fn(async () => undefined)
    const lifecycle = createRuntimeLifecycle({ maxConcurrency: 1, run: async () => undefined, cleanup })

    await lifecycle.shutdown()
    await lifecycle.shutdown()

    expect(cleanup).toHaveBeenCalledTimes(1)
    expect(() => lifecycle.schedule('late-job')).toThrow(/shutting down/i)
    expect(lifecycle.snapshot().state).toBe('stopped')
  })

  it('reserves admission across asynchronous persistence without oversubscription', async () => {
    const lifecycle = createRuntimeLifecycle({ maxConcurrency: 1, run: async () => undefined })
    const first = lifecycle.tryReserve()

    expect(first).not.toBeNull()
    expect(lifecycle.tryReserve()).toBeNull()
    first!.commit('persisted-job')
    await lifecycle.whenIdle()

    const next = lifecycle.tryReserve()
    expect(next).not.toBeNull()
    next!.release()
  })

  it('releases capacity after a partial failure and remains recoverable', async () => {
    const seen: string[] = []
    const lifecycle = createRuntimeLifecycle({
      maxConcurrency: 1,
      run: async (jobId) => {
        seen.push(jobId)
        if (jobId === 'broken') throw new Error('synthetic')
      },
    })

    lifecycle.schedule('broken')
    lifecycle.schedule('recovery')
    await lifecycle.whenIdle()

    expect(seen).toEqual(['broken', 'recovery'])
    expect(lifecycle.snapshot().active).toBe(0)
  })

  it('does not strand shutdown when a persistence reservation completes late', async () => {
    const seen: string[] = []
    const lifecycle = createRuntimeLifecycle({ maxConcurrency: 1, run: async (jobId) => { seen.push(jobId) } })
    const reservation = lifecycle.tryReserve()!
    const shutdown = lifecycle.shutdown()

    reservation.commit('late-job')
    await shutdown

    expect(seen).toEqual(['late-job'])
    expect(lifecycle.snapshot()).toEqual({ active: 0, queued: 0, state: 'stopped' })
  })

  it('drains already queued jobs FIFO during shutdown instead of dropping them', async () => {
    const seen: string[] = []
    let release!: () => void
    const blocked = new Promise<void>((resolve) => { release = resolve })
    const lifecycle = createRuntimeLifecycle({
      maxConcurrency: 1,
      run: async (jobId) => {
        seen.push(jobId)
        if (jobId === 'active') await blocked
      },
    })
    lifecycle.schedule('active')
    lifecycle.schedule('queued-1')
    lifecycle.schedule('queued-2')

    const shutdown = lifecycle.shutdown()
    release()
    await shutdown

    expect(seen).toEqual(['active', 'queued-1', 'queued-2'])
  })
})
