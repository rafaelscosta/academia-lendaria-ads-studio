import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createTrafficPilotFixture, TRAFFIC_PILOT } from './fixtures/traffic-pilot/fixture.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const appRoot = resolve(__dirname, '..');
const repoRoot = resolve(appRoot, '../..');
const evidenceDir = resolve(appRoot, 'design-qa-evidence/epic-14');
const studioUrl = process.env.MARKETING_STUDIO_URL ?? 'http://127.0.0.1:5177';
const campaignUrl = `${studioUrl}/projects/${TRAFFIC_PILOT.projectId}/campaigns/${TRAFFIC_PILOT.campaignId}/creatives`;
const designFixture = `---
name: Marca Piloto Epic 14
description: Identidade clara, humana e precisa para educação de gestores de tráfego.
colors:
  primary: '#D84C3F'
  secondary: '#2D6D68'
  background: '#FAFAF7'
  text: '#171719'
  accent: '#E9B33F'
typography:
  display: { fontFamily: 'Instrument Serif' }
  body: { fontFamily: 'Inter Tight' }
---

## Overview

Sistema visual confirmado pelo operador para o piloto do Epic 14.
`;
const sha256 = (content) => createHash('sha256').update(content).digest('hex');
const evidence = {
  schemaVersion: '1.0.0', generatedAt: new Date().toISOString(),
  fixture: { projectId: TRAFFIC_PILOT.projectId, campaignId: TRAFFIC_PILOT.campaignId, projectSlug: TRAFFIC_PILOT.projectSlug },
  scenarios: [], gates: {},
};

async function authenticate(page) {
  await page.goto(studioUrl, { waitUntil: 'domcontentloaded' });
  const form = page.locator('form').filter({ has: page.getByRole('button', { name: 'Entrar', exact: true }) });
  await form.getByLabel('E-mail').fill(TRAFFIC_PILOT.email);
  await form.getByLabel('Senha').fill(TRAFFIC_PILOT.password);
  await form.getByRole('button', { name: 'Entrar', exact: true }).click();
  await page.waitForFunction(() => Object.keys(localStorage).some((key) => key.startsWith('sb-') && key.endsWith('-auth-token')), undefined, { timeout: 15_000 });
}

async function openBuilder(page) {
  await page.goto(campaignUrl, { waitUntil: 'domcontentloaded' });
  const create = page.getByRole('button', { name: 'Criar pack', exact: true });
  await create.waitFor({ timeout: 30_000 });
  await create.click();
  await page.getByText('DESIGN.md confirmado', { exact: true }).waitFor();
  await page.getByRole('checkbox', { name: /Confirmo que tenho direito/ }).check();
  await page.getByRole('button', { name: 'Revisar identidade', exact: true }).click();
  await page.getByLabel('Prévia do Brand Pack').waitFor({ timeout: 30_000 });
}

async function browserScenario(browser, name, viewport, save) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
  await authenticate(page);
  await openBuilder(page);
  if (!save) {
    await page.waitForFunction(() => {
      const select = document.querySelector('select[aria-label="Brand pack"]');
      return select instanceof HTMLSelectElement && select.value === 'marca-piloto-epic-14';
    }, undefined, { timeout: 15_000 }).catch(() => {
      throw new Error('mobile: novo contexto não retomou o Brand Pack persistido.');
    });
  }
  if (save) {
    await page.getByRole('button', { name: 'Salvar e ativar', exact: true }).click();
    const selected = page.getByLabel('Brand pack', { exact: true });
    await page.getByRole('option', { name: 'Marca Piloto Epic 14 (projeto)' }).waitFor({ state: 'attached', timeout: 30_000 });
    if (await selected.inputValue() !== 'marca-piloto-epic-14') throw new Error('Pack salvo não ficou selecionado.');
    await page.getByRole('button', { name: 'Criar pack', exact: true }).click();
    await page.getByLabel('Prévia do Brand Pack').waitFor();
  }
  const layout = await page.evaluate(() => {
    const builder = document.querySelector('.cms-brand-pack-builder');
    const rect = builder?.getBoundingClientRect();
    return {
      horizontalOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      builderVisible: Boolean(rect && rect.width > 0 && rect.height > 0),
      builderInsideViewport: Boolean(rect && rect.left >= 0 && rect.right <= document.documentElement.clientWidth + 1),
      previewVisible: Boolean(document.querySelector('.cms-brand-pack-preview')),
    };
  });
  if (layout.horizontalOverflow || !layout.builderVisible || !layout.builderInsideViewport || !layout.previewVisible) {
    throw new Error(`${name}: layout inválido ${JSON.stringify(layout)}`);
  }
  if (name === 'mobile') {
    await page.locator('.cms-brand-pack-preview').scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, -80));
    const overlap = await page.evaluate(() => {
      const header = document.querySelector('.asx-topbar')?.getBoundingClientRect();
      const preview = document.querySelector('.cms-brand-pack-preview')?.getBoundingClientRect();
      return Boolean(header && preview && header.bottom > preview.top && header.top < preview.bottom);
    });
    if (overlap) throw new Error('mobile: header sobrepõe a prévia do Brand Pack.');
  }
  const screenshot = `brand-pack-${name}.png`;
  await page.screenshot({ path: resolve(evidenceDir, screenshot), fullPage: name === 'desktop' });
  evidence.scenarios.push({ name, viewport, screenshot, ...layout, consoleErrors });
  if (consoleErrors.length) throw new Error(`${name}: console errors: ${consoleErrors.join(' | ')}`);
  await context.close();
}

