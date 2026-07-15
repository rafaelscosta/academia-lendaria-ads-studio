import type { SupabaseClient } from '@supabase/supabase-js'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  RETENTION_CATEGORIES,
  createSupabaseEvidenceRetentionStore,
  parseRuntimeGovernance,
} from './evidence-retention.js'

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

describe('runtime evidence retention policy', () => {
  it('loads the checked-in YAML against the same versioned contract exposed by the JSON schema', () => {
    const yaml = readFileSync(new URL('../data/runtime-governance.yaml', import.meta.url), 'utf8')
    const schema = JSON.parse(
      readFileSync(new URL('../data/runtime-governance.schema.json', import.meta.url), 'utf8'),
    ) as { properties: { schemaVersion: { const: number } } }

    expect(schema.properties.schemaVersion.const).toBe(1)
    expect(parseRuntimeGovernance(yaml)).toEqual(parseRuntimeGovernance(POLICY))
  })

  it('loads the versioned fail-closed contract with all categories', () => {
    const policy = parseRuntimeGovernance(POLICY)
    expect(policy.schemaVersion).toBe(1)
    expect(Object.keys(policy.retention.categories).sort()).toEqual([...RETENTION_CATEGORIES].sort())
    expect(policy.retention.defaultMode).toBe('dry-run')
  })

  it.each([
    ['missing category', POLICY.replace('    decision: { retentionDays: 365, action: compact, owner: product, reason: decision-minimization, overrideAudited: true }\n', '')],
    ['unknown action', POLICY.replace('action: redact', 'action: purge')],
    ['destructive approved evidence', POLICY.replace('action: retain, owner: legal', 'action: delete, owner: legal')],
    ['missing owner', POLICY.replace('owner: runtime, reason: data-minimization', 'owner: "", reason: data-minimization')],
  ])('fails closed for %s', (_label, source) => {
    expect(() => parseRuntimeGovernance(source)).toThrow(/runtime governance/i)
  })
})

describe('Supabase retention adapter', () => {
  it('starts in dry-run and sends only the validated policy and fixed clock', async () => {
    const calls: Array<{ name: string; args: Record<string, unknown> }> = []
    const client = {
      async rpc(name: string, args: Record<string, unknown>) {
        calls.push({ name, args })
        return {
          data: [{ run_id: '90000000-0000-0000-0000-000000000001', policy_hash: 'a'.repeat(64), category: 'log', reason: 'bounded-history', action: 'compact', candidate_count: 2, applied_count: 0 }],
          error: null,
        }
      },
    } as unknown as SupabaseClient
    const store = createSupabaseEvidenceRetentionStore(client, parseRuntimeGovernance(POLICY))

    const result = await store.run({ asOf: '2026-08-01T00:00:00.000Z' })

    expect(result.mode).toBe('dry-run')
    expect(result.totals).toEqual({ candidates: 2, applied: 0 })
    expect(calls).toEqual([
      {
        name: 'preview_evidence_retention',
        args: expect.objectContaining({
          p_as_of: '2026-08-01T00:00:00.000Z',
        }),
      },
    ])
  })

  it('rejects mutation without explicit confirmation and an audited override reason', async () => {
    const client = { rpc: async () => ({ data: [], error: null }) } as unknown as SupabaseClient
    const store = createSupabaseEvidenceRetentionStore(client, parseRuntimeGovernance(POLICY))

    await expect(store.run({ asOf: '2026-08-01T00:00:00.000Z', apply: true })).rejects.toThrow(/confirm/i)
    await expect(
      store.run({ asOf: '2026-08-01T00:00:00.000Z', apply: true, confirmApply: true }),
    ).rejects.toThrow(/override reason/i)
  })

  it('never serializes payloads, secrets, PII or absolute paths in aggregate results', async () => {
    const client = {
      async rpc(name: string) {
        if (name === 'approve_evidence_retention_run') return { data: true, error: null }
        return {
          data: [{ run_id: '90000000-0000-0000-0000-000000000002', policy_hash: 'b'.repeat(64), category: 'input', reason: 'data-minimization', action: 'redact', candidate_count: 1, applied_count: 1 }],
          error: null,
        }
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

    expect(JSON.stringify(result)).not.toMatch(/payload|secret|email|\/[A-Za-z]/i)
  })
})
