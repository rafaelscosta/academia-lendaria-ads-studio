import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { lstat, mkdir, rm, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { createClient } from '@supabase/supabase-js'
import { chromium } from 'playwright'
import { redactEvidence } from '../server/evidence-privacy.ts'

const execFileAsync = promisify(execFile)
const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const repoRoot = resolve(appRoot, '../..')
const baseURL = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5194'
const bffPort = process.env.E2E_BFF_PORT ?? '3314'
const evidenceDir = resolve(appRoot, 'design-qa-evidence/epic-17/w4-project-provisioning')
const password = 'Story17W41!fixture'

async function assertIsolatedRuntime() {
  const webPort = new URL(baseURL).port
  assert.ok(webPort, 'E2E_BASE_URL precisa declarar a porta isolada')
  const status = await execFileAsync(process.execPath, [
    'scripts/marketing-studio.mjs', 'status', '--web-port', webPort, '--bff-port', bffPort,
    '--no-browser', '--no-install',
  ], { cwd: repoRoot, encoding: 'utf8' })
  assert.match(status.stdout, new RegExp(`Portas locais: Portas ${webPort} e ${bffPort} pertencem a esta sessão do Studio`))
  const health = await fetch(`http://127.0.0.1:${bffPort}/health`)
  assert.equal(health.status, 200, 'runtime isolado sem health 200')
  assert.equal((await health.json()).status, 'ok')
  return { webPort: Number(webPort), bffPort: Number(bffPort), health: 200, checkout: 'story-17.W4.1-project-provisioning' }
}

async function runScenario(page, label, projectName, admin, workspaceId, slugs) {
  await page.goto(`${baseURL}/`)
  await page.getByLabel('E-mail', { exact: true }).fill(`story-17-w4-${workspaceId}@fixture.local`)
  await page.getByLabel('Senha', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await page.getByRole('heading', { name: 'Seus projetos' }).waitFor()

  await page.getByRole('button', { name: 'Novo projeto', exact: true }).click()
  await page.getByLabel('Nome do projeto', { exact: true }).fill(projectName)
  await page.getByRole('button', { name: 'Criar e abrir', exact: true }).click()
  await page.getByRole('heading', { name: 'Próximo passo do projeto' }).waitFor({ timeout: 30_000 })
  const projectId = new URL(page.url()).pathname.split('/')[2]
  assert.ok(projectId, `${label}: projectId ausente após criação`)

  const { data: project, error } = await admin.from('marketing_projects')
    .select('slug, active_brief_revision_id').eq('id', projectId).single()
  if (error) throw error
  assert.ok(project.active_brief_revision_id, `${label}: commit marker ausente`)
  slugs.push(project.slug)
  assert.equal((await lstat(resolve(repoRoot, 'projetos', project.slug))).isDirectory(), true)

  await page.getByRole('link', { name: 'Jornada', exact: true }).click()
  await page.getByRole('heading', { name: 'Mapa do trabalho' }).waitFor({ timeout: 30_000 })
  assert.equal(await page.getByText('Jornada indisponível', { exact: true }).count(), 0)
  const snapshot = await page.evaluate(async (id) => {
    const response = await fetch(`/api/local/projects/${id}/status`)
    return { status: response.status, body: await response.json() }
  }, projectId)
  assert.equal(snapshot.status, 200)
  assert.equal(snapshot.body.readOnly, true)
  assert.equal(snapshot.body.decision.evidence.artifactIndex.total, 0)
  assert.equal(typeof snapshot.body.decision.nextSkill?.id, 'string')

  await page.reload()
  await page.getByRole('heading', { name: 'Mapa do trabalho' }).waitFor({ timeout: 30_000 })
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
  assert.equal(overflow, false, `${label}: overflow horizontal`)
  await page.screenshot({ path: resolve(evidenceDir, `${label}.png`), fullPage: true })
  return { viewport: label, projectId, status: 200, artifactCount: 0, nextSkill: snapshot.body.decision.nextSkill.id, reload: 'PASS' }
}

const statusRaw = await execFileAsync('supabase', ['status', '-o', 'json'], { cwd: appRoot, encoding: 'utf8' })
const config = JSON.parse(statusRaw.stdout)
const admin = createClient(config.API_URL, config.SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const runtimePreflight = await assertIsolatedRuntime()
const token = randomUUID().slice(0, 8)
const workspaceId = randomUUID()
const email = `story-17-w4-${workspaceId}@fixture.local`
let userId
const slugs = []
const browser = await chromium.launch({ headless: true })
await mkdir(evidenceDir, { recursive: true })

try {
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error || !created.data.user) throw created.error ?? new Error('Usuário fixture ausente')
  userId = created.data.user.id
  const workspace = await admin.from('workspaces').insert({ id: workspaceId, name: 'Workspace Story 17.W4.1' })
  if (workspace.error) throw workspace.error
  const membership = await admin.from('workspace_members').insert({ workspace_id: workspaceId, user_id: userId, role: 'owner' })
  if (membership.error) throw membership.error

  const results = []
  for (const scenario of [
    { label: 'desktop', viewport: { width: 1280, height: 900 }, name: `Provisionamento Desktop ${token}` },
    { label: 'mobile', viewport: { width: 390, height: 844 }, name: `Provisionamento Mobile ${token}` },
  ]) {
    const context = await browser.newContext({ locale: 'pt-BR', viewport: scenario.viewport })
    try {
      results.push(await runScenario(await context.newPage(), scenario.label, scenario.name, admin, workspaceId, slugs))
    } finally { await context.close() }
  }

  const evidence = redactEvidence({
    story: '17.W4.1',
    verdict: 'PASS',
    runtime: 'Supabase local + BFF real + filesystem confinado + Vite real',
    runtimePreflight,
    results,
    privacy: { findings: 0 },
  }, { category: 'approved_evidence' })
  assert.equal(evidence.metadata.total, 0)
  await writeFile(resolve(evidenceDir, 'evidence.json'), `${JSON.stringify(evidence.value, null, 2)}\n`, 'utf8')
  console.log(`Story 17.W4.1 E2E PASS: ${results.length} viewports, ArtifactIndex vazio e Jornada 200.`)
} finally {
  await browser.close()
  if (workspaceId) {
    await admin.from('marketing_projects').delete().eq('workspace_id', workspaceId)
    await admin.from('workspace_members').delete().eq('workspace_id', workspaceId)
    await admin.from('workspaces').delete().eq('id', workspaceId)
  }
  if (userId) await admin.auth.admin.deleteUser(userId)
  await Promise.all(slugs.map((slug) => rm(resolve(repoRoot, 'projetos', slug), { recursive: true, force: true })))
}
