#!/usr/bin/env node
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { constants as fsConstants, existsSync, openSync, readFileSync } from 'node:fs';
import { access, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { loadEnvFile } from 'node:process';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const appRoot = resolve(repoRoot, 'apps/academia-lendaria-ads-studio');
const STATUS_ORDER = { ready: 0, degraded: 1, blocked: 2 };
const STATUS_PREFIX = { ready: '[OK]', degraded: '[ATENCAO]', blocked: '[BLOQUEIO]' };
const SECRET_PATTERNS = [
  /sk-[A-Za-z0-9_-]{12,}/g,
  /sb_(?:secret|publishable)_[A-Za-z0-9_-]+/g,
  /eyJ[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g,
  /postgres(?:ql)?:\/\/[^\s@]+@/g,
];

export function redact(value) {
  return SECRET_PATTERNS.reduce((text, pattern) => text.replace(pattern, '[REDACTED]'), String(value ?? ''));
}

export function aggregateReadiness(checks) {
  if (checks.some((check) => check.required && check.status === 'blocked')) return 'blocked';
  return checks.reduce((current, check) => STATUS_ORDER[check.status] > STATUS_ORDER[current] ? check.status : current, 'ready');
}

export function runtimePaths(root = repoRoot) {
  const id = createHash('sha256').update(resolve(root)).digest('hex').slice(0, 12);
  const directory = resolve(tmpdir(), `marketing-studio-${id}`);
  return {
    directory,
    state: resolve(directory, 'state.json'),
    readiness: resolve(directory, 'readiness.json'),
    bffLog: resolve(directory, 'bff.log'),
    webLog: resolve(directory, 'web.log'),
  };
}

export function parseCli(argv) {
  const options = {
    command: 'start',
    webPort: Number(process.env.MARKETING_STUDIO_WEB_PORT) || 5177,
    bffPort: Number(process.env.MARKETING_STUDIO_BFF_PORT) || 3002,
    openBrowser: true,
    install: true,
  };
  const args = [...argv];
  if (args[0] && !args[0].startsWith('--')) options.command = args.shift();
  while (args.length) {
    const arg = args.shift();
    if (arg === '--no-browser' || arg === '--no-open') options.openBrowser = false;
    else if (arg === '--no-install') options.install = false;
    else if (arg === '--web-port') options.webPort = Number(args.shift());
    else if (arg === '--bff-port') options.bffPort = Number(args.shift());
    else throw new Error(`Opção desconhecida: ${arg}`);
  }
  if (!['start', 'check', 'status', 'stop'].includes(options.command)) {
    throw new Error(`Comando desconhecido: ${options.command}`);
  }
  for (const [label, port] of [['web', options.webPort], ['BFF', options.bffPort]]) {
    if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error(`Porta ${label} inválida: ${port}`);
  }
  if (options.webPort === options.bffPort) throw new Error('As portas do navegador e do BFF precisam ser diferentes.');
  return options;
}

export function loadRepoEnvironment(root = repoRoot) {
  try {
    loadEnvFile(resolve(root, '.env'));
  } catch (error) {
    if (error?.code !== 'ENOENT') {
      console.warn(`Não foi possível carregar o .env local: ${redact(error instanceof Error ? error.message : error)}`);
    }
  }
}

export function codexCliEnvironment(env = process.env) {
  const sanitized = { ...env };
  delete sanitized.OPENAI_API_KEY;
  delete sanitized.CODEX_API_KEY;
  return sanitized;
}

export function fixedLocalTestLoginEnabled(env = process.env) {
  return ['1', 'true', 'yes', 'on'].includes(String(env.MARKETING_STUDIO_FIXED_TEST_LOGIN ?? '').trim().toLowerCase());
}

export function windowsTaskkillArgs(pid, force = false) {
  return ['/PID', String(pid), '/T', ...(force ? ['/F'] : [])];
}

/**
 * STORY-23.W2.4 + 23.W3.1 — precedência de roots do launcher/BFF.
 * env do usuário (COHORT_REPO_ROOT / PROJECTS_ROOT) > preferência local >
 * default do repositório. Nunca sobrescreve silenciosamente um override explícito.
 */
export function resolveCohortRepoRoot(env = process.env, defaultRoot = repoRoot) {
  const fromEnv = String(env.COHORT_REPO_ROOT ?? '').trim();
  return fromEnv || defaultRoot;
}

/** Path canônico da preferência local (STORY-23.W3.1). */
export function marketingStudioConfigPath(cohortRepoRoot) {
  return resolve(cohortRepoRoot, '.marketing-studio', 'config.json');
}

/**
 * Lê projectsRoot da preferência local (`.marketing-studio/config.json`).
 * Síncrono para o launcher; o BFF usa o módulo TypeScript assíncrono.
 */
export function readProjectsRootPreferenceSync(cohortRepoRoot) {
  const configPath = marketingStudioConfigPath(cohortRepoRoot);
  try {
    const parsed = JSON.parse(readFileSync(configPath, 'utf8'));
    if (parsed?.schemaVersion !== 'marketing-studio-local-config.v1') return null;
    const value = typeof parsed.projectsRoot === 'string' ? parsed.projectsRoot.trim() : '';
    return value || null;
  } catch {
    return null;
  }
}

/**
 * PROJECTS_ROOT explícito > preferência local > `<cohort>/projetos`.
 */
export function resolveProjectsRoot(env = process.env, cohortRepoRoot = resolveCohortRepoRoot(env)) {
  return resolveProjectsRootDetailed(env, cohortRepoRoot).projectsRoot;
}

/**
 * @returns {{ projectsRoot: string, source: 'env'|'preference'|'default' }}
 */
export function resolveProjectsRootDetailed(env = process.env, cohortRepoRoot = resolveCohortRepoRoot(env)) {
  const fromEnv = String(env.PROJECTS_ROOT ?? '').trim();
  if (fromEnv) return { projectsRoot: fromEnv, source: 'env' };
  const preference = readProjectsRootPreferenceSync(cohortRepoRoot);
  if (preference) return { projectsRoot: preference, source: 'preference' };
  return { projectsRoot: resolve(cohortRepoRoot, 'projetos'), source: 'default' };
}

/**
 * Merge de env do BFF/web no start: preserva overrides do usuário e só aplica defaults.
 * @returns {{ env: Record<string, string>, cohortRepoRoot: string, projectsRoot: string, precedence: { cohort: 'user'|'default', projects: 'user'|'preference'|'default' } }}
 */
export function buildLauncherServiceEnv({
  baseEnv = process.env,
  repoRoot: defaultRepoRoot = repoRoot,
  codexBin,
  supabaseEnv = {},
  creativeRoot,
  readinessFile,
  token,
  host = '127.0.0.1',
  bffPort,
  webPort,
  forceLocalSkillRunner = true,
} = {}) {
  const env = codexCliEnvironment(baseEnv);
  const userCohort = String(env.COHORT_REPO_ROOT ?? '').trim();
  const userProjects = String(env.PROJECTS_ROOT ?? '').trim();
  const cohortRepoRoot = userCohort || defaultRepoRoot;
  const preferenceProjects = userProjects ? null : readProjectsRootPreferenceSync(cohortRepoRoot);
  const projectsRoot = userProjects || preferenceProjects || resolve(cohortRepoRoot, 'projetos');
  const projectsPrecedence = userProjects ? 'user' : preferenceProjects ? 'preference' : 'default';

  // Defaults explícitos — NUNCA sobrescrevem COHORT_REPO_ROOT/PROJECTS_ROOT já presentes no env do usuário.
  const assigned = {
    CODEX_CLI_PATH: codexBin,
    SUPABASE_URL: supabaseEnv.API_URL,
    SUPABASE_SERVICE_ROLE_KEY: supabaseEnv.SERVICE_ROLE_KEY,
    MARKETING_STUDIO_CREATIVE_ROOT: creativeRoot,
    MARKETING_STUDIO_READINESS_FILE: readinessFile,
    HOST: host,
    PORT: String(bffPort),
    CORS_ORIGIN: `http://127.0.0.1:${webPort}`,
    LOCAL_SKILL_RUNNER_TOKEN: token,
  };
  if (!userCohort) assigned.COHORT_REPO_ROOT = cohortRepoRoot;
  // PROJECTS_ROOT: propaga env do usuário; se só há preferência local, o BFF lê o arquivo (source=preference).
  if (userProjects) assigned.PROJECTS_ROOT = userProjects;
  if (forceLocalSkillRunner && !String(env.LOCAL_SKILL_RUNNER_ENABLED ?? '').trim()) {
    assigned.LOCAL_SKILL_RUNNER_ENABLED = 'true';
  } else if (forceLocalSkillRunner) {
    // launcher always enables runner for the managed start path unless already set
    assigned.LOCAL_SKILL_RUNNER_ENABLED = String(env.LOCAL_SKILL_RUNNER_ENABLED).trim() || 'true';
  }
  Object.assign(env, assigned);
  // Re-assert user overrides last so Object.assign cannot clobber them.
  if (userCohort) env.COHORT_REPO_ROOT = userCohort;
  if (userProjects) env.PROJECTS_ROOT = userProjects;

  return {
    env,
    cohortRepoRoot,
    projectsRoot,
    precedence: {
      cohort: userCohort ? 'user' : 'default',
      projects: projectsPrecedence,
    },
  };
}

/** Remediação multi-OS para Python (preflight CF). */
export function pythonPreflightRecovery(platform = process.platform) {
  if (platform === 'win32') {
    return 'Instale Python 3 (python.org ou winget install Python.Python.3.12), confirme `python --version` no PATH, ou defina PYTHON/PYTHON_PATH. Alternativa: use o launcher `py -3`.';
  }
  if (platform === 'darwin') {
    return 'Instale Python 3 (brew install python ou python.org) e confirme `python3 --version` no PATH, ou defina PYTHON/PYTHON_PATH.';
  }
  return 'Instale Python 3 (apt/dnf/pacman ou python.org) e confirme `python3 --version` no PATH, ou defina PYTHON/PYTHON_PATH.';
}

/** Remediação multi-OS para ImageMagick (preflight CF). */
export function imageMagickPreflightRecovery(platform = process.platform) {
  if (platform === 'win32') {
    return 'Instale ImageMagick (https://imagemagick.org ou winget install ImageMagick.ImageMagick) e confirme `magick -version` no PATH.';
  }
  if (platform === 'darwin') {
    return 'Instale ImageMagick com `brew install imagemagick` e confirme `magick -version` (ou `convert -version`) no PATH.';
  }
  return 'Instale ImageMagick (apt/dnf/pacman: imagemagick) e confirme `magick -version` ou `convert -version` no PATH.';
}

/** Remediação multi-OS para Supabase CLI. */
export function supabaseCliRecovery(platform = process.platform) {
  if (platform === 'win32') {
    return 'No Windows: instale via `scoop install supabase` ou baixe o binário em https://github.com/supabase/cli/releases e adicione ao PATH.';
  }
  if (platform === 'darwin') {
    return 'No macOS, rode `brew install supabase/tap/supabase`.';
  }
  return 'Instale a Supabase CLI (https://supabase.com/docs/guides/cli) e adicione o binário ao PATH (Linux: npm i -g supabase ou binário oficial).';
}

async function runCapture(command, args = [], options = {}) {
  return await new Promise((resolvePromise) => {
    let stdout = '';
    let stderr = '';
    let settled = false;
    const child = spawn(command, args, {
      cwd: options.cwd ?? repoRoot,
      env: options.env ?? process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolvePromise({ ...result, stdout, stderr });
    };
    const timer = setTimeout(() => {
      child.kill('SIGTERM');
      finish({ ok: false, code: null, error: `tempo limite de ${options.timeoutMs ?? 120_000} ms` });
    }, options.timeoutMs ?? 120_000);
    child.stdout?.on('data', (chunk) => { if (stdout.length < 128_000) stdout += chunk.toString(); });
    child.stderr?.on('data', (chunk) => { if (stderr.length < 128_000) stderr += chunk.toString(); });
    child.on('error', (error) => finish({ ok: false, code: null, error: error.message }));
    child.on('close', (code) => finish({ ok: code === 0, code, error: code === 0 ? undefined : `exit ${code}` }));
  });
}

async function findExecutable(name) {
  const local = resolve(appRoot, 'node_modules/.bin', process.platform === 'win32' ? `${name}.cmd` : name);
  if (existsSync(local)) return local;
  const finder = process.platform === 'win32' ? 'where' : 'which';
  const result = await runCapture(finder, [name], { timeoutMs: 5_000 });
  return result.ok ? result.stdout.trim().split(/\r?\n/)[0] : null;
}

async function portAvailable(port) {
  return await new Promise((resolvePromise) => {
    const server = createServer();
    server.unref();
    server.once('error', () => resolvePromise(false));
    server.listen({ host: '127.0.0.1', port }, () => server.close(() => resolvePromise(true)));
  });
}

function check(id, label, status, detail, recovery, required = true) {
  return { id, label, status, detail, ...(recovery ? { recovery } : {}), required };
}

function parseEnvOutput(output) {
  const env = {};
  for (const line of output.split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!match) continue;
    const raw = match[2].trim();
    try {
      env[match[1]] = raw.startsWith('"') ? JSON.parse(raw) : raw;
    } catch {
      env[match[1]] = raw.replace(/^"|"$/g, '');
    }
  }
  return env;
}

export function isOwnedCommand(command, root = repoRoot) {
  const normalized = String(command ?? '');
  const rootPath = resolve(root);
  const belongsToRoot = normalized.includes(`${rootPath}/`) || normalized.includes(`${rootPath}\\`);
  return belongsToRoot && /(?:vite|tsx|server[\\/]start\.ts)/.test(normalized);
}

async function processCommand(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return '';
  const result = process.platform === 'win32'
    ? await runCapture('wmic', ['process', 'where', `processid=${pid}`, 'get', 'CommandLine', '/value'], { timeoutMs: 5_000 })
    : await runCapture('ps', ['-p', String(pid), '-o', 'command='], { timeoutMs: 5_000 });
  return result.ok ? result.stdout.trim() : '';
}

async function ownedProcessAlive(record, root = repoRoot) {
  if (!record?.pid) return false;
  try {
    process.kill(record.pid, 0);
  } catch {
    return false;
  }
  return isOwnedCommand(await processCommand(record.pid), root);
}

async function terminateOwnedProcess(record, root = repoRoot) {
  if (!(await ownedProcessAlive(record, root))) return false;
  if (process.platform === 'win32') {
    const graceful = await runCapture('taskkill', windowsTaskkillArgs(record.pid), { timeoutMs: 5_000 });
    if (graceful.ok || !(await ownedProcessAlive(record, root))) return true;
    const forced = await runCapture('taskkill', windowsTaskkillArgs(record.pid, true), { timeoutMs: 5_000 });
    return forced.ok || !(await ownedProcessAlive(record, root));
  }
  const target = process.platform === 'win32' ? record.pid : -record.pid;
  try { process.kill(target, 'SIGTERM'); } catch { return false; }
  const deadline = Date.now() + 5_000;
  while (Date.now() < deadline) {
    if (!(await ownedProcessAlive(record, root))) return true;
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 150));
  }
  try { process.kill(target, 'SIGKILL'); } catch { /* already stopped */ }
  return true;
}

