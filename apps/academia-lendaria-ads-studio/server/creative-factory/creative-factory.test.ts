import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';
import {
  adaptFinalistToCampaignHook,
  buildCampaignHooks,
  buildCarouselSlides,
  buildCreativeFactoryDoctorArgs,
  clampCarouselSlideCount,
  CreativeFactoryLocalRunner,
  FALLBACK_MECHANISM_IDS,
  listAvailableCreativePacks,
  resolveCampaignFormats,
  resolveMechanismPool,
  type CreativeFactoryContext,
  type CreativeFactoryDoctorFn,
  type CreativeFactoryDoctorResult,
} from './runner.js';
import { buildApp } from '../app.js';
import { createInMemorySkillRunJobStore } from '../jobs/store.js';
import { LOCAL_RUNNER_TOKEN_HEADER } from '../local-runner-security.js';
import type { LocalSkillRunner, LocalSkillRunInput } from '../local-skill-runner.js';
import {
  promoteCreativeFactoryBatch,
  readCreativeFactoryAsset,
  readCreativeFactoryManifest,
} from './storage.js';
import { createCreativeCatalogService } from './catalog.js';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAF/gL+Avz+WQAAAABJRU5ErkJggg==', 'base64');
const sha256 = (content: Buffer | string) => createHash('sha256').update(content).digest('hex');
let root: string;
let runtimeRoot: string;
let projectsRoot: string;

