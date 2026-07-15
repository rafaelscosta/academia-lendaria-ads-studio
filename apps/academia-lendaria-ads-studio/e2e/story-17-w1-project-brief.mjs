import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = dirname(fileURLToPath(import.meta.url));
const appRoot = resolve(__dirname, '..');
const url = 'http://127.0.0.1:5197';

function publicBrief(slug) {
  const timestamp = '2026-07-15T00:00:00.000Z';
  return {
    schemaVersion: '1.0.0',
    id: `public-brief-${slug}`,
    workspaceId: 'public-workspace',
    projectId: `public-project-${slug}`,
    revision: 7,
    status: 'active',
    createdAt: timestamp,
    updatedAt: timestamp,
    data: { schemaVersion: '0.1.0', project: { slug, name: `Projeto ${slug.toUpperCase()}` } },
    fieldSources: {
      'project.slug': {
        source: slug === 'a' ? 'user' : 'artifact',
        confirmation: 'confirmed',
        sourceArtifactId: `artifacts/project-${slug}.json`,
        updatedAt: timestamp,
      },
    },
  };
}

async function waitForServer() {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // Vite ainda está iniciando.
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 125));
  }
  throw new Error(`Vite não respondeu em ${url}.`);
}

async function importBrief(page, brief) {
  await page.locator('#project-brief-file').setInputFiles({
    name: `${brief.data.project.slug}.json`,
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(brief)),
  });
  await page.locator('#import-result').waitFor({ state: 'visible' });
  await assertProject(page, brief.data.project.slug, brief.fieldSources['project.slug']);
}

async function assertProject(page, slug, provenance) {
  await assertText(page, '#project-id', `mock-project-${slug}`);
  await assertText(page, '#revision', '1');
  await assertText(page, '#provenance-source', provenance.source);
  await assertText(page, '#provenance-reference', provenance.sourceArtifactId);
}

async function assertText(page, selector, expected) {
  await page.locator(selector).waitFor({ state: 'visible' });
  assert.equal(await page.locator(selector).textContent(), expected);
}

const vite = spawn(process.execPath, [
  resolve(appRoot, 'node_modules/vite/bin/vite.js'),
  '--config',
  resolve(appRoot, 'e2e/fixtures/story-17-w1/vite.config.mjs'),
  '--host', '127.0.0.1',
  '--port', '5197',
], { cwd: appRoot, stdio: ['ignore', 'pipe', 'pipe'] });

let viteOutput = '';
vite.stdout.on('data', (chunk) => { viteOutput += chunk; });
vite.stderr.on('data', (chunk) => { viteOutput += chunk; });

let browser;
try {
  await waitForServer();
  browser = await chromium.launch({ headless: true });
  const evidence = [];
  for (const scenario of [
    { name: 'desktop', viewport: { width: 1280, height: 900 } },
    { name: 'mobile', viewport: { width: 390, height: 844 } },
  ]) {
    const context = await browser.newContext({ viewport: scenario.viewport });
    const page = await context.newPage();
    const runtimeErrors = [];
    page.on('pageerror', (error) => runtimeErrors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error') runtimeErrors.push(message.text()); });
    page.on('requestfailed', (request) => runtimeErrors.push(`${request.method()} ${request.url()} ${request.failure()?.errorText ?? ''}`));

    await page.goto(url, { waitUntil: 'networkidle' });
    await assertText(page, '#test-boundary', 'Mock persistent workspace — browser contract harness, não é autenticação Supabase.');
    const briefA = publicBrief('a');
    const briefB = publicBrief('b');
    await importBrief(page, briefA);

    await page.reload({ waitUntil: 'networkidle' });
    await assertProject(page, 'a', briefA.fieldSources['project.slug']);

    await importBrief(page, briefB);
    await page.locator('[data-project-id="mock-project-a"]').click();
    await assertProject(page, 'a', briefA.fieldSources['project.slug']);
    await page.locator('[data-project-id="mock-project-b"]').click();
    await assertProject(page, 'b', briefB.fieldSources['project.slug']);
    await page.locator('[data-project-id="mock-project-a"]').click();
    await assertProject(page, 'a', briefA.fieldSources['project.slug']);

    await page.locator('#logout').click();
    await assertText(page, '#logged-out p', 'Sessão encerrada. O repository persistente foi preservado.');
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('#login').click();
    await assertProject(page, 'a', briefA.fieldSources['project.slug']);

    assert.deepEqual(runtimeErrors, []);
    evidence.push({
      scenario: scenario.name,
      boundary: 'mock-persistent-workspace',
      assertions: ['canonical-v1-import', 'reload', 'A-B-A', 'logout-login', 'revision', 'provenance'],
      runtimeErrors,
    });
    await context.close();
  }
  console.log(JSON.stringify({ story: '17.W1.1', result: 'PASS', evidence }, null, 2));
} catch (error) {
  console.error(viteOutput);
  throw error;
} finally {
  await browser?.close();
  vite.kill('SIGTERM');
}
