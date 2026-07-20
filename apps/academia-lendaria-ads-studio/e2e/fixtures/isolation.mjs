/**
 * STORY-23.W4.2 / audit finding 4.1 — isolamento de fixtures e2e do DB da UI.
 *
 * Problema: fixtures com service_role (ex.: traffic-pilot "Validação A3 · fixture
 * isolada") escreviam no mesmo Supabase local que a UI de desenvolvimento, e um
 * abort mid-suite deixava campanha fantasma visível.
 *
 * Estratégia (barata e fail-closed; sem segundo cluster Supabase):
 * 1. Opt-in explícito via E2E_ISOLATED_DB=1 (Playwright/fixtures não assumem DB
 *    do aluno silenciosamente).
 * 2. URL do Supabase DEVE ser loopback (127.0.0.1 / localhost / ::1).
 * 3. Registro de teardown idempotente + hooks SIGINT/SIGTERM/beforeExit para
 *    limpar mesmo em interrupt mid-suite.
 * 4. Suites sobem webServer próprio (portas fixture); config Playwright sem
 *    webServer global apontando ao .env do aluno.
 *
 * Documentação: e2e/README.md
 */

/** Flag canônica — aceite "1" ou "true" (case-insensitive). */
export const E2E_ISOLATED_DB_ENV = 'E2E_ISOLATED_DB';

/** @typedef {{ label: string, cleanup: () => Promise<void> | void, ran?: boolean }} TeardownEntry */

/** @type {Set<TeardownEntry>} */
const teardownRegistry = new Set();

let hooksInstalled = false;
let interruptTeardownRunning = false;

/**
 * @param {string | undefined | null} url
 * @returns {boolean}
 */
export function isLocalSupabaseUrl(url) {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url);
    return parsed.hostname === '127.0.0.1'
      || parsed.hostname === 'localhost'
      || parsed.hostname === '::1'
      || parsed.hostname === '[::1]';
  } catch {
    return false;
  }
}

/**
 * @param {string | undefined | null} raw
 * @returns {boolean}
 */
export function isE2eIsolatedDbEnabled(raw = process.env[E2E_ISOLATED_DB_ENV]) {
  if (raw == null) return false;
  const normalized = String(raw).trim().toLowerCase();
  return normalized === '1' || normalized === 'true' || normalized === 'yes';
}

/**
 * Gate fail-closed: service_role fixtures / Playwright e2e com DB só rodam com
 * opt-in explícito e alvo local.
 *
 * @param {{ url?: string, serviceRoleKey?: string, source?: string }} [config]
 */
export function assertE2eDbIsolation(config = {}) {
  const source = config.source ? ` (${config.source})` : '';

  if (!isE2eIsolatedDbEnabled()) {
    throw new Error(
      [
        `E2E isolation gate${source}: set ${E2E_ISOLATED_DB_ENV}=1 before running`,
        'service_role fixtures or Playwright suites that seed Supabase.',
        'This prevents silent pollution of the student/UI database.',
        'See apps/academia-lendaria-ads-studio/e2e/README.md.',
      ].join(' '),
    );
  }

  if (config.url != null && !isLocalSupabaseUrl(config.url)) {
    throw new Error(
      [
        `E2E isolation gate${source}: Supabase URL must be loopback`,
        `(127.0.0.1 / localhost / ::1). Refusing remote/student target: ${config.url}`,
      ].join(' '),
    );
  }

  if (config.serviceRoleKey != null && String(config.serviceRoleKey).trim() === '') {
    throw new Error(`E2E isolation gate${source}: service_role key is empty.`);
  }

  return true;
}

/**
 * Playwright/global setup: same gate, without requiring a config object yet.
 * Call before any suite that may seed DB. Demo-only suites should not call this.
 */
export function assertPlaywrightDbIsolation(source = 'playwright.config') {
  return assertE2eDbIsolation({ source });
}

/**
 * Register an idempotent cleanup that runs on normal cleanup() AND on interrupt
 * (SIGINT / SIGTERM / beforeExit). Safe to call cleanup multiple times.
 *
 * @param {string} label
 * @param {() => Promise<void> | void} cleanupFn
 * @returns {() => Promise<void>} wrapped cleanup (idempotent, removes self after success)
 */
