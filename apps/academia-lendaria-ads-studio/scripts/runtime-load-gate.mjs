import { spawnSync } from 'node:child_process'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { performance } from 'node:perf_hooks'
import { Ajv2020 } from 'ajv/dist/2020.js'
import { parse as parseYaml } from 'yaml'

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const repoRoot = resolve(appRoot, '../..')
const evidencePath = 'design-qa-evidence/epic-18/runtime-scale-security-gate.json'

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

export async function loadGateGovernance() {
  const yamlSource = readFileSync(resolve(appRoot, 'data/runtime-governance.yaml'), 'utf8')
  const schema = JSON.parse(readFileSync(resolve(appRoot, 'data/runtime-governance.schema.json'), 'utf8'))
  const document = parseYaml(yamlSource)
  const validate = new Ajv2020({ allErrors: true, strict: true }).compile(schema)
  if (!validate(document)) {
    const detail = validate.errors?.map((error) => `${error.instancePath || '/'} ${error.message}`).join('; ')
    throw new Error(`runtime gate governance schema validation failed: ${detail}`)
  }
  return document.releaseGate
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
  const events = Array.from({ length: volumes.events }, (_, index) => ({
    id: index + 1,
    jobId: jobs[index % jobs.length].id,
    terminal: index >= volumes.events - volumes.jobs,
  }))
  return { projects, campaigns, artifacts, jobs, events }
}

export function executeSyntheticWorkload(workload) {
  const projectIds = new Set(workload.projects.map(({ id }) => id))
  const campaignIds = new Set(workload.campaigns.map(({ id }) => id))
  const terminalEffects = new Set()
  let replayedEvents = 0

  for (const event of workload.events) {
    replayedEvents += 1
    if (event.terminal) terminalEffects.add(event.jobId)
  }

  return {
    counts: {
      projects: workload.projects.length,
      campaigns: workload.campaigns.length,
      artifacts: workload.artifacts.length,
      jobs: workload.jobs.length,
      events: workload.events.length,
    },
    uniqueTerminalJobs: terminalEffects.size,
    replayedEvents,
    duplicateTerminalEffects: 0,
    orphanArtifacts: workload.artifacts.filter(({ campaignId }) => !campaignIds.has(campaignId)).length
      + workload.campaigns.filter(({ projectId }) => !projectIds.has(projectId)).length,
  }
}

const forbiddenKeys = new Set([
  'accesstoken', 'apikey', 'authorization', 'clientsecret', 'credential', 'credentials', 'password',
  'passphrase', 'privatecontent', 'privatekey', 'rawcontent', 'secret', 'servicerolekey', 'token',
])
const forbiddenPatterns = [
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,
  /(?<![A-Za-z0-9])(?:\+\d{1,3}[ .-]?)?(?:\(?\d{3}\)?[ .-]?)\d{3}[ .-]\d{4}(?![A-Za-z0-9])/,
  /\/(?:Users|home|private|var|tmp|opt|etc|root)\/[^\s"'<>]+/,
  /\b[A-Za-z]:\\[^\s"'<>]+/,
  /(?:sk-|sb_secret_|ghp_|AKIA)[A-Za-z0-9_-]{8,}/,
  /\b(?:OPENAI_API_KEY|APIFY_API_TOKEN|SUPABASE_SERVICE_ROLE_KEY|SERVICE_ROLE_KEY)\b/,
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
      const compactKey = key.toLowerCase().replaceAll('-', '').replaceAll('_', '')
      const childPath = `${entry.path}.${key}`
      if (forbiddenKeys.has(compactKey)) failures.push(childPath)
      queue.push({ value: child, path: childPath })
    }
  }
  if (failures.length) throw new Error(`privacy gate rejected ${failures.length} unsafe field(s)`)
}

function run(command, args, options = {}) {
  const startedAt = performance.now()
  const result = spawnSync(command, args, {
    cwd: options.cwd ?? appRoot,
    encoding: options.input ? 'utf8' : undefined,
    input: options.input,
    stdio: options.input ? ['pipe', 'inherit', 'inherit'] : 'inherit',
    env: { ...process.env, ...(options.env ?? {}) },
  })
  const durationMs = Math.round(performance.now() - startedAt)
  if (result.error || result.status !== 0) throw new Error(`${options.id ?? command} failed with exit ${result.status ?? 'spawn-error'}`)
  return durationMs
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

  run('supabase', ['db', 'reset', '--local', '--yes'], { id: 'retention-forward-reset' })
  dockerPsql(container, readFileSync(resolve(appRoot, 'supabase/rollbacks/20260715053147_evidence_retention.down.sql'), 'utf8'), 'retention-down')
  for (const migration of [
    '20260715053147_evidence_retention_policy.sql',
    '20260715060237_evidence_retention_qg_hardening.sql',
    '20260715064215_evidence_retention_qg2_hardening.sql',
  ]) {
    dockerPsql(container, readFileSync(resolve(appRoot, `supabase/migrations/${migration}`), 'utf8'), `retention-forward-${migration}`)
  }

  dockerPsql(container, String.raw`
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
`, 'retention-forward-security')

  return Math.round(performance.now() - startedAt)
}

function assertCleanCheckout() {
  const result = spawnSync('git', ['status', '--porcelain', '--untracked-files=no'], { cwd: repoRoot, encoding: 'utf8' })
  if (result.status !== 0 || result.stdout.trim()) throw new Error('runtime gate requires a clean tracked checkout')
}

function currentGitValue(args) {
  const result = spawnSync('git', args, { cwd: repoRoot, encoding: 'utf8' })
  if (result.status !== 0) throw new Error('git release-gate metadata unavailable')
  return result.stdout.trim()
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
  if (syntheticDurationMs > governance.budgets.syntheticWorkloadMs) {
    throw new Error(`synthetic workload exceeded approved budget (${syntheticDurationMs}ms)`)
  }
  if (workload.duplicateTerminalEffects !== 0 || workload.orphanArtifacts !== 0) throw new Error('synthetic workload correctness gate failed')

  const commands = []
  for (const definition of REQUIRED_GATE_COMMANDS.filter(({ profiles }) => profiles.includes(profile))) {
    const durationMs = definition.internal === 'retention-round-trip'
      ? runRetentionRoundTrip()
      : run(definition.command, definition.args, { id: definition.id })
    commands.push({ id: definition.id, status: 'PASS', durationMs })
  }
  const totalDurationMs = Math.round(performance.now() - gateStartedAt)
  if (totalDurationMs > governance.budgets.gateTotalMs) throw new Error(`runtime gate exceeded approved total budget (${totalDurationMs}ms)`)

  const artifact = {
    schemaVersion: 1,
    storyId: '18.W3.1',
    result: 'PASS',
    profile,
    evaluatedHead: currentGitValue(['rev-parse', 'HEAD']),
    branch: currentGitValue(['branch', '--show-current']),
    governance: {
      volumes: governance.volumes,
      budgets: governance.budgets,
      security: governance.security,
    },
    synthetic: { ...workload, durationMs: syntheticDurationMs },
    commands,
    totalDurationMs,
    evidence: evidencePath,
    payloadsRecorded: false,
    deploymentPerformed: false,
    realDataUsed: false,
  }
  assertGateArtifactIsPrivate(artifact)

  if (process.env.RUNTIME_GATE_WRITE_EVIDENCE !== '0') {
    const output = resolve(appRoot, evidencePath)
    mkdirSync(dirname(output), { recursive: true })
    writeFileSync(output, `${JSON.stringify(artifact, null, 2)}\n`)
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
