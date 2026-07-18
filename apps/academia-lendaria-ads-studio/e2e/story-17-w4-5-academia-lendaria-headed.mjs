import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { copyFile, lstat, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, extname, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { createClient } from '@supabase/supabase-js'
import { chromium } from 'playwright'
import { redactEvidence } from '../server/evidence-privacy.ts'

const execFileAsync = promisify(execFile)
const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const repoRoot = resolve(appRoot, '../..')
const sourceRoot = resolve(process.env.E2E_PROJECT_ROOT ?? resolve(repoRoot, 'projetos/academia-lendaria'))
const sourceSlug = basename(sourceRoot)
const runToken = randomUUID().slice(0, 8)
const projectSlug = `e2e-${sourceSlug}-${runToken}`
const projectName = `Comunidade Lendár[IA] E2E ${runToken}`
const webPort = Number(process.env.E2E_WEB_PORT ?? 5204)
const bffPort = Number(process.env.E2E_BFF_PORT ?? 3324)
const baseURL = `http://127.0.0.1:${webPort}`
const headless = process.env.E2E_HEADLESS !== '0'
const slowMo = Number(process.env.E2E_SLOW_MO_MS ?? (headless ? 0 : 80))
const holdMs = Number(process.env.E2E_HOLD_MS ?? 0)
const evidenceDir = resolve(appRoot, 'design-qa-evidence/epic-17/w4-5-academia-lendaria')
const evidencePath = resolve(evidenceDir, 'evidence.json')
const password = `PedroValerioE2E!${runToken}`
const operatorEmail = `pedro-valerio-${runToken}@e2e.local`
const sourceLabel = `external/${sourceSlug}`
const projectRoot = resolve(repoRoot, 'projetos', projectSlug)
const intakeSlug = `e2e-source-${sourceSlug}-${runToken}`
const intakeRoot = resolve(repoRoot, 'projetos', intakeSlug)
const launcherStatePath = resolve(tmpdir(), `marketing-studio-${createHash('sha256').update(repoRoot).digest('hex').slice(0, 12)}`, 'state.json')
const allowedExtensions = new Set(['.md', '.markdown', '.html', '.json', '.yaml', '.yml', '.txt', '.csv', '.pdf', '.png', '.jpg', '.jpeg', '.webp', '.svg'])
const forbiddenDirectories = new Set(['.git', '.svn', '.hg', 'node_modules', 'dist', 'build'])
const forbiddenFiles = [/^\.env(?:\..+)?$/i, /^id_(?:rsa|ecdsa|ed25519)$/i, /^known_hosts$/i, /^authorized_keys$/i, /^credentials(?:\..+)?$/i]
const secretPatterns = [
  /(?:OPENAI_API_KEY|CODEX_API_KEY|SUPABASE_SERVICE_ROLE_KEY|SUPABASE_DB_URL|LOCAL_SKILL_RUNNER_TOKEN|META_ACCESS_TOKEN|APIFY_API_TOKEN)\s*[:=]/i,
  /sb_(?:secret|publishable)_[A-Za-z0-9_-]{20,}/,
  /(?:EAAB|EAAJ|EAAG)[A-Za-z0-9]{20,}/,
  /apify_api_[A-Za-z0-9_-]{20,}/i,
  /ghp_[A-Za-z0-9]{20,}/,
  /sk-[A-Za-z0-9]{20,}/,
  /-----BEGIN (?:RSA|EC|OPENSSH|DSA|PGP )?PRIVATE KEY-----/,
]

const evidence = {
  story: '17.W4.5',
  result: 'RUNNING',
  source: { label: sourceLabel, originalSlug: sourceSlug, sourceReadOnly: true, sourceFileCount: 0, sourceHashes: [] },
  project: { importedId: '', temporarySlug: projectSlug, name: projectName },
  operator: { displayName: 'Pedro Valério', realOperatorData: false },
  runtime: { webPort, bffPort, headless, slowMo, isolated: true },
  stages: [],
  reloads: [],
  visual: { desktop: '', mobile: '', consoleErrors: [], pageErrors: [], networkFailures: [], badResponses: [], metaRequests: [], overflows: [], overlaps: [] },
  intake: { expected: 0, observed: 0, hashes: [] },
  campaign: { status: '', id: '' },
  journey: { status: 0, code: '', message: '' },
}

let browser
let context
let admin
let workspaceId = ''
let userId = ''
let launcherRuntimeId = ''
let launcherStarted = false
let supabaseStarted = false
let sourceEntries = []
let bootstrapProjectSlug = ''

function posix(value) {
  return value.split(sep).join('/')
}

function sha256(content) {
  return createHash('sha256').update(content).digest('hex')
}

function formatFromPath(path) {
  const extension = extname(path).toLowerCase()
  if (['.md', '.markdown', '.txt'].includes(extension)) return 'markdown'
  if (extension === '.html') return 'html'
  if (extension === '.json') return 'json'
  if (['.yaml', '.yml'].includes(extension)) return 'yaml'
  if (extension === '.csv') return 'csv'
  if (extension === '.pdf') return 'pdf'
  if (['.png', '.jpg', '.jpeg', '.webp', '.svg'].includes(extension)) return 'image'
  return 'other'
}

function artifactType(path) {
  const withoutExtension = path.replace(/\.[^./]+$/, '')
  const words = withoutExtension.split('/').flatMap((segment) => segment.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, ' ').trim().split(/\s+/)).filter(Boolean)
  const [first, ...rest] = words
  if (!first) return 'filesystemArtifact'
  return `${first.charAt(0).toLowerCase()}${first.slice(1)}${rest.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join('')}`
}

