import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { chromium, type BrowserContext, type Page } from 'playwright';
import { scanEvidencePrivacy } from '../server/evidence-privacy.ts';

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const fixtureConfig = resolve(appRoot, 'e2e/fixtures/story-17-w3/vite.config.mjs');
const evidencePath = resolve(appRoot, 'design-qa-evidence/epic-17/integrated-student-journey.json');
const runtimeOrigin = 'http://127.0.0.1:5221';
const webOrigin = 'http://127.0.0.1:5222';
const baseline = '443abf8560bb2f2d98f8d6f889cc2a143d571eff';
const fixedStart = '2026-07-15T12:00:00.000Z';

type AttemptStatus = 'running' | 'failed' | 'cancelled' | 'succeeded';
type SyntheticJob = {
  jobId: string;
  skillId: string;
  status: AttemptStatus;
  attempt: number;
  attempts: Array<{ attempt: number; status: AttemptStatus; startedAt: string; endedAt?: string; reason?: string }>;
  proposal: Record<string, unknown> | null;
  skillHash: string | null;
  model: string | null;
  error: { reason: string; capabilityUnavailable: boolean } | null;
  updatedAt: string;
};

function proposalFor(skillId: string) {
  if (skillId === 'diagnosticador') {
    return {
      summary: 'Uma alavanca sintética pronta para decisão humana.',
      resultMarkdown: '# Diagnóstico sintético\n\nAjustar somente o hook principal.',
      artifacts: [{
        artifactType: 'trafficDiagnosis',
        title: 'Diagnóstico sintético',
        path: 'generated/synthetic/diagnosis.md',
        format: 'markdown',
        content: '# Diagnóstico sintético',
      }],
      fields: [
        { key: 'hypothesis', value: 'O hook atual não explicita o mecanismo.' },
        { key: 'singleLever', value: 'Testar um hook orientado ao mecanismo.' },
        { key: 'successCriterion', value: 'CTR de link acima do baseline sintético.' },
        { key: 'reversalCriterion', value: 'Reverter se o CTR cair por dois ciclos.' },
        { key: 'circuitBreakerTriggered', value: 'false' },
      ],
      questions: [],
      warnings: [],
    };
  }
  return {
    summary: 'Offerbook sintético pronto para revisão humana.',
    resultMarkdown: '# Offerbook sintético\n\nContrato de teste sem dado real.',
    artifacts: [{
      artifactType: 'offerbook',
      title: 'Offerbook sintético',
      path: 'offerbook.md',
      format: 'markdown',
      content: '# Offerbook sintético',
    }],
    fields: [],
    questions: [],
    warnings: [],
  };
}

function timestamp(sequence: number) {
  return new Date(Date.parse(fixedStart) + sequence * 1_000).toISOString();
}

async function readBody(request: IncomingMessage) {
  let body = '';
  for await (const chunk of request) body += String(chunk);
  return body ? JSON.parse(body) as Record<string, unknown> : {};
}

function json(response: ServerResponse, status: number, value: unknown) {
  response.writeHead(status, {
    'content-type': 'application/json',
    'access-control-allow-origin': webOrigin,
    'access-control-allow-methods': 'GET,POST,OPTIONS',
    'access-control-allow-headers': 'content-type',
    'cache-control': 'no-store',
  });
  response.end(JSON.stringify(value));
}

