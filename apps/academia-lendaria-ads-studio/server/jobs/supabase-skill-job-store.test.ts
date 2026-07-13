import { describe, expect, it } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseSkillRunJobStore } from './supabase-skill-job-store.js'
import type { SkillRunCompletion } from './store.js'
import type { SkillRunJobRecord } from './types.js'

/**
 * Regressão do guard atômico de `startRetry` (QA-W2B1-01).
 *
 * O adapter Supabase faz o retry como um compare-and-swap de estado terminal: o
 * UPDATE carrega `.in('status', ['succeeded','failed','cancelled'])`, então dois
 * retries concorrentes (double-click / POST duplicado) que leem AMBOS o job ainda
 * terminal só produzem UM vencedor — o perdedor bate em zero linhas e devolve
 * `undefined` (o endpoint então responde 409, sem agendar um segundo Codex).
 *
 * O fake abaixo cobre exatamente as duas formas de query que `startRetry` usa
 * (read: select→eq→maybeSingle; guarded update: update→eq→in→select→maybeSingle)
 * e — crucialmente — avalia o `.in('status')` contra o estado VIVO no momento do
 * UPDATE, com um yield de microtask nos terminais para que ambas as leituras
 * entreguem o snapshot terminal ANTES de qualquer escrita comprometer o guard.
 */

type Row = Record<string, unknown>
type Filter = { op: 'eq' | 'in'; col: string; val: unknown }

class FakeQuery {
  private mode: 'select' | 'update' | 'insert' | null = null
  private payload: Row = {}
  private readonly filters: Filter[] = []
  private readonly rows: Map<string, Row>

  constructor(rows: Map<string, Row>) {
    this.rows = rows
  }

  select(): this {
    if (this.mode === null) this.mode = 'select'
    return this
  }
  update(payload: Row): this {
    this.mode = 'update'
    this.payload = payload
    return this
  }
  eq(col: string, val: unknown): this {
    this.filters.push({ op: 'eq', col, val })
    return this
  }
  in(col: string, val: unknown[]): this {
    this.filters.push({ op: 'in', col, val })
    return this
  }

  private matches(row: Row): boolean {
    return this.filters.every((filter) =>
      filter.op === 'eq' ? row[filter.col] === filter.val : (filter.val as unknown[]).includes(row[filter.col]),
    )
  }

  private find(): Row | undefined {
    for (const row of this.rows.values()) if (this.matches(row)) return row
    return undefined
  }

  async maybeSingle(): Promise<{ data: Row | null; error: null }> {
    // Yield: garante que as duas LEITURAS concorrentes resolvam (ambas terminal)
    // antes de qualquer UPDATE avaliar o guard `.in('status')` contra o estado vivo.
    await Promise.resolve()
    if (this.mode === 'update') {
      const target = this.find()
      if (!target) return { data: null, error: null }
      Object.assign(target, this.payload)
      return { data: { ...target }, error: null }
    }
    const found = this.find()
    return { data: found ? { ...found } : null, error: null }
  }
}

function createFakeSupabase(rows: Map<string, Row>): SupabaseClient {
  return { from: () => new FakeQuery(rows) } as unknown as SupabaseClient
}

const TS = '2026-07-09T12:00:00.000Z'

function seedTerminalRow(status: 'failed' | 'succeeded' | 'cancelled'): Map<string, Row> {
  const rows = new Map<string, Row>()
  rows.set('job-1', {
    id: 'job-1',
    workspace_id: 'ws-1',
    project_id: 'project-1',
    skill_id: 'offerbook',
    skill_hash: 'hash-1',
    status,
    attempt: 1,
    attempts: [{ attempt: 1, status, startedAt: TS, endedAt: TS }],
    steps: [{ id: 'codex', label: 'Executar Codex CLI', status: 'failed', timestamp: TS }],
    logs: [],
    input: { projectId: 'project-1', brief: {} },
    proposal: null,
    model: null,
    error: status === 'failed' ? { reason: 'boom', capabilityUnavailable: false } : null,
    lease_owner: null,
    lease_expires_at: null,
    created_at: TS,
    updated_at: TS,
  })
  return rows
}

