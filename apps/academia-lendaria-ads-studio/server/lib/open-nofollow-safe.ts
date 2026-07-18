/**
 * STORY-23.W2.1 — abertura segura de folha sem depender de O_NOFOLLOW nativo.
 *
 * Em *nix, Node expõe `fs.constants.O_NOFOLLOW` e a flag impede seguir symlink
 * no componente final. No Windows (e em runtimes sem a constant) essa flag não
 * existe — o gate antigo lançava "O_NOFOLLOW não é suportado" e derrubava o
 * produto. Este helper:
 *
 * 1. Quando `O_NOFOLLOW` é number → OR na flag e `open` nativo (caminho preferido).
 * 2. Quando ausente → fallback fail-closed: `lstat` recusa symlink na folha,
 *    `open`, `fstat` exige arquivo regular, e re-`lstat` captura TOCTOU de swap
 *    para symlink entre open e validação.
 *
 * Os 3 sítios (artifact-fs-worker, creative-factory/storage, media-intake) usam
 * este módulo — padrão único documentado.
 */
import { constants } from 'node:fs';
import { lstat, open, type FileHandle } from 'node:fs/promises';

export type FsConstantsLike = {
  O_RDONLY?: number;
  O_WRONLY?: number;
  O_RDWR?: number;
  O_CREAT?: number;
  O_EXCL?: number;
  O_NOFOLLOW?: number;
  [key: string]: number | undefined;
};

export type OpenNoFollowSafeOptions = {
  /** Injetável em testes (ex.: simular win32 sem O_NOFOLLOW). */
  fsConstants?: FsConstantsLike;
};

/**
 * Pure: compõe flags com O_NOFOLLOW quando a constant existe.
 * Exportado para matriz de testes win32-sim / *nix.
 */
export function withNoFollowFlag(
  flags: number,
  fsConstants: FsConstantsLike = constants as unknown as FsConstantsLike,
): { flags: number; usedNativeNoFollow: boolean } {
  const noFollow = fsConstants.O_NOFOLLOW;
  if (typeof noFollow === 'number') {
    return { flags: flags | noFollow, usedNativeNoFollow: true };
  }
  return { flags, usedNativeNoFollow: false };
}

function isCreating(flags: number, fsConstants: FsConstantsLike): boolean {
  const creat = fsConstants.O_CREAT;
  return typeof creat === 'number' && (flags & creat) === creat;
}

/**
 * Abre `path` sem seguir symlink no componente final, de forma portável.
 *
 * @throws NodeJS.ErrnoException com `code: 'ELOOP'` se a folha for (ou virar) symlink
 * @throws Error se o alvo aberto não for arquivo regular
 */
export async function openNoFollowSafe(
  path: string,
  flags: number,
  mode?: number,
  options: OpenNoFollowSafeOptions = {},
): Promise<FileHandle> {
  const fsConstants = options.fsConstants ?? (constants as unknown as FsConstantsLike);
  const { flags: openFlags, usedNativeNoFollow } = withNoFollowFlag(flags, fsConstants);

  if (usedNativeNoFollow) {
    return mode === undefined ? open(path, openFlags) : open(path, openFlags, mode);
  }

  // --- Fallback multi-OS (sem O_NOFOLLOW) ---
  let pre: Awaited<ReturnType<typeof lstat>> | null = null;
  try {
    pre = await lstat(path);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== 'ENOENT') throw error;
    if (!isCreating(flags, fsConstants)) throw error;
  }

  if (pre) {
    if (pre.isSymbolicLink()) {
      const err = new Error(`Symlink recusado na abertura segura: ${path}`) as NodeJS.ErrnoException;
      err.code = 'ELOOP';
      throw err;
    }
  }

  const handle =
    mode === undefined ? await open(path, openFlags) : await open(path, openFlags, mode);

  try {
    const st = await handle.stat();
    if (!st.isFile()) {
      const err = new Error(`Alvo não é arquivo regular: ${path}`) as NodeJS.ErrnoException;
      err.code = st.isDirectory() ? 'EISDIR' : 'EINVAL';
      throw err;
    }

    // TOCTOU soft check: path name must not be a symlink after open.
    try {
      const post = await lstat(path);
      if (post.isSymbolicLink()) {
        const err = new Error(`Symlink detectado após abertura: ${path}`) as NodeJS.ErrnoException;
        err.code = 'ELOOP';
        throw err;
      }
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === 'ELOOP') throw error;
      // ENOENT race on exclusive create is rare; fd already holds the inode.
      if (code !== 'ENOENT') throw error;
    }

    return handle;
  } catch (error) {
    await handle.close().catch(() => {});
    throw error;
  }
}
