import { createHash } from 'node:crypto'
import { lstat, readFile, readdir, realpath } from 'node:fs/promises'
import { basename, extname, join, normalize, relative, resolve, sep } from 'node:path'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  UNKNOWN_ARTIFACT_TYPE,
  matchPathToArtifactType,
  type ArtifactGlobMap,
} from '../shared/artifact-glob-match.js'
import { redactEvidence, type EvidencePrivacyMetadata } from './evidence-privacy.js'

export const PROJECT_INTAKE_MANIFEST_VERSION = 'filesystem-project-intake.v1' as const
export const PROJECT_INTAKE_ALLOWLIST_VERSION = 'filesystem-project-intake-allowlist.v1' as const
export const PROJECT_INTAKE_ALLOWLIST = [
  '**/*.md',
  '**/*.markdown',
  '**/*.html',
  '**/*.json',
  '**/*.yaml',
  '**/*.yml',
  '**/*.txt',
  '**/*.csv',
  '**/*.pdf',
  '**/*.png',
  '**/*.jpg',
  '**/*.jpeg',
  '**/*.webp',
  '**/*.svg',
] as const

const ALLOWED_EXTENSIONS = new Set([
  '.md',
  '.markdown',
  '.html',
  '.json',
  '.yaml',
  '.yml',
  '.txt',
  '.csv',
  '.pdf',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.svg',
])

const FORBIDDEN_DIRECTORY_NAMES = new Set(['.git', '.svn', '.hg', 'node_modules', 'dist', 'build'])
const FORBIDDEN_FILE_NAMES = [
  /^\.env(?:\..+)?$/i,
  /^id_(?:rsa|ecdsa|ed25519)$/i,
  /^known_hosts$/i,
  /^authorized_keys$/i,
  /^credentials(?:\..+)?$/i,
  /^service-account(?:\..+)?$/i,
]

const SECRET_PATTERNS = [
  /(?:OPENAI_API_KEY|CODEX_API_KEY|SUPABASE_SERVICE_ROLE_KEY|SUPABASE_DB_URL|LOCAL_SKILL_RUNNER_TOKEN|META_ACCESS_TOKEN|META_SYSTEM_USER_TOKEN|APIFY_API_TOKEN)\s*[:=]/i,
  /sb_(?:secret|publishable)_[A-Za-z0-9_-]{20,}/,
  /(?:EAAB|EAAJ|EAAG)[A-Za-z0-9]{20,}/,
  /apify_api_[A-Za-z0-9_-]{20,}/i,
  /ghp_[A-Za-z0-9]{20,}/,
  /sk-[A-Za-z0-9]{20,}/,
  /AKIA[0-9A-Z]{16}/,
  /-----BEGIN (?:RSA|EC|OPENSSH|DSA|PGP )?PRIVATE KEY-----/,
]

export type IntakeFormat = 'markdown' | 'html' | 'json' | 'yaml' | 'csv' | 'pdf' | 'image' | 'other'
export type IntakeConflict = 'new' | 'unchanged' | 'conflict'

export interface ProjectIntakeSource {
  slug: string
  root: string
}

export interface ProjectIntakeProject {
  id: string
  workspaceId: string
  slug: string
  name: string
  /** Pasta sob projectsRoot vinculada (pode diferir do slug do projeto). STORY-23.W3.3 */
  sourceFolderSlug?: string | null
  sourceFolderBoundAt?: string | null
}

/** Binding pasta↔projeto persistido (audit 1.8). */
export interface ProjectIntakeBinding {
  projectId: string
  projectSlug: string
  sourceFolderSlug: string | null
  sourcePath: string | null
  boundAt: string | null
}

/** Resultado de re-scan on-demand na pasta bound (audit 1.5 — sem watcher). */
export interface ProjectIntakeRescanResult {
  projectId: string
  projectSlug: string
  binding: ProjectIntakeBinding
  preview: ProjectIntakePreview
  summary: {
    newCount: number
    changedCount: number
    unchangedCount: number
    skippedCount: number
  }
  privacy: EvidencePrivacyMetadata
}

export interface ProjectIntakeArtifactRecord {
  id: string
  projectId: string
  path: string
  artifactType: string
  format: IntakeFormat
  hash: string | null
  source: string
  updatedAt: string
}