async function readJson(filePath) {
  try { return JSON.parse(await readFile(filePath, 'utf8')); } catch { return null; }
}

async function writeJsonAtomic(filePath, value) {
  await mkdir(dirname(filePath), { recursive: true });
  const temporary = `${filePath}.${process.pid}.tmp`;
  await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 });
  await rename(temporary, filePath);
}

async function migrationStatus(supabaseBin) {
  const files = (await readdir(resolve(appRoot, 'supabase/migrations'))).filter((file) => file.endsWith('.sql'));
  const result = await runCapture(supabaseBin, ['migration', 'list', '--local'], { cwd: appRoot });
  if (!result.ok) return { ok: false, count: 0 };
  const rows = [...result.stdout.matchAll(/^\s*(\d{14})\s*\|\s*(\d{14})/gm)];
  return { ok: rows.length >= files.length && rows.every((row) => row[1] === row[2]), count: rows.length };
}

async function supabaseStatus(supabaseBin) {
  const result = await runCapture(supabaseBin, ['status', '-o', 'env'], { cwd: appRoot, timeoutMs: 30_000 });
  return result.ok ? { running: true, env: parseEnvOutput(result.stdout) } : { running: false, env: {} };
}

function browserCommand() {
  if (process.platform === 'darwin') return { command: 'open', args: [] };
  if (process.platform === 'win32') return { command: 'cmd', args: ['/c', 'start', ''] };
  return { command: 'xdg-open', args: [] };
}

