import { createHash } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'

export type ProjectProvisioningErrorCode =
  | 'unauthenticated'
  | 'forbidden'
  | 'conflict'
  | 'invalid-response'
  | 'persistence-failed'
  | 'root-provision-failed'
  /** Pasta já existe — confirmação explícita de adoção necessária (23.W3.2 / audit 1.6). */
  | 'root-adopt-available'

export class ProjectProvisioningError extends Error {
  readonly code: ProjectProvisioningErrorCode
  readonly cause?: unknown

  constructor(code: ProjectProvisioningErrorCode, message: string, cause?: unknown) {
    super(message)
    this.name = 'ProjectProvisioningError'
    this.code = code
    this.cause = cause
  }
}

export interface ProjectProvisioningInput {
  accessToken: string
  workspaceId: string
  projectId: string
  briefId: string
  idempotencyKey: string
  slug: string
  name: string
  briefData: Record<string, unknown>
  fieldSources: Record<string, unknown>
  /**
   * Quando true, reutiliza a pasta física já existente com o mesmo slug
   * em vez de tratar como root-ownership-conflict (STORY-23.W3.2).
   * Exige confirmação explícita do operador na UI.
   */
  adoptExisting?: boolean
}

export interface ProvisionedProject {
  id: string
  workspaceId: string
  slug: string
  name: string
  status: 'active' | 'archived'
  activeBriefRevisionId: string | null
  createdAt: string
  updatedAt: string
}

export interface ProvisionedBrief {
  id: string
  workspaceId: string
  projectId: string
  revision: number
  schemaVersion: string
  status: 'draft' | 'active' | 'superseded'
  data: Record<string, unknown>
  fieldSources: Record<string, unknown>
  createdAt: string
  updatedAt: string
}

export interface PreparedProjectProvisioning {
  replayed: boolean
  project: ProvisionedProject
  brief: ProvisionedBrief
}

export type ProjectProvisioningResult = PreparedProjectProvisioning

export interface ProjectProvisioningStore {
  authenticate(accessToken: string): Promise<{ userId: string }>
  inspect(input: {
    actorId: string
    workspaceId: string
    idempotencyKey: string
    requestHash: string
  }): Promise<{ exists: boolean; status?: 'prepared' | 'completed' }>
  prepare(input: ProjectProvisioningInput & { actorId: string; requestHash: string }): Promise<PreparedProjectProvisioning>
  complete(input: {
    actorId: string
    idempotencyKey: string
    requestHash: string
    prepared: PreparedProjectProvisioning
  }): Promise<ProjectProvisioningResult>
  abort(input: { actorId: string; idempotencyKey: string; requestHash: string }): Promise<void>
}

export interface ProjectProvisioningService {
  provision(input: ProjectProvisioningInput, observe?: ProjectProvisioningObserver): Promise<ProjectProvisioningResult>
}

/** Override de composição usado por testes de boundary que não exercitam o payload. */
export interface ProjectProvisioningServiceOverride {
  provision(input: ProjectProvisioningInput, observe?: ProjectProvisioningObserver): Promise<unknown>
}

export type ProjectProvisioningPhase = 'authenticate' | 'prepare' | 'root' | 'complete'
export type ProjectProvisioningObserver = (event: {
  phase: ProjectProvisioningPhase
  outcome: 'started' | 'succeeded' | 'failed'
}) => void

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize)
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, child]) => [key, canonicalize(child)]),
    )
  }
  return value
}

function requestHash(input: ProjectProvisioningInput): string {
  const durableRequest = {
    workspaceId: input.workspaceId,
    projectId: input.projectId,
    briefId: input.briefId,
    idempotencyKey: input.idempotencyKey,
    slug: input.slug,
    name: input.name,
    briefData: input.briefData,
    fieldSources: input.fieldSources,
    adoptExisting: Boolean(input.adoptExisting),
  }
  return createHash('sha256').update(JSON.stringify(canonicalize(durableRequest))).digest('hex')
}

function sameJson(left: unknown, right: unknown): boolean {
  return JSON.stringify(canonicalize(left)) === JSON.stringify(canonicalize(right))
}

