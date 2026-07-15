import type { SkillRunWorker } from '../jobs/skill-run-worker.js'
import { createRuntimeLifecycle, type RuntimeLifecycle } from './runtime-lifecycle.js'

export interface RuntimeScheduler {
  lifecycle: RuntimeLifecycle
  schedule(jobId: string): void
  removeQueued(jobId: string): boolean
}

export function createRuntimeScheduler(worker: SkillRunWorker, maxConcurrency: number): RuntimeScheduler {
  const lifecycle = createRuntimeLifecycle({ maxConcurrency, run: (jobId) => worker.run(jobId) })
  return {
    lifecycle,
    schedule: (jobId) => lifecycle.schedule(jobId),
    removeQueued: (jobId) => lifecycle.removeQueued(jobId),
  }
}
