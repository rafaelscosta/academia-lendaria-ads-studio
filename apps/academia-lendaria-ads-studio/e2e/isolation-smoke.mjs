/**
 * STORY-23.W4.2 — e2e smoke isolation proof (finding 4.1).
 *
 * Proves:
 *  1. Gate blocks without E2E_ISOLATED_DB (fail-closed).
 *  2. With flag + local Supabase: traffic-pilot fixture seeds "Validação A3",
 *     simulated mid-suite abort teardown removes the campaign, so it cannot
 *     remain visible in the default development UI DB.
 *  3. cleanup() is idempotent (safe to call twice / after interrupt).
 *
 * Usage:
 *   E2E_ISOLATED_DB=1 node e2e/isolation-smoke.mjs
 *
 * If local Supabase is not running, steps 2–3 are skipped with exit 0 after
 * gate proof (unit isolation still covered by isolation.test.mjs).
 * Pass --require-db to fail when Supabase is unavailable.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import {
  E2E_ISOLATED_DB_ENV,
  assertE2eDbIsolation,
  isE2eIsolatedDbEnabled,
  isLocalSupabaseUrl,
  runAllFixtureTeardowns,
} from './fixtures/isolation.mjs';
import { createTrafficPilotFixture, TRAFFIC_PILOT } from './fixtures/traffic-pilot/fixture.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const appRoot = resolve(__dirname, '..');
const requireDb = process.argv.includes('--require-db');

function log(step, message) {
  console.log(`[isolation-smoke] ${step}: ${message}`);
}

function proveGateFailClosed() {
  const saved = process.env[E2E_ISOLATED_DB_ENV];
  delete process.env[E2E_ISOLATED_DB_ENV];
  assert.equal(isE2eIsolatedDbEnabled(), false);
  assert.throws(
    () => assertE2eDbIsolation({ url: 'http://127.0.0.1:54321', source: 'isolation-smoke' }),
    /E2E isolation gate/,
  );
  if (saved === undefined) {
    // leave unset for caller to re-enable
  } else {
    process.env[E2E_ISOLATED_DB_ENV] = saved;
  }
  log('AC4', 'Playwright/fixtures do not assume student DB without E2E_ISOLATED_DB flag');
}

function tryLocalSupabase() {
  try {
    const raw = execFileSync('supabase', ['status', '-o', 'json'], {
      cwd: appRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const status = JSON.parse(raw);
    const url = status.API_URL;
    if (!isLocalSupabaseUrl(url)) {
      throw new Error(`Supabase status returned non-local URL: ${url}`);
    }
    return {
      url,
      anonKey: status.ANON_KEY,
      serviceRoleKey: status.SERVICE_ROLE_KEY,
    };
  } catch (error) {
    return { error };
  }
}

async function campaignExists(admin, campaignId) {
  const { data, error } = await admin.from('ads_campaigns').select('id, name').eq('id', campaignId).maybeSingle();
  if (error && !['PGRST205', '42P01'].includes(error.code)) {
    throw new Error(`probe ads_campaigns failed: ${error.message}`);
  }
  return data;
}

async function proveAbortMidSuiteDoesNotLeaveFixture() {
  if (!isE2eIsolatedDbEnabled()) {
    process.env[E2E_ISOLATED_DB_ENV] = '1';
  }

  const local = tryLocalSupabase();
  if (local.error) {
    const message = local.error instanceof Error ? local.error.message : String(local.error);
    if (requireDb) {
      throw new Error(`--require-db set but local Supabase unavailable: ${message}`);
    }
    log('SKIP-DB', `local Supabase unavailable (${message.split('\n')[0]}); gate proof only`);
    return { skippedDb: true };
  }

  assertE2eDbIsolation({ url: local.url, serviceRoleKey: local.serviceRoleKey, source: 'isolation-smoke' });

  const fixture = await createTrafficPilotFixture();
  const admin = createClient(local.url, local.serviceRoleKey, { auth: { persistSession: false } });

  const before = await campaignExists(admin, TRAFFIC_PILOT.campaignId);
  assert.ok(before, 'fixture campaign should exist after seed');
  assert.equal(before.name, TRAFFIC_PILOT.campaignName);
  assert.equal(before.name, 'Validação A3 · fixture isolada');
  log('SEED', `campaign present: ${before.name}`);

  // Simulate mid-suite abort: interrupt path drains registry instead of normal finally.
  const interrupt = await runAllFixtureTeardowns({ reason: 'simulated-SIGINT-mid-suite' });
  assert.ok(
    interrupt.ran.some((label) => label.includes('traffic-pilot')),
    `expected traffic-pilot teardown in interrupt path, got: ${JSON.stringify(interrupt.ran)}`,
  );
  assert.equal(interrupt.errors.length, 0, JSON.stringify(interrupt.errors));

  const afterInterrupt = await campaignExists(admin, TRAFFIC_PILOT.campaignId);
  assert.equal(afterInterrupt, null, 'campaign must not remain after mid-suite abort teardown');
  log('AC1', 'abort mid-suite does not leave Validação A3 campaign in local DB');

  // Idempotent: normal cleanup after interrupt must not throw
  await fixture.cleanup();
  await fixture.cleanup();
  log('AC2', 'cleanup is idempotent after interrupt');

  return { skippedDb: false };
}

async function main() {
  log('START', 'STORY-23.W4.2 isolation smoke');

  // AC4 gate proof always runs with flag cleared first
  proveGateFailClosed();

  // Re-enable for live path (caller should have set it; we restore for smoke)
  if (!isE2eIsolatedDbEnabled()) {
    process.env[E2E_ISOLATED_DB_ENV] = '1';
    log('ENV', 'set E2E_ISOLATED_DB=1 for live isolation proof in this process');
  }

  const result = await proveAbortMidSuiteDoesNotLeaveFixture();
  log('DONE', result.skippedDb ? 'gate PASS (DB path skipped)' : 'gate + DB isolation PASS');
  console.log(JSON.stringify({
    story: '23.W4.2',
    finding: '4.1',
    gateFailClosed: true,
    dbProof: !result.skippedDb,
    campaignMarker: TRAFFIC_PILOT.campaignName,
    flag: E2E_ISOLATED_DB_ENV,
  }, null, 2));
}

main().catch((error) => {
  console.error('[isolation-smoke] FAIL:', error);
  process.exitCode = 1;
});