async function preflight(options) {
  await mkdir(runtimePaths().directory, { recursive: true });
  const checks = [];
  const nodeMajor = Number(process.versions.node.split('.')[0]);
  checks.push(nodeMajor < 22
    ? check('node', 'Node.js', 'blocked', `Versão ${process.versions.node}; o Studio exige Node 22 ou superior.`, 'Instale o Node.js 22 LTS e rode novamente.')
    : nodeMajor === 22
      ? check('node', 'Node.js', 'ready', `Node ${process.versions.node} compatível.`)
      : check('node', 'Node.js', 'degraded', `Node ${process.versions.node}; o app funciona, mas a versão homologada é 22.x.`, 'Use Node 22 LTS se encontrar comportamento inesperado.', false));

  const npmBin = await findExecutable('npm');
  checks.push(npmBin
    ? check('npm', 'Dependências', existsSync(resolve(appRoot, 'node_modules')) ? 'ready' : 'degraded', existsSync(resolve(appRoot, 'node_modules')) ? 'Dependências instaladas.' : 'Dependências serão instaladas pelo launcher.', null)
    : check('npm', 'Dependências', 'blocked', 'npm não foi encontrado.', 'Instale Node.js 22 LTS, que já inclui npm.'));

  const codexBin = await findExecutable('codex');
  if (!codexBin) {
    checks.push(check('codex', 'Codex CLI', 'blocked', 'Codex CLI não encontrado.', 'Instale o Codex CLI e rode codex login.'));
  } else {
    const login = await runCapture(codexBin, ['login', 'status'], {
      env: codexCliEnvironment(),
      timeoutMs: 15_000,
    });
    checks.push(login.ok && /logged in|autenticado/i.test(`${login.stdout}\n${login.stderr}`)
      ? check('codex', 'Codex CLI', 'ready', 'Autenticado localmente com ChatGPT.')
      : check('codex', 'Codex CLI', 'blocked', 'O Codex CLI ainda não está autenticado.', 'Rode codex login e conclua a autenticação no navegador.'));
  }

  // STORY-23.W2.4 + 23.W3.1 — mkdir só no projectsRoot efetivo (env|preferência|default).
  // Nunca cria pasta sombra em cohort/projetos quando a config aponta para outro caminho.
  const cohortRoot = resolveCohortRepoRoot(process.env, repoRoot);
  const { projectsRoot, source: projectsRootSource } = resolveProjectsRootDetailed(process.env, cohortRoot);
  const defaultProjects = resolve(cohortRoot, 'projetos');
  try {
    await access(cohortRoot, fsConstants.R_OK | fsConstants.W_OK);
    await mkdir(projectsRoot, { recursive: true });
    await access(projectsRoot, fsConstants.W_OK);
    const sourceLabel = projectsRootSource === 'env'
      ? 'env PROJECTS_ROOT'
      : projectsRootSource === 'preference'
        ? 'preferência local (.marketing-studio/config.json)'
        : 'default <cohort>/projetos';
    const rootNote = projectsRootSource === 'default' && cohortRoot === repoRoot
      ? `Pasta de projetos: ${projectsRoot} (varrida pelo Studio).`
      : `Pasta de projetos efetiva: ${projectsRoot} (fonte: ${sourceLabel}).`;
    // Sanity: se a config não é o default, o default NÃO deve ser o alvo do mkdir.
    if (projectsRootSource !== 'default' && projectsRoot !== defaultProjects) {
      // no-op intentional — documenta o contrato anti-sombra para leitores do código
    }
    checks.push(check('filesystem', 'Arquivos do projeto', 'ready', rootNote));
  } catch {
    checks.push(check(
      'filesystem',
      'Arquivos do projeto',
      'blocked',
      `Sem permissão para gravar artefatos em ${projectsRoot}.`,
      'Ajuste PROJECTS_ROOT, a preferência local em .marketing-studio/config.json, ou permissões da pasta.',
    ));
  }

  // STORY-23.W2.4 / 8.10 — preflight reporta Python e ImageMagick (CF); degraded, não bloqueia o Studio base.
  const pythonBin = await findExecutable(process.platform === 'win32' ? 'python' : 'python3')
    || await findExecutable(process.platform === 'win32' ? 'py' : 'python')
    || await findExecutable('python3')
    || await findExecutable('python');
  checks.push(pythonBin
    ? check('python', 'Python (Creative Factory)', 'ready', `Interpretador encontrado: ${pythonBin}.`, null, false)
    : check('python', 'Python (Creative Factory)', 'degraded', 'Python não encontrado no PATH — a Creative Factory pode falhar.', pythonPreflightRecovery(), false));

  const magickBin = await findExecutable('magick') || await findExecutable('convert');
  checks.push(magickBin
    ? check('imagemagick', 'ImageMagick (Creative Factory)', 'ready', `ImageMagick encontrado: ${magickBin}.`, null, false)
    : check('imagemagick', 'ImageMagick (Creative Factory)', 'degraded', 'ImageMagick não encontrado no PATH — renders de imagem da CF podem falhar.', imageMagickPreflightRecovery(), false));

  const webFree = await portAvailable(options.webPort);
  const bffFree = await portAvailable(options.bffPort);
  checks.push(check('ports', 'Portas locais', webFree && bffFree ? 'ready' : 'blocked', webFree && bffFree ? `Portas ${options.webPort} e ${options.bffPort} livres.` : `Porta em uso: ${[!webFree && options.webPort, !bffFree && options.bffPort].filter(Boolean).join(', ')}.`, 'Encerre o processo nessa porta ou use --web-port e --bff-port.'));

  const supabaseBin = await findExecutable('supabase');
  let supabase = { running: false, env: {} };
  if (!supabaseBin) {
    checks.push(check('supabase', 'Supabase local', 'blocked', 'Supabase CLI não encontrado.', supabaseCliRecovery()));
  } else {
    supabase = await supabaseStatus(supabaseBin);
    if (supabase.running) {
      checks.push(check('supabase', 'Supabase local', 'ready', 'Banco e autenticação locais estão ativos.'));
    } else {
      const dockerBin = await findExecutable('docker');
      const docker = dockerBin ? await runCapture(dockerBin, ['info'], { timeoutMs: 15_000 }) : { ok: false };
      checks.push(docker.ok
        ? check('supabase', 'Supabase local', 'degraded', 'O serviço será iniciado pelo launcher.', null)
        : check('supabase', 'Supabase local', 'blocked', 'Docker não está disponível para iniciar o Supabase.', 'Abra o Docker Desktop e rode novamente.'));
    }
  }

  if (supabase.running && supabaseBin) {
    const migrations = await migrationStatus(supabaseBin);
    checks.push(migrations.ok
      ? check('migrations', 'Banco atualizado', 'ready', `${migrations.count} migrations alinhadas.`)
      : check('migrations', 'Banco atualizado', 'degraded', 'Há migrations pendentes; o launcher vai aplicá-las.', null));
  } else {
    checks.push(check('migrations', 'Banco atualizado', 'degraded', 'A verificação ocorrerá após o Supabase iniciar.', null));
  }

  const browser = browserCommand();
  checks.push(await findExecutable(browser.command)
    ? check('browser', 'Navegador', 'ready', options.openBrowser ? 'Abertura automática disponível.' : 'Abertura automática disponível, mas desativada neste comando.', null, false)
    : check('browser', 'Navegador', 'degraded', 'Não foi possível localizar o comando de abertura automática.', `Abra manualmente http://127.0.0.1:${options.webPort}.`, false));

  return { checks, supabaseBin, supabase, npmBin, codexBin };
}

