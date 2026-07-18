/**
 * STORY-23.W2.2 — unit matrix for spawn command resolution (findings 8.3, 8.4).
 */
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  formatSpawnFailure,
  resolvePlatformCommand,
} from './resolve-platform-command.js';

describe('resolvePlatformCommand', () => {
  it('non-win32: returns bare command unchanged', () => {
    expect(
      resolvePlatformCommand('codex', {
        platform: 'darwin',
        env: { PATH: '/usr/local/bin' },
        existsSync: () => true,
      }),
    ).toBe('codex');
  });

  it('win32: resolves .cmd shim from PATH (codex)', () => {
    const resolved = resolvePlatformCommand('codex', {
      platform: 'win32',
      env: {
        PATH: 'C:\\npm;C:\\bin',
        PATHEXT: '.COM;.EXE;.BAT;.CMD',
      },
      pathApi: path.win32,
      existsSync: (candidate: string) =>
        candidate.toLowerCase() === 'c:\\npm\\codex.cmd',
    });
    expect(resolved.toLowerCase()).toBe('c:\\npm\\codex.cmd');
  });

  it('win32: resolves npm.cmd and supabase.cmd', () => {
    // Real Windows FS is case-insensitive; PATHEXT is typically upper-case (.CMD).
    const exists = new Map([
      ['c:\\program files\\nodejs\\npm.cmd', 'C:\\Program Files\\nodejs\\npm.CMD'],
      ['c:\\tools\\supabase.exe', 'C:\\tools\\supabase.EXE'],
    ]);
    const existsSync = (c: string) => exists.has(c.toLowerCase());
    expect(
      resolvePlatformCommand('npm', {
        platform: 'win32',
        env: {
          PATH: 'C:\\Program Files\\nodejs;C:\\tools',
          PATHEXT: '.EXE;.CMD',
        },
        pathApi: path.win32,
        existsSync,
      }).toLowerCase(),
    ).toBe('c:\\program files\\nodejs\\npm.cmd');

    expect(
      resolvePlatformCommand('supabase', {
        platform: 'win32',
        env: {
          PATH: 'C:\\Program Files\\nodejs;C:\\tools',
          PATHEXT: '.EXE;.CMD',
        },
        pathApi: path.win32,
        existsSync,
      }).toLowerCase(),
    ).toBe('c:\\tools\\supabase.exe');
  });

  it('win32: leaves absolute path untouched', () => {
    expect(
      resolvePlatformCommand('C:\\tools\\codex.cmd', {
        platform: 'win32',
        pathApi: path.win32,
        existsSync: () => false,
      }),
    ).toBe('C:\\tools\\codex.cmd');
  });

  it('win32: missing shim returns bare name (ENOENT honesty)', () => {
    expect(
      resolvePlatformCommand('codex', {
        platform: 'win32',
        env: { PATH: 'C:\\empty', PATHEXT: '.CMD;.EXE' },
        pathApi: path.win32,
        existsSync: () => false,
      }),
    ).toBe('codex');
  });
});

describe('formatSpawnFailure', () => {
  it('ENOENT → CLI não instalado with resolved command', () => {
    const err = Object.assign(new Error('spawn codex ENOENT'), { code: 'ENOENT' });
    expect(formatSpawnFailure('Codex', err, 'codex')).toMatch(/não instalado/i);
    expect(formatSpawnFailure('Codex', err, 'codex')).toContain('codex');
  });

  it('other codes keep diagnostic message', () => {
    const err = Object.assign(new Error('access denied'), { code: 'EACCES' });
    expect(formatSpawnFailure('npm', err, 'npm.cmd')).toMatch(/EACCES/);
  });
});
