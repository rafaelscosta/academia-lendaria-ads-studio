import { supabase } from '@/lib/supabase'
import type {
  FieldSourceMeta,
  MarketingProject,
  ProjectBriefData,
  ProjectBriefRevision,
} from '@/lib/project-domain'

export interface ProvisionProjectInput {
  workspaceId: string
  slug: string
  name: string
  briefData: ProjectBriefData
  fieldSources: Record<string, FieldSourceMeta>
  /** Confirma adoção de pasta física existente (STORY-23.W3.2). */
  adoptExisting?: boolean
}

export interface ProvisionProjectResult {
  project: MarketingProject
  brief: ProjectBriefRevision
  replayed: boolean
}

export class ProjectProvisioningClientError extends Error {
  readonly code: string
  readonly status: number

  constructor(code: string, message: string, status: number) {
    super(message)
    this.name = 'ProjectProvisioningClientError'
    this.code = code
    this.status = status
  }
}

export interface ProjectProvisioningClientDeps {
  getAccessToken: () => Promise<string | null>
  fetch: typeof fetch
  randomUUID: () => string
  loadPending?: (key: string) => PendingProvisioningIntent | null
  savePending?: (key: string, value: PendingProvisioningIntent) => void
  clearPending?: (key: string) => void
}

export interface PendingProvisioningIntent {
  projectId: string
  briefId: string
  idempotencyKey: string
  fingerprint: string
  request: ProvisionProjectInput
}

function storageKey(key: string): string {
  return `cohort-marketing-studio.project-provisioning.${key}`
}

function loadPending(key: string): PendingProvisioningIntent | null {
  try {
    const value = localStorage.getItem(storageKey(key))
    if (!value) return null
    const parsed = JSON.parse(value) as Partial<PendingProvisioningIntent>
    return typeof parsed.projectId === 'string'
      && typeof parsed.briefId === 'string'
      && typeof parsed.idempotencyKey === 'string'
      && typeof parsed.fingerprint === 'string'
      && Boolean(parsed.request && typeof parsed.request === 'object')
      ? parsed as PendingProvisioningIntent
      : null
  } catch { return null }
}

function savePending(key: string, value: PendingProvisioningIntent): void {
  try { localStorage.setItem(storageKey(key), JSON.stringify(value)) } catch { /* retry interno continua válido */ }
}

function clearPending(key: string): void {
  try { localStorage.removeItem(storageKey(key)) } catch { /* cache local best-effort */ }
}

const defaultDeps: ProjectProvisioningClientDeps = {
  async getAccessToken() {
    const { data, error } = await supabase.auth.getSession()
    if (error) return null
    return data.session?.access_token ?? null
  },
  fetch: (...args) => fetch(...args),
  randomUUID: () => crypto.randomUUID(),
  loadPending,
  savePending,
  clearPending,
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, child]) => [key, canonicalize(child)]))
  }
  return value
}

function durableFingerprint(input: ProvisionProjectInput): string {
  const meta = input.briefData.meta
  const stableMeta = meta && typeof meta === 'object'
    ? Object.fromEntries(Object.entries(meta).filter(([key]) => key !== 'createdAt' && key !== 'updatedAt'))
    : meta
  return JSON.stringify(canonicalize({
    ...input,
    briefData: { ...input.briefData, ...(meta ? { meta: stableMeta } : {}) },
  }))
}

function copyInput(input: ProvisionProjectInput): ProvisionProjectInput {
  return JSON.parse(JSON.stringify(input)) as ProvisionProjectInput
}

