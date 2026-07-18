import { createHash } from 'node:crypto'
import { lstat, readFile, realpath } from 'node:fs/promises'
import { relative, resolve } from 'node:path'
import type { SupabaseClient } from '@supabase/supabase-js'
import { matchPathToArtifactType } from '../../shared/artifact-glob-match.js'
import {
  PUBLIC_PROJECT_JOURNEY_CONTRACT,
  createProjectJourneySnapshot,
  type ProjectJourneySnapshot,
  type PublicArtifactIndex,
  type PublicProjectBrief,
  type PublicSkillCatalog,
  type PublicSkillUnlockRules,
  matchesArtifactGlob,
} from './status.js'

export interface ProjectStatusArtifact {
  artifactType: string
  path: string
  verification: string
  /**
   * Intake records may describe local source material that is not part of the
   * pinned public journey contract. Keep those records visible in the panel,
   * but do not let them poison the public ArtifactIndex.
   */
  source?: string
}

export interface ProjectStatusProject {
  id: string
  slug: string
  activeBriefRevisionId: string | null
}

export interface ProjectStatusStore {
  getProject(projectId: string): Promise<ProjectStatusProject | undefined>
  getProjectBrief(projectId: string, activeBriefRevisionId: string | null): Promise<PublicProjectBrief | undefined>
  listArtifacts(projectId: string): Promise<ProjectStatusArtifact[]>
}

export interface UnknownArtifactDiagnostic {
  path: string
  declaredType: string
  reason: 'no-glob-match' | 'type-without-patterns' | 'missing-file' | 'empty-path'
  source?: string
}

export interface ProjectStatusResult extends ProjectJourneySnapshot {
  sourceHashes: { projectBrief: string; artifactIndex: string; catalog: string; rules: string }
  /** Non-public / unmatched artifacts reported instead of silent discard (23.W1.2 / audit 2.2). */
  unknownArtifacts: UnknownArtifactDiagnostic[]
}

export interface ProjectStatusService { read(projectId: string): Promise<ProjectStatusResult> }

export interface ProjectStatusMismatchEntry {
  file: string
  field: string
  expected: string
  found: string
}

export interface ProjectStatusMismatchReport {
  schemaVersion: 'project-journey-contract-mismatch-v1'
  summary: string
  readOnly: true
  pinnedRelease: string
  mismatches: ProjectStatusMismatchEntry[]
}

export class ProjectStatusError extends Error {
  readonly code: 'project-not-found' | 'project-brief-not-found' | 'invalid-project-slug' | 'symlink-rejected' | 'public-contract-mismatch' | 'invalid-artifact-index'
  readonly report: ProjectStatusMismatchReport | null

  constructor(code: ProjectStatusError['code'], message: string, report: ProjectStatusMismatchReport | null = null) {
    super(message)
    this.name = 'ProjectStatusError'
    this.code = code
    this.report = report
  }
}

function hash(value: string | Buffer): string { return createHash('sha256').update(value).digest('hex') }

function isConfinedPath(root: string, candidate: string): boolean {
  const confined = relative(root, candidate)
  return confined !== '..' && !confined.startsWith('../') && resolve(root, confined) === candidate
}

function isNonPublicArtifactMetadata(source?: string): boolean {
  return source === 'filesystem' || source === 'skill_run' || source === 'migration'
}

function assertSafeSlug(slug: string): void {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new ProjectStatusError('invalid-project-slug', 'O slug do projeto não é portátil ou confinado.')
  }
}

function contractMismatchReport(mismatches: ProjectStatusMismatchEntry[], summary: string): ProjectStatusMismatchReport {
  return {
    schemaVersion: 'project-journey-contract-mismatch-v1',
    summary,
    readOnly: true,
    pinnedRelease: PUBLIC_PROJECT_JOURNEY_CONTRACT.publicRelease,
    mismatches,
  }
}

