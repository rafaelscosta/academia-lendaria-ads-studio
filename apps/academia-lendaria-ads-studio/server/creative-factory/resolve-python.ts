/**
 * STORY-23.W2.3 — resolução multi-OS do interpretador Python para Creative Factory.
 *
 * O gap do finding 5.1: catalog / brand-pack / runner defaultavam `python3` e o
 * composition root nunca injetava `pythonPath`. No Windows o binário comum é
 * `python` ou o launcher `py` (não `python3`).
 *
 * Ordem:
 * 1. Override de env `PYTHON_PATH` ou `PYTHON` (se setados e não vazios).
 * 2. Candidatos por plataforma: win32 → python, py, python3; *nix → python3, python.
 *
 * Nota Windows (`py` launcher): o launcher da Microsoft aceita `py -3` para forçar
 * Python 3. Este resolver devolve o binário/comando encontrado; se `py` for o
 * único no PATH e apontar para 2.x, o operador pode fixar via `PYTHON`/`PYTHON_PATH`
 * para o executável 3.x completo (ex.: `C:\\Python312\\python.exe`).
 */
import { accessSync, constants as fsConstants } from 'node:fs';
import { delimiter, isAbsolute, join } from 'node:path';

export class PythonBinaryNotFoundError extends Error {
  readonly code = 'PYTHON_BINARY_NOT_FOUND' as const;

  constructor(message: string) {
    super(message);
    this.name = 'PythonBinaryNotFoundError';
  }
}

export type WhichFn = (command: string) => string | null;

export type ResolvePythonBinaryOptions = {
  /** Env injetável (testes). Default: process.env. */
  env?: NodeJS.ProcessEnv;
  /** Platform injetável (testes). Default: process.platform. */
  platform?: NodeJS.Platform;
  /**
   * Lookup de comando no PATH (ou path absoluto).
   * Default: varre PATH (+ PATHEXT no Windows).
   */
  which?: WhichFn;
};

const CANDIDATES_UNIX = ['python3', 'python'] as const;
const CANDIDATES_WIN32 = ['python', 'py', 'python3'] as const;

const FRIENDLY_MISSING =
  'Nenhum interpretador Python foi encontrado. Instale Python 3 e garanta que ' +
  '`python3`, `python` ou `py` esteja no PATH, ou defina PYTHON / PYTHON_PATH ' +
  'apontando para o executável (ex.: C:\\\\Python312\\\\python.exe no Windows).';

function isPathLike(command: string): boolean {
  return isAbsolute(command) || command.includes('/') || command.includes('\\');
}

/**
 * which-like portável. Retorna o path absoluto se o comando for executável/encontrado.
 * Injetável nos testes via `options.which`.
 */
export function defaultWhich(
  command: string,
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
): string | null {
  const trimmed = command.trim();
  if (!trimmed) return null;

  if (isPathLike(trimmed)) {
    try {
      accessSync(trimmed, platform === 'win32' ? fsConstants.F_OK : fsConstants.X_OK);
      return trimmed;
    } catch {
      if (platform === 'win32') {
        try {
          accessSync(trimmed, fsConstants.F_OK);
          return trimmed;
        } catch {
          return null;
        }
      }
      return null;
    }
  }

  const pathEnv = env.PATH ?? env.Path ?? '';
  if (!pathEnv) return null;

  const dirs = pathEnv.split(delimiter).filter(Boolean);
  const pathExt =
    platform === 'win32'
      ? (env.PATHEXT ?? '.EXE;.CMD;.BAT;.COM')
          .split(';')
          .map((e) => e.trim())
          .filter(Boolean)
      : [''];

  for (const dir of dirs) {
    for (const ext of pathExt) {
      const hasExt =
        platform === 'win32' &&
        pathExt.some((candidateExt) =>
          trimmed.toLowerCase().endsWith(candidateExt.toLowerCase()),
        );
      const fileName = hasExt || !ext ? trimmed : `${trimmed}${ext}`;
      const candidate = join(dir, fileName);
      try {
        accessSync(candidate, platform === 'win32' ? fsConstants.F_OK : fsConstants.X_OK);
        return candidate;
      } catch {
        // try next
      }
    }
  }
  return null;
}

/**
 * Resolve o binário Python para injeção em catalog / brand-pack / runner.
 *
 * @throws {PythonBinaryNotFoundError} mensagem amigável se nada for encontrado
 */
export function resolvePythonBinary(options: ResolvePythonBinaryOptions = {}): string {
  const env = options.env ?? process.env;
  const platform = options.platform ?? process.platform;
  const which: WhichFn =
    options.which ?? ((command) => defaultWhich(command, env, platform));

  const overrideRaw = (env.PYTHON_PATH ?? env.PYTHON ?? '').trim();
  if (overrideRaw) {
    const resolved = which(overrideRaw);
    if (resolved) return resolved;
    // Override set but not found — still return the raw value so execFile surfaces
    // ENOENT with the operator-chosen path, unless it's clearly missing on PATH
    // for a bare name. Prefer fail-closed with friendly message.
    throw new PythonBinaryNotFoundError(
      `PYTHON/PYTHON_PATH aponta para "${overrideRaw}", mas esse interpretador não foi encontrado. ` +
        'Verifique o caminho ou remova o override para usar a resolução automática (python3/python/py).',
    );
  }

  const candidates = platform === 'win32' ? CANDIDATES_WIN32 : CANDIDATES_UNIX;
  for (const candidate of candidates) {
    const found = which(candidate);
    if (found) return found;
  }

  throw new PythonBinaryNotFoundError(FRIENDLY_MISSING);
}
