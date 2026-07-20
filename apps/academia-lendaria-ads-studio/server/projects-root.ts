/**
 * STORY-23.W3.1 — configuração e descoberta de projectsRoot.
 *
 * Precedência efetiva:
 *   1) option.projectsRoot (composition / testes)
 *   2) env PROJECTS_ROOT
 *   3) preferência local em `{cohort}/.marketing-studio/config.json`
 *   4) default `<cohort>/projetos`
 *
 * A preferência local é persistida no disco do monorepo do operador (não multi-tenant).
 * Mutar a preferência exige restart do BFF/launcher para reancorar serviços.
 */
import { access, constants as fsConstants, mkdir, readdir, readFile, realpath, writeFile } from 'node:fs/promises'
import { dirname, isAbsolute, join, resolve, sep } from 'node:path'

export const MARKETING_STUDIO_CONFIG_SCHEMA = 'marketing-studio-local-config.v1' as const
export const MARKETING_STUDIO_CONFIG_DIR = '.marketing-studio' as const
export const MARKETING_STUDIO_CONFIG_FILE = 'config.json' as const

export type ProjectsRootSource = 'option' | 'env' | 'preference' | 'default'

export interface MarketingStudioLocalConfig {
  schemaVersion: typeof MARKETING_STUDIO_CONFIG_SCHEMA
  projectsRoot?: string
}

export interface ResolvedProjectsRoot {
  projectsRoot: string
  absolutePath: string
  source: ProjectsRootSource
  configPath: string
  preferencePath: string | null
  cohortRepoRoot: string
}

export interface ProjectsRootCandidate {
  slug: string
  /** Absolute path to the candidate folder. */
  path: string
  /** Display-friendly relative label under projectsRoot when possible. */
  label: string
}

export interface ProjectsRootSnapshot extends ResolvedProjectsRoot {
  exists: boolean
  writable: boolean
  candidates: ProjectsRootCandidate[]
  restartRequired: boolean
}

export class ProjectsRootError extends Error {
  readonly code: 'invalid-path' | 'not-writable' | 'not-a-directory' | 'persist-failed'

  constructor(code: ProjectsRootError['code'], message: string) {
    super(message)
    this.name = 'ProjectsRootError'
    this.code = code
  }
}

export function marketingStudioConfigPath(cohortRepoRoot: string): string {
  return resolve(cohortRepoRoot, MARKETING_STUDIO_CONFIG_DIR, MARKETING_STUDIO_CONFIG_FILE)
}

export function defaultProjectsRoot(cohortRepoRoot: string): string {
  return resolve(cohortRepoRoot, 'projetos')
}

export async function readProjectsRootPreference(
  cohortRepoRoot: string,
  configPath = marketingStudioConfigPath(cohortRepoRoot),
): Promise<string | null> {
  try {
    const raw = await readFile(configPath, 'utf8')
    const parsed = JSON.parse(raw) as Partial<MarketingStudioLocalConfig>
    if (parsed.schemaVersion !== MARKETING_STUDIO_CONFIG_SCHEMA) return null
    const value = typeof parsed.projectsRoot === 'string' ? parsed.projectsRoot.trim() : ''
    return value || null
  } catch {
    return null
  }
}

export async function writeProjectsRootPreference(
  cohortRepoRoot: string,
  projectsRoot: string | null,
  configPath = marketingStudioConfigPath(cohortRepoRoot),
): Promise<string | null> {
  await mkdir(dirname(configPath), { recursive: true })
  let existing: MarketingStudioLocalConfig = { schemaVersion: MARKETING_STUDIO_CONFIG_SCHEMA }
  try {
    const raw = await readFile(configPath, 'utf8')
    const parsed = JSON.parse(raw) as Partial<MarketingStudioLocalConfig>
    if (parsed.schemaVersion === MARKETING_STUDIO_CONFIG_SCHEMA) {
      existing = { schemaVersion: MARKETING_STUDIO_CONFIG_SCHEMA, ...parsed }
    }
  } catch {
    // first write
  }

  if (projectsRoot === null || projectsRoot.trim() === '') {
    delete existing.projectsRoot
  } else {
    const absolute = resolveProjectsRootPath(projectsRoot.trim())
    existing.projectsRoot = absolute
  }

  try {
    await writeFile(configPath, `${JSON.stringify(existing, null, 2)}\n`, 'utf8')
  } catch (error) {
    throw new ProjectsRootError(
      'persist-failed',
      error instanceof Error ? error.message : 'Não foi possível gravar a preferência de projectsRoot.',
    )
  }

  return existing.projectsRoot ?? null
}

function resolveProjectsRootPath(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) {
    throw new ProjectsRootError('invalid-path', 'Caminho de projectsRoot vazio.')
  }
  // Prefer absolute; relative paths resolve from process cwd (operator intent).
  return isAbsolute(trimmed) ? resolve(trimmed) : resolve(process.cwd(), trimmed)
}