async function loadPublicContracts(repoRoot: string): Promise<{ catalog: PublicSkillCatalog; rules: PublicSkillUnlockRules }> {
  const catalogPath = 'data/contracts/public-skill-catalog.1.0.0.json'
  const rulesPath = 'data/contracts/public-skill-unlock-rules.0.1.0.json'
  const [catalogSource, rulesSource] = await Promise.all([
    readFile(resolve(repoRoot, catalogPath)),
    readFile(resolve(repoRoot, rulesPath)),
  ])
  const catalogHash = hash(catalogSource)
  const rulesHash = hash(rulesSource)
  const mismatches: ProjectStatusMismatchEntry[] = []
  if (catalogHash !== PUBLIC_PROJECT_JOURNEY_CONTRACT.catalogSha256) {
    mismatches.push({
      file: catalogPath,
      field: 'sha256',
      expected: PUBLIC_PROJECT_JOURNEY_CONTRACT.catalogSha256,
      found: catalogHash,
    })
  }
  if (rulesHash !== PUBLIC_PROJECT_JOURNEY_CONTRACT.rulesSha256) {
    mismatches.push({
      file: rulesPath,
      field: 'sha256',
      expected: PUBLIC_PROJECT_JOURNEY_CONTRACT.rulesSha256,
      found: rulesHash,
    })
  }
  if (mismatches.length > 0) {
    throw new ProjectStatusError(
      'public-contract-mismatch',
      'Catálogo ou regras divergem da release pública pinada.',
      contractMismatchReport(mismatches, 'Catálogo ou regras divergem da release pública pinada.'),
    )
  }
  const catalog = JSON.parse(catalogSource.toString('utf8')) as PublicSkillCatalog
  const rules = JSON.parse(rulesSource.toString('utf8')) as PublicSkillUnlockRules
  if (catalog.schemaVersion !== PUBLIC_PROJECT_JOURNEY_CONTRACT.catalogVersion
    || rules.schemaVersion !== PUBLIC_PROJECT_JOURNEY_CONTRACT.rulesVersion) {
    const versionMismatches: ProjectStatusMismatchEntry[] = []
    if (catalog.schemaVersion !== PUBLIC_PROJECT_JOURNEY_CONTRACT.catalogVersion) {
      versionMismatches.push({
        file: catalogPath,
        field: 'schemaVersion',
        expected: PUBLIC_PROJECT_JOURNEY_CONTRACT.catalogVersion,
        found: String(catalog.schemaVersion),
      })
    }
    if (rules.schemaVersion !== PUBLIC_PROJECT_JOURNEY_CONTRACT.rulesVersion) {
      versionMismatches.push({
        file: rulesPath,
        field: 'schemaVersion',
        expected: PUBLIC_PROJECT_JOURNEY_CONTRACT.rulesVersion,
        found: String(rules.schemaVersion),
      })
    }
    throw new ProjectStatusError(
      'public-contract-mismatch',
      'Versão pública desconhecida; readiness bloqueado.',
      contractMismatchReport(versionMismatches, 'Versão pública desconhecida; readiness bloqueado.'),
    )
  }
  return { catalog, rules }
}