beforeEach(async () => {
  root = await import('node:fs/promises').then(({ mkdtemp }) => mkdtemp(join(tmpdir(), 'creative-factory-')));
  runtimeRoot = join(root, 'runtime');
  projectsRoot = join(root, 'projetos');
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

const REPO_ROOT = resolve(import.meta.dirname, '../../../..');

const readyDoctor: CreativeFactoryDoctorFn = async (options) => {
  // STORY-23.W5.2 — production path must request full doctor (packOnly false/undefined).
  expect(options.packOnly).toBeFalsy();
  return {
    schemaVersion: '1.0.0',
    status: 'ready',
    checks: [
      { id: 'python', label: 'Python', required: true, status: 'ready', detail: '3.12', action: null },
      { id: 'imagemagick', label: 'ImageMagick', required: true, status: 'ready', detail: 'magick', action: null },
      { id: 'codex', label: 'Codex CLI local', required: true, status: 'ready', detail: 'codex', action: null },
    ],
    requiredBlockers: 0,
    instructions: 'Ambiente pronto.',
    packOnly: false,
    apiKeyRequired: false,
  };
};

function blockedDoctor(result?: Partial<CreativeFactoryDoctorResult>): CreativeFactoryDoctorFn {
  return async () => ({
    schemaVersion: '1.0.0',
    status: 'blocked',
    checks: [{
      id: 'imagemagick',
      label: 'ImageMagick',
      required: true,
      status: 'blocked',
      detail: 'magick não encontrado no PATH',
      action: 'Instale ImageMagick e confirme que magick está no PATH.',
    }],
    requiredBlockers: 1,
    instructions: 'Corrija os checks blocked.',
    packOnly: false,
    apiKeyRequired: false,
    ...result,
  });
}

function extensionManifest() {
  return {
    schema_version: '1.0.0', pack_type: 'creative-extension', id: 'acme-extension',
    version: '1.0.0', namespace: 'acme', min_factory_version: '2.2.0',
    entities: {
      archetypes: [{ id: 'acme.editorial', label: 'Editorial Acme', renderer_mode: 'hybrid', theme: 'dark', formats: ['feed'], required_fields: ['headline'], compatible_mechanisms: ['acme.proof'], internal_variants: ['material'], gate_profile: 'acme.default', needs_persona: false }],
      mechanisms: [{ id: 'acme.proof', kind: 'visual', label: 'Prova', psych: 'evidência', core: 'objeto de prova', required_fields: [], prohibited_claims: [], compatible_archetypes: ['acme.editorial'], formats: ['feed'], needs_likeness: false }],
      ugc_scenes: [], variations: [], references: [],
      gate_profiles: [{ id: 'acme.default', label: 'Gate', thresholds: { min_contrast: 4.5 }, human_review_required: true, likeness_gate_required: true }],
    },
    assets: { files: [] },
    rights: { redistributable: false, notice: 'Fixture sintética', licenses: [{ id: 'project-use', name: 'Test', spdx: 'LicenseRef-Test', redistributable: false, notice: 'Test' }] },
  };
}

function input(brandPack = 'brand-alpha'): LocalSkillRunInput & { context: { creativeFactory: CreativeFactoryContext } } {
  const creativeFactory: CreativeFactoryContext = {
    schema_version: '1.0.0',
    brand_pack: { id: brandPack },
    extension_packs: [],
    output_root: 'criativos/factory',
    campaign_id: 'campaign-1',
    production_skill_id: 'ads-creative-factory',
    formats: ['feed'],
    archetypes: ['dark_editorial', 'light_clean', 'didactic_compare'],
    variants: 1,
    personas: [],
    likeness_authorizations: [],
    mechanisms: [],
    cta: 'Saiba mais',
    finalists: [{ id: 'finalist-1', hook: 'Um hook real', copy: 'Legenda completa.', format: 'feed' }],
  };
  return {
    projectId: 'project-1',
    brief: { project: { name: 'Teste' } as Record<string, unknown> },
    context: { creativeFactory },
  };
}

/** Grava o manifesto bruto que o runner lê, no diretório que o subprocesso receberia. */
async function stageBatch(outputDir: string, catalogHash: string) {
  const campaignRoot = join(outputDir, 'batch-0123456789abcdef');
  await mkdir(campaignRoot, { recursive: true });
  const generated = join(campaignRoot, 'generated.png');
  await writeFile(generated, PNG);
  await writeFile(join(campaignRoot, 'manifest.json'), JSON.stringify({
    catalog_hash: catalogHash,
    hooks: [{
      id: 'finalist-1-dark-editorial-v1', status: 'OK', archetype: 'dark_editorial',
      headline: 'Um hook real', caption: 'Legenda completa.', link_description: 'Conheça',
      cta: 'Saiba mais', final: generated,
      gate: { verdict: 'pass', img: generated }, review: { verdict: 'approved', final: generated },
    }],
  }));
}

describe('Creative Factory doctor flags (STORY-23.W5.2)', () => {
  it('buildCreativeFactoryDoctorArgs omite --pack-only no doctor full', () => {
    const full = buildCreativeFactoryDoctorArgs({ doctorScript: '/tmp/doctor.py' });
    expect(full).toEqual(['/tmp/doctor.py', '--json']);
    expect(full).not.toContain('--pack-only');
  });

  it('buildCreativeFactoryDoctorArgs inclui --pack-only só quando pedido', () => {
    const packOnly = buildCreativeFactoryDoctorArgs({
      doctorScript: '/tmp/doctor.py',
      packOnly: true,
      pack: '/tmp/pack.json',
      type: 'brand',
    });
    expect(packOnly).toContain('--pack-only');
    expect(packOnly).toContain('--pack');
    expect(packOnly).toContain('--type');
  });

  it('bloqueia geração quando doctor full falha e não executa factory', async () => {
    let executed = false;
    let doctorCalls = 0;
    const runner = new CreativeFactoryLocalRunner({
      repoRoot: REPO_ROOT,
      runtimeRoot,
      doctor: async (options) => {
        doctorCalls += 1;
        expect(options.packOnly).toBe(false);
        return blockedDoctor()(options);
      },
      execute: async () => { executed = true; },
    });
    await expect(runner.run('ads-creative-factory', input(), { jobId: '0123456789abcdef' }))
      .rejects.toThrow(/ImageMagick|doctor bloqueou/i);
    expect(executed).toBe(false);
    expect(doctorCalls).toBe(1);
  });
});

describe('CreativeFactoryLocalRunner', () => {
  it('lista packs externos e fixtures sem expor paths absolutos', async () => {
    const brands = await listAvailableCreativePacks(REPO_ROOT, 'brand');
    const personas = await listAvailableCreativePacks(REPO_ROOT, 'persona');

    expect(brands).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'academia-lendaria', source: 'external' }),
      expect.objectContaining({ id: 'brand-alpha', source: 'fixture' }),
      expect.objectContaining({ id: 'brand-beta', source: 'fixture' }),
    ]));
    expect(personas).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'persona-alpha', source: 'fixture' }),
      expect.objectContaining({ id: 'persona-beta', source: 'fixture' }),
    ]));
    expect(JSON.stringify({ brands, personas })).not.toContain(REPO_ROOT);
  });

  it('normaliza o manifesto e não expõe paths absolutos', async () => {
    const runner = new CreativeFactoryLocalRunner({
      repoRoot: REPO_ROOT,
      runtimeRoot,
      doctor: readyDoctor,
      execute: async (execution) => {
        const campaign = parseYaml(await readFile(execution.args.at(-1)!, 'utf8')) as { params: { variants_per_hook: number; catalog_hash_expected: string } };
        expect(campaign.params.variants_per_hook).toBe(3);
        const output = String(execution.env.ACF_OUT_DIR);
        const campaignRoot = join(output, 'batch-0123456789abcdef');
        await mkdir(campaignRoot, { recursive: true });
        const generated = join(campaignRoot, 'generated.png');
        await writeFile(generated, PNG);
        await writeFile(join(campaignRoot, 'manifest.json'), JSON.stringify({
          catalog_hash: campaign.params.catalog_hash_expected,
          hooks: [{
            id: 'finalist-1-dark-editorial-v1',
            status: 'OK',
            archetype: 'dark_editorial',
            headline: 'Um hook real',
            caption: 'Legenda completa.',
            link_description: 'Conheça',
            cta: 'Saiba mais',
            final: generated,
            gate: { verdict: 'pass', img: generated },
            review: { verdict: 'approved', final: generated },
          }],
        }));
      },
    });

    const result = await runner.run('ads-creative-factory', input(), { jobId: '0123456789abcdef', attempt: 1 });
    const manifest = JSON.parse(result.proposal.artifacts[0]!.content) as Record<string, unknown>;
    expect(JSON.stringify(manifest)).not.toContain(root);
    expect(JSON.stringify(manifest)).not.toContain('generated.png');
    expect(result.model).toBe('codex-cli-image-gen');
    expect(await readCreativeFactoryManifest(runtimeRoot, '0123456789abcdef')).toMatchObject({
      projectId: 'project-1',
      campaignId: 'campaign-1',
      items: [{ status: 'ready', assets: [{ width: 1, height: 1, sha256: sha256(PNG) }] }],
    });
    const item = (manifest.items as Array<Record<string, unknown>>)[0]!;
    expect(item.promptSanitized).toContain('archetype=dark_editorial');
    expect(item.promptSha256).toMatch(/^[a-f0-9]{64}$/);
  });

  it('recusa likeness sem foto e autorização explícita antes de gerar', async () => {
    let executed = false;
    const runner = new CreativeFactoryLocalRunner({
      repoRoot: REPO_ROOT,
      runtimeRoot,
      doctor: readyDoctor,
      execute: async () => { executed = true; },
    });
    const personInput = input();
    personInput.context.creativeFactory.archetypes = ['person_authority'];
    personInput.context.creativeFactory.persona_pack = { id: 'persona-alpha' };
    personInput.context.creativeFactory.personas = ['persona-alpha'];
    await expect(runner.run('ads-creative-factory', personInput, { jobId: '0123456789abcdef' }))
      .rejects.toThrow(/photoSha256|autorização explícita|consentimento/i);
    expect(executed).toBe(false);
  });

  it('recusa person_authority com personas vazias (fail-closed sem consentimento) (STORY-23.W5.3)', async () => {
    let executed = false;
    const runner = new CreativeFactoryLocalRunner({
      repoRoot: REPO_ROOT,
      runtimeRoot,
      doctor: readyDoctor,
      execute: async () => { executed = true; },
    });
    const personInput = input();
    personInput.context.creativeFactory.archetypes = ['person_authority'];
    personInput.context.creativeFactory.persona_pack = { id: 'persona-alpha' };
    personInput.context.creativeFactory.personas = [];
    personInput.context.creativeFactory.likeness_authorizations = [];
    await expect(runner.run('ads-creative-factory', personInput, { jobId: '0123456789abcdef' }))
      .rejects.toThrow(/Sem consentimento de likeness|persona autorizada/i);
    expect(executed).toBe(false);
  });

  it('aceita person_authority com likeness_authorizations válidos e não falha por arrays vazios (STORY-23.W5.3)', async () => {
    let executed = false;
    const runner = new CreativeFactoryLocalRunner({
      repoRoot: REPO_ROOT,
      runtimeRoot,
      doctor: readyDoctor,
      execute: async (execution) => {
        executed = true;
        const campaign = parseYaml(await readFile(execution.args.at(-1)!, 'utf8')) as {
          params: { catalog_hash_expected: string };
        };
        await stageBatch(String(execution.env.ACF_OUT_DIR), campaign.params.catalog_hash_expected);
      },
    });
    const personInput = input();
    personInput.context.creativeFactory.archetypes = ['person_authority'];
    personInput.context.creativeFactory.persona_pack = { id: 'persona-alpha' };
    personInput.context.creativeFactory.personas = ['persona-alpha'];
    personInput.context.creativeFactory.likeness_authorizations = [{
      persona: 'persona-alpha',
      photoSha256: 'ab'.repeat(32),
      consentReference: 'termo-consentimento-2026-07-20',
    }];
    const result = await runner.run('ads-creative-factory', personInput, {
      jobId: '0123456789abcdef',
      attempt: 1,
    });
    expect(executed).toBe(true);
    expect(result.proposal.artifacts[0]?.content).toBeTruthy();
  });

  it('usa somente o brand pack explícito e o confina por batch', async () => {
    let capturedEnv: NodeJS.ProcessEnv = {};
    let capturedCampaign: { brand_id?: string; params?: { catalog_hash_expected?: string } } = {};
    const runner = new CreativeFactoryLocalRunner({
      repoRoot: REPO_ROOT,
      runtimeRoot,
      doctor: readyDoctor,
      execute: async (execution) => {
        capturedEnv = execution.env;
        capturedCampaign = parseYaml(await readFile(execution.args.at(-1)!, 'utf8')) as { brand_id?: string; params?: { catalog_hash_expected?: string } };
        await stageBatch(String(execution.env.ACF_OUT_DIR), capturedCampaign.params!.catalog_hash_expected!);
      },
    });

    const result = await runner.run('ads-creative-factory', input('brand-alpha'), { jobId: '0123456789abcdef', attempt: 1 });

    const packPath = String(capturedEnv.ACF_BRAND_PACK);
    expect(packPath.startsWith(runtimeRoot)).toBe(true);                 // confinado ao batch
    expect(packPath).toContain(join('packs', 'brand', 'brand-alpha', 'brand.yaml'));
    const packYaml = parseYaml(await readFile(packPath, 'utf8')) as { name: string; palette: { surface: string } };
    expect(packYaml.name).toBe('Synthetic Alpha');
    expect(packYaml.palette.surface).toBe('#0A1018');
    expect(capturedCampaign.brand_id).toBe('brand-alpha');

    const manifest = JSON.parse(result.proposal.artifacts[0]!.content) as Record<string, unknown>;
    const item = (manifest.items as Array<Record<string, unknown>>)[0]!;
    expect(item.promptSanitized).toContain('brand=brand-alpha');
    expect(JSON.stringify(manifest)).not.toContain(packPath);           // o path do pack nunca vaza
    expect(JSON.stringify(manifest)).not.toContain(root);
    expect(JSON.stringify(manifest)).not.toContain('generated.png');
  });

  it('mantém brand packs distintos isolados entre execuções', async () => {
    const captured: string[] = [];
    const makeRunner = () => new CreativeFactoryLocalRunner({
      repoRoot: REPO_ROOT,
      runtimeRoot,
      doctor: readyDoctor,
      execute: async (execution) => {
        captured.push(await readFile(String(execution.env.ACF_BRAND_PACK), 'utf8'));
        const campaign = parseYaml(await readFile(execution.args.at(-1)!, 'utf8')) as { params: { catalog_hash_expected: string } };
        await stageBatch(String(execution.env.ACF_OUT_DIR), campaign.params.catalog_hash_expected);
      },
    });

    await makeRunner().run('ads-creative-factory', input('brand-alpha'),
      { jobId: '0123456789abcdef', attempt: 1 });
    await makeRunner().run('ads-creative-factory', input('brand-beta'),
      { jobId: '0123456789abcdef', attempt: 1 });

    expect(captured).toHaveLength(2);
    expect(captured[0]).not.toEqual(captured[1]);
    expect(captured[0]).toContain('Synthetic Alpha');
    expect(captured[0]).not.toContain('Synthetic Beta');
    expect(captured[1]).toContain('Synthetic Beta');
    expect(captured[1]).not.toContain('Synthetic Alpha');
  });

  it('recusa pack ausente e não deixa rastro de batch', async () => {
    let executed = false;
    const runner = new CreativeFactoryLocalRunner({
      repoRoot: REPO_ROOT,
      runtimeRoot,
      doctor: readyDoctor,
      execute: async () => { executed = true; },
    });

    await expect(runner.run('ads-creative-factory', input('brand-inexistente'), { jobId: '0123456789abcdef' }))
      .rejects.toThrow('não foi encontrado');
    expect(executed).toBe(false);
    await expect(readCreativeFactoryManifest(runtimeRoot, '0123456789abcdef')).rejects.toThrow();
  });

  it('recusa path explícito fora dos roots autorizados', async () => {
    let executed = false;
    const runner = new CreativeFactoryLocalRunner({
      repoRoot: REPO_ROOT,
      runtimeRoot,
      doctor: readyDoctor,
      execute: async () => { executed = true; },
    });
    const unsafe = input();
    unsafe.context.creativeFactory.brand_pack = { id: 'brand-alpha', path: tmpdir() };
    await expect(runner.run('ads-creative-factory', unsafe, { jobId: '0123456789abcdef' }))
      .rejects.toThrow('fora dos roots autorizados');
    expect(executed).toBe(false);
  });

  it('stages extension packs, verifies catalog hash and persists id plus version', async () => {
    const packRoot = join(root, 'extension-packs', 'acme-extension');
    await mkdir(packRoot, { recursive: true });
    await writeFile(join(packRoot, 'pack.json'), JSON.stringify(extensionManifest()));
    const catalog = await createCreativeCatalogService({ repoRoot: REPO_ROOT }).resolveExplicit([packRoot]);
    const previousRoots = process.env.CREATIVE_FACTORY_PACK_ROOTS;
    process.env.CREATIVE_FACTORY_PACK_ROOTS = join(root, 'extension-packs');
    try {
      const extensionInput = input();
      extensionInput.context.creativeFactory.extension_packs = [{
        id: 'acme-extension', version: '1.0.0', path: packRoot,
      }];
      extensionInput.context.creativeFactory.catalog_hash = catalog.catalogHash;
      extensionInput.context.creativeFactory.archetypes = ['acme.editorial'];
      const runner = new CreativeFactoryLocalRunner({
        repoRoot: REPO_ROOT,
        runtimeRoot,
        doctor: readyDoctor,
        execute: async (execution) => {
          const campaign = parseYaml(await readFile(execution.args.at(-1)!, 'utf8')) as {
            extension_packs: string[]; params: { catalog_hash_expected: string };
          };
          expect(campaign.extension_packs).toEqual(['packs/extensions/acme-extension']);
          const output = String(execution.env.ACF_OUT_DIR);
          const campaignRoot = join(output, 'batch-0123456789abcdef');
          await mkdir(campaignRoot, { recursive: true });
          const generated = join(campaignRoot, 'generated.png');
          await writeFile(generated, PNG);
          await writeFile(join(campaignRoot, 'manifest.json'), JSON.stringify({
            catalog_hash: campaign.params.catalog_hash_expected,
            hooks: [{ id: 'custom-1', status: 'OK', archetype: 'acme.editorial', headline: 'Custom', final: generated, gate: {}, review: {} }],
          }));
        },
      });
      const result = await runner.run('ads-creative-factory', extensionInput, { jobId: '0123456789abcdef' });
      const publicManifest = JSON.parse(result.proposal.artifacts[0]!.content) as Record<string, unknown>;
      expect(publicManifest).toMatchObject({
        catalogHash: catalog.catalogHash,
        extensionPacks: [{ id: 'acme-extension', version: '1.0.0' }],
      });
      expect(JSON.stringify(publicManifest)).not.toContain(packRoot);
    } finally {
      if (previousRoots === undefined) delete process.env.CREATIVE_FACTORY_PACK_ROOTS;
      else process.env.CREATIVE_FACTORY_PACK_ROOTS = previousRoots;
    }
  });
});

