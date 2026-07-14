import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { createCreativeCatalogService } from './catalog.js';

const APP_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const SKILL_ROOT = resolve(APP_ROOT, '../../.claude/skills/ads-creative-factory');
const roots: string[] = [];

function extensionManifest() {
  return {
    schema_version: '1.0.0', pack_type: 'creative-extension', id: 'acme-extension',
    version: '1.0.0', namespace: 'acme', min_factory_version: '2.2.0',
    entities: {
      archetypes: [{
        id: 'acme.editorial', label: 'Editorial Acme', renderer_mode: 'hybrid', theme: 'dark',
        formats: ['feed'], required_fields: ['headline'], compatible_mechanisms: ['acme.proof'],
        internal_variants: ['material'], gate_profile: 'acme.default', needs_persona: false,
      }],
      mechanisms: [{
        id: 'acme.proof', kind: 'visual', label: 'Prova', psych: 'evidência', core: 'objeto de prova',
        required_fields: [], prohibited_claims: [], compatible_archetypes: ['acme.editorial'],
        formats: ['feed'], needs_likeness: false,
      }],
      ugc_scenes: [], variations: [], references: [],
      gate_profiles: [{
        id: 'acme.default', label: 'Gate', thresholds: { min_contrast: 4.5 },
        human_review_required: true, likeness_gate_required: true,
      }],
    },
    assets: { files: [] },
    rights: {
      redistributable: false, notice: 'Fixture sintética',
      licenses: [{ id: 'project-use', name: 'Test', spdx: 'LicenseRef-Test', redistributable: false, notice: 'Test' }],
    },
  };
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe('Creative Factory dynamic catalog', () => {
  it('uses the public CLI contract and returns the same resolved hash without absolute paths', async () => {
    const root = await mkdtemp(resolve(tmpdir(), 'ads-studio-catalog-'));
    roots.push(root);
    const projectsRoot = resolve(root, 'projetos');
    const packRoot = resolve(projectsRoot, 'acme', 'creative-factory/packs/acme-extension');
    await mkdir(packRoot, { recursive: true });
    await writeFile(resolve(packRoot, 'pack.json'), JSON.stringify(extensionManifest()), 'utf8');
    await writeFile(resolve(projectsRoot, 'acme', 'creative-factory/installed-packs.json'), JSON.stringify({
      schema_version: '1.0.0',
      packs: [{ id: 'acme-extension', version: '1.0.0', path: 'creative-factory/packs/acme-extension', catalog_hash: 'a'.repeat(64) }],
    }), 'utf8');

    const service = createCreativeCatalogService({
      repoRoot: root,
      projectsRoot,
      skillRoot: SKILL_ROOT,
    });
    const snapshot = await service.read('acme');
    const explicit = await service.resolveExplicit([packRoot]);

    expect(snapshot.catalogHash).toBe(explicit.catalogHash);
    expect(snapshot.factoryVersion).toBe('2.2.1');
    expect(snapshot.packs).toEqual([{ id: 'acme-extension', version: '1.0.0', path: expect.stringContaining('acme-extension') }]);
    expect(snapshot.entities).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'acme.editorial', packId: 'acme-extension', rendererMode: 'hybrid' }),
    ]));
    expect(JSON.stringify(snapshot)).not.toContain(root);
  });

  it('fails closed when installed pack configuration attempts traversal', async () => {
    const root = await mkdtemp(resolve(tmpdir(), 'ads-studio-catalog-'));
    roots.push(root);
    const projectsRoot = resolve(root, 'projetos');
    const config = resolve(projectsRoot, 'acme', 'creative-factory/installed-packs.json');
    await mkdir(dirname(config), { recursive: true });
    await writeFile(config, JSON.stringify({
      schema_version: '1.0.0',
      packs: [{ id: 'acme-extension', version: '1.0.0', path: '../escape', catalog_hash: 'a'.repeat(64) }],
    }), 'utf8');
    const service = createCreativeCatalogService({ repoRoot: root, projectsRoot, skillRoot: SKILL_ROOT });
    await expect(service.read('acme')).rejects.toThrow('fora do projeto');
  });
});
