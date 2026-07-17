import type { FastifyBaseLogger } from 'fastify'
import type { ArtifactApprovalService } from '../artifact-approval.js'
import type { SkillRunJobStore } from '../jobs/store.js'
import { sanitizeTelemetry } from '../observability/runtime-observability.js'
import type { RuntimeScheduler } from './runtime-scheduler.js'

export async function recoverRuntime(input: {
  store: SkillRunJobStore
  scheduler: RuntimeScheduler | null
  artifactApprovalService: ArtifactApprovalService | null
  recoveryWarningRuns: number
  observeRecovery(count: number, outcome: 'ok' | 'warning'): void
  logger: FastifyBaseLogger
}): Promise<void> {
  if (input.scheduler) {
    const recoverable = await input.store.findRecoverable()
    input.observeRecovery(
      recoverable.length,
      recoverable.length >= input.recoveryWarningRuns ? 'warning' : 'ok',
    )
    if (recoverable.length > 0) {
      input.logger.info(`[skill-run] recuperando ${recoverable.length} run(s) não-terminais após boot`)
      for (const job of recoverable) input.scheduler.schedule(job.jobId)
    }
  }

  if (!input.artifactApprovalService) return
  try {
    const repaired = await input.artifactApprovalService.repairAll()
    if (repaired.length > 0) {
      input.logger.info(`[artifact-approval] reparando ${repaired.length} decisão(ões) presa(s) após boot`)
    }
  } catch (error) {
    const sanitized = sanitizeTelemetry({
      event: 'artifact-approval-recovery-failed',
      errorClass: error instanceof Error ? error.name : 'UnknownError',
      message: error instanceof Error ? error.message : 'Falha sem detalhe público.',
    })
    input.logger.error({ telemetry: sanitized.value }, 'artifact-approval-recovery-failed')
  }
}
