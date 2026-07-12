import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { createBrandPackBuilderService, type BrandPackBuilderService } from './brand-pack-builder.js';
import { buildApp } from '../app.js';
import { LOCAL_RUNNER_TOKEN_HEADER } from '../local-runner-security.js';

const REPO_ROOT = resolve(import.meta.dirname, '../../../..');
const DESIGN = `---
name: Marca de Campo
description: Marca clara, precisa e humana para educação profissional.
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

Identidade aprovada para o teste de campo.
`;

describe('BrandPackBuilderService', () => {
  let projectsRoot = '';

  beforeEach(async () => {
    projectsRoot = await mkdtemp(join(tmpdir(), 'brand-pack-projects-'));
  });

  afterEach(async () => {
    await rm(projectsRoot, { recursive: true, force: true });
  });

  it('previews without persisting and saves a discoverable project pack', async () => {
    const service = createBrandPackBuilderService({
      repoRoot: REPO_ROOT,
      projectsRoot,
      resolveProjectSlug: async () => 'marca-campo',
    });
    const input = {
      projectId: 'project-1',
      designMarkdown: DESIGN,
      rightsNotice: 'Declaro que tenho direito de usar os ativos neste projeto.',
    };

    const preview = await service.preview(input);
    expect(preview.summary).toMatchObject({ id: 'marca-de-campo', status: 'valid', redistributable: false });
    await expect(readFile(join(projectsRoot, 'marca-campo', 'brand-pack', 'pack.json'))).rejects.toThrow();

    const saved = await service.save(input);
    expect(saved.summary.projectPath).toBe('projetos/marca-campo/brand-pack');
    const pack = JSON.parse(await readFile(join(projectsRoot, 'marca-campo', 'brand-pack', 'pack.json'), 'utf8'));
    expect(pack.identity.display_name).toBe('Marca de Campo');
    expect(pack.assets.files[0].path).toBe('assets/DESIGN.md');
    expect(await readFile(join(projectsRoot, 'marca-campo', 'brand-pack', 'preview.html'), 'utf8')).toContain('Marca de Campo');
  });

  it('rejects invalid logo bytes before invoking the builder', async () => {
    const service = createBrandPackBuilderService({
      repoRoot: REPO_ROOT,
      projectsRoot,
      resolveProjectSlug: async () => 'marca-campo',
    });
    await expect(service.preview({
      projectId: 'project-1',
      designMarkdown: DESIGN,
      rightsNotice: 'Declaro que tenho direito de usar os ativos neste projeto.',
      logo: { fileName: 'logo.png', mimeType: 'image/png', base64: Buffer.from('not a png file').toString('base64') },
    })).rejects.toThrow('não corresponde');
  });

  it('fails closed when the project slug is unavailable', async () => {
    const service = createBrandPackBuilderService({
      repoRoot: REPO_ROOT,
      projectsRoot,
      resolveProjectSlug: async () => null,
    });
    await expect(service.save({
      projectId: 'project-1',
      designMarkdown: DESIGN,
      rightsNotice: 'Declaro que tenho direito de usar os ativos neste projeto.',
    })).rejects.toThrow('slug autoritativo');
  });
});

describe('Brand Pack HTTP boundary', () => {
  let root = '';

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'brand-pack-http-'));
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('previews, saves and lists a project pack without exposing absolute paths', async () => {
    const response = {
      summary: {
        schemaVersion: '1.0.0' as const, status: 'valid' as const, id: 'marca-campo', displayName: 'Marca Campo',
        description: 'Marca de teste.',
        palette: { primary: '#D84C3F', secondary: '#2D6D68', background: '#FAFAF7', foreground: '#171719', accent: '#E9B33F' },
        typography: { heading: 'Instrument Serif', body: 'Inter Tight' }, assetCount: 1,
        redistributable: false as const, rightsNotice: 'Uso autorizado apenas neste projeto.', projectPath: 'projetos/marca-campo/brand-pack',
      },
      previewHtml: '<html></html>',
    };
    const service: BrandPackBuilderService = { preview: async () => response, save: async () => response };
    const packRoot = join(root, 'projetos', 'marca-campo', 'brand-pack');
    await mkdir(packRoot, { recursive: true });
    await writeFile(join(packRoot, 'pack.json'), JSON.stringify({
      schema_version: '1.0.0', pack_type: 'brand', id: 'marca-campo', identity: { display_name: 'Marca Campo' },
    }));
    const app = await buildApp({
      cohortRepoRoot: root,
      campaignRepo: null,
      skillRunner: null,
      localRunnerToken: 'brand-pack-token',
      recoverOnBoot: false,
      resolveProjectSlug: async () => 'marca-campo',
      brandPackBuilderService: service,
    });
    const headers = { [LOCAL_RUNNER_TOKEN_HEADER]: 'brand-pack-token' };
    const payload = {
      projectId: 'project-1', designMarkdown: DESIGN,
      rightsNotice: 'Declaro que tenho direito de usar os ativos neste projeto.',
    };
    try {
      const preview = await app.inject({ method: 'POST', url: '/api/local/creative-factory/brand-packs/preview', headers, payload });
      expect(preview.statusCode).toBe(200);
      const saved = await app.inject({ method: 'POST', url: '/api/local/creative-factory/brand-packs', headers, payload });
      expect(saved.statusCode).toBe(201);
      const listed = await app.inject({ method: 'GET', url: '/api/local/creative-factory/packs?type=brand&projectId=project-1', headers });
      expect(listed.statusCode).toBe(200);
      expect(listed.json().packs).toContainEqual(expect.objectContaining({
        id: 'marca-campo', source: 'project', path: 'projetos/marca-campo/brand-pack',
      }));
      expect(listed.body).not.toContain(root);
    } finally {
      await app.close();
    }
  });

  it('rejects malformed requests before the builder', async () => {
    const service: BrandPackBuilderService = {
      preview: async () => { throw new Error('não deveria executar'); },
      save: async () => { throw new Error('não deveria executar'); },
    };
    const app = await buildApp({
      cohortRepoRoot: root, campaignRepo: null, skillRunner: null,
      localRunnerToken: 'brand-pack-token', recoverOnBoot: false,
      resolveProjectSlug: async () => 'marca-campo', brandPackBuilderService: service,
    });
    try {
      const invalid = await app.inject({
        method: 'POST', url: '/api/local/creative-factory/brand-packs/preview',
        headers: { [LOCAL_RUNNER_TOKEN_HEADER]: 'brand-pack-token' },
        payload: { projectId: 'project-1', designMarkdown: 'curto', rightsNotice: 'sem' },
      });
      expect(invalid.statusCode).toBe(400);
      expect(invalid.json().code).toBe('INVALID_BRAND_PACK_INPUT');
    } finally {
      await app.close();
    }
  });
});
