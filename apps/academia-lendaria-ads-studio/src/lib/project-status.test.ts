import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchProjectStatus } from './project-status';

const SHA = 'a'.repeat(64);
function validPayload() {
  return {
    schemaVersion: 'project-journey-v1', readOnly: true,
    contractRefs: {
      publicRelease: 'cohort-de-marketing@ff1e014',
      catalogVersion: '1.0.0',
      catalogSha256: 'f1c0818e5a858567a9ecf73be8c0ec56211d66fb257b764587d23396c24b38e2',
      rulesVersion: '0.1.0',
      rulesSha256: 'c74d592979332212a639385058f52eb8327e3b4495bff352d61ed7845346e75c',
      schemaVersion: 'skill-readiness-contract-refs-v1',
      rulesSchemaVersion: '0.1.0',
      projectBriefSchemaVersion: '1.0.0',
      artifactIndexSchemaVersion: 'artifact-index-v1',
      artifactTypes: [],
      skills: {},
    },
    skills: [],
    decision: {
      schemaVersion: 'skill-readiness-decision-v1', state: 'done', nextSkill: null,
      metRequirements: { fields: [], artifacts: [], paths: [] },
      missingRequirements: { fields: [], artifacts: [], paths: [], recommended: [] },
      evidence: {
        projectBrief: { present: true, contract: 'project-brief-v1', status: 'active' },
        artifactIndex: { present: true, contract: 'artifact-index-v1', total: 0, confirmed: 0, pendingConfirmation: 0 },
      },
      reason: 'fixture',
    },
    sourceHashes: { projectBrief: SHA, artifactIndex: SHA, catalog: 'f1c0818e5a858567a9ecf73be8c0ec56211d66fb257b764587d23396c24b38e2', rules: 'c74d592979332212a639385058f52eb8327e3b4495bff352d61ed7845346e75c' },
  };
}

describe('project status browser client', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('reads the no-store shared snapshot used by panel and CLI', async () => {
    const payload = validPayload();
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(payload), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(fetchProjectStatus('project/a')).resolves.toMatchObject(payload);
    expect(fetchMock).toHaveBeenCalledWith('/api/local/projects/project%2Fa/status', { signal: undefined, cache: 'no-store' });
  });

  it('fails closed when the service returns an unknown snapshot version', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ schemaVersion: 'private-v9' }), { status: 200 })));
    await expect(fetchProjectStatus('project-a')).rejects.toThrow('Contrato de jornada não suportado');
  });

  it.each([
    ['release', (payload: ReturnType<typeof validPayload>) => { payload.contractRefs.publicRelease = 'cohort-de-marketing@mutable'; }],
    ['catalog hash', (payload: ReturnType<typeof validPayload>) => { payload.contractRefs.catalogSha256 = SHA; }],
    ['rules version', (payload: ReturnType<typeof validPayload>) => { payload.contractRefs.rulesVersion = '9.9.9' as '0.1.0'; }],
    ['extra field', (payload: ReturnType<typeof validPayload>) => { Object.assign(payload, { privateFallback: true }); }],
  ])('rejects %s drift instead of accepting a mutable/private contract', async (_label, mutate) => {
    const payload = validPayload();
    mutate(payload);
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(payload), { status: 200 })));
    await expect(fetchProjectStatus('project-a')).rejects.toThrow('Contrato de jornada não suportado');
  });

  it('deep-freezes the accepted snapshot and its nested contract refs', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(validPayload()), { status: 200 })));
    const snapshot = await fetchProjectStatus('project-a');
    expect(Object.isFrozen(snapshot)).toBe(true);
    expect(Object.isFrozen(snapshot.contractRefs)).toBe(true);
    expect(() => { (snapshot.contractRefs as { publicRelease: string }).publicRelease = 'mutable'; }).toThrow();
  });
});
