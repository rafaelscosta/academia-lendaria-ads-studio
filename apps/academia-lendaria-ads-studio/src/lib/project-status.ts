import {
  publicSkillCatalog,
  publicSkillContract,
  skillReadinessContractRefs,
} from '@/generated/skill-catalog';

export type ProjectJourneyState = 'available' | 'recommended' | 'almost' | 'blocked' | 'not_applicable' | 'done';
export type ProjectJourneyRequirementRole = 'required_field' | 'required_artifact' | 'alternative' | 'recommended_field' | 'recommended_artifact' | 'scope';

export interface ProjectStatusView {
  schemaVersion: 'project-journey-v1';
  readOnly: true;
  contractRefs: {
    publicRelease: string;
    catalogVersion: '1.0.0';
    catalogSha256: string;
    rulesVersion: '0.1.0';
    rulesSha256: string;
    schemaVersion: 'skill-readiness-contract-refs-v1';
    rulesSchemaVersion: '0.1.0';
    projectBriefSchemaVersion: '1.0.0';
    artifactIndexSchemaVersion: 'artifact-index-v1';
    artifactTypes: string[];
    skills: Record<string, {
      requiredFields: string[];
      requiredArtifacts: string[];
      anyOfLabels: string[];
      recommended: string[];
    }>;
  };
  decision: {
    schemaVersion: 'skill-readiness-decision-v1';
    state: ProjectJourneyState;
    nextSkill: { id: string; command: string; state: ProjectJourneyState; priority: number } | null;
    reason: string;
    metRequirements: { fields: string[]; artifacts: string[]; paths: string[] };
    missingRequirements: { fields: string[]; artifacts: string[]; paths: string[]; recommended: string[] };
    evidence: {
      projectBrief: { present: boolean; contract: 'project-brief-v1' | 'none'; status: string };
      artifactIndex: { present: boolean; contract: 'artifact-index-v1' | 'none'; total: number; confirmed: number; pendingConfirmation: number };
    };
  };
  skills: Array<{
    skillId: string;
    state: ProjectJourneyState;
    reason?: string;
    requirements: Array<{
      name: string;
      role: ProjectJourneyRequirementRole;
      status: 'met' | 'missing' | 'not_applicable';
      reason: string;
    }>;
  }>;
  sourceHashes: { projectBrief: string; artifactIndex: string; catalog: string; rules: string };
  /** Campos derivados mantidos para compatibilidade com a visão geral. */
  nextCommand: string;
  completed: number;
  total: number;
  pending: { open: number };
  divergences: [];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

const PINNED = {
  publicRelease: 'cohort-de-marketing@ff1e014',
  catalogVersion: '1.0.0',
  catalogSha256: 'f1c0818e5a858567a9ecf73be8c0ec56211d66fb257b764587d23396c24b38e2',
  rulesVersion: '0.1.0',
  rulesSha256: 'c74d592979332212a639385058f52eb8327e3b4495bff352d61ed7845346e75c',
} as const;
const STATES = new Set<ProjectJourneyState>(['available', 'recommended', 'almost', 'blocked', 'not_applicable', 'done']);
const ROLES = new Set<ProjectJourneyRequirementRole>(['required_field', 'required_artifact', 'alternative', 'recommended_field', 'recommended_artifact', 'scope']);
const STATUSES = new Set(['met', 'missing', 'not_applicable']);
const SHA256 = /^[a-f0-9]{64}$/;

function exactKeys(value: unknown, expected: readonly string[]): value is Record<string, unknown> {
  return isRecord(value) && Object.keys(value).sort().join('|') === [...expected].sort().join('|');
}

function strings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string' && item.length > 0)
    && new Set(value).size === value.length;
}

function sortedStrings(value: unknown): value is string[] {
  return strings(value) && value.every((item, index, values) => index === 0 || values[index - 1]!.localeCompare(item) <= 0);
}