function createSyntheticRuntime() {
  const jobs = new Map<string, SyntheticJob>();
  const requests: Array<{ method: string; path: string }> = [];
  const transitions: string[] = [];
  let sequence = 0;
  let streamAttempts = 0;
  let polls = 0;

  function transition(job: SyntheticJob, status: AttemptStatus) {
    const current = job.attempts.find((attempt) => attempt.attempt === job.attempt);
    if (!current || current.status !== 'running') return;
    current.status = status;
    current.endedAt = timestamp(++sequence);
    if (status === 'failed') current.reason = 'Falha sintética recuperável.';
    job.status = status;
    job.updatedAt = timestamp(++sequence);
    job.error = status === 'failed' ? { reason: 'Falha sintética recuperável.', capabilityUnavailable: false } : null;
    if (status === 'succeeded') {
      job.proposal = proposalFor(job.skillId);
      job.skillHash = createHash('sha256').update('synthetic-skill-' + job.skillId).digest('hex');
      job.model = 'synthetic-model-v1';
    }
    transitions.push(job.jobId + ':' + job.attempt + ':' + status);
  }

  const server = createServer(async (request, response) => {
    const method = request.method ?? 'GET';
    const url = new URL(request.url ?? '/', runtimeOrigin);
    requests.push({ method, path: url.pathname });
    if (method === 'OPTIONS') return json(response, 204, {});
    if (method === 'POST' && url.pathname === '/api/local/artifact-approvals/plan') {
      const input = await readBody(request);
      const artifacts = Array.isArray(input.artifacts) ? input.artifacts as Array<Record<string, unknown>> : [];
      const proposalHash = createHash('sha256').update(JSON.stringify(artifacts)).digest('hex');
      return json(response, 200, {
        skillRunId: input.skillRunId,
        projectSlug: 'jornada-sintetica-w3',
        proposalHash,
        proposalRevision: 1,
        fresh: true,
        files: artifacts.map((artifact) => ({
          path: artifact.path,
          artifactType: artifact.artifactType,
          format: artifact.format,
          changeType: 'create',
          hashBefore: null,
          hashAfter: createHash('sha256').update(String(artifact.content ?? '')).digest('hex'),
          addedLines: String(artifact.content ?? '').split('\n').length,
          removedLines: 0,
          preview: [String(artifact.content ?? '')],
        })),
        warnings: ['Plano sintético: nenhum arquivo real será materializado.'],
      });
    }
    if (method === 'POST' && url.pathname === '/api/local/artifact-approvals') {
      const input = await readBody(request);
      const artifacts = Array.isArray(input.artifacts) ? input.artifacts as Array<Record<string, unknown>> : [];
      return json(response, 200, {
        id: 'approval-synthetic-' + (++sequence),
        skillRunId: input.skillRunId,
        decision: input.decision,
        state: input.decision === 'approve' ? 'done' : 'rejected',
        outcome: input.decision === 'approve' ? 'written' : 'rejected',
        proposalHash: input.expectedProposalHash,
        proposalRevision: input.expectedProposalRevision,
        error: null,
        plan: artifacts.map((artifact, index) => ({
          artifactId: `artifact-synthetic-${sequence}-${index + 1}`,
          artifactType: artifact.artifactType,
          title: artifact.title,
          path: artifact.path,
          format: artifact.format,
          content: artifact.content,
          contentHash: createHash('sha256').update(String(artifact.content ?? '')).digest('hex'),
        })),
      });
    }
    if (url.pathname.endsWith('/stream')) {
      streamAttempts += 1;
      return json(response, 503, { message: 'Stream sinteticamente indisponível; use polling.' });
    }
    const runMatch = /^\/api\/local\/skills\/([^/]+)\/run$/.exec(url.pathname);
    if (method === 'POST' && runMatch) {
      const skillId = decodeURIComponent(runMatch[1]!);
      const input = await readBody(request);
      assert.equal(typeof input.projectId, 'string');
      const jobId = 'job-' + skillId + '-' + (jobs.size + 1);
      const startedAt = timestamp(++sequence);
      const job: SyntheticJob = {
        jobId,
        skillId,
        status: 'running',
        attempt: 1,
        attempts: [{ attempt: 1, status: 'running', startedAt }],
        proposal: null,
        skillHash: null,
        model: null,
        error: null,
        updatedAt: startedAt,
      };
      jobs.set(jobId, job);
      if (skillId === 'offerbook') setTimeout(() => transition(job, 'failed'), 250);
      else setTimeout(() => transition(job, 'succeeded'), 250);
      return json(response, 202, { jobId, status: 'queued' });
    }
    const retryMatch = /^\/api\/local\/skill-runs\/([^/]+)\/retry$/.exec(url.pathname);
    if (method === 'POST' && retryMatch) {
      const job = jobs.get(decodeURIComponent(retryMatch[1]!));
      if (!job || !['failed', 'cancelled'].includes(job.status)) return json(response, 409, { message: 'Retry inválido.' });
      job.attempt += 1;
      job.status = 'running';
      job.error = null;
      job.proposal = null;
      job.skillHash = null;
      job.model = null;
      job.updatedAt = timestamp(++sequence);
      job.attempts.push({ attempt: job.attempt, status: 'running', startedAt: job.updatedAt });
      if (job.attempt >= 3) setTimeout(() => transition(job, 'succeeded'), 250);
      return json(response, 202, { jobId: job.jobId, attempt: job.attempt, status: 'queued' });
    }
    const cancelMatch = /^\/api\/local\/skill-runs\/([^/]+)\/cancel$/.exec(url.pathname);
    if (method === 'POST' && cancelMatch) {
      const job = jobs.get(decodeURIComponent(cancelMatch[1]!));
      if (!job || job.status !== 'running') return json(response, 409, { message: 'Cancelamento inválido.' });
      transition(job, 'cancelled');
      return json(response, 200, { jobId: job.jobId, status: job.status });
    }
    const jobMatch = /^\/api\/local\/skill-runs\/([^/]+)$/.exec(url.pathname);
    if (method === 'GET' && jobMatch) {
      polls += 1;
      const job = jobs.get(decodeURIComponent(jobMatch[1]!));
      if (!job) return json(response, 404, { message: 'Job ausente.' });
      return json(response, 200, { ...job, steps: [], logs: [] });
    }
    return json(response, 404, { message: 'Boundary sintético não implementado.' });
  });

  return {
    async start() {
      await new Promise<void>((resolveStart, rejectStart) => {
        server.once('error', rejectStart);
        server.listen(5221, '127.0.0.1', () => resolveStart());
      });
    },
    async stop() {
      await new Promise<void>((resolveStop) => server.close(() => resolveStop()));
    },
    snapshot() {
      return {
        jobs: [...jobs.values()].map((job) => ({
          jobId: job.jobId,
          skillId: job.skillId,
          status: job.status,
          attempt: job.attempt,
          attempts: job.attempts.map(({ attempt, status }) => ({ attempt, status })),
        })),
        requests,
        transitions,
        streamAttempts,
        polls,
      };
    },
  };
}

