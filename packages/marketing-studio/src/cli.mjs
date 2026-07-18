import { access, mkdir, readFile, writeFile, readdir, copyFile } from 'node:fs/promises'
import { closeSync, openSync } from 'node:fs'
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

function versionLabel(value) {
  const match = String(value ?? '').match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?/)
  return match ? [match[1], match[2] ?? '0', match[3] ?? '0'].join('.') : 'desconhecida'
}

function blockedCheck({ id, label, detail, cause = detail, recovery, nextCommand, required = true }) {
  return { id, label, status: 'blocked', required, detail, cause, recovery, nextCommand }
}

function optionalCheck({ id, label, detail, recovery, nextCommand }) {
  return { id, label, status: 'degraded', required: false, detail, recovery, nextCommand }
}

function redactSecrets(value) {
  if (typeof value !== 'string') return value
  return value
    .replace(/((?:api[_-]?key|token|secret|password|anon[_-]?key)\s*[:=]\s*)([^\s,;]+)/gi, '$1[REDACTED]')
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, '$1[REDACTED]')
    .replace(/sk-[A-Za-z0-9_-]+/g, '[REDACTED]')
}

function redactCheck(check) {
  return Object.fromEntries(Object.entries(check).map(([key, value]) => [key, redactSecrets(value)]))
}

export function nodeCheck(nodeVersion = process.versions.node) {
  const major = Number(String(nodeVersion).split('.')[0])
  const safeVersion = versionLabel(nodeVersion)
  if (major === 22) return { id: 'node', label: 'Node.js', status: 'ready', required: true, detail: `Node ${safeVersion} compatível.` }
  return {
    id: 'node',
    label: 'Node.js',
    status: 'blocked',
    required: true,
    detail: `Node ${safeVersion}; esta versão do Studio exige Node 22.x.`,
    cause: `O processo está usando Node ${safeVersion}, fora da faixa 22.x.`,
    recovery: 'Instale Node 22 LTS e rode o comando novamente.',
    nextCommand: 'nvm install 22 && nvm use 22',
  }
}

async function portAvailable(port, host = '127.0.0.1') {
  return await new Promise((resolveAvailability) => {
    let settled = false
    const finish = (available) => {
      if (settled) return
      settled = true
      socket.destroy()
      resolveAvailability(available)
    }
    const socket = net.createConnection({ host, port })
    socket.once('connect', () => finish(false))
    socket.once('error', (error) => finish(error?.code !== 'ETIMEDOUT'))
    socket.setTimeout(500, () => finish(false))
  })
}

async function runCommand(command, args = []) {
  try {
    const result = await execFileAsync(command, args, { timeout: 5000, windowsHide: true })
    return { ok: true, output: String(result.stdout ?? '') }
  } catch {
    // Não expor stderr/stdout: o comando pode ecoar tokens ou URLs privadas.
    return { ok: false, output: '' }
  }
}

async function commandCheck({ id, label, command, args = ['--version'], required = false, find, execute, missingRecovery, failedRecovery, missingNextCommand, failedNextCommand }) {
  const executable = await find(command)
  if (!executable) {
    if (required) return blockedCheck({ id, label, detail: `${label} não foi encontrado no PATH.`, cause: `${command} não está instalado ou não está disponível no PATH.`, recovery: missingRecovery, nextCommand: missingNextCommand })
    return optionalCheck({ id, label, detail: `${label} não encontrado; a capacidade opcional ficará indisponível.`, recovery: missingRecovery, nextCommand: missingNextCommand })
  }
  const probe = await execute(executable, args)
  if (probe?.ok !== false) return { id, label, status: 'ready', required, detail: `${label} encontrado e respondeu ao diagnóstico.` }
  if (required) return blockedCheck({ id, label, detail: `${label} foi encontrado, mas não respondeu ao diagnóstico.`, cause: `${command} retornou erro ao consultar a versão.`, recovery: failedRecovery, nextCommand: failedNextCommand })
  return optionalCheck({ id, label, detail: `${label} foi encontrado, mas não está operacional.`, recovery: failedRecovery, nextCommand: failedNextCommand })
}

async function checkPort({ id, label, port, available }) {
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    return blockedCheck({ id, label, detail: `A porta configurada (${String(port)}) é inválida.`, cause: 'Portas do Studio precisam ser números entre 1024 e 65535.', recovery: 'Escolha portas livres dentro da faixa permitida.', nextCommand: 'npx marketing-studio doctor --web-port 5177 --bff-port 3002' })
  }
  const isAvailable = await available(port)
  if (isAvailable) return { id, label, status: 'ready', required: true, detail: `Porta ${port} disponível em 127.0.0.1.` }
  return blockedCheck({ id, label, detail: `A porta ${port} já está em uso.`, cause: `Outro processo está escutando em 127.0.0.1:${port}.`, recovery: 'Escolha outra porta ou encerre somente o processo que você reconhece.', nextCommand: `npx marketing-studio doctor --web-port ${port === 5177 ? 5178 : 5177} --bff-port ${port === 3002 ? 3003 : 3002}` })
}

