import { describe, expect, it } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  SKILL_RUN_JOB_JOURNAL_RPC,
  SKILL_RUN_JOB_JOURNAL_TABLE,
  SKILL_RUN_JOB_RETRY_RPC,
  SKILL_RUN_JOBS_TABLE,
  createSupabaseSkillRunJobStore,
} from './supabase-skill-job-store.js'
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
type Filter = { op: 'eq' | 'in' | 'gt'; col: string; val: unknown }

interface TerminalCall {
  p_job_id: string
  p_owner: string
  p_expected_attempt: number
  p_expected_journal_sequence?: number
  p_terminal_status: 'succeeded' | 'failed'
  p_proposal: Row | null
  p_skill_hash: string | null
  p_model: string | null
  p_error: Row | null
}

interface RetryCall {
  p_job_id: string
}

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
  insert(payload: Row): this {
    this.mode = 'insert'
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
  gt(col: string, val: unknown): this {
    this.filters.push({ op: 'gt', col, val })
    return this
  }

  private matches(row: Row): boolean {
    return this.filters.every((filter) => {
      if (filter.op === 'eq') return row[filter.col] === filter.val
      if (filter.op === 'in') return (filter.val as unknown[]).includes(row[filter.col])
      return String(row[filter.col]) > String(filter.val)
    })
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

  async single(): Promise<{ data: Row; error: null }> {
    if (this.mode !== 'insert') throw new Error('single only implemented for insert in this fake')
    const row: Row = {
      id: 'job-created',
      skill_hash: null,
      proposal: null,
      model: null,
      error: null,
      lease_owner: null,
      lease_expires_at: null,
      journal_sequence: 0,
      ...this.payload,
    }
    this.rows.set(String(row.id), row)
    return { data: { ...row }, error: null }
  }
}

function createFakeSupabase(
  rows: Map<string, Row>,
  options: {
    dbNow?: string
    terminalCalls?: TerminalCall[]
    retryCalls?: RetryCall[]
    journal?: Row[]
    journalRanges?: Array<[number, number]>
    onJournalRange?: () => void
  } = {},
): SupabaseClient {
  const dbNow = options.dbNow ?? TS
  return {
    from(tableName: string) {
      if (tableName === SKILL_RUN_JOBS_TABLE) return new FakeQuery(rows)
      if (tableName !== SKILL_RUN_JOB_JOURNAL_TABLE) throw new Error(`unexpected table ${tableName}`)
      let upperSequence = Number.POSITIVE_INFINITY
      const query = {
        select: () => query,
        eq: () => query,
        lte: (_column: string, value: number) => {
          upperSequence = value
          return query
        },
        order: () => query,
        range: async (from: number, to: number) => {
          options.onJournalRange?.()
          options.journalRanges?.push([from, to])
          const page = (options.journal ?? [])
            .filter((entry) => Number(entry.sequence) <= upperSequence)
            .sort((left, right) => Number(left.sequence) - Number(right.sequence))
            .slice(from, to + 1)
          return { data: page.map((entry) => ({ ...entry })), error: null }
        },
      }
      return query
    },
    async rpc(name: string, args: TerminalCall | RetryCall) {
      if (name === SKILL_RUN_JOB_RETRY_RPC) {
        const retry = args as RetryCall
        options.retryCalls?.push(retry)
        await Promise.resolve()
        await Promise.resolve()
        const parent = rows.get(retry.p_job_id)
        const eligible =
          parent !== undefined &&
          ['succeeded', 'failed', 'cancelled'].includes(String(parent.status)) &&
          typeof parent.retry_eligible_until === 'string' &&
          parent.retry_eligible_until > dbNow
        if (!eligible) return { data: [], error: null }
        parent.status = 'queued'
        parent.attempt = Number(parent.attempt) + 1
        parent.proposal = null
        parent.error = null
        parent.lease_owner = null
        parent.lease_expires_at = null
        parent.retry_eligible_until = null
        parent.updated_at = dbNow
        return { data: [{ ...parent }], error: null }
      }
      if (name !== 'finalize_skill_run_job') throw new Error(`unexpected rpc ${name}`)
      const terminal = args as TerminalCall
      options.terminalCalls?.push(terminal)
      // Modela a ida ao PostgreSQL: permite que um cancel concorrente faça sua
      // leitura antes de o UPDATE terminal avaliar o estado vivo.
      await Promise.resolve()
      await Promise.resolve()
      const parent = rows.get(terminal.p_job_id)
      const fenced =
        parent?.status === 'running' &&
        parent.lease_owner === terminal.p_owner &&
        parent.attempt === terminal.p_expected_attempt &&
        (terminal.p_expected_journal_sequence === undefined ||
          Number(parent.journal_sequence ?? 0) === terminal.p_expected_journal_sequence) &&
        typeof parent.lease_expires_at === 'string' &&
        parent.lease_expires_at > dbNow
      if (!fenced) return { data: [], error: null }

      parent.status = terminal.p_terminal_status
      parent.attempts = (parent.attempts as Row[]).map((attempt) =>
        attempt.status === 'running' && attempt.attempt === terminal.p_expected_attempt
          ? {
              ...attempt,
              status: terminal.p_terminal_status,
              endedAt: dbNow,
              ...(terminal.p_terminal_status === 'failed'
                ? { reason: terminal.p_error?.reason }
                : {}),
            }
          : attempt,
      )
      if (terminal.p_terminal_status === 'succeeded') {
        parent.proposal = terminal.p_proposal
        parent.skill_hash = terminal.p_skill_hash
        parent.model = terminal.p_model
        parent.error = null
      } else {
        parent.error = terminal.p_error
      }
      parent.lease_owner = null
      parent.lease_expires_at = null
      parent.updated_at = dbNow
      return { data: [{ ...parent }], error: null }
    },
  } as unknown as SupabaseClient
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
    retry_eligible_until: '2026-07-10T12:00:00.000Z',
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

  it('permite retry somente enquanto a janela autoritativa do banco está vigente', async () => {
    const rows = seedTerminalRow('failed')
    rows.get('job-1')!.retry_eligible_until = '2026-07-10T12:00:00.000Z'
    const store = createSupabaseSkillRunJobStore(createFakeSupabase(rows), { now: () => TS })

    expect((await store.startRetry('job-1'))?.status).toBe('queued')
  })

  it('rejeita retry depois de retry_eligible_until, alinhado à elegibilidade da retenção', async () => {
    const rows = seedTerminalRow('failed')
    rows.get('job-1')!.retry_eligible_until = '2026-07-08T12:00:00.000Z'
    const store = createSupabaseSkillRunJobStore(createFakeSupabase(rows), { now: () => TS })

    expect(await store.startRetry('job-1')).toBeUndefined()
    expect(rows.get('job-1')?.status).toBe('failed')
  })

  it('não envia relógio da aplicação ao RPC de retry', async () => {
    const rows = seedTerminalRow('failed')
    const retryCalls: RetryCall[] = []
    const store = createSupabaseSkillRunJobStore(createFakeSupabase(rows, { retryCalls }), {
      now: () => '2099-01-01T00:00:00.000Z',
    })

    expect((await store.startRetry('job-1'))?.status).toBe('queued')
    expect(retryCalls).toEqual([{ p_job_id: 'job-1' }])
  })
})