function looksLikeSecret(path, content) {
  if (forbiddenFiles.some((pattern) => pattern.test(basename(path)))) return true
  if (content.includes(0)) return false
  const sample = content.subarray(0, 16_384).toString('utf8')
  return secretPatterns.some((pattern) => pattern.test(sample))
}

async function collectSourceFiles(current, prefix = '') {
  const entries = []
  const children = await readdir(current, { withFileTypes: true })
  for (const child of children) {
    if (child.name.startsWith('.') || forbiddenDirectories.has(child.name)) continue
    const absolute = resolve(current, child.name)
    const relativePath = posix(prefix ? `${prefix}/${child.name}` : child.name)
    const stats = await lstat(absolute)
    if (stats.isSymbolicLink()) throw new Error(`Fonte contém symlink proibido: ${relativePath}`)
    if (stats.isDirectory()) {
      entries.push(...await collectSourceFiles(absolute, relativePath))
      continue
    }
    if (!stats.isFile() || !allowedExtensions.has(extname(child.name).toLowerCase())) continue
    const content = await readFile(absolute)
    if (looksLikeSecret(relativePath, content)) throw new Error(`Fonte contém segredo ou nome proibido: ${relativePath}`)
    entries.push({ path: relativePath, format: formatFromPath(relativePath), artifactType: artifactType(relativePath), hash: sha256(content), sizeBytes: content.byteLength, absolute })
  }
  return entries
}

async function snapshotSource() {
  const stats = await lstat(sourceRoot)
  assert.equal(stats.isDirectory(), true, `Fonte não é um diretório: ${sourceRoot}`)
  sourceEntries = await collectSourceFiles(sourceRoot)
  assert.ok(sourceEntries.length > 0, 'A fonte não possui arquivos permitidos para intake.')
  evidence.source.sourceFileCount = sourceEntries.length
  evidence.source.sourceHashes = sourceEntries.map(({ path, hash, sizeBytes }) => ({ path, hash, sizeBytes }))
  evidence.stages.push(`Fonte somente leitura validada: ${sourceEntries.length} arquivos permitidos.`)
}

async function copySourceToDisposableRoot() {
  await rm(intakeRoot, { recursive: true, force: true })
  for (const entry of sourceEntries) {
    const destination = resolve(intakeRoot, entry.path)
    await mkdir(dirname(destination), { recursive: true })
    await copyFile(entry.absolute, destination)
    const copied = await readFile(destination)
    assert.equal(sha256(copied), entry.hash, `Hash divergente na cópia ${entry.path}`)
  }
  evidence.stages.push(`Cópia descartável criada em projetos/${intakeSlug}; a raiz do projeto será provisionada pela UI.`)
}

function fieldMeta(source, sourcePath) {
  return { source, sourcePath, updatedAt: '2026-07-16T00:00:00.000Z' }
}

