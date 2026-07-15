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
    projectBriefSchemaVersion: '1.0.0';
    artifactIndexSchemaVersion: 'artifact-index-v1';
  };
  decision: {
    schemaVersion: 'skill-readiness-decision-v1';
    state: ProjectJourneyState;
    nextSkill: { id: string; command: string; state: ProjectJourneyState; priority: number } | null;
    reason: string;
    metRequirements: { fields: string[]; artifacts: string[]; paths: string[] };
    missingRequirements: { fields: string[]; artifacts: string[]; paths: string[]; recommended: string[] };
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

function parseProjectStatus(value: unknown): ProjectStatusView {
  if (!isRecord(value) || value.schemaVersion !== 'project-journey-v1' || value.readOnly !== true
    || !isRecord(value.decision) || value.decision.schemaVersion !== 'skill-readiness-decision-v1'
    || !isRecord(value.contractRefs) || value.contractRefs.schemaVersion !== 'skill-readiness-contract-refs-v1'
    || !Array.isArray(value.skills)) {
    throw new Error('Contrato de jornada não suportado; atualize a release pública antes de continuar.');
  }
  const snapshot = value as unknown as Omit<ProjectStatusView, 'nextCommand' | 'completed' | 'total' | 'pending' | 'divergences'>;
  const completed = snapshot.skills.filter((skill) => skill.state === 'done').length;
  const pending = snapshot.skills.filter((skill) => skill.requirements.some((requirement) => requirement.status === 'missing')).length;
  return {
    ...snapshot,
    nextCommand: snapshot.decision.nextSkill?.command ?? '',
    completed,
    total: snapshot.skills.length,
    pending: { open: pending },
    divergences: [],
  };
}

export async function fetchProjectStatus(projectId: string, signal?: AbortSignal): Promise<ProjectStatusView> {
  const response = await fetch(`/api/local/projects/${encodeURIComponent(projectId)}/status`, { signal, cache: 'no-store' });
  if (!response.ok) throw new Error(`Status do projeto respondeu ${response.status}.`);
  return parseProjectStatus(await response.json());
}
