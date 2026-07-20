/**
 * Campaign workflow loader — finding 7.4 (STORY-23.W6.3).
 *
 * SOT on disk: `apps/academia-lendaria-ads-studio/data/campaign-workflow.yaml`
 * (+ `campaign-workflow.schema.json`). Workspace nav and legacy cutover routes
 * resolve stages from the same validated object — no parallel STAGES /
 * UNIFIED_STAGES arrays, no StageId unions duplicated across files.
 *
 * Evolution: edit the YAML only (and schema if the shape changes). Inserting a
 * stage in data is enough for UI lists and runtime route validation.
 */
import { parse } from 'yaml';
import workflowYaml from '../../data/campaign-workflow.yaml?raw';

export interface CampaignWorkflowStage {
  id: string;
  label: string;
  icon: string;
}

export interface CampaignWorkflow {
  schemaVersion: 1;
  id: string;
  stages: CampaignWorkflowStage[];
  /** Ordered stage ids for legacy `/campaigns/$id/$step` (1-based). */
  legacySteps: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function exactKeys(value: Record<string, unknown>, expected: readonly string[]): boolean {
  const actual = Object.keys(value).sort();
  const wanted = [...expected].sort();
  return actual.length === wanted.length && actual.every((key, index) => key === wanted[index]);
}

function invalid(detail: string): never {
  throw new Error(`[campaign workflow] ${detail}`);
}

const STAGE_ID_RE = /^[a-z][a-z0-9_-]*$/;

function parseStage(raw: unknown, index: number): CampaignWorkflowStage {
  if (!isRecord(raw) || !exactKeys(raw, ['id', 'label', 'icon'])) {
    invalid(`stages[${index}] must contain only id, label and icon`);
  }
  if (typeof raw.id !== 'string' || !STAGE_ID_RE.test(raw.id)) {
    invalid(`stages[${index}].id must match ${STAGE_ID_RE}`);
  }
  if (typeof raw.label !== 'string' || raw.label.trim().length < 1) {
    invalid(`stages[${index}].label is required`);
  }
  if (typeof raw.icon !== 'string' || raw.icon.trim().length < 1) {
    invalid(`stages[${index}].icon is required`);
  }
  return {
    id: raw.id,
    label: raw.label.trim(),
    icon: raw.icon.trim(),
  };
}

/**
 * Fail-closed parser. Accepts the YAML document string (or equivalent object
 * graph after parse). Used by the SOT load path and unit tests with fixtures.
 */
export function parseCampaignWorkflow(source: string): CampaignWorkflow {
  let document: unknown;
  try {
    document = parse(source);
  } catch (error) {
    invalid(`invalid YAML: ${(error as Error).message}`);
  }
  if (!isRecord(document) || !exactKeys(document, ['schemaVersion', 'id', 'stages', 'legacySteps'])) {
    invalid('root must contain only schemaVersion, id, stages and legacySteps');
  }
  if (document.schemaVersion !== 1) invalid('unsupported schemaVersion');
  if (typeof document.id !== 'string' || document.id.trim().length < 1) invalid('id is required');
  if (!Array.isArray(document.stages) || document.stages.length < 1) invalid('stages must be a non-empty array');
  if (!Array.isArray(document.legacySteps) || document.legacySteps.length < 1) {
    invalid('legacySteps must be a non-empty array');
  }

  const stages = document.stages.map((stage, index) => parseStage(stage, index));
  const seen = new Set<string>();
  for (const stage of stages) {
    if (seen.has(stage.id)) invalid(`duplicate stage id "${stage.id}"`);
    seen.add(stage.id);
  }

  const legacySteps: string[] = [];
  for (let index = 0; index < document.legacySteps.length; index += 1) {
    const stepId = document.legacySteps[index];
    if (typeof stepId !== 'string' || !STAGE_ID_RE.test(stepId)) {
      invalid(`legacySteps[${index}] must be a stage id`);
    }
    if (!seen.has(stepId)) invalid(`legacySteps[${index}] "${stepId}" is not in stages`);
    legacySteps.push(stepId);
  }

  return {
    schemaVersion: 1,
    id: document.id.trim(),
    stages,
    legacySteps,
  };
}

/** Canonical campaign workflow loaded from the versioned YAML SOT. */
export const CAMPAIGN_WORKFLOW: CampaignWorkflow = parseCampaignWorkflow(workflowYaml);

/** Accessor for injectability in tests / alternate fixtures. */
export function getCampaignWorkflow(workflow: CampaignWorkflow = CAMPAIGN_WORKFLOW): CampaignWorkflow {
  return workflow;
}

/** Ordered stages for workspace navigation. */
export function getCampaignWorkflowStages(
  workflow: CampaignWorkflow = CAMPAIGN_WORKFLOW,
): readonly CampaignWorkflowStage[] {
  return workflow.stages;
}

/** Runtime validation of a free-string route `$stageId`. */
export function isCampaignStageId(
  stageId: string,
  workflow: CampaignWorkflow = CAMPAIGN_WORKFLOW,
): boolean {
  return workflow.stages.some((stage) => stage.id === stageId);
}

/**
 * Resolves a route stage id to a known stage, falling back to the first stage
 * when the path segment is unknown (runtime-safe, no TypeScript union).
 */
export function resolveCampaignStageId(
  stageId: string,
  workflow: CampaignWorkflow = CAMPAIGN_WORKFLOW,
): string {
  if (isCampaignStageId(stageId, workflow)) return stageId;
  return workflow.stages[0]!.id;
}

export function getCampaignStageById(
  stageId: string,
  workflow: CampaignWorkflow = CAMPAIGN_WORKFLOW,
): CampaignWorkflowStage | undefined {
  return workflow.stages.find((stage) => stage.id === stageId);
}

export function campaignStageIndex(
  stageId: string,
  workflow: CampaignWorkflow = CAMPAIGN_WORKFLOW,
): number {
  return workflow.stages.findIndex((stage) => stage.id === stageId);
}

/** Valid legacy step path segments (`"1"` … `"N"`). */
export function legacyStepPathSegments(workflow: CampaignWorkflow = CAMPAIGN_WORKFLOW): string[] {
  return workflow.legacySteps.map((_, index) => String(index + 1));
}

export function isLegacyCampaignStep(
  step: string,
  workflow: CampaignWorkflow = CAMPAIGN_WORKFLOW,
): boolean {
  return legacyStepPathSegments(workflow).includes(step);
}

/**
 * Maps legacy wizard step (1-based string or number) → unified stage id.
 * Out-of-range values clamp to the nearest legacy stage (same as prior hardcode).
 */
export function stageIdFromLegacyStep(
  step: string | number,
  workflow: CampaignWorkflow = CAMPAIGN_WORKFLOW,
): string {
  const parsed = typeof step === 'number' ? step : Number.parseInt(step, 10);
  const maxIndex = workflow.legacySteps.length - 1;
  const index = Number.isFinite(parsed)
    ? Math.max(0, Math.min(maxIndex, parsed - 1))
    : 0;
  return workflow.legacySteps[index] ?? workflow.stages[0]!.id;
}

/**
 * Pure list of stage labels — used by tests to prove a data-only stage insert
 * surfaces without editing TypeScript unions in multiple files.
 */
export function listCampaignStageLabels(workflow: CampaignWorkflow = CAMPAIGN_WORKFLOW): string[] {
  return workflow.stages.map((stage) => stage.label);
}

export function listCampaignStageIds(workflow: CampaignWorkflow = CAMPAIGN_WORKFLOW): string[] {
  return workflow.stages.map((stage) => stage.id);
}