function buildBrief() {
  const sourcePath = (name) => `projetos/${sourceSlug}/${name}`
  const fact = (name) => fieldMeta('artifact', sourcePath(name))
  const gap = (name) => fieldMeta('pending_confirmation', `gap:${name}`)
  return {
    schemaVersion: '0.1.0',
    meta: { createdAt: '2026-07-16T00:00:00.000Z', updatedAt: '2026-07-16T00:00:00.000Z' },
    project: {
      slug: projectSlug,
      name: projectName,
      ownerName: 'Academia Lendária',
      startingPoint: 'rodando',
      offerType: 'especialista',
      operator: 'dono',
      regulatedNiche: 'nao',
      voice: 'pessoa',
      ticketRange: 'baixo',
      currentStage: 'trafego',
    },
    market: {
      productCategory: 'Comunidade de aprendizagem com assinatura anual',
      targetAudience: 'Empreendedor inconformado, empreendedor ou aspirante, que quer criar negócios de impacto com IA.',
      avatarSummary: '30–55 anos, não técnico, com repertório de negócio, cético com soluções puxadinho e cursos superficiais.',
      dominantPain: 'Gerar puxadinhos ao tentar usar IA sozinho: projetos frágeis, sem documentação, que não escalam.',
      objections: ['Sou iniciante?', 'Já sei o básico?', 'Não tenho tempo?', 'Já comprei outros programas e me decepcionei?', 'Qual a diferença entre Comunidade e Cohort?', 'Tem garantia?'],
      desiredTransformation: 'Tornar-se um lendário: criador do futuro com negócio escalável construído em cima de IA.',
      researchMode: 'usuario-envia',
      userResearchMaterials: `Fontes originais: ${sourcePath('briefing-offerbook.md')}; ${sourcePath('offerbook.md')}; ${sourcePath('DESIGN.md')}.`,
    },
    offer: {
      name: projectName,
      productName: projectName,
      promise: 'Você não precisa de mais um grupo. Você precisa de um movimento.',
      uniqueMechanism: 'Caminho estruturado Comunidade → Fundamentals → Advanced, com fundamentos que não mudam conforme a tecnologia evolui.',
      problemMechanism: 'Prompt isolado e dependência de terceiros produzem soluções frágeis e um output medíocre.',
      solutionMechanism: 'Framework Do Puxadinho à Mansão com planejamento humano e execução assistida por IA.',
      guarantee: '30 dias, 100% do dinheiro de volta, sem burocracia.',
      deliverables: ['Cursos completos de Claude Code, Codex e AIOX.', 'Uma skill nova toda semana.', 'Comunidade ativa 24/7 e encontros ao vivo.', 'Squad de Vendas com IA.'],
      proofAssets: ['15.000+ membros.', 'Fisioterapeuta com projeto de R$70K.', 'Criadora sem terminal com R$8K em uma semana.', 'Militar da reserva com 23 agentes em produção.'],
      bonuses: [{ name: 'Squad de Vendas com IA', canDeliver: true, type: 'comunidade', notes: 'Bônus já ativo conforme offerbook.' }],
    },
    brand: { designMode: 'existing-design-md', sourceUrl: 'https://www.academialendaria.ai/comunidade', vibeWords: ['direto', 'apaixonado', 'anti-hype'], logoAsset: sourcePath('DESIGN.md') },
    channels: {
      primaryCtaText: 'Entre na Comunidade Lendár[IA] e construa o futuro.',
      primaryCtaUrl: 'https://www.academialendaria.ai/comunidade',
      adChannels: ['meta'],
      adFormats: ['feed-4x5', 'story-9x16'],
      creativeScope: 'Três criativos derivados de puxadinho, movimento e garantia.',
    },
    integrations: { apifyStatus: 'unknown', openRouterStatus: 'unknown', activeCampaignStatus: 'unknown', calendarStatus: 'unknown' },
    fieldMeta: {
      'project.slug': fieldMeta('user', sourcePath('briefing-offerbook.md')),
      'project.name': fact('offerbook.md'),
      'project.ownerName': fact('offerbook.md'),
      'project.startingPoint': fact('offerbook.md'),
      'project.offerType': fact('offerbook.md'),
      'project.operator': fact('offerbook.md'),
      'project.regulatedNiche': fact('offerbook.md'),
      'project.voice': fact('offerbook.md'),
      'project.ticketRange': fact('offerbook.md'),
      'project.currentStage': fact('campanha.json'),
      'market.productCategory': fact('offerbook.md'),
      'market.targetAudience': fact('offerbook.md'),
      'market.avatarSummary': fact('offerbook.md'),
      'market.dominantPain': fact('offerbook.md'),
      'market.objections': fact('offerbook.md'),
      'market.desiredTransformation': fact('offerbook.md'),
      'market.researchMode': gap('research-mode'),
      'market.userResearchMaterials': fact('briefing-offerbook.md'),
      'offer.name': fact('offerbook.md'),
      'offer.productName': fact('offerbook.md'),
      'offer.promise': fact('offerbook.md'),
      'offer.uniqueMechanism': fact('offerbook.md'),
      'offer.problemMechanism': fact('offerbook.md'),
      'offer.solutionMechanism': fact('offerbook.md'),
      'offer.guarantee': fact('offerbook.md'),
      'offer.deliverables': fact('offerbook.md'),
      'offer.proofAssets': fact('offerbook.md'),
      'offer.bonuses': fact('offerbook.md'),
      'brand.designMode': fact('DESIGN.md'),
      'brand.sourceUrl': fact('DESIGN.md'),
      'channels.primaryCtaText': fact('campanha.json'),
      'channels.primaryCtaUrl': fact('campanha.json'),
      'channels.adChannels': fact('campanha.json'),
      'channels.adFormats': fact('campanha.json'),
      'channels.creativeScope': fact('campanha.json'),
      'integrations.apifyStatus': gap('integrations'),
      'integrations.openRouterStatus': gap('integrations'),
      'integrations.activeCampaignStatus': gap('integrations'),
      'integrations.calendarStatus': gap('integrations'),
    },
    artifacts: Object.fromEntries(sourceEntries.map((entry) => [entry.artifactType, true])),
  }
}

