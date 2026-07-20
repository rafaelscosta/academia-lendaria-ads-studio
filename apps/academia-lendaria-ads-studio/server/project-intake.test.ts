import { createHash } from 'node:crypto'
import { mkdtemp, mkdir, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildApp } from './app.js'
import { LOCAL_RUNNER_TOKEN_HEADER } from './local-runner-security.js'
import {
  ProjectIntakeError,
  createProjectIntakeService,
  deriveArtifactType,
  type ProjectIntakeArtifactRecord,
  type ProjectIntakeProject,
  type ProjectIntakeStore,
} from './project-intake.js'

const PROJECT: ProjectIntakeProject = {
  id: 'project-1',
  workspaceId: 'ws-1',
  slug: 'maquina-de-receita-com-ia',
  name: 'Máquina de Receita com IA',
}

const token = 'project-intake-token'
const repoRoot = resolve(import.meta.dirname, '../../..')
const INTAKE_GLOBS = {
  offerbook: ['offerbook.md', 'offerbook-*.md'],
  design: ['DESIGN.md'],
  emails: ['emails/sequencia.md', 'emails/trilhas.md'],
  copy: ['copy.md'],
  avatar: ['avatar.md'],
} as const

function intakeService(
  store: ProjectIntakeStore,
  projectsRoot: string,
  globs: Record<string, readonly string[]> = INTAKE_GLOBS,
) {
  return createProjectIntakeService({ store, projectsRoot, artifactGlobs: globs, repoRoot })
}

function sha256(content: string): string {
  return createHash('sha256').update(content, 'utf8').digest('hex')
}

function fakeStore(
  seedArtifacts: ProjectIntakeArtifactRecord[] = [],
  seedProject: ProjectIntakeProject = PROJECT,
) {
  const artifacts = [...seedArtifacts]
  let project: ProjectIntakeProject | undefined = { ...seedProject }
  const saveArtifact = vi.fn<ProjectIntakeStore['saveArtifact']>(async (input) => {
    const now = new Date().toISOString()
    const record: ProjectIntakeArtifactRecord = {
      id: input.id ?? `artifact-${artifacts.length + 1}`,
      projectId: input.projectId,
      path: input.path,
      artifactType: input.artifactType,
      format: input.format,
      hash: input.hash,
      source: 'filesystem',
      updatedAt: now,
    }
    const existingIndex = artifacts.findIndex((artifact) => artifact.id === record.id)
    if (existingIndex >= 0) artifacts.splice(existingIndex, 1, record)
    else artifacts.unshift(record)
    return record
  })
  const bindSourceFolder = vi.fn<NonNullable<ProjectIntakeStore['bindSourceFolder']>>(
    async (projectId, sourceFolderSlug) => {
      if (!project || project.id !== projectId) throw new Error('project missing')
      project = {
        ...project,
        sourceFolderSlug,
        sourceFolderBoundAt: new Date().toISOString(),
      }
      return project
    },
  )
  const store: ProjectIntakeStore = {
    getProject: vi.fn(async (projectId) => (project && project.id === projectId ? { ...project } : undefined)),
    listArtifacts: vi.fn(async (projectId) => (project && project.id === projectId ? [...artifacts] : [])),
    saveArtifact,
    bindSourceFolder,
  }
  return { store, artifacts, saveArtifact, bindSourceFolder, getProjectState: () => project }
}

