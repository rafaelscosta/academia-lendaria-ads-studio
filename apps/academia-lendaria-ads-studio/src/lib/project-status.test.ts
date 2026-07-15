import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchProjectStatus } from './project-status';

describe('project status browser client', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('reads the no-store shared snapshot used by panel and CLI', async () => {
    const payload = {
      schemaVersion: 'project-journey-v1', readOnly: true,
      contractRefs: { schemaVersion: 'skill-readiness-contract-refs-v1' }, skills: [],
      decision: { schemaVersion: 'skill-readiness-decision-v1', state: 'available', nextSkill: { id: 'avatar-funil', command: '/avatar-funil' } },
    };
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(payload), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(fetchProjectStatus('project/a')).resolves.toMatchObject(payload);
    expect(fetchMock).toHaveBeenCalledWith('/api/local/projects/project%2Fa/status', { signal: undefined, cache: 'no-store' });
  });

  it('fails closed when the service returns an unknown snapshot version', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ schemaVersion: 'private-v9' }), { status: 200 })));
    await expect(fetchProjectStatus('project-a')).rejects.toThrow('Contrato de jornada não suportado');
  });
});
