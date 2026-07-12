import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright';

import { createTrafficPilotFixture, TRAFFIC_PILOT } from './fixtures/traffic-pilot/fixture.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const appRoot = resolve(__dirname, '..');
const repoRoot = resolve(appRoot, '../..');
const evidenceDir = resolve(appRoot, 'design-qa-evidence/epic-15');
const generatedEvidenceDir = resolve(evidenceDir, 'generated');
const studioUrl = process.env.MARKETING_STUDIO_URL ?? 'http://127.0.0.1:5177';
const campaignUrl = `${studioUrl}/projects/${TRAFFIC_PILOT.projectId}/campaigns/${TRAFFIC_PILOT.campaignId}/creatives`;
const curationUrl = `${studioUrl}/projects/${TRAFFIC_PILOT.projectId}/campaigns/${TRAFFIC_PILOT.campaignId}/curation`;

const designFixture = `---
name: Marca Integrada Epic 15
description: Identidade editorial clara para uma validacao sintetica de operacao de trafego.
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

Sistema visual sintetico confirmado para a validacao integrada do Epic 15.
`;

const evidence = {
  schemaVersion: '1.0.0',
  epic: '15',
  story: '15.W1.1',
  generatedAt: new Date().toISOString(),
  fixture: {
    projectId: TRAFFIC_PILOT.projectId,
    campaignId: TRAFFIC_PILOT.campaignId,
    projectSlug: TRAFFIC_PILOT.projectSlug,
  },
  flow: {},
  job: {},
  review: {},
  promotion: {},
  privacy: {},
};

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