async function waitForPersistedBrandSelection(fixture, packId) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    const result = await fixture.admin
      .from('campaign_plan_revisions')
      .select('data')
      .eq('campaign_id', TRAFFIC_PILOT.campaignId)
      .order('revision', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (result.error) throw result.error;
    if (result.data?.data?.creativeFactorySelection?.brandPackId === packId) return;
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 250));
  }
  throw new Error('desktop: seleção do Brand Pack não foi persistida antes do cenário mobile.');
}

await mkdir(evidenceDir, { recursive: true });
const fixture = await createTrafficPilotFixture();
await writeFile(resolve(fixture.projectRoot, 'DESIGN.md'), designFixture, 'utf8');
const designArtifact = await fixture.admin.from('project_artifacts').insert({
  id: '85000000-0000-0000-0000-000000000034', workspace_id: fixture.workspaceId,
  project_id: fixture.projectId, artifact_type: 'design', title: 'Design confirmado Epic 14',
  path: 'DESIGN.md', format: 'markdown', state: 'confirmed', verification: 'confirmed', source: 'filesystem',
  content: designFixture, content_hash: sha256(designFixture),
});
if (designArtifact.error) throw designArtifact.error;

const browser = await chromium.launch({ headless: true });
try {
  await browserScenario(browser, 'desktop', { width: 1440, height: 1000 }, true);
  await waitForPersistedBrandSelection(fixture, 'marca-piloto-epic-14');
  await browserScenario(browser, 'mobile', { width: 390, height: 844 }, false);
} finally {
  await browser.close();
}

const packRoot = resolve(fixture.projectRoot, 'brand-pack');
const pack = JSON.parse(await readFile(resolve(packRoot, 'pack.json'), 'utf8'));
const skillRoot = resolve(repoRoot, '.claude/skills/ads-creative-factory');
const doctorRaw = execFileSync('python3', [resolve(skillRoot, 'scripts/doctor.py'), '--json', '--pack-only', '--pack', resolve(packRoot, 'pack.json'), '--type', 'brand'], { cwd: repoRoot, encoding: 'utf8' });
const doctor = JSON.parse(doctorRaw);
const cliRoot = await mkdtemp(resolve(tmpdir(), 'epic-14-cli-'));
try {
  const cliRaw = execFileSync('python3', [
    resolve(skillRoot, 'scripts/build_brand_pack.py'), '--design', resolve(packRoot, 'assets/DESIGN.md'),
    '--output', resolve(cliRoot, 'brand-pack'), '--rights-notice', 'Piloto sintético autorizado somente para validação local.', '--json',
  ], { cwd: repoRoot, encoding: 'utf8' });
  const cli = JSON.parse(cliRaw);
  evidence.gates.cli = { status: cli.status, id: cli.id, paletteMatches: JSON.stringify(cli.palette) === JSON.stringify(pack.palette) };
} finally {
  await rm(cliRoot, { recursive: true, force: true });
}
const runnerRaw = execFileSync(resolve(appRoot, 'node_modules/.bin/tsx'), [resolve(__dirname, 'epic-14-runner-probe.ts'), repoRoot, fixture.projectSlug, pack.id], { cwd: appRoot, encoding: 'utf8' });
evidence.gates.doctor = { status: doctor.status ?? 'ok', packId: pack.id };
evidence.gates.runner = JSON.parse(runnerRaw);
evidence.gates.filesystem = {
  packSha256: sha256(await readFile(resolve(packRoot, 'pack.json'))),
  previewSha256: sha256(await readFile(resolve(packRoot, 'preview.html'))),
  sourceSha256: sha256(await readFile(resolve(packRoot, 'assets/DESIGN.md'))),
  absolutePathLeak: JSON.stringify(pack).includes(repoRoot),
};
if (evidence.gates.cli.status !== 'valid' || !evidence.gates.cli.paletteMatches) throw new Error('Paridade CLI falhou.');
if (evidence.gates.runner.status !== 'PASS' || evidence.gates.runner.brandPack !== pack.id) throw new Error('Probe do runner falhou.');
if (evidence.gates.filesystem.absolutePathLeak) throw new Error('Pack persistido contém path absoluto.');
await writeFile(resolve(evidenceDir, 'run.json'), `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
console.log(JSON.stringify({ status: 'PASS', evidence: 'design-qa-evidence/epic-14/run.json', packId: pack.id }));
