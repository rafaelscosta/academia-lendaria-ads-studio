import { describe, expect, it } from 'vitest'
import { createInMemoryJobStore, createInMemorySkillRunJobStore, type SkillRunJobStore } from './store.js'
import { createSkillRunEventBus, type SkillRunEvent } from './events.js'
import { createSkillRunWorker } from './skill-run-worker.js'
import {
  LocalSkillRunAbortError,
  LocalSkillRunTimeoutError,
  type LocalSkillRunInput,
  type LocalSkillRunner,
  type LocalSkillRunResult,
} from '../local-skill-runner.js'

const INPUT: LocalSkillRunInput = { projectId: 'project-1', brief: { project: { slug: 'demo' } } }

function proposalResult(skillId: string): LocalSkillRunResult {
  return {
    skillId,
    skillHash: 'hash-1',
    model: 'test-model',
    proposal: { summary: 'ok', resultMarkdown: '# r', artifacts: [], fields: [], questions: [], warnings: [] },
  }
}

/** Runner that succeeds after emitting one step + one log. */
function successRunner(): LocalSkillRunner {
  return {
    async run(skillId, _input, options) {
      options?.onStep?.({ id: 'codex', label: 'Executar Codex CLI', status: 'running' })
      options?.onLog?.({ level: 'info', message: 'rodando' })
      options?.onStep?.({ id: 'codex', label: 'Executar Codex CLI', status: 'done' })
      return proposalResult(skillId)
    },
  }
}

function tick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 5))
}

interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
}

/** Um portão que o teste abre no momento exato em que quer a resolução tardia. */
function deferred<T = void>(): Deferred<T> {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((res) => {
    resolve = res
  })
  return { promise, resolve }
}

/**
 * Runner DESOBEDIENTE: recebe o `AbortSignal`, ignora-o e resolve com sucesso
 * quando o portão abre. Modela o pior caso real (um child do Codex que não honra
 * o abort) — é ele quem prova que o terminal do job não depende da cooperação do
 * runner.
 */
function disobedientRunner(gate: Deferred<void>): LocalSkillRunner {
  return {
    async run(skillId) {
      await gate.promise
      return proposalResult(skillId)
    },
  }
}

function collect(store: SkillRunJobStore) {
  const bus = createSkillRunEventBus()
  const events: SkillRunEvent[] = []
  const worker = createSkillRunWorker({ store, runner: successRunner(), bus, ownerId: 'worker-a', leaseMs: 30_000 })
  return { bus, events, worker }
}

