/**
 * Unit + isolation proof for STORY-23.W4.2 (no Playwright browser required).
 *
 * Run:
 *   E2E_ISOLATED_DB=1 node --test e2e/fixtures/isolation.test.mjs
 *   # gate tests also pass without the flag (they toggle env themselves)
 *   node --test e2e/fixtures/isolation.test.mjs
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import {
  E2E_ISOLATED_DB_ENV,
  SERVICE_ROLE_FIXTURE_INVENTORY,
  assertE2eDbIsolation,
  assertPlaywrightDbIsolation,
  isE2eIsolatedDbEnabled,
  isLocalSupabaseUrl,
  listRegisteredTeardowns,
  registerFixtureTeardown,
  resetTeardownRegistryForTests,
  runAllFixtureTeardowns,
} from './isolation.mjs';

const originalFlag = process.env[E2E_ISOLATED_DB_ENV];

afterEach(() => {
  resetTeardownRegistryForTests();
  if (originalFlag === undefined) delete process.env[E2E_ISOLATED_DB_ENV];
  else process.env[E2E_ISOLATED_DB_ENV] = originalFlag;
});

describe('isLocalSupabaseUrl', () => {
  it('accepts loopback hosts', () => {
    assert.equal(isLocalSupabaseUrl('http://127.0.0.1:54321'), true);
    assert.equal(isLocalSupabaseUrl('http://localhost:54321'), true);
    assert.equal(isLocalSupabaseUrl('http://[::1]:54321'), true);
  });

  it('rejects remote / student targets', () => {
    assert.equal(isLocalSupabaseUrl('https://xyzcompany.supabase.co'), false);
    assert.equal(isLocalSupabaseUrl('https://db.aluno.example.com'), false);
    assert.equal(isLocalSupabaseUrl(''), false);
    assert.equal(isLocalSupabaseUrl(null), false);
  });
});

describe('E2E isolation gate (fail-closed)', () => {
  it('blocks when flag is absent', () => {
    delete process.env[E2E_ISOLATED_DB_ENV];
    assert.equal(isE2eIsolatedDbEnabled(), false);
    assert.throws(
      () => assertE2eDbIsolation({ url: 'http://127.0.0.1:54321', source: 'unit' }),
      /E2E isolation gate/,
    );
    assert.throws(() => assertPlaywrightDbIsolation(), /E2E isolation gate/);
  });

  it('blocks remote URL even with flag', () => {
    process.env[E2E_ISOLATED_DB_ENV] = '1';
    assert.throws(
      () => assertE2eDbIsolation({ url: 'https://xyz.supabase.co', source: 'unit' }),
      /loopback/,
    );
  });

  it('allows local URL with flag', () => {
    process.env[E2E_ISOLATED_DB_ENV] = 'true';
    assert.equal(
      assertE2eDbIsolation({
        url: 'http://127.0.0.1:54321',
        serviceRoleKey: 'test-key',
        source: 'unit',
      }),
      true,
    );
  });
});

describe('idempotent interrupt teardown registry', () => {
  it('runs cleanup once and supports mid-run abort simulation', async () => {
    let calls = 0;
    const cleanup = registerFixtureTeardown('fixture-a', async () => {
      calls += 1;
    });

    assert.deepEqual(listRegisteredTeardowns(), ['fixture-a']);

    // Normal path
    await cleanup();
    assert.equal(calls, 1);
    assert.deepEqual(listRegisteredTeardowns(), []);

    // Second call is no-op (idempotent)
    await cleanup();
    assert.equal(calls, 1);
  });

  it('runAllFixtureTeardowns clears all entries (abort mid-suite proof)', async () => {
    const order = [];
    registerFixtureTeardown('a', async () => {
      order.push('a');
    });
    registerFixtureTeardown('b', async () => {
      order.push('b');
    });

    const result = await runAllFixtureTeardowns({ reason: 'simulated-SIGINT' });
    assert.deepEqual(result.ran.sort(), ['a', 'b']);
    assert.equal(result.errors.length, 0);
    assert.deepEqual(listRegisteredTeardowns(), []);
    assert.deepEqual(order.sort(), ['a', 'b']);

    // Second interrupt is no-op
    const again = await runAllFixtureTeardowns({ reason: 'simulated-SIGINT-2' });
    assert.deepEqual(again.ran, []);
  });

  it('continues other teardowns if one fails', async () => {
    registerFixtureTeardown('boom', async () => {
      throw new Error('boom');
    });
    registerFixtureTeardown('ok', async () => {});

    const result = await runAllFixtureTeardowns({ reason: 'partial-fail' });
    assert.ok(result.ran.includes('ok'));
    assert.equal(result.errors.length, 1);
    assert.equal(result.errors[0].label, 'boom');
  });
});

describe('service_role fixture inventory (4.1)', () => {
  it('lists traffic-pilot Validação A3 marker and all service_role modules', () => {
    const traffic = SERVICE_ROLE_FIXTURE_INVENTORY.find((item) => item.id === 'traffic-pilot');
    assert.ok(traffic);
    assert.equal(traffic.campaignMarker, 'Validação A3 · fixture isolada');
    assert.ok(SERVICE_ROLE_FIXTURE_INVENTORY.every((item) => item.usesServiceRole));
    assert.ok(SERVICE_ROLE_FIXTURE_INVENTORY.length >= 4);
  });
});
