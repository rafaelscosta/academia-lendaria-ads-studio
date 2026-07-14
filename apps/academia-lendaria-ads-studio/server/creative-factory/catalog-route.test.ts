import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../app.js';
import type { CreativeCatalogService } from './catalog.js';

const TOKEN = 'catalog-route-test-token';
const apps: FastifyInstance[] = [];

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

describe('GET /api/local/creative-factory/catalog', () => {
  it('keeps the catalog behind the local token and returns the injected CLI snapshot', async () => {
    const service: CreativeCatalogService = {
      read: async (slug) => ({
        schemaVersion: '1.0.0', factoryVersion: '2.2.0', catalogHash: 'b'.repeat(64),
        packs: [{ id: 'acme-extension', version: '1.0.0', path: `projetos/${slug}/creative-factory/packs/acme-extension` }],
        entities: [],
      }),
      resolveExplicit: async () => { throw new Error('not used'); },
    };
    const app = await buildApp({
      skillRunner: null,
      localRunnerToken: TOKEN,
      creativeCatalogService: service,
      resolveProjectSlug: async () => 'acme',
      recoverOnBoot: false,
    });
    apps.push(app);

    const unauthorized = await app.inject({ method: 'GET', url: '/api/local/creative-factory/catalog?projectId=p1' });
    expect(unauthorized.statusCode).toBe(401);

    const response = await app.inject({
      method: 'GET', url: '/api/local/creative-factory/catalog?projectId=p1',
      headers: { 'x-local-runner-token': TOKEN },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      schemaVersion: '1.0.0', factoryVersion: '2.2.0', catalogHash: 'b'.repeat(64),
    });
    expect(response.headers['cache-control']).toBe('private, no-store');
  });
});
