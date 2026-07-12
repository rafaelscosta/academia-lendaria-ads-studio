import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { scanArtifact } from './verify-public-creative-factory.mjs';

async function fixture(files) {
  const root = await mkdtemp(path.join(tmpdir(), 'acf-scan-test-'));
  await Promise.all(Object.entries(files).map(([name, content]) => writeFile(path.join(root, name), content)));
  return root;
}

test('accepts the authorized copyright line in extensionless LICENSE', async () => {
  const root = await fixture({ LICENSE: 'MIT License\nCopyright (c) 2026 Rafael Costa\n' });
  try {
    const findings = await scanArtifact(root, { excludeEvidence: false });
    assert.deepEqual(findings.leaks, []);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('still detects a private term elsewhere in LICENSE', async () => {
  const root = await fixture({ LICENSE: 'Copyright (c) 2026 Rafael Costa\nPersona Rafael Costa\n' });
  try {
    const findings = await scanArtifact(root, { excludeEvidence: false });
    assert.deepEqual(findings.leaks, [{ path: 'LICENSE', term: 'rafael costa' }]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('scans extensionless NOTICE files', async () => {
  const root = await fixture({ NOTICE: 'brand-packs/academia must not ship' });
  try {
    const findings = await scanArtifact(root, { excludeEvidence: false });
    assert.deepEqual(findings.leaks, [{ path: 'NOTICE', term: 'brand-packs/academia' }]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
