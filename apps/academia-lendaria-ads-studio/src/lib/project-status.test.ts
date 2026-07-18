import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  publicSkillCatalog,
  publicSkillContract,
  skillReadinessContractRefs,
} from '@/generated/skill-catalog';
import {
  fetchProjectStatus,
  isProjectJourneyContractError,
  ProjectJourneyContractError,
} from './project-status';

const SHA = 'a'.repeat(64);
function validPayload() {
  return {
    schemaVersion: 'project-journey-v1', readOnly: true,
    contractRefs: JSON.parse(JSON.stringify({ ...publicSkillContract, ...skillReadinessContractRefs })),
    skills: publicSkillCatalog.skills.map((skill) => ({ skillId: skill.id, state: 'available', requirements: [] })),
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
    sourceHashes: {
      projectBrief: SHA,
      artifactIndex: SHA,
      catalog: publicSkillContract.catalogSha256,
      rules: publicSkillContract.rulesSha256,
    },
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

  it('fails soft with typed mismatch report when the service returns an unknown snapshot version', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ schemaVersion: 'private-v9' }), { status: 200 })));
    await expect(fetchProjectStatus('project-a')).rejects.toBeInstanceOf(ProjectJourneyContractError);
    try {
      await fetchProjectStatus('project-a');
    } catch (error) {
      expect(isProjectJourneyContractError(error)).toBe(true);
      if (!isProjectJourneyContractError(error)) return;
      expect(error.report.readOnly).toBe(true);
      expect(error.report.mismatches.some((entry) => entry.field === 'schemaVersion')).toBe(true);
      expect(error.report.mismatches[0]).toMatchObject({
        expected: expect.any(String),
        found: expect.any(String),
        file: expect.any(String),
      });
    }
  });

  it.each([
    ['release', (payload: ReturnType<typeof validPayload>) => { payload.contractRefs.publicRelease = 'cohort-de-marketing@mutable'; }, 'publicRelease'],
    ['catalog hash', (payload: ReturnType<typeof validPayload>) => { payload.contractRefs.catalogSha256 = SHA; }, 'catalogSha256'],
    ['rules version', (payload: ReturnType<typeof validPayload>) => { payload.contractRefs.rulesVersion = '9.9.9' as '0.1.0'; }, 'rulesVersion'],
    ['extra field', (payload: ReturnType<typeof validPayload>) => { Object.assign(payload, { privateFallback: true }); }, 'structure'],
  ])('rejects %s drift with fail-soft report instead of accepting a mutable/private contract', async (_label, mutate, field) => {
    const payload = validPayload();
    mutate(payload);
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(payload), { status: 200 })));
    try {
      await fetchProjectStatus('project-a');
      expect.unreachable('should reject');
    } catch (error) {
      expect(error).toBeInstanceOf(ProjectJourneyContractError);
      if (!isProjectJourneyContractError(error)) return;
      expect(error.report.mismatches.some((entry) => entry.field === field || entry.field === 'contractRefs' || entry.field === 'structure')).toBe(true);
      expect(error.report.readOnly).toBe(true);
      expect(error.report.pinnedRelease).toBe(publicSkillContract.publicRelease);
    }
  });

  it('maps API public-contract-mismatch body into a typed fail-soft report', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      code: 'public-contract-mismatch',
      message: 'Catálogo ou regras divergem da release pública pinada.',
      report: {
        schemaVersion: 'project-journey-contract-mismatch-v1',
        summary: 'Catálogo ou regras divergem da release pública pinada.',
        readOnly: true,
        pinnedRelease: publicSkillContract.publicRelease,
        mismatches: [{
          file: 'data/contracts/public-skill-catalog.1.0.0.json',
          field: 'sha256',
          expected: publicSkillContract.catalogSha256,
          found: '0'.repeat(64),
        }],
      },
    }), { status: 409 })));
    try {
      await fetchProjectStatus('project-a');
      expect.unreachable('should reject');
    } catch (error) {
      expect(error).toBeInstanceOf(ProjectJourneyContractError);
      if (!isProjectJourneyContractError(error)) return;
      expect(error.report.mismatches[0]).toMatchObject({
        file: 'data/contracts/public-skill-catalog.1.0.0.json',
        field: 'sha256',
        expected: publicSkillContract.catalogSha256,
        found: '0'.repeat(64),
      });
    }
  });

  it('deep-freezes the accepted snapshot and its nested contract refs', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(validPayload()), { status: 200 })));
    const snapshot = await fetchProjectStatus('project-a');
    expect(Object.isFrozen(snapshot)).toBe(true);
    expect(Object.isFrozen(snapshot.contractRefs)).toBe(true);
    expect(() => { (snapshot.contractRefs as { publicRelease: string }).publicRelease = 'mutable'; }).toThrow();
  });

  it.each([
    ['attacker skill', (payload: ReturnType<typeof validPayload>) => {
      payload.contractRefs.skills = {
        evil: { requiredFields: [], requiredArtifacts: [], anyOfLabels: [], recommended: [] },
      } as never;
      payload.skills = [{ skillId: 'evil', state: 'available', requirements: [] }] as never;
    }],
    ['attacker artifact type', (payload: ReturnType<typeof validPayload>) => {
      payload.contractRefs.artifactTypes.splice(1, 0, 'arbitrary');
    }],
    ['attacker requirement ref', (payload: ReturnType<typeof validPayload>) => {
      payload.contractRefs.skills['avatar-funil']!.recommended.unshift('arbitrary');
    }],
    ['omitted public skill', (payload: ReturnType<typeof validPayload>) => {
      delete payload.contractRefs.skills['offerbook'];
      payload.skills = payload.skills.filter((skill) => skill.skillId !== 'offerbook');
    }],
  ])('rejects %s even when snapshot skills agree with attacker-controlled refs', async (_label, mutate) => {
    const payload = validPayload();
    mutate(payload);
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(payload), { status: 200 })));
    await expect(fetchProjectStatus('project-a')).rejects.toBeInstanceOf(ProjectJourneyContractError);
  });
});