describe('supabase skill-run job store — atomic retry guard (QA-W2B1-01)', () => {
  it('two concurrent retries of a terminal job yield exactly one queued attempt; the loser is undefined', async () => {
    const rows = seedTerminalRow('failed')
    const store = createSupabaseSkillRunJobStore(createFakeSupabase(rows), { now: () => TS })

    const [a, b] = await Promise.all([store.startRetry('job-1'), store.startRetry('job-1')])

    const winners = [a, b].filter((result): result is SkillRunJobRecord => result !== undefined)
    const losers = [a, b].filter((result) => result === undefined)
    // Exatamente um vencedor (agenda 1 run) e um perdedor (→ 409, sem duplicar).
    expect(winners).toHaveLength(1)
    expect(losers).toHaveLength(1)

    // O vencedor abriu a tentativa #2 em `queued`; o perdedor não reagendou nada.
    expect(winners[0]?.status).toBe('queued')
    expect(winners[0]?.attempt).toBe(2)

    // A linha persistida reflete exatamente UM retry (queued, tentativa 2).
    const persisted = rows.get('job-1')!
    expect(persisted.status).toBe('queued')
    expect(persisted.attempt).toBe(2)
  })

  it('a retry of an already-retried (now queued) job is rejected (undefined)', async () => {
    const rows = seedTerminalRow('failed')
    const store = createSupabaseSkillRunJobStore(createFakeSupabase(rows), { now: () => TS })

    const first = await store.startRetry('job-1')
    expect(first?.status).toBe('queued')

    // Segundo retry sequencial: o job já não é terminal → guard rejeita.
    const second = await store.startRetry('job-1')
    expect(second).toBeUndefined()
  })

  it('startRetry of a missing job returns undefined', async () => {
    const store = createSupabaseSkillRunJobStore(createFakeSupabase(new Map()), { now: () => TS })
    expect(await store.startRetry('nope')).toBeUndefined()
  })
})

/**
 * Guard atômico das transições TERMINAIS (`complete`/`fail`) — Plan 001.
 *
 * Fechar um job é um compare-and-swap owner-aware: o UPDATE carrega
 * `.eq('status','running').eq('lease_owner', owner)`, então só o executor que
 * AINDA detém o lease sobre um job vivo consegue gravar a proposal. Quem perdeu o
 * direito (job cancelado pelo operador, lease reivindicado por outro worker) bate
 * em zero linhas e recebe `undefined` — e o worker, por contrato, não publica
 * `done`/`failed` nesse caso. É isso que impede um runner desobediente de
 * ressuscitar como `succeeded` um run que o operador rejeitou.
 */

const COMPLETION: SkillRunCompletion = {
  proposal: { summary: 'ok', resultMarkdown: '# r', artifacts: [], fields: [], questions: [], warnings: [] },
  skillHash: 'hash-2',
  model: 'test-model',
}

function seedRunningRow(owner: string | null, status = 'running'): Map<string, Row> {
  const rows = new Map<string, Row>()
  rows.set('job-1', {
    id: 'job-1',
    workspace_id: 'ws-1',
    project_id: 'project-1',
    skill_id: 'offerbook',
    skill_hash: null,
    status,
    attempt: 1,
    attempts: [{ attempt: 1, status: 'running', startedAt: TS }],
    steps: [],
    logs: [],
    input: { projectId: 'project-1', brief: {} },
    proposal: null,
    model: null,
    error: null,
    lease_owner: owner,
    lease_expires_at: '2026-07-09T12:30:00.000Z',
    created_at: TS,
    updated_at: TS,
  })
  return rows
}