function pngDimensions(buffer) {
  assert.equal(buffer.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'Asset promovido nao e PNG.');
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

async function authenticate(page) {
  await page.goto(studioUrl, { waitUntil: 'domcontentloaded' });
  const form = page.locator('form').filter({ has: page.getByRole('button', { name: 'Entrar', exact: true }) });
  await form.waitFor({ state: 'visible', timeout: 30_000 });
  await form.getByLabel('E-mail').fill(TRAFFIC_PILOT.email);
  await form.getByLabel('Senha').fill(TRAFFIC_PILOT.password);
  await form.getByRole('button', { name: 'Entrar', exact: true }).click();
  await page.waitForFunction(
    () => Object.keys(localStorage).some((key) => key.startsWith('sb-') && key.endsWith('-auth-token')),
    undefined,
    { timeout: 15_000 },
  );
}

async function ensureFinalists(page, fixture) {
  await page.goto(curationUrl, { waitUntil: 'domcontentloaded' });
  const form = page.locator('.cms-finalist-form');
  await form.waitFor({ state: 'visible', timeout: 30_000 });
  const finalists = [
    ['Pare de operar aquisicao no escuro', 'Uma rotina clara transforma dados confirmados em uma decisao semanal.'],
    ['A decisao semanal que protege sua verba', 'Leia os sinais, escolha uma alavanca e preserve a decisao humana.'],
  ];
  for (const [hook, copy] of finalists) {
    await form.getByLabel('Hook').fill(hook);
    await form.getByLabel('Copy').fill(copy);
    await form.getByLabel('Formato').selectOption('feed');
    await form.getByRole('button', { name: 'Adicionar finalista', exact: true }).click();
    await page.getByText(hook, { exact: true }).waitFor();
  }
  const expectedHooks = finalists.map(([hook]) => hook);
  const deadline = Date.now() + 30_000;
  let persistedHooks = [];
  while (Date.now() < deadline) {
    const result = await fixture.admin
      .from('campaign_plan_revisions')
      .select('data')
      .eq('campaign_id', TRAFFIC_PILOT.campaignId)
      .order('revision', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (result.error) throw result.error;
    persistedHooks = (result.data?.data?.finalists ?? []).map((item) => item.hook);
    if (expectedHooks.every((hook) => persistedHooks.includes(hook))) break;
    await page.waitForTimeout(250);
  }
  assert.equal(
    expectedHooks.every((hook) => persistedHooks.includes(hook)),
    true,
    `Finalistas nao persistiram antes da navegacao: ${JSON.stringify(persistedHooks)}`,
  );
  evidence.flow.finalists = finalists.map(([hook]) => hook);
}

async function createBrandPack(page) {
  await page.goto(campaignUrl, { waitUntil: 'domcontentloaded' });
  const create = page.getByRole('button', { name: 'Criar pack', exact: true });
  await create.waitFor({ timeout: 30_000 });
  await create.click();
  await page.getByText('DESIGN.md confirmado', { exact: true }).waitFor();
  await page.getByLabel('Nome da marca').fill('Marca Integrada Epic 15');
  await page.getByRole('checkbox', { name: /Confirmo que tenho direito/ }).check();
  await page.getByRole('button', { name: 'Revisar identidade', exact: true }).click();
  await page.getByLabel('Previa do Brand Pack').waitFor({ timeout: 30_000 }).catch(async () => {
    await page.getByLabel('Prévia do Brand Pack').waitFor({ timeout: 30_000 });
  });
  await page.getByRole('button', { name: 'Salvar e ativar', exact: true }).click();
  const select = page.getByLabel('Brand pack', { exact: true });
  await page.getByRole('option', { name: 'Marca Integrada Epic 15 (projeto)' }).waitFor({ state: 'attached', timeout: 30_000 });
  const packId = await select.inputValue();
  assert.equal(packId, 'marca-integrada-epic-15');
  evidence.flow.brandPack = { id: packId, source: 'project', path: `projetos/${TRAFFIC_PILOT.projectSlug}/brand-pack` };
  return packId;
}

async function configureMinimalRealRun(page) {
  const story = page.getByRole('checkbox', { name: 'story', exact: true });
  if (await story.isChecked()) await story.uncheck();
  const comparison = page.getByRole('checkbox', { name: 'Comparativo', exact: true });
  if (await comparison.isChecked()) await comparison.uncheck();
  await page.getByLabel('CTA').fill('Saiba mais');
  await page.getByLabel('Descricao do link').fill('Conheca a rotina semanal de decisao.').catch(async () => {
    await page.getByLabel('Descrição do link').fill('Conheca a rotina semanal de decisao.');
  });
  evidence.flow.coverage = { formats: ['feed'], archetypes: ['dark_editorial'], variants: 1, expectedItems: 2 };
}

async function waitForReview(page) {
  const reviewHeading = page.getByRole('heading', { name: /criativos gerados/i });
  const failure = page.locator('.cms-campaign-stage .cms-inline-error').last();
  const deadline = Date.now() + 35 * 60_000;
  while (Date.now() < deadline) {
    if (await reviewHeading.isVisible().catch(() => false)) return;
    if (await failure.isVisible().catch(() => false)) {
      throw new Error(`Geracao real falhou: ${(await failure.innerText()).trim()}`);
    }
    await page.waitForTimeout(750);
  }
  throw new Error('Geracao real nao chegou a revisao dentro de 35 minutos.');
}

async function reviewAndPromote(page, fixture, packId) {
  const previousJob = await fixture.latestJob('ads-creative-factory');
  const generate = page.getByRole('button', { name: 'Gerar lote real', exact: true });
  await generate.waitFor({ state: 'visible' });
  assert.equal(await generate.isEnabled(), true, 'Botao de geracao real permaneceu bloqueado.');
  await generate.click();

  const queuedJob = await fixture.waitForLatestJob(
    'ads-creative-factory',
    (job) => job.id !== previousJob?.id && ['queued', 'running', 'succeeded', 'failed'].includes(job.status),
    60_000,
  );
  const jobPack = queuedJob.input?.context?.creativeFactory?.brand_pack;
  assert.equal(jobPack?.id, packId, 'Job nao recebeu o Brand Pack criado pelo painel.');
  assert.equal(jobPack?.path, `projetos/${TRAFFIC_PILOT.projectSlug}/brand-pack`, 'Job nao recebeu o path confinado do pack.');

  await waitForReview(page);
  const completedJob = await fixture.waitForLatestJob(
    'ads-creative-factory',
    (job) => job.id === queuedJob.id && job.status === 'succeeded',
    30_000,
  );
  assert.equal(completedJob.model, 'codex-cli-image-gen');
  evidence.job = {
    id: completedJob.id,
    status: completedJob.status,
    model: completedJob.model,
    attempt: completedJob.attempt,
    brandPackId: jobPack.id,
    brandPackPath: jobPack.path,
  };

  const cards = page.locator('.cms-factory-card');
  const itemCount = await cards.count();
  assert.equal(itemCount, 2, `Esperava 2 criativos, recebeu ${itemCount}.`);
  const imageState = await cards.locator('img').evaluateAll((images) => images.map((image) => ({
    complete: image.complete,
    width: image.naturalWidth,
    height: image.naturalHeight,
  })));
  assert.equal(imageState.every((image) => image.complete && image.width === 1080 && image.height === 1350), true);
  const cardText = await cards.allInnerTexts();
  assert.equal(cardText.every((text) => /CTA/i.test(text) && /LINK/i.test(text)), true, 'CTA ou descricao de link ausente.');

  const selectors = page.locator('.cms-factory-select input[type="checkbox"]');
  const selectorCount = await selectors.count();
  let selectedCount = 0;
  for (let index = 0; index < selectorCount; index += 1) {
    const candidate = selectors.nth(index);
    if (!await candidate.isEnabled()) continue;
    await candidate.check();
    selectedCount += 1;
  }
  assert.ok(selectedCount >= 1, 'Nenhum criativo passou pelo gate para promocao.');
  evidence.review = { itemCount, selectedCount, blockedCount: selectorCount - selectedCount, images: imageState };
  await page.screenshot({ path: resolve(evidenceDir, 'integrated-review.png'), fullPage: true });

  await page.getByRole('button', { name: new RegExp(`Promover ${selectedCount} selecionado`) }).click();
  await page.getByText('Pacote aprovado', { exact: true }).waitFor({ timeout: 120_000 });
  await page.locator('.cms-factory-card').nth(itemCount - 1).waitFor({ state: 'visible', timeout: 30_000 });
  await page.waitForFunction(() => [...document.querySelectorAll('.cms-factory-card img')]
    .every((image) => image.complete && image.naturalWidth > 0), undefined, { timeout: 30_000 });
  await page.getByText('Pronto para subida', { exact: true }).waitFor({ timeout: 30_000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: resolve(evidenceDir, 'integrated-approved.png'), fullPage: true });
}

async function validatePromotion(fixture, packId) {
  const persistenceDeadline = Date.now() + 30_000;
  let planResult;
  while (Date.now() < persistenceDeadline) {
    planResult = await fixture.admin
      .from('campaign_plan_revisions')
      .select('revision, data')
      .eq('campaign_id', TRAFFIC_PILOT.campaignId)
      .order('revision', { ascending: false })
      .limit(1)
      .single();
    if (planResult.error) throw planResult.error;
    if (planResult.data.data.creativeFactory?.status === 'approved') break;
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 250));
  }
  assert.ok(planResult?.data, 'Revisao aprovada nao foi persistida.');
  assert.equal(planResult.data.data.creativeFactory.status, 'approved');
  assert.equal(planResult.data.data.creativeFactory.brandPackId, packId);
  assert.equal(planResult.data.data.creativeFactorySelection.brandPackId, packId);

  const artifactDeadline = Date.now() + 30_000;
  let artifactResult;
  while (Date.now() < artifactDeadline) {
    artifactResult = await fixture.admin
      .from('project_artifacts')
      .select('path, content, content_hash')
      .eq('project_id', TRAFFIC_PILOT.projectId)
      .eq('artifact_type', 'creativeFactoryBatch')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (artifactResult.error) throw artifactResult.error;
    if (artifactResult.data) break;
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 250));
  }
  assert.ok(artifactResult?.data, 'Artefato promovido nao foi persistido.');
  const manifest = JSON.parse(artifactResult.data.content);
  assert.ok(manifest.items.length >= 1);
  assert.equal(manifest.items.every((item) => item.status === 'ready'), true);
  assert.equal(manifest.items.every((item) => item.caption && item.cta && item.linkDescription), true);
  const gateContrast = manifest.items.map((item) => ({
    itemId: item.id,
    value: item.gate?.checks?.contrast_proxy?.value,
    pass: item.gate?.checks?.contrast_proxy?.pass,
  }));
  assert.equal(gateContrast.every((check) => check.pass === true && check.value >= 4.5), true);
  evidence.review.gateContrast = gateContrast;
  assert.equal(sha256(artifactResult.data.content), artifactResult.data.content_hash);

  const copiedAssets = [];
  for (const item of manifest.items) {
    for (const asset of item.assets) {
      const source = resolve(fixture.projectRoot, asset.path);
      const content = await readFile(source);
      assert.equal(sha256(content), asset.sha256);
      const dimensions = pngDimensions(content);
      assert.deepEqual(dimensions, { width: asset.width, height: asset.height });
      const evidenceName = `${item.id}-${asset.format}.png`;
      await copyFile(source, resolve(generatedEvidenceDir, evidenceName));
      copiedAssets.push({ itemId: item.id, format: asset.format, file: `generated/${evidenceName}`, sha256: asset.sha256, ...dimensions });
    }
  }

  const captionsPath = resolve(fixture.projectRoot, dirname(artifactResult.data.path), 'legendas.md');
  const captions = await readFile(captionsPath, 'utf8');
  assert.equal(manifest.items.every((item) => captions.includes(item.caption) && captions.includes(item.cta)), true);
  evidence.promotion = {
    planRevision: planResult.data.revision,
    status: planResult.data.data.creativeFactory.status,
    artifactPath: artifactResult.data.path,
    artifactSha256: artifactResult.data.content_hash,
    captionsSha256: sha256(captions),
    assets: copiedAssets,
  };
}

