/**
 * Playwright globalSetup — STORY-23.W4.2 / finding 4.1.
 *
 * AC4: Playwright must not silently assume the student UI DB.
 * - This config intentionally has NO global `webServer` (see playwright.config.ts).
 * - Service_role fixtures hard-require E2E_ISOLATED_DB=1 + loopback URL.
 * - Demo-only specs (e.g. campaign-readiness-gate) may run without the flag;
 *   DB-seeding suites fail at fixture assert if the flag is missing.
 *
 * If VITE_SUPABASE_URL (or SUPABASE_URL) is present and non-loopback, fail closed
 * so a student/remote project is never used by accident under this runner.
 */
import {
  E2E_ISOLATED_DB_ENV,
  isE2eIsolatedDbEnabled,
  isLocalSupabaseUrl,
} from './fixtures/isolation.mjs';

export default async function globalSetup() {
  for (const key of ['VITE_SUPABASE_URL', 'SUPABASE_URL']) {
    const url = process.env[key];
    if (url && !isLocalSupabaseUrl(url)) {
      throw new Error(
        [
          `Playwright isolation gate: ${key} points to a non-local Supabase (${url}).`,
          'Refusing to run e2e against a remote/student database.',
          'Use supabase local (127.0.0.1) + E2E_ISOLATED_DB=1 for DB-seeding suites.',
          'See e2e/README.md.',
        ].join(' '),
      );
    }
  }

  if (!isE2eIsolatedDbEnabled()) {
    // Soft notice only — demo specs stay runnable; traffic/readiness fixtures still hard-gate.
    // eslint-disable-next-line no-console
    console.warn(
      `[e2e-isolation] ${E2E_ISOLATED_DB_ENV} is not set. Demo-only specs may run; ` +
        `any service_role fixture will fail closed until you export ${E2E_ISOLATED_DB_ENV}=1. ` +
        'See e2e/README.md.',
    );
  }
}
