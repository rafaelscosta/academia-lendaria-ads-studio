/**
 * STORY-23.W2.2 — resolve bare command names to absolute shims on Windows.
 *
 * Finding 8.3 / 8.4: `spawn('codex')` / `spawnSync('npm')` without shell fails
 * when the real binary is `codex.cmd` / `npm.cmd` (PATHEXT). Prefer absolute
 * resolution over `shell: true` so allowlists and argv stay intact.
 *
 * Pure ESM so both TS runners and plain-node scripts (runtime-load-gate) can import.
 *
 * @param {string} command
 * @param {{
 *   platform?: string,
 *   env?: NodeJS.ProcessEnv | Record<string, string | undefined>,
 *   existsSync?: (filePath: string) => boolean,
 *   pathApi?: { delimiter: string, join: (...parts: string[]) => string, isAbsolute: (p: string) => boolean },
 * }} [deps]
 * @returns {string}
 */
import { accessSync, constants as fsConstants } from 'node:fs'
import path from 'node:path'

function defaultExists(filePath) {
  try {
    accessSync(filePath, fsConstants.F_OK)
    return true
  } catch {
    return false
  }
}

export function resolvePlatformCommand(command, deps = {}) {
  if (typeof command !== 'string' || command.length === 0) return command

  const platform = deps.platform ?? process.platform
  const env = deps.env ?? process.env
  const pathApi = deps.pathApi ?? path
  const exists = deps.existsSync ?? defaultExists

  // Absolute or explicit relative path — do not rewrite.
  if (pathApi.isAbsolute(command) || command.includes('/') || command.includes('\\')) {
    return command
  }

  if (platform !== 'win32') {
    return command
  }

  const pathEnv = env.PATH ?? env.Path ?? ''
  const dirs = pathEnv.split(pathApi.delimiter).filter(Boolean)
  const rawExt = env.PATHEXT ?? '.EXE;.CMD;.BAT;.COM'
  const exts = rawExt
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((ext) => (ext.startsWith('.') ? ext : `.${ext}`))

  const lowerCommand = command.toLowerCase()
  const alreadyHasExt = exts.some((ext) => lowerCommand.endsWith(ext.toLowerCase()))

  for (const dir of dirs) {
    if (alreadyHasExt) {
      const candidate = pathApi.join(dir, command)
      if (exists(candidate)) return candidate
      continue
    }
    for (const ext of exts) {
      const candidate = pathApi.join(dir, `${command}${ext}`)
      if (exists(candidate)) return candidate
    }
  }

  // Not found: return bare name so spawn ENOENT surfaces "CLI not installed"
  // without inventing a success path.
  return command
}

/**
 * Human-readable spawn failure that does not mask missing CLI as a generic error.
 *
 * @param {string} label
 * @param {NodeJS.ErrnoException | Error | null | undefined} error
 * @param {string} resolvedCommand
 * @returns {string}
 */
export function formatSpawnFailure(label, error, resolvedCommand) {
  const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined
  const message = error instanceof Error ? error.message : String(error ?? 'spawn-error')
  if (code === 'ENOENT') {
    return `${label} CLI não instalado ou não encontrado no PATH (tentou: ${resolvedCommand})`
  }
  return `${label} falhou ao iniciar (${code ?? 'spawn-error'}): ${message}`
}