describe('project intake service', () => {
  let projectsRoot: string

  beforeEach(async () => {
    projectsRoot = await mkdtemp(join(tmpdir(), 'cohort-project-intake-'))
  })

  afterEach(async () => {
    await rm(projectsRoot, { recursive: true, force: true })
  })

  it('lists only real directories confined to projetos/', async () => {
    await mkdir(join(projectsRoot, 'academia-fit'))
    await mkdir(join(projectsRoot, 'academia-lendaria'))
    await writeFile(join(projectsRoot, 'README.md'), '# not a source')
    await symlink(join(projectsRoot, 'academia-fit'), join(projectsRoot, 'link-externo'))

    const service = intakeService(fakeStore().store, projectsRoot)
    await expect(service.listSources()).resolves.toEqual([
      { slug: 'academia-fit', root: 'projetos/academia-fit' },
      { slug: 'academia-lendaria', root: 'projetos/academia-lendaria' },
    ])
  })

  it('builds a preview manifest with paths, types, hashes and conflicts', async () => {
    await mkdir(join(projectsRoot, 'academia-lendaria', 'copy'), { recursive: true })
    await mkdir(join(projectsRoot, 'academia-lendaria', '.github'), { recursive: true })
    await writeFile(join(projectsRoot, 'academia-lendaria', 'offerbook.md'), '# Offerbook\n')
    await writeFile(join(projectsRoot, 'academia-lendaria', 'copy', 'offer.md'), '# Copy\n')
    await writeFile(join(projectsRoot, 'academia-lendaria', 'metrics.csv'), 'date,spend\n2026-07-10,100\n')
    await writeFile(join(projectsRoot, 'academia-lendaria', '.github', 'workflow.yml'), 'name: ignored\n')
    const { store } = fakeStore([
      {
        id: 'artifact-existing',
        projectId: PROJECT.id,
        path: 'offerbook.md',
        artifactType: 'offerbook',
        format: 'markdown',
        hash: sha256('# versão antiga\n'),
        source: 'filesystem',
        updatedAt: '2026-07-10T12:00:00.000Z',
      },
    ])

    const service = intakeService(store, projectsRoot)
    const preview = await service.preview({ projectId: PROJECT.id, sourceSlug: 'academia-lendaria' })

    expect(preview.privacy).toMatchObject({ policyVersion: 'central-evidence-redaction.v1', category: 'input' })
    expect(preview.manifest.sourcePath).toBe('projetos/academia-lendaria')
    expect(preview.manifest.allowlist.length).toBeGreaterThan(0)
    expect(preview.files).toEqual([
      expect.objectContaining({
        path: 'copy/offer.md',
        artifactType: 'unknown',
        format: 'markdown',
        conflict: 'new',
        unknown: true,
      }),
      expect.objectContaining({
        path: 'metrics.csv',
        artifactType: 'unknown',
        format: 'csv',
        conflict: 'new',
        unknown: true,
      }),
      expect.objectContaining({
        path: 'offerbook.md',
        artifactType: 'offerbook',
        format: 'markdown',
        conflict: 'conflict',
        existingHash: sha256('# versão antiga\n'),
        unknown: false,
      }),
    ])
    expect(preview.unknownArtifacts).toEqual([
      { path: 'copy/offer.md', reason: 'no-glob-match' },
      { path: 'metrics.csv', reason: 'no-glob-match' },
    ])
    expect(preview.conflicts).toEqual([
      {
        path: 'offerbook.md',
        existingHash: sha256('# versão antiga\n'),
        incomingHash: sha256('# Offerbook\n'),
      },
    ])
    expect(preview.files.some((file) => file.path.startsWith('.github/'))).toBe(false)
  })

  it('recognizes offerbook slug, DESIGN.md and emails/trilhas via globs (audit path matrix)', async () => {
    await mkdir(join(projectsRoot, 'academia-lendaria', 'emails'), { recursive: true })
    await writeFile(join(projectsRoot, 'academia-lendaria', 'offerbook-cliente-x.md'), '# Offerbook slug\n')
    await writeFile(join(projectsRoot, 'academia-lendaria', 'DESIGN.md'), '# Design\n')
    await writeFile(join(projectsRoot, 'academia-lendaria', 'emails', 'trilhas.md'), '# Emails\n')
    await writeFile(join(projectsRoot, 'academia-lendaria', 'avatar.md'), '# Avatar\n')

    const service = intakeService(fakeStore().store, projectsRoot)
    const preview = await service.preview({ projectId: PROJECT.id, sourceSlug: 'academia-lendaria' })
    const byPath = Object.fromEntries(preview.files.map((file) => [file.path, file]))

    expect(byPath['offerbook-cliente-x.md']).toMatchObject({ artifactType: 'offerbook', unknown: false })
    expect(byPath['DESIGN.md']).toMatchObject({ artifactType: 'design', unknown: false })
    expect(byPath['emails/trilhas.md']).toMatchObject({ artifactType: 'emails', unknown: false })
    expect(byPath['avatar.md']).toMatchObject({ artifactType: 'avatar', unknown: false })
    expect(preview.unknownArtifacts).toEqual([])
  })

  it('does not invent camelCase types for unmatched paths', () => {
    expect(deriveArtifactType('offerbook-slug.md', INTAKE_GLOBS)).toBe('offerbook')
    expect(deriveArtifactType('notes.md', INTAKE_GLOBS)).toBe('unknown')
    expect(deriveArtifactType('copy/offer.md')).toBe('unknown')
  })

  it('rejects traversal attempts in the source slug', async () => {
    const service = intakeService(fakeStore().store, projectsRoot)
    await expect(service.preview({ projectId: PROJECT.id, sourceSlug: '../secrets' })).rejects.toMatchObject({
      code: 'path-traversal',
    } satisfies Partial<ProjectIntakeError>)
  })

  it('soft-skips symlinks and still previews valid siblings (STORY-23.W3.2)', async () => {
    await mkdir(join(projectsRoot, 'academia-lendaria'), { recursive: true })
    await writeFile(join(projectsRoot, 'fora.md'), '# fora')
    await writeFile(join(projectsRoot, 'academia-lendaria', 'offerbook.md'), '# Offerbook\n')
    await symlink(join(projectsRoot, 'fora.md'), join(projectsRoot, 'academia-lendaria', 'atalho.md'))

    const service = intakeService(fakeStore().store, projectsRoot)
    const preview = await service.preview({ projectId: PROJECT.id, sourceSlug: 'academia-lendaria' })
    expect(preview.files).toEqual([
      expect.objectContaining({ path: 'offerbook.md', artifactType: 'offerbook' }),
    ])
    expect(preview.skipped).toEqual([
      expect.objectContaining({
        path: 'atalho.md',
        reason: 'symlink-rejected',
        message: expect.stringContaining('atalho.md'),
      }),
    ])
  })

  it('soft-skips known secret filenames and continues with valid files', async () => {
    await mkdir(join(projectsRoot, 'academia-lendaria'), { recursive: true })
    await writeFile(join(projectsRoot, 'academia-lendaria', '.env'), 'OPENAI_API_KEY=secret')
    await writeFile(join(projectsRoot, 'academia-lendaria', 'offerbook.md'), '# Offerbook\n')

    const service = intakeService(fakeStore().store, projectsRoot)
    const preview = await service.preview({ projectId: PROJECT.id, sourceSlug: 'academia-lendaria' })
    expect(preview.files.map((file) => file.path)).toEqual(['offerbook.md'])
    // .env starts with '.' — also excluded by allowlist segment rules; either skip reason is fine
    // as long as the valid file is not aborted.
    expect(preview.files.some((file) => file.path === '.env')).toBe(false)
  })

  it.each([
    ['LOCAL_SKILL_RUNNER_TOKEN: runner-secret-value-that-must-not-leak', 'markdown'],
    ['META_ACCESS_TOKEN=EAAB012345678901234567890123456789', 'yaml'],
    [`{"token":"${'sb_secret_' + '012345678901234567890123456789'}"}`, 'json'],
    [`APIFY_API_TOKEN=${'apify_api_' + '012345678901234567890123456789'}`, 'markdown'],
  ])('soft-skips an embedded secret in allowlisted %s file without aborting siblings', async (secret, extension) => {
    await mkdir(join(projectsRoot, 'academia-lendaria'), { recursive: true })
    const secretName = `notes.${extension === 'markdown' ? 'md' : extension}`
    await writeFile(join(projectsRoot, 'academia-lendaria', secretName), secret)
    await writeFile(join(projectsRoot, 'academia-lendaria', 'offerbook.md'), '# Offerbook\n')

    const service = intakeService(fakeStore().store, projectsRoot)
    const preview = await service.preview({ projectId: PROJECT.id, sourceSlug: 'academia-lendaria' })
    expect(preview.files).toEqual([
      expect.objectContaining({ path: 'offerbook.md' }),
    ])
    expect(preview.skipped).toEqual([
      expect.objectContaining({
        path: secretName,
        reason: 'secret-rejected',
        message: expect.stringContaining(secretName),
      }),
    ])
  })

  it('soft-skips files outside the allowlist without aborting the folder', async () => {
    await mkdir(join(projectsRoot, 'academia-lendaria'), { recursive: true })
    await writeFile(join(projectsRoot, 'academia-lendaria', 'script.sh'), 'echo unsafe')
    await writeFile(join(projectsRoot, 'academia-lendaria', 'offerbook.md'), '# Offerbook\n')

    const service = intakeService(fakeStore().store, projectsRoot)
    const preview = await service.preview({ projectId: PROJECT.id, sourceSlug: 'academia-lendaria' })
    expect(preview.files).toEqual([
      expect.objectContaining({ path: 'offerbook.md' }),
    ])
    expect(preview.skipped).toEqual([
      expect.objectContaining({
        path: 'script.sh',
        reason: 'allowlist-violation',
        message: expect.stringContaining('script.sh'),
      }),
    ])
  })

  it('soft-skips mixed allowlist folder: .docx + symlink + secret keep valid preview (STORY-23.W3.2)', async () => {
    await mkdir(join(projectsRoot, 'academia-lendaria'), { recursive: true })
    await writeFile(join(projectsRoot, 'academia-lendaria', 'offerbook.md'), '# Offerbook válido\n')
    await writeFile(join(projectsRoot, 'academia-lendaria', 'offerbook-cliente.docx'), 'PK fake docx')
    await writeFile(join(projectsRoot, 'academia-lendaria', 'notes.md'), 'OPENAI_API_KEY=secret-value-here')
    await writeFile(join(projectsRoot, 'fora.md'), '# fora')
    await symlink(join(projectsRoot, 'fora.md'), join(projectsRoot, 'academia-lendaria', 'link.md'))

    const service = intakeService(fakeStore().store, projectsRoot)
    const preview = await service.preview({ projectId: PROJECT.id, sourceSlug: 'academia-lendaria' })

    expect(preview.files).toEqual([
      expect.objectContaining({ path: 'offerbook.md', artifactType: 'offerbook', conflict: 'new' }),
    ])
    expect(preview.skipped).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: 'offerbook-cliente.docx',
          reason: 'allowlist-violation',
          message: expect.stringContaining('offerbook-cliente.docx'),
        }),
        expect.objectContaining({
          path: 'notes.md',
          reason: 'secret-rejected',
          message: expect.stringContaining('notes.md'),
        }),
        expect.objectContaining({
          path: 'link.md',
          reason: 'symlink-rejected',
          message: expect.stringContaining('link.md'),
        }),
      ]),
    )
    expect(preview.skipped).toHaveLength(3)
    expect(preview.manifest.fileCount).toBe(1)
  })

  it('persists confirmed metadata without duplicating the same project/path/hash', async () => {
    await mkdir(join(projectsRoot, 'academia-lendaria'), { recursive: true })
    await writeFile(join(projectsRoot, 'academia-lendaria', 'offerbook.md'), '# Offerbook\n')
    const { store, artifacts, saveArtifact, bindSourceFolder } = fakeStore()
    const service = intakeService(store, projectsRoot)

    const preview = await service.preview({ projectId: PROJECT.id, sourceSlug: 'academia-lendaria' })
    const first = await service.confirm({
      projectId: PROJECT.id,
      sourceSlug: 'academia-lendaria',
      expectedManifestHash: preview.manifest.hash,
    })
    const second = await service.confirm({
      projectId: PROJECT.id,
      sourceSlug: 'academia-lendaria',
      expectedManifestHash: preview.manifest.hash,
    })

    expect(first.imported).toBe(1)
    expect(first.unchanged).toBe(0)
    expect(second.imported).toBe(0)
    expect(second.unchanged).toBe(1)
    expect(first.privacy).toMatchObject({ policyVersion: 'central-evidence-redaction.v1', category: 'input' })
    expect(saveArtifact).toHaveBeenCalledTimes(1)
    // STORY-23.W3.3 — confirm binds folder even when project.slug ≠ folder slug.
    expect(first.binding).toMatchObject({
      projectId: PROJECT.id,
      sourceFolderSlug: 'academia-lendaria',
      sourcePath: 'projetos/academia-lendaria',
    })
    expect(bindSourceFolder).toHaveBeenCalledWith(PROJECT.id, 'academia-lendaria')
    expect(artifacts).toEqual([
      expect.objectContaining({
        path: 'offerbook.md',
        artifactType: 'offerbook',
        hash: sha256('# Offerbook\n'),
        source: 'filesystem',
      }),
    ])
  })

  it('binds a folder whose slug differs from the project slug (audit 1.8)', async () => {
    await mkdir(join(projectsRoot, 'pasta-do-cliente'), { recursive: true })
    await writeFile(join(projectsRoot, 'pasta-do-cliente', 'offerbook.md'), '# Offerbook\n')
    const { store, bindSourceFolder } = fakeStore()
    const service = intakeService(store, projectsRoot)

    const binding = await service.bind({ projectId: PROJECT.id, sourceSlug: 'pasta-do-cliente' })
    expect(binding).toMatchObject({
      projectId: PROJECT.id,
      projectSlug: PROJECT.slug,
      sourceFolderSlug: 'pasta-do-cliente',
      sourcePath: 'projetos/pasta-do-cliente',
    })
    expect(bindSourceFolder).toHaveBeenCalledWith(PROJECT.id, 'pasta-do-cliente')
    await expect(service.getBinding(PROJECT.id)).resolves.toMatchObject({
      sourceFolderSlug: 'pasta-do-cliente',
      sourcePath: 'projetos/pasta-do-cliente',
    })
  })

  it('rescans the bound folder and detects new + changed files without re-picking the source (STORY-23.W3.3)', async () => {
    await mkdir(join(projectsRoot, 'pasta-bound'), { recursive: true })
    await writeFile(join(projectsRoot, 'pasta-bound', 'offerbook.md'), '# Offerbook v1\n')
    const { store } = fakeStore(
      [
        {
          id: 'artifact-existing',
          projectId: PROJECT.id,
          path: 'offerbook.md',
          artifactType: 'offerbook',
          format: 'markdown',
          hash: sha256('# Offerbook v1\n'),
          source: 'filesystem',
          updatedAt: '2026-07-10T12:00:00.000Z',
        },
      ],
      {
        ...PROJECT,
        sourceFolderSlug: 'pasta-bound',
        sourceFolderBoundAt: '2026-07-10T12:00:00.000Z',
      },
    )
    const service = intakeService(store, projectsRoot)

    // Unchanged first.
    const first = await service.rescan({ projectId: PROJECT.id })
    expect(first.binding.sourceFolderSlug).toBe('pasta-bound')
    expect(first.summary).toEqual({
      newCount: 0,
      changedCount: 0,
      unchangedCount: 1,
      skippedCount: 0,
    })

    // Change existing + add new file.
    await writeFile(join(projectsRoot, 'pasta-bound', 'offerbook.md'), '# Offerbook v2\n')
    await writeFile(join(projectsRoot, 'pasta-bound', 'avatar.md'), '# Avatar\n')
    const second = await service.rescan({ projectId: PROJECT.id })
    expect(second.summary).toEqual({
      newCount: 1,
      changedCount: 1,
      unchangedCount: 0,
      skippedCount: 0,
    })
    expect(second.preview.files).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: 'offerbook.md', conflict: 'conflict' }),
        expect.objectContaining({ path: 'avatar.md', conflict: 'new' }),
      ]),
    )
    // Rescan must not require sourceSlug in the call — uses binding only.
    expect(second.preview.manifest.sourceSlug).toBe('pasta-bound')
  })

  it('fails rescan when the project has no folder binding', async () => {
    const service = intakeService(fakeStore().store, projectsRoot)
    await expect(service.rescan({ projectId: PROJECT.id })).rejects.toMatchObject({
      code: 'binding-missing',
    } satisfies Partial<ProjectIntakeError>)
  })
})

