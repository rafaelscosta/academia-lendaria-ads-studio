import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { buildApp } from '../app.js'
import { LOCAL_RUNNER_TOKEN_HEADER } from '../local-runner-security.js'
import { createProjectStatusService, ProjectStatusError } from './service.js'

const repoRoot = resolve(import.meta.dirname, '../../../..')

function activeBrief() {
  return {
    schemaVersion: '1.0.0' as const,
    status: 'active' as const,
    data: { schemaVersion: '0.1.0', project: { slug: 'cliente-x' } },
  }
}

describe('project status read-only service', () => {
  const roots: string[] = []
  afterEach(async () => Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true }))))

  it('usa somente ProjectBrief, catálogo, rules e ArtifactIndex e não muta fontes', async () => {
    const projectsRoot = await mkdtemp(join(tmpdir(), 'project-status-'))
    roots.push(projectsRoot)
    const root = join(projectsRoot, 'cliente-x')
    await mkdir(root)
    await writeFile(join(root, 'avatar.md'), '# Avatar externo\n')
    const before = await readFile(join(root, 'avatar.md'))
    const service = createProjectStatusService({
      repoRoot, projectsRoot,
      store: {
        async getProject() { return { id: 'p1', slug: 'cliente-x', activeBriefRevisionId: 'brief-1' } },
        async getProjectBrief() { return activeBrief() },
        async listArtifacts() { return [{ artifactType: 'avatar', path: 'avatar.md', verification: 'confirmed' }] },
      },
    })

    const result = await service.read('p1')
    expect(result.readOnly).toBe(true)
    expect(result.schemaVersion).toBe('project-journey-v1')
    expect(result.decision.schemaVersion).toBe('skill-readiness-decision-v1')
    expect(result.contractRefs.publicRelease).toBe('cohort-de-marketing@ff1e014')
    expect(await readFile(join(root, 'avatar.md'))).toEqual(before)
  })

  it('reflete artefato confirmado fora do painel após refresh sem executar skill nem escrever', async () => {
    const projectsRoot = await mkdtemp(join(tmpdir(), 'project-status-refresh-'))
    roots.push(projectsRoot)
    await mkdir(join(projectsRoot, 'cliente-x'))
    let artifacts: Array<{ artifactType: string; path: string; verification: string }> = []
    const service = createProjectStatusService({
      repoRoot, projectsRoot,
      store: {
        async getProject() { return { id: 'p1', slug: 'cliente-x', activeBriefRevisionId: 'brief-1' } },
        async getProjectBrief() { return activeBrief() },
        async listArtifacts() { return artifacts },
      },
    })
    const first = await service.read('p1')
    await writeFile(join(projectsRoot, 'cliente-x', 'avatar.md'), '# Avatar externo\n')
    artifacts = [{ artifactType: 'avatar', path: 'avatar.md', verification: 'confirmed' }]
    const refreshed = await service.read('p1')
    expect(first.skills.find((skill) => skill.skillId === 'avatar-funil')?.state).not.toBe('done')
    expect(refreshed.skills.find((skill) => skill.skillId === 'avatar-funil')?.state).toBe('done')
  })

  it('rejeita slug que tenta escapar da raiz', async () => {
    const service = createProjectStatusService({
      repoRoot, projectsRoot: '/tmp/projects',
      store: {
        async getProject() { return { id: 'p1', slug: '../private', activeBriefRevisionId: 'brief-1' } },
        async getProjectBrief() { return activeBrief() }, async listArtifacts() { return [] },
      },
    })
    await expect(service.read('p1')).rejects.toMatchObject({ code: 'invalid-project-slug' } satisfies Partial<ProjectStatusError>)
  })

  it('rejeita leitura direta sem commit marker mesmo se houver raiz e brief ativo', async () => {
    const projectsRoot = await mkdtemp(join(tmpdir(), 'project-status-uncommitted-'))
    roots.push(projectsRoot)
    await mkdir(join(projectsRoot, 'cliente-x'))
    const service = createProjectStatusService({
      repoRoot, projectsRoot,
      store: {
        async getProject() { return { id: 'p1', slug: 'cliente-x', activeBriefRevisionId: null } },
        async getProjectBrief() { return activeBrief() },
        async listArtifacts() { return [] },
      },
    })
    await expect(service.read('p1')).rejects.toMatchObject({ code: 'project-brief-not-found' })
  })

  it('rejeita artefato arbitrário fora dos globs públicos mesmo quando marcado confirmed', async () => {
    const projectsRoot = await mkdtemp(join(tmpdir(), 'project-status-arbitrary-'))
    roots.push(projectsRoot)
    const root = join(projectsRoot, 'cliente-x')
    await mkdir(root)
    await writeFile(join(root, 'notes.md'), 'não é um artefato público')
    const service = createProjectStatusService({
      repoRoot, projectsRoot,
      store: {
        async getProject() { return { id: 'p1', slug: 'cliente-x', activeBriefRevisionId: 'brief-1' } },
        async getProjectBrief() { return activeBrief() },
        async listArtifacts() { return [{ artifactType: 'avatar', path: 'notes.md', verification: 'confirmed' }] },
      },
    })
    await expect(service.read('p1')).rejects.toMatchObject({ code: 'invalid-artifact-index' })
  })

  it('ignora material local do intake fora do contrato público sem quebrar a Jornada', async () => {
    const projectsRoot = await mkdtemp(join(tmpdir(), 'project-status-filesystem-intake-'))
    roots.push(projectsRoot)
    const root = join(projectsRoot, 'cliente-x')
    await mkdir(root)
    await writeFile(join(root, 'notes.md'), 'material de apoio local')
    const service = createProjectStatusService({
      repoRoot, projectsRoot,
      store: {
        async getProject() { return { id: 'p1', slug: 'cliente-x', activeBriefRevisionId: 'brief-1' } },
        async getProjectBrief() { return activeBrief() },
        async listArtifacts() {
          return [{ artifactType: 'notes', path: 'notes.md', verification: 'confirmed', source: 'filesystem' }]
        },
      },
    })

    const result = await service.read('p1')
    expect(result.decision.evidence.artifactIndex).toEqual({
      present: true, contract: 'artifact-index-v1', total: 0, confirmed: 0, pendingConfirmation: 0,
    })
    expect(result.unknownArtifacts).toEqual([
      { path: 'notes.md', declaredType: 'notes', reason: 'no-glob-match', source: 'filesystem' },
    ])
  })

  it('reconhece path canônico mesmo com tipo inventado no intake (offerbook slug)', async () => {
    const projectsRoot = await mkdtemp(join(tmpdir(), 'project-status-re-recognize-'))
    roots.push(projectsRoot)
    const root = join(projectsRoot, 'cliente-x')
    await mkdir(root)
    await writeFile(join(root, 'offerbook.md'), '# Offerbook\n')
    const service = createProjectStatusService({
      repoRoot, projectsRoot,
      store: {
        async getProject() { return { id: 'p1', slug: 'cliente-x', activeBriefRevisionId: 'brief-1' } },
        async getProjectBrief() { return activeBrief() },
        async listArtifacts() {
          return [{ artifactType: 'offerbookSlug', path: 'offerbook.md', verification: 'confirmed', source: 'filesystem' }]
        },
      },
    })
    const result = await service.read('p1')
    expect(result.unknownArtifacts).toEqual([])
    expect(result.decision.evidence.artifactIndex.total).toBe(1)
    expect(result.decision.evidence.artifactIndex.confirmed).toBe(1)
  })

  it('ignora metadata de skill run sem arquivo público materializado', async () => {
    const projectsRoot = await mkdtemp(join(tmpdir(), 'project-status-skill-run-metadata-'))
    roots.push(projectsRoot)
    await mkdir(join(projectsRoot, 'cliente-x'))
    const service = createProjectStatusService({
      repoRoot, projectsRoot,
      store: {
        async getProject() { return { id: 'p1', slug: 'cliente-x', activeBriefRevisionId: 'brief-1' } },
        async getProjectBrief() { return activeBrief() },
        async listArtifacts() {
          return [{
            artifactType: 'trafficTrackingAudit',
            path: 'generated/squad-trafego/campaign-1/tracking-audit.json',
            verification: 'confirmed',
            source: 'skill_run',
          }]
        },
      },
    })

    const result = await service.read('p1')
    expect(result.decision.evidence.artifactIndex).toEqual({
      present: true, contract: 'artifact-index-v1', total: 0, confirmed: 0, pendingConfirmation: 0,
    })
  })

  it('ignora declaração de importação sem path público sem quebrar a Jornada', async () => {
    const projectsRoot = await mkdtemp(join(tmpdir(), 'project-status-migration-metadata-'))
    roots.push(projectsRoot)
    await mkdir(join(projectsRoot, 'cliente-x'))
    const service = createProjectStatusService({
      repoRoot, projectsRoot,
      store: {
        async getProject() { return { id: 'p1', slug: 'cliente-x', activeBriefRevisionId: 'brief-1' } },
        async getProjectBrief() { return activeBrief() },
        async listArtifacts() {
          return [{ artifactType: 'offerbook', path: '', verification: 'pending', source: 'migration' }]
        },
      },
    })

    const result = await service.read('p1')
    expect(result.decision.evidence.artifactIndex).toEqual({
      present: true, contract: 'artifact-index-v1', total: 0, confirmed: 0, pendingConfirmation: 0,
    })
  })

  it('continua rejeitando metadata skill run que tenta escapar da raiz', async () => {
    const projectsRoot = await mkdtemp(join(tmpdir(), 'project-status-skill-run-escape-'))
    roots.push(projectsRoot)
    await mkdir(join(projectsRoot, 'cliente-x'))
    const service = createProjectStatusService({
      repoRoot, projectsRoot,
      store: {
        async getProject() { return { id: 'p1', slug: 'cliente-x', activeBriefRevisionId: 'brief-1' } },
        async getProjectBrief() { return activeBrief() },
        async listArtifacts() {
          return [{ artifactType: 'trafficTrackingAudit', path: '../outside.json', verification: 'confirmed', source: 'skill_run' }]
        },
      },
    })

    await expect(service.read('p1')).rejects.toMatchObject({ code: 'invalid-artifact-index' } satisfies Partial<ProjectStatusError>)
  })
})

