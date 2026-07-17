import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cancelSkillRun,
  computeSkillRunProgress,
  executeLocalSkill,
  getSkillRunView,
  observeSkillRun,
  parseSkillRunView,
  retrySkillRun,
  startSkillRun,
  type EventSourceLike,
  type SkillRunStepView,
  type SkillRunView,
} from './skill-runtime';
import { createSkillRunEventBus, type SkillRunEvent } from '../../server/jobs/events.js';

function jsonResponse(body: unknown, init: { ok?: boolean; status?: number } = {}): Response {
  return {
    ok: init.ok ?? true,
    status: init.status ?? 200,
    json: async () => body,
  } as unknown as Response;
}

function view(overrides: Partial<SkillRunView> = {}): SkillRunView {
  return {
    jobId: 'job-1',
    skillId: 'offerbook',
    status: 'running',
    attempt: 1,
    attempts: [],
    steps: [],
    logs: [],
    proposal: null,
    skillHash: null,
    model: null,
    error: null,
    updatedAt: '2026-07-09T12:00:00.000Z',
    ...overrides,
  };
}

const SUCCEEDED = view({
  status: 'succeeded',
  proposal: { summary: 'ok', resultMarkdown: '# r', artifacts: [], fields: [], questions: [], warnings: [] },
  skillHash: 'hash-1',
  model: 'test-model',
});

/** Fake EventSource that lets the test emit named frames. */
class FakeEventSource implements EventSourceLike {
  readonly listeners = new Map<string, (event: { data?: string; lastEventId?: string }) => void>();
  closed = false;
  addEventListener(type: string, listener: (event: { data?: string; lastEventId?: string }) => void): void {
    this.listeners.set(type, listener);
  }
  close(): void {
    this.closed = true;
  }
  emit(type: string, payload?: unknown, lastEventId?: string): void {
    this.listeners.get(type)?.({
      data: payload === undefined ? undefined : JSON.stringify({ type, payload }),
      lastEventId,
    });
  }
}

