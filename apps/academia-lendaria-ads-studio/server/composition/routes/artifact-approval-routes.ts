import type { FastifyInstance, FastifyRequest, RouteHandlerMethod } from 'fastify'
import { z } from 'zod'
import {
  ArtifactApprovalError, approvalRecordForBrowser,
  type ApprovalErrorCode, type ArtifactApprovalService,
} from '../../artifact-approval.js'
import type { RuntimeGuards } from '../runtime-guards.js'

type FailureLogger = (request: FastifyRequest, level: 'error' | 'warn', event: string, error: unknown) => void

function approvalStatus(code: ApprovalErrorCode): number {
  if (code === 'run-not-found') return 404
  if (['not-reviewable', 'stale', 'hash-mismatch', 'duplicate-path', 'idempotency-conflict', 'superseded'].includes(code)) return 409
  return code === 'invalid-path' ? 400 : 500
}

export function registerArtifactApprovalRoutes(app: FastifyInstance, input: {
  bodyLimit: number
  guards: RuntimeGuards
  service: ArtifactApprovalService | null
  logFailure: FailureLogger
}): void {
  const artifactSchema = z.object({
    artifactType: z.string().min(1), title: z.string().min(1), path: z.string().min(1),
    format: z.enum(['markdown', 'json', 'yaml', 'html']), content: z.string(),
  })
  const planSchema = z.object({ skillRunId: z.string().min(1), artifacts: z.array(artifactSchema).min(1) })
  const decideSchema = z.object({
    skillRunId: z.string().min(1), decision: z.enum(['approve', 'reject']),
    expectedProposalHash: z.string().min(1), expectedProposalRevision: z.number().int().positive(),
    idempotencyKey: z.string().min(1).max(200), artifacts: z.array(artifactSchema).optional(),
  })
  const plan: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.approval(req, reply)) return reply
    const parsed = planSchema.safeParse(req.body)
    if (!parsed.success) return reply.status(400).send({ code: 'INVALID_APPROVAL_INPUT', issues: parsed.error.issues })
    try { return reply.status(200).send(await input.service!.plan(parsed.data)) }
    catch (error) {
      if (error instanceof ArtifactApprovalError) return reply.status(approvalStatus(error.code)).send({ code: error.code, message: error.message })
      input.logFailure(req, 'error', 'artifact-approval-plan-failed', error)
      return reply.status(500).send({ code: 'ARTIFACT_APPROVAL_PLAN_FAILED', message: error instanceof Error ? error.message : 'Falha ao planejar a aprovação.' })
    }
  }
  const decide: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.approval(req, reply)) return reply
    const parsed = decideSchema.safeParse(req.body)
    if (!parsed.success) return reply.status(400).send({ code: 'INVALID_APPROVAL_INPUT', issues: parsed.error.issues })
    try { return reply.status(200).send(approvalRecordForBrowser(await input.service!.decide(parsed.data))) }
    catch (error) {
      if (error instanceof ArtifactApprovalError) return reply.status(approvalStatus(error.code)).send({ code: error.code, message: error.message })
      input.logFailure(req, 'error', 'artifact-approval-decide-failed', error)
      return reply.status(500).send({ code: 'ARTIFACT_APPROVAL_DECIDE_FAILED', message: error instanceof Error ? error.message : 'Falha ao registrar a decisão de aprovação.' })
    }
  }
  const repair: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.approval(req, reply)) return reply
    const { id } = req.params as { id: string }
    try { return reply.status(200).send(approvalRecordForBrowser(await input.service!.repair(id))) }
    catch (error) {
      if (error instanceof ArtifactApprovalError) return reply.status(approvalStatus(error.code)).send({ code: error.code, message: error.message })
      input.logFailure(req, 'error', 'artifact-approval-repair-failed', error)
      return reply.status(500).send({ code: 'ARTIFACT_APPROVAL_REPAIR_FAILED', message: error instanceof Error ? error.message : 'Falha ao reparar a decisão de aprovação.' })
    }
  }
  app.post('/api/local/artifact-approvals/plan', { bodyLimit: input.bodyLimit }, plan)
  app.post('/api/local/artifact-approvals', { bodyLimit: input.bodyLimit }, decide)
  app.post('/api/local/artifact-approvals/:id/repair', repair)
}
