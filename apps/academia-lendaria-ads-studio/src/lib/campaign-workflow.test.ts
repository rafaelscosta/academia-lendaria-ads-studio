import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  CAMPAIGN_WORKFLOW,
  getCampaignWorkflow,
  getCampaignWorkflowStages,
  isCampaignStageId,
  isLegacyCampaignStep,
  listCampaignStageIds,
  listCampaignStageLabels,
  parseCampaignWorkflow,
  resolveCampaignStageId,
  stageIdFromLegacyStep,
} from '@/lib/campaign-workflow';

const here = dirname(fileURLToPath(import.meta.url));
const workflowPath = resolve(here, '../../data/campaign-workflow.yaml');

const BASELINE_STAGE_IDS = [
  'foundations',
  'tracking',
  'briefista',
  'curation',
  'structure',
  'creatives',
  'submission',
  'metrics',
  'diagnosis',
] as const;

describe('campaign workflow load', () => {
  it('loads the versioned YAML as the single source of truth', () => {
    const disk = readFileSync(workflowPath, 'utf8');
    const fromDisk = parseCampaignWorkflow(disk);
    expect(fromDisk).toEqual(CAMPAIGN_WORKFLOW);
    expect(getCampaignWorkflow()).toBe(CAMPAIGN_WORKFLOW);
    expect(listCampaignStageIds()).toEqual([...BASELINE_STAGE_IDS]);
    expect(getCampaignWorkflowStages()[0]).toMatchObject({
      id: 'foundations',
      label: 'Fundamentos',
      icon: 'database',
    });
  });

  it('rejects malformed workflow documents fail-closed', () => {
    expect(() => parseCampaignWorkflow('schemaVersion: 2\n')).toThrow(/campaign workflow/i);
    expect(() => parseCampaignWorkflow('schemaVersion: 1\nid: x\nstages: []\nlegacySteps: []\n')).toThrow(
      /campaign workflow/i,
    );
    expect(() => parseCampaignWorkflow(`
schemaVersion: 1
id: broken
stages:
  - id: foundations
    label: A
    icon: database
legacySteps:
  - unknown-stage
`)).toThrow(/legacySteps/i);
  });

  it('validates free-string stage routes at runtime', () => {
    expect(isCampaignStageId('briefista')).toBe(true);
    expect(isCampaignStageId('not-a-stage')).toBe(false);
    expect(resolveCampaignStageId('structure')).toBe('structure');
    expect(resolveCampaignStageId('garbage')).toBe('foundations');
  });

  it('maps legacy numeric steps from data (not a parallel array)', () => {
    expect(isLegacyCampaignStep('1')).toBe(true);
    expect(isLegacyCampaignStep('8')).toBe(true);
    expect(isLegacyCampaignStep('9')).toBe(false);
    expect(stageIdFromLegacyStep('1')).toBe('foundations');
    expect(stageIdFromLegacyStep(6)).toBe('submission');
    expect(stageIdFromLegacyStep(99)).toBe('diagnosis');
    // creatives is workspace-only — not in legacySteps SOT
    expect(CAMPAIGN_WORKFLOW.legacySteps).not.toContain('creatives');
    expect(CAMPAIGN_WORKFLOW.stages.some((s) => s.id === 'creatives')).toBe(true);
  });
});

describe('data-driven stage insert (AC2 — no union edits in 3 files)', () => {
  it('surfaces a fake stage from the definition alone', () => {
    const withFake = parseCampaignWorkflow(`
schemaVersion: 1
id: fixture-with-fake
stages:
  - id: foundations
    label: Fundamentos
    icon: database
  - id: fake_stage
    label: Etapa Fake
    icon: flash
  - id: diagnosis
    label: Alavanca
    icon: flash
legacySteps:
  - foundations
  - fake_stage
  - diagnosis
`);

    // Proof: insert only in data/fixture — helpers reflect without TS union changes
    expect(listCampaignStageIds(withFake)).toEqual(['foundations', 'fake_stage', 'diagnosis']);
    expect(listCampaignStageLabels(withFake)).toContain('Etapa Fake');
    expect(isCampaignStageId('fake_stage', withFake)).toBe(true);
    expect(resolveCampaignStageId('fake_stage', withFake)).toBe('fake_stage');
    expect(stageIdFromLegacyStep(2, withFake)).toBe('fake_stage');
    expect(isLegacyCampaignStep('2', withFake)).toBe(true);
    expect(isLegacyCampaignStep('4', withFake)).toBe(false);

    // Workspace-style nav render source is pure data
    const nav = getCampaignWorkflowStages(withFake).map((stage, index) => ({
      order: index + 1,
      id: stage.id,
      label: stage.label,
    }));
    expect(nav).toEqual([
      { order: 1, id: 'foundations', label: 'Fundamentos' },
      { order: 2, id: 'fake_stage', label: 'Etapa Fake' },
      { order: 3, id: 'diagnosis', label: 'Alavanca' },
    ]);
  });
});
