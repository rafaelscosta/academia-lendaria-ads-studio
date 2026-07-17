export class SkillReadinessError extends Error {
  readonly code: string
}

export interface PublicSkillReadinessDecision {
  schemaVersion: 'skill-readiness-decision-v1'
  state: 'available' | 'recommended' | 'almost' | 'blocked' | 'not_applicable' | 'done'
  nextSkill: { id: string; command: string; state: string; priority: number } | null
  metRequirements: { fields: string[]; artifacts: string[]; paths: string[] }
  missingRequirements: { fields: string[]; artifacts: string[]; paths: string[]; recommended: string[] }
  evidence: unknown
  reason: string
}

export function decideNextSkill(input: unknown): PublicSkillReadinessDecision
export const SKILL_READINESS_STATES: readonly string[]