describe('skill-run worker', () => {
  it('redacts generic job fields, skill step labels and cancellation attempt reasons before storage', async () => {
    const rawCredential = 'SYNTHETIC_STORE_TOKEN_ONLY'
    const generic = createInMemoryJobStore()
    const genericJob = generic.create({ type: 'factory', campaignId: 'campaign-1', spoke: 'spoke-1', payload: {} }, 'L2')
    generic.upsertStep(genericJob.jobId, { id: 'step-1', label: `authorization=${rawCredential}`, status: 'running' })
    generic.upsertItem(genericJob.jobId, { id: 'item-1', stepId: 'step-1', status: 'failed', attempts: 1, error: `accessToken=${rawCredential}` })
    generic.appendLog(genericJob.jobId, `password=${rawCredential}`)
    generic.setStatus(genericJob.jobId, 'failed', { reason: `token=${rawCredential}`, capabilityUnavailable: false })
    expect(JSON.stringify(generic.view(genericJob.jobId))).not.toContain(rawCredential)

    const skill = createInMemorySkillRunJobStore()
    const skillJob = await skill.create({ workspaceId: 'ws-1', projectId: 'project-1', skillId: 'offerbook', input: INPUT })
    await skill.claim(skillJob.jobId, 'worker-a', 30_000)
    await skill.recordStep(skillJob.jobId, 'worker-a', 1, {
      id: 'step-1', label: `authorization=${rawCredential}`, status: 'running', timestamp: new Date().toISOString(),
    })
    await skill.cancel(skillJob.jobId, `accessToken=${rawCredential}`)
    const persisted = JSON.stringify(await skill.get(skillJob.jobId))
    expect(persisted).not.toContain(rawCredential)
    expect(persisted).toContain('[REDACTED:credential]')
  })

  it('runs a job to success, persisting the proposal and emitting done (AC1/AC3)', async () => {
    const store = createInMemorySkillRunJobStore()
    const bus = createSkillRunEventBus()
    const events: SkillRunEvent[] = []
    const job = await store.create({ workspaceId: 'ws-1', projectId: 'project-1', skillId: 'offerbook', input: INPUT })
    bus.subscribe(job.jobId, (event) => events.push(event))
    const worker = createSkillRunWorker({ store, runner: successRunner(), bus, ownerId: 'worker-a', leaseMs: 30_000 })

    await worker.run(job.jobId)

    const record = await store.get(job.jobId)
    expect(record?.status).toBe('succeeded')
    expect(record?.proposal?.summary).toBe('ok')
    expect(record?.skillHash).toBe('hash-1')
    expect(record?.steps.find((step) => step.id === 'codex')?.status).toBe('done')
    expect(record?.attempts).toHaveLength(1)
    expect(record?.attempts[0]?.status).toBe('succeeded')
    expect(record?.leaseOwner).toBeNull()
    expect(events.some((event) => event.type === 'progress')).toBe(true)
    expect(events.some((event) => event.type === 'done')).toBe(true)
  })

  it('redacts a runner failure before both durable storage and the bus/SSE export', async () => {
    const rawCredential = 'SYNTHETIC_SSE_FAILURE_TOKEN_ONLY'
    const store = createInMemorySkillRunJobStore()
    const bus = createSkillRunEventBus()
    const events: SkillRunEvent[] = []
    const job = await store.create({ workspaceId: 'ws-1', projectId: 'project-1', skillId: 'offerbook', input: INPUT })
    bus.subscribe(job.jobId, (event) => events.push(event))
    const runner: LocalSkillRunner = {
      async run() {
        throw Object.assign(new Error(`accessToken=${rawCredential}`), {
          code: 'E_SYNTHETIC_RUNNER_FAILURE',
          capabilityUnavailable: true,
        })
      },
    }
    const worker = createSkillRunWorker({ store, runner, bus, ownerId: 'worker-a', leaseMs: 30_000 })

    await worker.run(job.jobId)

    const persisted = await store.get(job.jobId)
    const exported = events.find((event) => event.type === 'error' && event.payload.status === 'failed')
    expect(JSON.stringify(persisted?.error)).not.toContain(rawCredential)
    expect(JSON.stringify(exported)).not.toContain(rawCredential)
    expect(exported?.type === 'error' ? exported.payload.error : undefined).toEqual(persisted?.error)
    expect(persisted?.error).toMatchObject({
      code: 'E_SYNTHETIC_RUNNER_FAILURE',
      capabilityUnavailable: true,
    })
  })

  it('abandons proposal and terminal events when a callback finds the lease expired', async () => {
    let clock = Date.parse('2026-07-09T12:00:00.000Z')
    const now = () => new Date(clock).toISOString()
    const store = createInMemorySkillRunJobStore({ now })
    const runner: LocalSkillRunner = {
      async run(skillId, _input, options) {
        // Modela um callback real que chega depois do vencimento do lease.
        clock += 31_000
        options?.onLog?.({ level: 'info', message: 'callback tardio' })
        return proposalResult(skillId)
      },
    }
    const bus = createSkillRunEventBus()
    const events: SkillRunEvent[] = []
    const job = await store.create({
      workspaceId: 'ws-1',
      projectId: 'project-1',
      skillId: 'offerbook',
      input: INPUT,
    })
    bus.subscribe(job.jobId, (event) => events.push(event))
    const worker = createSkillRunWorker({
      store,
      runner,
      bus,
      ownerId: 'worker-a',
      leaseMs: 30_000,
      now,
    })

    await worker.run(job.jobId)

    const journalProgress = events.filter(
      (event) => event.type === 'progress' && ('step' in event.payload || 'log' in event.payload),
    )
    expect(journalProgress).toEqual([])
    expect(events.filter((event) => event.type === 'done')).toHaveLength(0)
    expect(events.filter((event) => event.type === 'error')).toHaveLength(0)

    const record = await store.get(job.jobId)
    expect(record?.status).toBe('running')
    expect(record?.proposal).toBeNull()
    expect(record?.leaseExpiresAt).toBe('2026-07-09T12:00:30.000Z')
    expect((await store.findRecoverable()).map((candidate) => candidate.jobId)).toContain(job.jobId)
  })

  it('does not publish a terminal event when pre-terminal journal validation fails', async () => {
    let clock = Date.parse('2026-07-09T12:00:00.000Z')
    const now = () => new Date(clock).toISOString()
    const durableStore = createInMemorySkillRunJobStore({ now })
    const gapError = new Error('[skill-run-jobs] journal gap for retained snapshot')
    const store: SkillRunJobStore = {
      ...durableStore,
      async complete() {
        throw gapError
      },
      async fail() {
        throw gapError
      },
    }
    const runner: LocalSkillRunner = {
      async run(skillId) {
        clock += 31_000
        return proposalResult(skillId)
      },
    }
    const bus = createSkillRunEventBus()
    const events: SkillRunEvent[] = []
    const job = await store.create({
      workspaceId: 'ws-1',
      projectId: 'project-1',
      skillId: 'offerbook',
      input: INPUT,
    })
    bus.subscribe(job.jobId, (event) => events.push(event))
    const worker = createSkillRunWorker({ store, runner, bus, ownerId: 'worker-a', leaseMs: 30_000, now })

    await expect(worker.run(job.jobId)).rejects.toThrow('journal gap')

    expect(events.filter((event) => event.type === 'done' || event.type === 'error')).toEqual([])
    const record = await store.get(job.jobId)
    expect(record?.status).toBe('running')
    expect(record?.proposal).toBeNull()
    expect(record?.leaseOwner).toBe('worker-a')
    expect((await store.findRecoverable()).map((candidate) => candidate.jobId)).toContain(job.jobId)
  })

  it('cancels an in-flight run, aborting the child and recording terminal (AC4)', async () => {
    const store = createInMemorySkillRunJobStore()
    const bus = createSkillRunEventBus()
    const events: SkillRunEvent[] = []
    // Runner that hangs until its AbortSignal fires.
    const abortableRunner: LocalSkillRunner = {
      run(_skillId, _input, options) {
        return new Promise((_resolve, reject) => {
          options?.signal?.addEventListener('abort', () => reject(new LocalSkillRunAbortError()))
        })
      },
    }
    const job = await store.create({ workspaceId: 'ws-1', projectId: 'project-1', skillId: 'offerbook', input: INPUT })
    bus.subscribe(job.jobId, (event) => events.push(event))
    const worker = createSkillRunWorker({ store, runner: abortableRunner, bus, ownerId: 'worker-a', leaseMs: 30_000 })

    const running = worker.run(job.jobId)
    await tick()
    expect(worker.isRunning(job.jobId)).toBe(true)
    const result = await worker.cancel(job.jobId)
    await running

    expect(result.ok).toBe(true)
    const record = await store.get(job.jobId)
    expect(record?.status).toBe('cancelled')
    expect(record?.attempts.at(-1)?.status).toBe('cancelled')
    expect(events.some((event) => event.type === 'error' && event.payload.status === 'cancelled')).toBe(true)
  })

  it('cancels a queued job that never started (AC4)', async () => {
    const store = createInMemorySkillRunJobStore()
    const { bus, worker } = collect(store)
    void bus
    const job = await store.create({ workspaceId: 'ws-1', projectId: 'project-1', skillId: 'offerbook', input: INPUT })
    const result = await worker.cancel(job.jobId)
    expect(result.ok).toBe(true)
    const record = await store.get(job.jobId)
    expect(record?.status).toBe('cancelled')
  })

  it('cancela de forma durável e não conclui um runner que ignora o abort', async () => {
    const store = createInMemorySkillRunJobStore()
    const bus = createSkillRunEventBus()
    const events: SkillRunEvent[] = []
    const gate = deferred()
    const job = await store.create({ workspaceId: 'ws-1', projectId: 'project-1', skillId: 'offerbook', input: INPUT })
    bus.subscribe(job.jobId, (event) => events.push(event))
    const worker = createSkillRunWorker({
      store,
      runner: disobedientRunner(gate),
      bus,
      ownerId: 'worker-a',
      leaseMs: 30_000,
    })

    const running = worker.run(job.jobId)
    await tick()
    expect(worker.isRunning(job.jobId)).toBe(true)

    const result = await worker.cancel(job.jobId)
    expect(result.ok).toBe(true)
    // O cancelamento é DURÁVEL antes de `cancel()` responder ao operador — não
    // depende de o runner honrar o abort para virar terminal.
    expect((await store.get(job.jobId))?.status).toBe('cancelled')

    // O runner ignora o abort e resolve com uma proposal VÁLIDA, tarde demais.
    gate.resolve()
    await running

    const record = await store.get(job.jobId)
    expect(record?.status).toBe('cancelled')
    expect(record?.proposal).toBeNull()
    expect(record?.leaseOwner).toBeNull()
    expect(record?.attempts.at(-1)?.status).toBe('cancelled')
    // Nenhum `done`: o operador rejeitou este run e a proposal nunca é publicada.
    expect(events.filter((event) => event.type === 'done')).toHaveLength(0)
    // Exatamente UM evento terminal — `cancel()` publica; o `catch` do run() não republica.
    expect(events.filter((event) => event.type === 'error' && event.payload.status === 'cancelled')).toHaveLength(1)
  })

  it('não conclui um job cujo lease foi reivindicado por outro owner (conclusão tardia)', async () => {
    let clock = Date.parse('2026-07-09T12:00:00.000Z')
    const store = createInMemorySkillRunJobStore({ now: () => new Date(clock).toISOString() })
    const bus = createSkillRunEventBus()
    const events: SkillRunEvent[] = []
    const gate = deferred()
    const job = await store.create({ workspaceId: 'ws-1', projectId: 'project-1', skillId: 'offerbook', input: INPUT })
    bus.subscribe(job.jobId, (event) => events.push(event))
    const worker = createSkillRunWorker({
      store,
      runner: disobedientRunner(gate),
      bus,
      ownerId: 'worker-a',
      leaseMs: 30_000,
    })

    const running = worker.run(job.jobId)
    await tick()

    // O lease de worker-a expira; a recuperação entrega o job a worker-b (tentativa #2).
    clock += 60_000
    const claimedB = await store.claim(job.jobId, 'worker-b', 30_000)
    expect(claimedB?.attempt).toBe(2)
    expect(claimedB?.leaseOwner).toBe('worker-b')

    // worker-a resolve tarde: perdeu o lease, então não pode fechar o job de worker-b.
    gate.resolve()
    await running

    const record = await store.get(job.jobId)
    expect(record?.status).toBe('running')
    expect(record?.leaseOwner).toBe('worker-b')
    expect(record?.attempt).toBe(2)
    expect(record?.proposal).toBeNull()
    expect(events.filter((event) => event.type === 'done')).toHaveLength(0)
  })

  it('um cancel repetido em voo produz exatamente UM evento terminal', async () => {
    const store = createInMemorySkillRunJobStore()
    const bus = createSkillRunEventBus()
    const events: SkillRunEvent[] = []
    const gate = deferred()
    const job = await store.create({ workspaceId: 'ws-1', projectId: 'project-1', skillId: 'offerbook', input: INPUT })
    bus.subscribe(job.jobId, (event) => events.push(event))
    const worker = createSkillRunWorker({
      store,
      runner: disobedientRunner(gate),
      bus,
      ownerId: 'worker-a',
      leaseMs: 30_000,
    })

    const running = worker.run(job.jobId)
    await tick()
    const first = await worker.cancel(job.jobId)
    const second = await worker.cancel(job.jobId)
    gate.resolve()
    await running

    expect(first.ok).toBe(true)
    expect(second.ok).toBe(true) // Idempotente: já cancelado de forma durável.
    expect(events.filter((event) => event.type === 'error')).toHaveLength(1)
  })

  /**
   * O `cancel` do store é um compare-and-swap: se uma transição terminal
   * (complete/fail) vencer entre a leitura e o UPDATE guardado, ele devolve
   * `undefined`. O worker NÃO pode publicar um `cancelled` que o journal durável
   * não confirma — o evento segue o journal, nunca a intenção do operador.
   */
  it('não publica cancelled quando o cancel perde o CAS para uma transição terminal (em voo)', async () => {
    const store = createInMemorySkillRunJobStore()
    const bus = createSkillRunEventBus()
    const events: SkillRunEvent[] = []
    const gate = deferred()
    const job = await store.create({ workspaceId: 'ws-1', projectId: 'project-1', skillId: 'offerbook', input: INPUT })
    bus.subscribe(job.jobId, (event) => events.push(event))

    // Store cujo cancel perde a corrida: o run já fechou o job como `succeeded`
    // entre a leitura e o UPDATE, então o UPDATE guardado bate em zero linhas.
    const racingStore: SkillRunJobStore = {
      ...store,
      async cancel(jobId) {
        await store.complete(jobId, 'worker-a', 1, {
          proposal: proposalResult('offerbook').proposal,
          skillHash: 'hash-1',
          model: 'test-model',
        })
        return undefined // CAS miss — nunca o snapshot obsoleto `running`.
      },
    }
    const worker = createSkillRunWorker({
      store: racingStore,
      runner: disobedientRunner(gate),
      bus,
      ownerId: 'worker-a',
      leaseMs: 30_000,
    })

    const running = worker.run(job.jobId)
    await tick()
    const result = await worker.cancel(job.jobId)
    gate.resolve()
    await running

    // Resposta honesta: o operador NÃO cancelou nada.
    expect(result.ok).toBe(false)
    expect(result.reason).toContain('não pôde ser cancelado')
    // E nenhum evento `cancelled` foi ao stream para um job que o journal diz `succeeded`.
    expect(events.filter((event) => event.type === 'error' && event.payload.status === 'cancelled')).toHaveLength(0)
    expect((await store.get(job.jobId))?.status).toBe('succeeded')
  })

  it('não publica cancelled quando o store devolve um terminal diferente (em voo)', async () => {
    const store = createInMemorySkillRunJobStore()
    const bus = createSkillRunEventBus()
    const events: SkillRunEvent[] = []
    const gate = deferred()
    const job = await store.create({ workspaceId: 'ws-1', projectId: 'project-1', skillId: 'offerbook', input: INPUT })
    bus.subscribe(job.jobId, (event) => events.push(event))

    // O job já era terminal na leitura: o store devolve o registro REAL (`failed`),
    // sem re-rotular. O worker precisa enxergar isso e não chamar de cancelamento.
    const failedStore: SkillRunJobStore = {
      ...store,
      async cancel(jobId) {
        const record = await store.get(jobId)
        return record ? { record: { ...record, status: 'failed' }, transitioned: false } : undefined
      },
    }
    const worker = createSkillRunWorker({
      store: failedStore,
      runner: disobedientRunner(gate),
      bus,
      ownerId: 'worker-a',
      leaseMs: 30_000,
    })

    const running = worker.run(job.jobId)
    await tick()
    const result = await worker.cancel(job.jobId)
    gate.resolve()
    await running

    expect(result.ok).toBe(false)
    expect(result.reason).toContain('failed')
    expect(events.filter((event) => event.type === 'error' && event.payload.status === 'cancelled')).toHaveLength(0)
  })

  it('não publica cancelled quando o cancel de um job em fila perde o CAS', async () => {
    const store = createInMemorySkillRunJobStore()
    const bus = createSkillRunEventBus()
    const events: SkillRunEvent[] = []
    const job = await store.create({ workspaceId: 'ws-1', projectId: 'project-1', skillId: 'offerbook', input: INPUT })
    bus.subscribe(job.jobId, (event) => events.push(event))

    // Job ainda em `queued` (nenhum controller): o cancel perde o CAS para uma
    // transição terminal concorrente e devolve `undefined`.
    const racingStore: SkillRunJobStore = { ...store, async cancel() { return undefined } }
    const worker = createSkillRunWorker({
      store: racingStore,
      runner: successRunner(),
      bus,
      ownerId: 'worker-a',
      leaseMs: 30_000,
    })

    const result = await worker.cancel(job.jobId)

    expect(result.ok).toBe(false)
    expect(result.reason).toContain('não pôde ser cancelado')
    expect(events.filter((event) => event.type === 'error')).toHaveLength(0)
  })

  it('uma falha de persistência no cancel libera o marcador e permite nova tentativa', async () => {
    const store = createInMemorySkillRunJobStore()
    const bus = createSkillRunEventBus()
    const events: SkillRunEvent[] = []
    const gate = deferred()
    const job = await store.create({ workspaceId: 'ws-1', projectId: 'project-1', skillId: 'offerbook', input: INPUT })
    bus.subscribe(job.jobId, (event) => events.push(event))

    let attempts = 0
    const flakyStore: SkillRunJobStore = {
      ...store,
      async cancel(jobId, reason) {
        attempts += 1
        if (attempts === 1) throw new Error('supabase indisponível')
        return store.cancel(jobId, reason)
      },
    }
    const worker = createSkillRunWorker({
      store: flakyStore,
      runner: disobedientRunner(gate),
      bus,
      ownerId: 'worker-a',
      leaseMs: 30_000,
    })

    const running = worker.run(job.jobId)
    await tick()

    // A primeira tentativa estoura: NÃO há cancelamento durável...
    await expect(worker.cancel(job.jobId)).rejects.toThrow('supabase indisponível')
    expect((await store.get(job.jobId))?.status).toBe('running')

    // ...e o marcador foi liberado, então um novo POST /cancel de fato cancela.
    const retry = await worker.cancel(job.jobId)
    gate.resolve()
    await running

    expect(retry.ok).toBe(true)
    expect((await store.get(job.jobId))?.status).toBe('cancelled')
    expect(events.filter((event) => event.type === 'error' && event.payload.status === 'cancelled')).toHaveLength(1)
    expect(events.filter((event) => event.type === 'done')).toHaveLength(0)
  })

  /**
   * Cancels CONCORRENTES (dois POST /cancel em voo ao mesmo tempo) precisam esperar a
   * MESMA operação durável. Um marcador booleano não serve: ele teria de ser marcado
   * ANTES do round-trip do store, e o segundo chamador leria o marcador e receberia
   * ok:true enquanto a persistência ainda está pendente — podendo ainda falhar ou
   * perder o CAS. Os testes abaixo bloqueiam o `store.cancel` num deferred justamente
   * para provar que ninguém é respondido antes do journal confirmar.
   */
  it('cancels concorrentes esperam a MESMA operação durável: um store.cancel, um evento', async () => {
    const store = createInMemorySkillRunJobStore()
    const bus = createSkillRunEventBus()
    const events: SkillRunEvent[] = []
    const gate = deferred()
    const persist = deferred()
    let cancelCalls = 0
    const job = await store.create({ workspaceId: 'ws-1', projectId: 'project-1', skillId: 'offerbook', input: INPUT })
    bus.subscribe(job.jobId, (event) => events.push(event))

    const blockingStore: SkillRunJobStore = {
      ...store,
      async cancel(jobId, reason) {
        cancelCalls += 1
        await persist.promise // A escrita durável fica PENDENTE aqui.
        return store.cancel(jobId, reason)
      },
    }
    const worker = createSkillRunWorker({
      store: blockingStore,
      runner: disobedientRunner(gate),
      bus,
      ownerId: 'worker-a',
      leaseMs: 30_000,
    })

    const running = worker.run(job.jobId)
    await tick()

    // Dois cancels concorrentes ENQUANTO a persistência está bloqueada.
    let firstSettled = false
    let secondSettled = false
    const first = worker.cancel(job.jobId).then((result) => ((firstSettled = true), result))
    const second = worker.cancel(job.jobId).then((result) => ((secondSettled = true), result))
    await tick()

    // Nenhum dos dois pode ter respondido: ainda NÃO existe cancelamento durável.
    expect(firstSettled).toBe(false)
    expect(secondSettled).toBe(false)
    expect(events.filter((event) => event.type === 'error')).toHaveLength(0)

    persist.resolve()
    const [a, b] = await Promise.all([first, second])
    gate.resolve()
    await running

    expect(a.ok).toBe(true)
    expect(b.ok).toBe(true)
    expect(cancelCalls).toBe(1) // Um único caminho persistiu.
    expect(events.filter((event) => event.type === 'error' && event.payload.status === 'cancelled')).toHaveLength(1)
    expect(events.filter((event) => event.type === 'done')).toHaveLength(0)
    expect((await store.get(job.jobId))?.status).toBe('cancelled')
  })

  it('em CAS loss, TODOS os cancels concorrentes recebem ok:false e nenhum evento sai', async () => {
    const store = createInMemorySkillRunJobStore()
    const bus = createSkillRunEventBus()
    const events: SkillRunEvent[] = []
    const gate = deferred()
    const persist = deferred()
    let cancelCalls = 0
    const job = await store.create({ workspaceId: 'ws-1', projectId: 'project-1', skillId: 'offerbook', input: INPUT })
    bus.subscribe(job.jobId, (event) => events.push(event))

    // O cancel bloqueia e então PERDE: um complete venceu entre a leitura e o UPDATE.
    const losingStore: SkillRunJobStore = {
      ...store,
      async cancel(jobId) {
        cancelCalls += 1
        await persist.promise
        await store.complete(jobId, 'worker-a', 1, {
          proposal: proposalResult('offerbook').proposal,
          skillHash: 'hash-1',
          model: 'test-model',
        })
        return undefined
      },
    }
    const worker = createSkillRunWorker({
      store: losingStore,
      runner: disobedientRunner(gate),
      bus,
      ownerId: 'worker-a',
      leaseMs: 30_000,
    })

    const running = worker.run(job.jobId)
    await tick()

    let firstSettled = false
    let secondSettled = false
    const first = worker.cancel(job.jobId).then((result) => ((firstSettled = true), result))
    const second = worker.cancel(job.jobId).then((result) => ((secondSettled = true), result))
    await tick()
    expect(firstSettled).toBe(false)
    expect(secondSettled).toBe(false)

    persist.resolve()
    const [a, b] = await Promise.all([first, second])
    gate.resolve()
    await running

    // Ninguém recebe um cancelamento que não aconteceu.
    expect(a.ok).toBe(false)
    expect(b.ok).toBe(false)
    expect(cancelCalls).toBe(1)
    expect(events.filter((event) => event.type === 'error' && event.payload.status === 'cancelled')).toHaveLength(0)
    expect((await store.get(job.jobId))?.status).toBe('succeeded')
  })

  it('quando a persistência estoura, TODOS os cancels concorrentes rejeitam e uma nova tentativa executa', async () => {
    const store = createInMemorySkillRunJobStore()
    const bus = createSkillRunEventBus()
    const events: SkillRunEvent[] = []
    const gate = deferred()
    const persist = deferred()
    let cancelCalls = 0
    const job = await store.create({ workspaceId: 'ws-1', projectId: 'project-1', skillId: 'offerbook', input: INPUT })
    bus.subscribe(job.jobId, (event) => events.push(event))

    const flakyStore: SkillRunJobStore = {
      ...store,
      async cancel(jobId, reason) {
        cancelCalls += 1
        if (cancelCalls === 1) {
          await persist.promise
          throw new Error('supabase indisponível')
        }
        return store.cancel(jobId, reason)
      },
    }
    const worker = createSkillRunWorker({
      store: flakyStore,
      runner: disobedientRunner(gate),
      bus,
      ownerId: 'worker-a',
      leaseMs: 30_000,
    })

    const running = worker.run(job.jobId)
    await tick()

    // Handlers anexados de imediato — a rejeição compartilhada nunca fica órfã.
    const first = worker.cancel(job.jobId).then(
      () => 'resolveu',
      (error: Error) => error.message,
    )
    const second = worker.cancel(job.jobId).then(
      () => 'resolveu',
      (error: Error) => error.message,
    )

    persist.resolve()
    expect(await first).toBe('supabase indisponível')
    expect(await second).toBe('supabase indisponível')
    expect(cancelCalls).toBe(1)
    // Nada durável aconteceu.
    expect((await store.get(job.jobId))?.status).toBe('running')
    expect(events.filter((event) => event.type === 'error')).toHaveLength(0)

    // A operação pendente foi liberada: uma nova tentativa de fato executa.
    const retry = await worker.cancel(job.jobId)
    gate.resolve()
    await running

    expect(retry.ok).toBe(true)
    expect(cancelCalls).toBe(2)
    expect((await store.get(job.jobId))?.status).toBe('cancelled')
    expect(events.filter((event) => event.type === 'error' && event.payload.status === 'cancelled')).toHaveLength(1)
    expect(events.filter((event) => event.type === 'done')).toHaveLength(0)
  })

  it('retry creates a new auditable attempt after failure (AC4)', async () => {
    const store = createInMemorySkillRunJobStore()
    const bus = createSkillRunEventBus()
    let attempt = 0
    const retryReasons: Array<string | undefined> = []
    const flakyRunner: LocalSkillRunner = {
      async run(skillId, _input, options) {
        attempt += 1
        retryReasons.push(options?.previousFailureReason)
        if (attempt === 1) throw new Error('primeira tentativa falhou')
        return proposalResult(skillId)
      },
    }
    const job = await store.create({ workspaceId: 'ws-1', projectId: 'project-1', skillId: 'offerbook', input: INPUT })
    const worker = createSkillRunWorker({ store, runner: flakyRunner, bus, ownerId: 'worker-a', leaseMs: 30_000 })

    await worker.run(job.jobId)
    expect((await store.get(job.jobId))?.status).toBe('failed')

    const retried = await store.startRetry(job.jobId)
    expect(retried?.attempt).toBe(2)
    await worker.run(job.jobId)

    const record = await store.get(job.jobId)
    expect(record?.status).toBe('succeeded')
    expect(record?.attempt).toBe(2)
    expect(retryReasons).toEqual([undefined, 'primeira tentativa falhou'])
    // Attempt audit: attempt #1 failed, attempt #2 succeeded.
    expect(record?.attempts.map((a) => a.status)).toEqual(['failed', 'succeeded'])
  })

  it('classifica timeout do Codex separadamente de falha genérica', async () => {
    const store = createInMemorySkillRunJobStore()
    const timeoutRunner: LocalSkillRunner = {
      async run() { throw new LocalSkillRunTimeoutError('Codex CLI excedeu o limite.') },
    }
    const job = await store.create({ workspaceId: 'ws-1', projectId: 'project-1', skillId: 'briefista', input: INPUT })
    const worker = createSkillRunWorker({ store, runner: timeoutRunner, bus: createSkillRunEventBus(), ownerId: 'worker-a', leaseMs: 30_000 })

    await worker.run(job.jobId)

    expect((await store.get(job.jobId))?.error).toMatchObject({ kind: 'timeout', reason: 'Codex CLI excedeu o limite.' })
  })

  it('classifica falha do runner como runner_error', async () => {
    const store = createInMemorySkillRunJobStore()
    const failingRunner: LocalSkillRunner = {
      async run() { throw new Error('backend indisponível') },
    }
    const job = await store.create({ workspaceId: 'ws-1', projectId: 'project-1', skillId: 'briefista', input: INPUT })
    const worker = createSkillRunWorker({ store, runner: failingRunner, bus: createSkillRunEventBus(), ownerId: 'worker-a', leaseMs: 30_000 })

    await worker.run(job.jobId)

    expect((await store.get(job.jobId))?.error).toMatchObject({ kind: 'runner_error', reason: 'backend indisponível' })
  })

  it('não publica cancelamento quando um abort autônomo perde o CAS terminal', async () => {
    const store = createInMemorySkillRunJobStore()
    const bus = createSkillRunEventBus()
    const events: SkillRunEvent[] = []
    const job = await store.create({ workspaceId: 'ws-1', projectId: 'project-1', skillId: 'offerbook', input: INPUT })
    bus.subscribe(job.jobId, (event) => events.push(event))
    const abortingRunner: LocalSkillRunner = {
      async run() { throw new LocalSkillRunAbortError('runner aborted') },
    }
    const losingStore: SkillRunJobStore = {
      ...store,
      async cancel(jobId) {
        await store.complete(jobId, 'worker-a', 1, {
          proposal: proposalResult('offerbook').proposal, skillHash: 'hash-1', model: 'test-model',
        })
        const record = await store.get(jobId)
        return record ? { record, transitioned: false } : undefined
      },
    }
    const worker = createSkillRunWorker({ store: losingStore, runner: abortingRunner, bus, ownerId: 'worker-a', leaseMs: 30_000 })

    await worker.run(job.jobId)

    expect((await store.get(job.jobId))?.status).toBe('succeeded')
    expect(events.filter((event) => event.type === 'error' && event.payload.status === 'cancelled')).toHaveLength(0)
  })

  it('não republica cancelled quando outro worker já venceu o cancelamento do abort autônomo', async () => {
    const store = createInMemorySkillRunJobStore()
    const bus = createSkillRunEventBus()
    const events: SkillRunEvent[] = []
    const job = await store.create({ workspaceId: 'ws-1', projectId: 'project-1', skillId: 'offerbook', input: INPUT })
    bus.subscribe(job.jobId, (event) => events.push(event))
    const abortingRunner: LocalSkillRunner = {
      async run() { throw new LocalSkillRunAbortError('runner aborted') },
    }
    const alreadyCancelledStore: SkillRunJobStore = {
      ...store,
      async cancel(jobId) {
        await store.cancel(jobId, 'cancelado por worker concorrente')
        return store.cancel(jobId, 'replay do worker atual')
      },
    }
    const worker = createSkillRunWorker({
      store: alreadyCancelledStore, runner: abortingRunner, bus, ownerId: 'worker-a', leaseMs: 30_000,
    })

    await worker.run(job.jobId)

    expect((await store.get(job.jobId))?.status).toBe('cancelled')
    expect(events.filter((event) => event.type === 'error' && event.payload.status === 'cancelled')).toHaveLength(0)
  })

  it('store in-memory informa se este chamador realizou o CAS de cancelamento', async () => {
    const store = createInMemorySkillRunJobStore()
    const job = await store.create({ workspaceId: 'ws-1', projectId: 'project-1', skillId: 'offerbook', input: INPUT })

    const first = await store.cancel(job.jobId, 'cancelado')
    const replay = await store.cancel(job.jobId, 'cancelado novamente')

    expect(first).toMatchObject({ transitioned: true, record: { status: 'cancelled' } })
    expect(replay).toMatchObject({ transitioned: false, record: { status: 'cancelled' } })
  })

  it('recovery reclaims an expired lease as a fresh attempt without duplicating (AC5)', async () => {
    let clock = Date.parse('2026-07-09T12:00:00.000Z')
    const store = createInMemorySkillRunJobStore({ now: () => new Date(clock).toISOString() })
    const job = await store.create({ workspaceId: 'ws-1', projectId: 'project-1', skillId: 'offerbook', input: INPUT })

    // Worker A claims and then "crashes" (never completes).
    const claimedA = await store.claim(job.jobId, 'worker-a', 30_000)
    expect(claimedA?.status).toBe('running')
    expect(claimedA?.attempt).toBe(1)

    // Before expiry, another worker cannot steal the lease.
    clock += 10_000
    expect(await store.claim(job.jobId, 'worker-b', 30_000)).toBeUndefined()
    expect(await store.findRecoverable()).toHaveLength(0)

    // After expiry, recovery surfaces it and worker B reclaims a NEW attempt.
    clock += 40_000
    const recoverable = await store.findRecoverable()
    expect(recoverable).toHaveLength(1)
    const claimedB = await store.claim(job.jobId, 'worker-b', 30_000)
    expect(claimedB?.attempt).toBe(2)
    // The crashed attempt is audited as lease_expired; no duplicate proposal exists.
    expect(claimedB?.attempts[0]).toMatchObject({ attempt: 1, status: 'failed', reason: 'lease_expired' })
    expect(claimedB?.attempts[1]).toMatchObject({ attempt: 2, status: 'running' })
    expect(claimedB?.proposal).toBeNull()
  })
})
