import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  budgetBelowFloorMessage,
  getProductPolicy,
  meetsFinalistCount,
  meetsMinDailyBudget,
  parseProductPolicy,
  PRODUCT_POLICY,
} from '@/lib/product-policy';
import { canStructureCampaign, createInitialCampaignPlan } from '@/lib/campaign-plan';
import type { ProjectBriefRevision } from '@/lib/project-domain';

const here = dirname(fileURLToPath(import.meta.url));
const policyPath = resolve(here, '../../data/product-policy.yaml');

const brief: ProjectBriefRevision = {
  schemaVersion: '1.0.0',
  id: 'brief-1',
  workspaceId: 'workspace-1',
  projectId: 'project-1',
  revision: 1,
  status: 'active',
  createdAt: '2026-07-09T00:00:00.000Z',
  updatedAt: '2026-07-09T00:00:00.000Z',
  data: {
    schemaVersion: '0.1.0',
    project: { slug: 'demo' },
    market: { dominantPain: 'Dor real', awarenessLevel: 2 },
  },
  fieldSources: {},
};

describe('product policy load', () => {
  it('loads the versioned YAML as the single source of truth', () => {
    const disk = readFileSync(policyPath, 'utf8');
    const fromDisk = parseProductPolicy(disk);
    expect(fromDisk).toEqual(PRODUCT_POLICY);
    expect(getProductPolicy()).toBe(PRODUCT_POLICY);
    expect(PRODUCT_POLICY.budget.minDailyReais).toBe(20);
    expect(PRODUCT_POLICY.budget.currency).toBe('BRL');
    expect(PRODUCT_POLICY.finalists).toEqual({ minCount: 2, maxCount: 3 });
    expect(PRODUCT_POLICY.audience.defaultLabel).toMatch(/Amplo\/frio/i);
  });

  it('rejects malformed policy documents fail-closed', () => {
    expect(() => parseProductPolicy('schemaVersion: 2\n')).toThrow(/product policy/i);
    expect(() => parseProductPolicy('schemaVersion: 1\nbudget: {}\n')).toThrow(/product policy/i);
  });

  it('formats budget floor message from policy values', () => {
    expect(budgetBelowFloorMessage()).toContain('R$20');
    expect(meetsMinDailyBudget(19)).toBe(false);
    expect(meetsMinDailyBudget(20)).toBe(true);
    expect(meetsFinalistCount(1)).toBe(false);
    expect(meetsFinalistCount(2)).toBe(true);
    expect(meetsFinalistCount(3)).toBe(true);
    expect(meetsFinalistCount(4)).toBe(false);
  });
});

describe('campaign-plan uses product policy', () => {
  it('gates structure on policy minDaily and finalist window', () => {
    const plan = createInitialCampaignPlan('project-1', 'campaign-1', brief);
    const policy = getProductPolicy();
    const readyBase = {
      ...plan,
      tracking: { ...plan.tracking, status: 'OK' as const, criticalItemsConfirmed: true },
      finalists: [
        { id: '1', angleId: 'angle-1', hook: 'A', copy: 'A', format: 'feed' as const, selectedByHuman: true as const },
        { id: '2', angleId: 'angle-1', hook: 'B', copy: 'B', format: 'feed' as const, selectedByHuman: true as const },
      ],
    };

    expect(canStructureCampaign({
      ...readyBase,
      budget: { ...plan.budget, daily: policy.budget.minDailyReais - 1 },
    })).toBe(false);

    expect(canStructureCampaign({
      ...readyBase,
      budget: { ...plan.budget, daily: policy.budget.minDailyReais },
    })).toBe(true);

    expect(canStructureCampaign({
      ...readyBase,
      budget: { ...plan.budget, daily: policy.budget.minDailyReais },
      finalists: readyBase.finalists.slice(0, 1),
    })).toBe(false);
  });
});
