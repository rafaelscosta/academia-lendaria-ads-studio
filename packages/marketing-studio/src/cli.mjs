import { access, mkdir, readFile, writeFile, readdir, copyFile } from 'node:fs/promises'
import { constants as fsConstants } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFile, spawn } from 'node:child_process'
import { promisify } from 'node:util'
import net from 'node:net'

const execFileAsync = promisify(execFile)
const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CONFIG_DIR = '.marketing-studio'
const CONFIG_FILE = 'config.json'
const STATE_FILE = 'state.json'
const CONFIG_SCHEMA_VERSION = 1
const PACKAGE_NAME = 'marketing-studio'
const PACKAGE_VERSION = '0.1.0-alpha.2'

function parseArgs(argv) {
  const args = [...argv]
  const command = args[0] && !args[0].startsWith('-') ? args.shift() : 'help'
  const options = { command, projectRoot: process.cwd(), json: false, dryRun: false }
  while (args.length) {
    const arg = args.shift()
    if (arg === '--project') {
      const value = args.shift()
      if (!value) throw new CliError('MISSING_PROJECT', 'Informe um caminho após --project.')
      options.projectRoot = resolve(value)
    } else if (arg === '--json') {
      options.json = true
    } else if (arg === '--dry-run') {
      options.dryRun = true
    } else if (arg === '--web-port' || arg === '--bff-port') {
      const value = Number(args.shift())
      if (!Number.isInteger(value) || value < 1024 || value > 65535) {
        throw new CliError('INVALID_PORT', `A porta informada para ${arg} é inválida.`)
      }
      options[arg === '--web-port' ? 'webPort' : 'bffPort'] = value
    } else if (arg === '--no-browser') {
      options.openBrowser = false
    } else if (arg === '--help' || arg === '-h') {
      options.command = 'help'
    } else {
      throw new CliError('UNKNOWN_OPTION', `Opção desconhecida: ${arg}`)
    }
  }
  if (options.webPort && options.webPort === options.bffPort) {
    throw new CliError('PORT_COLLISION', 'As portas do frontend e do BFF precisam ser diferentes.')
  }
  return options
}

export class CliError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'MarketingStudioCliError'
    this.code = code
  }
}

function configPath(projectRoot) {
  return resolve(projectRoot, CONFIG_DIR, CONFIG_FILE)
}

function statePath(projectRoot) {
  return resolve(projectRoot, CONFIG_DIR, STATE_FILE)
}

function logPath(projectRoot) {
  return resolve(projectRoot, CONFIG_DIR, 'logs', 'runtime.log')
}