await rm(evidenceDir, { recursive: true, force: true });
await mkdir(generatedEvidenceDir, { recursive: true });
const fixture = await createTrafficPilotFixture();
await writeFile(resolve(fixture.projectRoot, 'DESIGN.md'), designFixture, 'utf8');
const designArtifact = await fixture.admin.from('project_artifacts').insert({
  id: '85000000-0000-0000-0000-000000000035',
  workspace_id: fixture.workspaceId,
  project_id: fixture.projectId,
  artifact_type: 'design',
  title: 'Design sintetico integrado Epic 15',
  path: 'DESIGN.md',
  format: 'markdown',
  state: 'confirmed',
  verification: 'confirmed',
  source: 'filesystem',
  content: designFixture,
  content_hash: sha256(designFixture),
});
if (designArtifact.error) throw designArtifact.error;

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const consoleErrors = [];
page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });

try {
  await authenticate(page);
  await ensureFinalists(page, fixture);
  const packId = await createBrandPack(page);
  await configureMinimalRealRun(page);
  await reviewAndPromote(page, fixture, packId);
  await validatePromotion(fixture, packId);
  assert.deepEqual(consoleErrors, []);
  const pack = await readFile(resolve(fixture.projectRoot, 'brand-pack/pack.json'));
  evidence.flow.brandPack.sha256 = sha256(pack);
  const serialized = JSON.stringify(evidence);
  evidence.privacy = {
    absolutePathLeak: serialized.includes(repoRoot),
    fixtureEmailLeak: serialized.includes(TRAFFIC_PILOT.email),
    passwordLeak: serialized.includes(TRAFFIC_PILOT.password),
  };
  assert.deepEqual(evidence.privacy, { absolutePathLeak: false, fixtureEmailLeak: false, passwordLeak: false });
  await writeFile(resolve(evidenceDir, 'run.json'), `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
  process.stdout.write(`${JSON.stringify({ status: 'PASS', evidence: 'design-qa-evidence/epic-15/run.json', job: evidence.job, promotion: evidence.promotion }, null, 2)}\n`);
} catch (error) {
  await page.screenshot({ path: resolve(evidenceDir, 'integrated-failure.png'), fullPage: true }).catch(() => undefined);
  await writeFile(resolve(evidenceDir, 'failure.json'), `${JSON.stringify({
    schemaVersion: '1.0.0',
    generatedAt: new Date().toISOString(),
    message: error instanceof Error ? error.message.replaceAll(repoRoot, '[repo]') : String(error),
  }, null, 2)}\n`, 'utf8');
  throw error;
} finally {
  await context.close();
  await browser.close();
  await fixture.cleanup();
}