function deepExact(actual: unknown, expected: unknown): boolean {
  if (Object.is(actual, expected)) return true;
  if (Array.isArray(actual) || Array.isArray(expected)) {
    return Array.isArray(actual) && Array.isArray(expected)
      && actual.length === expected.length
      && actual.every((item, index) => deepExact(item, expected[index]));
  }
  if (!isRecord(actual) || !isRecord(expected)) return false;
  const actualKeys = Object.keys(actual);
  const expectedKeys = Object.keys(expected);
  return actualKeys.length === expectedKeys.length
    && actualKeys.every((key, index) => key === expectedKeys[index] && deepExact(actual[key], expected[key]));
}

function requirementSummary(value: unknown, recommended = false): boolean {
  const keys = recommended ? ['fields', 'artifacts', 'paths', 'recommended'] : ['fields', 'artifacts', 'paths'];
  return exactKeys(value, keys) && keys.every((key) => sortedStrings(value[key]));
}

function validContractRefs(value: unknown): boolean {
  if (!exactKeys(value, [
    'publicRelease', 'catalogVersion', 'catalogSha256', 'rulesVersion', 'rulesSha256',
    'schemaVersion', 'rulesSchemaVersion', 'projectBriefSchemaVersion',
    'artifactIndexSchemaVersion', 'artifactTypes', 'skills',
  ])
    || value.publicRelease !== PINNED.publicRelease
    || value.catalogVersion !== PINNED.catalogVersion
    || value.catalogSha256 !== PINNED.catalogSha256
    || value.rulesVersion !== PINNED.rulesVersion
    || value.rulesSha256 !== PINNED.rulesSha256
    || value.schemaVersion !== 'skill-readiness-contract-refs-v1'
    || value.rulesSchemaVersion !== '0.1.0'
    || value.projectBriefSchemaVersion !== '1.0.0'
    || value.artifactIndexSchemaVersion !== 'artifact-index-v1'
    || !sortedStrings(value.artifactTypes)
    || !isRecord(value.skills)) return false;
  return deepExact(value, TRUSTED_CONTRACT_REFS);
}

function validEvidence(value: unknown): boolean {
  if (!exactKeys(value, ['projectBrief', 'artifactIndex'])
    || !exactKeys(value.projectBrief, ['present', 'contract', 'status'])
    || typeof value.projectBrief.present !== 'boolean'
    || !['project-brief-v1', 'none'].includes(String(value.projectBrief.contract))
    || typeof value.projectBrief.status !== 'string'
    || !exactKeys(value.artifactIndex, ['present', 'contract', 'total', 'confirmed', 'pendingConfirmation'])
    || typeof value.artifactIndex.present !== 'boolean'
    || !['artifact-index-v1', 'none'].includes(String(value.artifactIndex.contract))) return false;
  const total = value.artifactIndex.total;
  const confirmed = value.artifactIndex.confirmed;
  const pending = value.artifactIndex.pendingConfirmation;
  return [total, confirmed, pending].every((item) => Number.isSafeInteger(item) && Number(item) >= 0)
    && total === Number(confirmed) + Number(pending);
}

function validDecision(value: unknown): boolean {
  if (!exactKeys(value, ['schemaVersion', 'state', 'nextSkill', 'metRequirements', 'missingRequirements', 'evidence', 'reason'])
    || value.schemaVersion !== 'skill-readiness-decision-v1'
    || !STATES.has(value.state as ProjectJourneyState)
    || typeof value.reason !== 'string'
    || !requirementSummary(value.metRequirements)
    || !requirementSummary(value.missingRequirements, true)
    || !validEvidence(value.evidence)) return false;
  if (value.nextSkill === null) return true;
  return exactKeys(value.nextSkill, ['id', 'command', 'state', 'priority'])
    && typeof value.nextSkill.id === 'string'
    && value.nextSkill.command === `/${value.nextSkill.id}`
    && STATES.has(value.nextSkill.state as ProjectJourneyState)
    && Number.isSafeInteger(value.nextSkill.priority) && Number(value.nextSkill.priority) >= 0;
}