function assertResultMatches(input: {
  result: ProjectProvisioningResult
  request: ProjectProvisioningInput
  phase: 'prepare' | 'complete'
}): void {
  const { result, request, phase } = input
  const baseMatches = result.project.id === request.projectId
    && result.project.workspaceId === request.workspaceId
    && result.project.slug === request.slug
    && result.project.name === request.name
    && result.project.status === 'active'
    && result.brief.id === request.briefId
    && result.brief.workspaceId === request.workspaceId
    && result.brief.projectId === request.projectId
    && result.brief.revision === 1
    && result.brief.schemaVersion === '1.0.0'
    && sameJson(result.brief.data, request.briefData)
    && sameJson(result.brief.fieldSources, request.fieldSources)
  const preparedState = result.project.activeBriefRevisionId === null && result.brief.status === 'draft'
  const completedState = result.project.activeBriefRevisionId === request.briefId && result.brief.status === 'active'
  if (!baseMatches || (phase === 'prepare' ? !preparedState && !completedState : !completedState)) {
    throw new ProjectProvisioningError(
      'invalid-response',
      `A fase ${phase} retornou projeto, brief ou commit marker incoerentes.`,
    )
  }
}

async function observePhase<T>(
  phase: ProjectProvisioningPhase,
  observer: ProjectProvisioningObserver | undefined,
  operation: () => Promise<T>,
): Promise<T> {
  observer?.({ phase, outcome: 'started' })
  try {
    const result = await operation()
    observer?.({ phase, outcome: 'succeeded' })
    return result
  } catch (error) {
    observer?.({ phase, outcome: 'failed' })
    throw error
  }
}

export function createProjectProvisioningService(input: {
  store: ProjectProvisioningStore
  inspectRoot?: (slug: string) => Promise<boolean>
  provisionRoot: (slug: string) => Promise<void | { created: boolean }>
}): ProjectProvisioningService {
  return {
    async provision(request, observe) {
      const { userId } = await observePhase('authenticate', observe, () => input.store.authenticate(request.accessToken))
      const hash = requestHash(request)
      const prior = await observePhase('prepare', observe, () => input.store.inspect({
        actorId: userId,
        workspaceId: request.workspaceId,
        idempotencyKey: request.idempotencyKey,
        requestHash: hash,
      }))
      let adoptingExistingRoot = Boolean(request.adoptExisting)
      if (!prior.exists && input.inspectRoot) {
        await observePhase('root', observe, async () => {
          try {
            const rootExists = await input.inspectRoot!(request.slug)
            if (rootExists && !request.adoptExisting) {
              // Soft offer: folder exists → operator must confirm adopt (audit 1.6).
              throw new ProjectProvisioningError(
                'root-adopt-available',
                `Já existe a pasta "${request.slug}". Confirme a adoção para reutilizar a pasta existente.`,
                { code: 'root-adopt-available', slug: request.slug },
              )
            }
            if (rootExists && request.adoptExisting) {
              adoptingExistingRoot = true
            }
          } catch (error) {
            if (error instanceof ProjectProvisioningError) throw error
            // Real structural ownership / filesystem conflict remains blocked.
            throw new ProjectProvisioningError(
              'root-provision-failed',
              'Não foi possível validar uma raiz física segura para o projeto.',
              error,
            )
          }
        })
      }
      const prepared = await observePhase('prepare', observe, () =>
        input.store.prepare({ ...request, actorId: userId, requestHash: hash }))
      assertResultMatches({ result: prepared, request, phase: 'prepare' })
      try {
        const root = await observePhase('root', observe, () => input.provisionRoot(prepared.project.slug))
        // Adopt path: existing directory is intentional — { created: false } is success.
        if (root && !root.created && !prepared.replayed && !adoptingExistingRoot) {
          await input.store.abort({ actorId: userId, idempotencyKey: request.idempotencyKey, requestHash: hash })
          throw Object.assign(new Error('A raiz apareceu durante o provisionamento.'), { code: 'root-ownership-conflict' })
        }
      } catch (error) {
        if (error instanceof ProjectProvisioningError) throw error
        throw new ProjectProvisioningError(
          'root-provision-failed',
          'Não foi possível criar uma raiz física segura para o projeto.',
          error,
        )
      }
      const completed = await observePhase('complete', observe, () => input.store.complete({
          actorId: userId,
          idempotencyKey: request.idempotencyKey,
          requestHash: hash,
          prepared,
        }))
      assertResultMatches({ result: completed, request, phase: 'complete' })
      return { ...completed, replayed: prepared.replayed || completed.replayed }
    },
  }
}

interface SupabaseLikeError {
  code?: string
  message?: string
}

function toProvisioningError(error: SupabaseLikeError | null, operation: string): ProjectProvisioningError {
  const message = error?.message ?? `Falha ao ${operation}.`
  if (message.includes('project-provisioning:forbidden')) {
    return new ProjectProvisioningError('forbidden', 'Usuário fora do workspace informado.', error)
  }
  if (message.includes('project-provisioning:conflict') || error?.code === '23505') {
    return new ProjectProvisioningError('conflict', 'O slug ou a chave idempotente já pertencem a outra requisição.', error)
  }
  return new ProjectProvisioningError('persistence-failed', `Falha ao ${operation}.`, error)
}