describe('supabase skill-run job store — owner-aware terminal guard (Plan 001)', () => {
  it('o owner do lease vence: complete grava a proposal e limpa o lease', async () => {
    const rows = seedRunningRow('worker-a')
    const store = createSupabaseSkillRunJobStore(createFakeSupabase(rows), { now: () => TS })

    const winner = await store.complete('job-1', 'worker-a', COMPLETION)

    expect(winner?.status).toBe('succeeded')
    expect(winner?.proposal?.summary).toBe('ok')
    expect(winner?.leaseOwner).toBeNull()
    expect(rows.get('job-1')?.status).toBe('succeeded')
  })

  it('o owner errado perde: complete não sobrescreve o job de outro worker', async () => {
    // O lease foi reivindicado por worker-b (recovery); worker-a resolve tarde.
    const rows = seedRunningRow('worker-b')
    const store = createSupabaseSkillRunJobStore(createFakeSupabase(rows), { now: () => TS })

    expect(await store.complete('job-1', 'worker-a', COMPLETION)).toBeUndefined()

    // A linha continua sendo de worker-b, sem proposal do executor obsoleto.
    const persisted = rows.get('job-1')!
    expect(persisted.status).toBe('running')
    expect(persisted.lease_owner).toBe('worker-b')
    expect(persisted.proposal).toBeNull()
  })

  it('um job cancelado nunca volta a succeeded (nem a failed)', async () => {
    const rows = seedRunningRow(null, 'cancelled')
    const store = createSupabaseSkillRunJobStore(createFakeSupabase(rows), { now: () => TS })

    expect(await store.complete('job-1', 'worker-a', COMPLETION)).toBeUndefined()
    expect(await store.fail('job-1', 'worker-a', { reason: 'boom', capabilityUnavailable: false })).toBeUndefined()

    const persisted = rows.get('job-1')!
    expect(persisted.status).toBe('cancelled')
    expect(persisted.proposal).toBeNull()
    expect(persisted.error).toBeNull()
  })

  it('duas finalizações concorrentes do mesmo owner produzem exatamente um vencedor', async () => {
    const rows = seedRunningRow('worker-a')
    const store = createSupabaseSkillRunJobStore(createFakeSupabase(rows), { now: () => TS })

    // complete e fail correndo juntos (ex.: resolução tardia vs. timeout): o CAS
    // deixa passar UM — o segundo encontra o job já não-`running` e perde.
    const [completed, failed] = await Promise.all([
      store.complete('job-1', 'worker-a', COMPLETION),
      store.fail('job-1', 'worker-a', { reason: 'timeout', capabilityUnavailable: false }),
    ])

    const winners = [completed, failed].filter(
      (result): result is SkillRunJobRecord => result !== undefined,
    )
    expect(winners).toHaveLength(1)
    // O estado persistido é exatamente o do vencedor — sem escrita mista.
    expect(rows.get('job-1')?.status).toBe(winners[0]?.status)
  })

  it('complete de um job inexistente retorna undefined', async () => {
    const store = createSupabaseSkillRunJobStore(createFakeSupabase(new Map()), { now: () => TS })
    expect(await store.complete('nope', 'worker-a', COMPLETION)).toBeUndefined()
  })

  it('cancel que perde o CAS devolve undefined — nunca o snapshot obsoleto `running`', async () => {
    const rows = seedRunningRow('worker-a')
    const store = createSupabaseSkillRunJobStore(createFakeSupabase(rows), { now: () => TS })

    // complete e cancel correndo: ambos leem o job `running` e ambos computam sua
    // transição, mas só UM UPDATE guardado casa. O perdedor NÃO pode devolver o
    // snapshot pré-update — senão o worker publicaria `cancelled` para um job que
    // o journal registra como `succeeded`.
    const [completed, cancelled] = await Promise.all([
      store.complete('job-1', 'worker-a', COMPLETION),
      store.cancel('job-1', 'cancelado pelo operador'),
    ])

    const winners = [completed, cancelled].filter(
      (result): result is SkillRunJobRecord => result !== undefined,
    )
    expect(winners).toHaveLength(1)
    // O cancel jamais devolve um registro não-terminal (o bug: devolvia `running`).
    expect(cancelled?.status).not.toBe('running')
    // O estado persistido é exatamente o do vencedor.
    expect(rows.get('job-1')?.status).toBe(winners[0]?.status)
  })

  it('cancel de um job já terminal devolve o registro real, sem ressuscitar nem re-rotular', async () => {
    const rows = seedTerminalRow('succeeded')
    const store = createSupabaseSkillRunJobStore(createFakeSupabase(rows), { now: () => TS })

    const result = await store.cancel('job-1', 'cancelado pelo operador')

    // Devolve o que o job REALMENTE é — o chamador vê `succeeded` e não trata isso
    // como um cancelamento bem-sucedido.
    expect(result?.status).toBe('succeeded')
    expect(rows.get('job-1')?.status).toBe('succeeded')
  })
})