export function registerFixtureTeardown(label, cleanupFn) {
  if (typeof cleanupFn !== 'function') {
    throw new TypeError(`registerFixtureTeardown(${label}): cleanup must be a function`);
  }

  /** @type {TeardownEntry} */
  const entry = { label, cleanup: cleanupFn, ran: false };
  teardownRegistry.add(entry);
  ensureInterruptHooks();

  return async function runRegisteredCleanup() {
    if (entry.ran) return;
    entry.ran = true;
    try {
      await cleanupFn();
    } finally {
      teardownRegistry.delete(entry);
    }
  };
}

/**
 * Run every registered teardown once (used by interrupt hooks and tests).
 * Errors are collected; all entries still attempt cleanup.
 *
 * @param {{ reason?: string }} [opts]
 * @returns {Promise<{ ran: string[], errors: Array<{ label: string, error: unknown }> }>}
 */
export async function runAllFixtureTeardowns(opts = {}) {
  const reason = opts.reason ?? 'manual';
  const ran = [];
  const errors = [];
  const entries = [...teardownRegistry];

  for (const entry of entries) {
    if (entry.ran) continue;
    entry.ran = true;
    try {
      await entry.cleanup();
      ran.push(entry.label);
    } catch (error) {
      errors.push({ label: entry.label, error });
      // eslint-disable-next-line no-console
      console.error(`[e2e-isolation] teardown failed for ${entry.label} (${reason}):`, error);
    } finally {
      teardownRegistry.delete(entry);
    }
  }

  return { ran, errors };
}

/** Test helper — active registered labels. */
export function listRegisteredTeardowns() {
  return [...teardownRegistry].map((entry) => entry.label);
}

/** Test helper — clear registry without running cleanups. */
export function resetTeardownRegistryForTests() {
  teardownRegistry.clear();
  interruptTeardownRunning = false;
}

function ensureInterruptHooks() {
  if (hooksInstalled) return;
  hooksInstalled = true;

  const onSignal = (signal) => {
    if (interruptTeardownRunning) return;
    interruptTeardownRunning = true;
    // eslint-disable-next-line no-console
    console.error(`[e2e-isolation] ${signal}: running registered fixture teardowns…`);
    void runAllFixtureTeardowns({ reason: signal }).finally(() => {
      // Prefer process.exitCode so Playwright can finish reporters when possible;
      // force-exit only for hard signals so mid-suite abort still cleans.
      const code = signal === 'SIGINT' ? 130 : signal === 'SIGTERM' ? 143 : 1;
      // Give a tick for I/O flush, then exit — otherwise hung suite leaves DB dirty.
      setTimeout(() => {
        process.exit(code);
      }, 50).unref?.();
    });
  };

  process.on('SIGINT', () => onSignal('SIGINT'));
  process.on('SIGTERM', () => onSignal('SIGTERM'));
  process.on('beforeExit', () => {
    if (teardownRegistry.size === 0 || interruptTeardownRunning) return;
    interruptTeardownRunning = true;
    void runAllFixtureTeardowns({ reason: 'beforeExit' });
  });
}

/**
 * Inventory of known service_role fixture modules (finding 4.1).
 * Kept as data for docs/smoke — not imported to avoid circular load.
 */
export const SERVICE_ROLE_FIXTURE_INVENTORY = Object.freeze([
  {
    id: 'traffic-pilot',
    path: 'e2e/fixtures/traffic-pilot/fixture.mjs',
    campaignMarker: 'Validação A3 · fixture isolada',
    usesServiceRole: true,
  },
  {
    id: 'campaign-readiness',
    path: 'e2e/fixtures/campaign-readiness/fixture.mjs',
    campaignMarker: 'Campanha fixture · warning · 20.W5.1',
    usesServiceRole: true,
  },
  {
    id: 'document-pack',
    path: 'e2e/fixtures/document-pack/fixture.mjs',
    campaignMarker: null,
    usesServiceRole: true,
  },
  {
    id: 'document-pack-v2',
    path: 'e2e/fixtures/document-pack-v2/fixture.mjs',
    campaignMarker: null,
    usesServiceRole: true,
  },
  {
    id: 'story-17-w4-3-inline',
    path: 'e2e/story-17-w4-3-project-archival.mjs',
    campaignMarker: null,
    usesServiceRole: true,
  },
  {
    id: 'story-9-w2-inline',
    path: 'e2e/story-9-w2-real-project.mjs',
    campaignMarker: null,
    usesServiceRole: true,
  },
  {
    id: 'story-8-w3-2-inline',
    path: 'e2e/story-8-w3-2.mjs',
    campaignMarker: null,
    usesServiceRole: true,
    note: 'service_role only for demo user ensure when E2E_BASE_URL set',
  },
]);
