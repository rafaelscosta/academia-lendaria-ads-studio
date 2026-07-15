import type { SkillRunJobStore } from '../jobs/store.js'
import type { SkillRunJobRecord } from '../jobs/types.js'
import type { RuntimeLifecycle } from './runtime-lifecycle.js'

export interface RuntimeAdmissionInput {
  workspaceId?: string
  projectId: string
  skillId: string
  brief: Record<string, unknown>
  context?: Record<string, unknown>
  operatorInput?: string
}

export type RuntimeAdmissionResult =
  | { status: 'busy' }
  | { status: 'accepted'; job: SkillRunJobRecord }
  | { status: 'failed'; error: unknown }

/**
 * Owns the admission/persistence boundary. A reserved slot is either released
 * on persistence failure or committed to the lifecycle after the durable row
 * exists; a concurrent shutdown drains a late commit instead of orphaning it.
 */
export async function admitRuntimeSkillRun(input: {
  lifecycle: RuntimeLifecycle
  store: SkillRunJobStore
  request: RuntimeAdmissionInput
  resolveWorkspaceId(projectId: string, provided?: string): Promise<string>
}): Promise<RuntimeAdmissionResult> {
  const reservation = input.lifecycle.tryReserve()
  if (!reservation) return { status: 'busy' }

  try {
    const workspaceId = await input.resolveWorkspaceId(input.request.projectId, input.request.workspaceId)
    const job = await input.store.create({
      workspaceId,
      projectId: input.request.projectId,
      skillId: input.request.skillId,
      input: {
        projectId: input.request.projectId,
        brief: input.request.brief,
        context: input.request.context,
        operatorInput: input.request.operatorInput,
      },
    })
    reservation.commit(job.jobId)
    return { status: 'accepted', job }
  } catch (error) {
    reservation.release()
    return { status: 'failed', error }
  }
}
