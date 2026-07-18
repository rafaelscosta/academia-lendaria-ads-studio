import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const script = join(root, 'scripts/generate-skill-catalog.mjs');
const lockPath = join(root, 'data/contracts/public-skill-contract.lock.json');

function runGenerate(args = []) {
  return spawnSync(process.execPath, [script, ...args], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env },
  });
}

test('generate-skill-catalog accepts a coherent pin lock', () => {
  const result = runGenerate();
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /public-skill-contract/);
});

test('generate-skill-catalog fails closed on intentional catalog hash drift', () => {
  const original = readFileSync(lockPath, 'utf8');
  const lock = JSON.parse(original);
  const backupDir = mkdtempSync(join(tmpdir(), 'public-contract-lock-'));
  const backupLock = join(backupDir, 'public-skill-contract.lock.json');
  copyFileSync(lockPath, backupLock);

  try {
    writeFileSync(lockPath, `${JSON.stringify({
      ...lock,
      catalogSha256: '0'.repeat(64),
    }, null, 2)}\n`);

    const result = runGenerate();
    assert.notEqual(result.status, 0);
    assert.match(
      `${result.stderr}\n${result.stdout}`,
      /divergem do lock público|divergem da release pública|contracts:release|--repin/i,
    );
  } finally {
    copyFileSync(backupLock, lockPath);
    rmSync(backupDir, { recursive: true, force: true });
  }

  const restored = runGenerate();
  assert.equal(restored.status, 0, restored.stderr || restored.stdout);
});