async function artifactIndexFor(input: {
  projectSlug: string
  projectRoot: string
  artifacts: ProjectStatusArtifact[]
  rules: PublicSkillUnlockRules
}): Promise<{ index: PublicArtifactIndex; unknownArtifacts: UnknownArtifactDiagnostic[] }> {
  const canonicalRoot = await realpath(input.projectRoot).catch(() => null)
  if (!canonicalRoot) throw new ProjectStatusError('invalid-artifact-index', 'A raiz dos artefatos não existe ou não pode ser resolvida.')
  const byPath = new Map<string, PublicArtifactIndex['entries'][number]>()
  const unknownArtifacts: UnknownArtifactDiagnostic[] = []
  for (const artifact of input.artifacts) {
    if (!artifact.artifactType || !artifact.path) {
      if (isNonPublicArtifactMetadata(artifact.source)) {
        unknownArtifacts.push({
          path: artifact.path || '',
          declaredType: artifact.artifactType || '',
          reason: artifact.path ? 'empty-path' : 'empty-path',
          source: artifact.source,
        })
        continue
      }
      throw new ProjectStatusError('invalid-artifact-index', 'Um artefato não possui tipo ou path público.')
    }

    // Prefer path-based recognition against public globs (23.W1.2) so wrong intake types can recover.
    const recognized = matchPathToArtifactType(input.rules.artifactGlobs, artifact.path)
    const artifactType = recognized?.artifactType ?? artifact.artifactType
    const declaredPatterns = input.rules.artifactGlobs[artifactType]
    const patterns = recognized?.patterns
      ?? declaredPatterns?.filter((pattern) => matchesArtifactGlob(artifact.path, pattern))
      ?? []

    const candidate = resolve(canonicalRoot, artifact.path)
    if (!isConfinedPath(canonicalRoot, candidate)) {
      throw new ProjectStatusError('invalid-artifact-index', 'Um artefato escapou da raiz do projeto ou não existe.')
    }
    const canonicalFile = await realpath(candidate).catch(() => null)
    if (!canonicalFile) {
      if (isNonPublicArtifactMetadata(artifact.source)) {
        unknownArtifacts.push({
          path: artifact.path,
          declaredType: artifact.artifactType,
          reason: 'missing-file',
          source: artifact.source,
        })
        continue
      }
      throw new ProjectStatusError('invalid-artifact-index', 'Um artefato escapou da raiz do projeto ou não existe.')
    }
    if (!isConfinedPath(canonicalRoot, canonicalFile)) {
      throw new ProjectStatusError('invalid-artifact-index', 'Um artefato escapou da raiz do projeto ou não existe.')
    }
    const info = await lstat(canonicalFile)
    if (!info.isFile()) throw new ProjectStatusError('invalid-artifact-index', 'Uma entrada do ArtifactIndex não é arquivo regular.')
    if (patterns.length === 0) {
      if (isNonPublicArtifactMetadata(artifact.source)) {
        unknownArtifacts.push({
          path: artifact.path,
          declaredType: artifact.artifactType,
          reason: recognized ? 'type-without-patterns' : 'no-glob-match',
          source: artifact.source,
        })
        continue
      }
      throw new ProjectStatusError('invalid-artifact-index', 'Um artefato não corresponde aos globs da release pública.')
    }
    const bytes = await readFile(canonicalFile)
    const confirmationStatus = artifact.verification === 'confirmed' ? 'confirmed' as const : 'pending_confirmation' as const
    const entry: PublicArtifactIndex['entries'][number] = {
      artifactType,
      path: artifact.path,
      sha256: hash(bytes),
      sizeBytes: bytes.byteLength,
      origin: { kind: 'declared_glob', rule: `artifactGlobs.${artifactType}`, patterns: [...patterns].sort() },
      confirmationStatus,
      satisfiesCriticalRequirement: confirmationStatus === 'confirmed',
    }
    const previous = byPath.get(artifact.path)
    if (previous && previous.artifactType !== artifactType) {
      throw new ProjectStatusError('invalid-artifact-index', 'Um path corresponde a mais de um tipo de artefato.')
    }
    if (!previous || confirmationStatus === 'confirmed') byPath.set(artifact.path, entry)
  }
  const entries = [...byPath.values()].sort((left, right) => left.path.localeCompare(right.path) || left.artifactType.localeCompare(right.artifactType))
  const confirmed = entries.filter((entry) => entry.confirmationStatus === 'confirmed').length
  unknownArtifacts.sort((left, right) => left.path.localeCompare(right.path) || left.declaredType.localeCompare(right.declaredType))
  return {
    index: {
      schemaVersion: 'artifact-index-v1',
      project: { slug: input.projectSlug },
      rules: {
        schemaVersion: '0.1.0',
        confirmationRequiredByDefault: input.rules.artifactIndex.confirmationRequiredByDefault,
      },
      entries,
      summary: { total: entries.length, confirmed, pendingConfirmation: entries.length - confirmed },
    },
    unknownArtifacts,
  }
}

