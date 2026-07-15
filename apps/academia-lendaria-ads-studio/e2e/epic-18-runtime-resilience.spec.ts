import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  REQUIRED_GATE_COMMANDS,
  assertCleanPaths,
  assertDiffAddedLinesPrivate,
  assertGateArtifactPrivacy,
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
    assert.deepEqual(governance.canonicalRef, {
      config: 'runtime-scale-gate.yaml',
      schema: 'runtime-scale-gate.schema.json',
    })
    assert.deepEqual(governance.budgets, {
      syntheticWorkloadMs: 250,
      gateTotalMs: 180000,
    })
    assert.deepEqual(
      new Set(Object.keys(governance.boundaries)),
      new Set(REQUIRED_GATE_COMMANDS.map(({ id }) => id)),
    )
    for (const threshold of Object.values(governance.boundaries) as Array<Record<string, number>>) {
      assert.ok(threshold.maxDurationMs > 0 && threshold.maxDurationMs < governance.budgets.gateTotalMs)
      assert.ok(threshold.minOutputBytes > 0)
      assert.ok(threshold.minResultCount > 0)
      assert.ok(threshold.minWorkUnits > 0)
    }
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

  it('derives exactly-once from terminal effect keys and rejects adversarial injection', async () => {
    const governance = await loadGateGovernance()
    const workload = createSyntheticWorkload(governance.volumes)
    const terminal = workload.events.find(({ terminal }) => terminal)
    assert.ok(terminal?.effectKey)

    assert.throws(
      () => executeSyntheticWorkload({ ...workload, events: [...workload.events, { ...terminal, id: workload.events.length + 1 }] }),
      /duplicate terminal effect/i,
    )
    assert.throws(
      () => executeSyntheticWorkload({ ...workload, events: [...workload.events, { id: workload.events.length + 1, jobId: 'missing-job', terminal: false }] }),
      /orphan event/i,
    )
    assert.throws(
      () => executeSyntheticWorkload({ ...workload, artifacts: [...workload.artifacts, { id: 'orphan', campaignId: 'missing-campaign' }] }),
      /orphan artifact/i,
    )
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
      { 'Access Token': 'synthetic-secret' },
      { 'service.role.key': 'synthetic-secret' },
      { 'payload raw business': { headline: 'private copy' } },
      { note: 'access token = synthetic-secret' },
    ]) {
      assert.throws(() => assertGateArtifactIsPrivate(unsafe), /privacy gate/i)
    }
  })

  it('runs both privacy scanners in memory and closes the CI no-write bypass', async () => {
    await assert.doesNotReject(() => assertGateArtifactPrivacy({ result: 'PASS', outputBytes: 42 }))
    await assert.rejects(() => assertGateArtifactPrivacy({ 'service role key': 'synthetic-secret' }), /privacy gate/i)
    await assert.rejects(
      () => assertGateArtifactPrivacy({ raw_business_payload: { privateCopy: 'synthetic' } }),
      /privacy gate/i,
    )
  })

  it('fails a dirty checkout except for the explicit orchestration/build allowlist', () => {
    assert.doesNotThrow(() => assertCleanPaths([
      '.sdc-ack/18.W3.1/review.ack',
      'apps/academia-lendaria-ads-studio/node_modules/.package-lock.json',
      'apps/academia-lendaria-ads-studio/dist/index.html',
    ]))
    assert.throws(() => assertCleanPaths(['untracked-release-notes.txt']), /clean checkout/i)
    assert.throws(() => assertCleanPaths(['apps/academia-lendaria-ads-studio/private-output.json']), /clean checkout/i)
  })

  it('rejects a committed secret without scanner-source exemptions', () => {
    const credential = ['gh', 'p_', 'not-a-real-credential-value'].join('')
    assert.throws(() => assertDiffAddedLinesPrivate([`+token=${credential}`]), /diff privacy gate/i)
    assert.doesNotThrow(() => assertDiffAddedLinesPrivate(['+const credentialPrefixes = assembledAtRuntime']))
  })
})
