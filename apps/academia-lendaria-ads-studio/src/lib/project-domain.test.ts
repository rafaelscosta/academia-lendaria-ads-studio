import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import {
  PROJECT_BRIEF_CANONICAL_FIELD_PATHS,
  PROJECT_BRIEF_CUSTOM_FORMATS,
  getPath,
  materializeProjectBriefImport,
  migrateLegacyBrief,
  setPath,
  slugifyProjectName,
  validateLegacyBrief,
  validateProjectBriefImport,
} from '@/lib/project-domain';
import {
  PROJECT_BRIEF_V1_PUBLIC_REF,
  PROJECT_BRIEF_V1_SCHEMA_SHA256,
  PROJECT_BRIEF_V1_SCHEMA_VERSION,
  projectBriefV1Schema,
} from '@/generated/project-brief-schema';

describe('project domain', () => {
  const NOW = '2026-07-09T00:00:00.000Z';

  function validV1() {
    return {
      schemaVersion: '1.0.0' as const,
      id: 'public-brief-1',
      workspaceId: 'standalone',
      projectId: 'project-v1-import',
      revision: 3,
      status: 'active' as const,
      createdAt: NOW,
      updatedAt: NOW,
      data: {
        schemaVersion: '0.1.0' as const,
        project: { slug: 'v1-import', name: 'V1 Import' },
      },
      fieldSources: {
        'project.slug': {
          source: 'artifact' as const,
          confirmation: 'confirmed' as const,
          sourceArtifactId: 'projetos/v1/avatar/avatar-funil.md',
          updatedAt: NOW,
        },
        'offer.promise': {
          source: 'user' as const,
          confirmation: 'pending' as const,
          updatedAt: NOW,
        },
      },
    };
  }

  it('pins the approved public ProjectBrief v1 contract version, ref and SHA-256', () => {
    expect(PROJECT_BRIEF_V1_SCHEMA_VERSION).toBe('1.0.0');
    expect(PROJECT_BRIEF_V1_SCHEMA_SHA256).toBe('9d03852e9ad79272b1fcfa2a495e2fb285e0d224beaac15fc5be5d7c8939b231');
    expect(PROJECT_BRIEF_V1_PUBLIC_REF).toBe('cohort-de-marketing@f989ce6');
    expect(projectBriefV1Schema.properties.schemaVersion.const).toBe(PROJECT_BRIEF_V1_SCHEMA_VERSION);
  });

  it('catalog:generate reproduces the pinned generated module byte for byte', () => {
    const root = resolve(process.cwd(), '../..');
    const schemaPath = resolve(root, 'data/contracts/project-brief.v1.schema.json');
    const generatedPath = resolve(root, 'apps/academia-lendaria-ads-studio/src/generated/project-brief-schema.ts');
    const before = readFileSync(generatedPath);
    const generation = spawnSync(process.execPath, ['scripts/generate-skill-catalog.mjs'], { cwd: root, encoding: 'utf8' });
    expect(generation.status, generation.stderr).toBe(0);
    expect(readFileSync(generatedPath)).toEqual(before);
    expect(createHash('sha256').update(readFileSync(schemaPath)).digest('hex')).toBe(PROJECT_BRIEF_V1_SCHEMA_SHA256);
  });

  it('accepts ProjectBrief v1 and remaps only private authority identifiers', () => {
    const input = validV1();
    expect(validateProjectBriefImport(input)).toEqual([]);

    const first = materializeProjectBriefImport(input, {
      id: 'private-brief-1', workspaceId: 'workspace-1', projectId: 'private-project-1', now: NOW,
    });
    const second = materializeProjectBriefImport(input, {
      id: 'private-brief-2', workspaceId: 'workspace-1', projectId: 'private-project-1', now: '2026-07-10T00:00:00.000Z',
    });

    expect(first.document).toMatchObject({
      id: 'private-brief-1', workspaceId: 'workspace-1', projectId: 'private-project-1', revision: 1,
      data: input.data, fieldSources: input.fieldSources,
    });
    expect(second.document.data).toEqual(first.document.data);
    expect(second.document.fieldSources).toEqual(first.document.fieldSources);
    expect(input.id).toBe('public-brief-1');
  });

  it('accepts the vendored public v1 and relative legacy fixtures', () => {
    const root = resolve(process.cwd(), '../..');
    const fixtureRoot = resolve(root, 'data/contracts/fixtures/project-brief');
    const publicV1 = JSON.parse(readFileSync(resolve(fixtureRoot, 'project-brief-1.0.0.valid.json'), 'utf8'));
    const publicLegacy = JSON.parse(readFileSync(resolve(fixtureRoot, 'relative-source-path.valid.json'), 'utf8'));
    expect(validateProjectBriefImport(publicV1)).toEqual([]);
    expect(validateProjectBriefImport(publicLegacy)).toEqual([]);
    expect(materializeProjectBriefImport(publicLegacy, {
      id: 'private', workspaceId: 'workspace', projectId: 'project', now: NOW,
    }).document.fieldSources['project.slug']?.sourceArtifactId).toBe('projetos/acme/avatar/avatar-funil.md');
  });

  it('fails closed for unknown version, invalid v1 and implicit downgrade', () => {
    expect(validateProjectBriefImport({ schemaVersion: '2.0.0', project: { slug: 'future' } })).toContainEqual({
      path: 'schemaVersion', message: 'versão não suportada: 2.0.0.',
    });
    expect(validateProjectBriefImport({ ...validV1(), fieldSources: { 'private.secret': validV1().fieldSources['project.slug'] } })
      .map((issue) => issue.path)).toContain('fieldSources.private.secret');
    expect(() => materializeProjectBriefImport(validV1(), {
      id: 'brief', workspaceId: 'workspace', projectId: 'project', now: NOW, targetVersion: '0.1.0',
    })).toThrow('Downgrade implícito');
  });

  it.each([
    '/Users/private/avatar.md',
    'projetos\\acme\\avatar.md',
    'projetos/acme/avatar com espaco.md',
    'projetos/acme/secrets/token.json',
    'projetos/acme/../token.json',
  ])('rejects non-canonical v1 artifact reference %s', (sourceArtifactId) => {
    const input = validV1();
    input.fieldSources['project.slug']!.sourceArtifactId = sourceArtifactId;
    expect(validateProjectBriefImport(input).map((issue) => issue.path))
      .toContain('fieldSources.project.slug.sourceArtifactId');
  });

  it('preserves canonical legacy sources exactly and normalizes Windows paths', () => {
    const result = materializeProjectBriefImport({
      schemaVersion: '0.1.0',
      project: { slug: 'legacy-provenance' },
      fieldMeta: {
        'project.slug': { source: 'user' },
        'project.name': { source: 'artifact', sourcePath: 'projetos\\acme\\avatar.md' },
        'market.niche': { source: 'inferred' },
        'offer.promise': { source: 'pending_confirmation' },
      },
    }, { id: 'brief', workspaceId: 'workspace', projectId: 'project', now: NOW });

    expect(result.document.fieldSources['project.slug']?.source).toBe('user');
    expect(result.document.fieldSources['project.name']).toMatchObject({
      source: 'artifact', sourceArtifactId: 'projetos/acme/avatar.md',
    });
    expect(result.document.fieldSources['market.niche']?.source).toBe('inferred');
    expect(result.document.fieldSources['offer.promise']).toMatchObject({ source: 'migration', confirmation: 'pending' });
    expect(result.document.data.fieldMeta).toBeUndefined();
  });

  it('preserves user, artifact, inferred and migration sources from a public v1 fixture', () => {
    const input = validV1();
    input.fieldSources = Object.fromEntries(['user', 'artifact', 'inferred', 'migration'].map((source, index) => [
      ['project.slug', 'project.name', 'market.niche', 'offer.promise'][index],
      { source, confirmation: 'confirmed', updatedAt: NOW },
    ])) as unknown as typeof input.fieldSources;
    const result = materializeProjectBriefImport(input, {
      id: 'private', workspaceId: 'workspace', projectId: 'project', now: NOW,
    });
    expect(Object.values(result.document.fieldSources).map((meta) => meta.source))
      .toEqual(['user', 'artifact', 'inferred', 'migration']);
  });

  it('matches the pinned 120-field corpus, including meta and offer containers', () => {
    expect(PROJECT_BRIEF_CUSTOM_FORMATS).toEqual([
      'canonical-field-path', 'portable-artifact-reference', 'portable-legacy-source-path',
    ]);
    expect(PROJECT_BRIEF_CANONICAL_FIELD_PATHS).toHaveLength(120);
    expect(PROJECT_BRIEF_CANONICAL_FIELD_PATHS).toEqual(expect.arrayContaining([
      'meta.createdAt', 'offer.upsell', 'offer.upsell.name', 'offer.affiliate', 'offer.affiliate.cartCloseAt',
    ]));
    const allPaths = Object.fromEntries(PROJECT_BRIEF_CANONICAL_FIELD_PATHS.map((path) => [path, {
      source: 'migration', confirmation: 'confirmed', updatedAt: NOW,
    }]));
    expect(validateProjectBriefImport({ ...validV1(), fieldSources: allPaths })).toEqual([]);
    for (const path of PROJECT_BRIEF_CANONICAL_FIELD_PATHS) {
      const invalid = { ...validV1(), fieldSources: { [`private.${path}`]: allPaths[path] } };
      expect(validateProjectBriefImport(invalid), path).not.toEqual([]);
    }
  });

  it('uses strict RFC3339 date-time validation from ajv-formats', () => {
    expect(validateProjectBriefImport({ ...validV1(), updatedAt: '2026-07-09T03:00:00-03:00' })).toEqual([]);
    for (const updatedAt of ['2026-07-09', '2026-13-09T00:00:00Z', 'Thu, 09 Jul 2026 00:00:00 GMT']) {
      expect(validateProjectBriefImport({ ...validV1(), updatedAt }).map((issue) => issue.path), updatedAt)
        .toContain('updatedAt');
    }
  });

  it.each([
    'credential', 'credentials', 'credencial', 'credenciais', 'env', 'password',
    'passwords', 'private', 'privado', 'secret', 'secrets', 'segredo', 'segredos',
    'senha', 'senhas', 'token', 'tokens',
  ])('rejects every pinned sensitive reference token: %s', (token) => {
    const input = validV1();
    input.fieldSources['project.slug']!.sourceArtifactId = `projetos/acme/${token}/avatar.md`;
    expect(validateProjectBriefImport(input).map((issue) => issue.path))
      .toContain('fieldSources.project.slug.sourceArtifactId');
  });

  it('keeps canonical 0.1.0 fail-closed for Studio-only artifacts and fact IDs', () => {
    expect(validateProjectBriefImport({
      schemaVersion: '0.1.0', project: { slug: 'private-input' }, artifacts: { offerbook: true },
    })).not.toEqual([]);
    expect(validateProjectBriefImport({
      schemaVersion: '0.1.0', project: { slug: 'private-input' },
      fieldMeta: {
        'offer.promise': { source: 'pending_confirmation', sourcePath: 'projetos\\acme\\offerbook.md' },
        'project.slug': { source: 'artifact', sourcePath: 'fact:fact-project-slug' },
      },
    })).not.toEqual([]);
  });

  it('gets and sets nested paths without mutating the source', () => {
    const source = { project: { name: 'Antes' } };
    const next = setPath(source, 'project.name', 'Depois');
    expect(getPath(next, 'project.name')).toEqual({ exists: true, value: 'Depois' });
    expect(source.project.name).toBe('Antes');
  });

  it('creates stable ASCII slugs', () => {
    expect(slugifyProjectName('Máquina de Receita com IA')).toBe('maquina-de-receita-com-ia');
  });

  it('preserves zero, false, unknown and not_applicable values during migration', () => {
    const result = migrateLegacyBrief(
      {
        schemaVersion: '0.1.0',
        project: { slug: 'preserve-values' },
        data: { visitors: 0 },
        brand: { approvedDirection: false },
        integrations: { apifyStatus: 'unknown' },
        fieldMeta: { 'integrations.apifyStatus': { source: 'not_applicable' } },
      },
      { id: 'brief-2', workspaceId: 'workspace-1', projectId: 'project-2', now: '2026-07-09T00:00:00.000Z' },
    );
    expect(result.document.data.data).toEqual({ visitors: 0 });
    expect(result.document.data.brand).toEqual({ approvedDirection: false });
    expect(result.document.data.integrations).toEqual({ apifyStatus: 'unknown' });
    expect(result.document.fieldSources['integrations.apifyStatus']?.confirmation).toBe('not_applicable');
  });

  it('returns every invalid field path without changing the source document', () => {
    const source = { schemaVersion: '0.1.0', project: { slug: 'Bad Slug' }, artifacts: { offerbook: 'yes' } };
    expect(validateLegacyBrief(source).map((issue) => issue.path)).toEqual(expect.arrayContaining([
      'project.slug', 'artifacts',
    ]));
    expect(source).toEqual({ schemaVersion: '0.1.0', project: { slug: 'Bad Slug' }, artifacts: { offerbook: 'yes' } });
  });

  it('rejects malformed nested project and field metadata values', () => {
    expect(validateLegacyBrief({
      schemaVersion: '0.1.0',
      project: { slug: 'valido', name: {}, unknownField: 'x' },
      fieldMeta: { 'project.slug': { source: 'invalid', updatedAt: 42, extra: true } },
    }).map((issue) => issue.path)).toEqual(expect.arrayContaining([
      'project.name', 'project.unknownField', 'fieldMeta.project.slug.source',
      'fieldMeta.project.slug.updatedAt', 'fieldMeta.project.slug.extra',
    ]));
  });

  it('rejects a document without the required legacy schemaVersion', () => {
    expect(validateLegacyBrief({ project: { slug: 'sem-versao' } }).map((issue) => issue.path))
      .toContain('schemaVersion');
  });
});
