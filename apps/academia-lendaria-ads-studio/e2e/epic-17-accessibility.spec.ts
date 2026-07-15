import assert from 'node:assert/strict'
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { after, afterEach, before, test } from 'node:test'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { JSDOM } from 'jsdom'
import { chromium, type Browser, type Page } from 'playwright'

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const baseUrl = 'http://127.0.0.1:5199'
const projectId = 'demo-project-academia-lendaria'
const journeyUrl = `${baseUrl}/projects/${projectId}/journey?timeline=mixed`
const screenshotDir = process.env.APP17_W2_3_SCREENSHOT_DIR

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: baseUrl })
for (const key of ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'getComputedStyle'] as const) {
  Object.defineProperty(globalThis, key, {
    configurable: true,
    value: key === 'getComputedStyle' ? dom.window.getComputedStyle.bind(dom.window) : dom.window[key],
  })
}
Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, writable: true, value: true })

const React = await import('react')
const { cleanup, fireEvent, render, screen } = await import('@testing-library/react')
const { ArtifactApprovalReview } = await import('../src/components/artifact-approval-review.tsx')

const artifact = {
  artifactType: 'offerbook',
  title: 'Offerbook',
  path: 'offerbook.md',
  format: 'markdown' as const,
  content: '# Offerbook',
}

function renderReview(overrides: Record<string, unknown> = {}) {
  render(React.createElement(ArtifactApprovalReview, {
    proposalSummary: 'Proposta pronta',
    artifacts: [artifact],
    plan: null,
    proposalWarnings: [],
    invalidations: [],
    onApprove: () => undefined,
    onReject: () => undefined,
    onEdit: () => undefined,
    ...overrides,
  }))
}

afterEach(() => cleanup())

test('Testing Library encontra a revisão e suas ações somente por role/name', () => {
  renderReview()
  assert.ok(screen.getByRole('region', { name: 'Revisão de artefatos' }))
  assert.ok(screen.getByRole('button', { name: 'Aprovar' }))
  assert.ok(screen.getByRole('button', { name: 'Rejeitar' }))
  assert.ok(screen.getByRole('button', { name: 'Editar' }))
})

test('edição recebe foco, Escape fecha e devolve foco à ação de origem', async () => {
  renderReview()
  const edit = screen.getByRole('button', { name: 'Editar' })
  fireEvent.click(edit)
  const editor = screen.getByRole('textbox', { name: 'Editar proposta (gera nova revisão)' })
  assert.ok(dom.window.document.activeElement === editor, 'o editor deve receber foco ao abrir')
  fireEvent.keyDown(editor, { key: 'Escape' })
  assert.equal(screen.queryByRole('textbox', { name: 'Editar proposta (gera nova revisão)' }), null)
  assert.ok(dom.window.document.activeElement === screen.getByRole('button', { name: 'Editar' }), 'Editar deve recuperar foco ao fechar')
})

test('loading e erro da revisão usam live regions sem anúncio duplicado', () => {
  renderReview({ planLoading: true, error: 'Não foi possível concluir a revisão.' })
  assert.equal(screen.getAllByRole('status', { name: 'Carregando diff de aprovação' }).length, 1)
  assert.equal(screen.getAllByRole('alert').length, 1)
  assert.match(screen.getByRole('alert').textContent ?? '', /Não foi possível concluir/)
})

let vite: ChildProcessWithoutNullStreams | undefined
let viteOutput = ''
let browser: Browser | undefined

async function waitForServer() {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      if ((await fetch(baseUrl)).ok) return
    } catch {
      // Vite ainda está iniciando.
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 125))
  }
  throw new Error(`Vite não respondeu na porta de teste. ${viteOutput}`)
}

async function authenticate(page: Page) {
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })
  const enter = page.getByRole('button', { name: 'Entrar', exact: true })
  if (!await enter.isVisible().catch(() => false)) return
  await page.getByLabel('E-mail').fill(['demo', 'academialendaria.local'].join('@'))
  await page.getByLabel('Senha').fill('adsfactory')
  await enter.click()
  await enter.waitFor({ state: 'hidden' })
}