export async function resolveEffectiveProjectsRoot(input: {
  cohortRepoRoot: string
  optionProjectsRoot?: string | null
  env?: NodeJS.ProcessEnv
  configPath?: string
}): Promise<ResolvedProjectsRoot> {
  const cohortRepoRoot = resolve(input.cohortRepoRoot)
  const env = input.env ?? process.env
  const configPath = input.configPath ?? marketingStudioConfigPath(cohortRepoRoot)
  const option = String(input.optionProjectsRoot ?? '').trim()
  if (option) {
    const absolute = resolveProjectsRootPath(option)
    return {
      projectsRoot: absolute,
      absolutePath: absolute,
      source: 'option',
      configPath,
      preferencePath: null,
      cohortRepoRoot,
    }
  }

  const fromEnv = String(env.PROJECTS_ROOT ?? '').trim()
  if (fromEnv) {
    const absolute = resolveProjectsRootPath(fromEnv)
    return {
      projectsRoot: absolute,
      absolutePath: absolute,
      source: 'env',
      configPath,
      preferencePath: null,
      cohortRepoRoot,
    }
  }

  const preference = await readProjectsRootPreference(cohortRepoRoot, configPath)
  if (preference) {
    const absolute = resolveProjectsRootPath(preference)
    return {
      projectsRoot: absolute,
      absolutePath: absolute,
      source: 'preference',
      configPath,
      preferencePath: absolute,
      cohortRepoRoot,
    }
  }

  const absolute = defaultProjectsRoot(cohortRepoRoot)
  return {
    projectsRoot: absolute,
    absolutePath: absolute,
    source: 'default',
    configPath,
    preferencePath: null,
    cohortRepoRoot,
  }
}

/**
 * Preflight may mkdir only the *effective* projects root.
 * Never mkdir the default cohort/projetos when env/preference points elsewhere (no shadow folder).
 */
export function shouldPreflightEnsureProjectsRoot(source: ProjectsRootSource): boolean {
  return source === 'env' || source === 'preference' || source === 'option' || source === 'default'
}

export async function ensureProjectsRootDirectory(projectsRoot: string): Promise<void> {
  const absolute = resolve(projectsRoot)
  await mkdir(absolute, { recursive: true })
  await access(absolute, fsConstants.R_OK | fsConstants.W_OK)
}

export async function listCandidateProjectFolders(projectsRoot: string): Promise<ProjectsRootCandidate[]> {
  const root = await realpath(projectsRoot).catch(() => resolve(projectsRoot))
  const entries = await readdir(root, { withFileTypes: true }).catch(() => [])
  return entries
    .filter((entry) => entry.isDirectory() && !entry.isSymbolicLink() && !entry.name.startsWith('.'))
    .map((entry) => {
      const absolute = join(root, entry.name)
      return {
        slug: entry.name,
        path: absolute,
        label: entry.name,
      }
    })
    .sort((left, right) => left.slug.localeCompare(right.slug))
}

export async function inspectProjectsRoot(resolved: ResolvedProjectsRoot): Promise<ProjectsRootSnapshot> {
  const absolute = resolved.absolutePath
  let exists = false
  let writable = false
  try {
    await access(absolute, fsConstants.F_OK)
    exists = true
    await access(absolute, fsConstants.R_OK | fsConstants.W_OK)
    writable = true
  } catch {
    // leave flags false
  }

  const candidates = exists ? await listCandidateProjectFolders(absolute) : []
  return {
    ...resolved,
    exists,
    writable,
    candidates,
    // Preference/env already bound at composition; changing preference needs restart.
    restartRequired: false,
  }
}

export function createProjectsRootService(input: {
  cohortRepoRoot: string
  /** Effective root bound at composition (option/env/preference/default). */
  effectiveProjectsRoot: string
  effectiveSource: ProjectsRootSource
  configPath?: string
}) {
  const cohortRepoRoot = resolve(input.cohortRepoRoot)
  const configPath = input.configPath ?? marketingStudioConfigPath(cohortRepoRoot)
  const bound: ResolvedProjectsRoot = {
    projectsRoot: resolve(input.effectiveProjectsRoot),
    absolutePath: resolve(input.effectiveProjectsRoot),
    source: input.effectiveSource,
    configPath,
    preferencePath: input.effectiveSource === 'preference' ? resolve(input.effectiveProjectsRoot) : null,
    cohortRepoRoot,
  }

  return {
    async getSnapshot(): Promise<ProjectsRootSnapshot> {
      return inspectProjectsRoot(bound)
    },

    async listCandidates(): Promise<ProjectsRootSnapshot> {
      return inspectProjectsRoot(bound)
    },

    async setPreference(projectsRoot: string | null): Promise<ProjectsRootSnapshot & { savedPath: string | null; restartRequired: true }> {
      let absolute: string | null = null
      if (projectsRoot !== null && String(projectsRoot).trim() !== '') {
        absolute = resolveProjectsRootPath(String(projectsRoot))
        // Validate path shape; do not require existence yet (operator may create later).
        if (absolute.includes(`..${sep}`) && !isAbsolute(String(projectsRoot).trim())) {
          // resolve already collapses ..; keep absolute validation only.
        }
        // Reject empty after resolve
        if (!absolute || absolute === sep) {
          throw new ProjectsRootError('invalid-path', 'Caminho de projectsRoot inválido.')
        }
      }
      const saved = await writeProjectsRootPreference(cohortRepoRoot, absolute, configPath)
      const snapshot = await inspectProjectsRoot(bound)
      return {
        ...snapshot,
        savedPath: saved,
        preferencePath: saved,
        restartRequired: true,
      }
    },
  }
}

export type ProjectsRootService = ReturnType<typeof createProjectsRootService>