export interface ProjectIntakePreviewFile {
  path: string
  artifactType: string
  format: IntakeFormat
  hash: string
  sizeBytes: number
  conflict: IntakeConflict
  existingHash: string | null
  /** true when path did not match any artifactGlobs entry */
  unknown: boolean
}

export interface ProjectIntakeUnknownArtifact {
  path: string
  reason: 'no-glob-match'
}

/** Soft-skip reasons for files that do not abort the whole folder preview (23.W3.2 / audit 1.7). */
export type ProjectIntakeSkipReason = 'allowlist-violation' | 'symlink-rejected' | 'secret-rejected'

export interface ProjectIntakeSkippedFile {
  path: string
  reason: ProjectIntakeSkipReason
  message: string
}

export interface ProjectIntakeManifest {
  schemaVersion: typeof PROJECT_INTAKE_MANIFEST_VERSION
  allowlistVersion: typeof PROJECT_INTAKE_ALLOWLIST_VERSION
  root: 'projetos'
  sourceSlug: string
  sourcePath: string
  hash: string
  generatedAt: string
  fileCount: number
  allowlist: readonly string[]
  entries: Array<{
    path: string
    artifactType: string
    format: IntakeFormat
    hash: string
    sizeBytes: number
  }>
}

export interface ProjectIntakePreview {
  projectId: string
  projectSlug: string
  manifest: ProjectIntakeManifest
  files: ProjectIntakePreviewFile[]
  conflicts: Array<{ path: string; existingHash: string; incomingHash: string }>
  /** Paths that did not match public/artifact globs — reported instead of silent invent (23.W1.2). */
  unknownArtifacts: ProjectIntakeUnknownArtifact[]
  /** Soft-skipped files (docx/symlink/secret/etc.) — preview of valid files continues (23.W3.2). */
  skipped: ProjectIntakeSkippedFile[]
  privacy: EvidencePrivacyMetadata
}

export interface ProjectIntakeConfirmation {
  projectId: string
  projectSlug: string
  manifestHash: string
  sourcePath: string
  /** Binding pasta↔projeto gravado no confirm (STORY-23.W3.3). */
  binding: ProjectIntakeBinding
  imported: number
  unchanged: number
  files: Array<{
    path: string
    artifactId: string
    hash: string
    outcome: 'imported' | 'updated' | 'unchanged'
  }>
  privacy: EvidencePrivacyMetadata
}

export interface ProjectIntakeStore {
  getProject(projectId: string): Promise<ProjectIntakeProject | undefined>
  listArtifacts(projectId: string): Promise<ProjectIntakeArtifactRecord[]>
  saveArtifact(input: {
    id?: string
    workspaceId: string
    projectId: string
    artifactType: string
    title: string
    path: string
    format: IntakeFormat
    hash: string
  }): Promise<ProjectIntakeArtifactRecord>
  /** Persiste vínculo pasta↔projeto. Opcional em fakes de teste sem binding. */
  bindSourceFolder?(projectId: string, sourceFolderSlug: string): Promise<ProjectIntakeProject>
}

export interface ProjectIntakeService {
  listSources(): Promise<ProjectIntakeSource[]>
  preview(input: { projectId: string; sourceSlug: string }): Promise<ProjectIntakePreview>
  confirm(input: { projectId: string; sourceSlug: string; expectedManifestHash: string }): Promise<ProjectIntakeConfirmation>
  /** Lê o binding persistido (path/slug) do projeto. */
  getBinding(projectId: string): Promise<ProjectIntakeBinding>
  /** Vincula pasta sem importar arquivos (re-bind explícito). */
  bind(input: { projectId: string; sourceSlug: string }): Promise<ProjectIntakeBinding>
  /**
   * Re-scan on-demand da pasta bound: detecta new/changed/unchanged
   * sem re-selecionar pasta e sem watcher (STORY-23.W3.3 / audit 1.5).
   */
  rescan(input: { projectId: string }): Promise<ProjectIntakeRescanResult>
}

export type ProjectIntakeErrorCode =
  | 'project-not-found'
  | 'source-not-found'
  | 'path-traversal'
  | 'symlink-rejected'
  | 'secret-rejected'
  | 'allowlist-violation'
  | 'manifest-stale'
  | 'persist-failed'
  | 'binding-missing'

export class ProjectIntakeError extends Error {
  readonly code: ProjectIntakeErrorCode

