import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { createSupabaseEvidenceRetentionStore, parseRuntimeGovernance } from './evidence-retention.js'

const POLICY = `
schemaVersion: 1
scaleGate:
  config: runtime-scale-gate.yaml
  schema: runtime-scale-gate.schema.json
observability:
  thresholds: { querySlowMs: 1000, streamWarningConnections: 100, journalSlowMs: 2000, recoveryWarningRuns: 100 }
retention:
  defaultMode: dry-run
  retryGraceDays: 7
  categories:
    input: { retentionDays: 30, action: redact, owner: runtime, reason: data-minimization, overrideAudited: true }
    log: { retentionDays: 30, action: compact, owner: runtime, reason: bounded-history, overrideAudited: true }
    proposal: { retentionDays: 90, action: redact, owner: product, reason: data-minimization, overrideAudited: true }
    failure: { retentionDays: 90, action: compact, owner: runtime, reason: recovery-history, overrideAudited: true }
    artifact: { retentionDays: 180, action: delete, owner: product, reason: stale-artifacts, overrideAudited: true }
    decision: { retentionDays: 365, action: compact, owner: product, reason: decision-minimization, overrideAudited: true }
    approved_evidence: { retentionDays: 2555, action: retain, owner: legal, reason: approved-audit-evidence, overrideAudited: true }
`

describe('QG retention preview approval consumption protocol', () => {
  it('returns a persisted preview identity and refuses apply without it', async () => {
    const client = {
      async rpc(name: string) {
        if (name !== 'preview_evidence_retention') throw new Error(`unexpected rpc ${name}`)
        return {
          data: [{
            run_id: '90000000-0000-0000-0000-000000000001',
            policy_hash: 'a'.repeat(64),
            category: 'input',
            reason: 'data-minimization',
            action: 'redact',
            candidate_count: 1,
            applied_count: 0,
          }],
          error: null,
        }
      },
    } as unknown as SupabaseClient
    const store = createSupabaseEvidenceRetentionStore(client, parseRuntimeGovernance(POLICY))

    const preview = await store.run({ asOf: '2026-08-01T00:00:00.000Z' })
    expect(preview.runId).toBe('90000000-0000-0000-0000-000000000001')
    expect(preview.policyHash).toBe('a'.repeat(64))
    await expect(store.run({
      asOf: '2026-08-01T00:00:00.000Z',
      apply: true,
      confirmApply: true,
      overrideReason: 'operator-approved-window-2026-08',
    })).rejects.toThrow(/preview/i)
  })

  it('persists approval before apply and consumes the exact preview identity', async () => {
    const calls: Array<{ name: string; args: Record<string, unknown> }> = []
    const client = {
      async rpc(name: string, args: Record<string, unknown>) {
        calls.push({ name, args })
        if (name === 'approve_evidence_retention_run') return { data: true, error: null }
        if (name === 'apply_evidence_retention') {
          return {
            data: [{
              run_id: args.p_run_id,
              policy_hash: 'b'.repeat(64),
              category: 'input',
              reason: 'data-minimization',
              action: 'redact',
              candidate_count: 2,
              applied_count: 1,
            }],
            error: null,
          }
        }
        throw new Error(`unexpected rpc ${name}`)
      },
    } as unknown as SupabaseClient
    const store = createSupabaseEvidenceRetentionStore(client, parseRuntimeGovernance(POLICY))

    const result = await store.run({
      asOf: '2026-08-01T00:00:00.000Z',
      apply: true,
      confirmApply: true,
      overrideReason: 'operator-approved-window-2026-08',
      previewRunId: '90000000-0000-0000-0000-000000000002',
      policyHash: 'b'.repeat(64),
    })

    expect(result.totals).toEqual({ candidates: 2, applied: 1 })
    expect(calls.map((call) => call.name)).toEqual([
      'approve_evidence_retention_run',
      'apply_evidence_retention',
    ])
    expect(calls[1]?.args).toEqual(expect.objectContaining({
      p_run_id: '90000000-0000-0000-0000-000000000002',
      p_as_of: '2026-08-01T00:00:00.000Z',
    }))
  })
})
