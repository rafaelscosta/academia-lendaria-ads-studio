import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { buildPublicCreativeFactory, validatePublicBoundary } from './build-public-creative-factory.mjs';

const repoRoot = path.resolve(import.meta.dirname, '..');
const sourceRoot = path.join(repoRoot, '.claude', 'skills', 'ads-creative-factory');
const sourceManifest = path.join(sourceRoot, 'data', 'source-manifest.json');

async function temporaryManifest(mutator) {
  const root = await mkdtemp(path.join(tmpdir(), 'acf-rights-test-'));
  const manifestPath = path.join(root, 'source-manifest.json');
  const manifest = JSON.parse(await readFile(sourceManifest, 'utf8'));
  mutator(manifest);
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  return { root, manifestPath };
}

test('builds PASS only when every public file is cleared', async () => {
  const outputDir = await mkdtemp(path.join(tmpdir(), 'acf-pass-build-'));
  try {
    const result = await buildPublicCreativeFactory({ outputDir });
    assert.equal(result.manifest.publication.status, 'released');
    assert.equal(result.manifest.publication.verdict, 'PASS');
    assert.ok(result.manifest.files.every((entry) => entry.license.status === 'verified'));
    assert.ok(result.manifest.files.every((entry) => entry.redistribution.status === 'cleared'));
  } finally {
    await rm(outputDir, { recursive: true, force: true });
  }
});

test('rejects a released manifest with an unresolved public file', async () => {
  const fixture = await temporaryManifest((manifest) => {
    const source = manifest.files.find((entry) => entry.package === 'public' && entry.path.endsWith('.py'));
    source.redistribution = { status: 'pending' };
  });
  try {
    await assert.rejects(
      validatePublicBoundary({ sourceRoot, manifestPath: fixture.manifestPath }),
      /released manifest has 1 unresolved public file/,
    );
  } finally {
    await rm(fixture.root, { recursive: true, force: true });
  }
});

test('rejects a released manifest with a pending approval', async () => {
  const fixture = await temporaryManifest((manifest) => {
    manifest.publication.requiredApprovals = ['code redistribution'];
  });
  try {
    await assert.rejects(
      validatePublicBoundary({ sourceRoot, manifestPath: fixture.manifestPath }),
      /released manifest cannot have required approvals/,
    );
  } finally {
    await rm(fixture.root, { recursive: true, force: true });
  }
});
