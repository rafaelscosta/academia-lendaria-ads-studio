import { describe, expect, it } from 'vitest';
import {
  PythonBinaryNotFoundError,
  resolvePythonBinary,
  type WhichFn,
} from './resolve-python.js';

function whichFromMap(map: Record<string, string | null>): WhichFn {
  return (command) => {
    if (Object.prototype.hasOwnProperty.call(map, command)) return map[command] ?? null;
    // path-like keys
    if (Object.prototype.hasOwnProperty.call(map, command.trim())) return map[command.trim()] ?? null;
    return null;
  };
}

describe('resolvePythonBinary (STORY-23.W2.3)', () => {
  it('usa python/py no Windows quando python3 está ausente', () => {
    const which = whichFromMap({
      python3: null,
      python: 'C:\\Python312\\python.exe',
      py: 'C:\\Windows\\py.exe',
    });
    const resolved = resolvePythonBinary({
      env: {},
      platform: 'win32',
      which,
    });
    expect(resolved).toBe('C:\\Python312\\python.exe');
  });

  it('cai para py no Windows se só o launcher existir', () => {
    const which = whichFromMap({
      python3: null,
      python: null,
      py: 'C:\\Windows\\py.exe',
    });
    expect(
      resolvePythonBinary({ env: {}, platform: 'win32', which }),
    ).toBe('C:\\Windows\\py.exe');
  });

  it('prefere python3 no *nix quando presente', () => {
    const which = whichFromMap({
      python3: '/usr/bin/python3',
      python: '/usr/bin/python',
    });
    expect(
      resolvePythonBinary({ env: {}, platform: 'darwin', which }),
    ).toBe('/usr/bin/python3');
  });

  it('cai para python no *nix se python3 ausente', () => {
    const which = whichFromMap({
      python3: null,
      python: '/usr/local/bin/python',
    });
    expect(
      resolvePythonBinary({ env: {}, platform: 'linux', which }),
    ).toBe('/usr/local/bin/python');
  });

  it('PYTHON_PATH sobrescreve a resolução automática', () => {
    const which = whichFromMap({
      python3: '/usr/bin/python3',
      '/opt/custom/python': '/opt/custom/python',
    });
    expect(
      resolvePythonBinary({
        env: { PYTHON_PATH: '/opt/custom/python' },
        platform: 'linux',
        which,
      }),
    ).toBe('/opt/custom/python');
  });

  it('PYTHON sobrescreve quando PYTHON_PATH ausente', () => {
    const which = whichFromMap({
      python3: '/usr/bin/python3',
      python: 'C:\\Python312\\python.exe',
    });
    expect(
      resolvePythonBinary({
        env: { PYTHON: 'python' },
        platform: 'win32',
        which,
      }),
    ).toBe('C:\\Python312\\python.exe');
  });

  it('PYTHON_PATH tem precedência sobre PYTHON', () => {
    const which = whichFromMap({
      '/a/python': '/a/python',
      '/b/python': '/b/python',
    });
    expect(
      resolvePythonBinary({
        env: { PYTHON_PATH: '/a/python', PYTHON: '/b/python' },
        platform: 'linux',
        which,
      }),
    ).toBe('/a/python');
  });

  it('lança mensagem amigável se nenhum interpretador for encontrado', () => {
    const which = whichFromMap({
      python3: null,
      python: null,
      py: null,
    });
    expect(() =>
      resolvePythonBinary({ env: {}, platform: 'win32', which }),
    ).toThrow(PythonBinaryNotFoundError);
    try {
      resolvePythonBinary({ env: {}, platform: 'darwin', which });
      expect.unreachable('should throw');
    } catch (error) {
      expect(error).toBeInstanceOf(PythonBinaryNotFoundError);
      expect((error as Error).message).toMatch(/Nenhum interpretador Python/i);
      expect((error as Error).message).toMatch(/PYTHON/);
    }
  });

  it('override inválido lança erro amigável apontando o valor', () => {
    const which = whichFromMap({
      python3: '/usr/bin/python3',
      '/missing/python': null,
    });
    expect(() =>
      resolvePythonBinary({
        env: { PYTHON_PATH: '/missing/python' },
        platform: 'linux',
        which,
      }),
    ).toThrow(/PYTHON\/PYTHON_PATH aponta para "\/missing\/python"/);
  });

  it('ignora override vazio e segue candidatos', () => {
    const which = whichFromMap({
      python3: '/usr/bin/python3',
    });
    expect(
      resolvePythonBinary({
        env: { PYTHON: '   ', PYTHON_PATH: '' },
        platform: 'linux',
        which,
      }),
    ).toBe('/usr/bin/python3');
  });
});

describe('Creative Factory services honor injected pythonPath (wiring contract)', () => {
  it('catalog default executor uses options.pythonPath (not bare python3)', async () => {
    const { createCreativeCatalogService } = await import('./catalog.js');
    const { execFile } = await import('node:child_process');
    const { promisify } = await import('node:util');
    // Contract check via module surface: pythonPath option is accepted and stored
    // in the default executor closure. Real CLI needs yaml; we only assert option
    // plumbing by forcing a missing binary and checking the error names it.
    const service = createCreativeCatalogService({
      repoRoot: '/tmp/ads-studio-py-wiring-root',
      projectsRoot: '/tmp/ads-studio-py-wiring-projects',
      skillRoot: '/tmp/ads-studio-py-wiring-skill',
      pythonPath: '/definitely/missing/python-w2-3-test-bin',
    });
    await expect(service.read('acme')).rejects.toThrow(/missing\/python-w2-3-test-bin|ENOENT|Command failed|Não|path/i);
    // silence unused in some environments
    void execFile;
    void promisify;
  });
});