describe('project intake HTTP boundary', () => {
  const apps: Awaited<ReturnType<typeof buildApp>>[] = []

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()))
  })

  it('protects the local routes with the boundary token', async () => {
    const projectsRoot = await mkdtemp(join(tmpdir(), 'cohort-project-intake-http-'))
    await mkdir(join(projectsRoot, 'academia-lendaria'), { recursive: true })
    try {
      const service = intakeService(fakeStore().store, projectsRoot)
      const app = await buildApp({
        projectIntakeService: service,
        localRunnerToken: token,
        skillRunner: null,
        campaignRepo: null,
        recoverOnBoot: false,
      })
      apps.push(app)

      const missing = await app.inject({ method: 'GET', url: '/api/local/project-intake/sources' })
      expect(missing.statusCode).toBe(401)

      const allowed = await app.inject({
        method: 'GET',
        url: '/api/local/project-intake/sources',
        headers: { [LOCAL_RUNNER_TOKEN_HEADER]: token },
      })
      expect(allowed.statusCode).toBe(200)
      expect(allowed.json()).toEqual([{ slug: 'academia-lendaria', root: 'projetos/academia-lendaria' }])

      const remote = await app.inject({
        method: 'GET',
        url: '/api/local/project-intake/sources',
        remoteAddress: '192.168.1.20',
        headers: { [LOCAL_RUNNER_TOKEN_HEADER]: token },
      })
      expect(remote.statusCode).toBe(403)
      expect(remote.json().code).toBe('PROJECT_INTAKE_LOOPBACK_ONLY')
    } finally {
      await rm(projectsRoot, { recursive: true, force: true })
    }
  })

  it('exposes binding + rescan endpoints for a bound project (STORY-23.W3.3)', async () => {
    const projectsRoot = await mkdtemp(join(tmpdir(), 'cohort-project-intake-rescan-http-'))
    await mkdir(join(projectsRoot, 'pasta-bound'), { recursive: true })
    await writeFile(join(projectsRoot, 'pasta-bound', 'offerbook.md'), '# Offerbook\n')
    try {
      const { store } = fakeStore([], {
        ...PROJECT,
        sourceFolderSlug: 'pasta-bound',
        sourceFolderBoundAt: '2026-07-10T12:00:00.000Z',
      })
      const service = intakeService(store, projectsRoot)
      const app = await buildApp({
        projectIntakeService: service,
        localRunnerToken: token,
        skillRunner: null,
        campaignRepo: null,
        recoverOnBoot: false,
      })
      apps.push(app)

      const binding = await app.inject({
        method: 'GET',
        url: `/api/local/project-intake/binding/${PROJECT.id}`,
        headers: { [LOCAL_RUNNER_TOKEN_HEADER]: token },
      })
      expect(binding.statusCode).toBe(200)
      expect(binding.json()).toMatchObject({
        projectId: PROJECT.id,
        sourceFolderSlug: 'pasta-bound',
        sourcePath: 'projetos/pasta-bound',
      })

      const rescan = await app.inject({
        method: 'POST',
        url: '/api/local/project-intake/rescan',
        headers: { [LOCAL_RUNNER_TOKEN_HEADER]: token, 'content-type': 'application/json' },
        payload: { projectId: PROJECT.id },
      })
      expect(rescan.statusCode).toBe(200)
      expect(rescan.json().summary).toEqual({
        newCount: 1,
        changedCount: 0,
        unchangedCount: 0,
        skippedCount: 0,
      })
      expect(rescan.json().preview.files[0]).toMatchObject({ path: 'offerbook.md', conflict: 'new' })
    } finally {
      await rm(projectsRoot, { recursive: true, force: true })
    }
  })
})
