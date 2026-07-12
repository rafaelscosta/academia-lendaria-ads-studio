import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import { chromium } from 'playwright';
import { createTrafficPilotFixture, TRAFFIC_PILOT } from './fixtures/traffic-pilot/fixture.mjs';

const execFileAsync = promisify(execFile);
const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = resolve(appRoot, '../..');
const skillRoot = resolve(repoRoot, '.claude/skills/ads-creative-factory');
const evidenceDir = process.env.E2E_EVIDENCE_DIR ?? resolve(repoRoot, 'dist/ads-creative-factory/evidence');
const studioUrl = process.env.MARKETING_STUDIO_URL ?? 'http://127.0.0.1:5177';
const campaignUrl = `${studioUrl}/projects/${TRAFFIC_PILOT.projectId}/campaigns/${TRAFFIC_PILOT.campaignId}/creatives`;
const FIXED_DATE = '2026-07-12T00:00:00.000Z';
const BRANDS = ['brand-alpha', 'brand-beta'];
const VIEWPORTS = [['desktop', { width: 1440, height: 1000 }], ['mobile', { width: 390, height: 844 }]];

const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const repoRelative = (value) => relative(repoRoot, value).split('/').join('/');

async function renderWithCli(id) {
  const pack = resolve(skillRoot, 'fixtures/packs', id);
  const imagePath = resolve(evidenceDir, 'assets', `${id}.png`);
  const captionPath = resolve(evidenceDir, 'assets', `${id}-legenda.md`);
  const backgroundPath = resolve(evidenceDir, 'assets', `${id}-background.png`);
  const env = { ...process.env, ACF_BRAND_PACK: pack, ACF_OUT_DIR: resolve(evidenceDir, 'runtime'), PYTHONDONTWRITEBYTECODE: '1' };
  delete env.OPENAI_API_KEY;
  delete env.CODEX_API_KEY;

  const doctor = await execFileAsync('python3', [resolve(skillRoot, 'scripts/doctor.py'), '--json', '--pack-only', '--pack', pack, '--type', 'brand'], { cwd: repoRoot, env, maxBuffer: 128_000 });
  const diagnosis = JSON.parse(doctor.stdout);
  assert.equal(diagnosis.status, 'ready');

  const code = [
    'import json, os, sys',
    'from pathlib import Path',
    'from PIL import Image',
    `sys.path.insert(0, ${JSON.stringify(resolve(skillRoot, 'scripts'))})`,
    'import alib, typeset',
    'brand = alib.load_brand()',
    `bg = Path(${JSON.stringify(backgroundPath)})`,
    `out = Path(${JSON.stringify(imagePath)})`,
    "Image.new('RGB', (1080, 1350), alib.hex_to_rgb(brand['palette']['background'])).save(bg)",
    "copy = {'eyebrow':'SYNTHETIC PACK', 'headline':'A clear next step', 'emphasis_word':'clear', 'sub':brand['identity']['description'], 'cta':'Review'}",
    "typeset.render_creative(str(bg), copy, str(out), H=1350, brand=brand)",
    "print(json.dumps({'id':brand['id'], 'displayName':brand['identity']['display_name'], 'tone':brand['voice']['tone'], 'bytes':out.stat().st_size}))",
  ].join('; ');
  const rendered = await execFileAsync('python3', ['-c', code], { cwd: repoRoot, env, maxBuffer: 128_000 });
  const metadata = JSON.parse(rendered.stdout);
  const image = await readFile(imagePath);
  const caption = `${metadata.displayName}: ${metadata.tone}. Próximo passo: revisar a peça e registrar a decisão humana.`;
  await writeFile(captionPath, `# ${metadata.displayName}\n\n${caption}\n`);
  return {
    ...metadata,
    caption,
    image,
    imagePath,
    captionPath,
    imageSha256: sha256(image),
    doctorSha256: sha256(doctor.stdout),
  };
}

