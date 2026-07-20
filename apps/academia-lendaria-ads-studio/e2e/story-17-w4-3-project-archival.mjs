import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { createClient } from '@supabase/supabase-js'
import { assertE2eDbIsolation, registerFixtureTeardown } from './fixtures/isolation.mjs'

const execFileAsync = promisify(execFile)
const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const repoRoot = resolve(appRoot, '../..')
const password = 'Story17W43!fixture'
const workspaceId = randomUUID()
const userEmail = `story-17-w4-3-${workspaceId}@fixture.local`
const projectIds = [randomUUID(), randomUUID()]
const briefIds = [randomUUID(), randomUUID()]
const token = randomUUID().slice(0, 8)
const slugs = [`archive-e2e-${token}`, `active-e2e-${token}`]
let userId

const statusRaw = await execFileAsync('supabase', ['status', '-o', 'json'], { cwd: appRoot, encoding: 'utf8' })
const config = JSON.parse(statusRaw.stdout)
assertE2eDbIsolation({
  url: config.API_URL,
  serviceRoleKey: config.SERVICE_ROLE_KEY,
  source: 'story-17-w4-3',
})
process.env.VITE_SUPABASE_URL = config.API_URL
process.env.VITE_SUPABASE_ANON_KEY = config.ANON_KEY
const { createProjectWorkspaceController } = await import('../src/hooks/use-project-workspace.ts')
const { createSupabaseProjectRepository } = await import('../src/lib/project-repository.ts')
const { createProjectStore } = await import('../src/stores/project-store.ts')
const admin = createClient(config.API_URL, config.SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const member = createClient(config.API_URL, config.ANON_KEY, { auth: { persistSession: false } })
const retainedFile = resolve(repoRoot, 'projetos', slugs[0], 'evidence', 'retained.md')

const cleanup = registerFixtureTeardown('story-17-w4-3', async () => {
  await admin.from('marketing_projects').delete().eq('workspace_id', workspaceId)
  await admin.from('workspace_members').delete().eq('workspace_id', workspaceId)
  await admin.from('workspaces').delete().eq('id', workspaceId)
  if (userId) await admin.auth.admin.deleteUser(userId)
  await Promise.all(slugs.map((slug) => rm(resolve(repoRoot, 'projetos', slug), { recursive: true, force: true })))
})

try {
  const created = await admin.auth.admin.createUser({ email: userEmail, password, email_confirm: true })
  if (created.error || !created.data.user) throw created.error ?? new Error('Usuário fixture ausente')
  userId = created.data.user.id

  const workspace = await admin.from('workspaces').insert({ id: workspaceId, name: 'Workspace Story 17.W4.3' })
  if (workspace.error) throw workspace.error
  const membership = await admin.from('workspace_members').insert({ workspace_id: workspaceId, user_id: userId, role: 'owner' })
  if (membership.error) throw membership.error

  const projects = await admin.from('marketing_projects').insert(projectIds.map((id, index) => ({
    id,
    workspace_id: workspaceId,
    slug: slugs[index],
    name: index === 0 ? 'Projeto a arquivar' : 'Projeto que permanece',
    status: 'active',
  })))
  if (projects.error) throw projects.error
  const briefs = await admin.from('project_brief_revisions').insert(projectIds.map((projectId, index) => ({
    id: briefIds[index],
    workspace_id: workspaceId,
    project_id: projectId,
    revision: 1,
    schema_version: '1.0.0',
    status: 'active',
    data: {
      schemaVersion: '0.1.0',
      project: { slug: slugs[index], name: index === 0 ? 'Projeto a arquivar' : 'Projeto que permanece' },
    },
    field_sources: {},
  })))
  if (briefs.error) throw briefs.error
  for (let index = 0; index < projectIds.length; index += 1) {
    const commitMarker = await admin.from('marketing_projects')
      .update({ active_brief_revision_id: briefIds[index] })
      .eq('id', projectIds[index])
    if (commitMarker.error) throw commitMarker.error
  }

  await mkdir(dirname(retainedFile), { recursive: true })
  await writeFile(retainedFile, '# Evidência preservada\n', 'utf8')

  const signIn = await member.auth.signInWithPassword({ email: userEmail, password })
  if (signIn.error) throw signIn.error
  const repository = createSupabaseProjectRepository(member)
  const store = createProjectStore({ demoEnabled: false })
  const controller = createProjectWorkspaceController({ workspaceId, repository, store, demoEnabled: false })
  await controller.hydrate()
  store.getState().setActiveProject(projectIds[0])

  await controller.archiveProject(projectIds[0])
  assert.deepEqual(store.getState().projects.map((project) => project.id), [projectIds[1]])
  assert.equal(store.getState().activeProjectId, projectIds[1], 'seletor não migrou para o projeto ativo restante')
  assert.equal(await readFile(retainedFile, 'utf8'), '# Evidência preservada\n', 'arquivo físico foi alterado')
  controller.destroy()

  const freshStore = createProjectStore({ demoEnabled: false })
  const freshController = createProjectWorkspaceController({ workspaceId, repository, store: freshStore, demoEnabled: false })
  await freshController.hydrate()
  assert.deepEqual(freshStore.getState().projects.map((project) => project.id), [projectIds[1]], 'archive reapareceu após reload')
  assert.equal(freshStore.getState().projects[0].status, 'active', 'projeto restante deixou de estar ativo após reload')

  const forbiddenDelete = await member.from('marketing_projects').delete().eq('id', projectIds[0])
  assert.ok(forbiddenDelete.error, 'JWT comum conseguiu executar hard delete')
  const persisted = await admin.from('marketing_projects').select('status, slug').eq('id', projectIds[0]).single()
  if (persisted.error) throw persisted.error
  assert.deepEqual(persisted.data, { status: 'archived', slug: slugs[0] })
  freshController.destroy()

  console.log('Story 17.W4.3 E2E PASS: archive, reload, seletor, filesystem e DELETE JWT validados.')
} finally {
  await cleanup()
}