async function run(command, args, options = {}) {
  const env = { ...process.env }
  delete env.OPENAI_API_KEY
  delete env.CODEX_API_KEY
  return execFileAsync(command, args, { cwd: options.cwd ?? repoRoot, env, timeout: options.timeout ?? 5 * 60_000, maxBuffer: 12 * 1024 * 1024 })
}

async function launcherCommand(command) {
  return run(process.execPath, [resolve(repoRoot, 'scripts/marketing-studio.mjs'), command, '--web-port', String(webPort), '--bff-port', String(bffPort), '--no-browser', '--no-install'], { timeout: 5 * 60_000 })
}

async function supabaseProjectId() {
  const config = await readFile(resolve(appRoot, 'supabase/config.toml'), 'utf8')
  return config.match(/^project_id\s*=\s*"([^"]+)"/m)?.[1]
}

async function cleanDatabase(containerName, timeout = 30_000) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    try {
      const result = await run('docker', ['exec', containerName, 'psql', '-U', 'postgres', '-d', 'postgres', '-Atc', 'select (select count(*) from auth.users),(select count(*) from public.workspaces),(select count(*) from public.workspace_members),(select count(*) from public.marketing_projects);'], { timeout: 15_000 })
      if (result.stdout.trim() === '0|0|0|0') return true
    } catch { /* banco ainda reiniciando */ }
    await new Promise((resolveWait) => setTimeout(resolveWait, 500))
  }
  return false
}

async function waitFor(url, timeout = 60_000) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url)
      if (response.ok) return
    } catch { /* runtime ainda iniciando */ }
    await new Promise((resolveWait) => setTimeout(resolveWait, 250))
  }
  throw new Error(`Serviço não respondeu: ${url}`)
}

async function readLauncherState() {
  try {
    return JSON.parse(await readFile(launcherStatePath, 'utf8'))
  } catch { return null }
}

function attachDiagnostics(page) {
  page.on('console', (message) => { if (message.type() === 'error') evidence.visual.consoleErrors.push(message.text()) })
  page.on('pageerror', (error) => evidence.visual.pageErrors.push(error.message))
  page.on('requestfailed', (request) => {
    const failure = request.failure()?.errorText ?? ''
    if (!failure.includes('ERR_ABORTED')) evidence.visual.networkFailures.push(`${request.method()} ${request.url()} ${failure}`)
  })
  page.on('response', (response) => { if (response.status() >= 400 && !response.url().endsWith('/favicon.ico')) evidence.visual.badResponses.push(`${response.status()} ${response.url()}`) })
  page.on('request', (request) => { if (/facebook|meta/i.test(request.url())) evidence.visual.metaRequests.push(`${request.method()} ${request.url()}`) })
}