  constructor(code: ProjectIntakeErrorCode, message: string) {
    super(message)
    this.name = 'ProjectIntakeError'
    this.code = code
  }
}

function sha256(content: Buffer | string): string {
  return createHash('sha256').update(content).digest('hex')
}

function toPosixPath(value: string): string {
  return value.split(sep).join('/')
}

function normalizeRelativePath(value: string): string {
  const normalized = toPosixPath(normalize(value)).replace(/^\/+/, '')
  if (!normalized || normalized === '.' || normalized.startsWith('../') || normalized.includes('/../')) {
    throw new ProjectIntakeError('path-traversal', `Path inválido fora da raiz permitida: ${value}`)
  }
  return normalized
}

function ensureSourceSlug(value: string): string {
  const trimmed = value.trim()
  if (!trimmed || trimmed.includes('/') || trimmed.includes('\\') || trimmed === '.' || trimmed === '..' || trimmed.includes('..')) {
    throw new ProjectIntakeError('path-traversal', `Diretório de origem inválido: ${value}`)
  }
  return trimmed
}

function classifyFormat(path: string): IntakeFormat {
  const extension = extname(path).toLowerCase()
  if (extension === '.md' || extension === '.markdown' || extension === '.txt') return 'markdown'
  if (extension === '.html') return 'html'
  if (extension === '.json') return 'json'
  if (extension === '.yaml' || extension === '.yml') return 'yaml'
  if (extension === '.csv') return 'csv'
  if (extension === '.pdf') return 'pdf'
  if (['.png', '.jpg', '.jpeg', '.webp', '.svg'].includes(extension)) return 'image'
  return 'other'
}

/**
 * Resolve canonical artifactType from path via shared glob matching.
 * Unmatched paths become `unknown` (never invent camelCase types — audit 2.1).
 */
export function deriveArtifactType(path: string, globs: ArtifactGlobMap = {}): string {
  return matchPathToArtifactType(globs, path)?.artifactType ?? UNKNOWN_ARTIFACT_TYPE
}

async function loadArtifactGlobs(repoRoot: string): Promise<ArtifactGlobMap> {
  const rulesPath = resolve(repoRoot, 'data/contracts/public-skill-unlock-rules.0.1.0.json')
  const raw = await readFile(rulesPath, 'utf8')
  const parsed = JSON.parse(raw) as { artifactGlobs?: Record<string, string[]> }
  if (!parsed.artifactGlobs || typeof parsed.artifactGlobs !== 'object') {
    return {}
  }
  return parsed.artifactGlobs
}

function titleFromPath(path: string): string {
  return basename(path).replace(/\.[^./]+$/, '')
}

function isAllowlisted(path: string): boolean {
  const extension = extname(path).toLowerCase()
  if (!ALLOWED_EXTENSIONS.has(extension)) return false
  return path.split('/').every((segment) => segment.length > 0 && !segment.startsWith('.'))
}

function looksLikeKnownSecret(path: string, content: Buffer): boolean {
  const fileName = basename(path)
  if (FORBIDDEN_FILE_NAMES.some((pattern) => pattern.test(fileName))) return true
  if (content.includes(0)) return false
  const sample = content.subarray(0, 16_384).toString('utf8')
  return SECRET_PATTERNS.some((pattern) => pattern.test(sample))
}

function pickNewestByPath(artifacts: ProjectIntakeArtifactRecord[]): Map<string, ProjectIntakeArtifactRecord> {
  const byPath = new Map<string, ProjectIntakeArtifactRecord>()
  for (const artifact of artifacts) {
    const current = byPath.get(artifact.path)
    if (!current || Date.parse(current.updatedAt) < Date.parse(artifact.updatedAt)) {
      byPath.set(artifact.path, artifact)
    }
  }
  return byPath
}

async function resolveConfinedPath(root: string, relativePath: string): Promise<string> {
  const expected = resolve(root, relativePath)
  const stats = await lstat(expected).catch(() => null)
  if (!stats) {
    throw new ProjectIntakeError('source-not-found', `Diretório não encontrado em projetos/: ${relativePath}`)
  }
  if (stats.isSymbolicLink()) {
    throw new ProjectIntakeError('symlink-rejected', `Symlink não permitido no intake: ${relativePath}`)
  }
  const real = await realpath(expected)
  const escaped = relative(root, real)
  if (escaped === '..' || escaped.startsWith(`..${sep}`) || escaped.includes(`${sep}..${sep}`)) {
    throw new ProjectIntakeError('path-traversal', `Path fora de projetos/: ${relativePath}`)
  }
  return real
}