function snapshotFrom(checks, options, source = 'launcher') {
  return {
    status: aggregateReadiness(checks),
    checkedAt: new Date().toISOString(),
    source,
    appUrl: `http://127.0.0.1:${options.webPort}`,
    checks,
  };
}

function printSnapshot(snapshot) {
  console.log(`\nMarketing Studio: ${snapshot.status === 'ready' ? 'pronto' : snapshot.status === 'blocked' ? 'bloqueado' : 'degradado'}\n`);
  for (const item of snapshot.checks) {
    console.log(`${STATUS_PREFIX[item.status]} ${item.label}: ${item.detail}`);
    if (item.status !== 'ready' && item.recovery) console.log(`  Recuperação: ${item.recovery}`);
  }
}

export function withManagedRuntimeChecks(checks, state) {
  return [
    ...checks.filter((item) => !['ports', 'bff', 'web'].includes(item.id)),
    check('ports', 'Portas locais', 'ready', `Portas ${state.webPort} e ${state.bffPort} pertencem a esta sessão do Studio.`),
    check('bff', 'Motor local', 'ready', `BFF ativo na porta ${state.bffPort}.`),
    check('web', 'Interface', 'ready', `Interface ativa na porta ${state.webPort}.`),
  ];
}

async function waitFor(url, timeoutMs = 45_000) {
  const deadline = Date.now() + timeoutMs;
  let detail = 'sem resposta';
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
      detail = `HTTP ${response.status}`;
    } catch (error) {
      detail = error instanceof Error ? error.message : String(error);
    }
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 300));
  }
  throw new Error(`Serviço não respondeu em ${url}: ${detail}`);
}

