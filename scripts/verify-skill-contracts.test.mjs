import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import {
  EXIT_MISMATCH,
  EXIT_OK,
  EXIT_USAGE,
  findMatchingFiles,
  loadSkillContracts,
  matchesArtifactGlob,
  parseArgs,
  resolveProjectPath,
  run,
  verifySkillContracts,
} from './verify-skill-contracts.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const fixtureProject = join(root, 'docs/stories/epic-23/evidence/23.W6.4-fixture-project');

test('parseArgs requires no hardcoded project default', () => {
  const opts = parseArgs(['--catalog-only']);
  assert.equal(opts.project, null);
  assert.equal(opts.catalogOnly, true);
  const withProject = parseArgs(['--project', 'my-slug', '--skills', 'a,b']);
  assert.equal(withProject.project, 'my-slug');
  assert.deepEqual(withProject.skills, ['a', 'b']);
});

test('matchesArtifactGlob handles * and nested paths', () => {
  assert.equal(matchesArtifactGlob('avatar.md', 'avatar.md'), true);
  assert.equal(matchesArtifactGlob('espiao/dossie-fitflow.md', 'espiao/dossie-*.md'), true);
  assert.equal(matchesArtifactGlob('espiao/other.txt', 'espiao/dossie-*.md'), false);
  assert.equal(matchesArtifactGlob('pesquisa-avatar-2026-07/relatorio-avatar.md', 'pesquisa-avatar-*/relatorio-avatar.md'), true);
});

test('findMatchingFiles filters by pattern', () => {
  const files = ['avatar.md', 'espiao/dossie-fitflow.md', 'copy.md'];
  assert.deepEqual(findMatchingFiles(files, 'espiao/dossie-*.md'), ['espiao/dossie-fitflow.md']);
});

test('loadSkillContracts derives skills from catalog (not fixed 6)', () => {
  const { contracts } = loadSkillContracts({
    catalogPath: join(root, 'data/skill-catalog.json'),
    rulesPath: join(root, 'data/skill-unlock-rules.json'),
  });
  assert.ok(contracts.length > 6, `expected >6 catalog skills, got ${contracts.length}`);
  assert.ok(contracts.every((c) => typeof c.id === 'string' && c.id.length > 0));
  assert.ok(contracts.some((c) => c.id === 'avatar-funil'));
  // Must not be limited to the old hardcoded set alone.
  assert.ok(contracts.some((c) => c.id === 'design-md' || c.id === 'whatsapp-funil' || c.id === 'ads-creative-factory'));
});

test('fixture project: avatar + offerbook pass; copy fails (exit 1)', () => {
  const { contracts } = loadSkillContracts({
    catalogPath: join(root, 'data/skill-catalog.json'),
    rulesPath: join(root, 'data/skill-unlock-rules.json'),
    skillFilter: ['avatar-funil', 'offerbook', 'copy-funil'],
  });
  const bound = contracts.map((c) => ({ ...c, skillMdAbs: resolve(root, c.skillPath) }));
  const result = verifySkillContracts({
    contracts: bound,
    projectPath: fixtureProject,
    root,
  });
  assert.equal(result.ok, false);
  assert.ok(result.failed >= 1);
  const messages = result.checks.map((c) => c.message).join('\n');
  assert.match(messages, /avatar-funil.*artifact "avatar" present/i);
  assert.match(messages, /offerbook.*artifact "offerbook" present/i);
  assert.match(messages, /copy-funil.*artifact "copy" missing/i);
});

test('fixture project: filtered skills with present artifacts pass (exit 0)', () => {
  const code = run(
    [
      '--project',
      fixtureProject,
      '--skills',
      'avatar-funil,offerbook,espiao-do-concorrente',
    ],
    {
      root,
      stdout: () => {},
      stderr: () => {},
    },
  );
  assert.equal(code, EXIT_OK);
});

test('missing --project without --catalog-only → usage exit 2', () => {
  const code = run([], { root, stdout: () => {}, stderr: () => {} });
  assert.equal(code, EXIT_USAGE);
});

test('catalog-only validates SKILL.md presence without project', () => {
  const code = run(['--catalog-only', '--skills', 'avatar-funil,comecar'], {
    root,
    stdout: () => {},
    stderr: () => {},
  });
  assert.equal(code, EXIT_OK);
});

test('resolveProjectPath does not invent academia-fit', () => {
  assert.throws(() => resolveProjectPath('__does-not-exist-slug__', { root }), /not found/i);
  assert.equal(resolveProjectPath(fixtureProject, { root }), resolve(fixtureProject));
});

test('controlled temp project missing primary → EXIT_MISMATCH', () => {
  const dir = mkdtempSync(join(tmpdir(), 'w64-verify-'));
  try {
    // empty project
    mkdirSync(join(dir, 'nested'), { recursive: true });
    writeFileSync(join(dir, 'readme.txt'), 'no skill artifacts');
    const code = run(
      ['--project', dir, '--skills', 'avatar-funil'],
      { root, stdout: () => {}, stderr: () => {} },
    );
    assert.equal(code, EXIT_MISMATCH);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('source has no hardcoded projetos/academia-fit default path', async () => {
  const { readFileSync } = await import('node:fs');
  const source = readFileSync(join(root, 'scripts/verify-skill-contracts.mjs'), 'utf8');
  assert.equal(
    /projetos\/academia-fit/.test(source),
    false,
    'script must not hardcode projetos/academia-fit',
  );
  assert.equal(
    /const CONTRACTS\s*=\s*\[/.test(source),
    false,
    'script must not keep a fixed CONTRACTS array',
  );
});