function pushSkipped(
  skipped: ProjectIntakeSkippedFile[],
  path: string,
  reason: ProjectIntakeSkipReason,
  message: string,
): void {
  skipped.push({ path, reason, message })
}

/**
 * Walks the source tree collecting allowlisted files.
 * Soft-skips invalid items (allowlist/symlink/secret) so a mixed folder still
 * yields a preview of the valid files (STORY-23.W3.2 / audit 1.7).
 */
async function collectFiles(
  root: string,
  current: string,
  output: ProjectIntakeManifest['entries'],
  skipped: ProjectIntakeSkippedFile[],
  globs: ArtifactGlobMap,
): Promise<void> {
  const entries = await readdir(current, { withFileTypes: true })
  for (const entry of entries.sort((left, right) => left.name.localeCompare(right.name))) {
    const absolutePath = join(current, entry.name)
    const relativePath = normalizeRelativePath(toPosixPath(relative(root, absolutePath)))
    if (entry.isSymbolicLink()) {
      pushSkipped(
        skipped,
        relativePath,
        'symlink-rejected',
        `Symlink ignorado no intake: ${relativePath}`,
      )
      continue
    }
    if (entry.isDirectory()) {
      if (entry.name.startsWith('.') || FORBIDDEN_DIRECTORY_NAMES.has(entry.name)) {
        continue
      }
      await collectFiles(root, absolutePath, output, skipped, globs)
      continue
    }
    if (!entry.isFile()) continue
    if (FORBIDDEN_FILE_NAMES.some((pattern) => pattern.test(basename(relativePath)))) {
      pushSkipped(
        skipped,
        relativePath,
        'secret-rejected',
        `Arquivo rejeitado por conter segredo conhecido: ${relativePath}`,
      )
      continue
    }
    if (!isAllowlisted(relativePath)) {
      pushSkipped(
        skipped,
        relativePath,
        'allowlist-violation',
        `Arquivo fora da allowlist: ${relativePath}`,
      )
      continue
    }
    const content = await readFile(absolutePath)
    if (looksLikeKnownSecret(relativePath, content)) {
      pushSkipped(
        skipped,
        relativePath,
        'secret-rejected',
        `Arquivo rejeitado por conter segredo conhecido: ${relativePath}`,
      )
      continue
    }
    const safePath = redactEvidence(relativePath, { category: 'input' }).value
    output.push({
      path: safePath,
      artifactType: deriveArtifactType(safePath, globs),
      format: classifyFormat(relativePath),
      hash: sha256(content),
      sizeBytes: content.byteLength,
    })
  }
}

function toBinding(project: ProjectIntakeProject): ProjectIntakeBinding {
  const sourceFolderSlug = project.sourceFolderSlug?.trim() || null
  return {
    projectId: project.id,
    projectSlug: project.slug,
    sourceFolderSlug,
    sourcePath: sourceFolderSlug ? `projetos/${sourceFolderSlug}` : null,
    boundAt: project.sourceFolderBoundAt ?? null,
  }
}

