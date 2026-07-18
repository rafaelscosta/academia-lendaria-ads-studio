/**
 * STORY-23.W2.1 — matriz de plataforma para openNoFollowSafe.
 * Cobre *nix (constant presente) e win32-sim (constant ausente).
 */
import { afterEach, describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { mkdtemp, mkdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  openNoFollowSafe,
  withNoFollowFlag,
  type FsConstantsLike,
} from './open-nofollow-safe.js';

const dirs: string[] = [];

afterEach(async () => {
  await Promise.all(dirs.splice(0).map((d) => rm(d, { recursive: true, force: true })));
});

async function tempDir(prefix: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), prefix));
  dirs.push(dir);
  return dir;
}

const win32SimConstants: FsConstantsLike = {
  O_RDONLY: constants.O_RDONLY,
  O_WRONLY: constants.O_WRONLY,
  O_CREAT: constants.O_CREAT,
  O_EXCL: constants.O_EXCL,
  // O_NOFOLLOW ausente — simula Windows / runtime sem a constant
};

describe('withNoFollowFlag — pure flag composition', () => {
  it('*nix: OR O_NOFOLLOW when constant is a number', () => {
    const nix: FsConstantsLike = { O_NOFOLLOW: 0x100, O_RDONLY: 0 };
    const result = withNoFollowFlag(constants.O_RDONLY, nix);
    expect(result.usedNativeNoFollow).toBe(true);
    expect(result.flags).toBe(constants.O_RDONLY | 0x100);
  });

  it('win32-sim: leaves flags unchanged when O_NOFOLLOW is missing', () => {
    const result = withNoFollowFlag(constants.O_RDONLY, win32SimConstants);
    expect(result.usedNativeNoFollow).toBe(false);
    expect(result.flags).toBe(constants.O_RDONLY);
  });

  it('win32-sim: O_NOFOLLOW undefined is treated as unsupported', () => {
    const result = withNoFollowFlag(constants.O_RDONLY, { O_NOFOLLOW: undefined, O_RDONLY: 0 });
    expect(result.usedNativeNoFollow).toBe(false);
  });
});

describe('openNoFollowSafe — native path (runtime constants)', () => {
  it('reads a regular file without throwing O_NOFOLLOW unsupported', async () => {
    const root = await tempDir('nofollow-native-');
    const file = join(root, 'ok.txt');
    await writeFile(file, 'conteudo-seguro');
    const handle = await openNoFollowSafe(file, constants.O_RDONLY);
    try {
      expect(await handle.readFile({ encoding: 'utf8' })).toBe('conteudo-seguro');
    } finally {
      await handle.close();
    }
  });

  it('rejects a symlink leaf (fail-closed escape)', async () => {
    const root = await tempDir('nofollow-sym-');
    const outside = await tempDir('nofollow-out-');
    const target = join(outside, 'secret.txt');
    await writeFile(target, 'segredo');
    const link = join(root, 'link.txt');
    await symlink(target, link);

    await expect(openNoFollowSafe(link, constants.O_RDONLY)).rejects.toMatchObject({
      code: expect.stringMatching(/ELOOP|EINVAL|EPERM/),
    });
  });

  it('creates a new file with O_CREAT|O_EXCL without requiring O_NOFOLLOW gate throw', async () => {
    const root = await tempDir('nofollow-create-');
    const file = join(root, 'new.bin');
    const handle = await openNoFollowSafe(
      file,
      constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL,
      0o644,
    );
    try {
      await handle.writeFile(Buffer.from('x'));
    } finally {
      await handle.close();
    }
    const reopened = await openNoFollowSafe(file, constants.O_RDONLY);
    try {
      expect(await reopened.readFile({ encoding: 'utf8' })).toBe('x');
    } finally {
      await reopened.close();
    }
  });
});

describe('openNoFollowSafe — win32-sim (no O_NOFOLLOW constant)', () => {
  it('reads a regular file via lstat+open+fstat fallback', async () => {
    const root = await tempDir('nofollow-win-read-');
    const file = join(root, 'asset.png');
    const bytes = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
    await writeFile(file, bytes);
    const handle = await openNoFollowSafe(file, constants.O_RDONLY, undefined, {
      fsConstants: win32SimConstants,
    });
    try {
      const content = await handle.readFile();
      expect(createHash('sha256').update(content).digest('hex')).toBe(
        createHash('sha256').update(bytes).digest('hex'),
      );
    } finally {
      await handle.close();
    }
  });

  it('rejects symlink leaf on win32-sim (does not follow to outside root)', async () => {
    const root = await tempDir('nofollow-win-sym-');
    const outside = await tempDir('nofollow-win-out-');
    const target = join(outside, 'passwd');
    await writeFile(target, 'SENSITIVE');
    const link = join(root, 'escape.txt');
    await symlink(target, link);

    await expect(
      openNoFollowSafe(link, constants.O_RDONLY, undefined, { fsConstants: win32SimConstants }),
    ).rejects.toMatchObject({ code: 'ELOOP' });

    // Outside file untouched / not exposed through open of the link
    const outsideHandle = await openNoFollowSafe(target, constants.O_RDONLY, undefined, {
      fsConstants: win32SimConstants,
    });
    try {
      expect(await outsideHandle.readFile({ encoding: 'utf8' })).toBe('SENSITIVE');
    } finally {
      await outsideHandle.close();
    }
  });

  it('creates exclusive temp leaf on win32-sim without "O_NOFOLLOW não é suportado"', async () => {
    const root = await tempDir('nofollow-win-create-');
    const tempName = join(root, `.leaf.${Date.now()}.tmp`);
    const handle = await openNoFollowSafe(
      tempName,
      constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL,
      0o644,
      { fsConstants: win32SimConstants },
    );
    try {
      await handle.writeFile('payload');
    } finally {
      await handle.close();
    }
  });

  it('rejects opening a directory as if it were a leaf file', async () => {
    const root = await tempDir('nofollow-win-dir-');
    const nested = join(root, 'subdir');
    await mkdir(nested);
    await expect(
      openNoFollowSafe(nested, constants.O_RDONLY, undefined, { fsConstants: win32SimConstants }),
    ).rejects.toMatchObject({ code: 'EISDIR' });
  });
});

describe('openNoFollowSafe — confinement regression (AC2)', () => {
  it('symlink escape to outside projectsRoot remains blocked on both modes', async () => {
    const projectsRoot = await tempDir('nofollow-confine-root-');
    const project = join(projectsRoot, 'cliente');
    await mkdir(project);
    const outside = await tempDir('nofollow-confine-out-');
    const secret = join(outside, 'secret.md');
    await writeFile(secret, '# secret');
    const plant = join(project, 'briefing.md');
    await symlink(secret, plant);

    for (const fsConstants of [constants as unknown as FsConstantsLike, win32SimConstants]) {
      await expect(
        openNoFollowSafe(plant, constants.O_RDONLY, undefined, { fsConstants }),
      ).rejects.toBeTruthy();
    }
  });
});