async function assertLayout(page, label) {
  const result = await page.evaluate(() => {
    const overflow = document.documentElement.scrollWidth > window.innerWidth + 1
    const viewport = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight }
    const intersection = (left, right) => ({
      left: Math.max(left.left, right.left),
      top: Math.max(left.top, right.top),
      right: Math.min(left.right, right.right),
      bottom: Math.min(left.bottom, right.bottom),
    })
    const visibleRect = (element) => {
      let rect = element.getBoundingClientRect()
      let ancestor = element.parentElement
      while (ancestor) {
        const style = getComputedStyle(ancestor)
        const clip = ancestor.getBoundingClientRect()
        if (['hidden', 'clip', 'scroll', 'auto'].includes(style.overflowX)) rect = intersection(rect, clip)
        if (['hidden', 'clip', 'scroll', 'auto'].includes(style.overflowY)) rect = intersection(rect, clip)
        ancestor = ancestor.parentElement
      }
      return intersection(rect, viewport)
    }
    const visible = [...document.querySelectorAll('h1,h2,button,a,input,textarea,select,[role="status"]')]
      .map((element) => ({ element, rect: visibleRect(element) }))
      .filter(({ element, rect }) => {
        const style = getComputedStyle(element)
        return style.display !== 'none' && style.visibility !== 'hidden' && rect.right - rect.left > 1 && rect.bottom - rect.top > 1
      })
    const overlaps = []
    for (let index = 0; index < visible.length; index += 1) {
      for (let next = index + 1; next < visible.length; next += 1) {
        const a = visible[index].rect
        const b = visible[next].rect
        if (visible[index].element.contains(visible[next].element) || visible[next].element.contains(visible[index].element)) continue
        if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) overlaps.push(`${visible[index].tagName}:${visible[index].textContent?.trim().slice(0, 30)} x ${visible[next].tagName}:${visible[next].textContent?.trim().slice(0, 30)}`)
      }
    }
    return { overflow, overlaps: overlaps.slice(0, 20) }
  })
  if (result.overflow) evidence.visual.overflows.push(label)
  if (result.overlaps.length) evidence.visual.overlaps.push({ label, conflicts: result.overlaps })
  assert.equal(result.overflow, false, `${label}: overflow horizontal`)
  assert.deepEqual(result.overlaps, [], `${label}: sobreposição visual`)
}

async function capture(page, path, label) {
  await assertLayout(page, label)
  await page.screenshot({ path, fullPage: true })
}

async function queryLatest(table, filters) {
  let query = admin.from(table).select('*')
  for (const [column, value] of filters) query = query.eq(column, value)
  const { data, error } = await query.order('created_at', { ascending: false }).limit(1).maybeSingle()
  if (error) throw error
  return data
}

async function queryAll(table, filters) {
  let query = admin.from(table).select('*')
  for (const [column, value] of filters) query = query.eq(column, value)
  const { data, error } = await query.order('created_at', { ascending: true })
  if (error) throw error
  return data ?? []
}

async function createBriefFile() {
  const path = resolve(evidenceDir, 'academia-lendaria-project-brief.json')
  await mkdir(evidenceDir, { recursive: true })
  await writeFile(path, `${JSON.stringify(buildBrief(), null, 2)}\n`, 'utf8')
  return path
}

async function startRuntime() {
  const projectId = await supabaseProjectId()
  assert.ok(projectId, 'project_id ausente')
  const databaseContainer = `supabase_db_${projectId}`
  supabaseStarted = true
  await run('supabase', ['start', '--ignore-health-check'], { cwd: appRoot, timeout: 5 * 60_000 }).catch(() => undefined)
  let resetError
  let databaseClean = false
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      await run('supabase', ['db', 'reset', '--local', '--yes'], { cwd: appRoot, timeout: 5 * 60_000 })
      resetError = undefined
    } catch (error) {
      resetError = error
    }
    databaseClean = await cleanDatabase(databaseContainer, 15_000)
    if (databaseClean) break
    await run('supabase', ['start', '--ignore-health-check'], { cwd: appRoot, timeout: 5 * 60_000 }).catch(() => undefined)
    await new Promise((resolveWait) => setTimeout(resolveWait, 1_000))
  }
  if (!databaseClean) throw resetError ?? new Error('Supabase não confirmou banco limpo.')
  const status = await run('supabase', ['status', '-o', 'json'], { cwd: appRoot, timeout: 60_000 })
  const config = JSON.parse(status.stdout)
  await waitFor(`${config.API_URL}/auth/v1/health`, 30_000).catch(() => { if (resetError) throw resetError })
  admin = createClient(config.API_URL, config.SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  launcherStarted = true
  const started = await launcherCommand('start')
  assert.match(started.stdout, /Marketing Studio aberto:/)
  const launcher = await readLauncherState()
  launcherRuntimeId = launcher?.runtimeId ?? ''
  await waitFor(`${baseURL}/healthz`)
  await waitFor(`http://127.0.0.1:${bffPort}/healthz`)
  evidence.stages.push('Supabase, BFF e Vite iniciados em portas isoladas.')
}

