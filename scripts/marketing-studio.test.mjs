import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import {
  aggregateReadiness,
  buildLauncherServiceEnv,
  codexCliEnvironment,
  fixedLocalTestLoginEnabled,
  imageMagickPreflightRecovery,
  isOwnedCommand,
  loadRepoEnvironment,
  marketingStudioConfigPath,
  parseCli,
  pythonPreflightRecovery,
  readProjectsRootPreferenceSync,
  redact,
  resolveCohortRepoRoot,
  resolveProjectsRoot,
  resolveProjectsRootDetailed,
  runtimePaths,
  supabaseCliRecovery,
  withManagedRuntimeChecks,
  windowsTaskkillArgs,
} from './marketing-studio.mjs';

test('parseCli exposes one-command defaults and custom isolated ports', () => {
  assert.deepEqual(parseCli([]), {
    command: 'start',
    webPort: 5177,
    bffPort: 3002,
    openBrowser: true,
    install: true,
  });
  assert.deepEqual(parseCli(['check', '--web-port', '5188', '--bff-port', '3308', '--no-browser', '--no-install']), {
    command: 'check',
    webPort: 5188,
    bffPort: 3308,
    openBrowser: false,
    install: false,
  });
  assert.throws(() => parseCli(['start', '--web-port', '3002', '--bff-port', '3002']), /diferentes/);
});

test('aggregateReadiness blocks only required blockers and preserves degradation', () => {
  assert.equal(aggregateReadiness([
    { status: 'ready', required: true },
    { status: 'degraded', required: false },
  ]), 'degraded');
  assert.equal(aggregateReadiness([
    { status: 'blocked', required: false },
    { status: 'ready', required: true },
  ]), 'blocked');
  assert.equal(aggregateReadiness([{ status: 'blocked', required: true }]), 'blocked');
});

test('managed runtime replaces its own occupied ports with healthy service checks', () => {
  const checks = withManagedRuntimeChecks([
    { id: 'node', label: 'Node.js', status: 'ready', detail: 'ok', required: true },
    { id: 'ports', label: 'Portas locais', status: 'blocked', detail: 'ocupadas', required: true },
  ], { webPort: 5177, bffPort: 3002 });
  assert.equal(checks.find((item) => item.id === 'ports').status, 'ready');
  assert.equal(checks.find((item) => item.id === 'bff').status, 'ready');
  assert.equal(checks.find((item) => item.id === 'web').status, 'ready');
  assert.equal(aggregateReadiness(checks), 'ready');
});

test('redact removes API/JWT/database secret shapes from recovery output', () => {
  const value = redact('sk-abcdefghijklmnopqrstuvwxyz sb_secret_abcdefghijklmnopqrstuvwxyz eyJabcdefghijklmnopqrstuvwxyz.pqrstuvwxyz.xyzxyzxyz postgresql://user:pass@localhost/db');
  assert.equal(value.includes('sk-'), false);
  assert.equal(value.includes('sb_secret_'), false);
  assert.equal(value.includes('eyJ'), false);
  assert.equal(value.includes('user:pass'), false);
});

test('shutdown ownership requires both the repo root and an expected process marker', () => {
  const root = '/tmp/cohort-marketing';
  assert.equal(isOwnedCommand(`node ${root}/apps/studio/node_modules/vite/bin/vite.js`, root), true);
  assert.equal(isOwnedCommand('node /tmp/other/node_modules/vite/bin/vite.js', root), false);
  assert.equal(isOwnedCommand(`node ${root}-other/apps/studio/node_modules/vite/bin/vite.js`, root), false);
  assert.equal(isOwnedCommand(`node ${root}/scripts/unrelated.mjs`, root), false);
});

test('runtime paths are stable per checkout and do not live inside the repo', () => {
  assert.deepEqual(runtimePaths('/tmp/a'), runtimePaths('/tmp/a'));
  assert.notDeepEqual(runtimePaths('/tmp/a'), runtimePaths('/tmp/b'));
  assert.equal(runtimePaths('/tmp/a').state.startsWith('/tmp/a'), false);
});

test('Codex preflight never inherits API keys and preserves session paths', () => {
  const env = codexCliEnvironment({ PATH: '/bin', HOME: '/tmp/home', OPENAI_API_KEY: 'forbidden', CODEX_API_KEY: 'forbidden' });
  assert.deepEqual(env, { PATH: '/bin', HOME: '/tmp/home' });
});