describe('skill-runtime client', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('startSkillRun returns jobId + status on 202 (AC1)', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ jobId: 'job-1', status: 'queued' }, { status: 202 }));
    const result = await startSkillRun('offerbook', { projectId: 'project-1', brief: {} });
    expect(result).toEqual({ jobId: 'job-1', status: 'queued' });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/local/skills/offerbook/run',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('startSkillRun throws the treatable message on error', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ message: 'Runner local desabilitado.' }, { ok: false, status: 503 }));
    await expect(startSkillRun('offerbook', { projectId: 'project-1', brief: {} })).rejects.toThrow('desabilitado');
  });

  it('getSkillRunView, cancelSkillRun and retrySkillRun hit the right endpoints', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(view()));
    expect((await getSkillRunView('job-1')).jobId).toBe('job-1');

    fetchMock.mockResolvedValueOnce(jsonResponse({ ok: true }));
    await cancelSkillRun('job-1');
    expect(fetchMock).toHaveBeenLastCalledWith('/api/local/skill-runs/job-1/cancel', expect.objectContaining({ method: 'POST' }));

    fetchMock.mockResolvedValueOnce(jsonResponse({ jobId: 'job-1', attempt: 2, status: 'queued' }));
    expect(await retrySkillRun('job-1')).toMatchObject({ attempt: 2 });
  });

  it('fails closed when the authoritative projection is bound to another job or is structurally inconsistent', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(view({ jobId: 'job-foreign' })));
    await expect(getSkillRunView('job-1')).rejects.toThrow(/job solicitado/i);

    expect(() => parseSkillRunView(view({
      status: 'succeeded',
      proposal: null,
      skillHash: null,
      model: null,
      attempts: [{ attempt: 1, status: 'succeeded', startedAt: '2026-07-09T12:00:00.000Z' }],
    }), 'job-1')).toThrow(/terminal succeeded/i);
    expect(() => parseSkillRunView(view({
      status: 'cancelled',
      attempts: [
        { attempt: 1, status: 'cancelled', startedAt: '2026-07-09T12:00:00.000Z' },
        { attempt: 1, status: 'cancelled', startedAt: '2026-07-09T12:01:00.000Z' },
      ],
    }), 'job-1')).toThrow(/tentativas/i);
  });

  it('rejects a foreign SSE terminal instead of confirming it in the UI', () => {
    const source = new FakeEventSource();
    const onDone = vi.fn();
    const onRecoveryError = vi.fn();
    observeSkillRun('job-1', { onDone, onRecoveryError }, { eventSourceFactory: () => source });

    source.emit('done', {
      jobId: 'job-foreign', proposal: SUCCEEDED.proposal, skillHash: 'hash-1', model: 'test-model',
    }, '1');

    expect(onDone).not.toHaveBeenCalled();
    expect(onRecoveryError).toHaveBeenCalledOnce();
    expect(source.closed).toBe(true);
  });

  it('observeSkillRun delivers snapshot/progress/done over SSE and closes (AC3)', () => {
    const source = new FakeEventSource();
    const onSnapshot = vi.fn();
    const onProgress = vi.fn();
    const onDone = vi.fn();
    observeSkillRun('job-1', { onSnapshot, onProgress, onDone }, { eventSourceFactory: () => source });

    source.emit('snapshot', view());
    source.emit('progress', { jobId: 'job-1', status: 'running', attempt: 1, step: { id: 'codex', label: 'Executar', status: 'running', timestamp: 't' }, timestamp: 't' });
    source.emit('done', { jobId: 'job-1', proposal: SUCCEEDED.proposal, skillHash: 'hash-1', model: 'test-model' });

    expect(onSnapshot).toHaveBeenCalledOnce();
    expect(onProgress).toHaveBeenCalledOnce();
    expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ jobId: 'job-1', skillHash: 'hash-1' }));
    expect(source.closed).toBe(true);
  });

  it('observeSkillRun reports a terminal cancelled snapshot even when the job has no error payload', () => {
    const source = new FakeEventSource();
    const onError = vi.fn();
    observeSkillRun('job-1', { onError }, { eventSourceFactory: () => source });

    source.emit('snapshot', view({
      status: 'cancelled',
      attempts: [{
        attempt: 1,
        status: 'cancelled',
        reason: 'cancelado no teste',
        startedAt: '2026-07-09T12:00:00.000Z',
        endedAt: '2026-07-09T12:00:01.000Z',
      }],
    }));

    expect(onError).toHaveBeenCalledWith(
      { reason: 'cancelado no teste', capabilityUnavailable: false },
      'cancelled',
    );
    expect(source.closed).toBe(true);
  });

  it('keeps SSE primary while heartbeat remains healthy and never starts polling', async () => {
    vi.useFakeTimers();
    const source = new FakeEventSource();
    const onSnapshot = vi.fn();
    const onTransportChange = vi.fn();

    const stop = observeSkillRun(
      'job-1',
      { onSnapshot, onTransportChange },
      {
        eventSourceFactory: () => source,
        transport: { heartbeatTimeoutMs: 1_000, pollIntervalMs: 50, reconnectBaseDelayMs: 25, reconnectMaxDelayMs: 100 },
      },
    );
    source.emit('open');
    source.emit('snapshot', view());
    await vi.advanceTimersByTimeAsync(900);
    source.emit('heartbeat', { timestamp: '2026-07-14T00:00:00.000Z' });
    await vi.advanceTimersByTimeAsync(900);

    expect(onSnapshot).toHaveBeenCalledWith(expect.objectContaining({ status: 'running' }));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(onTransportChange).toHaveBeenCalledWith('streaming', 'stream-open');
    stop();
    vi.useRealTimers();
  });

  it('degrades on heartbeat loss, polls, reconnects by cursor and stops polling after stream recovery', async () => {
    vi.useFakeTimers();
    const sources = [new FakeEventSource(), new FakeEventSource()];
    const urls: string[] = [];
    const onProgress = vi.fn();
    const onTransportChange = vi.fn();
    fetchMock.mockResolvedValue(jsonResponse(view({ status: 'running' })));

    const stop = observeSkillRun(
      'job-1',
      { onProgress, onTransportChange },
      {
        eventSourceFactory: (url) => {
          urls.push(url);
          return sources[urls.length - 1]!;
        },
        transport: { heartbeatTimeoutMs: 100, pollIntervalMs: 20, reconnectBaseDelayMs: 40, reconnectMaxDelayMs: 80 },
      },
    );
    sources[0].emit('open');
    sources[0].emit('progress', { jobId: 'job-1', status: 'running', attempt: 1, timestamp: 't' }, '7');
    await vi.advanceTimersByTimeAsync(101);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(onTransportChange).toHaveBeenCalledWith('degraded', 'heartbeat-timeout');

    await vi.advanceTimersByTimeAsync(40);
    expect(urls[1]).toContain('cursor=7');
    sources[1].emit('open');
    const pollsAtRecovery = fetchMock.mock.calls.length;
    await vi.advanceTimersByTimeAsync(60);

    expect(fetchMock).toHaveBeenCalledTimes(pollsAtRecovery);
    expect(onTransportChange).toHaveBeenCalledWith('streaming', 'stream-open');
    stop();
    vi.useRealTimers();
  });

  it('deduplicates cursor events across reconnect and emits a terminal result exactly once across channels', async () => {
    vi.useFakeTimers();
    const sources = [new FakeEventSource(), new FakeEventSource()];
    let sourceIndex = 0;
    const onProgress = vi.fn();
    const onDone = vi.fn();
    let resolvePoll!: (response: Response) => void;
    fetchMock.mockReturnValueOnce(new Promise<Response>((resolve) => {
      resolvePoll = resolve;
    }));

    observeSkillRun(
      'job-1',
      { onProgress, onDone },
      {
        eventSourceFactory: () => sources[sourceIndex++]!,
        transport: { heartbeatTimeoutMs: 100, pollIntervalMs: 10, reconnectBaseDelayMs: 20, reconnectMaxDelayMs: 40 },
      },
    );
    sources[0].emit('open');
    const progress = { jobId: 'job-1', status: 'running', attempt: 1, timestamp: 't' };
    sources[0].emit('progress', progress, '9');
    sources[0].emit('error');
    await vi.advanceTimersByTimeAsync(20);
    sources[1].emit('open');
    sources[1].emit('progress', progress, '9');
    sources[1].emit('done', { jobId: 'job-1', proposal: SUCCEEDED.proposal, skillHash: 'hash-1', model: 'test-model' }, '10');
    resolvePoll(jsonResponse(SUCCEEDED));
    await Promise.resolve();

    expect(onProgress).toHaveBeenCalledOnce();
    expect(onDone).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });

  it('ignores every late listener from an obsolete EventSource generation', async () => {
    vi.useFakeTimers();
    const sources = [new FakeEventSource(), new FakeEventSource()];
    let sourceIndex = 0;
    const onSnapshot = vi.fn();
    const onProgress = vi.fn();
    const onDone = vi.fn();
    const onError = vi.fn();
    fetchMock.mockResolvedValue(jsonResponse(view()));

    const stop = observeSkillRun(
      'job-1',
      { onSnapshot, onProgress, onDone, onError },
      {
        eventSourceFactory: () => sources[sourceIndex++]!,
        transport: { heartbeatTimeoutMs: 100, pollIntervalMs: 10, reconnectBaseDelayMs: 20, reconnectMaxDelayMs: 40 },
      },
    );
    sources[0].emit('open');
    sources[0].emit('progress', { jobId: 'job-1', status: 'running', attempt: 1, timestamp: 'current' }, '7');
    sources[0].emit('error');
    await vi.advanceTimersByTimeAsync(20);
    expect(sourceIndex).toBe(2);

    sources[0].emit('open');
    sources[0].emit('heartbeat', { timestamp: 'late' });
    sources[0].emit('cursor-reset', { cursor: '0', reason: 'late' });
    sources[0].emit('snapshot', SUCCEEDED);
    sources[0].emit('progress', { jobId: 'job-1', status: 'running', attempt: 1, timestamp: 'late' }, '8');
    sources[0].emit('done', { jobId: 'job-1', proposal: SUCCEEDED.proposal, skillHash: 'late', model: 'late' }, '9');
    sources[0].emit('error', { status: 'failed', error: { reason: 'late', capabilityUnavailable: false } }, '10');
    const pollsBefore = fetchMock.mock.calls.length;
    await vi.advanceTimersByTimeAsync(11);

    expect(sources[1].closed).toBe(false);
    expect(fetchMock.mock.calls.length).toBeGreaterThan(pollsBefore);
    expect(onSnapshot).not.toHaveBeenCalledWith(SUCCEEDED);
    expect(onProgress).toHaveBeenCalledTimes(1);
    expect(onDone).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();

    sources[1].emit('open');
    sources[1].emit('done', { jobId: 'job-1', proposal: SUCCEEDED.proposal, skillHash: 'hash-1', model: 'test-model' }, '8');
    expect(onDone).toHaveBeenCalledOnce();
    stop();
    vi.useRealTimers();
  });

  it('keeps the cursor monotonic and degrades on an unsafe event id', async () => {
    vi.useFakeTimers();
    const sources = [new FakeEventSource(), new FakeEventSource()];
    const urls: string[] = [];
    const onProgress = vi.fn();
    fetchMock.mockResolvedValue(jsonResponse(view()));
    const stop = observeSkillRun('job-1', { onProgress }, {
      eventSourceFactory: (url) => {
        urls.push(url);
        return sources[urls.length - 1]!;
      },
      transport: { heartbeatTimeoutMs: 100, pollIntervalMs: 10, reconnectBaseDelayMs: 20, reconnectMaxDelayMs: 40 },
    });
    sources[0].emit('open');
    const progress = { jobId: 'job-1', status: 'running', attempt: 1, timestamp: 't' };
    sources[0].emit('progress', progress, '9');
    sources[0].emit('progress', progress, '8');
    sources[0].emit('progress', progress, '9007199254740992');
    await vi.advanceTimersByTimeAsync(20);

    expect(onProgress).toHaveBeenCalledOnce();
    expect(urls[1]).toContain('cursor=9');
    stop();
    vi.useRealTimers();
  });

  it('accepts an explicit server cursor reset after a stream generation restart', async () => {
    vi.useFakeTimers();
    const sources = [new FakeEventSource(), new FakeEventSource(), new FakeEventSource()];
    const urls: string[] = [];
    const onProgress = vi.fn();
    fetchMock.mockResolvedValue(jsonResponse(view()));
    const stop = observeSkillRun('job-1', { onProgress }, {
      eventSourceFactory: (url) => {
        urls.push(url);
        return sources[urls.length - 1]!;
      },
      transport: { heartbeatTimeoutMs: 100, pollIntervalMs: 10, reconnectBaseDelayMs: 20, reconnectMaxDelayMs: 40 },
    });
    const progress = { jobId: 'job-1', status: 'running', attempt: 1, timestamp: 't' };
    sources[0].emit('open');
    sources[0].emit('progress', progress, '9');
    sources[0].emit('error');
    await vi.advanceTimersByTimeAsync(20);
    sources[1].emit('open');
    sources[1].emit('cursor-reset', { cursor: '0', reason: 'stream-generation-reset' });
    sources[1].emit('progress', progress, '1');
    sources[1].emit('error');
    await vi.advanceTimersByTimeAsync(20);

    expect(onProgress).toHaveBeenCalledTimes(2);
    expect(urls[2]).toContain('cursor=1');
    stop();
    vi.useRealTimers();
  });

  it.each([
    ['pollIntervalMs', 0],
    ['pollIntervalMs', 1.5],
    ['pollIntervalMs', 2_147_483_648],
    ['heartbeatTimeoutMs', 0],
    ['heartbeatTimeoutMs', 1.5],
    ['heartbeatTimeoutMs', 2_147_483_648],
    ['reconnectBaseDelayMs', 0],
    ['reconnectBaseDelayMs', 1.5],
    ['reconnectBaseDelayMs', 2_147_483_648],
    ['reconnectMaxDelayMs', 0],
    ['reconnectMaxDelayMs', 1.5],
    ['reconnectMaxDelayMs', 2_147_483_648],
  ] as const)('rejects unsafe timer %s=%s', (field, value) => {
    expect(() => observeSkillRun('job-1', {}, {
      eventSourceFactory: null,
      transport: { [field]: value },
    })).toThrow(new RegExp(field));
  });

  it('rejects reconnect base greater than reconnect max', () => {
    expect(() => observeSkillRun('job-1', {}, {
      eventSourceFactory: null,
      transport: { reconnectBaseDelayMs: 11, reconnectMaxDelayMs: 10 },
    })).toThrow(/reconnectMaxDelayMs/);
  });

  it('replays only sequenced server events newer than the reconnect cursor', () => {
    const bus = createSkillRunEventBus({ replayLimit: 4 });
    const event = (timestamp: string): SkillRunEvent => ({
      type: 'progress',
      payload: { jobId: 'job-1', status: 'running', attempt: 1, timestamp },
    });
    bus.publish('job-1', event('t1'));
    bus.publish('job-1', event('t2'));
    const replayed: string[] = [];
    const unsubscribe = bus.subscribe('job-1', (_payload, eventId) => replayed.push(eventId), '1');
    bus.publish('job-1', event('t3'));
    unsubscribe();

    expect(replayed).toEqual(['2', '3']);
  });

  it('rejects unsafe, non-canonical and ahead-of-stream server cursors', () => {
    const event = (): SkillRunEvent => ({
      type: 'progress',
      payload: { jobId: 'job-1', status: 'running', attempt: 1, timestamp: 't' },
    });
    const bus = createSkillRunEventBus();
    bus.publish('job-1', event());
    expect(() => bus.subscribe('job-1', () => undefined, '01')).toThrow(/cursor/i);
    expect(() => bus.subscribe('job-1', () => undefined, '9007199254740992')).toThrow(/cursor/i);
    expect(() => bus.subscribe('job-1', () => undefined, '2')).toThrow(/reset/i);

    const exhausted = createSkillRunEventBus({ initialSequence: Number.MAX_SAFE_INTEGER });
    expect(() => exhausted.publish('job-2', event())).toThrow(/esgotado/i);
  });

  it('observeSkillRun falls back to polling when EventSource is unavailable (AC3)', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(view({ status: 'running' })));
    fetchMock.mockResolvedValueOnce(jsonResponse(SUCCEEDED));
    const onSnapshot = vi.fn();
    const onDone = vi.fn();
    observeSkillRun('job-1', { onSnapshot, onDone }, { eventSourceFactory: null, pollIntervalMs: 1 });
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(onSnapshot).toHaveBeenCalled();
    expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ skillHash: 'hash-1' }));
  });

  it('executeLocalSkill runs the durable pipeline and resolves the proposal (compat)', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ jobId: 'job-1', status: 'queued' }, { status: 202 }));
    fetchMock.mockResolvedValueOnce(jsonResponse(view({ status: 'running' })));
    fetchMock.mockResolvedValueOnce(jsonResponse(SUCCEEDED));
    const result = await executeLocalSkill('offerbook', { projectId: 'project-1', brief: {} }, { pollIntervalMs: 1 });
    expect(result).toMatchObject({ skillId: 'offerbook', skillHash: 'hash-1', model: 'test-model' });
    expect(result.proposal.summary).toBe('ok');
  });

  it('executeLocalSkill throws when the run fails', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ jobId: 'job-1', status: 'queued' }, { status: 202 }));
    fetchMock.mockResolvedValueOnce(jsonResponse(view({ status: 'failed', error: { reason: 'boom', capabilityUnavailable: false } })));
    await expect(executeLocalSkill('offerbook', { projectId: 'project-1', brief: {} }, { pollIntervalMs: 1 })).rejects.toThrow('boom');
  });

  describe('computeSkillRunProgress (AC1 — determinate/indeterminate, never a fake percentage)', () => {
    function step(overrides: Partial<SkillRunStepView>): SkillRunStepView {
      return { id: 'resolve', label: 'Resolver skill canônica', status: 'done', timestamp: 't', ...overrides };
    }

    it('reports indeterminate progress with no steps yet (queued)', () => {
      expect(computeSkillRunProgress([])).toEqual({
        determinate: false,
        completed: 0,
        total: 0,
        currentPhaseLabel: null,
      });
    });

    it('is determinate (2 of 3) while the known "codex" phase is running', () => {
      const progress = computeSkillRunProgress([
        step({ id: 'resolve', status: 'done' }),
        step({ id: 'codex', label: 'Executar Codex CLI', status: 'running' }),
      ]);
      expect(progress).toEqual({
        determinate: true,
        completed: 1,
        total: 3,
        currentPhaseLabel: 'Executar Codex CLI',
      });
    });

    it('reaches 3 of 3 once every known phase is done', () => {
      const progress = computeSkillRunProgress([
        step({ id: 'resolve', status: 'done' }),
        step({ id: 'codex', label: 'Executar Codex CLI', status: 'done' }),
        step({ id: 'parse', label: 'Validar proposta estruturada', status: 'done' }),
      ]);
      expect(progress.determinate).toBe(true);
      expect(progress.completed).toBe(3);
      expect(progress.total).toBe(3);
    });

    it('degrades to indeterminate (never a wrong fraction) when an unknown step id appears', () => {
      const progress = computeSkillRunProgress([
        step({ id: 'resolve', status: 'done' }),
        step({ id: 'some-future-phase', label: 'Nova fase', status: 'running' }),
      ]);
      expect(progress.determinate).toBe(false);
      expect(progress.total).toBe(0);
      expect(progress.completed).toBe(0);
      expect(progress.currentPhaseLabel).toBe('Nova fase');
    });
  });
});