function isProvisionProjectResult(value: unknown, input: ProvisionProjectInput): value is ProvisionProjectResult {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<ProvisionProjectResult>
  return typeof candidate.replayed === 'boolean'
    && Boolean(candidate.project
      && typeof candidate.project.id === 'string'
      && candidate.project.workspaceId === input.workspaceId
      && candidate.project.slug === input.slug
      && candidate.project.name === input.name
      && candidate.project.status === 'active'
      && typeof candidate.project.activeBriefRevisionId === 'string')
    && Boolean(candidate.brief
      && typeof candidate.brief.id === 'string'
      && candidate.brief.workspaceId === input.workspaceId
      && candidate.brief.projectId === candidate.project?.id
      && candidate.brief.id === candidate.project?.activeBriefRevisionId
      && candidate.brief.revision === 1
      && candidate.brief.schemaVersion === '1.0.0'
      && candidate.brief.status === 'active'
      && JSON.stringify(canonicalize(candidate.brief.data)) === JSON.stringify(canonicalize(input.briefData))
      && JSON.stringify(canonicalize(candidate.brief.fieldSources)) === JSON.stringify(canonicalize(input.fieldSources)))
}

export async function provisionProjectWorkspace(
  input: ProvisionProjectInput,
  deps: ProjectProvisioningClientDeps = defaultDeps,
): Promise<ProvisionProjectResult> {
  const accessToken = await deps.getAccessToken()
  if (!accessToken) {
    throw new ProjectProvisioningClientError('unauthenticated', 'Sessão expirada. Entre novamente para criar o projeto.', 401)
  }

  const pendingKey = `${input.workspaceId}:${input.slug}`
  const fingerprint = durableFingerprint(input)
  const prior = (deps.loadPending ?? defaultDeps.loadPending)!(pendingKey)
  if (prior && prior.fingerprint !== fingerprint) {
    throw new ProjectProvisioningClientError(
      'pending-intent-conflict',
      'Já existe uma criação pendente para este slug com dados diferentes.',
      409,
    )
  }
  const intent: PendingProvisioningIntent = prior ?? {
    projectId: deps.randomUUID(),
    briefId: deps.randomUUID(),
    idempotencyKey: deps.randomUUID(),
    fingerprint,
    request: copyInput(input),
  }
  ;(deps.savePending ?? defaultDeps.savePending)!(pendingKey, intent)
  const { projectId, briefId, idempotencyKey } = intent
  const durableInput = intent.request
  const request: RequestInit = {
    method: 'POST',
    headers: {
      authorization: `Bearer ${accessToken}`,
      'content-type': 'application/json',
      'idempotency-key': idempotencyKey,
    },
    body: JSON.stringify({
      workspaceId: durableInput.workspaceId,
      projectId,
      briefId,
      slug: durableInput.slug,
      name: durableInput.name,
      briefData: durableInput.briefData,
      fieldSources: durableInput.fieldSources,
      ...(durableInput.adoptExisting ? { adoptExisting: true } : {}),
    }),
  }
  let response: Response | null = null
  let lastNetworkError: unknown
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      response = await deps.fetch('/api/local/projects/provision', request)
      if (response.status !== 503 || attempt === 1) break
    } catch (error) {
      lastNetworkError = error
      if (attempt === 1) {
        throw new ProjectProvisioningClientError(
          'network-failed',
          'A conexão caiu durante a criação. Tente novamente sem alterar o nome do projeto.',
          503,
        )
      }
    }
  }
  if (!response) {
    throw new ProjectProvisioningClientError(
      'network-failed',
      lastNetworkError instanceof Error ? lastNetworkError.message : 'Falha de rede durante a criação.',
      503,
    )
  }
  const payload = await response.json().catch(() => null) as unknown
  if (!response.ok) {
    const failure = payload && typeof payload === 'object' ? payload as { code?: unknown; message?: unknown } : {}
    throw new ProjectProvisioningClientError(
      typeof failure.code === 'string' ? failure.code : 'project-provisioning-failed',
      typeof failure.message === 'string' ? failure.message : 'Não foi possível criar o projeto.',
      response.status,
    )
  }
  if (!isProvisionProjectResult(payload, durableInput)) {
    throw new ProjectProvisioningClientError('invalid-response', 'O provisionamento retornou dados incompletos.', 502)
  }
  ;(deps.clearPending ?? defaultDeps.clearPending)!(pendingKey)
  return payload
}