function validSkills(value: unknown): value is ProjectStatusView['skills'] {
  return Array.isArray(value) && value.every((skill) => {
    const allowed = isRecord(skill) && Object.hasOwn(skill, 'reason')
      ? ['skillId', 'state', 'requirements', 'reason'] : ['skillId', 'state', 'requirements'];
    return exactKeys(skill, allowed)
      && typeof skill.skillId === 'string'
      && STATES.has(skill.state as ProjectJourneyState)
      && (!Object.hasOwn(skill, 'reason') || typeof skill.reason === 'string')
      && Array.isArray(skill.requirements)
      && skill.requirements.every((requirement) => exactKeys(requirement, ['name', 'role', 'status', 'reason'])
        && typeof requirement.name === 'string' && requirement.name.length > 0
        && ROLES.has(requirement.role as ProjectJourneyRequirementRole)
        && STATUSES.has(String(requirement.status))
        && typeof requirement.reason === 'string');
  }) && new Set(value.map((skill) => skill.skillId)).size === value.length;
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const nested of Object.values(value as Record<string, unknown>)) deepFreeze(nested);
    Object.freeze(value);
  }
  return value;
}

const TRUSTED_CONTRACT_REFS = deepFreeze(JSON.parse(JSON.stringify({
  ...publicSkillContract,
  ...skillReadinessContractRefs,
})) as ProjectStatusView['contractRefs']);

const TRUSTED_SKILL_COMMANDS = deepFreeze(publicSkillCatalog.skills.map((skill) => ({
  id: skill.id,
  command: skill.command,
})));

function parseProjectStatus(value: unknown): ProjectStatusView {
  if (!exactKeys(value, ['schemaVersion', 'readOnly', 'contractRefs', 'decision', 'skills', 'sourceHashes'])
    || value.schemaVersion !== 'project-journey-v1' || value.readOnly !== true
    || !validContractRefs(value.contractRefs)
    || !validDecision(value.decision)
    || !validSkills(value.skills)
    || !exactKeys(value.sourceHashes, ['projectBrief', 'artifactIndex', 'catalog', 'rules'])
    || ![value.sourceHashes.projectBrief, value.sourceHashes.artifactIndex, value.sourceHashes.catalog, value.sourceHashes.rules]
      .every((candidate) => typeof candidate === 'string' && SHA256.test(candidate))
    || value.sourceHashes.catalog !== PINNED.catalogSha256
    || value.sourceHashes.rules !== PINNED.rulesSha256) {
    throw new Error('Contrato de jornada não suportado; atualize a release pública antes de continuar.');
  }
  const snapshot = value as unknown as Omit<ProjectStatusView, 'nextCommand' | 'completed' | 'total' | 'pending' | 'divergences'>;
  const trustedSkillIds = TRUSTED_SKILL_COMMANDS.map((skill) => skill.id);
  const snapshotSkillIds = snapshot.skills.map((skill) => skill.skillId);
  const nextSkill = snapshot.decision.nextSkill;
  const trustedNextSkill = nextSkill
    ? TRUSTED_SKILL_COMMANDS.find((skill) => skill.id === nextSkill.id)
    : undefined;
  if (!deepExact(snapshotSkillIds, trustedSkillIds)
    || (nextSkill && (!trustedNextSkill || nextSkill.command !== trustedNextSkill.command))) {
    throw new Error('Contrato de jornada não suportado; atualize a release pública antes de continuar.');
  }
  const completed = snapshot.skills.filter((skill) => skill.state === 'done').length;
  const pending = snapshot.skills.filter((skill) => skill.requirements.some((requirement) => requirement.status === 'missing')).length;
  return deepFreeze({
    ...snapshot,
    nextCommand: snapshot.decision.nextSkill?.command ?? '',
    completed,
    total: snapshot.skills.length,
    pending: { open: pending },
    divergences: [],
  });
}

export async function fetchProjectStatus(projectId: string, signal?: AbortSignal): Promise<ProjectStatusView> {
  const response = await fetch(`/api/local/projects/${encodeURIComponent(projectId)}/status`, { signal, cache: 'no-store' });
  if (!response.ok) throw new Error(`Status do projeto respondeu ${response.status}.`);
  return parseProjectStatus(await response.json());
}
