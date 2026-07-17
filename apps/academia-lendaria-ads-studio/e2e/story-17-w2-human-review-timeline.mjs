import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = dirname(fileURLToPath(import.meta.url));
const appRoot = resolve(__dirname, '..');
const url = 'http://127.0.0.1:5198';
const journeyUrl = `${url}/projects/demo-project-academia-lendaria/journey`;
const demoEmail = ['demo', '@academialendaria.local'].join('');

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

async function authenticate(page) {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  const enter = page.getByRole('button', { name: 'Entrar', exact: true });
  if (!await enter.isVisible().catch(() => false)) return;
  await page.getByLabel('E-mail').fill(demoEmail);
  await page.getByLabel('Senha').fill('adsfactory');
  await enter.click();
  await enter.waitFor({ state: 'hidden' });
}

async function proveViewport(browser, scenario) {
  const context = await browser.newContext({ viewport: scenario.viewport });
  const runtimeErrors = [];

  const mixedPage = await context.newPage();
  mixedPage.on('pageerror', (error) => runtimeErrors.push(error.message));
  mixedPage.on('console', (message) => {
    if (message.type() === 'error') runtimeErrors.push(message.text());
  });
  await authenticate(mixedPage);
  await mixedPage.goto(`${journeyUrl}?timeline=mixed`, { waitUntil: 'domcontentloaded' });
  await mixedPage.getByText('Carregando histórico de revisão…').waitFor();
  await mixedPage.getByRole('heading', { name: 'Mapa do trabalho' }).waitFor();
  await mixedPage.getByRole('heading', { name: 'Histórico de decisões' }).waitFor();
  assert.equal(await mixedPage.getByText('Aprovada', { exact: true }).count(), 1);
  assert.equal(await mixedPage.getByText('Rejeitada', { exact: true }).count(), 1);
  assert.equal(await mixedPage.getByText('Falha registrada', { exact: true }).count(), 2);
  assert.equal(await mixedPage.getByRole('link', { name: 'Abrir revisão' }).count(), 4);
  assert.equal(await mixedPage.getByRole('status', { name: 'Jornada indisponível' }).count(), 0);
  assert.ok(await mixedPage.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
  await mixedPage.getByRole('link', { name: 'Abrir revisão' }).first().click();
  await mixedPage.waitForURL(/\?run=run-1$/);
  const selectedReview = mixedPage.getByRole('status', { name: 'Revisão selecionada' });
  await selectedReview.waitFor();
  assert.match(await selectedReview.innerText(), /Aprovada.*Revisão 1.*Execução run-1/s);
  assert.equal(await mixedPage.locator('li[aria-current="true"]').count(), 1);

  const emptyPage = await context.newPage();
  await authenticate(emptyPage);
  await emptyPage.goto(`${journeyUrl}?timeline=empty`);
  await emptyPage.getByRole('heading', { name: 'Mapa do trabalho' }).waitFor();
  await emptyPage.getByText('Nenhuma decisão humana registrada.').waitFor();

  const errorPage = await context.newPage();
  await authenticate(errorPage);
  await errorPage.goto(`${journeyUrl}?timeline=error`);
  await errorPage.getByRole('heading', { name: 'Mapa do trabalho' }).waitFor();
  await errorPage.getByText('Histórico indisponível. Nenhum evento local foi usado como fallback.').waitFor();

  const foreignPage = await context.newPage();
  await authenticate(foreignPage);
  await foreignPage.goto(`${journeyUrl}?run=foreign-run`);
  await foreignPage.getByRole('heading', { name: 'Mapa do trabalho' }).waitFor();
  await foreignPage.getByText('Histórico indisponível. Nenhum evento local foi usado como fallback.').waitFor();
  assert.deepEqual(runtimeErrors, []);
  await context.close();

  return {
    scenario: scenario.name,
    assertions: ['completed-journey-map', 'loading', 'empty', 'mixed-state', 'fail-closed-error', 'authorized-link-click', 'selected-review-context', 'foreign-run-fail-closed', 'no-horizontal-overflow'],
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