async function assertSemanticEquivalent(page: Page) {
  await page.evaluate('globalThis.__name = (target) => target')
  const issues = await page.locator('body').evaluate(() => {
    const visible = (element: Element) => {
      const style = getComputedStyle(element)
      return style.display !== 'none' && style.visibility !== 'hidden' && element.getClientRects().length > 0
    }
    const nameOf = (element: Element) => {
      const labelledBy = element.getAttribute('aria-labelledby')
      const labelledText = labelledBy?.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' ').trim()
      const labels = element instanceof HTMLElement && 'labels' in element
        ? [...((element as HTMLInputElement).labels ?? [])].map((label) => label.textContent ?? '').join(' ').trim()
        : ''
      return element.getAttribute('aria-label')?.trim()
        || labelledText
        || labels
        || element.textContent?.trim()
        || element.getAttribute('title')?.trim()
        || ''
    }
    const findings: string[] = []
    const ids = [...document.querySelectorAll('[id]')].map((element) => element.id)
    if (new Set(ids).size !== ids.length) findings.push('duplicate-id')
    for (const label of document.querySelectorAll('label[for]')) {
      if (!document.getElementById(label.htmlFor)) findings.push(`orphan-label:${label.htmlFor}`)
    }
    for (const element of document.querySelectorAll('button,a[href],input:not([type="hidden"]),select,textarea')) {
      if (!visible(element) || (element as HTMLInputElement).disabled || element.getAttribute('tabindex') === '-1') continue
      if (!nameOf(element)) findings.push(`unnamed:${element.tagName.toLowerCase()}`)
      if (Number(element.getAttribute('tabindex') ?? 0) > 0) findings.push(`positive-tabindex:${element.tagName.toLowerCase()}`)
    }
    return findings
  })
  assert.deepEqual(issues, [])
}

async function assertViewport(name: string, viewport: { width: number; height: number }) {
  assert.ok(browser)
  const context = await browser.newContext({ viewport })
  const page = await context.newPage()
  page.setDefaultTimeout(5_000)
  const runtimeErrors: string[] = []
  page.on('pageerror', (error) => runtimeErrors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') runtimeErrors.push(message.text())
  })
  await authenticate(page)

  await page.goto(journeyUrl, { waitUntil: 'domcontentloaded' })
  await page.getByRole('status', { name: 'Carregando histórico de revisão' }).waitFor()
  await page.getByRole('heading', { name: 'Mapa do trabalho' }).waitFor()
  const search = page.getByRole('textbox', { name: 'Buscar skill' })
  await search.focus()
  await page.keyboard.press('Tab')
  assert.equal(await page.getByRole('combobox', { name: 'Filtrar por fase' }).evaluate((element) => element === document.activeElement), true)
  const flow = page.getByRole('button', { name: 'Fluxo' })
  const grid = page.getByRole('button', { name: 'Grade' })
  assert.equal(await flow.getAttribute('aria-pressed'), 'true')
  await grid.focus()
  await page.keyboard.press('Enter')
  assert.equal(await grid.getAttribute('aria-pressed'), 'true')
  assert.equal(await flow.getAttribute('aria-pressed'), 'false')
  for (const control of [flow, grid]) {
    const box = await control.boundingBox()
    assert.ok(box && box.width >= 24 && box.height >= 24, `${name}: alvo mínimo do toggle`)
  }
  await assertSemanticEquivalent(page)
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true)

  await page.goto(`${baseUrl}/projects/${projectId}/briefing/project`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('progressbar', { name: 'Progresso da etapa' }).waitFor()
  const importBrief = page.getByRole('button', { name: 'Importar ProjectBrief v1 ou legado' })
  const exportBrief = page.getByRole('button', { name: 'Exportar briefing' })
  await importBrief.focus()
  await page.keyboard.press('Tab')
  assert.equal(await exportBrief.evaluate((element) => element === document.activeElement), true)
  for (const control of [importBrief, exportBrief]) {
    const box = await control.boundingBox()
    assert.ok(box && box.width >= 24 && box.height >= 24, `${name}: alvo mínimo do briefing`)
  }
  await assertSemanticEquivalent(page)
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true)

  await page.goto(`${baseUrl}/projects/${projectId}/weeks`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { name: 'Painel da semana' }).waitFor()
  const campaign = page.getByRole('combobox', { name: 'Campanha' })
  const week = page.getByRole('combobox', { name: 'Semana' })
  await campaign.focus()
  await page.keyboard.press('Tab')
  assert.equal(await week.evaluate((element) => element === document.activeElement), true)
  await assertSemanticEquivalent(page)
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true)
  assert.deepEqual(runtimeErrors, [])
  await context.close()
}

async function assertVisibleActionLabel(
  button: ReturnType<Page['getByRole']>,
  visibleLabel: string,
  scenario: string,
) {
  const label = button.getByText(visibleLabel, { exact: true })
  await label.waitFor()
  const [buttonBox, labelBox] = await Promise.all([button.boundingBox(), label.boundingBox()])
  assert.ok(buttonBox && labelBox, `${scenario}: botão e rótulo devem estar visíveis`)
  assert.ok(labelBox.width > 0 && labelBox.height > 0, `${scenario}: rótulo textual deve ocupar área visível`)
  assert.ok(labelBox.x >= buttonBox.x && labelBox.x + labelBox.width <= buttonBox.x + buttonBox.width, `${scenario}: rótulo deve estar dentro do alvo`)
  assert.ok(buttonBox.width >= 24 && buttonBox.height >= 24, `${scenario}: alvo mínimo deve ser preservado`)
}

