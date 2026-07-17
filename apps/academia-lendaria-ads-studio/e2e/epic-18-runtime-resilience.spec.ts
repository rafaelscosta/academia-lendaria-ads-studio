import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { Ajv2020 } from 'ajv/dist/2020.js'
import { parse as parseYaml } from 'yaml'
import * as runtimeGate from '../scripts/runtime-load-gate.mjs'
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

  it('rejects every governance scalar mutation, including a 1006-project workload', () => {
    const document = parseYaml(readFileSync(new URL('../data/runtime-scale-gate.yaml', import.meta.url), 'utf8'))
    const schema = JSON.parse(readFileSync(new URL('../data/runtime-scale-gate.schema.json', import.meta.url), 'utf8'))
    const validate = new Ajv2020({ allErrors: true, strict: true }).compile(schema)
    const mutations: Array<(candidate: typeof document) => void> = [
      (candidate) => { candidate.volumes.projects = 1006 },
      ...Object.keys(document.volumes)
        .filter((key) => key !== 'projects')
        .map((key) => (candidate: typeof document) => { candidate.volumes[key] += 1 }),
      ...Object.keys(document.budgets)
        .map((key) => (candidate: typeof document) => { candidate.budgets[key] += 1 }),
      ...Object.entries(document.boundaries).flatMap(([boundary, thresholds]) => (
        Object.keys(thresholds as Record<string, number>).map((threshold) => (candidate: typeof document) => {
          candidate.boundaries[boundary][threshold] += 1
        })
      )),
    ]

    for (const mutate of mutations) {
      const candidate = structuredClone(document)
      mutate(candidate)
      assert.equal(validate(candidate), false)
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
      { [['author', 'ization'].join('')]: 'synthetic-secret' },
      { contact: ['student', '@example.invalid'].join('') },
      { phone: ['+1 415', ' 555-0123'].join('') },
      { source: ['/', 'Users/operator/', 'private/evidence.json'].join('') },
      { [['raw', 'Content'].join('')]: 'synthetic private payload' },
      { [['Access', ' Token'].join('')]: 'synthetic-secret' },
      { [['service.role', '.key'].join('')]: 'synthetic-secret' },
      { [['payload raw', ' business'].join('')]: { headline: 'private copy' } },
      { note: ['access token', ' = synthetic-secret'].join('') },
    ]) {
      assert.throws(() => assertGateArtifactIsPrivate(unsafe), /privacy gate/i)
    }
  })

  it('runs both privacy scanners in memory and closes the CI no-write bypass', async () => {
    await assert.doesNotReject(() => assertGateArtifactPrivacy({ result: 'PASS', outputBytes: 42 }))
    await assert.rejects(() => assertGateArtifactPrivacy({ 'service role key': 'synthetic-secret' }), /privacy gate/i)
    await assert.rejects(
      () => assertGateArtifactPrivacy({ [['raw_business', '_payload'].join('')]: { privateCopy: 'synthetic' } }),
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

  it('uses central privacy semantics for every committed diff line', async () => {
    const unsafeLines = [
      ['+contact=', 'student', '@example.invalid'].join(''),
      ['+source=/', 'Users/operator/', 'private/report.json'].join(''),
      ['+PAYLOAD', ' raw = private-copy'].join(''),
      ['+service.role', '.key = private-value'].join(''),
    ]
    for (const line of unsafeLines) {
      await assert.rejects(() => assertDiffAddedLinesPrivate([line]), /diff privacy gate/i)
    }
  })

  it('distinguishes source identifiers from literal sensitive values', async () => {
    const safeSourceLines = [
      ['+  access', 'Tok', 'en: string'].join(''),
      ['+  const author', 'ization = Array', '.isArray(req.headers.author', 'ization)'].join(''),
      ['+  process.env.', 'LOCAL_', 'SKILL_', 'RUNNER_', 'TOKEN'].join(''),
    ].map((line) => ({ path: 'server/project-provisioning.ts', line }))
    await assert.doesNotReject(() => assertDiffAddedLinesPrivate(safeSourceLines))

    const unsafeSourceLine = [
      '+  rawError: ',
      ['password', '=hunter2'].join(''),
      ' ',
      ['/', 'Users/', 'private/', 'proposal.md'].join(''),
      ' ',
      ['owner', '@example.com'].join(''),
    ].join('')
    await assert.rejects(
      () => assertDiffAddedLinesPrivate([{ path: 'server/human-review-timeline.test.ts', line: unsafeSourceLine }]),
      /diff privacy gate/i,
    )
  })

  it('scans the complete artifact package even when CI evidence writing is disabled', async () => {
    assert.equal(typeof runtimeGate.runPrivacyGates, 'function')
    if (typeof runtimeGate.runPrivacyGates !== 'function') return
    const directory = mkdtempSync(join(tmpdir(), 'runtime-gate-package-'))
    try {
      const privateEmail = ['student', '@example.invalid'].join('')
      writeFileSync(join(directory, 'unsafe.json'), JSON.stringify({ contact: privateEmail }))
      await assert.rejects(() => runtimeGate.runPrivacyGates({
        artifact: { result: 'PASS' },
        addedLines: ['+safe aggregate'],
        packageDirectory: directory,
        writeEvidence: false,
        writeArtifact: () => { throw new Error('CI no-write contract violated') },
      }), /package privacy gate/i)
    } finally {
      rmSync(directory, { recursive: true, force: true })
    }
  })

  it('retries transient restart health failures and fails closed at the deadline', async () => {
    assert.equal(typeof runtimeGate.waitForRuntimeHealth, 'function')
    if (typeof runtimeGate.waitForRuntimeHealth !== 'function') return
    let clock = 0
    let attempts = 0
    const result = await runtimeGate.waitForRuntimeHealth({
      probe: async () => ({ healthy: ++attempts >= 3, detail: attempts < 3 ? 'http-502' : 'healthy' }),
      sleep: async (milliseconds: number) => { clock += milliseconds },
      now: () => clock,
      timeoutMs: 100,
      intervalMs: 10,
    })
    assert.equal(result.attempts, 3)
    assert.equal(result.detail, 'healthy')

    clock = 0
    await assert.rejects(() => runtimeGate.waitForRuntimeHealth({
      probe: async () => ({ healthy: false, detail: 'http-502' }),
      sleep: async (milliseconds: number) => { clock += milliseconds },
      now: () => clock,
      timeoutMs: 20,
      intervalMs: 10,
    }), /health deadline/i)
  })

  it('restores and verifies forward state when a destructive retention run aborts', async () => {
    assert.equal(typeof runtimeGate.runWithForwardRecovery, 'function')
    if (typeof runtimeGate.runWithForwardRecovery !== 'function') return
    const events: string[] = []
    await assert.rejects(() => runtimeGate.runWithForwardRecovery({
      execute: async () => { events.push('down-applied'); throw new Error('simulated abort') },
      restore: async () => { events.push('forward-restored') },
      verify: async () => { events.push('forward-verified') },
    }), /simulated abort/)
    assert.deepEqual(events, ['down-applied', 'forward-restored', 'forward-verified'])
  })
})
