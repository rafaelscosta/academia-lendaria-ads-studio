import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = dirname(fileURLToPath(import.meta.url));
const appRoot = resolve(__dirname, '..');
const url = 'http://127.0.0.1:5198';
const endpoint = '**/api/local/projects/browser-project/review-timeline';

function event(type, state, revision, timestamp) {
  const skillRunId = `run-${revision}`;
  return {
    eventId: `event-${revision}`,
    type,
    state,
    actor: type === 'review.approved' || type === 'review.rejected'
      ? { kind: 'human', ref: 'local-review-boundary' }
      : { kind: 'system', ref: 'approval-saga' },
    timestamp,
    projectId: 'browser-project',
    skillRunId,
    proposalRevision: revision,
    reference: {
      kind: 'skill_run',
      id: skillRunId,
      href: `/projects/browser-project/journey?run=${skillRunId}`,
    },
    provenance: {
      source: 'artifact_approval_outbox',
      recordId: `record-${revision}`,
      privacyPolicyVersion: 'central-evidence-redaction.v1',
    },
  };
}

function snapshot(events) {
  return {
    schemaVersion: 'human-review-timeline-v1',
    readOnly: true,
    journeyRef: {
      schemaVersion: 'project-journey-v1',
      publicRelease: 'cohort-de-marketing@ff1e014',
    },
    events,
  };
}

const mixedEvents = [
  event('review.approved', 'done', 1, '2026-07-15T10:00:00.000Z'),
  event('review.rejected', 'rejected', 2, '2026-07-15T10:01:00.000Z'),
  event('review.changes_requested', 'failed', 3, '2026-07-15T10:02:00.000Z'),
  event('review.failed', 'failed', 4, '2026-07-15T10:03:00.000Z'),
];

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

async function proveViewport(browser, scenario) {
  const context = await browser.newContext({ viewport: scenario.viewport });
  const runtimeErrors = [];

  const mixedPage = await context.newPage();
  mixedPage.on('pageerror', (error) => runtimeErrors.push(error.message));
  mixedPage.on('console', (message) => {
    if (message.type() === 'error') runtimeErrors.push(message.text());
  });
  await mixedPage.route(endpoint, async (route) => {
    await new Promise((resolveWait) => setTimeout(resolveWait, 150));
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(snapshot(mixedEvents)) });
  });
  await mixedPage.goto(url);
  await mixedPage.getByText('Carregando histórico de revisão…').waitFor();
  await mixedPage.getByRole('heading', { name: 'Histórico de decisões' }).waitFor();
  for (const label of ['Aprovada', 'Rejeitada', 'Devolvida para correção', 'Falha registrada']) {
    assert.equal(await mixedPage.getByText(label, { exact: true }).count(), 1);
  }
  assert.equal(await mixedPage.getByRole('link', { name: 'Abrir revisão' }).count(), 4);
  assert.ok(await mixedPage.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));

  const emptyPage = await context.newPage();
  await emptyPage.route(endpoint, (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(snapshot([])),
  }));
  await emptyPage.goto(url);
  await emptyPage.getByText('Nenhuma decisão humana registrada.').waitFor();

  const errorPage = await context.newPage();
  await errorPage.route(endpoint, (route) => route.fulfill({ status: 503, body: '' }));
  await errorPage.goto(url);
  await errorPage.getByText('Histórico indisponível. Nenhum evento local foi usado como fallback.').waitFor();
  assert.deepEqual(runtimeErrors, []);
  await context.close();

  return {
    scenario: scenario.name,
    assertions: ['loading', 'empty', 'mixed-state', 'fail-closed-error', 'authorized-links', 'no-horizontal-overflow'],
    runtimeErrors,
  };
}

const vite = spawn(process.execPath, [
  resolve(appRoot, 'node_modules/vite/bin/vite.js'),
  '--config',
  resolve(appRoot, 'e2e/fixtures/story-17-w2/vite.config.mjs'),
  '--host', '127.0.0.1',
  '--port', '5198',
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
    { name: 'desktop', viewport: { width: 1440, height: 1000 } },
    { name: 'mobile', viewport: { width: 390, height: 844 } },
  ]) evidence.push(await proveViewport(browser, scenario));
  console.log(JSON.stringify({ story: '17.W2.1', result: 'PASS', evidence }, null, 2));
} catch (error) {
  console.error(viteOutput);
  throw error;
} finally {
  await browser?.close();
  vite.kill('SIGTERM');
}