async function exists(path) {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

async function readJson(path) {
  try {
    return JSON.parse(await readFile(path, 'utf8'))
  } catch {
    return null
  }
}

function defaultConfig(options = {}) {
  return {
    schemaVersion: CONFIG_SCHEMA_VERSION,
    package: PACKAGE_NAME,
    runtimeVersion: PACKAGE_VERSION,
    projectRoot: '.',
    publicConfig: {
      path: '.marketing-studio/public-config.json',
      schemaVersion: 1,
    },
    ports: {
      web: options.webPort ?? 5177,
      bff: options.bffPort ?? 3002,
    },
  }
}

async function canWrite(path) {
  try {
    await access(path, fsConstants.R_OK | fsConstants.W_OK)
    return true
  } catch {
    return false
  }
}

async function findCommand(command) {
  try {
    const result = await execFileAsync(process.platform === 'win32' ? 'where' : 'which', [command], { timeout: 5000 })
    return result.stdout.trim().split(/\r?\n/)[0] || null
  } catch {
    return null
  }
}

async function portCheck(port, label) {
  if (!Number.isInteger(port)) return { id: `port-${label}`, label: `Porta ${label}`, status: 'degraded', detail: 'Porta não configurada.' }
  return await new Promise((resolve) => {
    const socket = net.createConnection({ host: '127.0.0.1', port })
    const finish = (result) => { socket.destroy(); resolve(result) }
    socket.once('connect', () => finish({ id: `port-${label}`, label: `Porta ${label}`, status: 'blocked', detail: `A porta ${port} já está em uso.`, recovery: `Rode npx marketing-studio stop ou escolha outra porta com --${label === 'web' ? 'web' : 'bff'}-port.` }))
    socket.once('error', () => finish({ id: `port-${label}`, label: `Porta ${label}`, status: 'ready', detail: `A porta ${port} está disponível.` }))
    socket.setTimeout(500, () => finish({ id: `port-${label}`, label: `Porta ${label}`, status: 'degraded', detail: `Não foi possível verificar a porta ${port} a tempo.` }))
  })
}

function nodeCheck(nodeVersion = process.versions.node) {
  const major = Number(String(nodeVersion).split('.')[0])
  if (major === 22) return { id: 'node', label: 'Node.js', status: 'ready', detail: `Node ${nodeVersion} compatível.` }
  return {
    id: 'node',
    label: 'Node.js',
    status: 'blocked',
    detail: `Node ${nodeVersion}; esta versão do Studio exige Node 22.x.`,
    recovery: 'Instale Node 22 LTS e rode o comando novamente.',
  }
}

export async function diagnoseProject({ projectRoot, packageRoot = PACKAGE_ROOT, nodeVersion = process.versions.node }) {
  const checks = [nodeCheck(nodeVersion)]
  const projectExists = await exists(projectRoot)
  checks.push(projectExists
    ? { id: 'project', label: 'Projeto', status: await canWrite(projectRoot) ? 'ready' : 'blocked', detail: await canWrite(projectRoot) ? 'A raiz do projeto pode receber a configuração.' : 'A raiz do projeto não permite escrita.', recovery: 'Escolha uma pasta com permissão de escrita.' }
    : { id: 'project', label: 'Projeto', status: 'blocked', detail: 'A raiz do projeto não existe.', recovery: 'Crie a pasta ou use --project com um caminho existente.' })

  const config = await readJson(configPath(projectRoot))
  checks.push(config?.schemaVersion === CONFIG_SCHEMA_VERSION
    ? { id: 'config', label: 'Configuração', status: 'ready', detail: 'Configuração do projeto válida.' }
    : { id: 'config', label: 'Configuração', status: 'blocked', detail: 'O projeto ainda não foi inicializado.', recovery: 'Rode npx marketing-studio init.' })

  const runtimeManifest = await readJson(resolve(packageRoot, 'runtime/manifest.json'))
  checks.push(runtimeManifest
    ? { id: 'runtime', label: 'Runtime', status: 'ready', detail: `Bundle ${runtimeManifest.version ?? 'desconhecido'} encontrado.` }
    : { id: 'runtime', label: 'Runtime', status: 'blocked', detail: 'O bundle portátil ainda não está instalado neste pacote.', recovery: 'Atualize para uma versão com runtime ou aguarde a story de bundle portátil.' })

  const npmExecutable = await findCommand('npm')
  checks.push(npmExecutable
    ? { id: 'npm', label: 'npm', status: 'ready', detail: 'npm encontrado.' }
    : { id: 'npm', label: 'npm', status: 'blocked', detail: 'npm não foi encontrado no PATH.', recovery: 'Instale Node.js 22 LTS, que inclui npm, e reabra o terminal.' })
  if (config?.ports) {
    checks.push(await portCheck(config.ports.web, 'web'))
    checks.push(await portCheck(config.ports.bff, 'bff'))
  }
  const optional = []
  for (const [id, label, command] of [['supabase', 'Supabase CLI', 'supabase'], ['codex', 'Codex CLI', 'codex'], ['docker', 'Docker', 'docker']]) {
    const executable = await findCommand(command)
    optional.push(executable
      ? { id, label, status: 'ready', detail: `${label} encontrado.` }
      : { id, label, status: 'degraded', detail: `${label} não encontrado; capacidades que dependem dele ficarão indisponíveis.`, recovery: `Instale ${command} quando precisar dessa capacidade.` })
  }
  return { schemaVersion: 1, package: PACKAGE_NAME, projectRoot: '.', checks: [...checks, ...optional] }
}

function hasBlockingCheck(diagnosis) {
  return diagnosis.checks.some((check) => check.status === 'blocked')
}

async function initProject(options) {
  const projectRoot = options.projectRoot
  if (!await exists(projectRoot)) throw new CliError('PROJECT_NOT_FOUND', 'A raiz do projeto não existe.')
  if (options.dryRun) return { initialized: false, dryRun: true, wouldCreate: ['.marketing-studio/config.json', '.marketing-studio/contracts/', '.marketing-studio/logs/', 'projetos/', '.env.example'] }
  await mkdir(resolve(projectRoot, CONFIG_DIR), { recursive: true })
  await mkdir(resolve(projectRoot, 'projetos'), { recursive: true })
  await mkdir(resolve(projectRoot, CONFIG_DIR, 'logs'), { recursive: true })
  await mkdir(resolve(projectRoot, CONFIG_DIR, 'contracts'), { recursive: true })
  const path = configPath(projectRoot)
  const existing = await readJson(path)
  if (!existing) {
    await writeFile(path, `${JSON.stringify(defaultConfig(options), null, 2)}\n`, { flag: 'wx' })
  }
  const gitignore = resolve(projectRoot, CONFIG_DIR, '.gitignore')
  if (!await exists(gitignore)) {
    await writeFile(gitignore, 'state.json\nlogs/\n', { flag: 'wx' })
  }
  const envExample = resolve(projectRoot, '.env.example')
  if (!await exists(envExample)) await writeFile(envExample, '# Valores públicos usados pelo Marketing Studio\nVITE_SUPABASE_URL=\nVITE_SUPABASE_ANON_KEY=\nVITE_BFF_URL=http://127.0.0.1:3002\n', { flag: 'wx' })
  const contractRoot = resolve(PACKAGE_ROOT, 'runtime/data/contracts')
  const copied = []
  if (await exists(contractRoot)) {
    for (const entry of (await readdir(contractRoot)).sort()) {
      if (!entry.endsWith('.json')) continue
      const source = resolve(contractRoot, entry)
      const destination = resolve(projectRoot, CONFIG_DIR, 'contracts', entry)
      if (!await exists(destination)) { await copyFile(source, destination); copied.push(entry) }
    }
  }
  const bootstrap = { schemaVersion: 1, package: PACKAGE_NAME, runtimeVersion: PACKAGE_VERSION, contracts: copied, createdAt: new Date().toISOString() }
  await writeFile(resolve(projectRoot, CONFIG_DIR, 'bootstrap.json'), `${JSON.stringify(bootstrap, null, 2)}\n`, { flag: 'wx' }).catch(() => undefined)
  return { initialized: true, created: !existing, configPath: `${CONFIG_DIR}/${CONFIG_FILE}`, projectsPath: 'projetos/', envExample: '.env.example', contractsCopied: copied }
}

async function readStatus(projectRoot) {
  const state = await readJson(statePath(projectRoot))
  if (!state) return { state: 'stopped', running: false, reason: 'Nenhum processo do Studio está registrado.' }
  const pids = [state.processes?.bff?.pid, state.processes?.web?.pid].filter(Boolean)
  const alive = pids.some((pid) => { try { process.kill(pid, 0); return true } catch { return false } })
  if (state.state === 'running' && !alive) {
    return { state: 'stopped', running: false, reason: 'Os processos registrados não estão mais ativos.', ports: state.ports }
  }
  return { state: alive ? 'running' : 'stopped', running: alive, pid: state.pid, processes: state.processes, ports: state.ports }
}

async function startProject(options) {
  const diagnosis = await diagnoseProject({ projectRoot: options.projectRoot })
  if (hasBlockingCheck(diagnosis)) {
    throw new CliError('START_BLOCKED', 'O runtime ainda não pode iniciar; rode doctor para ver os bloqueios.')
  }
  const current = await readStatus(options.projectRoot)
  if (current.running) return { ...current, started: false, reason: 'O Studio já está em execução.' }
  const config = await readJson(configPath(options.projectRoot)) ?? defaultConfig(options)
  const webPort = options.webPort ?? config.ports?.web ?? 5177
  const bffPort = options.bffPort ?? config.ports?.bff ?? 3002
  if (webPort === bffPort) throw new CliError('PORT_COLLISION', 'As portas do frontend e do BFF precisam ser diferentes.')
  const runtimeRoot = resolve(PACKAGE_ROOT, 'runtime')
  const manifest = await readJson(resolve(runtimeRoot, 'manifest.json'))
  if (!manifest) throw new CliError('RUNTIME_NOT_INSTALLED', 'O bundle portátil não está disponível neste pacote.')
  await mkdir(resolve(options.projectRoot, CONFIG_DIR, 'logs'), { recursive: true })
  const log = await import('node:fs').then(({ createWriteStream }) => createWriteStream(logPath(options.projectRoot), { flags: 'a', mode: 0o600 }))
  const env = { ...process.env, MARKETING_STUDIO_RUNTIME_ROOT: runtimeRoot, MARKETING_STUDIO_PROJECT_ROOT: options.projectRoot, COHORT_REPO_ROOT: runtimeRoot, PORT: String(bffPort), HOST: '127.0.0.1', MARKETING_STUDIO_PUBLIC_CONFIG_PATH: resolve(options.projectRoot, CONFIG_DIR, 'public-config.json') }
  const bff = spawn(process.execPath, [resolve(runtimeRoot, manifest.bff.entry)], { cwd: options.projectRoot, env, stdio: ['ignore', log, log], detached: false })
  const web = spawn(process.execPath, [resolve(runtimeRoot, 'frontend-server.mjs'), String(webPort)], { cwd: options.projectRoot, env: { ...env, MARKETING_STUDIO_FRONTEND_ROOT: resolve(runtimeRoot, 'frontend') }, stdio: ['ignore', log, log], detached: false })
  const state = { schemaVersion: 1, state: 'running', startedAt: new Date().toISOString(), ports: { web: webPort, bff: bffPort }, processes: { bff: { pid: bff.pid }, web: { pid: web.pid } } }
  await writeFile(statePath(options.projectRoot), `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600 })
  for (const child of [bff, web]) child.once('error', () => undefined)
  return { state: 'running', running: true, ports: state.ports, processes: state.processes, started: true }
}

async function stopProject(options) {
  const state = await readJson(statePath(options.projectRoot))
  if (!state) return { state: 'stopped', running: false, stopped: true, reason: 'Nenhum processo do Studio está registrado.' }
  const stopped = []
  for (const [name, entry] of Object.entries(state.processes ?? {})) {
    if (!entry?.pid) continue
    try { process.kill(entry.pid, 'SIGTERM'); stopped.push(name) } catch { /* processo já encerrou */ }
  }
  await writeFile(statePath(options.projectRoot), `${JSON.stringify({ ...state, state: 'stopped', stoppedAt: new Date().toISOString(), processes: {} }, null, 2)}\n`, { mode: 0o600 })
  return { state: 'stopped', running: false, stopped: true, processes: stopped }
}

function help() {
  return [
    'Marketing Studio CLI',
    '',
    'Comandos:',
    '  init       inicializa a configuração do projeto',
    '  doctor     diagnostica o ambiente sem iniciar serviços',
    '  status     mostra o estado atual',
    '  start      inicia o runtime quando o bundle estiver disponível',
    '  stop       encerra o runtime pertencente ao projeto',
    '',
    'Opções: --project <path>  --json  --dry-run  --web-port <port>  --bff-port <port>',
  ].join('\n')
}

function render(data, json) {
  if (json) return JSON.stringify(data, null, 2)
  if (typeof data === 'string') return data
  if (data.checks) {
    const prefix = { ready: '[OK]', degraded: '[ATENÇÃO]', blocked: '[BLOQUEIO]' }
    return data.checks.map((check) => `${prefix[check.status]} ${check.label}: ${check.detail}${check.recovery ? ` Recuperação: ${check.recovery}` : ''}`).join('\n')
  }
  return JSON.stringify(data, null, 2)
}

export async function runCli(argv, dependencies = {}) {
  try {
    const options = parseArgs(argv)
    if (options.command === 'help') return { exitCode: 0, output: help() }
    if (options.command === 'init') return { exitCode: 0, output: render(await initProject(options), options.json) }
    if (options.command === 'doctor') {
      const diagnosis = await diagnoseProject({ projectRoot: options.projectRoot, packageRoot: dependencies.packageRoot ?? PACKAGE_ROOT, nodeVersion: dependencies.nodeVersion })
      return { exitCode: hasBlockingCheck(diagnosis) ? 1 : 0, output: render(diagnosis, options.json), data: diagnosis }
    }
    if (options.command === 'status') return { exitCode: 0, output: render(await readStatus(options.projectRoot), options.json) }
    if (options.command === 'start') return { exitCode: 0, output: render(await startProject(options), options.json) }
    if (options.command === 'stop') return { exitCode: 0, output: render(await stopProject(options), options.json) }
    throw new CliError('UNKNOWN_COMMAND', `Comando desconhecido: ${options.command}`)
  } catch (error) {
    const message = error instanceof CliError ? `[${error.code}] ${error.message}` : '[UNEXPECTED] Falha inesperada no Marketing Studio.'
    return { exitCode: 1, error: message, data: error }
  }
}

export const packageRoot = PACKAGE_ROOT