test('fixed local test login is explicit and accepts conventional true values', () => {
  assert.equal(fixedLocalTestLoginEnabled({}), false);
  assert.equal(fixedLocalTestLoginEnabled({ MARKETING_STUDIO_FIXED_TEST_LOGIN: 'false' }), false);
  assert.equal(fixedLocalTestLoginEnabled({ MARKETING_STUDIO_FIXED_TEST_LOGIN: 'true' }), true);
  assert.equal(fixedLocalTestLoginEnabled({ MARKETING_STUDIO_FIXED_TEST_LOGIN: '1' }), true);
  assert.equal(fixedLocalTestLoginEnabled({ MARKETING_STUDIO_FIXED_TEST_LOGIN: 'ON' }), true);
});

test('loads optional launcher ports from the repository .env', async () => {
  const directory = await mkdtemp(resolve(tmpdir(), 'marketing-studio-env-'));
  const previousWeb = process.env.MARKETING_STUDIO_WEB_PORT;
  const previousBff = process.env.MARKETING_STUDIO_BFF_PORT;
  delete process.env.MARKETING_STUDIO_WEB_PORT;
  delete process.env.MARKETING_STUDIO_BFF_PORT;
  try {
    await writeFile(resolve(directory, '.env'), 'MARKETING_STUDIO_WEB_PORT=5199\nMARKETING_STUDIO_BFF_PORT=3399\n');
    loadRepoEnvironment(directory);
    assert.deepEqual(parseCli(['start', '--no-browser']), {
      command: 'start',
      webPort: 5199,
      bffPort: 3399,
      openBrowser: false,
      install: true,
    });
  } finally {
    if (previousWeb === undefined) delete process.env.MARKETING_STUDIO_WEB_PORT;
    else process.env.MARKETING_STUDIO_WEB_PORT = previousWeb;
    if (previousBff === undefined) delete process.env.MARKETING_STUDIO_BFF_PORT;
    else process.env.MARKETING_STUDIO_BFF_PORT = previousBff;
    await rm(directory, { recursive: true, force: true });
  }
});

test('Windows shutdown targets the complete process tree', () => {
  assert.deepEqual(windowsTaskkillArgs(123), ['/PID', '123', '/T']);
  assert.deepEqual(windowsTaskkillArgs(123, true), ['/PID', '123', '/T', '/F']);
});

test('resolveCohortRepoRoot prefers user COHORT_REPO_ROOT over default repo root', () => {
  assert.equal(resolveCohortRepoRoot({}, '/default/repo'), '/default/repo');
  assert.equal(resolveCohortRepoRoot({ COHORT_REPO_ROOT: '  /user/cohort  ' }, '/default/repo'), '/user/cohort');
  assert.equal(resolveCohortRepoRoot({ COHORT_REPO_ROOT: '' }, '/default/repo'), '/default/repo');
});

test('resolveProjectsRoot prefers PROJECTS_ROOT then cohort/projetos', () => {
  assert.equal(resolveProjectsRoot({ PROJECTS_ROOT: '/custom/projects' }, '/cohort'), '/custom/projects');
  assert.equal(resolveProjectsRoot({}, '/cohort'), resolve('/cohort', 'projetos'));
  assert.equal(
    resolveProjectsRoot({ COHORT_REPO_ROOT: '/from-env', PROJECTS_ROOT: '' }, '/fallback'),
    resolve('/fallback', 'projetos'),
  );
});

test('resolveProjectsRootDetailed honors local preference after env (STORY-23.W3.1)', async () => {
  const cohort = await mkdtemp(join(tmpdir(), 'ms-pref-'));
  try {
    const configPath = marketingStudioConfigPath(cohort);
    await mkdir(resolve(cohort, '.marketing-studio'), { recursive: true });
    await writeFile(configPath, JSON.stringify({
      schemaVersion: 'marketing-studio-local-config.v1',
      projectsRoot: resolve(cohort, 'custom-from-pref'),
    }));
    assert.equal(readProjectsRootPreferenceSync(cohort), resolve(cohort, 'custom-from-pref'));
    assert.deepEqual(resolveProjectsRootDetailed({}, cohort), {
      projectsRoot: resolve(cohort, 'custom-from-pref'),
      source: 'preference',
    });
    assert.deepEqual(resolveProjectsRootDetailed({ PROJECTS_ROOT: '/env-wins' }, cohort), {
      projectsRoot: '/env-wins',
      source: 'env',
    });
    // Preference path is NOT the default — preflight must not target the default shadow.
    assert.notEqual(resolveProjectsRootDetailed({}, cohort).projectsRoot, resolve(cohort, 'projetos'));
  } finally {
    await rm(cohort, { recursive: true, force: true });
  }
});

