import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {
  classifyEnvFile,
  scanArtifactRoot,
  STUDENT_ENV_EXAMPLE_SNIPPET,
} from './lib/release-secret-guard.mjs';

test('classifyEnvFile rejects .env with fake APIFY secret (pack must fail)', () => {
  const fake =
    'VITE_SUPABASE_URL=http://127.0.0.1:8100\nAPIFY_API_TOKEN=apify_api_ABCDEFGHIJKLMNOPQRSTUVWXYZ0123\n';
  const verdict = classifyEnvFile('.env', fake);
  assert.equal(verdict.ok, false);
  assert.match(verdict.reason, /secret/i);
});

test('classifyEnvFile rejects empty .env path in distribution', () => {
  const verdict = classifyEnvFile('runtime/.env', '');
  assert.equal(verdict.ok, false);
  assert.equal(verdict.rule, 'env-path-forbidden');
});

test('classifyEnvFile accepts .env.example with empty / placeholder APIFY', () => {
  const okEmpty = classifyEnvFile('.env.example', 'APIFY_API_TOKEN=\n');
  assert.equal(okEmpty.ok, true);

  const okPlaceholder = classifyEnvFile(
    '.env.example',
    'APIFY_API_TOKEN=apify_api_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx\n',
  );
  assert.equal(okPlaceholder.ok, true);

  const okCole = classifyEnvFile('.env.example', 'APIFY_API_TOKEN=apify_api_COLE_O_SEU_AQUI\n');
  assert.equal(okCole.ok, true);
});

test('classifyEnvFile rejects .env.example that embeds a real-looking token', () => {
  const verdict = classifyEnvFile(
    '.env.example',
    'APIFY_API_TOKEN=apify_api_ABCDEFGHIJKLMNOPQRSTUVWXYZ0123\n',
  );
  assert.equal(verdict.ok, false);
  assert.equal(verdict.rule, 'env-example-secret');
});

test('scanArtifactRoot fails pack fixture that ships .env with secret', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'w25-secret-pack-'));
  try {
    await mkdir(path.join(root, 'runtime'), { recursive: true });
    await writeFile(path.join(root, 'runtime', 'ok.txt'), 'hello\n', 'utf8');
    await writeFile(
      path.join(root, 'runtime', '.env'),
      'APIFY_API_TOKEN=apify_api_FAKESECRET_PACK_TOKEN_VALUE99\n',
      'utf8',
    );
    const result = await scanArtifactRoot(root);
    assert.equal(result.ok, false);
    assert.ok(result.findings.some((f) => f.path.includes('.env')));
    // redaction: raw fake token must not appear in report snippets as full value if long
    for (const finding of result.findings) {
      assert.ok(!finding.snippet.includes('FAKESECRET_PACK_TOKEN_VALUE99') || finding.snippet.includes('[REDACTED]'));
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('scanArtifactRoot passes clean pack without env files', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'w25-clean-pack-'));
  try {
    await mkdir(path.join(root, 'runtime'), { recursive: true });
    await writeFile(path.join(root, 'runtime', 'manifest.json'), '{"ok":true}\n', 'utf8');
    await writeFile(
      path.join(root, '.env.example'),
      'APIFY_API_TOKEN=\nVITE_SUPABASE_URL=\n',
      'utf8',
    );
    const result = await scanArtifactRoot(root);
    assert.equal(result.ok, true, JSON.stringify(result.findings, null, 2));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('student env example snippet has no real token values', () => {
  assert.match(STUDENT_ENV_EXAMPLE_SNIPPET, /APIFY_API_TOKEN=/);
  assert.doesNotMatch(STUDENT_ENV_EXAMPLE_SNIPPET, /apify_api_[A-Za-z0-9]{16,}/);
  assert.match(STUDENT_ENV_EXAMPLE_SNIPPET, /revogue|gere outro|Settings/i);
});
