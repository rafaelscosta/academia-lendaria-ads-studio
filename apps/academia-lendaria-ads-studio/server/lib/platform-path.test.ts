/**
 * STORY-23.W2.2 — unit matrix for path root / identity (findings 8.2, 8.8).
 */
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  isPathInsideRoot,
  normalizePathForCompare,
  pathsEqual,
} from './platform-path.js';

describe('normalizePathForCompare / pathsEqual', () => {
  it('posix: compares byte-identical paths', () => {
    expect(pathsEqual('/repo/.claude/skills', '/repo/.claude/skills', { platform: 'linux' })).toBe(true);
    expect(pathsEqual('/repo/a', '/repo/b', { platform: 'linux' })).toBe(false);
  });

  it('win32: case-insensitive and separator-tolerant', () => {
    expect(
      pathsEqual('C:\\Repo\\Skills', 'c:/repo/skills', {
        platform: 'win32',
        pathApi: path.win32,
      }),
    ).toBe(true);
    expect(normalizePathForCompare('C:\\Repo\\Skills\\', { platform: 'win32' })).toBe('c:/repo/skills');
  });
});

describe('isPathInsideRoot — finding 8.2 path.sep', () => {
  it('posix: accepts nested skill path with /', () => {
    expect(
      isPathInsideRoot('/repo/.claude/skills', '/repo/.claude/skills/briefista/SKILL.md', {
        platform: 'linux',
        pathApi: path.posix,
      }),
    ).toBe(true);
  });

  it('win32: accepts nested skill path with backslash (path.win32 mock)', () => {
    expect(
      isPathInsideRoot(
        'C:\\repo\\.claude\\skills',
        'C:\\repo\\.claude\\skills\\briefista\\SKILL.md',
        { platform: 'win32', pathApi: path.win32 },
      ),
    ).toBe(true);
  });

  it('win32: casing variants of the same tree still pass', () => {
    expect(
      isPathInsideRoot(
        'C:\\Repo\\.claude\\Skills',
        'c:\\repo\\.claude\\skills\\Briefista\\SKILL.md',
        { platform: 'win32', pathApi: path.win32 },
      ),
    ).toBe(true);
  });

  it('win32: rejects sibling prefix skills-evil', () => {
    expect(
      isPathInsideRoot(
        'C:\\repo\\.claude\\skills',
        'C:\\repo\\.claude\\skills-evil\\x.md',
        { platform: 'win32', pathApi: path.win32 },
      ),
    ).toBe(false);
  });

  it('posix: rejects escape with ..', () => {
    expect(
      isPathInsideRoot('/repo/.claude/skills', '/repo/.claude/other/SKILL.md', {
        platform: 'linux',
        pathApi: path.posix,
      }),
    ).toBe(false);
  });

  it('posix: root itself is considered inside', () => {
    expect(
      isPathInsideRoot('/repo/.claude/skills', '/repo/.claude/skills', {
        platform: 'linux',
        pathApi: path.posix,
      }),
    ).toBe(true);
  });
});
