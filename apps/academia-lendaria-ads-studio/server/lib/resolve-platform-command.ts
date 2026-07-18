/**
 * STORY-23.W2.2 — resolve bare command names to absolute shims on Windows.
 *
 * TypeScript SOT for runners/tests. The sibling `.mjs` keeps the same algorithm
 * for plain-node scripts (`runtime-load-gate.mjs`) that cannot import TS.
 *
 * Prefer absolute shim resolution over `shell: true` so env allowlists stay intact.
 */
import { accessSync, constants as fsConstants } from 'node:fs';
import path from 'node:path';

export type ResolvePlatformCommandDeps = {
  platform?: NodeJS.Platform | string;
  env?: NodeJS.ProcessEnv | Record<string, string | undefined>;
  existsSync?: (filePath: string) => boolean;
  pathApi?: {
    delimiter: string;
    join: (...parts: string[]) => string;
    isAbsolute: (p: string) => boolean;
  };
};

function defaultExists(filePath: string): boolean {
  try {
    accessSync(filePath, fsConstants.F_OK);
    return true;
  } catch {
    return false;
  }
}

export function resolvePlatformCommand(
  command: string,
  deps: ResolvePlatformCommandDeps = {},
): string {
  if (typeof command !== 'string' || command.length === 0) return command;

  const platform = deps.platform ?? process.platform;
  const env = deps.env ?? process.env;
  const pathApi = deps.pathApi ?? path;
  const exists = deps.existsSync ?? defaultExists;

  if (pathApi.isAbsolute(command) || command.includes('/') || command.includes('\\')) {
    return command;
  }

  if (platform !== 'win32') {
    return command;
  }

  const pathEnv = env.PATH ?? env.Path ?? '';
  const dirs = pathEnv.split(pathApi.delimiter).filter(Boolean);
  const rawExt = env.PATHEXT ?? '.EXE;.CMD;.BAT;.COM';
  const exts = rawExt
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((ext) => (ext.startsWith('.') ? ext : `.${ext}`));

  const lowerCommand = command.toLowerCase();
  const alreadyHasExt = exts.some((ext) => lowerCommand.endsWith(ext.toLowerCase()));

  for (const dir of dirs) {
    if (alreadyHasExt) {
      const candidate = pathApi.join(dir, command);
      if (exists(candidate)) return candidate;
      continue;
    }
    for (const ext of exts) {
      const candidate = pathApi.join(dir, `${command}${ext}`);
      if (exists(candidate)) return candidate;
    }
  }

  return command;
}

export function formatSpawnFailure(
  label: string,
  error: NodeJS.ErrnoException | Error | null | undefined,
  resolvedCommand: string,
): string {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? (error as NodeJS.ErrnoException).code
      : undefined;
  const message = error instanceof Error ? error.message : String(error ?? 'spawn-error');
  if (code === 'ENOENT') {
    return `${label} CLI não instalado ou não encontrado no PATH (tentou: ${resolvedCommand})`;
  }
  return `${label} falhou ao iniciar (${code ?? 'spawn-error'}): ${message}`;
}