async function firstRun(page) {
  await page.goto(`${baseURL}/`)
  await page.getByRole('heading', { name: 'Seu primeiro acesso' }).waitFor({ timeout: 30_000 })
  const firstRun = page.locator('.local-first-run')
  await firstRun.getByLabel('E-mail', { exact: true }).fill(operatorEmail)
  await firstRun.getByLabel('Senha', { exact: true }).fill(password)
  await firstRun.getByLabel('Nome do seu negócio', { exact: true }).fill('Academia Lendária — Pedro Valério')
  await firstRun.getByRole('button', { name: 'Criar meu acesso', exact: true }).click()
  await page.getByRole('heading', { name: 'Seus projetos' }).waitFor({ timeout: 30_000 })
  const workspace = await queryLatest('workspaces', [['name', 'Academia Lendária — Pedro Valério']])
  assert.ok(workspace?.id, 'workspace criado pela UI não foi persistido')
  workspaceId = workspace.id
  const user = await admin.auth.admin.listUsers()
  userId = user.data.users.find((candidate) => candidate.email === operatorEmail)?.id ?? ''
  assert.ok(userId, 'operador criado pela UI não foi localizado')
  evidence.stages.push('Pedro Valério criou o primeiro acesso somente pela UI.')
}

async function importProject(page, briefPath) {
  await page.getByRole('button', { name: 'Novo projeto', exact: true }).click()
  await page.getByLabel('Nome do projeto', { exact: true }).fill(projectName)
  await page.getByRole('button', { name: 'Criar e abrir', exact: true }).click()
  await page.getByRole('heading', { name: 'Próximo passo do projeto' }).waitFor({ timeout: 30_000 })
  const temporaryProjectId = new URL(page.url()).pathname.split('/')[2]
  assert.ok(temporaryProjectId, 'projeto temporário não foi criado pela UI')
  const bootstrapProject = await admin.from('marketing_projects').select('slug').eq('id', temporaryProjectId).single()
  if (bootstrapProject.error) throw bootstrapProject.error
  bootstrapProjectSlug = bootstrapProject.data.slug
  await page.getByRole('link', { name: 'Briefing', exact: true }).click()
  await page.locator('input[type="file"]').first().setInputFiles(briefPath)
  await page.getByRole('heading', { name: 'Próximo passo do projeto' }).waitFor({ timeout: 30_000 })
  const importedProjectId = new URL(page.url()).pathname.split('/')[2]
  assert.notEqual(importedProjectId, temporaryProjectId)
  evidence.project.importedId = importedProjectId
  const project = await admin.from('marketing_projects').select('slug, active_brief_revision_id').eq('id', importedProjectId).single()
  if (project.error) throw project.error
  assert.equal(project.data.slug, projectSlug)
  assert.ok(project.data.active_brief_revision_id, 'brief importado não ativou revisão')
  const revision = await queryLatest('project_brief_revisions', [['project_id', importedProjectId]])
  assert.equal(revision?.data?.project?.slug, projectSlug)
  assert.equal(revision?.data?.project?.name, projectName)
  evidence.stages.push('Briefing derivado da fonte importado pela UI e ativado.')
  return importedProjectId
}

