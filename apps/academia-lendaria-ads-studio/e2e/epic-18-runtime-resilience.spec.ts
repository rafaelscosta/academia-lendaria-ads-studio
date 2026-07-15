import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  REQUIRED_GATE_COMMANDS,
  assertGateArtifactIsPrivate,
  createSyntheticWorkload,
  executeSyntheticWorkload,
  loadGateGovernance,
} from '../scripts/runtime-load-gate.mjs'

describe('EPIC-18 runtime scale and security release gate', () => {
  it('loads schema-validated volumes and fail-closed budgets from governance', async () => {
    const governance = await loadGateGovernance()

    assert.deepEqual(governance.volumes, {
      projects: 1005,
      campaigns: 1005,
      artifacts: 2010,
      jobs: 1005,
      events: 10050,
    })
    assert.ok(governance.budgets.syntheticWorkloadMs > 0)
    assert.ok(governance.budgets.gateTotalMs >= governance.budgets.syntheticWorkloadMs)
    assert.equal(governance.security.requireLocalSupabase, true)
    assert.equal(governance.security.requireRetentionRoundTrip, true)
  })

  it('builds every bounded entity and replays the journal exactly once', async () => {
    const governance = await loadGateGovernance()
    const workload = createSyntheticWorkload(governance.volumes)
    const result = executeSyntheticWorkload(workload)

    assert.deepEqual(result.counts, governance.volumes)
    assert.equal(result.uniqueTerminalJobs, governance.volumes.jobs)
    assert.equal(result.replayedEvents, governance.volumes.events)
    assert.equal(result.duplicateTerminalEffects, 0)
    assert.equal(result.orphanArtifacts, 0)
  })

  it('freezes the production-boundary command manifest', () => {
    const requiredIds = new Set([
      'hydration-1005',
      'stream-fallback',
      'journal-recovery',
      'retention-redaction',
      'composition-lifecycle-observability',
      'supabase-db-tests',
      'supabase-db-lint',
      'retention-down-forward',
      'quality-suite',
      'typecheck',
      'lint',
      'server-build',
      'client-build',
    ])

    assert.deepEqual(new Set(REQUIRED_GATE_COMMANDS.map(({ id }) => id)), requiredIds)
    assert.equal(REQUIRED_GATE_COMMANDS.every(({ recordOutput }) => recordOutput === false), true)
  })

  it('rejects secrets, PII, raw payloads and absolute paths at the artifact boundary', () => {
    assert.doesNotThrow(() => assertGateArtifactIsPrivate({
      schemaVersion: 1,
      result: 'PASS',
      evidence: 'design-qa-evidence/epic-18/runtime-scale-security-gate.json',
      counts: { projects: 1005, events: 10050 },
    }))

    for (const unsafe of [
      { authorization: 'synthetic-secret' },
      { contact: 'student@example.invalid' },
      { phone: '+1 415 555-0123' },
      { source: '/Users/operator/private/evidence.json' },
      { rawContent: 'synthetic private payload' },
    ]) {
      assert.throws(() => assertGateArtifactIsPrivate(unsafe), /privacy gate/i)
    }
  })
})