describe('project status HTTP boundary', () => {
  it('expõe o snapshot read-only somente para loopback autenticado', async () => {
    const status = {
      schemaVersion: 'project-journey-v1' as const, readOnly: true as const, contractRefs: {},
      decision: { schemaVersion: 'skill-readiness-decision-v1' }, skills: [], sourceHashes: {},
    }
    const app = await buildApp({
      projectStatusService: { async read() { return status as never } },
      localRunnerToken: 'status-token', skillRunner: null, campaignRepo: null, recoverOnBoot: false,
    })
    try {
      expect((await app.inject({ method: 'GET', url: '/api/local/projects/p1/status' })).statusCode).toBe(401)
      const allowed = await app.inject({ method: 'GET', url: '/api/local/projects/p1/status', headers: { [LOCAL_RUNNER_TOKEN_HEADER]: 'status-token' } })
      expect(allowed.statusCode).toBe(200)
      expect(allowed.headers['cache-control']).toBe('no-store')
      expect(allowed.json()).toEqual(status)
      expect((await app.inject({ method: 'GET', url: '/api/local/projects/p1/status', remoteAddress: '192.168.0.2', headers: { [LOCAL_RUNNER_TOKEN_HEADER]: 'status-token' } })).statusCode).toBe(403)
    } finally {
      await app.close()
    }
  })

  it('retorna 409 com relatório fail-soft em public-contract-mismatch', async () => {
    const report = {
      schemaVersion: 'project-journey-contract-mismatch-v1' as const,
      summary: 'Catálogo ou regras divergem da release pública pinada.',
      readOnly: true as const,
      pinnedRelease: 'cohort-de-marketing@ff1e014',
      mismatches: [{
        file: 'data/contracts/public-skill-catalog.1.0.0.json',
        field: 'sha256',
        expected: 'a'.repeat(64),
        found: 'b'.repeat(64),
      }],
    }
    const app = await buildApp({
      projectStatusService: {
        async read() {
          throw new ProjectStatusError('public-contract-mismatch', report.summary, report)
        },
      },
      localRunnerToken: 'status-token', skillRunner: null, campaignRepo: null, recoverOnBoot: false,
    })
    try {
      const response = await app.inject({
        method: 'GET',
        url: '/api/local/projects/p1/status',
        headers: { [LOCAL_RUNNER_TOKEN_HEADER]: 'status-token' },
      })
      expect(response.statusCode).toBe(409)
      expect(response.json()).toEqual({
        code: 'public-contract-mismatch',
        message: report.summary,
        report,
      })
    } finally {
      await app.close()
    }
  })
})