async function intakeMaterials(page, projectId) {
  await page.goto(`${baseURL}/projects`)
  await page.getByRole('button', { name: 'Trazer materiais', exact: true }).click()
  await page.getByRole('heading', { name: 'Traga os materiais que você já tem' }).waitFor()
  await page.getByLabel('Adicionar ao projeto').selectOption(projectId)
  await page.getByLabel('Pasta com seus materiais').selectOption(intakeSlug)
  await page.getByRole('button', { name: 'Revisar materiais', exact: true }).click()
  await page.getByText('Pronto para revisar').waitFor({ timeout: 30_000 })
  await page.getByText(`${sourceEntries.length} material(is) encontrado(s)`).waitFor({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Adicionar materiais', exact: true }).click()
  await page.getByText('Materiais adicionados').waitFor({ timeout: 30_000 })
  const artifacts = await queryAll('project_artifacts', [['project_id', projectId]])
  const observed = artifacts.filter((artifact) => artifact.source === 'filesystem')
  const observedHashes = new Set(observed.map((artifact) => artifact.content_hash))
  for (const entry of sourceEntries) assert.equal(observedHashes.has(entry.hash), true, `Hash de intake ausente: ${entry.path}`)
  evidence.intake = { expected: sourceEntries.length, observed: observed.length, hashes: [...observedHashes] }
  evidence.stages.push(`Intake pela UI reconciliou ${observed.length} arquivos por hash.`)
}

async function openCampaign(page, projectId) {
  await selectTemporaryProject(page)
  await page.getByRole('link', { name: 'Campanhas', exact: true }).click()
  await page.getByRole('heading', { name: /Campanhas do projeto/i }).waitFor()
  await page.getByRole('button', { name: 'Nova campanha', exact: true }).click()
  await page.getByLabel('Nome da campanha', { exact: true }).fill(`Replay headed ${runToken}`)
  await page.getByRole('button', { name: 'Criar campanha', exact: true }).click()
  await page.waitForURL(/\/campaigns\/[0-9a-f-]{36}\/foundations$/i, { timeout: 30_000 })
  const campaignId = new URL(page.url()).pathname.split('/')[4]
  const campaign = await queryLatest('ads_campaigns', [['id', campaignId], ['project_id', projectId]])
  assert.equal(campaign?.status, 'draft')
  evidence.campaign = { id: campaignId, status: campaign.status }
  evidence.stages.push('Campanha criada pela UI e mantida em draft.')
}

async function selectTemporaryProject(page) {
  const card = page.getByRole('article').filter({ hasText: projectSlug }).first()
  await card.locator('button.cms-project-card__open').click()
}

async function openJourney(page, projectId, label) {
  await page.getByRole('link', { name: 'Jornada', exact: true }).click()
  await page.waitForURL(new RegExp(`/projects/${projectId}/journey$`), { timeout: 30_000 })
  const status = await page.evaluate(async (id) => {
    const response = await fetch(`/api/local/projects/${id}/status`)
    return { status: response.status, body: await response.json().catch(() => ({})) }
  }, projectId)
  evidence.journey = {
    status: status.status,
    code: typeof status.body?.code === 'string' ? status.body.code : '',
    message: typeof status.body?.message === 'string' ? status.body.message : '',
  }
  if (status.status !== 200) {
    await page.getByText('Jornada indisponível', { exact: true }).waitFor({ timeout: 5_000 }).catch(() => undefined)
    throw new Error(`Jornada bloqueada: HTTP ${status.status} ${evidence.journey.code}`)
  }
  await page.getByRole('heading', { name: /Mapa do trabalho/i }).waitFor({ timeout: 30_000 })
  assert.equal(await page.getByText('Jornada indisponível', { exact: true }).count(), 0)
  assert.equal(status.status, 200)
  assert.equal(status.body.readOnly, true)
  assert.equal(typeof status.body.decision.nextSkill?.id, 'string')
  evidence.stages.push(`${label}: Jornada 200, readOnly e próxima skill presentes.`)
  const action = page.locator('aside.cms-skill-detail .cms-requirement-action').first()
  if (await action.count() && await action.isVisible().catch(() => false)) {
    const before = page.url()
    await action.click()
    await page.waitForTimeout(400)
    assert.equal(page.url(), before, 'requisito de campo navegou para outra rota')
    assert.ok(await page.locator('aside.cms-skill-detail input, aside.cms-skill-detail textarea, aside.cms-skill-detail select').count(), 'requisito não abriu editor inline')
    evidence.stages.push('Requisito pendente abriu editor inline sem trocar de rota.')
  }
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { name: /Mapa do trabalho/i }).waitFor()
  evidence.reloads.push(label)
  return status.body
}

async function loginAgain(page) {
  await page.goto(`${baseURL}/`)
  await page.getByLabel('E-mail', { exact: true }).fill(operatorEmail)
  await page.getByLabel('Senha', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await page.getByRole('heading', { name: 'Seus projetos' }).waitFor({ timeout: 30_000 })
}

async function runViewport(projectId, viewport, label, briefPath) {
  context = await browser.newContext({ locale: 'pt-BR', viewport })
  const page = await context.newPage()
  attachDiagnostics(page)
  if (label === 'desktop') {
    await firstRun(page)
    await importProject(page, briefPath)
    await intakeMaterials(page, projectId)
    await openCampaign(page, projectId)
  } else {
    await loginAgain(page)
  }
  await openJourney(page, projectId, label)
  await capture(page, resolve(evidenceDir, `${label}.png`), `${label} jornada`)
  if (label === 'desktop') evidence.visual.desktop = `w4-5-academia-lendaria/${label}.png`
  else evidence.visual.mobile = `w4-5-academia-lendaria/${label}.png`
  await context.close()
  context = null
}

async function cleanup() {
  if (context) await context.close().catch(() => undefined)
  if (browser) await browser.close().catch(() => undefined)
  const launcher = await readLauncherState()
  if (launcherStarted && launcherRuntimeId && launcher?.runtimeId === launcherRuntimeId) await launcherCommand('stop').catch(() => undefined)
  if (admin && workspaceId) {
    try { await admin.from('marketing_projects').delete().eq('workspace_id', workspaceId) } catch { /* teardown best effort */ }
    try { await admin.from('workspace_members').delete().eq('workspace_id', workspaceId) } catch { /* teardown best effort */ }
    try { await admin.from('workspaces').delete().eq('id', workspaceId) } catch { /* teardown best effort */ }
  }
  if (admin && userId) await admin.auth.admin.deleteUser(userId).catch(() => undefined)
  if (supabaseStarted) {
    const projectId = await supabaseProjectId().catch(() => null)
    if (projectId) await run('supabase', ['stop', '--project-id', projectId, '--no-backup'], { cwd: appRoot, timeout: 3 * 60_000 }).catch(() => undefined)
  }
  await rm(projectRoot, { recursive: true, force: true }).catch(() => undefined)
  await rm(intakeRoot, { recursive: true, force: true }).catch(() => undefined)
  if (bootstrapProjectSlug) await rm(resolve(repoRoot, 'projetos', bootstrapProjectSlug), { recursive: true, force: true }).catch(() => undefined)
}

try {
  await snapshotSource()
  await copySourceToDisposableRoot()
  const briefPath = await createBriefFile()
  await startRuntime()
  browser = await chromium.launch({ headless, slowMo })
  const pageContext = await browser.newContext({ locale: 'pt-BR', viewport: { width: 1440, height: 1000 } })
  context = pageContext
  const page = await context.newPage()
  attachDiagnostics(page)
  await firstRun(page)
  const projectId = await importProject(page, briefPath)
  await intakeMaterials(page, projectId)
  await openCampaign(page, projectId)
  await openJourney(page, projectId, 'desktop')
  await capture(page, resolve(evidenceDir, 'desktop.png'), 'desktop jornada')
  evidence.visual.desktop = 'w4-5-academia-lendaria/desktop.png'
  await page.getByRole('button', { name: 'Sair', exact: true }).click()
  await page.getByLabel('E-mail', { exact: true }).waitFor()
  await context.close()
  context = null
  context = await browser.newContext({ locale: 'pt-BR', viewport: { width: 1440, height: 1000 } })
  const reloginPage = await context.newPage()
  attachDiagnostics(reloginPage)
  await loginAgain(reloginPage)
  await selectTemporaryProject(reloginPage)
  await openJourney(reloginPage, projectId, 'logout-login')
  await context.close()
  context = null
  const beforeRestart = launcherRuntimeId
  await launcherCommand('stop')
  launcherStarted = false
  const restarted = await launcherCommand('start')
  launcherStarted = true
  const restartedState = await readLauncherState()
  launcherRuntimeId = restartedState?.runtimeId ?? ''
  assert.notEqual(restartedState?.runtimeId, beforeRestart)
  await waitFor(`${baseURL}/healthz`)
  context = await browser.newContext({ locale: 'pt-BR', viewport: { width: 390, height: 844 } })
  const mobilePage = await context.newPage()
  attachDiagnostics(mobilePage)
  await loginAgain(mobilePage)
  await selectTemporaryProject(mobilePage)
  await openJourney(mobilePage, projectId, 'mobile')
  await capture(mobilePage, resolve(evidenceDir, 'mobile.png'), 'mobile jornada')
  evidence.visual.mobile = 'w4-5-academia-lendaria/mobile.png'
  if (holdMs > 0) await new Promise((resolveHold) => setTimeout(resolveHold, holdMs))
  assert.deepEqual(evidence.visual.consoleErrors, [])
  assert.deepEqual(evidence.visual.pageErrors, [])
  assert.deepEqual(evidence.visual.networkFailures, [])
  assert.deepEqual(evidence.visual.badResponses, [])
  assert.deepEqual(evidence.visual.metaRequests, [])
  assert.deepEqual(evidence.visual.overflows, [])
  assert.deepEqual(evidence.visual.overlaps, [])
  evidence.result = 'PASS'
  const sanitized = redactEvidence(evidence, { category: 'approved_evidence' })
  assert.equal(sanitized.metadata.total, 0)
  await writeFile(evidencePath, `${JSON.stringify(sanitized.value, null, 2)}\n`, 'utf8')
  console.log(`Story 17.W4.5 PASS: ${sourceEntries.length} arquivos, Jornada 200, campanha draft, headed=${!headless}`)
} catch (error) {
  evidence.result = 'FAIL'
  await mkdir(evidenceDir, { recursive: true })
  const sanitized = redactEvidence({ ...evidence, error: String(error?.stack ?? error) }, { category: 'approved_evidence' })
  await writeFile(evidencePath, `${JSON.stringify(sanitized.value, null, 2)}\n`, 'utf8').catch(() => undefined)
  throw error
} finally {
  await cleanup()
}
