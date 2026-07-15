import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { performance } from 'node:perf_hooks'
import { Ajv2020 } from 'ajv/dist/2020.js'
import { parse as parseYaml } from 'yaml'

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const repoRoot = resolve(appRoot, '../..')
const evidencePath = 'design-qa-evidence/epic-18/runtime-scale-security-gate.json'
const functionalBase = '39e2eeb2cdf92dccc60067f7c01bf0394baf185c'

export const REQUIRED_GATE_COMMANDS = Object.freeze([
  { id: 'hydration-1005', command: 'npm', args: ['run', 'benchmark:workspace-hydration:1005'], profiles: ['local', 'ci'], recordOutput: false },
  { id: 'stream-fallback', command: 'npm', args: ['test', '--', 'src/lib/skill-runtime.test.ts', 'server/__tests__/local-skill-runner.test.ts'], profiles: ['local', 'ci'], recordOutput: false },
  { id: 'journal-recovery', command: 'npm', args: ['test', '--', 'server/jobs/supabase-skill-job-store.test.ts', 'server/jobs/skill-run-worker.test.ts'], profiles: ['local', 'ci'], recordOutput: false },
  { id: 'retention-redaction', command: 'npm', args: ['test', '--', 'server/evidence-retention.test.ts', 'server/evidence-retention.qg.test.ts', 'server/evidence-privacy.test.ts'], profiles: ['local', 'ci'], recordOutput: false },
  { id: 'composition-lifecycle-observability', command: 'npm', args: ['test', '--', 'server/composition/runtime-composition.test.ts', 'server/composition/runtime-lifecycle.test.ts', 'server/composition/startup-smoke.test.ts', 'server/observability/runtime-observability.test.ts'], profiles: ['local', 'ci'], recordOutput: false },
  { id: 'retention-down-forward', internal: 'retention-round-trip', profiles: ['local'], recordOutput: false },
  { id: 'supabase-db-tests', command: 'supabase', args: ['test', 'db'], profiles: ['local'], recordOutput: false },
  { id: 'supabase-db-lint', command: 'supabase', args: ['db', 'lint', '--local', '--schema', 'public,private', '--level', 'warning', '--fail-on', 'error'], profiles: ['local'], recordOutput: false },
  { id: 'quality-suite', command: 'npm', args: ['test'], profiles: ['local'], recordOutput: false },
  { id: 'typecheck', command: 'npm', args: ['run', 'typecheck'], profiles: ['local'], recordOutput: false },
  { id: 'lint', command: 'npm', args: ['run', 'lint'], profiles: ['local'], recordOutput: false },
  { id: 'server-build', command: 'npm', args: ['run', 'build:server'], profiles: ['local'], recordOutput: false },
  { id: 'client-build', command: 'npm', args: ['run', 'build'], profiles: ['local'], recordOutput: false },
])

function validateDocument(document, schema, label) {
  const validate = new Ajv2020({ allErrors: true, strict: true }).compile(schema)
  if (!validate(document)) {
    const detail = validate.errors?.map((error) => `${error.instancePath || '/'} ${error.message}`).join('; ')
    throw new Error(`${label} schema validation failed: ${detail}`)
  }
}

export async function loadGateGovernance() {
  const canonicalSource = readFileSync(resolve(appRoot, 'data/runtime-governance.yaml'), 'utf8')
  const canonicalSchemaSource = readFileSync(resolve(appRoot, 'data/runtime-governance.schema.json'), 'utf8')
  const canonical = parseYaml(canonicalSource)
  validateDocument(canonical, JSON.parse(canonicalSchemaSource), 'runtime governance')
  const canonicalRef = canonical.scaleGate
  if (canonicalRef?.config !== 'runtime-scale-gate.yaml' || canonicalRef?.schema !== 'runtime-scale-gate.schema.json') {
    throw new Error('runtime gate canonical reference is invalid')
  }

  const gateSource = readFileSync(resolve(appRoot, `data/${canonicalRef.config}`), 'utf8')
  const gateSchemaSource = readFileSync(resolve(appRoot, `data/${canonicalRef.schema}`), 'utf8')
  const gate = parseYaml(gateSource)
  validateDocument(gate, JSON.parse(gateSchemaSource), 'runtime gate governance')
  return {
    ...gate,
    canonicalRef: { ...canonicalRef },
    contractSources: { canonicalSource, canonicalSchemaSource, gateSource, gateSchemaSource },
  }
}

