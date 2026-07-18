/**
 * STORY-23.W2.2 — comparação e contenção de paths multi-OS.
 *
 * Finding 8.2: startsWith(`${root}/`) quebra em Windows (`\`).
 * Finding 8.8: realpath byte-a-byte falha com casing/junctions no win32.
 *
 * Helpers puros com `pathApi`/`platform` injetáveis para testes com path.win32.
 */
import path from 'node:path';

export type PathApi = {
  sep: string;
  resolve: (...paths: string[]) => string;
  relative: (from: string, to: string) => string;
  isAbsolute: (p: string) => boolean;
  normalize: (p: string) => string;
};

export type PathIdentityOptions = {
  platform?: NodeJS.Platform;
  pathApi?: PathApi;
};

function resolvePathApi(options?: PathIdentityOptions): PathApi {
  return options?.pathApi ?? path;
}

function resolvePlatform(options?: PathIdentityOptions): NodeJS.Platform {
  return options?.platform ?? process.platform;
}

/**
 * Normaliza path para comparação de identidade:
 * - unifica `\` e `/` para `/`
 * - remove trailing separators (exceto raiz)
 * - lower-case no win32 (filesystem case-insensitive)
 */
export function normalizePathForCompare(input: string, options?: PathIdentityOptions): string {
  const platform = resolvePlatform(options);
  let normalized = input.replaceAll('\\', '/');
  // Preserve Windows drive-root "C:/" — strip only extra trailing slashes beyond one root slash.
  if (normalized.length > 1) {
    const isDriveRoot = /^[a-zA-Z]:\/$/.test(normalized);
    const isUnixRoot = normalized === '/';
    if (!isDriveRoot && !isUnixRoot) {
      normalized = normalized.replace(/\/+$/, '');
    }
  }
  if (platform === 'win32') {
    normalized = normalized.toLowerCase();
  }
  return normalized;
}

/** Identidade de path com casing tolerante no Windows. */
export function pathsEqual(a: string, b: string, options?: PathIdentityOptions): boolean {
  return normalizePathForCompare(a, options) === normalizePathForCompare(b, options);
}

/**
 * True se `candidate` é o próprio `root` ou está estritamente contido nele.
 * Usa prefixo com separador final para evitar falso positivo `skills` vs `skills-evil`.
 */
export function isPathInsideRoot(
  root: string,
  candidate: string,
  options?: PathIdentityOptions,
): boolean {
  const pathApi = resolvePathApi(options);
  const platform = resolvePlatform(options);
  const rootResolved = pathApi.resolve(root);
  const candidateResolved = pathApi.resolve(candidate);

  if (platform === 'win32') {
    const rootN = normalizePathForCompare(rootResolved, { platform });
    const candN = normalizePathForCompare(candidateResolved, { platform });
    if (candN === rootN) return true;
    const prefix = rootN.endsWith('/') ? rootN : `${rootN}/`;
    return candN.startsWith(prefix);
  }

  const rel = pathApi.relative(rootResolved, candidateResolved);
  if (rel === '') return true;
  return !rel.startsWith('..') && !pathApi.isAbsolute(rel);
}