function spawnService(command, args, env, logPath) {
  const log = openSync(logPath, 'a', 0o600);
  const child = spawn(command, args, {
    cwd: appRoot,
    env,
    detached: process.platform !== 'win32',
    stdio: ['ignore', log, log],
  });
  child.unref();
  return { pid: child.pid, command, args, logPath };
}

async function ensureFixedLocalTestLogin() {
  const result = await runCapture(process.execPath, [resolve(appRoot, 'scripts/ensure-local-demo.mjs')], {
    cwd: appRoot,
    env: codexCliEnvironment(),
    timeoutMs: 60_000,
  });
  if (!result.ok) {
    throw new Error(`Falha ao garantir a conta local de teste: ${redact(result.stderr || result.stdout || result.error)}`);
  }
}

async function stop(options = {}) {
  const paths = runtimePaths();
  const state = await readJson(paths.state);
  if (!state) {
    console.log('Marketing Studio não tem uma sessão iniciada pelo launcher.');
    return;
  }
  const webStopped = await terminateOwnedProcess(state.web, state.repoRoot);
  const bffStopped = await terminateOwnedProcess(state.bff, state.repoRoot);
  if (state.supabaseStartedByLauncher && state.supabaseBin) {
    const result = await runCapture(state.supabaseBin, ['stop'], { cwd: appRoot, timeoutMs: 120_000 });
    if (!result.ok) {
      await writeJsonAtomic(paths.readiness, snapshotFrom([
        check('supabase', 'Supabase local', 'blocked', 'Os serviços da interface pararam, mas o banco não foi encerrado.', 'Rode o comando stop novamente.'),
      ], { webPort: state.webPort ?? options.webPort ?? 5177 }, 'manual'));
      throw new Error(`Não foi possível parar o Supabase: ${redact(result.stderr || result.stdout || result.error)}`);
    }
  }
  await rm(paths.state, { force: true });
  await writeJsonAtomic(paths.readiness, snapshotFrom([
    check('launcher', 'Inicialização assistida', 'degraded', 'Serviços do launcher estão parados.', 'Rode node scripts/marketing-studio.mjs start.', false),
  ], { webPort: state.webPort ?? options.webPort ?? 5177 }, 'manual'));
  console.log(`Marketing Studio encerrado. Web: ${webStopped ? 'ok' : 'já parado'}; BFF: ${bffStopped ? 'ok' : 'já parado'}. Dados preservados.`);
}

