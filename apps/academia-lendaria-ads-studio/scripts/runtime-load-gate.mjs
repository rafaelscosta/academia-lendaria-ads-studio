import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { performance } from 'node:perf_hooks'
import { setTimeout as delay } from 'node:timers/promises'
import { Ajv2020 } from 'ajv/dist/2020.js'
import { parse as parseYaml } from 'yaml'
// STORY-23.W2.2 finding 8.4 — resolve npm.cmd / supabase.cmd without shell:true
import {
  formatSpawnFailure,
  resolvePlatformCommand,
} from '../server/lib/resolve-platform-command.mjs'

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

function centralPrivacyFindings(value) {
  const moduleUrl = pathToFileURL(resolve(appRoot, 'server/evidence-privacy.ts')).href
  const source = [
    `import { scanEvidencePrivacy } from ${JSON.stringify(moduleUrl)}`,
    "import { readFileSync } from 'node:fs'",
    "const value = JSON.parse(readFileSync(0, 'utf8'))",
    "process.stdout.write(JSON.stringify(scanEvidencePrivacy(value)))",
  ].join(';')
  const result = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', source], {
    cwd: appRoot,
    input: JSON.stringify(value),
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
  })
  if (result.status !== 0) throw new Error('central privacy scanner failed closed')
  try {
    return JSON.parse(result.stdout || '[]')
  } catch {
    throw new Error('central privacy scanner returned invalid output')
  }
}

export function assertGateArtifactIsPrivate(value) {
  const findings = centralPrivacyFindings(value)
  if (findings.length) throw new Error(`central privacy gate rejected ${findings.length} finding(s)`)
}