function isProvisioningResult(value: unknown): value is ProjectProvisioningResult {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<ProjectProvisioningResult>
  return typeof candidate.replayed === 'boolean'
    && Boolean(candidate.project
      && typeof candidate.project.id === 'string'
      && typeof candidate.project.workspaceId === 'string'
      && typeof candidate.project.slug === 'string'
      && typeof candidate.project.name === 'string'
      && (candidate.project.status === 'active' || candidate.project.status === 'archived')
      && (candidate.project.activeBriefRevisionId === null || typeof candidate.project.activeBriefRevisionId === 'string')
      && typeof candidate.project.createdAt === 'string'
      && typeof candidate.project.updatedAt === 'string')
    && Boolean(candidate.brief
      && typeof candidate.brief.id === 'string'
      && typeof candidate.brief.workspaceId === 'string'
      && typeof candidate.brief.projectId === 'string'
      && typeof candidate.brief.revision === 'number'
      && typeof candidate.brief.schemaVersion === 'string'
      && ['draft', 'active', 'superseded'].includes(String(candidate.brief.status))
      && candidate.brief.data && typeof candidate.brief.data === 'object'
      && candidate.brief.fieldSources && typeof candidate.brief.fieldSources === 'object'
      && typeof candidate.brief.createdAt === 'string'
      && typeof candidate.brief.updatedAt === 'string')
}

export function createSupabaseProjectProvisioningStore(client: SupabaseClient): ProjectProvisioningStore {
  return {
    async authenticate(accessToken) {
      const { data, error } = await client.auth.getUser(accessToken)
      if (error || !data.user?.id) {
        throw new ProjectProvisioningError('unauthenticated', 'Sessão de usuário ausente ou inválida.', error)
      }
      return { userId: data.user.id }
    },
    async inspect(input) {
      const { data, error } = await client.rpc('inspect_project_provisioning', {
        p_actor_user_id: input.actorId,
        p_workspace_id: input.workspaceId,
        p_idempotency_key: input.idempotencyKey,
        p_request_hash: input.requestHash,
      })
      if (error) throw toProvisioningError(error, 'inspecionar o provisionamento')
      if (!data || typeof data !== 'object' || typeof (data as { exists?: unknown }).exists !== 'boolean') {
        throw new ProjectProvisioningError('invalid-response', 'O banco retornou uma inspeção inválida.')
      }
      const result = data as { exists: boolean; status?: unknown }
      if (result.exists && result.status !== 'prepared' && result.status !== 'completed') {
        throw new ProjectProvisioningError('invalid-response', 'O banco retornou estado de provisionamento inválido.')
      }
      const status = result.status === 'prepared' || result.status === 'completed' ? result.status : undefined
      return { exists: result.exists, ...(status ? { status } : {}) }
    },
    async prepare(input) {
      const { data, error } = await client.rpc('prepare_project_provisioning', {
        p_actor_user_id: input.actorId,
        p_workspace_id: input.workspaceId,
        p_project_id: input.projectId,
        p_brief_id: input.briefId,
        p_idempotency_key: input.idempotencyKey,
        p_request_hash: input.requestHash,
        p_slug: input.slug,
        p_name: input.name,
        p_brief_data: input.briefData,
        p_field_sources: input.fieldSources,
      })
      if (error) throw toProvisioningError(error, 'preparar o projeto')
      if (!isProvisioningResult(data)) {
        throw new ProjectProvisioningError('invalid-response', 'O banco retornou uma preparação inválida.')
      }
      return data
    },
    async complete(input) {
      const { data, error } = await client.rpc('complete_project_provisioning', {
        p_actor_user_id: input.actorId,
        p_idempotency_key: input.idempotencyKey,
        p_request_hash: input.requestHash,
      })
      if (error) throw toProvisioningError(error, 'ativar o projeto')
      if (!isProvisioningResult(data)) {
        throw new ProjectProvisioningError('invalid-response', 'O banco retornou uma ativação inválida.')
      }
      return data
    },
    async abort(input) {
      const { error } = await client.rpc('abort_project_provisioning', {
        p_actor_user_id: input.actorId,
        p_idempotency_key: input.idempotencyKey,
        p_request_hash: input.requestHash,
      })
      if (error) throw toProvisioningError(error, 'abortar o provisionamento conflitante')
    },
  }
}