export function createProjectIntakeService({
  store,
  projectsRoot,
  artifactGlobs,
  repoRoot,
}: {
  store: ProjectIntakeStore
  projectsRoot: string
  /** Optional override (tests). Defaults to public unlock-rules artifactGlobs. */
  artifactGlobs?: ArtifactGlobMap
  repoRoot?: string
}): ProjectIntakeService {
  async function resolveGlobs(): Promise<ArtifactGlobMap> {
    if (artifactGlobs) return artifactGlobs
    const root = repoRoot ?? resolve(projectsRoot, '..')
    return loadArtifactGlobs(root).catch(() => ({}))
  }

  async function persistBinding(projectId: string, sourceSlug: string): Promise<ProjectIntakeProject> {
    const slug = ensureSourceSlug(sourceSlug)
    if (!store.bindSourceFolder) {
      // Test fakes may omit persistence; still return a projected binding.
      const project = await store.getProject(projectId)
      if (!project) throw new ProjectIntakeError('project-not-found', `Projeto ${projectId} não encontrado.`)
      return {
        ...project,
        sourceFolderSlug: slug,
        sourceFolderBoundAt: new Date().toISOString(),
      }
    }
    try {
      return await store.bindSourceFolder(projectId, slug)
    } catch (error) {
      throw new ProjectIntakeError(
        'persist-failed',
        error instanceof Error ? error.message : 'Falha ao gravar o vínculo pasta↔projeto.',
      )
    }
  }

  async function readPreview(input: { projectId: string; sourceSlug: string }): Promise<ProjectIntakePreview> {
    const project = await store.getProject(input.projectId)
    if (!project) throw new ProjectIntakeError('project-not-found', `Projeto ${input.projectId} não encontrado.`)

    const globs = await resolveGlobs()
    const root = await realpath(projectsRoot).catch(() => resolve(projectsRoot))
    const sourceSlug = ensureSourceSlug(input.sourceSlug)
    const sourceDirectory = await resolveConfinedPath(root, sourceSlug)
    const manifestEntries: ProjectIntakeManifest['entries'] = []
    const skipped: ProjectIntakeSkippedFile[] = []
    await collectFiles(sourceDirectory, sourceDirectory, manifestEntries, skipped, globs)
    manifestEntries.sort((left, right) => left.path.localeCompare(right.path))
    skipped.sort((left, right) => left.path.localeCompare(right.path))

    const artifacts = await store.listArtifacts(project.id)
    const artifactsByPath = pickNewestByPath(artifacts)
    const files = manifestEntries.map<ProjectIntakePreviewFile>((entry) => {
      const existing = artifactsByPath.get(entry.path)
      const existingHash = existing?.hash ?? null
      const conflict: IntakeConflict =
        existingHash === null ? 'new' : existingHash === entry.hash ? 'unchanged' : 'conflict'
      const unknown = entry.artifactType === UNKNOWN_ARTIFACT_TYPE
      return { ...entry, conflict, existingHash, unknown }
    })
    const conflicts = files
      .filter((file) => file.conflict === 'conflict' && file.existingHash)
      .map((file) => ({ path: file.path, existingHash: file.existingHash!, incomingHash: file.hash }))
    const unknownArtifacts: ProjectIntakeUnknownArtifact[] = files
      .filter((file) => file.unknown)
      .map((file) => ({ path: file.path, reason: 'no-glob-match' as const }))

    const manifest = {
      schemaVersion: PROJECT_INTAKE_MANIFEST_VERSION,
      allowlistVersion: PROJECT_INTAKE_ALLOWLIST_VERSION,
      root: 'projetos' as const,
      sourceSlug,
      sourcePath: `projetos/${sourceSlug}`,
      generatedAt: new Date().toISOString(),
      fileCount: manifestEntries.length,
      allowlist: PROJECT_INTAKE_ALLOWLIST,
      entries: manifestEntries,
      hash: sha256(
        JSON.stringify({
          projectId: project.id,
          sourceSlug,
          entries: files.map((file) => ({
            path: file.path,
            artifactType: file.artifactType,
            format: file.format,
            hash: file.hash,
          })),
          skipped: skipped.map((item) => ({ path: item.path, reason: item.reason })),
        }),
      ),
    } satisfies ProjectIntakeManifest

    const privacy = redactEvidence({
      projectId: project.id,
      projectSlug: project.slug,
      manifest,
      files,
      conflicts,
      unknownArtifacts,
      skipped,
    }, { category: 'input' })
    return { ...privacy.value, privacy: privacy.metadata }
  }

  return {
    async listSources() {
      const root = await realpath(projectsRoot).catch(() => null)
      if (!root) return []
      const entries = await readdir(root, { withFileTypes: true }).catch(() => [])
      const sources = entries
        .filter((entry) => entry.isDirectory() && !entry.isSymbolicLink() && !entry.name.startsWith('.'))
        .map((entry) => ({ slug: entry.name, root: `projetos/${entry.name}` }))
        .sort((left, right) => left.slug.localeCompare(right.slug))
      return redactEvidence(sources, { category: 'input' }).value
    },

    preview: readPreview,

    async getBinding(projectId) {
      const project = await store.getProject(projectId)
      if (!project) throw new ProjectIntakeError('project-not-found', `Projeto ${projectId} não encontrado.`)
      return toBinding(project)
    },

    async bind(input) {
      const project = await store.getProject(input.projectId)
      if (!project) throw new ProjectIntakeError('project-not-found', `Projeto ${input.projectId} não encontrado.`)
      const sourceSlug = ensureSourceSlug(input.sourceSlug)
      // Validate folder exists before binding.
      const root = await realpath(projectsRoot).catch(() => resolve(projectsRoot))
      await resolveConfinedPath(root, sourceSlug)
      const bound = await persistBinding(project.id, sourceSlug)
      return toBinding(bound)
    },

    async rescan(input) {
      const project = await store.getProject(input.projectId)
      if (!project) throw new ProjectIntakeError('project-not-found', `Projeto ${input.projectId} não encontrado.`)
      const sourceFolderSlug = project.sourceFolderSlug?.trim() || null
      if (!sourceFolderSlug) {
        throw new ProjectIntakeError(
          'binding-missing',
          'Este projeto ainda não tem pasta vinculada. Faça o intake inicial ou vincule uma pasta antes de verificar novos materiais.',
        )
      }
      const preview = await readPreview({ projectId: project.id, sourceSlug: sourceFolderSlug })
      const summary = {
        newCount: preview.files.filter((file) => file.conflict === 'new').length,
        changedCount: preview.files.filter((file) => file.conflict === 'conflict').length,
        unchangedCount: preview.files.filter((file) => file.conflict === 'unchanged').length,
        skippedCount: preview.skipped?.length ?? 0,
      }
      const binding = toBinding({
        ...project,
        sourceFolderSlug,
        sourceFolderBoundAt: project.sourceFolderBoundAt ?? null,
      })
      const privacy = redactEvidence({
        projectId: project.id,
        projectSlug: project.slug,
        binding,
        preview,
        summary,
      }, { category: 'input' })
      return {
        projectId: privacy.value.projectId,
        projectSlug: privacy.value.projectSlug,
        binding: privacy.value.binding,
        preview: privacy.value.preview,
        summary: privacy.value.summary,
        privacy: privacy.metadata,
      }
    },

    async confirm(input) {
      const preview = await readPreview(input)
      if (preview.manifest.hash !== input.expectedManifestHash) {
        throw new ProjectIntakeError('manifest-stale', 'O preview mudou antes da confirmação humana. Gere um novo preview.')
      }
      const project = await store.getProject(input.projectId)
      if (!project) throw new ProjectIntakeError('project-not-found', `Projeto ${input.projectId} não encontrado.`)

      const existingArtifacts = pickNewestByPath(await store.listArtifacts(project.id))
      const results: ProjectIntakeConfirmation['files'] = []
      let imported = 0
      let unchanged = 0

      for (const file of preview.files) {
        const existing = existingArtifacts.get(file.path)
        if (existing?.hash === file.hash) {
          unchanged += 1
          results.push({ path: file.path, artifactId: existing.id, hash: file.hash, outcome: 'unchanged' })
          continue
        }
        const persisted = await store.saveArtifact({
          id: existing?.id,
          workspaceId: project.workspaceId,
          projectId: project.id,
          artifactType: file.artifactType,
          title: titleFromPath(file.path),
          path: file.path,
          format: file.format,
          hash: file.hash,
        }).catch((error) => {
          throw new ProjectIntakeError('persist-failed', error instanceof Error ? error.message : 'Falha ao persistir o intake.')
        })
        imported += 1
        results.push({
          path: file.path,
          artifactId: persisted.id,
          hash: file.hash,
          outcome: existing ? 'updated' : 'imported',
        })
      }

      // Persist folder↔project binding on successful confirm (audit 1.8).
      const boundProject = await persistBinding(project.id, input.sourceSlug)
      const binding = toBinding(boundProject)

      const privacy = redactEvidence({
        projectId: project.id,
        projectSlug: project.slug,
        manifestHash: preview.manifest.hash,
        sourcePath: preview.manifest.sourcePath,
        binding,
        imported,
        unchanged,
        files: results,
      }, { category: 'input' })
      return { ...privacy.value, privacy: privacy.metadata }
    },
  }
}

