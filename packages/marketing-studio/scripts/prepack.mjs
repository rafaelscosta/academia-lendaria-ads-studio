import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const execFileAsync = promisify(execFile)
const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const repoRoot = resolve(packageRoot, '../..')
const appRoot = resolve(repoRoot, 'apps/academia-lendaria-ads-studio')
const runtimeRoot = resolve(packageRoot, 'runtime')
const packageManifestPath = resolve(packageRoot, 'package.json')

const packageManifest = JSON.parse(await readFile(packageManifestPath, 'utf8'))

async function run(command, args, cwd, env = process.env) {
  try {
    await execFileAsync(command, args, {
      cwd,
      env,
      stdio: 'inherit',
      maxBuffer: 16 * 1024 * 1024,
    })
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    throw new Error(`Falha ao preparar o runtime (${command} ${args.join(' ')}): ${detail}`)
  }
}

async function copyTree(source, destination, options = {}) {
  const { include = () => true, transform = null } = options
  await mkdir(destination, { recursive: true })
  const entries = (await readdir(source, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))
  for (const entry of entries) {
    const sourcePath = join(source, entry.name)
    const relativePath = entry.name
    if (!include(relativePath, entry)) continue
    const destinationPath = join(destination, entry.name)
    if (entry.isDirectory()) await copyTree(sourcePath, destinationPath, options)
    else if (transform) await transform(sourcePath, destinationPath, relativePath)
    else await cp(sourcePath, destinationPath)
  }
}

function includeRuntimeFile(name, entry) {
  if (entry.isDirectory()) return !['node_modules', '.git'].includes(name)
  return !name.endsWith('.map') && !name.endsWith('.test.js') && !name.endsWith('.test.mjs')
}

function includeSourceModule(name, entry) {
  if (entry.isDirectory()) return !['node_modules', '__tests__'].includes(name)
  return name.endsWith('.mjs') && !name.includes('.test.')
}

async function sha256(path) {
  const hash = createHash('sha256')
  hash.update(await readFile(path))
  return hash.digest('hex')
}

async function collectFiles(root, prefix = '') {
  const output = []
  const entries = (await readdir(root, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))
  for (const entry of entries) {
    const path = prefix ? `${prefix}/${entry.name}` : entry.name
    const absolute = resolve(root, entry.name)
    if (entry.isDirectory()) output.push(...await collectFiles(absolute, path))
    else {
      const metadata = await stat(absolute)
      output.push({ path, bytes: metadata.size, sha256: await sha256(absolute) })
    }
  }
  return output
}

async function copySelectedContracts() {
  const destinations = [
    ['data/contracts/public-skill-catalog.1.0.0.json', 'data/contracts/public-skill-catalog.1.0.0.json'],
    ['data/contracts/public-skill-unlock-rules.0.1.0.json', 'data/contracts/public-skill-unlock-rules.0.1.0.json'],
    ['data/contracts/project-brief.v1.schema.json', 'data/contracts/project-brief.v1.schema.json'],
    ['data/contracts/campaign-plan.v1.schema.json', 'data/contracts/campaign-plan.v1.schema.json'],
    ['data/contracts/campaign-readiness.v1.schema.json', 'data/contracts/campaign-readiness.v1.schema.json'],
    ['data/contracts/weekly-panel.v1.schema.json', 'data/contracts/weekly-panel.v1.schema.json'],
    ['data/contracts/skill-catalog.schema.json', 'data/contracts/skill-catalog.schema.json'],
    ['apps/academia-lendaria-ads-studio/data/contracts/artifact-write.v1.schema.json', 'data/contracts/artifact-write.v1.schema.json'],
    ['packages/marketing-studio/src/public-runtime-config.schema.json', 'data/contracts/public-runtime-config.v1.schema.json'],
  ]
  for (const [sourceRelative, destinationRelative] of destinations) {
    const source = resolve(repoRoot, sourceRelative)
    const destination = resolve(runtimeRoot, destinationRelative)
    await mkdir(dirname(destination), { recursive: true })
    await cp(source, destination)
  }
  const appData = resolve(appRoot, 'data')
  await copyTree(appData, resolve(runtimeRoot, 'server/data'), { include: includeRuntimeFile })
}

async function writeBffEntrypoint() {
  const entry = `#!/usr/bin/env node
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { startServer } from './server/start.js'

const runtimeRoot = resolve(fileURLToPath(new URL('..', import.meta.url)))
// The installed runtime is the asset/contract root. A project-owned data root
// can be supplied by W2.2 via MARKETING_STUDIO_PROJECT_ROOT.
process.env.MARKETING_STUDIO_RUNTIME_ROOT ??= runtimeRoot
process.env.COHORT_REPO_ROOT ??= runtimeRoot
process.env.MARKETING_STUDIO_PROJECT_ROOT ??= process.cwd()
await startServer()
`
  const path = resolve(runtimeRoot, 'server/start.mjs')
  await writeFile(path, entry, { encoding: 'utf8', mode: 0o755 })
}

await rm(runtimeRoot, { recursive: true, force: true })
await mkdir(runtimeRoot, { recursive: true })

// Build with empty public values. The student's anon key is injected at
// runtime through marketing-studio-config.js; no .env value is copied here.
const buildEnv = {
  ...process.env,
  VITE_SUPABASE_URL: '',
  VITE_SUPABASE_ANON_KEY: '',
  LOCAL_SKILL_RUNNER_TOKEN: '',
  APIFY_API_TOKEN: '',
  OPENAI_API_KEY: '',
  CODEX_API_KEY: '',
}
await run('npm', ['run', 'build'], appRoot, buildEnv)
await run('npm', ['run', 'build:server'], appRoot, buildEnv)

await copyTree(resolve(appRoot, 'dist'), resolve(runtimeRoot, 'frontend'), {
  include: (name, entry) => includeRuntimeFile(name, entry) && name !== 'server',
})
await copyTree(resolve(appRoot, 'dist/server'), resolve(runtimeRoot, 'server'), { include: includeRuntimeFile })
await copyTree(resolve(appRoot, 'server'), resolve(runtimeRoot, 'server/server'), { include: includeSourceModule })
await copySelectedContracts()
await cp(resolve(packageRoot, 'src/frontend-server.mjs'), resolve(runtimeRoot, 'frontend-server.mjs'))
await writeBffEntrypoint()

const manifest = {
  schemaVersion: 'marketing-studio-runtime-v1',
  package: packageManifest.name,
  version: packageManifest.version,
  node: packageManifest.engines?.node ?? '>=22 <23',
  frontend: {
    root: 'frontend',
    entry: 'frontend/index.html',
    publicConfigScript: 'frontend/marketing-studio-config.js',
  },
  bff: {
    entry: 'server/start.mjs',
    compiledEntry: 'server/server/start.js',
    defaultHost: '127.0.0.1',
    defaultPort: 3002,
  },
  contracts: {
    root: 'data/contracts',
    runtimeGovernance: 'server/data/runtime-governance.yaml',
    publicConfigSchema: 'data/contracts/public-runtime-config.v1.schema.json',
  },
  assets: await collectFiles(runtimeRoot),
}
await writeFile(resolve(runtimeRoot, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')

await run(process.execPath, [resolve(packageRoot, 'scripts/pack-scan.mjs'), runtimeRoot], packageRoot)
console.log(`Runtime bundle ready: ${relative(packageRoot, runtimeRoot)} (${manifest.assets.length} files).`)