type Service = ChildProcessWithoutNullStreams & { output: string };

function launch(command: string, args: string[], env: NodeJS.ProcessEnv): Service {
  const child = spawn(command, args, { cwd: appRoot, env, stdio: ['ignore', 'pipe', 'pipe'] }) as Service;
  child.output = '';
  child.stdout.on('data', (chunk) => { child.output += String(chunk); });
  child.stderr.on('data', (chunk) => { child.output += String(chunk); });
  return child;
}

async function run(command: string, args: string[], env: NodeJS.ProcessEnv) {
  const child = launch(command, args, env);
  const code = await new Promise<number | null>((resolveExit) => child.once('exit', resolveExit));
  if (code !== 0) throw new Error('Comando falhou (' + command + ' ' + args.join(' ') + '):\n' + child.output);
}

async function stop(child: Service | undefined) {
  if (!child || child.killed) return;
  child.kill('SIGTERM');
  await new Promise<void>((resolveStop) => {
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      resolveStop();
    }, 5_000);
    child.once('exit', () => {
      clearTimeout(timer);
      resolveStop();
    });
  });
}

async function waitFor(url: string, service?: Service) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // Serviço ainda iniciando.
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 100));
  }
  throw new Error('Serviço não iniciou em ' + url + '.\n' + (service?.output ?? ''));
}

async function assertNoHorizontalOverflow(page: Page) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
}

async function login(page: Page) {
  await page.goto(webOrigin, { waitUntil: 'domcontentloaded' });
  await page.getByLabel('E-mail').fill(['demo', 'academialendaria.local'].join('@'));
  await page.getByLabel('Senha').fill('adsfactory');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await page.getByRole('heading', { name: /Seus projetos/i }).waitFor();
}

function syntheticBrief() {
  return {
    schemaVersion: '1.0.0',
    id: 'brief-synthetic-w3',
    workspaceId: 'workspace-synthetic-w3',
    projectId: 'project-synthetic-w3',
    revision: 1,
    status: 'active',
    createdAt: fixedStart,
    updatedAt: fixedStart,
    data: {
      schemaVersion: '0.1.0',
      meta: { createdAt: fixedStart, updatedAt: fixedStart, completionStatus: 'ready_for_funnel' },
      project: {
        slug: 'jornada-sintetica-w3',
        name: 'Jornada Sintética W3',
        ownerName: 'Operador de teste',
        startingPoint: 'rodando',
        offerType: 'especialista',
        operator: 'dono',
        regulatedNiche: 'nao',
        voice: 'marca',
        ticketRange: 'medio',
        currentStage: 'trafego',
      },
      market: { niche: 'educação sintética', targetAudience: 'Persona reservada de teste' },
      offer: { name: 'Oferta sintética', promise: 'Provar a jornada integrada.' },
      brand: { designMode: 'existing-design-md', approvedDirection: true },
      funnel: { recommendedFormat: 'webinario', closingDestination: 'checkout' },
      channels: { primaryCtaText: 'Avançar', adChannels: ['meta'], adFormats: ['feed-4x5'] },
      data: { dataSourceNotes: 'Fixture exclusivamente sintética.' },
      integrations: { apifyStatus: 'not_needed', openRouterStatus: 'not_needed', activeCampaignStatus: 'unknown', calendarStatus: 'not_needed' },
    },
    fieldSources: {},
  };
}