export async function diagnoseProject({ projectRoot, packageRoot = PACKAGE_ROOT, nodeVersion = process.versions.node, ports = {}, dependencies = {} }) {
  const find = dependencies.findCommand ?? findCommand
  const execute = dependencies.runCommand ?? runCommand
  const available = dependencies.isPortAvailable ?? portAvailable
  const checks = [nodeCheck(nodeVersion)]
  const projectExists = await exists(projectRoot)
  const projectWritable = projectExists ? await canWrite(projectRoot) : false
  checks.push(projectExists
    ? projectWritable
      ? { id: 'project', label: 'Projeto', status: 'ready', required: true, detail: 'A raiz do projeto pode receber a configuração.' }
      : blockedCheck({ id: 'project', label: 'Projeto', detail: 'A raiz do projeto não permite escrita.', cause: 'O usuário atual não possui permissão de leitura e escrita na raiz do projeto.', recovery: 'Escolha uma pasta com permissão de escrita.', nextCommand: 'npx marketing-studio doctor --project ./meu-projeto' })
    : blockedCheck({ id: 'project', label: 'Projeto', detail: 'A raiz do projeto não existe.', cause: 'O caminho informado para --project não existe.', recovery: 'Crie a pasta ou use --project com um caminho existente.', nextCommand: 'mkdir -p ./meu-projeto && npx marketing-studio doctor --project ./meu-projeto' }))
  checks.push(projectExists && projectWritable
    ? { id: 'permissions', label: 'Permissões', status: 'ready', required: true, detail: 'O processo pode ler e escrever na raiz sem criar arquivos durante o diagnóstico.' }
    : blockedCheck({ id: 'permissions', label: 'Permissões', detail: 'Não há permissão suficiente para operar o projeto.', cause: projectExists ? 'A raiz do projeto não permite leitura e escrita para o usuário atual.' : 'A raiz do projeto não está disponível para validação.', recovery: 'Escolha uma pasta acessível pelo usuário atual.', nextCommand: 'npx marketing-studio doctor --project ./meu-projeto' }))

  checks.push(await commandCheck({
    id: 'npm', label: 'npm', command: 'npm', required: true, find, execute,
    missingRecovery: 'Instale Node 22 LTS, que inclui npm.', failedRecovery: 'Reinstale Node 22 LTS ou corrija o PATH do npm.',
    missingNextCommand: 'nvm install 22 && nvm use 22', failedNextCommand: 'nvm use 22 && npm --version',
  }))

  const config = await readJson(configPath(projectRoot))
  checks.push(config?.schemaVersion === CONFIG_SCHEMA_VERSION
    ? { id: 'config', label: 'Configuração', status: 'ready', required: true, detail: 'Configuração do projeto válida.' }
    : blockedCheck({ id: 'config', label: 'Configuração', detail: 'O projeto ainda não foi inicializado.', cause: 'O arquivo .marketing-studio/config.json não existe ou não possui schema válido.', recovery: 'Inicialize o projeto; o comando é idempotente e não sobrescreve arquivos.', nextCommand: 'npx marketing-studio init' }))

  const runtimeManifest = await readJson(resolve(packageRoot, 'runtime/manifest.json'))
  checks.push(runtimeManifest
    ? { id: 'runtime', label: 'Runtime', status: 'ready', required: true, detail: `Bundle ${versionLabel(runtimeManifest.version)} encontrado.` }
    : blockedCheck({ id: 'runtime', label: 'Runtime', detail: 'O bundle portátil ainda não está instalado neste pacote.', cause: 'runtime/manifest.json não foi encontrado no pacote instalado.', recovery: 'Atualize para uma versão que inclua o bundle portátil.', nextCommand: 'npm install marketing-studio@latest' }))

  const configuredPorts = { ...(config?.ports ?? { web: 5177, bff: 3002 }) }
  for (const key of ['web', 'bff']) if (ports[key] !== undefined) configuredPorts[key] = ports[key]
  if (configuredPorts.web === configuredPorts.bff) {
    checks.push(blockedCheck({ id: 'ports', label: 'Portas', detail: `Frontend e BFF estão configurados na mesma porta (${String(configuredPorts.web)}).`, cause: 'Os dois servidores não podem escutar a mesma porta.', recovery: 'Configure portas distintas para web e BFF.', nextCommand: 'npx marketing-studio init --web-port 5177 --bff-port 3002' }))
  }
  checks.push(await checkPort({ id: 'port-web', label: 'Porta frontend', port: configuredPorts.web, available }))
  checks.push(await checkPort({ id: 'port-bff', label: 'Porta BFF', port: configuredPorts.bff, available }))

  for (const [id, label, command, args, missingRecovery, failedRecovery] of [
    ['docker', 'Docker', 'docker', ['info'], 'Instale Docker Desktop/Engine quando precisar do runtime local.', 'Inicie o Docker Desktop/Engine e rode o diagnóstico novamente.'],
    ['supabase', 'Supabase CLI', 'supabase', ['--version'], 'Instale a Supabase CLI quando precisar de migrations ou do banco local.', 'Corrija a instalação da Supabase CLI e rode o diagnóstico novamente.'],
    ['codex', 'Codex CLI', 'codex', ['--version'], 'Instale o Codex CLI quando precisar de assistência integrada.', 'Corrija a instalação do Codex CLI e rode o diagnóstico novamente.'],
  ]) {
    checks.push(await commandCheck({ id, label, command, args, find, execute, missingRecovery, failedRecovery, missingNextCommand: `Instale ${command} quando precisar dessa capacidade.`, failedNextCommand: `Rode ${command} --version e depois npx marketing-studio doctor` }))
  }
  return { schemaVersion: 1, package: PACKAGE_NAME, projectRoot: '.', checks: checks.map(redactCheck) }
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
  const diagnosis = await diagnoseProject({ projectRoot: options.projectRoot, ports: { web: options.webPort, bff: options.bffPort } })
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
  const logFd = openSync(logPath(options.projectRoot), 'a', 0o600)
  // STORY-23.W2.4 — herda roots do operador; não sobrescreve COHORT_REPO_ROOT/PROJECTS_ROOT se já definidos.
  const inherited = Object.fromEntries(
    ['PATH', 'HOME', 'TMPDIR', 'TEMP', 'TMP', 'LANG', 'NODE_OPTIONS', 'COHORT_REPO_ROOT', 'PROJECTS_ROOT', 'LOCAL_SKILL_RUNNER_ENABLED', 'LOCAL_SKILL_RUNNER_TOKEN']
      .flatMap((key) => process.env[key] ? [[key, process.env[key]]] : []),
  )
  const publicEnv = Object.fromEntries(['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY', 'VITE_BFF_URL'].flatMap((key) => process.env[key] ? [[key, process.env[key]]] : []))
  const userCohort = String(process.env.COHORT_REPO_ROOT ?? '').trim()
  const userProjects = String(process.env.PROJECTS_ROOT ?? '').trim()
  const env = {
    ...inherited,
    ...publicEnv,
    MARKETING_STUDIO_RUNTIME_ROOT: runtimeRoot,
    MARKETING_STUDIO_PROJECT_ROOT: options.projectRoot,
    COHORT_REPO_ROOT: userCohort || runtimeRoot,
    PORT: String(bffPort),
    HOST: '127.0.0.1',
    MARKETING_STUDIO_PUBLIC_CONFIG_PATH: resolve(options.projectRoot, CONFIG_DIR, 'public-config.json'),
  }
  if (userProjects) env.PROJECTS_ROOT = userProjects
  const bff = spawn(process.execPath, [resolve(runtimeRoot, manifest.bff.entry)], { cwd: options.projectRoot, env, stdio: ['ignore', logFd, logFd], detached: false })
  const web = spawn(process.execPath, [resolve(runtimeRoot, 'frontend-server.mjs'), String(webPort)], { cwd: options.projectRoot, env: { ...env, MARKETING_STUDIO_FRONTEND_ROOT: resolve(runtimeRoot, 'frontend') }, stdio: ['ignore', logFd, logFd], detached: false })
  closeSync(logFd)
  bff.unref()
  web.unref()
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
    return data.checks.map((check) => `${prefix[check.status]} ${check.label}: ${check.detail}${check.cause ? ` Causa: ${check.cause}` : ''}${check.recovery ? ` Recuperação: ${check.recovery}` : ''}${check.nextCommand ? ` Próximo comando seguro: ${check.nextCommand}` : ''}`).join('\n')
  }
  return JSON.stringify(data, null, 2)
}

export async function runCli(argv, dependencies = {}) {
  try {
    const options = parseArgs(argv)
    if (options.command === 'help') return { exitCode: 0, output: help() }
    if (options.command === 'init') return { exitCode: 0, output: render(await initProject(options), options.json) }
    if (options.command === 'doctor') {
      const diagnosis = await diagnoseProject({ projectRoot: options.projectRoot, packageRoot: dependencies.packageRoot ?? PACKAGE_ROOT, nodeVersion: dependencies.nodeVersion, ports: { web: options.webPort, bff: options.bffPort }, dependencies })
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