async function authenticate(page) {
  await page.goto(studioUrl, { waitUntil: 'domcontentloaded' });
  const form = page.locator('form').filter({ has: page.getByRole('button', { name: 'Entrar', exact: true }) });
  await form.waitFor({ state: 'visible', timeout: 30_000 });
  await form.getByLabel('E-mail').fill(TRAFFIC_PILOT.email);
  await form.getByLabel('Senha').fill(TRAFFIC_PILOT.password);
  await form.getByRole('button', { name: 'Entrar', exact: true }).click();
  await page.waitForFunction(() => Object.keys(localStorage).some((key) => key.startsWith('sb-') && key.endsWith('-auth-token')), undefined, { timeout: 10_000 });
}

function manifestFor(brand, projectId, campaignId) {
  const suffix = brand.id === 'brand-alpha' ? 'a' : 'b';
  const batchId = suffix.repeat(16);
  return {
    schemaVersion: '1.0.0', batchId, projectId, campaignId,
    productionSkillId: 'ads-creative-factory', status: 'ready_for_review', createdAt: FIXED_DATE,
    outputRoot: 'criativos/factory',
    items: [{
      id: `creative-${suffix}`, status: 'ready', archetype: 'dark_editorial',
      headline: 'A clear next step', caption: brand.caption, linkDescription: 'Revisão humana obrigatória', cta: 'Review',
      promptSanitized: `brand=${brand.id}; archetype=dark_editorial`,
      promptSha256: sha256(`brand=${brand.id}; archetype=dark_editorial`), gate: { verdict: 'pass' }, review: { verdict: 'approved' },
      assets: [{ id: `asset-${suffix}`, format: 'feed', width: 1080, height: 1350, sha256: brand.imageSha256, bytes: brand.image.length }],
    }],
  };
}

async function persistReview(fixture, brand) {
  const current = await fixture.admin.from('campaign_plan_revisions').select('id,data').eq('campaign_id', TRAFFIC_PILOT.campaignId).order('revision', { ascending: false }).limit(1).maybeSingle();
  if (current.error) throw current.error;
  const manifest = manifestFor(brand, TRAFFIC_PILOT.projectId, TRAFFIC_PILOT.campaignId);
  const basePlan = current.data?.data ?? {
    schemaVersion: '1.0.0',
    id: '86000000-0000-0000-0000-000000000031',
    projectId: TRAFFIC_PILOT.projectId,
    campaignId: TRAFFIC_PILOT.campaignId,
    revision: 1,
    sourceBrief: { id: TRAFFIC_PILOT.briefId, revision: 1 },
    platform: 'meta',
    objective: 'sales',
    landingPageUrl: 'https://fixture.local/oferta',
    budget: { daily: 50, periodDays: 7, currency: 'BRL' },
    angles: [],
    finalists: [],
    tracking: { status: 'OK', criticalItemsConfirmed: true, checks: {} },
    structure: { mode: 'fixture' },
    manualSubmission: { status: 'not_ready' },
    overrides: {},
  };
  const data = {
    ...basePlan,
    creativeFactory: {
      jobId: manifest.batchId,
      brandPackId: brand.id,
      outputRoot: 'criativos/factory',
      batchId: manifest.batchId,
      status: 'review',
      manifest,
      selectedItemIds: [],
    },
    updatedAt: FIXED_DATE,
  };
  const updated = current.data
    ? await fixture.admin.from('campaign_plan_revisions').update({ data, updated_at: FIXED_DATE }).eq('id', current.data.id)
    : await fixture.admin.from('campaign_plan_revisions').insert({
        workspace_id: TRAFFIC_PILOT.workspaceId,
        project_id: TRAFFIC_PILOT.projectId,
        campaign_id: TRAFFIC_PILOT.campaignId,
        revision: 1,
        schema_version: '1.0.0',
        data,
        created_at: FIXED_DATE,
        updated_at: FIXED_DATE,
      });
  if (updated.error) throw updated.error;
  return manifest;
}