async function assertTimelineLayout(page: Page, scenario: string) {
  await page.evaluate('globalThis.__name = (target) => target')
  const list = page.getByRole('list', { name: 'Histórico de decisões' })
  await list.waitFor()
  const rows = list.getByRole('listitem')
  assert.equal(await rows.count(), 4)
  const geometry = await rows.evaluateAll((items) => items.map((item) => {
    const status = item.querySelector('strong')?.getBoundingClientRect()
    const revision = item.querySelector('span')?.getBoundingClientRect()
    const timestamp = item.querySelector('time')?.getBoundingClientRect()
    const action = item.querySelector('a')?.getBoundingClientRect()
    const row = item.getBoundingClientRect()
    return {
      row: { top: row.top, right: row.right, bottom: row.bottom, left: row.left, width: row.width },
      status: status && { left: status.left, right: status.right, width: status.width, height: status.height },
      revision: revision && { left: revision.left, right: revision.right, width: revision.width, height: revision.height },
      timestamp: timestamp && { left: timestamp.left, right: timestamp.right, width: timestamp.width, height: timestamp.height },
      action: action && { left: action.left, right: action.right, width: action.width, height: action.height },
      scrollWidth: item.scrollWidth,
      clientWidth: item.clientWidth,
    }
  }))
  for (const [index, row] of geometry.entries()) {
    assert.ok(row.status && row.revision && row.timestamp && row.action, `${scenario}: linha ${index + 1} completa`)
    assert.ok(row.revision.left - row.status.right >= 8, `${scenario}: estado e revisão separados`)
    assert.ok(row.action.left - row.timestamp.right >= 12, `${scenario}: data e ação separadas`)
    assert.ok(row.action.height >= 24, `${scenario}: ação da timeline mantém alvo mínimo`)
    assert.ok(row.scrollWidth <= row.clientWidth, `${scenario}: linha da timeline sem overflow`)
    if (index > 0) assert.ok(row.row.top - geometry[index - 1]!.row.bottom >= 8, `${scenario}: eventos separados verticalmente`)
  }
}

async function captureRound2(page: Page, scenario: string, screen: string) {
  if (!screenshotDir) return
  await mkdir(screenshotDir, { recursive: true })
  await page.screenshot({ path: resolve(screenshotDir, `${scenario}-${screen}.png`), fullPage: true })
}

async function assertRound2Visual(name: string, viewport: { width: number; height: number }) {
  assert.ok(browser)
  const context = await browser.newContext({ viewport })
  const page = await context.newPage()
  page.setDefaultTimeout(5_000)
  await authenticate(page)

  await page.goto(journeyUrl, { waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { name: 'Histórico de decisões' }).waitFor()
  await assertTimelineLayout(page, name)
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true)
  await captureRound2(page, name, 'journey')

  await page.goto(`${baseUrl}/projects/${projectId}/briefing/project`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('progressbar', { name: 'Progresso da etapa' }).waitFor()
  await assertVisibleActionLabel(page.getByRole('button', { name: 'Importar ProjectBrief v1 ou legado' }), 'Importar', `${name}: briefing importar`)
  await assertVisibleActionLabel(page.getByRole('button', { name: 'Exportar briefing' }), 'Exportar', `${name}: briefing exportar`)
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true)
  await captureRound2(page, name, 'briefing')

  await page.goto(`${baseUrl}/projects/${projectId}/weeks`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { name: 'Painel da semana' }).waitFor()
  await assertVisibleActionLabel(page.getByRole('button', { name: 'Importar YAML' }), 'Importar', `${name}: semana importar`)
  await assertVisibleActionLabel(page.getByRole('button', { name: 'Exportar YAML' }), 'Exportar', `${name}: semana exportar`)
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true)
  await captureRound2(page, name, 'weeks')
  await context.close()
}

before(async () => {
  vite = spawn(process.execPath, [
    resolve(appRoot, 'node_modules/vite/bin/vite.js'),
    '--config', resolve(appRoot, 'e2e/fixtures/story-17-w2/vite.config.mjs'),
    '--host', '127.0.0.1',
    '--port', '5199',
  ], { cwd: appRoot, stdio: ['ignore', 'pipe', 'pipe'] })
  vite.stdout.on('data', (chunk) => { viteOutput += chunk })
  vite.stderr.on('data', (chunk) => { viteOutput += chunk })
  await waitForServer()
  browser = await chromium.launch({ headless: true })
})

after(async () => {
  await browser?.close()
  vite?.kill('SIGTERM')
  dom.window.close()
})

test('desktop 1440x1000 preserva nomes, teclado, live status, alvo e reflow', async () => {
  await assertViewport('desktop', { width: 1440, height: 1000 })
})

test('mobile 390x844 preserva nomes, teclado, live status, alvo e reflow', async () => {
  await assertViewport('mobile', { width: 390, height: 844 })
})

test('Round 2 desktop prova rótulos visíveis e timeline espaçada por geometria', async () => {
  await assertRound2Visual('desktop', { width: 1440, height: 1000 })
})

test('Round 2 mobile prova rótulos visíveis e timeline refluída por geometria', async () => {
  await assertRound2Visual('mobile', { width: 390, height: 844 })
})