describe('project status pin mismatch diagnostics', () => {
  const roots: string[] = []
  afterEach(async () => Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true }))))

  it('materializa expected×found quando o hash do catálogo público diverge do pin', async () => {
    const isolatedRoot = await mkdtemp(join(tmpdir(), 'project-status-pin-'))
    roots.push(isolatedRoot)
    const projectsRoot = await mkdtemp(join(tmpdir(), 'project-status-pin-projects-'))
    roots.push(projectsRoot)
    await mkdir(join(isolatedRoot, 'data/contracts'), { recursive: true })
    await writeFile(join(isolatedRoot, 'data/contracts/public-skill-catalog.1.0.0.json'), `${JSON.stringify({ schemaVersion: '1.0.0', skills: [] })}\n`)
    await writeFile(
      join(isolatedRoot, 'data/contracts/public-skill-unlock-rules.0.1.0.json'),
      await readFile(join(repoRoot, 'data/contracts/public-skill-unlock-rules.0.1.0.json')),
    )
    await mkdir(join(projectsRoot, 'cliente-x'))
    const service = createProjectStatusService({
      repoRoot: isolatedRoot,
      projectsRoot,
      store: {
        async getProject() { return { id: 'p1', slug: 'cliente-x', activeBriefRevisionId: 'brief-1' } },
        async getProjectBrief() { return activeBrief() },
        async listArtifacts() { return [] },
      },
    })

    await expect(service.read('p1')).rejects.toMatchObject({
      code: 'public-contract-mismatch',
      report: {
        schemaVersion: 'project-journey-contract-mismatch-v1',
        readOnly: true,
        mismatches: expect.arrayContaining([
          expect.objectContaining({
            file: 'data/contracts/public-skill-catalog.1.0.0.json',
            field: 'sha256',
          }),
        ]),
      },
    })
  })
})