describe('Creative Factory storage', () => {
  const BATCH_ID = 'fedcba9876543210';

  /** Diretório final que a promoção publica como bundle atômico. */
  function finalRoot(batchId = BATCH_ID) {
    return join(projectsRoot, 'cliente-x', 'criativos', 'factory', 'campaign-1', batchId, 'final');
  }

  async function stage(options: { status?: 'ready' | 'flagged'; assetIds?: string[]; projectId?: string } = {}) {
    const status = options.status ?? 'ready';
    const assetIds = options.assetIds ?? ['asset-1'];
    const batchRoot = join(runtimeRoot, BATCH_ID);
    await mkdir(join(batchRoot, 'assets'), { recursive: true });
    for (const assetId of assetIds) await writeFile(join(batchRoot, 'assets', `${assetId}.png`), PNG);
    await writeFile(join(batchRoot, 'manifest.json'), JSON.stringify({
      schemaVersion: '1.0.0', batchId: BATCH_ID, projectId: options.projectId ?? 'project-1', campaignId: 'campaign-1',
      status: 'ready_for_review', createdAt: '2026-07-11T12:00:00.000Z',
      items: [{
        id: 'creative-1', status, archetype: 'dark_editorial', headline: 'Headline',
        caption: 'Legenda', linkDescription: 'Descrição', cta: 'Saiba mais',
        promptSanitized: 'brand=test; archetype=dark_editorial', promptSha256: sha256('brand=test; archetype=dark_editorial'),
        gate: { verdict: status === 'ready' ? 'pass' : 'fail' }, review: {},
        assets: assetIds.map((id) => ({ id, format: 'feed', width: 1, height: 1, sha256: sha256(PNG), bytes: PNG.length })),
      }],
    }));
    return BATCH_ID;
  }

  const promote = (batchId: string, authoritativeProjectId = 'project-1') => promoteCreativeFactoryBatch({
    runtimeRoot, projectsRoot, projectSlug: 'cliente-x', batchId, selectedItemIds: ['creative-1'], authoritativeProjectId,
  });

  it('promove PNG e legendas de modo idempotente', async () => {
    const batchId = await stage();
    const first = await promote(batchId);
    const second = await promote(batchId);
    expect(first.promotedAssets[0]!.result.outcome).toBe('written');
    expect(second.promotedAssets[0]!.result.outcome).toBe('unchanged');
    expect(await readFile(join(projectsRoot, 'cliente-x', first.promotedAssets[0]!.relativePath))).toEqual(PNG);
    expect(await readFile(join(projectsRoot, 'cliente-x', first.artifactPath), 'utf8')).toContain('creative-1');
    expect(await readFile(join(projectsRoot, 'cliente-x', first.artifactPath.replace('manifest.json', 'legendas.md')), 'utf8')).toContain('Legenda');
  });

  it('recusa manifesto vinculado a outro projeto sem publicar nem vazar o manifesto', async () => {
    const batchId = await stage({ projectId: 'project-2' });

    let error: Error | undefined;
    try {
      await promote(batchId, 'project-1');
    } catch (cause) {
      error = cause as Error;
    }

    expect(error).toBeInstanceOf(Error);
    expect(error!.message).toMatch(/projeto/i);
    expect(error!.message).not.toContain('project-2');   // nada do manifesto vaza
    expect(error!.message).not.toContain(root);          // nem paths absolutos
    await expect(stat(finalRoot())).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('bloqueia gate sinalizado e detecta adulteração do PNG', async () => {
    const flaggedBatch = await stage({ status: 'flagged' });
    await expect(promote(flaggedBatch)).rejects.toThrow('sinalizados');
    await writeFile(join(runtimeRoot, flaggedBatch, 'assets', 'asset-1.png'), Buffer.from('tampered'));
    await expect(readCreativeFactoryAsset({ runtimeRoot, batchId: flaggedBatch, assetId: 'asset-1' })).rejects.toThrow('divergiu');
  });

  it('conflito no segundo asset não publica o primeiro asset nem o manifesto', async () => {
    const batchId = await stage({ assetIds: ['asset-1', 'asset-2'] });
    const final = finalRoot();
    const divergent = Buffer.from('bytes divergentes');
    await mkdir(join(final, 'feed'), { recursive: true });
    await writeFile(join(final, 'feed', 'asset-2.png'), divergent);

    await expect(promote(batchId)).rejects.toThrow(/[Cc]onflito/);

    await expect(stat(join(final, 'feed', 'asset-1.png'))).rejects.toMatchObject({ code: 'ENOENT' });
    await expect(stat(join(final, 'manifest.json'))).rejects.toMatchObject({ code: 'ENOENT' });
    await expect(stat(join(final, 'legendas.md'))).rejects.toMatchObject({ code: 'ENOENT' });
    expect(await readFile(join(final, 'feed', 'asset-2.png'))).toEqual(divergent);
  });

  it('conflito em legendas.md não publica assets nem manifesto', async () => {
    const batchId = await stage();
    const final = finalRoot();
    await mkdir(final, { recursive: true });
    await writeFile(join(final, 'legendas.md'), 'legendas divergentes', 'utf8');

    await expect(promote(batchId)).rejects.toThrow(/[Cc]onflito/);

    await expect(stat(join(final, 'feed', 'asset-1.png'))).rejects.toMatchObject({ code: 'ENOENT' });
    await expect(stat(join(final, 'manifest.json'))).rejects.toMatchObject({ code: 'ENOENT' });
    expect(await readFile(join(final, 'legendas.md'), 'utf8')).toBe('legendas divergentes');
  });

  it('promoções idênticas concorrentes publicam um bundle e reconhecem o outro como idempotente', async () => {
    const batchId = await stage();
    const [first, second] = await Promise.all([promote(batchId), promote(batchId)]);
    const outcomes = [first.promotedAssets[0]!.result.outcome, second.promotedAssets[0]!.result.outcome].sort();
    expect(outcomes).toEqual(['unchanged', 'written']);
    expect(await readFile(join(finalRoot(), 'feed', 'asset-1.png'))).toEqual(PNG);
    expect(await readFile(join(finalRoot(), 'legendas.md'), 'utf8')).toContain('Legenda');
  });
});

describe('Creative Factory HTTP boundary', () => {
  const headers = { [LOCAL_RUNNER_TOKEN_HEADER]: 'factory-test-token' };

  /** Cria o job no journal (projectId `project-1`) e escreve o manifesto do lote no runtime. */
  async function stageJob(manifestProjectId: string) {
    const store = createInMemorySkillRunJobStore();
    const job = await store.create({
      workspaceId: 'workspace-1', projectId: 'project-1', skillId: 'ads-creative-factory',
      input: { projectId: 'project-1', brief: {}, context: {} },
    });
    await store.claim(job.jobId, 'test-worker', 60_000);
    const batchRoot = join(runtimeRoot, job.jobId);
    await mkdir(join(batchRoot, 'assets'), { recursive: true });
    await writeFile(join(batchRoot, 'assets', 'asset-1.png'), PNG);
    const manifest = {
      schemaVersion: '1.0.0', batchId: job.jobId, projectId: manifestProjectId, campaignId: 'campaign-1',
      status: 'ready_for_review', createdAt: '2026-07-11T12:00:00.000Z',
      items: [{ id: 'creative-1', status: 'ready', archetype: 'dark_editorial', headline: 'Headline',
        caption: 'Legenda', linkDescription: 'Descrição', cta: 'Saiba mais',
        promptSanitized: 'brand=test; archetype=dark_editorial', promptSha256: sha256('brand=test; archetype=dark_editorial'),
        gate: { verdict: 'pass' }, review: {},
        assets: [{ id: 'asset-1', format: 'feed', width: 1, height: 1, sha256: sha256(PNG), bytes: PNG.length }] }],
    };
    await writeFile(join(batchRoot, 'manifest.json'), JSON.stringify(manifest));
    await store.complete(job.jobId, 'test-worker', 1, { proposal: { summary: 'ok', resultMarkdown: '', artifacts: [], fields: [], questions: [], warnings: [] }, skillHash: 'hash', model: 'test' });
    const runner: LocalSkillRunner = { async run() { throw new Error('não deveria executar'); } };
    const app = await buildApp({
      campaignRepo: null, skillRunner: runner, skillJobStore: store, localRunnerToken: 'factory-test-token',
      creativeFactoryRuntimeRoot: runtimeRoot, cohortRepoRoot: root, resolveProjectSlug: async () => 'cliente-x', recoverOnBoot: false,
    });
    return { app, job };
  }

  it('serve o asset autenticado e promove o lote vinculado ao projeto', async () => {
    const { app, job } = await stageJob('project-1');
    try {
      const asset = await app.inject({ method: 'GET', url: `/api/local/creative-factory/batches/${job.jobId}/assets/asset-1`, headers });
      expect(asset.statusCode).toBe(200);
      expect(asset.headers['content-type']).toContain('image/png');
      expect(asset.rawPayload).toEqual(PNG);
      const promoted = await app.inject({ method: 'POST', url: `/api/local/creative-factory/batches/${job.jobId}/promote`, headers, payload: { projectId: 'project-1', selectedItemIds: ['creative-1'] } });
      expect(promoted.statusCode).toBe(200);
      expect(promoted.json()).toMatchObject({ batchId: job.jobId, promotedAssets: [{ assetId: 'asset-1' }] });
      expect(await readFile(join(projectsRoot, 'cliente-x', promoted.json().artifactPath), 'utf8')).not.toContain(root);
    } finally {
      await app.close();
    }
  });

  it('recusa promoção quando o manifesto aponta para outro projeto que o journal', async () => {
    const { app, job } = await stageJob('project-2');
    try {
      const promoted = await app.inject({ method: 'POST', url: `/api/local/creative-factory/batches/${job.jobId}/promote`, headers, payload: { projectId: 'project-1', selectedItemIds: ['creative-1'] } });
      expect(promoted.statusCode).toBe(409);
      expect(promoted.json()).toMatchObject({ code: 'CREATIVE_PROMOTION_REJECTED' });
      expect(promoted.payload).not.toContain('project-2');   // a resposta não devolve o manifesto
      expect(promoted.payload).not.toContain(root);
      const final = join(projectsRoot, 'cliente-x', 'criativos', 'factory', 'campaign-1', job.jobId, 'final');
      await expect(stat(final)).rejects.toMatchObject({ code: 'ENOENT' });
    } finally {
      await app.close();
    }
  });
});

describe('campaign.yaml adapter — species + mechanisms (STORY-23.W5.4)', () => {
  const baseFinalist = {
    id: 'finalist-ugc',
    hook: 'Hook nativo',
    copy: 'Legenda longa do criativo para UGC e didático.',
    format: 'feed' as const,
  };

  it('resolveMechanismPool: seleção ∩ catálogo vence; catálogo vence fallback index%6', () => {
    expect(resolveMechanismPool({
      catalogMechanismIds: ['benchmark_proof', 'before_after'],
      selectedMechanismIds: ['before_after', 'missing'],
    })).toEqual(['before_after']);
    expect(resolveMechanismPool({
      catalogMechanismIds: ['benchmark_proof', 'emergence'],
    })).toEqual(['benchmark_proof', 'emergence']);
    expect(resolveMechanismPool({})).toEqual([...FALLBACK_MECHANISM_IDS]);
  });

  it('propaga native_text (ugc) e compare (didactic) no hook do campaign.yaml', () => {
    const ugc = adaptFinalistToCampaignHook({
      finalist: { ...baseFinalist, native_text: 'Texto nativo story' },
      index: 0,
      cta: 'Saiba mais',
      mechanismPool: ['visual_metaphor_object'],
      rendererModes: ['ugc'],
    });
    expect(ugc.native_text).toBe('Texto nativo story');
    expect(ugc).not.toHaveProperty('mode');
    expect(ugc).not.toHaveProperty('slides');

    const didactic = adaptFinalistToCampaignHook({
      finalist: {
        ...baseFinalist,
        id: 'finalist-didactic',
        compare: {
          title_left: 'Antes',
          title_right: 'Depois',
          left: ['Caos'],
          right: ['Clareza'],
        },
      },
      index: 0,
      cta: 'Quero',
      mechanismPool: ['comparative_split'],
      rendererModes: ['didactic'],
    });
    expect(didactic.compare).toMatchObject({
      title_left: 'Antes',
      title_right: 'Depois',
      left: ['Caos'],
      right: ['Clareza'],
    });
  });

  it('propaga chat e tweet quando presentes no finalista rico', () => {
    const hook = adaptFinalistToCampaignHook({
      finalist: {
        ...baseFinalist,
        chat: { handle: '@marca', messages: [{ role: 'peer', text: 'oi' }] },
        tweet: { handle: '@marca', text: 'tweet de prova' },
      },
      index: 0,
      cta: 'CTA',
      mechanismPool: ['bold_question'],
    });
    expect(hook.chat).toEqual({ handle: '@marca', messages: [{ role: 'peer', text: 'oi' }] });
    expect(hook.tweet).toEqual({ handle: '@marca', text: 'tweet de prova' });
  });

  it('usa visual_mechanism_id explícito; senão rotaciona o pool selecionado (não só index%6 fixo)', () => {
    const pool = ['benchmark_proof', 'emergence', 'severed_dependency'];
    const hooks = buildCampaignHooks({
      finalists: [
        { ...baseFinalist, id: 'a', visual_mechanism_id: 'emergence' },
        { ...baseFinalist, id: 'b' },
        { ...baseFinalist, id: 'c' },
      ],
      cta: 'CTA',
      selectedMechanismIds: pool,
      catalogMechanismIds: pool,
    });
    expect(hooks[0]!.mechanism).toBe('emergence');
    expect(hooks[0]!.visual_mechanism_id).toBe('emergence');
    expect(hooks[1]!.mechanism).toBe('emergence'); // index 1 % 3 → emergence (pool order)
    expect(hooks[2]!.mechanism).toBe('severed_dependency');
    // Pool selecionado ≠ FALLBACK legado de 6 ids
    for (const hook of hooks) {
      expect(pool).toContain(hook.mechanism);
    }
  });

  it('defaults de espécie quando rendererModes incluem ugc/didactic e finalista sem campos', () => {
    const ugcDefault = adaptFinalistToCampaignHook({
      finalist: baseFinalist,
      index: 0,
      cta: 'CTA',
      mechanismPool: ['listicle_number'],
      rendererModes: ['ugc'],
    });
    expect(ugcDefault.native_text).toContain('Hook nativo');
    const didacticDefault = adaptFinalistToCampaignHook({
      finalist: baseFinalist,
      index: 0,
      cta: 'CTA',
      mechanismPool: ['comparative_split'],
      rendererModes: ['didactic'],
    });
    expect(didacticDefault.compare?.title_right).toBe('Hook nativo');
    expect(didacticDefault.compare?.left).toEqual(['Abordagem antiga']);
  });

  it('preserva single-image default: hooks sem mode carousel nem slides (AC3)', () => {
    const hooks = buildCampaignHooks({
      finalists: [baseFinalist, { ...baseFinalist, id: 'f2' }],
      cta: 'CTA',
      catalogMechanismIds: ['typographic_offer', 'before_after'],
    });
    for (const hook of hooks) {
      expect(hook).not.toHaveProperty('mode');
      expect(hook).not.toHaveProperty('slides');
      expect(JSON.stringify(hook)).not.toMatch(/carousel/i);
    }
  });

  it('runner grava campaign.yaml com mecanismos do catálogo e campos de espécie (integração)', async () => {
    let campaignYaml: {
      hooks: Array<Record<string, unknown>>;
    } | null = null;
    const runner = new CreativeFactoryLocalRunner({
      repoRoot: REPO_ROOT,
      runtimeRoot,
      doctor: readyDoctor,
      execute: async (execution) => {
        const full = parseYaml(await readFile(execution.args.at(-1)!, 'utf8')) as {
          params: { catalog_hash_expected: string };
          hooks: Array<Record<string, unknown>>;
        };
        campaignYaml = full;
        await stageBatch(String(execution.env.ACF_OUT_DIR), full.params.catalog_hash_expected);
      },
    });
    const rich = input();
    rich.context.creativeFactory.mechanisms = ['benchmark_proof', 'before_after'];
    rich.context.creativeFactory.archetypes = ['ugc_native', 'didactic_compare'];
    rich.context.creativeFactory.finalists = [{
      id: 'finalist-1',
      hook: 'Hook rico',
      copy: 'Copy rica',
      format: 'feed',
      native_text: 'UGC nativo explícito',
      compare: { title_left: 'Sem', title_right: 'Com', left: ['A'], right: ['B'] },
      chat: { messages: [{ role: 'peer', text: 'mensagem' }] },
      tweet: { text: 'tweet rico' },
      visual_mechanism_id: 'before_after',
    }];
    await runner.run('ads-creative-factory', rich, { jobId: '0123456789abcdef', attempt: 1 });
    expect(campaignYaml).not.toBeNull();
    const hook = campaignYaml!.hooks[0]!;
    expect(hook.mechanism).toBe('before_after');
    expect(hook.visual_mechanism_id).toBe('before_after');
    expect(hook.native_text).toBe('UGC nativo explícito');
    expect(hook.compare).toMatchObject({ title_left: 'Sem', title_right: 'Com' });
    expect(hook.chat).toMatchObject({ messages: [{ role: 'peer', text: 'mensagem' }] });
    expect(hook.tweet).toMatchObject({ text: 'tweet rico' });
    expect(hook).not.toHaveProperty('mode');
    expect(hook).not.toHaveProperty('slides');
  });
});

describe('campaign.yaml adapter — carousel mode (STORY-23.W5.5)', () => {
  const baseFinalist = {
    id: 'finalist-carousel',
    hook: 'Capa do carrossel',
    copy: 'Ideia corpo um.\nIdeia corpo dois.\nIdeia corpo tres.',
    format: 'feed' as const,
  };

  it('clampCarouselSlideCount limita a 3–10 e default 5', () => {
    expect(clampCarouselSlideCount(undefined)).toBe(5);
    expect(clampCarouselSlideCount(2)).toBe(3);
    expect(clampCarouselSlideCount(11)).toBe(10);
    expect(clampCarouselSlideCount(7)).toBe(7);
  });

  it('buildCarouselSlides: 3–10 slides, primeiro hook e último cta (fixture motor)', () => {
    const three = buildCarouselSlides({ finalist: baseFinalist, cta: 'Quero', slideCount: 3 });
    expect(three).toHaveLength(3);
    expect(three[0]).toMatchObject({ role: 'hook', headline: 'Capa do carrossel', source_slide: 1 });
    expect(three[1]!.role).toBe('body');
    expect(three[2]).toMatchObject({ role: 'cta', cta: 'Quero', source_slide: 3 });

    const ten = buildCarouselSlides({ finalist: baseFinalist, cta: 'CTA', slideCount: 10 });
    expect(ten).toHaveLength(10);
    expect(ten[0]!.role).toBe('hook');
    expect(ten.slice(1, -1).every((slide) => slide.role === 'body')).toBe(true);
    expect(ten[9]).toMatchObject({ role: 'cta', cta: 'CTA', source_slide: 10 });
  });

  it('adaptFinalist emite mode:carousel + slides[] consumíveis (AC1/AC2)', () => {
    const hook = adaptFinalistToCampaignHook({
      finalist: baseFinalist,
      index: 0,
      cta: 'Participar',
      mechanismPool: ['listicle_number'],
      mode: 'carousel',
      slideCount: 4,
    });
    expect(hook.mode).toBe('carousel');
    expect(hook.slides).toHaveLength(4);
    expect(hook.slides![0]!.role).toBe('hook');
    expect(hook.slides!.at(-1)).toMatchObject({ role: 'cta', cta: 'Participar' });
    expect(hook.caption).toContain('Ideia corpo');
  });

  it('buildCampaignHooks repassa mode/slideCount a todos os finalistas', () => {
    const hooks = buildCampaignHooks({
      finalists: [baseFinalist, { ...baseFinalist, id: 'f2', hook: 'Outro' }],
      cta: 'CTA',
      mode: 'carousel',
      slideCount: 5,
      catalogMechanismIds: ['before_after'],
    });
    expect(hooks).toHaveLength(2);
    for (const hook of hooks) {
      expect(hook.mode).toBe('carousel');
      expect(hook.slides).toHaveLength(5);
      expect(hook.slides![0]!.role).toBe('hook');
      expect(hook.slides!.at(-1)!.role).toBe('cta');
    }
  });

  it('single-image default: sem mode/slides quando mode omitido ou single (AC3)', () => {
    const omitted = buildCampaignHooks({
      finalists: [baseFinalist],
      cta: 'CTA',
      catalogMechanismIds: ['before_after'],
    });
    const explicit = buildCampaignHooks({
      finalists: [baseFinalist],
      cta: 'CTA',
      mode: 'single',
      slideCount: 8,
      catalogMechanismIds: ['before_after'],
    });
    for (const hook of [...omitted, ...explicit]) {
      expect(hook).not.toHaveProperty('mode');
      expect(hook).not.toHaveProperty('slides');
    }
  });

  it('resolveCampaignFormats filtra story no carrossel; single preserva', () => {
    expect(resolveCampaignFormats({ formats: ['feed', 'story', 'square'], mode: 'carousel' }))
      .toEqual(['feed', 'square']);
    expect(resolveCampaignFormats({ formats: ['story'], mode: 'carousel' })).toEqual(['feed']);
    expect(resolveCampaignFormats({ formats: ['feed', 'story'], mode: 'single' }))
      .toEqual(['feed', 'story']);
  });

  it('runner grava campaign.yaml carousel com params.mode e slides[] (integração)', async () => {
    let campaignYaml: {
      params: Record<string, unknown>;
      hooks: Array<Record<string, unknown>>;
    } | null = null;
    const runner = new CreativeFactoryLocalRunner({
      repoRoot: REPO_ROOT,
      runtimeRoot,
      doctor: readyDoctor,
      execute: async (execution) => {
        const full = parseYaml(await readFile(execution.args.at(-1)!, 'utf8')) as {
          params: { catalog_hash_expected: string } & Record<string, unknown>;
          hooks: Array<Record<string, unknown>>;
        };
        campaignYaml = full;
        await stageBatch(String(execution.env.ACF_OUT_DIR), full.params.catalog_hash_expected);
      },
    });
    const carouselInput = input();
    carouselInput.context.creativeFactory.mode = 'carousel';
    carouselInput.context.creativeFactory.slide_count = 4;
    carouselInput.context.creativeFactory.formats = ['feed', 'story'];
    carouselInput.context.creativeFactory.finalists = [baseFinalist];
    await runner.run('ads-creative-factory', carouselInput, { jobId: '0123456789abcdef', attempt: 1 });
    expect(campaignYaml).not.toBeNull();
    expect(campaignYaml!.params.mode).toBe('carousel');
    expect(campaignYaml!.params.formats).toEqual(['feed']);
    const hook = campaignYaml!.hooks[0]!;
    expect(hook.mode).toBe('carousel');
    expect(Array.isArray(hook.slides)).toBe(true);
    expect((hook.slides as unknown[]).length).toBe(4);
    const slides = hook.slides as Array<{ role: string; cta?: string }>;
    expect(slides[0]!.role).toBe('hook');
    expect(slides.at(-1)).toMatchObject({ role: 'cta', cta: 'Saiba mais' });
  });
});