export function createSyntheticWorkload(volumes) {
  const projects = Array.from({ length: volumes.projects }, (_, index) => ({ id: `project-${index}`, ordinal: index }))
  const campaigns = Array.from({ length: volumes.campaigns }, (_, index) => ({
    id: `campaign-${index}`,
    projectId: projects[index % projects.length].id,
  }))
  const artifacts = Array.from({ length: volumes.artifacts }, (_, index) => ({
    id: `artifact-${index}`,
    campaignId: campaigns[index % campaigns.length].id,
  }))
  const jobs = Array.from({ length: volumes.jobs }, (_, index) => ({
    id: `job-${index}`,
    projectId: projects[index % projects.length].id,
  }))
  const events = Array.from({ length: volumes.events }, (_, index) => {
    const job = jobs[index % jobs.length]
    const terminal = index >= volumes.events - volumes.jobs
    return {
      id: index + 1,
      jobId: job.id,
      terminal,
      effectKey: terminal ? `terminal:${job.id}` : `progress:${index + 1}`,
    }
  })
  return { projects, campaigns, artifacts, jobs, events }
}

export function executeSyntheticWorkload(workload) {
  const projectIds = new Set(workload.projects.map(({ id }) => id))
  const campaignIds = new Set(workload.campaigns.map(({ id }) => id))
  const jobIds = new Set(workload.jobs.map(({ id }) => id))
  const orphanCampaigns = workload.campaigns.filter(({ projectId }) => !projectIds.has(projectId)).length
  if (orphanCampaigns) throw new Error(`orphan campaign count: ${orphanCampaigns}`)
  const orphanArtifacts = workload.artifacts.filter(({ campaignId }) => !campaignIds.has(campaignId)).length
  if (orphanArtifacts) throw new Error(`orphan artifact count: ${orphanArtifacts}`)
  const orphanJobs = workload.jobs.filter(({ projectId }) => !projectIds.has(projectId)).length
  if (orphanJobs) throw new Error(`orphan job count: ${orphanJobs}`)

  const terminalEffectCounts = new Map()
  const terminalJobs = new Set()
  let replayedEvents = 0
  for (const event of workload.events) {
    if (!jobIds.has(event.jobId)) throw new Error(`orphan event for ${event.jobId}`)
    replayedEvents += 1
    if (!event.terminal) continue
    if (typeof event.effectKey !== 'string' || !event.effectKey.startsWith('terminal:')) {
      throw new Error('terminal event missing effect key')
    }
    const composite = `${event.jobId}\u0000${event.effectKey}`
    terminalEffectCounts.set(composite, (terminalEffectCounts.get(composite) ?? 0) + 1)
    terminalJobs.add(event.jobId)
  }
  const duplicateTerminalEffects = [...terminalEffectCounts.values()]
    .reduce((total, count) => total + Math.max(0, count - 1), 0)
  if (duplicateTerminalEffects) throw new Error(`duplicate terminal effect count: ${duplicateTerminalEffects}`)
  if (terminalJobs.size !== workload.jobs.length) throw new Error('not every job has exactly one terminal effect')

  return {
    counts: {
      projects: workload.projects.length,
      campaigns: workload.campaigns.length,
      artifacts: workload.artifacts.length,
      jobs: workload.jobs.length,
      events: workload.events.length,
    },
    uniqueTerminalJobs: terminalJobs.size,
    replayedEvents,
    duplicateTerminalEffects,
    orphanArtifacts,
  }
}

function normalizeSensitiveKey(value) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '')
}