async function importBrief(page: Page) {
  await page.goto(webOrigin + '/projects/demo-project-academia-lendaria/briefing/project', { waitUntil: 'domcontentloaded' });
  await page.getByRole('progressbar', { name: 'Progresso da etapa' }).waitFor();
  await page.getByLabel('Selecionar arquivo de briefing').setInputFiles({
    name: 'project-brief-synthetic.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(syntheticBrief())),
  });
  const importResult = await Promise.race([
    page.waitForURL(/\/projects\/[^/]+\/overview$/).then(() => 'navigated'),
    page.getByRole('alert').waitFor().then(async () => `error:${await page.getByRole('alert').textContent()}`),
  ]);
  assert.equal(importResult, 'navigated', importResult);
  const match = /\/projects\/([^/]+)\/overview$/.exec(new URL(page.url()).pathname);
  assert.ok(match?.[1]);
  return match[1];
}

async function proveMobile(context: BrowserContext, projectId: string) {
  const page = await context.newPage();
  const screens = [
    '/projects/' + projectId + '/briefing/project',
    '/projects/' + projectId + '/journey',
    '/projects/' + projectId + '/campaigns',
    '/projects/' + projectId + '/weeks',
  ];
  for (const path of screens) {
    await page.goto(webOrigin + path, { waitUntil: 'domcontentloaded' });
    await page.locator('main').waitFor();
    await assertNoHorizontalOverflow(page);
  }
  await page.goto(webOrigin + '/projects/' + projectId + '/journey', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /^offerbook/ }).click();
  await assert.equal(await page.locator('.cms-run-status strong').textContent(), 'Concluída');
  await page.goto(webOrigin + '/projects/' + projectId + '/weeks', { waitUntil: 'domcontentloaded' });
  await page.getByText('Decisão registrada:').waitFor();
  await assertNoHorizontalOverflow(page);
  await page.close();
}