async function validatePanel(browser, fixture, brand, viewportName, viewport) {
  const manifest = await persistReview(fixture, brand);
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const consoleErrors = [];
  const requestFailures = [];
  page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
  page.on('requestfailed', (request) => {
    const detail = request.failure()?.errorText ?? '';
    if (!detail.includes('ERR_ABORTED')) requestFailures.push(`${request.method()} ${request.url()} ${detail}`);
  });
  await page.route('**/api/local/creative-factory/batches/*/assets/*', async (route) => {
    await route.fulfill({ status: 200, contentType: 'image/png', body: brand.image });
  });
  await authenticate(page);
  const catalogs = await page.evaluate(async () => {
    const load = async (type) => {
      const response = await fetch(`/api/local/creative-factory/packs?type=${type}`);
      return { status: response.status, payload: await response.json() };
    };
    return { brand: await load('brand'), persona: await load('persona') };
  });
  assert.equal(catalogs.brand.status, 200);
  assert.equal(catalogs.persona.status, 200);
  assert.ok(catalogs.brand.payload.packs.some((pack) => pack.id === brand.id));
  assert.ok(catalogs.brand.payload.packs.every((pack) => !('path' in pack)));
  assert.ok(catalogs.persona.payload.packs.every((pack) => !('path' in pack)));
  await page.goto(campaignUrl, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: '1 criativos gerados' }).waitFor({ timeout: 30_000 });
  await page.getByText(`Pack: ${brand.id}`, { exact: false }).waitFor();
  await page.getByText(brand.caption, { exact: true }).waitFor();
  const image = page.locator('.cms-factory-card img').first();
  await image.waitFor({ state: 'visible' });
  const state = await page.evaluate(() => {
    const creative = document.querySelector('.cms-factory-card img');
    return {
      imageComplete: creative?.complete,
      naturalWidth: creative?.naturalWidth,
      naturalHeight: creative?.naturalHeight,
      horizontalOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      hasReview: document.body.innerText.includes('Revisão humana'),
      hasAutoPublish: /publicar automaticamente|publicação automática disponível/i.test(document.body.innerText),
    };
  });
  assert.equal(state.imageComplete, true);
  assert.equal(state.naturalWidth, 1080);
  assert.equal(state.naturalHeight, 1350);
  assert.equal(state.horizontalOverflow, false);
  assert.equal(state.hasReview, true);
  assert.equal(state.hasAutoPublish, false);
  assert.deepEqual(consoleErrors, []);
  assert.deepEqual(requestFailures, []);
  const screenshot = resolve(evidenceDir, `${brand.id}-${viewportName}.png`);
  await page.screenshot({ path: screenshot, fullPage: true });
  await context.close();
  return {
    brand: brand.id,
    viewport: viewportName,
    screenshot: repoRelative(screenshot),
    manifestBatchId: manifest.batchId,
    catalog: { brands: catalogs.brand.payload.packs.length, personas: catalogs.persona.payload.packs.length, pathsExposed: false },
    ...state,
    consoleErrors,
    requestFailures,
  };
}

await mkdir(resolve(evidenceDir, 'assets'), { recursive: true });
const brands = [];
for (const id of BRANDS) brands.push(await renderWithCli(id));
assert.notEqual(brands[0].imageSha256, brands[1].imageSha256, 'brand packs produziram a mesma imagem');
assert.notEqual(brands[0].caption, brands[1].caption, 'brand packs produziram a mesma legenda');

const fixture = await createTrafficPilotFixture();
const browser = await chromium.launch({ headless: true });
const panel = [];
try {
  for (const brand of brands) {
    for (const [name, viewport] of VIEWPORTS) panel.push(await validatePanel(browser, fixture, brand, name, viewport));
  }
} finally {
  await browser.close();
  await fixture.cleanup();
}

const evidence = {
  schemaVersion: '1.0.0', generatedAt: FIXED_DATE, lane: 'python-engine-cli-and-real-panel',
  codexPolicy: 'local CLI session only; OPENAI_API_KEY and CODEX_API_KEY removed',
  brands: brands.map((brand) => ({
    id: brand.id, displayName: brand.displayName, caption: brand.caption,
    image: repoRelative(brand.imagePath), captionPath: repoRelative(brand.captionPath),
    imageSha256: brand.imageSha256, bytes: brand.image.length, doctorSha256: brand.doctorSha256,
  })),
  panel,
};
await writeFile(resolve(evidenceDir, 'e2e.json'), `${JSON.stringify(evidence, null, 2)}\n`);
console.log(JSON.stringify(evidence, null, 2));
