import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  createProjectsRootService,
  defaultProjectsRoot,
  ensureProjectsRootDirectory,
  listCandidateProjectFolders,
  marketingStudioConfigPath,
  readProjectsRootPreference,
  resolveEffectiveProjectsRoot,
  shouldPreflightEnsureProjectsRoot,
  writeProjectsRootPreference,
} from './projects-root.js'

describe('projects-root resolution (STORY-23.W3.1)', () => {
  const roots: string[] = []
  afterEach(async () => {
    await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
  })

  async function tempRoot(prefix: string): Promise<string> {
    const root = await mkdtemp(join(tmpdir(), prefix))
    roots.push(root)
    return root
  }

  it('prefers option > env > preference > default', async () => {
    const cohort = await tempRoot('projects-root-cohort-')
    const configPath = marketingStudioConfigPath(cohort)
    await writeProjectsRootPreference(cohort, join(cohort, 'from-pref'), configPath)

    const withOption = await resolveEffectiveProjectsRoot({
      cohortRepoRoot: cohort,
      optionProjectsRoot: join(cohort, 'from-option'),
      env: { PROJECTS_ROOT: join(cohort, 'from-env') },
      configPath,
    })
    expect(withOption.source).toBe('option')
    expect(withOption.absolutePath).toBe(resolve(join(cohort, 'from-option')))

    const withEnv = await resolveEffectiveProjectsRoot({
      cohortRepoRoot: cohort,
      env: { PROJECTS_ROOT: join(cohort, 'from-env') },
      configPath,
    })
    expect(withEnv.source).toBe('env')
    expect(withEnv.absolutePath).toBe(resolve(join(cohort, 'from-env')))

    const withPref = await resolveEffectiveProjectsRoot({
      cohortRepoRoot: cohort,
      env: {},
      configPath,
    })
    expect(withPref.source).toBe('preference')
    expect(withPref.absolutePath).toBe(resolve(join(cohort, 'from-pref')))

    await writeProjectsRootPreference(cohort, null, configPath)
    const withDefault = await resolveEffectiveProjectsRoot({
      cohortRepoRoot: cohort,
      env: {},
      configPath,
    })
    expect(withDefault.source).toBe('default')
    expect(withDefault.absolutePath).toBe(defaultProjectsRoot(cohort))
  })

  it('persists and clears preference in .marketing-studio/config.json', async () => {
    const cohort = await tempRoot('projects-root-pref-')
    const configPath = marketingStudioConfigPath(cohort)
    const saved = await writeProjectsRootPreference(cohort, join(cohort, 'custom-projects'), configPath)
    expect(saved).toBe(resolve(join(cohort, 'custom-projects')))
    expect(await readProjectsRootPreference(cohort, configPath)).toBe(resolve(join(cohort, 'custom-projects')))
    const raw = JSON.parse(await readFile(configPath, 'utf8')) as { schemaVersion: string; projectsRoot: string }
    expect(raw.schemaVersion).toBe('marketing-studio-local-config.v1')
    expect(raw.projectsRoot).toBe(resolve(join(cohort, 'custom-projects')))

    await writeProjectsRootPreference(cohort, null, configPath)
    expect(await readProjectsRootPreference(cohort, configPath)).toBeNull()
  })

  it('lists only real non-dot directories as candidates with absolute paths', async () => {
    const root = await tempRoot('projects-root-list-')
    await mkdir(join(root, 'cliente-a'))
    await mkdir(join(root, 'cliente-b'))
    await mkdir(join(root, '.hidden'))
    await writeFile(join(root, 'README.md'), '# not a folder\n')

    const candidates = await listCandidateProjectFolders(root)
    const canonicalRoot = await realpath(root)
    expect(candidates.map((c) => c.slug)).toEqual(['cliente-a', 'cliente-b'])
    expect(candidates[0]?.path).toBe(join(canonicalRoot, 'cliente-a'))
    expect(candidates.every((c) => c.path.startsWith(canonicalRoot))).toBe(true)
  })

  it('service snapshot exposes scanned absolute path and candidates', async () => {
    const cohort = await tempRoot('projects-root-svc-')
    const projects = join(cohort, 'projetos')
    await mkdir(join(projects, 'pasta-um'), { recursive: true })
    const service = createProjectsRootService({
      cohortRepoRoot: cohort,
      effectiveProjectsRoot: projects,
      effectiveSource: 'default',
    })
    const snapshot = await service.getSnapshot()
    expect(snapshot.absolutePath).toBe(resolve(projects))
    expect(snapshot.exists).toBe(true)
    const expectedCandidate = join(await realpath(projects), 'pasta-um')
    expect(snapshot.candidates).toEqual([
      expect.objectContaining({ slug: 'pasta-um', path: expectedCandidate }),
    ])
  })

  it('setPreference marks restartRequired and does not rebind effective root', async () => {
    const cohort = await tempRoot('projects-root-set-')
    const bound = join(cohort, 'bound')
    await mkdir(bound)
    const service = createProjectsRootService({
      cohortRepoRoot: cohort,
      effectiveProjectsRoot: bound,
      effectiveSource: 'default',
    })
    const next = join(cohort, 'next-root')
    const result = await service.setPreference(next)
    expect(result.restartRequired).toBe(true)
    expect(result.savedPath).toBe(resolve(next))
    expect(result.absolutePath).toBe(resolve(bound))
    expect(await readProjectsRootPreference(cohort)).toBe(resolve(next))
  })

  it('ensureProjectsRootDirectory creates only the requested path (no shadow sibling)', async () => {
    const cohort = await tempRoot('projects-root-ensure-')
    const custom = join(cohort, 'custom-projects')
    await ensureProjectsRootDirectory(custom)
    const defaultPath = defaultProjectsRoot(cohort)
    await expect(readFile(join(defaultPath, '.keep')).catch((e: NodeJS.ErrnoException) => e.code)).resolves.toBe('ENOENT')
    // custom exists and is writable
    await writeFile(join(custom, 'marker.txt'), 'ok')
    expect(await readFile(join(custom, 'marker.txt'), 'utf8')).toBe('ok')
    expect(shouldPreflightEnsureProjectsRoot('env')).toBe(true)
    expect(shouldPreflightEnsureProjectsRoot('preference')).toBe(true)
  })
})