const forbiddenKeys = new Set([
  'accesstoken', 'apikey', 'authorization', 'clientsecret', 'credential', 'credentials', 'password',
  'passphrase', 'privatecontent', 'privatekey', 'rawcontent', 'secret', 'servicerolekey', 'token',
  'rawpayload', 'businesspayload', 'rawbusinesspayload', 'payloadrawbusiness', 'businesspayloadraw',
])
const forbiddenPatterns = [
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,
  /(?<![A-Za-z0-9])(?:\+\d{1,3}[ .-]?)?(?:\(?\d{3}\)?[ .-]?)\d{3}[ .-]\d{4}(?![A-Za-z0-9])/,
  /\/(?:Users|home|private|var|tmp|opt|etc|root)\/[^\s"'<>]+/,
  /\b[A-Za-z]:\\[^\s"'<>]+/,
  /(?:sk-|sb_secret_|ghp_|AKIA)[A-Za-z0-9_-]{8,}/,
  /\b(?:OPENAI_API_KEY|APIFY_API_TOKEN|SUPABASE_SERVICE_ROLE_KEY|SERVICE_ROLE_KEY)\b/,
  /\b(?:access[\s._-]*token|service[\s._-]*role[\s._-]*key)\s*[:=]/i,
]

export function assertGateArtifactIsPrivate(value) {
  const failures = []
  const queue = [{ value, path: '$' }]
  const seen = new WeakSet()
  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const entry = queue[cursor]
    if (typeof entry.value === 'string') {
      if (forbiddenPatterns.some((pattern) => pattern.test(entry.value))) failures.push(entry.path)
      continue
    }
    if (!entry.value || typeof entry.value !== 'object' || seen.has(entry.value)) continue
    seen.add(entry.value)
    for (const [key, child] of Object.entries(entry.value)) {
      const compactKey = normalizeSensitiveKey(key)
      const childPath = `${entry.path}.${key}`
      if (forbiddenKeys.has(compactKey)) failures.push(childPath)
      queue.push({ value: child, path: childPath })
    }
  }
  if (failures.length) throw new Error(`privacy gate rejected ${failures.length} unsafe field(s)`)
}

export async function assertGateArtifactPrivacy(value) {
  assertGateArtifactIsPrivate(value)
  const moduleUrl = pathToFileURL(resolve(appRoot, 'server/evidence-privacy.ts')).href
  const source = [
    `import { scanEvidencePrivacy } from ${JSON.stringify(moduleUrl)}`,
    "import { readFileSync } from 'node:fs'",
    "const value = JSON.parse(readFileSync(0, 'utf8'))",
    "if (scanEvidencePrivacy(value).length) process.exit(42)",
  ].join(';')
  const result = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', source], {
    cwd: appRoot,
    input: JSON.stringify(value),
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
  })
  if (result.status !== 0) throw new Error('central privacy gate rejected in-memory evidence')
}

const allowedDirtyPrefixes = [
  '.sdc-ack/',
  'apps/academia-lendaria-ads-studio/node_modules/',
  'apps/academia-lendaria-ads-studio/dist/',
]

export function assertCleanPaths(paths) {
  const blocked = paths
    .map((path) => path.replaceAll('\\', '/'))
    .filter((path) => !allowedDirtyPrefixes.some((prefix) => path.startsWith(prefix)))
  if (blocked.length) throw new Error(`runtime gate requires a clean checkout (${blocked.length} blocked path(s))`)
}

function assertCleanCheckout() {
  const result = spawnSync('git', ['status', '--porcelain=v1', '-z', '--untracked-files=all'], {
    cwd: repoRoot,
    encoding: 'utf8',
  })
  if (result.status !== 0) throw new Error('runtime gate clean-check failed')
  const entries = result.stdout.split('\u0000').filter(Boolean)
  assertCleanPaths(entries.map((entry) => entry.slice(3)))
}

function run(command, args, options = {}) {
  const startedAt = performance.now()
  const result = spawnSync(command, args, {
    cwd: options.cwd ?? appRoot,
    encoding: 'utf8',
    input: options.input,
    env: { ...process.env, ...(options.env ?? {}) },
    maxBuffer: 32 * 1024 * 1024,
  })
  const durationMs = Math.round(performance.now() - startedAt)
  const stdout = result.stdout ?? ''
  const stderr = result.stderr ?? ''
  if (options.emit !== false) {
    if (stdout) process.stdout.write(stdout)
    if (stderr) process.stderr.write(stderr)
  }
  if (result.error || result.status !== 0) {
    throw new Error(`${options.id ?? command} failed with exit ${result.status ?? 'spawn-error'}`)
  }
  return {
    durationMs,
    outputBytes: Buffer.byteLength(stdout) + Buffer.byteLength(stderr),
    stdout,
    stderr,
    output: `${stdout}\n${stderr}`,
  }
}

