import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.EPIC_17_RECOVERY_PORT ?? '5199');
if (!Number.isSafeInteger(port) || port < 1 || port > 65_535) {
  throw new Error('EPIC_17_RECOVERY_PORT deve ser uma porta TCP válida.');
}
const origin = `http://127.0.0.1:${port}`;
const runtimeModule = `/@fs/${resolve(appRoot, 'src/lib/skill-runtime.ts')}`;
const workspaceModule = `/@fs/${resolve(appRoot, 'src/hooks/use-project-workspace.ts')}`;

async function waitForServer(): Promise<void> {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      if ((await fetch(origin)).ok) return;
    } catch {
      // Vite is still booting.
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 125));
  }
  throw new Error(`Vite não respondeu em ${origin}.`);
}

const vite = spawn(process.execPath, [
  resolve(appRoot, 'node_modules/vite/bin/vite.js'),
  '--config', resolve(appRoot, 'e2e/fixtures/story-17-w2/vite.config.mjs'),
  '--host', '127.0.0.1', '--port', String(port), '--strictPort',
], { cwd: appRoot, stdio: ['ignore', 'pipe', 'pipe'] });

let output = '';
vite.stdout.on('data', (chunk) => { output += String(chunk); });
vite.stderr.on('data', (chunk) => { output += String(chunk); });

let browser;
try {
  await waitForServer();
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.goto(origin, { waitUntil: 'domcontentloaded' });
  // tsx preserves function names through a helper when serializing callbacks;
  // expose the no-op helper inside Chromium before Playwright evaluates one.
  await page.evaluate('globalThis.__name = (target) => target');

  const result = await page.evaluate(async ({ runtimeUrl, workspaceUrl }) => {
    const runtime = await import(/* @vite-ignore */ runtimeUrl);
    const workspace = await import(/* @vite-ignore */ workspaceUrl);
    const originalFetch = globalThis.fetch;
    const now = '2026-07-15T10:00:00.000Z';
    const proposal = { summary: 'ok', resultMarkdown: '# ok', artifacts: [], fields: [], questions: [], warnings: [] };
    const view = (overrides = {}) => ({
      jobId: 'job-1', skillId: 'offerbook', status: 'running', attempt: 1,
      attempts: [{ attempt: 1, status: 'running', startedAt: now }],
      steps: [], logs: [], proposal: null, skillHash: null, model: null, error: null,
      updatedAt: now, ...overrides,
    });

    const assertions: string[] = [];
    try {
      globalThis.fetch = async () => new Response(JSON.stringify(view({ jobId: 'foreign-job' })), { status: 200 });
      await runtime.getSkillRunView('job-1').then(
        () => { throw new Error('foreign projection accepted'); },
        () => assertions.push('foreign-job-fail-closed'),
      );

      globalThis.fetch = async () => new Response(JSON.stringify({ message: 'backend indisponível' }), { status: 503 });
      await runtime.getSkillRunView('job-1').then(
        () => { throw new Error('backend outage accepted as confirmed state'); },
        () => assertions.push('backend-outage-visible'),
      );

      globalThis.fetch = async () => new Response(JSON.stringify({ jobId: 'job-1', attempt: 2, status: 'queued' }), { status: 202 });
      const retried = await runtime.retrySkillRun('job-1');
      if (retried.attempt !== 2) throw new Error('retry did not create a new attempt');
      assertions.push('retry-attempt-linked');

      const terminal = {
        id: 'run-1', workspaceId: 'ws-1', projectId: 'project-1', skillId: 'offerbook',
        status: 'done', skillHash: 'hash', inputSnapshot: { jobId: 'job-1' },
        createdAt: now, updatedAt: now,
      };
      try {
        workspace.reconcileProjectRecoveryDetail({
          workspaceId: 'ws-1', projectId: 'project-1', currentArtifacts: [], currentRuns: [terminal],
          detail: { artifacts: [], skillRuns: [{ ...terminal, status: 'running', updatedAt: '2026-07-15T09:59:00.000Z' }] },
        });
        throw new Error('terminal regression accepted');
      } catch (error) {
        if (error instanceof Error && error.message === 'terminal regression accepted') throw error;
        assertions.push('reload-never-revives-terminal');
      }

      class FakeSource {
        listeners = new Map<string, (event: { data?: string; lastEventId?: string }) => void>();
        closed = false;
        addEventListener(type: string, listener: (event: { data?: string; lastEventId?: string }) => void) { this.listeners.set(type, listener); }
        close() { this.closed = true; }
        emit(type: string, payload: unknown, lastEventId?: string) {
          this.listeners.get(type)?.({ data: JSON.stringify({ type, payload }), lastEventId });
        }
      }
      const source = new FakeSource();
      let cancelled = 0;
      runtime.observeSkillRun('job-1', {
        onError: (_error: unknown, status: string) => { if (status === 'cancelled') cancelled += 1; },
      }, { eventSourceFactory: () => source });
      const cancelledView = view({
        status: 'cancelled', error: null,
        attempts: [{ attempt: 1, status: 'cancelled', reason: 'cancelled', startedAt: now, endedAt: now }],
      });
      source.emit('snapshot', cancelledView);
      source.emit('error', { jobId: 'job-1', status: 'cancelled', error: { reason: 'cancelled', capabilityUnavailable: false } }, '1');
      if (cancelled !== 1 || !source.closed) throw new Error('cancel terminal duplicated');
      assertions.push('cancel-terminal-once');

      runtime.parseSkillRunView(view({ status: 'succeeded', proposal, skillHash: 'hash', model: 'model', attempts: [
        { attempt: 1, status: 'succeeded', startedAt: now, endedAt: now },
      ] }), 'job-1');
      assertions.push('authoritative-terminal-provenance');
    } finally {
      globalThis.fetch = originalFetch;
    }
    return { assertions, runtimeErrors: [] as string[] };
  }, { runtimeUrl: runtimeModule, workspaceUrl: workspaceModule });

  assert.deepEqual(result.runtimeErrors, []);
  assert.deepEqual(result.assertions, [
    'foreign-job-fail-closed',
    'backend-outage-visible',
    'retry-attempt-linked',
    'reload-never-revives-terminal',
    'cancel-terminal-once',
    'authoritative-terminal-provenance',
  ]);
  console.log(JSON.stringify({ story: '17.W2.2', result: 'PASS', ...result }, null, 2));
} catch (error) {
  console.error(output);
  throw error;
} finally {
  await browser?.close();
  vite.kill('SIGTERM');
}