/**
 * Guard atômico das transições TERMINAIS (`complete`/`fail`) — Plan 001.
 *
 * Fechar um job é um compare-and-swap dentro do PostgreSQL: o RPC executa um
 * único UPDATE fenced por status, owner, tentativa e `lease_expires_at > now()`
 * no relógio do banco. O adapter nunca usa o relógio da aplicação para decidir
 * o fence terminal.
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
  it('redige input antes do INSERT service-role e proposal antes do RPC terminal', async () => {
    const rows = new Map<string, Row>()
    const client = createFakeSupabase(rows)
    const store = createSupabaseSkillRunJobStore(client, { now: () => TS })
    const rawCredential = 'SYNTHETIC_CREDENTIAL_TEST_ONLY'

    const created = await store.create({
      workspaceId: 'ws-1', projectId: 'project-1', skillId: 'offerbook',
      input: {
        projectId: 'project-1',
        brief: { authorization: rawCredential, hash: 'a'.repeat(64), origin: 'brief/source.json' },
        operatorInput: 'person@example.invalid',
      },
    })
    expect(JSON.stringify(created.input)).not.toContain(rawCredential)
    expect(JSON.stringify(created.input)).not.toContain('person@example.invalid')
    expect(JSON.stringify(created.input)).toContain('brief/source.json')

    const runningRows = seedRunningRow('worker-a')
    const terminalCalls: TerminalCall[] = []
    const runningStore = createSupabaseSkillRunJobStore(createFakeSupabase(runningRows, { terminalCalls }), { now: () => TS })
    await runningStore.complete('job-1', 'worker-a', 1, {
      ...COMPLETION,
      proposal: { ...COMPLETION.proposal, summary: `authorization=${rawCredential}` },
    })
    expect(JSON.stringify(terminalCalls[0]?.p_proposal)).not.toContain(rawCredential)
    expect(JSON.stringify(terminalCalls[0]?.p_proposal)).toContain('[REDACTED:credential]')
  })

  it('o owner do lease vence: complete grava a proposal e limpa o lease', async () => {
    const rows = seedRunningRow('worker-a')
    const terminalCalls: TerminalCall[] = []
    const store = createSupabaseSkillRunJobStore(createFakeSupabase(rows, { terminalCalls }), { now: () => TS })

    const winner = await store.complete('job-1', 'worker-a', 1, COMPLETION)

    expect(winner?.status).toBe('succeeded')
    expect(winner?.proposal?.summary).toBe('ok')
    expect(winner?.leaseOwner).toBeNull()
    expect(rows.get('job-1')?.status).toBe('succeeded')
    expect(terminalCalls).toHaveLength(1)
    expect(terminalCalls[0]?.p_terminal_status).toBe('succeeded')
    expect(terminalCalls[0]?.p_expected_journal_sequence).toBe(0)
  })

  it('o owner do lease vence: fail grava o erro e limpa o lease', async () => {
    const rows = seedRunningRow('worker-a')
    const store = createSupabaseSkillRunJobStore(createFakeSupabase(rows), { now: () => TS })

    const winner = await store.fail('job-1', 'worker-a', 1, {
      reason: 'runner falhou',
      capabilityUnavailable: false,
    })

    expect(winner?.status).toBe('failed')
    expect(winner?.error?.reason).toBe('runner falhou')
    expect(winner?.attempts[0]?.status).toBe('failed')
    expect(winner?.leaseOwner).toBeNull()
  })

  it('o owner errado perde: complete não sobrescreve o job de outro worker', async () => {
    // O lease foi reivindicado por worker-b (recovery); worker-a resolve tarde.
    const rows = seedRunningRow('worker-b')
    const store = createSupabaseSkillRunJobStore(createFakeSupabase(rows), { now: () => TS })

    expect(await store.complete('job-1', 'worker-a', 1, COMPLETION)).toBeUndefined()

    // A linha continua sendo de worker-b, sem proposal do executor obsoleto.
    const persisted = rows.get('job-1')!
    expect(persisted.status).toBe('running')
    expect(persisted.lease_owner).toBe('worker-b')
    expect(persisted.proposal).toBeNull()
  })

  it('um job cancelado nunca volta a succeeded (nem a failed)', async () => {
    const rows = seedRunningRow(null, 'cancelled')
    const store = createSupabaseSkillRunJobStore(createFakeSupabase(rows), { now: () => TS })

    expect(await store.complete('job-1', 'worker-a', 1, COMPLETION)).toBeUndefined()
    expect(await store.fail('job-1', 'worker-a', 1, { reason: 'boom', capabilityUnavailable: false })).toBeUndefined()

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
      store.complete('job-1', 'worker-a', 1, COMPLETION),
      store.fail('job-1', 'worker-a', 1, { reason: 'timeout', capabilityUnavailable: false }),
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
    expect(await store.complete('nope', 'worker-a', 1, COMPLETION)).toBeUndefined()
  })

  it('a tentativa obsoleta não pode completar nem falhar o lease atual', async () => {
    const rows = seedRunningRow('worker-a')
    rows.get('job-1')!.attempt = 2
    const store = createSupabaseSkillRunJobStore(createFakeSupabase(rows), { now: () => TS })

    expect(await store.complete('job-1', 'worker-a', 1, COMPLETION)).toBeUndefined()
    expect(await store.fail('job-1', 'worker-a', 1, { reason: 'stale', capabilityUnavailable: false })).toBeUndefined()
    expect(rows.get('job-1')?.status).toBe('running')
    expect(rows.get('job-1')?.proposal).toBeNull()
  })

  it('um lease expirado não pode completar nem falhar e permanece recuperável', async () => {
    const rows = seedRunningRow('worker-a')
    rows.get('job-1')!.lease_expires_at = '2026-07-09T11:59:59.000Z'
    const store = createSupabaseSkillRunJobStore(createFakeSupabase(rows), { now: () => TS })

    expect(await store.complete('job-1', 'worker-a', 1, COMPLETION)).toBeUndefined()
    expect(await store.fail('job-1', 'worker-a', 1, { reason: 'late', capabilityUnavailable: false })).toBeUndefined()
    expect(rows.get('job-1')?.status).toBe('running')
    expect(rows.get('job-1')?.lease_owner).toBe('worker-a')
  })

  it('usa o relógio do DB e recusa lease expirado mesmo com o relógio da aplicação atrasado', async () => {
    const rows = seedRunningRow('worker-a')
    rows.get('job-1')!.lease_expires_at = '2026-07-09T11:59:59.000Z'
    const terminalCalls: TerminalCall[] = []
    const client = createFakeSupabase(rows, { dbNow: TS, terminalCalls })
    const store = createSupabaseSkillRunJobStore(client, {
      now: () => '2020-01-01T00:00:00.000Z',
    })

    expect(await store.complete('job-1', 'worker-a', 1, COMPLETION)).toBeUndefined()
    expect(await store.fail('job-1', 'worker-a', 1, { reason: 'late', capabilityUnavailable: false })).toBeUndefined()
    expect(terminalCalls.map((call) => call.p_terminal_status)).toEqual(['succeeded', 'failed'])
    expect(rows.get('job-1')?.status).toBe('running')
    expect(rows.get('job-1')?.proposal).toBeNull()
    expect(rows.get('job-1')?.error).toBeNull()
  })

  it('valida o snapshot antes do RPC e não fecha um job com gap retido', async () => {
    const rows = seedRunningRow('worker-a')
    rows.get('job-1')!.journal_sequence = 2
    const journal: Row[] = [{
      sequence: 1,
      attempt: 1,
      kind: 'log',
      entry: { level: 'info', message: 'sequence-1', timestamp: TS },
    }]
    const terminalCalls: TerminalCall[] = []
    const store = createSupabaseSkillRunJobStore(
      createFakeSupabase(rows, { journal, terminalCalls }),
      { now: () => TS },
    )

    await expect(store.complete('job-1', 'worker-a', 1, COMPLETION)).rejects.toThrow('journal gap')
    expect(terminalCalls).toEqual([])
    expect(rows.get('job-1')?.status).toBe('running')
    expect(rows.get('job-1')?.proposal).toBeNull()
    expect(rows.get('job-1')?.lease_owner).toBe('worker-a')
  })

  it('perde o terminal CAS quando um append avança o watermark após a validação', async () => {
    const rows = seedRunningRow('worker-a')
    rows.get('job-1')!.journal_sequence = 1
    const journal: Row[] = [{
      sequence: 1,
      attempt: 1,
      kind: 'log',
      entry: { level: 'info', message: 'validated', timestamp: TS },
    }]
    const terminalCalls: TerminalCall[] = []
    let appended = false
    const client = createFakeSupabase(rows, {
      journal,
      terminalCalls,
      onJournalRange() {
        if (appended) return
        appended = true
        rows.get('job-1')!.journal_sequence = 2
        journal.push({
          sequence: 2,
          attempt: 1,
          kind: 'log',
          entry: { level: 'info', message: 'concurrent', timestamp: TS },
        })
      },
    })
    const store = createSupabaseSkillRunJobStore(client, { now: () => TS })

    expect(await store.complete('job-1', 'worker-a', 1, COMPLETION)).toBeUndefined()
    expect(terminalCalls[0]?.p_expected_journal_sequence).toBe(1)
    expect(rows.get('job-1')?.status).toBe('running')
    expect(rows.get('job-1')?.proposal).toBeNull()
    expect(rows.get('job-1')?.journal_sequence).toBe(2)
  })

  it('cancel que perde o CAS devolve undefined — nunca o snapshot obsoleto `running`', async () => {
    const rows = seedRunningRow('worker-a')
    const store = createSupabaseSkillRunJobStore(createFakeSupabase(rows), { now: () => TS })

    // complete e cancel correndo: ambos leem o job `running` e ambos computam sua
    // transição, mas só UM UPDATE guardado casa. O perdedor NÃO pode devolver o
    // snapshot pré-update — senão o worker publicaria `cancelled` para um job que
    // o journal registra como `succeeded`.
    const [completed, cancelled] = await Promise.all([
      store.complete('job-1', 'worker-a', 1, COMPLETION),
      store.cancel('job-1', 'cancelado pelo operador'),
    ])

    const winners = [completed, cancelled?.transitioned ? cancelled.record : undefined].filter(
      (result): result is SkillRunJobRecord => result !== undefined,
    )
    expect(winners).toHaveLength(1)
    // O cancel jamais devolve um registro não-terminal (o bug: devolvia `running`).
    expect(cancelled?.record.status).not.toBe('running')
    // O estado persistido é exatamente o do vencedor.
    expect(rows.get('job-1')?.status).toBe(winners[0]?.status)
  })

  it('cancel de um job já terminal devolve o registro real, sem ressuscitar nem re-rotular', async () => {
    const rows = seedTerminalRow('succeeded')
    const store = createSupabaseSkillRunJobStore(createFakeSupabase(rows), { now: () => TS })

    const result = await store.cancel('job-1', 'cancelado pelo operador')

    // Devolve o que o job REALMENTE é — o chamador vê `succeeded` e não trata isso
    // como um cancelamento bem-sucedido.
    expect(result).toMatchObject({ transitioned: false, record: { status: 'succeeded' } })
    expect(rows.get('job-1')?.status).toBe('succeeded')
  })

  it('cancel Supabase distingue CAS vencedor de replay já cancelled', async () => {
    const rows = seedRunningRow('worker-a')
    const store = createSupabaseSkillRunJobStore(createFakeSupabase(rows), { now: () => TS })

    const first = await store.cancel('job-1', 'cancelado pelo operador')
    const replay = await store.cancel('job-1', 'cancelado novamente')

    expect(first).toMatchObject({ transitioned: true, record: { status: 'cancelled' } })
    expect(replay).toMatchObject({ transitioned: false, record: { status: 'cancelled' } })
  })
})

interface JournalCall {
  p_job_id: string
  p_owner: string
  p_expected_attempt: number
  p_kind: 'log' | 'step'
  p_entry: Row
}

function createJournalSupabase(
  rows: Map<string, Row>,
  journal: Row[],
  calls: JournalCall[],
  ranges: Array<[number, number]> = [],
  onRange?: () => void,
): SupabaseClient {
  return {
    from(tableName: string) {
      if (tableName === SKILL_RUN_JOBS_TABLE) return new FakeQuery(rows)
      if (tableName !== SKILL_RUN_JOB_JOURNAL_TABLE) throw new Error(`unexpected table ${tableName}`)
      let upperSequence = Number.POSITIVE_INFINITY
      const query = {
        select: () => query,
        eq: () => query,
        lte: (_column: string, value: number) => {
          upperSequence = value
          return query
        },
        order: () => query,
        range: async (from: number, to: number) => {
          onRange?.()
          ranges.push([from, to])
          const page = journal
            .filter((entry) => Number(entry.sequence) <= upperSequence)
            .sort((left, right) => Number(left.sequence) - Number(right.sequence))
            // Simulate PostgREST max_rows=1000 even when a caller asks for more.
            .slice(from, Math.min(to + 1, from + 1000))
          return { data: page.map((entry) => ({ ...entry })), error: null }
        },
      }
      return query
    },
    async rpc(name: string, args: JournalCall) {
      if (name !== SKILL_RUN_JOB_JOURNAL_RPC) throw new Error(`unexpected rpc ${name}`)
      calls.push(args)
      const parent = rows.get(args.p_job_id)
      const fenced =
        parent?.status === 'running' &&
        parent.lease_owner === args.p_owner &&
        parent.attempt === args.p_expected_attempt &&
        typeof parent.lease_expires_at === 'string' &&
        parent.lease_expires_at > TS
      if (!fenced) return { data: null, error: null }
      const sequence = Number(parent.journal_sequence ?? 0) + 1
      parent.journal_sequence = sequence
      journal.push({
        job_id: args.p_job_id,
        sequence,
        attempt: Number(parent?.attempt ?? 1),
        kind: args.p_kind,
        entry: args.p_entry,
        created_at: TS,
      })
      return { data: sequence, error: null }
    },
  } as unknown as SupabaseClient
}

describe('supabase skill-run job store — append-efficient journal (Story 18.W1.3)', () => {
  it('redige o log antes do RPC append e registra policy/categoria/contagem sem o valor removido', async () => {
    const rows = seedRunningRow('worker-a')
    const calls: JournalCall[] = []
    const store = createSupabaseSkillRunJobStore(createJournalSupabase(rows, [], calls), { now: () => TS })
    const rawCredential = 'SYNTHETIC_CREDENTIAL_TEST_ONLY'

    await store.recordLog('job-1', 'worker-a', 1, {
      level: 'info', message: `authorization=${rawCredential}`, timestamp: TS,
    })

    const persisted = JSON.stringify(calls[0]?.p_entry)
    expect(persisted).not.toContain(rawCredential)
    expect(persisted).toContain('[REDACTED:credential]')
    expect(persisted).toContain('policy=central-evidence-redaction.v1')
    expect(persisted).not.toContain('/Users/')
  })

  it('records logs and steps through constant-size RPC appends without loading or rewriting parent arrays', async () => {
    const rows = seedRunningRow('worker-a')
    const calls: JournalCall[] = []
    const journal: Row[] = []
    const store = createSupabaseSkillRunJobStore(createJournalSupabase(rows, journal, calls), { now: () => TS })

    await Promise.all([
      store.recordLog('job-1', 'worker-a', 1, { level: 'info', message: 'primeira', timestamp: TS }),
      store.recordStep('job-1', 'worker-a', 1, { id: 'codex', label: 'Codex', status: 'running', timestamp: TS }),
      store.recordLog('job-1', 'worker-a', 1, { level: 'info', message: 'segunda', timestamp: TS }),
    ])

    expect(calls.map((call) => call.p_kind)).toEqual(['log', 'step', 'log'])
    expect(journal.map((entry) => entry.sequence)).toEqual([1, 2, 3])
    expect(rows.get('job-1')?.logs).toEqual([])
    expect(rows.get('job-1')?.steps).toEqual([])
  })

  it('derives an ordered recovery snapshot and keeps only the latest step state for the current attempt', async () => {
    const rows = seedRunningRow('worker-b')
    rows.get('job-1')!.attempt = 2
    rows.get('job-1')!.journal_sequence = 5
    const journal: Row[] = [
      { sequence: 1, attempt: 1, kind: 'step', entry: { id: 'old', label: 'Old', status: 'done' } },
      { sequence: 2, attempt: 1, kind: 'log', entry: { level: 'info', message: 'tentativa 1', timestamp: TS } },
      { sequence: 3, attempt: 2, kind: 'step', entry: { id: 'codex', label: 'Codex', status: 'running' } },
      { sequence: 4, attempt: 2, kind: 'log', entry: { level: 'info', message: 'tentativa 2', timestamp: TS } },
      { sequence: 5, attempt: 2, kind: 'step', entry: { id: 'codex', label: 'Codex', status: 'done' } },
    ]
    const store = createSupabaseSkillRunJobStore(createJournalSupabase(rows, journal, []), { now: () => TS })

    const recovered = await store.get('job-1')

    expect(recovered?.steps).toEqual([{ id: 'codex', label: 'Codex', status: 'done' }])
    expect(recovered?.logs.map((line) => line.message)).toEqual(['tentativa 1', 'tentativa 2'])
  })

  it('redacts legacy journal entries while hydrating a Supabase read snapshot', async () => {
    const rawCredential = 'SYNTHETIC_LEGACY_JOURNAL_TOKEN_ONLY'
    const rows = seedRunningRow('worker-b')
    rows.get('job-1')!.journal_sequence = 2
    const journal: Row[] = [
      { sequence: 1, attempt: 1, kind: 'step', entry: { id: 'codex', label: `accessToken=${rawCredential}`, status: 'running', timestamp: TS } },
      { sequence: 2, attempt: 1, kind: 'log', entry: { level: 'info', message: `authorization=${rawCredential}`, timestamp: TS } },
    ]
    const store = createSupabaseSkillRunJobStore(createJournalSupabase(rows, journal, []), { now: () => TS })

    const recovered = await store.get('job-1')
    const serialized = JSON.stringify(recovered)
    expect(serialized).not.toContain(rawCredential)
    expect(serialized).toContain('[REDACTED:credential]')
  })

  it('allocates a unique monotonic sequence under 100 concurrent appends', async () => {
    const rows = seedRunningRow('worker-a')
    const journal: Row[] = []
    const store = createSupabaseSkillRunJobStore(createJournalSupabase(rows, journal, []), { now: () => TS })

    await Promise.all(
      Array.from({ length: 100 }, (_, index) =>
        store.recordLog('job-1', 'worker-a', 1, { level: 'info', message: `line-${index}`, timestamp: TS }),
      ),
    )

    expect(journal.map((entry) => entry.sequence)).toEqual(Array.from({ length: 100 }, (_, index) => index + 1))
  })

  it.each([
    ['stale owner', 'worker-stale', 2, 'running', '2026-07-09T12:30:00.000Z'],
    ['old attempt', 'worker-a', 1, 'running', '2026-07-09T12:30:00.000Z'],
    ['terminal job', 'worker-a', 2, 'succeeded', null],
    ['expired lease', 'worker-a', 2, 'running', '2026-07-09T11:59:59.000Z'],
  ])('rejects %s before appending', async (_case, owner, attempt, status, leaseExpiresAt) => {
    const rows = seedRunningRow('worker-a', status)
    rows.get('job-1')!.attempt = 2
    rows.get('job-1')!.lease_expires_at = leaseExpiresAt
    const journal: Row[] = []
    const store = createSupabaseSkillRunJobStore(createJournalSupabase(rows, journal, []), { now: () => TS })

    const appended = await store.recordLog('job-1', owner, attempt, {
      level: 'warn',
      message: 'must-not-land',
      timestamp: TS,
    })

    expect(appended).toBe(false)
    expect(journal).toEqual([])
    expect(rows.get('job-1')?.journal_sequence).toBeUndefined()
  })

  it('paginates deterministically beyond PostgREST max_rows and reads exactly the captured sequence', async () => {
    const rows = seedRunningRow('worker-a')
    rows.get('job-1')!.journal_sequence = 1_205
    const journal = Array.from({ length: 1_205 }, (_, index) => ({
      sequence: index + 1,
      attempt: 1,
      kind: 'log',
      entry: { level: 'info', message: `line-${index + 1}`, timestamp: TS },
    }))
    const ranges: Array<[number, number]> = []
    const store = createSupabaseSkillRunJobStore(createJournalSupabase(rows, journal, [], ranges), { now: () => TS })

    const recovered = await store.get('job-1')

    expect(recovered?.logs).toHaveLength(1_205)
    expect(recovered?.logs.at(-1)?.message).toBe('line-1205')
    expect(ranges).toEqual([[0, 499], [500, 999], [1000, 1204]])
  })

  it('fails closed when a retained sequence is missing instead of returning a partial snapshot', async () => {
    const rows = seedRunningRow('worker-a')
    rows.get('job-1')!.journal_sequence = 3
    const journal: Row[] = [
      { sequence: 1, attempt: 1, kind: 'log', entry: { level: 'info', message: 'one', timestamp: TS } },
      { sequence: 3, attempt: 1, kind: 'log', entry: { level: 'info', message: 'three', timestamp: TS } },
    ]
    const store = createSupabaseSkillRunJobStore(createJournalSupabase(rows, journal, []), { now: () => TS })

    await expect(store.get('job-1')).rejects.toThrow('journal gap')
  })

  it('rejects entries above the bounded payload before calling the RPC', async () => {
    const rows = seedRunningRow('worker-a')
    const calls: JournalCall[] = []
    const store = createSupabaseSkillRunJobStore(createJournalSupabase(rows, [], calls), { now: () => TS })

    await expect(
      store.recordLog('job-1', 'worker-a', 1, {
        level: 'info',
        message: 'x'.repeat(300_000),
        timestamp: TS,
      }),
    ).rejects.toThrow('payload exceeds')
    expect(calls).toEqual([])
  })
})
