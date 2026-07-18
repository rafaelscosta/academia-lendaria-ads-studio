import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import {
  assertOutputsGlobsConsistency,
  collectOutputsGlobsMismatches,
} from './lib/outputs-globs-gate.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function loadJson(relativePath) {
  return JSON.parse(readFileSync(join(root, relativePath), 'utf8'));
}

test('outputs×artifactGlobs gate accepts current private + public alignment', () => {
  const privateCatalog = loadJson('data/skill-catalog.json');
  const privateRules = loadJson('data/skill-unlock-rules.json');
  const publicCatalog = loadJson('data/contracts/public-skill-catalog.1.0.0.json');
  const publicRules = loadJson('data/contracts/public-skill-unlock-rules.0.1.0.json');
  assert.equal(collectOutputsGlobsMismatches('private', privateCatalog, privateRules).length, 0);
  assert.equal(collectOutputsGlobsMismatches('public', publicCatalog, publicRules).length, 0);
  assert.doesNotThrow(() => assertOutputsGlobsConsistency('private', privateCatalog, privateRules));
  assert.doesNotThrow(() => assertOutputsGlobsConsistency('public', publicCatalog, publicRules));
});

test('outputs×artifactGlobs gate fails when a declared primaryArtifact has no glob (controlled sample)', () => {
  const catalog = {
    skills: [{ id: 'avatar-funil', primaryArtifacts: ['avatar'], outputs: ['avatar.md'] }],
  };
  const rules = {
    artifactGlobs: { projectBrief: ['project-brief.json'] },
    skills: { 'avatar-funil': { primaryArtifacts: ['avatar'] } },
  };
  const errors = collectOutputsGlobsMismatches('fixture', catalog, rules);
  assert.ok(errors.some((message) => /primaryArtifact "avatar"|without artifactGlobs/i.test(message)));
  assert.throws(
    () => assertOutputsGlobsConsistency('fixture', catalog, rules),
    /outputs×artifactGlobs mismatch/,
  );
});

test('outputs×artifactGlobs gate fails when an orphan glob has no skill reference (vice-versa sample)', () => {
  const catalog = {
    skills: [{ id: 'comecar', primaryArtifacts: [], outputs: [] }],
  };
  const rules = {
    artifactGlobs: {
      projectBrief: ['project-brief.json'],
      orphanFixtureType: ['orphan-fixture.md'],
    },
    skills: { comecar: { primaryArtifacts: [] } },
  };
  const errors = collectOutputsGlobsMismatches('fixture', catalog, rules);
  assert.ok(errors.some((message) => /orphanFixtureType|orphan glob/i.test(message)));
  assert.throws(
    () => assertOutputsGlobsConsistency('fixture', catalog, rules),
    /outputs×artifactGlobs mismatch/,
  );
});
