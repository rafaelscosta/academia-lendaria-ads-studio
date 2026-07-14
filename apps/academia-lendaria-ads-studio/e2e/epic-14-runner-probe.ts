import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { CreativeFactoryLocalRunner, type CreativeFactoryContext } from '../server/creative-factory/runner.js';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAF/gL+Avz+WQAAAABJRU5ErkJggg==', 'base64');
const repoArgument = process.argv[2];
const projectSlug = process.argv[3] ?? '';
const packId = process.argv[4] ?? '';
if (!repoArgument || !/^[a-z0-9][a-z0-9._-]+$/.test(projectSlug) || !/^[a-z0-9][a-z0-9._-]+$/.test(packId)) {
  throw new Error('Uso: epic-14-runner-probe.ts <repo-root> <project-slug> <pack-id>');
}
const repoRoot = resolve(repoArgument);

const runtimeRoot = await mkdtemp(join(tmpdir(), 'epic-14-runner-'));
const jobId = '14abcdef12345678';
const context: CreativeFactoryContext = {
  schema_version: '1.0.0',
  brand_pack: { id: packId, path: `projetos/${projectSlug}/brand-pack` },
  output_root: 'criativos/factory',
  campaign_id: 'epic-14-probe',
  production_skill_id: 'ads-creative-factory',
  formats: ['feed'],
  archetypes: ['dark_editorial'],
  variants: 1,
  personas: [],
  likeness_authorizations: [],
  cta: 'Saiba mais',
  finalists: [{ id: 'probe-1', hook: 'Identidade sem JSON manual', copy: 'Legenda validada pelo runner.', format: 'feed' }],
};

try {
  const runner = new CreativeFactoryLocalRunner({
    repoRoot,
    runtimeRoot,
    execute: async (execution) => {
      const campaign = parseYaml(await readFile(execution.args.at(-1)!, 'utf8')) as {
        brand_id?: string;
        params?: { catalog_hash_expected?: string };
      };
      if (campaign.brand_id !== packId) throw new Error('Runner não propagou o pack explícito.');
      if (!campaign.params?.catalog_hash_expected) throw new Error('Runner não fixou o catalog_hash esperado.');
      const output = String(execution.env.ACF_OUT_DIR);
      const campaignRoot = join(output, `batch-${jobId}`);
      await mkdir(campaignRoot, { recursive: true });
      const generated = join(campaignRoot, 'probe.png');
      await writeFile(generated, PNG);
      await writeFile(join(campaignRoot, 'manifest.json'), JSON.stringify({
        catalog_hash: campaign.params.catalog_hash_expected,
        hooks: [{
          id: 'probe-1-dark-editorial-v1', status: 'OK', archetype: 'dark_editorial',
          headline: 'Identidade sem JSON manual', caption: 'Legenda validada pelo runner.',
          link_description: 'Saiba mais', cta: 'Saiba mais', final: generated,
          gate: { verdict: 'pass' }, review: { verdict: 'approved' },
        }],
      }));
    },
  });
  const result = await runner.run('ads-creative-factory', {
    workspaceId: 'epic-14-workspace', projectId: 'epic-14-project',
    brief: { project: { slug: projectSlug } }, context: { creativeFactory: context },
  }, { jobId, attempt: 1 });
  const serialized = JSON.stringify(result);
  if (serialized.includes(repoRoot)) throw new Error('Runner vazou path absoluto no resultado.');
  process.stdout.write(JSON.stringify({
    status: 'PASS', model: result.model,
    brandPack: result.proposal.fields.find((field) => field.key === 'brandPack')?.value,
    generatedItems: result.proposal.fields.find((field) => field.key === 'generatedItems')?.value,
    absolutePathLeak: false,
  }));
} finally {
  await rm(runtimeRoot, { recursive: true, force: true });
}