async function start(options) {
  const paths = runtimePaths();
  await mkdir(paths.directory, { recursive: true });
  const previous = await readJson(paths.state);
  if (previous && await ownedProcessAlive(previous.web, previous.repoRoot) && await ownedProcessAlive(previous.bff, previous.repoRoot)) {
    if (fixedLocalTestLoginEnabled()) {
      await ensureFixedLocalTestLogin();
      console.log('Conta local de teste verificada.');
    }
    console.log(`Marketing Studio já está aberto em http://127.0.0.1:${previous.webPort}`);
    return;
  }
  if (previous) {
    await terminateOwnedProcess(previous.web, previous.repoRoot);
    await terminateOwnedProcess(previous.bff, previous.repoRoot);
    await rm(paths.state, { force: true });
  }

  const result = await preflight(options);
  let snapshot = snapshotFrom(result.checks, options);
  await writeJsonAtomic(paths.readiness, snapshot);
  printSnapshot(snapshot);
  if (snapshot.status === 'blocked') throw new Error('Corrija os bloqueios acima e rode o mesmo comando novamente.');

  let supabase = result.supabase;
  let supabaseStartedByLauncher = false;
  let supabaseStartRequested = false;
  let supabaseStartPromise = null;
  let migrations = { ok: false, count: 0 };
  let bff;
  let web;
  let interruptedSignal = null;
  let cleanupChain = Promise.resolve();
  let finalSnapshot = snapshot;
  let browserWarning = null;
  let cleanupFailure = null;

  const cleanupStartedResources = () => {
    cleanupChain = cleanupChain.then(async () => {
      await terminateOwnedProcess(web, repoRoot);
      await terminateOwnedProcess(bff, repoRoot);
      if (supabaseStartPromise) await supabaseStartPromise;
      if ((supabaseStartedByLauncher || supabaseStartRequested) && result.supabaseBin) {
        const current = await supabaseStatus(result.supabaseBin);
        if (current.running) {
          const stopped = await runCapture(result.supabaseBin, ['stop'], { cwd: appRoot, timeoutMs: 120_000 });
          if (!stopped.ok) {
            cleanupFailure = `Não foi possível reverter o Supabase iniciado nesta tentativa: ${redact(stopped.stderr || stopped.stdout || stopped.error)}`;
            await writeJsonAtomic(paths.state, {
              schemaVersion: 1,
              runtimeId: randomUUID(),
              repoRoot,
              startedAt: new Date().toISOString(),
              webPort: options.webPort,
              bffPort: options.bffPort,
              web,
              bff,
              supabaseBin: result.supabaseBin,
              supabaseStartedByLauncher: true,
            });
            await writeJsonAtomic(paths.readiness, snapshotFrom([
              check('supabase', 'Supabase local', 'blocked', 'A inicialização foi revertida, mas o banco não parou.', 'Rode node scripts/marketing-studio.mjs stop.'),
            ], options, 'manual'));
            return;
          }
        }
        supabaseStartedByLauncher = false;
        supabaseStartRequested = false;
        cleanupFailure = null;
      }
      await rm(paths.state, { force: true });
    });
    return cleanupChain;
  };
  const interrupt = (signal) => {
    interruptedSignal = signal;
    void cleanupStartedResources();
  };
  const onSigint = () => interrupt('SIGINT');
  const onSigterm = () => interrupt('SIGTERM');
  const assertNotInterrupted = () => {
    if (interruptedSignal) throw new Error(`Inicialização interrompida por ${interruptedSignal}; serviços iniciados foram encerrados.`);
  };
  process.once('SIGINT', onSigint);
  process.once('SIGTERM', onSigterm);

  try {
    if (!existsSync(resolve(appRoot, 'node_modules'))) {
      if (!options.install) throw new Error('Dependências ausentes e --no-install foi informado.');
      console.log('\nInstalando dependências do Marketing Studio...');
      const install = await runCapture(result.npmBin, ['ci', '--no-audit', '--no-fund'], { cwd: appRoot, timeoutMs: 10 * 60_000 });
      if (!install.ok) throw new Error(`Falha ao instalar dependências: ${redact(install.stderr || install.stdout || install.error)}`);
    }
    assertNotInterrupted();

    if (!supabase.running) {
      console.log('Iniciando banco e autenticação locais...');
      supabaseStartRequested = true;
      supabaseStartPromise = runCapture(result.supabaseBin, ['start'], { cwd: appRoot, timeoutMs: 5 * 60_000 });
      const started = await supabaseStartPromise;
      supabaseStartPromise = null;
      if (!started.ok) throw new Error(`Falha ao iniciar o Supabase: ${redact(started.stderr || started.stdout || started.error)}`);
      supabaseStartedByLauncher = true;
      supabaseStartRequested = false;
      supabase = await supabaseStatus(result.supabaseBin);
    }
    if (!supabase.running) throw new Error('O Supabase iniciou, mas não respondeu ao diagnóstico local.');
    assertNotInterrupted();

    const migrated = await runCapture(result.supabaseBin, ['migration', 'up', '--local'], { cwd: appRoot, timeoutMs: 120_000 });
    if (!migrated.ok) throw new Error(`Falha ao aplicar migrations: ${redact(migrated.stderr || migrated.stdout || migrated.error)}`);
    migrations = await migrationStatus(result.supabaseBin);
    if (!migrations.ok) throw new Error('As migrations locais não ficaram alinhadas após a atualização.');
    assertNotInterrupted();

    const fixedTestLogin = fixedLocalTestLoginEnabled();
    if (fixedTestLogin) {
      console.log('Garantindo conta local de teste...');
      await ensureFixedLocalTestLogin();
    }
    assertNotInterrupted();

    const token = randomBytes(32).toString('hex');
    // STORY-23.W2.4 — env merge com precedência: overrides do usuário > defaults do launcher.
    const { env: commonEnv, cohortRepoRoot: launchedCohortRoot, precedence } = buildLauncherServiceEnv({
      baseEnv: process.env,
      repoRoot,
      codexBin: result.codexBin,
      supabaseEnv: supabase.env,
      creativeRoot: resolve(paths.directory, 'creative-factory'),
      readinessFile: paths.readiness,
      token,
      bffPort: options.bffPort,
      webPort: options.webPort,
      forceLocalSkillRunner: true,
    });
    if (precedence.cohort === 'user' || precedence.projects === 'user') {
      console.log(
        `Roots do operador preservados (precedência env > default): COHORT_REPO_ROOT=${commonEnv.COHORT_REPO_ROOT}`
        + (commonEnv.PROJECTS_ROOT ? `; PROJECTS_ROOT=${commonEnv.PROJECTS_ROOT}` : ''),
      );
    }
    // Valida path de override antes de spawn (fail-closed se inválido).
    try {
      await access(launchedCohortRoot, fsConstants.R_OK | fsConstants.W_OK);
    } catch {
      throw new Error(`COHORT_REPO_ROOT inválido ou sem permissão de escrita: ${launchedCohortRoot}`);
    }
    if (commonEnv.PROJECTS_ROOT) {
      try {
        await access(commonEnv.PROJECTS_ROOT, fsConstants.R_OK | fsConstants.W_OK);
      } catch {
        throw new Error(`PROJECTS_ROOT inválido ou sem permissão de escrita: ${commonEnv.PROJECTS_ROOT}`);
      }
    }
    const webEnv = {
      ...commonEnv,
      VITE_SUPABASE_URL: supabase.env.API_URL,
      VITE_SUPABASE_ANON_KEY: supabase.env.ANON_KEY,
      VITE_DEMO_AUTH: 'false',
      LOCAL_BFF_URL: `http://127.0.0.1:${options.bffPort}`,
    };

    const tsxBin = await findExecutable('tsx');
    const viteBin = await findExecutable('vite');
    if (!tsxBin || !viteBin) throw new Error('Dependências instaladas, mas os executáveis tsx/vite não foram encontrados.');
    bff = spawnService(tsxBin, ['watch', resolve(appRoot, 'server/start.ts')], commonEnv, paths.bffLog);
    web = spawnService(viteBin, ['--host', '127.0.0.1', '--port', String(options.webPort)], webEnv, paths.webLog);
    await waitFor(`http://127.0.0.1:${options.bffPort}/healthz`);
    await waitFor(`http://127.0.0.1:${options.webPort}`);
    assertNotInterrupted();

    const finalChecks = result.checks.map((item) => {
      if (item.id === 'npm') return check('npm', 'Dependências', 'ready', 'Dependências instaladas.');
      if (item.id === 'supabase') return check('supabase', 'Supabase local', 'ready', 'Banco e autenticação locais estão ativos.');
      if (item.id === 'migrations') return check('migrations', 'Banco atualizado', 'ready', `${migrations.count} migrations alinhadas.`);
      return item;
    });
    finalChecks.push(check('bff', 'Motor local', 'ready', `BFF ativo na porta ${options.bffPort}.`));
    finalChecks.push(check('web', 'Interface', 'ready', `Interface ativa na porta ${options.webPort}.`));
    if (fixedTestLogin) finalChecks.push(check('demo-auth', 'Acesso local de teste', 'ready', 'Conta fixa verificada no banco local.', null, false));
    finalSnapshot = snapshotFrom(finalChecks, options);
    await writeJsonAtomic(paths.readiness, finalSnapshot);
    assertNotInterrupted();
    await writeJsonAtomic(paths.state, {
      schemaVersion: 1,
      runtimeId: randomUUID(),
      repoRoot: launchedCohortRoot,
      startedAt: new Date().toISOString(),
      webPort: options.webPort,
      bffPort: options.bffPort,
      web,
      bff,
      supabaseBin: result.supabaseBin,
      supabaseStartedByLauncher,
    });
    assertNotInterrupted();

    if (options.openBrowser) {
      const browser = browserCommand();
      const opened = await runCapture(browser.command, [...browser.args, finalSnapshot.appUrl], { timeoutMs: 15_000 });
      if (!opened.ok) {
        browserWarning = `Não foi possível abrir o navegador automaticamente. Abra ${finalSnapshot.appUrl}.`;
        const degradedChecks = finalChecks.map((item) => item.id === 'browser'
          ? check('browser', 'Navegador', 'degraded', 'A abertura automática falhou.', `Abra manualmente ${finalSnapshot.appUrl}.`, false)
          : item);
        finalSnapshot = snapshotFrom(degradedChecks, options);
        await writeJsonAtomic(paths.readiness, finalSnapshot);
      }
    }
    assertNotInterrupted();
  } catch (error) {
    await cleanupStartedResources();
    if (cleanupFailure) throw new Error(`${error instanceof Error ? error.message : error} ${cleanupFailure}`);
    throw error;
  } finally {
    process.removeListener('SIGINT', onSigint);
    process.removeListener('SIGTERM', onSigterm);
  }

  console.log(`\nMarketing Studio aberto: ${finalSnapshot.appUrl}`);
  console.log('Para encerrar somente estes serviços: node scripts/marketing-studio.mjs stop');
  if (browserWarning) console.warn(browserWarning);
  if (finalSnapshot.status === 'degraded') console.log('O Studio está operante com avisos; consulte o ícone de servidor no cabeçalho.');
}