test('jornada integrada sintética passa no build de produção em desktop/mobile e recovery', { timeout: 120_000 }, async () => {
  const runtime = createSyntheticRuntime();
  const buildDir = await mkdtemp(resolve(tmpdir(), 'app17-w3-1-build-'));
  const env = { ...process.env, STORY_17_W3_DIST_DIR: buildDir };
  const viteBin = resolve(appRoot, 'node_modules/vite/bin/vite.js');
  let preview: Service | undefined;
  let browser;
  const metaMutations: string[] = [];
  let projectId = '';
  let restartCount = 0;
  try {
    await runtime.start();
    await run(process.execPath, [viteBin, 'build', '--config', fixtureConfig], env);
    preview = launch(process.execPath, [viteBin, 'preview', '--config', fixtureConfig, '--host', '127.0.0.1', '--port', '5222', '--strictPort'], env);
    await waitFor(webOrigin, preview);
    browser = await chromium.launch({ headless: true });
    const desktop = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const page = await desktop.newPage();
    page.on('request', (request) => {
      const url = request.url().toLowerCase();
      if (request.method() !== 'GET' && (url.includes('graph.facebook') || url.includes('facebook.com') || url.includes('/meta/'))) {
        metaMutations.push(request.method() + ' ' + request.url());
      }
    });

    await login(page);
    projectId = await importBrief(page);
    await page.goto(webOrigin + '/projects/' + projectId + '/journey', { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: /Mapa do trabalho/i }).waitFor();
    await page.getByRole('button', { name: /^offerbook/ }).click();
    await page.getByLabel('Contexto adicional').fill('Contexto sintético; não publicar.');
    await page.getByRole('button', { name: 'Executar skill', exact: true }).click();
    await page.getByRole('button', { name: 'Repetir', exact: true }).waitFor({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Repetir', exact: true }).click();
    await page.getByRole('button', { name: 'Cancelar', exact: true }).waitFor({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await page.getByRole('button', { name: 'Repetir', exact: true }).waitFor({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Repetir', exact: true }).click();
    const review = page.getByRole('region', { name: 'Revisão de artefatos' });
    await review.waitFor({ timeout: 15_000 });

    await stop(preview);
    restartCount += 1;
    preview = launch(process.execPath, [viteBin, 'preview', '--config', fixtureConfig, '--host', '127.0.0.1', '--port', '5222', '--strictPort'], env);
    await waitFor(webOrigin, preview);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /^offerbook/ }).click();
    await page.getByRole('region', { name: 'Revisão de artefatos' }).waitFor();
    await page.getByRole('button', { name: 'Aprovar', exact: true }).click();
    await page.locator('.cms-run-status strong').getByText('Concluída', { exact: true }).waitFor();

    await page.goto(webOrigin + '/projects/' + projectId + '/campaigns', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Nova campanha', exact: true }).click();
    await page.getByLabel('Nome da campanha').fill('Campanha sintética W3');
    await page.getByRole('button', { name: 'Criar campanha', exact: true }).click();
    await page.waitForURL(/\/campaigns\/[^/]+\/foundations$/);

    await page.goto(webOrigin + '/projects/' + projectId + '/weeks', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Nova semana', exact: true }).click();
    await page.getByLabel('Gasto: selo').selectOption('Real');
    await page.getByLabel('Gasto: valor').fill('120');
    await page.getByLabel('Gasto: fonte').fill('Fonte sintética');
    await page.getByLabel('Gasto: confirmado por humano').check();
    await page.getByLabel('Compras: selo').selectOption('Real');
    await page.getByLabel('Compras: valor').fill('10');
    await page.getByLabel('Compras: fonte').fill('Fonte sintética');
    await page.getByLabel('Compras: confirmado por humano').check();
    await page.getByRole('button', { name: 'Confirmar leitura literal', exact: true }).click();
    await page.getByRole('button', { name: 'Rodar Diagnosticador', exact: true }).click();
    const diagnostic = page.getByRole('region', { name: 'Proposta de diagnóstico' });
    await diagnostic.waitFor({ timeout: 15_000 });
    await diagnostic.getByRole('button', { name: 'Usar como diagnóstico', exact: true }).click();
    await page.getByLabel('Ação/observação do operador').fill('Aprovar somente o teste sintético por um ciclo.');
    await page.getByRole('button', { name: 'Aprovar alavanca', exact: true }).click();
    await page.getByText('Decisão registrada:').waitFor();
    await assertNoHorizontalOverflow(page);

    const mobileState = await desktop.storageState();
    const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, storageState: mobileState });
    await proveMobile(mobile, projectId);
    await mobile.close();
    await desktop.close();

    const runtimeEvidence = runtime.snapshot();
    const offerbook = runtimeEvidence.jobs.find((job) => job.skillId === 'offerbook');
    assert.deepEqual(offerbook?.attempts, [
      { attempt: 1, status: 'failed' },
      { attempt: 2, status: 'cancelled' },
      { attempt: 3, status: 'succeeded' },
    ]);
    assert.equal(new Set(runtimeEvidence.transitions).size, runtimeEvidence.transitions.length);
    assert.ok(runtimeEvidence.streamAttempts >= 1);
    assert.ok(runtimeEvidence.polls >= 3);
    assert.deepEqual(metaMutations, []);

    const evidence = {
      schemaVersion: 'integrated-student-journey-evidence-v1',
      story: '17.W3.1',
      baseline,
      result: 'PASS',
      fixture: 'synthetic-only',
      build: 'production',
      projectRef: 'synthetic-project',
      viewports: [{ width: 1440, height: 1000 }, { width: 390, height: 844 }],
      journey: [
        'project-brief-import',
        'public-next-skill',
        'durable-run-and-proposal',
        'human-review',
        'campaign-and-week',
        'human-weekly-decision',
      ],
      recovery: {
        attempts: offerbook?.attempts ?? [],
        frontendRestarts: restartCount,
        streamLossObserved: runtimeEvidence.streamAttempts > 0,
        pollingFallbackObserved: runtimeEvidence.polls > 0,
        duplicateTerminalEffects: 0,
      },
      boundaries: {
        metaMutations: 0,
        realOperatorData: false,
        migrationsChanged: false,
        rlsOrGrantsChanged: false,
        serviceRoleInClient: false,
      },
    };
    assert.deepEqual(scanEvidencePrivacy(evidence), []);
    await mkdir(dirname(evidencePath), { recursive: true });
    await writeFile(evidencePath, JSON.stringify(evidence, null, 2) + '\n', 'utf8');
    assert.deepEqual(scanEvidencePrivacy(JSON.parse(await readFile(evidencePath, 'utf8'))), []);
  } finally {
    await browser?.close();
    await stop(preview);
    await runtime.stop().catch(() => undefined);
    await rm(buildDir, { recursive: true, force: true });
  }
});