export function createProjectStatusService(input: { store: ProjectStatusStore; projectsRoot: string; repoRoot?: string }): ProjectStatusService {
  return {
    async read(projectId) {
      const project = await input.store.getProject(projectId)
      if (!project) throw new ProjectStatusError('project-not-found', 'Projeto não encontrado.')
      assertSafeSlug(project.slug)
      if (!project.activeBriefRevisionId) {
        throw new ProjectStatusError('project-brief-not-found', 'O projeto ainda não possui commit marker de ProjectBrief.')
      }
      const projectRoot = resolve(input.projectsRoot, project.slug)
      const rootStats = await lstat(projectRoot).catch(() => null)
      if (rootStats?.isSymbolicLink()) throw new ProjectStatusError('symlink-rejected', 'A raiz do projeto não pode ser um symlink.')
      const [contracts, projectBrief, artifacts] = await Promise.all([
        loadPublicContracts(input.repoRoot ?? resolve(input.projectsRoot, '..')),
        input.store.getProjectBrief(project.id, project.activeBriefRevisionId),
        input.store.listArtifacts(project.id),
      ])
      if (!projectBrief) throw new ProjectStatusError('project-brief-not-found', 'O projeto não possui ProjectBrief ativo no contrato v1.')
      const { index: artifactIndex, unknownArtifacts } = await artifactIndexFor({
        projectSlug: project.slug,
        projectRoot,
        artifacts,
        rules: contracts.rules,
      })
      const snapshot = createProjectJourneySnapshot({
        projectSlug: project.slug,
        catalog: contracts.catalog,
        rules: contracts.rules,
        projectBrief,
        artifactIndex,
        contract: PUBLIC_PROJECT_JOURNEY_CONTRACT,
      })
      return {
        ...snapshot,
        unknownArtifacts,
        sourceHashes: {
          projectBrief: hash(JSON.stringify(projectBrief)), artifactIndex: hash(JSON.stringify(artifactIndex)),
          catalog: PUBLIC_PROJECT_JOURNEY_CONTRACT.catalogSha256, rules: PUBLIC_PROJECT_JOURNEY_CONTRACT.rulesSha256,
        },
      }
    },
  }
}

/**
 * Backend-only adapter. O cliente recebido aqui é criado com service_role pelo
 * BFF local e nunca é exportado para o browser; não há mudança de RLS/grants.
 */
export function createSupabaseProjectStatusStore(client: SupabaseClient): ProjectStatusStore {
  return {
    async getProject(projectId) {
      const { data, error } = await client.from('marketing_projects')
        .select('id, slug, active_brief_revision_id').eq('id', projectId).maybeSingle()
      if (error) throw new Error(`Falha ao consultar o projeto para status: ${error.message}`)
      return data ? {
        id: String(data.id), slug: String(data.slug),
        activeBriefRevisionId: data.active_brief_revision_id == null ? null : String(data.active_brief_revision_id),
      } : undefined
    },
    async getProjectBrief(projectId, activeBriefRevisionId) {
      if (!activeBriefRevisionId) return undefined
      let query = client.from('project_brief_revisions')
        .select('schema_version, status, data').eq('project_id', projectId)
      query = query.eq('id', activeBriefRevisionId)
      const { data, error } = await query.maybeSingle()
      if (error) throw new Error(`Falha ao consultar o ProjectBrief para status: ${error.message}`)
      if (!data) return undefined
      return {
        schemaVersion: String(data.schema_version),
        status: String(data.status) as PublicProjectBrief['status'],
        data: data.data as Record<string, unknown>,
      }
    },
    async listArtifacts(projectId) {
      const { data, error } = await client.from('project_artifacts')
        .select('artifact_type, path, verification, source').eq('project_id', projectId)
      if (error) throw new Error(`Falha ao listar artefatos para status: ${error.message}`)
      return (data ?? []).map((row) => ({
        artifactType: String(row.artifact_type), path: String(row.path ?? ''), verification: String(row.verification ?? ''),
        source: String(row.source ?? ''),
      }))
    },
  }
}