async function main() {
  loadRepoEnvironment();
  const options = parseCli(process.argv.slice(2));
  if (options.command === 'stop') return await stop(options);
  let managedState = null;
  if (options.command === 'check' || options.command === 'status') {
    const paths = runtimePaths();
    const state = await readJson(paths.state);
    if (state && await ownedProcessAlive(state.web, state.repoRoot) && await ownedProcessAlive(state.bff, state.repoRoot)) {
      managedState = state;
    } else if (options.command === 'status') {
      console.log('\nMarketing Studio não está em execução pelo launcher. Diagnóstico do ambiente:');
    }
  }
  if (options.command === 'check' || options.command === 'status') {
    const result = await preflight(options);
    const checks = managedState ? withManagedRuntimeChecks(result.checks, managedState) : result.checks;
    const snapshotOptions = managedState
      ? { ...options, webPort: managedState.webPort, bffPort: managedState.bffPort }
      : options;
    const snapshot = snapshotFrom(checks, snapshotOptions);
    await writeJsonAtomic(runtimePaths().readiness, snapshot);
    printSnapshot(snapshot);
    if (managedState) console.log(`\nMarketing Studio aberto: http://127.0.0.1:${managedState.webPort}`);
    if (snapshot.status === 'blocked') process.exitCode = 1;
    return;
  }
  await start(options);
}

const invokedDirectly = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  main().catch((error) => {
    console.error(`\nNão foi possível concluir o comando do Marketing Studio.\n${redact(error instanceof Error ? error.message : error)}`);
    process.exitCode = 1;
  });
}