function dockerPsql(container, sql, id) {
  return run('docker', ['exec', '-i', container, 'psql', '-X', '--no-psqlrc', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres'], { input: sql, id })
}

function runRetentionRoundTrip() {
  const config = readFileSync(resolve(appRoot, 'supabase/config.toml'), 'utf8')
  const projectId = config.match(/^project_id\s*=\s*"([a-z0-9-]+)"/m)?.[1]
  if (!projectId) throw new Error('retention-round-trip failed: project_id unavailable')
  const container = `supabase_db_${projectId}`
  const startedAt = performance.now()
  const records = []

  records.push(run('supabase', ['stop', '--no-backup', '--yes'], { id: 'supabase-clean-stop' }))
  records.push(run('supabase', ['start', '--yes'], { id: 'supabase-clean-start', emit: false }))
  const startedStatus = run('supabase', ['status', '-o', 'json'], { id: 'supabase-start-status', emit: false })
  const statusDocument = JSON.parse(startedStatus.stdout)
  if (!statusDocument.DB_URL || !statusDocument.API_URL) throw new Error('supabase restart health check failed')
  records.push(startedStatus)
  records.push(run('supabase', ['db', 'reset', '--local', '--yes'], { id: 'retention-forward-reset' }))
  records.push(dockerPsql(container, readFileSync(resolve(appRoot, 'supabase/rollbacks/20260715053147_evidence_retention.down.sql'), 'utf8'), 'retention-down'))
  for (const migration of [
    '20260715053147_evidence_retention_policy.sql',
    '20260715060237_evidence_retention_qg_hardening.sql',
    '20260715064215_evidence_retention_qg2_hardening.sql',
  ]) {
    records.push(dockerPsql(container, readFileSync(resolve(appRoot, `supabase/migrations/${migration}`), 'utf8'), `retention-forward-${migration}`))
  }
  records.push(dockerPsql(container, String.raw`
do $$
begin
  if to_regprocedure('public.preview_evidence_retention(jsonb,timestamp with time zone)') is null
     or to_regprocedure('public.apply_evidence_retention(uuid,jsonb,timestamp with time zone)') is null then
    raise exception 'forward validation failed: retention RPC missing';
  end if;
  if has_function_privilege('anon', 'public.preview_evidence_retention(jsonb,timestamp with time zone)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.apply_evidence_retention(uuid,jsonb,timestamp with time zone)', 'EXECUTE') then
    raise exception 'security validation failed: public role can execute retention RPC';
  end if;
  if not has_function_privilege('service_role', 'public.preview_evidence_retention(jsonb,timestamp with time zone)', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.apply_evidence_retention(uuid,jsonb,timestamp with time zone)', 'EXECUTE') then
    raise exception 'security validation failed: backend role cannot execute retention RPC';
  end if;
  if not exists (
    select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'private' and c.relname = 'runtime_retention_runs' and c.relrowsecurity
  ) then
    raise exception 'security validation failed: retention RLS disabled';
  end if;
  if has_table_privilege('anon', 'private.runtime_retention_runs', 'SELECT')
     or has_table_privilege('authenticated', 'private.runtime_retention_runs', 'SELECT') then
    raise exception 'security validation failed: private retention table exposed';
  end if;
end;
$$;
select true as forward_restored, true as rls_enforced, true as backend_only;
`, 'retention-forward-security'))
  const finalStatus = run('supabase', ['status', '-o', 'json'], { id: 'supabase-final-status', emit: false })
  if (!JSON.parse(finalStatus.stdout).DB_URL) throw new Error('supabase forward final-state health check failed')
  records.push(finalStatus)

  return {
    durationMs: Math.round(performance.now() - startedAt),
    outputBytes: records.reduce((total, record) => total + record.outputBytes, 0),
    resultCount: 3,
    workUnits: 6,
  }
}

function lastMatchNumber(output, pattern, fallback = 0) {
  const matches = [...output.matchAll(pattern)]
  return matches.length ? Number(matches.at(-1)[1]) : fallback
}

function deriveCommandMetrics(id, record) {
  const output = record.output
  if (id === 'hydration-1005') return { resultCount: lastMatchNumber(output, /Tests\s+(\d+) passed/g), workUnits: lastMatchNumber(output, /"projects":\s*(\d+)/g) }
  if (['stream-fallback', 'journal-recovery', 'retention-redaction', 'composition-lifecycle-observability', 'quality-suite'].includes(id)) {
    return {
      resultCount: lastMatchNumber(output, /Tests\s+(\d+) passed/g),
      workUnits: lastMatchNumber(output, /Test Files\s+(\d+) passed/g),
    }
  }
  if (id === 'supabase-db-tests') return { resultCount: lastMatchNumber(output, /Tests=(\d+)/g), workUnits: lastMatchNumber(output, /Files=(\d+)/g) }
  if (id === 'supabase-db-lint') {
    const schemas = [...output.matchAll(/Linting schema:/g)].length
    return { resultCount: schemas, workUnits: schemas }
  }
  if (id === 'typecheck') return {
    resultCount: lastMatchNumber(output, /Skill catalog OK:\s*(\d+) skills/g),
    workUnits: lastMatchNumber(output, /\d+ skills,\s*(\d+) edges/g),
  }
  if (id === 'client-build') {
    const modules = lastMatchNumber(output, /✓\s*(\d+) modules transformed/g)
    return { resultCount: modules, workUnits: modules }
  }
  return { resultCount: 1, workUnits: 1 }
}

function enforceBoundary(id, metrics, governance) {
  const threshold = governance.boundaries[id]
  if (!threshold) throw new Error(`${id} has no approved boundary threshold`)
  for (const [metric, operator, actual] of [
    ['durationMs', 'max', metrics.durationMs],
    ['outputBytes', 'min', metrics.outputBytes],
    ['resultCount', 'min', metrics.resultCount],
    ['workUnits', 'min', metrics.workUnits],
  ]) {
    const limit = threshold[`${operator}${metric[0].toUpperCase()}${metric.slice(1)}`]
    const failed = operator === 'max' ? actual > limit : actual < limit
    if (failed) throw new Error(`${id} ${metric} ${actual} violates approved ${operator} ${limit}`)
  }
}

function currentGitValue(args) {
  const result = spawnSync('git', args, { cwd: repoRoot, encoding: 'utf8' })
  if (result.status !== 0) throw new Error('git release-gate metadata unavailable')
  return result.stdout.trim()
}

function sha256(parts) {
  const hash = createHash('sha256')
  for (const part of parts) hash.update(part).update('\u0000')
  return hash.digest('hex')
}

export function assertDiffAddedLinesPrivate(added) {
  const privateKeyHeaderPattern = new RegExp([
    '-----BEGIN ',
    '.*PRIVATE KEY-----',
  ].join(''))
  const credentialPrefixes = ['s' + 'k-', 'sb_' + 'secret_', 'gh' + 'p_', 'AK' + 'IA']
  const credentialPattern = new RegExp(`(?:${credentialPrefixes.join('|')})[A-Za-z0-9_-]{12,}`)
  const unsafe = added.filter((line) => privateKeyHeaderPattern.test(line) || credentialPattern.test(line))
  if (unsafe.length) throw new Error(`diff privacy gate rejected ${unsafe.length} added line(s)`)
}

function scanCommittedDiff() {
  const diff = run('git', ['diff', '--no-ext-diff', '--unified=0', `${functionalBase}..HEAD`], { cwd: repoRoot, emit: false, id: 'diff-privacy' })
  const added = diff.output.split('\n').filter((line) => line.startsWith('+') && !line.startsWith('+++'))
  assertDiffAddedLinesPrivate(added)
  return { result: 'PASS', scannedAddedLines: added.length }
}

async function scanArtifactPackage(directory) {
  const files = readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
    .map((entry) => resolve(directory, entry.name))
  if (!files.length) throw new Error('artifact package privacy gate found no JSON evidence')
  for (const file of files) await assertGateArtifactPrivacy(JSON.parse(readFileSync(file, 'utf8')))
  return files.length
}

async function main() {
  const profileArg = process.argv.find((arg) => arg.startsWith('--profile='))?.split('=')[1]
    ?? process.argv[process.argv.indexOf('--profile') + 1]
  const profile = profileArg === 'ci' ? 'ci' : 'local'
  assertCleanCheckout()
  const governance = await loadGateGovernance()
  const gateStartedAt = performance.now()
  const syntheticStartedAt = performance.now()
  const workload = executeSyntheticWorkload(createSyntheticWorkload(governance.volumes))
  const syntheticDurationMs = Math.round(performance.now() - syntheticStartedAt)
  if (syntheticDurationMs > governance.budgets.syntheticWorkloadMs) throw new Error(`synthetic workload exceeded approved budget (${syntheticDurationMs}ms)`)
  if (JSON.stringify(workload.counts) !== JSON.stringify(governance.volumes)) throw new Error('synthetic workload volume equality gate failed')

  const commands = []
  for (const definition of REQUIRED_GATE_COMMANDS.filter(({ profiles }) => profiles.includes(profile))) {
    const raw = definition.internal === 'retention-round-trip'
      ? runRetentionRoundTrip()
      : run(definition.command, definition.args, { id: definition.id })
    const derived = definition.internal ? {} : deriveCommandMetrics(definition.id, raw)
    const metrics = { durationMs: raw.durationMs, outputBytes: raw.outputBytes, ...derived, resultCount: raw.resultCount ?? derived.resultCount, workUnits: raw.workUnits ?? derived.workUnits }
    enforceBoundary(definition.id, metrics, governance)
    commands.push({ id: definition.id, status: 'PASS', ...metrics })
  }
  const totalDurationMs = Math.round(performance.now() - gateStartedAt)
  if (totalDurationMs > governance.budgets.gateTotalMs) throw new Error(`runtime gate exceeded approved total budget (${totalDurationMs}ms)`)

  const functionalHead = currentGitValue(['rev-parse', 'HEAD'])
  const functionalTree = currentGitValue(['rev-parse', 'HEAD^{tree}'])
  const governanceHash = sha256(Object.values(governance.contractSources))
  const commandManifestHash = sha256([
    JSON.stringify(REQUIRED_GATE_COMMANDS.map(({ id, command, args, internal, profiles }) => ({ id, command, args, internal, profiles }))),
    JSON.stringify(governance.boundaries),
  ])
  const diffPrivacy = scanCommittedDiff()
  const artifact = {
    schemaVersion: 2,
    storyId: '18.W3.1',
    result: 'PASS',
    profile,
    functionalHead,
    functionalTree,
    governanceHash,
    commandManifestHash,
    branch: currentGitValue(['branch', '--show-current']),
    governance: {
      canonicalRef: governance.canonicalRef,
      volumes: governance.volumes,
      budgets: governance.budgets,
      security: governance.security,
      boundaries: governance.boundaries,
    },
    synthetic: { ...workload, durationMs: syntheticDurationMs },
    commands,
    totalDurationMs,
    diffPrivacy,
    evidence: evidencePath,
    payloadsRecorded: false,
    deploymentPerformed: false,
    realDataUsed: false,
  }
  await assertGateArtifactPrivacy(artifact)

  if (process.env.RUNTIME_GATE_WRITE_EVIDENCE !== '0') {
    const output = resolve(appRoot, evidencePath)
    mkdirSync(dirname(output), { recursive: true })
    writeFileSync(output, `${JSON.stringify(artifact, null, 2)}\n`)
    await scanArtifactPackage(dirname(output))
    run('npm', ['run', 'evidence:privacy', '--', evidencePath], { id: 'final-evidence-privacy' })
  }
  process.stdout.write(`Runtime gate PASS (${profile}): ${totalDurationMs}ms, ${commands.length} command(s).\n`)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((error) => {
    process.stderr.write(`Runtime gate FAIL: ${error instanceof Error ? error.message : 'unknown error'}\n`)
    process.exitCode = 1
  })
}