export function createSupabaseProjectIntakeStore(client: SupabaseClient): ProjectIntakeStore {
  return {
    async getProject(projectId) {
      const { data, error } = await client
        .from('marketing_projects')
        .select('id, workspace_id, slug, name, source_folder_slug, source_folder_bound_at')
        .eq('id', projectId)
        .maybeSingle()
      if (error) throw new Error(`Falha ao consultar o projeto do intake: ${error.message}`)
      if (!data) return undefined
      return {
        id: data.id as string,
        workspaceId: data.workspace_id as string,
        slug: data.slug as string,
        name: data.name as string,
        sourceFolderSlug: (data.source_folder_slug as string | null | undefined) ?? null,
        sourceFolderBoundAt: (data.source_folder_bound_at as string | null | undefined) ?? null,
      }
    },

    async bindSourceFolder(projectId, sourceFolderSlug) {
      const boundAt = new Date().toISOString()
      const { data, error } = await client
        .from('marketing_projects')
        .update({
          source_folder_slug: sourceFolderSlug,
          source_folder_bound_at: boundAt,
          updated_at: boundAt,
        })
        .eq('id', projectId)
        .select('id, workspace_id, slug, name, source_folder_slug, source_folder_bound_at')
        .single()
      if (error) throw new Error(`Falha ao gravar vínculo pasta↔projeto: ${error.message}`)
      return {
        id: data.id as string,
        workspaceId: data.workspace_id as string,
        slug: data.slug as string,
        name: data.name as string,
        sourceFolderSlug: (data.source_folder_slug as string | null | undefined) ?? null,
        sourceFolderBoundAt: (data.source_folder_bound_at as string | null | undefined) ?? null,
      }
    },

    async listArtifacts(projectId) {
      const { data, error } = await client
        .from('project_artifacts')
        .select('id, project_id, path, artifact_type, format, content_hash, source, updated_at')
        .eq('project_id', projectId)
        .order('updated_at', { ascending: false })
      if (error) throw new Error(`Falha ao listar artefatos do intake: ${error.message}`)
      return (data as Array<Record<string, unknown>> | null ?? []).map((row) => ({
        id: row.id as string,
        projectId: row.project_id as string,
        path: (row.path as string | null) ?? '',
        artifactType: row.artifact_type as string,
        format: (row.format as IntakeFormat | undefined) ?? 'other',
        hash: (row.content_hash as string | null) ?? null,
        source: (row.source as string | undefined) ?? 'filesystem',
        updatedAt: row.updated_at as string,
      }))
    },

    async saveArtifact(input) {
      const safeInput = redactEvidence(input, { category: 'input' }).value
      const payload = {
        workspace_id: safeInput.workspaceId,
        project_id: safeInput.projectId,
        artifact_type: safeInput.artifactType,
        title: safeInput.title,
        path: safeInput.path,
        format: safeInput.format,
        state: 'confirmed',
        verification: 'confirmed',
        source: 'filesystem',
        content: null,
        content_hash: input.hash,
        skill_run_id: null,
        updated_at: new Date().toISOString(),
      }
      if (safeInput.id) {
        const { data, error } = await client
          .from('project_artifacts')
          .update(payload)
          .eq('id', safeInput.id)
          .select('id, project_id, path, artifact_type, format, content_hash, source, updated_at')
          .single()
        if (error) throw new Error(`Falha ao atualizar metadata do intake: ${error.message}`)
        return {
          id: data.id as string,
          projectId: data.project_id as string,
          path: (data.path as string | null) ?? '',
          artifactType: data.artifact_type as string,
          format: (data.format as IntakeFormat | undefined) ?? 'other',
          hash: (data.content_hash as string | null) ?? null,
          source: (data.source as string | undefined) ?? 'filesystem',
          updatedAt: data.updated_at as string,
        }
      }
      const { data, error } = await client
        .from('project_artifacts')
        .insert(payload)
        .select('id, project_id, path, artifact_type, format, content_hash, source, updated_at')
        .single()
      if (error) throw new Error(`Falha ao registrar metadata do intake: ${error.message}`)
      return {
        id: data.id as string,
        projectId: data.project_id as string,
        path: (data.path as string | null) ?? '',
        artifactType: data.artifact_type as string,
        format: (data.format as IntakeFormat | undefined) ?? 'other',
        hash: (data.content_hash as string | null) ?? null,
        source: (data.source as string | undefined) ?? 'filesystem',
        updatedAt: data.updated_at as string,
      }
    },
  }
}