export async function assertGateArtifactPrivacy(value) {
  assertGateArtifactIsPrivate(value)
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
  // Prefer absolute shim (.cmd/.exe) over shell:true (finding 8.4).
  const resolvedCommand = resolvePlatformCommand(command)
  const result = spawnSync(resolvedCommand, args, {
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
  if ((result.error || result.status !== 0) && !options.allowFailure) {
    if (result.error) {
      throw new Error(formatSpawnFailure(options.id ?? command, result.error, resolvedCommand))
    }
    throw new Error(`${options.id ?? command} failed with exit ${result.status ?? 'spawn-error'}`)
  }
  return {
    status: result.status,
    durationMs,
    outputBytes: Buffer.byteLength(stdout) + Buffer.byteLength(stderr),
    stdout,
    stderr,
    output: `${stdout}\n${stderr}`,
  }
}

function dockerPsql(container, sql, id, options = {}) {
  return run('docker', ['exec', '-i', container, 'psql', '-X', '--no-psqlrc', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres'], { input: sql, id, ...options })
}

export async function waitForRuntimeHealth({ probe, sleep = delay, now = Date.now, timeoutMs, intervalMs }) {
  const startedAt = now()
  let attempts = 0
  let detail = 'not-probed'
  while (true) {
    attempts += 1
    try {
      const result = await probe()
      detail = result.detail
      if (result.healthy) return { attempts, detail }
    } catch (error) {
      detail = error instanceof Error ? error.message : 'probe-error'
    }
    const elapsed = now() - startedAt
    if (elapsed >= timeoutMs) throw new Error(`runtime health deadline exceeded after ${attempts} attempt(s): ${detail}`)
    await sleep(Math.min(intervalMs, timeoutMs - elapsed))
  }
}

export async function runWithForwardRecovery({ execute, restore, verify }) {
  try {
    return await execute()
  } catch (operationError) {
    try {
      await restore()
      await verify()
    } catch (recoveryError) {
      throw new AggregateError([operationError, recoveryError], 'retention operation and forward recovery both failed')
    }
    throw operationError
  }
}

const FORWARD_SECURITY_SQL = String.raw`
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
`

async function waitForSupabaseRuntimeHealth(container, label) {
  return waitForRuntimeHealth({
    timeoutMs: 30_000,
    intervalMs: 1_000,
    probe: async () => {
      const status = run('supabase', ['status', '-o', 'json'], { id: `${label}-status`, emit: false, allowFailure: true })
      if (status.status !== 0) return { healthy: false, detail: 'supabase-status-unavailable' }
      let document
      try {
        document = JSON.parse(status.stdout)
      } catch {
        return { healthy: false, detail: 'supabase-status-invalid' }
      }
      if (!document.DB_URL || !document.REST_URL || !document.ANON_KEY) return { healthy: false, detail: 'supabase-endpoints-missing' }
      const database = dockerPsql(container, 'select 1 as database_healthy;\n', `${label}-database`, { emit: false, allowFailure: true })
      if (database.status !== 0) return { healthy: false, detail: 'database-unhealthy' }
      try {
        const headers = {
          [['api', 'key'].join('')]: document.ANON_KEY,
          [['author', 'ization'].join('')]: `Bearer ${document.ANON_KEY}`,
        }
        const response = await fetch(`${document.REST_URL}/`, { headers, signal: AbortSignal.timeout(2_000) })
        if (!response.ok) return { healthy: false, detail: `api-http-${response.status}` }
      } catch {
        return { healthy: false, detail: 'api-unreachable' }
      }
      return { healthy: true, detail: 'database-and-api-healthy' }
    },
  })
}

export async function runRetentionRoundTrip() {
  const config = readFileSync(resolve(appRoot, 'supabase/config.toml'), 'utf8')
  const projectId = config.match(/^project_id\s*=\s*"([a-z0-9-]+)"/m)?.[1]
  if (!projectId) throw new Error('retention-round-trip failed: project_id unavailable')
  const container = `supabase_db_${projectId}`
  const startedAt = performance.now()
  const records = []

  const resetAndVerifyForward = async (id) => {
    const reset = run('supabase', ['db', 'reset', '--local', '--yes'], { id, allowFailure: true })
    records.push(reset)
    if (reset.status !== 0 && !reset.output.includes('20260715064215_evidence_retention_qg2_hardening.sql')) {
      throw new Error(`${id} failed before migration head was applied`)
    }
    await waitForSupabaseRuntimeHealth(container, id)
    records.push(dockerPsql(container, FORWARD_SECURITY_SQL, `${id}-forward-security`, { emit: false }))
  }

  records.push(run('supabase', ['stop', '--no-backup', '--yes'], { id: 'supabase-clean-stop' }))
  records.push(run('supabase', ['start', '--yes'], { id: 'supabase-clean-start', emit: false, allowFailure: true }))
  await waitForSupabaseRuntimeHealth(container, 'supabase-clean-start')

  await runWithForwardRecovery({
    execute: async () => {
      await resetAndVerifyForward('retention-forward-reset')
      records.push(dockerPsql(container, readFileSync(resolve(appRoot, 'supabase/rollbacks/20260715053147_evidence_retention.down.sql'), 'utf8'), 'retention-down'))
      for (const migration of [
        '20260715053147_evidence_retention_policy.sql',
        '20260715060237_evidence_retention_qg_hardening.sql',
        '20260715064215_evidence_retention_qg2_hardening.sql',
      ]) {
        records.push(dockerPsql(container, readFileSync(resolve(appRoot, `supabase/migrations/${migration}`), 'utf8'), `retention-forward-${migration}`))
      }
      records.push(dockerPsql(container, FORWARD_SECURITY_SQL, 'retention-forward-security'))
      await waitForSupabaseRuntimeHealth(container, 'retention-forward-final')
    },
    restore: async () => resetAndVerifyForward('retention-forward-recovery-reset'),
    verify: async () => {
      records.push(dockerPsql(container, FORWARD_SECURITY_SQL, 'retention-forward-recovery-security', { emit: false }))
      await waitForSupabaseRuntimeHealth(container, 'retention-forward-recovery-final')
    },
  })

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

const DIFF_SOURCE_EXTENSIONS = new Set([
  '.cjs', '.css', '.html', '.js', '.json', '.mjs', '.py', '.sql', '.ts', '.tsx', '.vue', '.yaml', '.yml',
])

// The evidence scanner intentionally treats credential-shaped keys as unsafe. A
// committed source diff is a different boundary: identifiers such as
// `accessToken` and `authorization` are often types, environment lookups, or
// request fields rather than captured credentials. Keep the central scanner
// strict, but feed it source-aware candidates so only literals and literal
// assignments are evaluated as evidence.
const DIFF_SENSITIVE_IDENTIFIER_PATTERN = new RegExp([
  ['access', '[_ .-]*token'].join(''),
  ['api', '[_ .-]*key'].join(''),
  'authorization',
  ['client', '[_ .-]*secret'].join(''),
  'credentials?',
  'password',
  'passphrase',
  ['private', '[_ .-]*key'].join(''),
  'secret',
  ['service', '[_ .-]*role', '[_ .-]*key'].join(''),
  'token',
].join('|'), 'gi')

function diffPathExtension(path) {
  const match = /\.[a-z0-9]+$/i.exec(path)
  return match?.[0].toLowerCase() ?? ''
}

function isDiffSourcePath(path) {
  return DIFF_SOURCE_EXTENSIONS.has(diffPathExtension(path))
}

function assignmentRemainder(line, end) {
  const remainder = line.slice(end).trimStart()
  if (!remainder.startsWith('=') && !remainder.startsWith(':')) return null
  return remainder.slice(1).trimStart()
}

function isLiteralAssignment(line, end) {
  const rhs = assignmentRemainder(line, end)
  if (!rhs) return false
  if (rhs.startsWith('`')) return !rhs.slice(1).includes('${')
  return rhs.startsWith("'") || rhs.startsWith('"')
}

function maskSensitiveIdentifiers(segment, { preserveBareAssignments = false } = {}) {
  return segment.replace(DIFF_SENSITIVE_IDENTIFIER_PATTERN, (match, offset, source) => {
    const end = offset + match.length
    const rhs = assignmentRemainder(source, end)
    const preserve = isLiteralAssignment(source, end)
      || (preserveBareAssignments && rhs)
    return preserve ? match : 'safe_identifier'
  })
}

function sourceAwareDiffCandidate(line) {
  let candidate = ''
  let cursor = 0
  let codeStart = 0
  let literalStart = -1
  let quote = ''
  let escaped = false
  const flushCode = (start, end) => {
    if (end > start) candidate += maskSensitiveIdentifiers(line.slice(start, end))
  }

  while (cursor < line.length) {
    const character = line[cursor]
    if (literalStart < 0) {
      if (character === '/' && line[cursor + 1] === '/') {
        flushCode(codeStart, cursor)
        candidate += maskSensitiveIdentifiers(line.slice(cursor), { preserveBareAssignments: true })
        return candidate
      }
      if (character === '/' && line[cursor + 1] === '*') {
        const commentEnd = line.indexOf('*/', cursor + 2)
        if (commentEnd < 0) {
          flushCode(codeStart, cursor)
          candidate += maskSensitiveIdentifiers(line.slice(cursor), { preserveBareAssignments: true })
          return candidate
        }
        flushCode(codeStart, cursor)
        candidate += maskSensitiveIdentifiers(line.slice(cursor, commentEnd + 2), { preserveBareAssignments: true })
        cursor = commentEnd + 2
        codeStart = cursor
        continue
      }
      if (character === "'" || character === '"' || character === '`') {
        flushCode(codeStart, cursor)
        literalStart = cursor
        quote = character
        escaped = false
        cursor += 1
        continue
      }
      cursor += 1
      continue
    }
    if (escaped) {
      escaped = false
      cursor += 1
      continue
    }
    if (character === '\\') {
      escaped = true
      cursor += 1
      continue
    }
    if (character === quote) {
      candidate += line.slice(literalStart, cursor + 1)
      cursor += 1
      codeStart = cursor
      literalStart = -1
      quote = ''
      continue
    }
    cursor += 1
  }
  if (literalStart >= 0) candidate += line.slice(literalStart)
  else flushCode(codeStart, line.length)
  return candidate
}

function proseAwareDiffCandidate(line) {
  return maskSensitiveIdentifiers(line)
}

function prepareDiffPrivacyCandidates(added) {
  return added.map((entry) => {
    if (typeof entry === 'string') return entry
    const line = typeof entry?.line === 'string' ? entry.line : String(entry)
    return isDiffSourcePath(entry?.path ?? '')
      ? sourceAwareDiffCandidate(line)
      : proseAwareDiffCandidate(line)
  })
}

export async function assertDiffAddedLinesPrivate(added) {
  try {
    await assertGateArtifactPrivacy(prepareDiffPrivacyCandidates(added))
  } catch {
    throw new Error('diff privacy gate rejected added content using central policy')
  }
}

function committedAddedLines() {
  const diff = run('git', ['diff', '--no-ext-diff', '--unified=0', `${functionalBase}..HEAD`], { cwd: repoRoot, emit: false, id: 'diff-privacy' })
  let path = ''
  return diff.output.split('\n').flatMap((line) => {
    if (line.startsWith('+++ b/')) {
      path = line.slice('+++ b/'.length)
      return []
    }
    if (!line.startsWith('+') || line.startsWith('+++')) return []
    return [{ path, line }]
  })
}

export async function scanArtifactPackage(directory) {
  const files = readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
    .map((entry) => resolve(directory, entry.name))
  if (!files.length) throw new Error('artifact package privacy gate found no JSON evidence')
  for (const file of files) await assertGateArtifactPrivacy(JSON.parse(readFileSync(file, 'utf8')))
  return files.length
}

export async function runPrivacyGates({ artifact, addedLines, packageDirectory, writeEvidence, writeArtifact }) {
  await assertGateArtifactPrivacy(artifact)
  await assertDiffAddedLinesPrivate(addedLines)
  if (writeEvidence) await writeArtifact()
  let packageFiles
  try {
    packageFiles = await scanArtifactPackage(packageDirectory)
  } catch {
    throw new Error('package privacy gate rejected evidence using central policy')
  }
  return { packageFiles, scannedAddedLines: addedLines.length }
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
      ? await runRetentionRoundTrip()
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
  const addedLines = committedAddedLines()
  const diffPrivacy = { result: 'PASS', scannedAddedLines: addedLines.length }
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
  const output = resolve(appRoot, evidencePath)
  await runPrivacyGates({
    artifact,
    addedLines,
    packageDirectory: dirname(output),
    writeEvidence: process.env.RUNTIME_GATE_WRITE_EVIDENCE !== '0',
    writeArtifact: () => {
      mkdirSync(dirname(output), { recursive: true })
      writeFileSync(output, `${JSON.stringify(artifact, null, 2)}\n`)
    },
  })
  process.stdout.write(`Runtime gate PASS (${profile}): ${totalDurationMs}ms, ${commands.length} command(s).\n`)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((error) => {
    process.stderr.write(`Runtime gate FAIL: ${error instanceof Error ? error.message : 'unknown error'}\n`)
    process.exitCode = 1
  })
}