test('buildLauncherServiceEnv preserves user COHORT_REPO_ROOT and PROJECTS_ROOT (no silent overwrite)', () => {
  const { env, cohortRepoRoot, projectsRoot, precedence } = buildLauncherServiceEnv({
    baseEnv: {
      PATH: '/bin',
      COHORT_REPO_ROOT: '/operator/cohort',
      PROJECTS_ROOT: '/operator/projects',
      OPENAI_API_KEY: 'must-be-stripped',
    },
    repoRoot: '/default/repo',
    codexBin: '/usr/local/bin/codex',
    supabaseEnv: { API_URL: 'http://127.0.0.1:54321', SERVICE_ROLE_KEY: 'role' },
    creativeRoot: '/tmp/creative',
    readinessFile: '/tmp/ready.json',
    token: 'boundary-token',
    bffPort: 3002,
    webPort: 5177,
  });
  assert.equal(env.COHORT_REPO_ROOT, '/operator/cohort');
  assert.equal(env.PROJECTS_ROOT, '/operator/projects');
  assert.equal(cohortRepoRoot, '/operator/cohort');
  assert.equal(projectsRoot, '/operator/projects');
  assert.deepEqual(precedence, { cohort: 'user', projects: 'user' });
  assert.equal(env.OPENAI_API_KEY, undefined);
  assert.equal(env.LOCAL_SKILL_RUNNER_ENABLED, 'true');
  assert.equal(env.PORT, '3002');
});

test('buildLauncherServiceEnv defaults COHORT_REPO_ROOT without inventing PROJECTS_ROOT', () => {
  const { env, cohortRepoRoot, projectsRoot, precedence } = buildLauncherServiceEnv({
    baseEnv: { PATH: '/bin' },
    repoRoot: '/default/repo',
    codexBin: 'codex',
    supabaseEnv: { API_URL: 'http://x', SERVICE_ROLE_KEY: 'k' },
    creativeRoot: '/c',
    readinessFile: '/r',
    token: 't',
    bffPort: 3002,
    webPort: 5177,
  });
  assert.equal(env.COHORT_REPO_ROOT, '/default/repo');
  assert.equal(env.PROJECTS_ROOT, undefined);
  assert.equal(cohortRepoRoot, '/default/repo');
  assert.equal(projectsRoot, resolve('/default/repo', 'projetos'));
  assert.deepEqual(precedence, { cohort: 'default', projects: 'default' });
});

test('buildLauncherServiceEnv uses preference without inventing PROJECTS_ROOT env', async () => {
  const cohort = await mkdtemp(join(tmpdir(), 'ms-launcher-pref-'));
  try {
    await mkdir(resolve(cohort, '.marketing-studio'), { recursive: true });
    await writeFile(marketingStudioConfigPath(cohort), JSON.stringify({
      schemaVersion: 'marketing-studio-local-config.v1',
      projectsRoot: resolve(cohort, 'pref-projects'),
    }));
    const { env, projectsRoot, precedence } = buildLauncherServiceEnv({
      baseEnv: { PATH: '/bin', COHORT_REPO_ROOT: cohort },
      repoRoot: '/default/repo',
      codexBin: 'codex',
      supabaseEnv: { API_URL: 'http://x', SERVICE_ROLE_KEY: 'k' },
      creativeRoot: '/c',
      readinessFile: '/r',
      token: 't',
      bffPort: 3002,
      webPort: 5177,
    });
    assert.equal(projectsRoot, resolve(cohort, 'pref-projects'));
    assert.equal(env.PROJECTS_ROOT, undefined);
    assert.equal(precedence.projects, 'preference');
  } finally {
    await rm(cohort, { recursive: true, force: true });
  }
});

test('runtime paths use os.tmpdir and stay outside the repo checkout', () => {
  const paths = runtimePaths('/repo/checkout');
  assert.equal(paths.directory.startsWith(tmpdir()), true);
  assert.equal(paths.state.includes('/repo/checkout'), false);
});

test('preflight recovery messages cover Windows and macOS for Python, ImageMagick and Supabase CLI', () => {
  assert.match(pythonPreflightRecovery('win32'), /winget|python\.org|PATH/i);
  assert.match(pythonPreflightRecovery('darwin'), /brew|python3/i);
  assert.match(imageMagickPreflightRecovery('win32'), /ImageMagick|winget|magick/i);
  assert.match(imageMagickPreflightRecovery('darwin'), /brew|imagemagick/i);
  assert.match(supabaseCliRecovery('win32'), /scoop|Windows|releases/i);
  assert.match(supabaseCliRecovery('darwin'), /brew install supabase/i);
});
