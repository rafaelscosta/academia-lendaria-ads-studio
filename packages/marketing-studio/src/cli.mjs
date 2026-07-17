import { access, mkdir, readFile, writeFile } from 'node:fs/promises'
import { constants as fsConstants } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)
const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CONFIG_DIR = '.marketing-studio'
const CONFIG_FILE = 'config.json'
const STATE_FILE = 'state.json'
const CONFIG_SCHEMA_VERSION = 1
const PACKAGE_NAME = 'marketing-studio'
const PACKAGE_VERSION = '0.1.0-alpha.1'

function parseArgs(argv) {
  const args = [...argv]
  const command = args[0] && !args[0].startsWith('-') ? args.shift() : 'help'
  const options = { command, projectRoot: process.cwd(), json: false }
  while (args.length) {
    const arg = args.shift()
    if (arg === '--project') {
      const value = args.shift()
      if (!value) throw new CliError('MISSING_PROJECT', 'Informe um caminho após --project.')
      options.projectRoot = resolve(value)
    } else if (arg === '--json') {
      options.json = true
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

  const optional = []
  for (const [id, label, command] of [['supabase', 'Supabase CLI', 'supabase'], ['codex', 'Codex CLI', 'codex']]) {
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
  await mkdir(resolve(projectRoot, CONFIG_DIR), { recursive: true })
  await mkdir(resolve(projectRoot, 'projetos'), { recursive: true })
  await mkdir(resolve(projectRoot, CONFIG_DIR, 'logs'), { recursive: true })
  const path = configPath(projectRoot)
  const existing = await readJson(path)
  if (!existing) {
    await writeFile(path, `${JSON.stringify(defaultConfig(options), null, 2)}\n`, { flag: 'wx' })
  }
  const gitignore = resolve(projectRoot, CONFIG_DIR, '.gitignore')
  if (!await exists(gitignore)) {
    await writeFile(gitignore, 'state.json\nlogs/\n', { flag: 'wx' })
  }
  return { initialized: true, created: !existing, configPath: `${CONFIG_DIR}/${CONFIG_FILE}`, projectsPath: 'projetos/' }
}

async function readStatus(projectRoot) {
  const state = await readJson(statePath(projectRoot))
  if (!state) return { state: 'stopped', running: false, reason: 'Nenhum processo do Studio está registrado.' }
  return { state: state.state ?? 'unknown', running: state.state === 'running', pid: state.pid, ports: state.ports }
}

async function startProject(options) {
  const diagnosis = await diagnoseProject({ projectRoot: options.projectRoot })
  if (hasBlockingCheck(diagnosis)) {
    throw new CliError('START_BLOCKED', 'O runtime ainda não pode iniciar; rode doctor para ver os bloqueios.')
  }
  throw new CliError('RUNTIME_NOT_IMPLEMENTED', 'O ciclo start será habilitado pela story 21.W2.2.')
}

async function stopProject(options) {
  const status = await readStatus(options.projectRoot)
  return { ...status, stopped: !status.running }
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
    'Opções: --project <path>  --json  --web-port <port>  --bff-port <port>',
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
