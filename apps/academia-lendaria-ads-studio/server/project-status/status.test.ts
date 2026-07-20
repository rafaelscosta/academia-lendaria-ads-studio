import { describe, expect, it } from 'vitest'
import {
  ProjectJourneyError,
  PUBLIC_PROJECT_JOURNEY_CONTRACT,
  createProjectJourneySnapshot,
  createReadinessContractRefs,
  decideNextSkill,
  evaluatePublicSkills,
  type PublicArtifactIndex,
  type PublicSkillCatalog,
  type PublicSkillUnlockRules,
} from './status.js'
import { decideNextSkill as decidePinnedNextSkill } from './public-skill-readiness.mjs'

const catalog = {
  schemaVersion: '1.0.0',
  skills: [
    { id: 'zeta', order: 2 },
    { id: 'alpha', order: 1 },
  ],
  edges: [],
} as unknown as PublicSkillCatalog

function rule(priority: number, overrides: Record<string, unknown> = {}) {
  return {
    command: '/fixture', priority, recommendationEligible: true,
    primaryArtifacts: [], requiredFields: [], requiredArtifacts: [],
    recommendedFields: [], recommendedArtifacts: [], anyOf: [],
    ...overrides,
  }
}

const rules = {
  schemaVersion: '0.1.0',
  states: ['available', 'recommended', 'almost', 'blocked', 'not_applicable', 'done'],
  artifactGlobs: { avatar: ['avatar.md'] },
  artifactIndex: { schemaVersion: 'artifact-index-v1', confirmationRequiredByDefault: true },
  skills: {
    zeta: rule(10, { command: '/zeta' }),
    alpha: rule(10, {
      command: '/alpha', requiredFields: ['project.slug'], recommendedFields: ['offer.name'],
      anyOf: [{ label: 'Oferta definida', fields: ['offer.name'] }],
    }),
  },
} as unknown as PublicSkillUnlockRules

const brief = {
  schemaVersion: '1.0.0', status: 'draft',
  data: { schemaVersion: '0.1.0', project: { slug: 'cliente-sintetico' }, offer: {} },
} as const

const emptyIndex: PublicArtifactIndex = {
  schemaVersion: 'artifact-index-v1',
  project: { slug: 'cliente-sintetico' },
  rules: { schemaVersion: '0.1.0', confirmationRequiredByDefault: true },
  entries: [],
  summary: { total: 0, confirmed: 0, pendingConfirmation: 0 },
}

function fullIndex(projectSlug: string, path = 'avatar.md') {
  return {
    schemaVersion: 'artifact-index-v1',
    project: { slug: projectSlug },
    rules: { schemaVersion: '0.1.0', confirmationRequiredByDefault: true },
    entries: path ? [{
      artifactType: 'avatar', path, sha256: 'a'.repeat(64), sizeBytes: 10,
      origin: { kind: 'declared_glob', rule: 'artifactGlobs.avatar', patterns: ['avatar.md'] },
      confirmationStatus: 'confirmed', satisfiesCriticalRequirement: true,
    }] : [],
    summary: { total: path ? 1 : 0, confirmed: path ? 1 : 0, pendingConfirmation: 0 },
  }
}

describe('public project-journey contract', () => {
  it('reproduz a decisão pública por prioridade e skill_id, independente da ordem', () => {
    const refs = createReadinessContractRefs(rules)
    const evaluated = evaluatePublicSkills({ catalog, rules, projectBrief: brief, artifactIndex: emptyIndex })
    const first = decideNextSkill({ rules, contractRefs: refs, evaluatedSkills: evaluated, projectBrief: brief, artifactIndex: emptyIndex })
    const second = decideNextSkill({
      rules: { ...rules, skills: { alpha: rules.skills.alpha, zeta: rules.skills.zeta } },
      contractRefs: refs,
      evaluatedSkills: [...evaluated].reverse(),
      projectBrief: brief,
      artifactIndex: emptyIndex,
    })
    expect(second).toEqual(first)
    expect(first.nextSkill?.id).toBe('alpha')
    expect(first.state).toBe('almost')
    expect(first.reason).toBe('Próxima skill: /alpha (estado almost, prioridade 10). Faltam 1 requisitos obrigatórios declarados; abra o detalhe para resolvê-los.')
  })

  it('explica met, missing e not_applicable com nomes/roles estáveis sem copiar valores', () => {
    const snapshot = createProjectJourneySnapshot({
      projectSlug: 'cliente-sintetico', catalog, rules, projectBrief: brief, artifactIndex: emptyIndex,
      contract: PUBLIC_PROJECT_JOURNEY_CONTRACT,
    })
    const alpha = snapshot.skills.find((skill) => skill.skillId === 'alpha')
    expect(alpha?.requirements).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: 'project.slug', role: 'required_field', status: 'met' }),
      expect.objectContaining({ name: 'Oferta definida', role: 'alternative', status: 'missing' }),
      expect.objectContaining({ name: 'offer.name', role: 'recommended_field', status: 'missing' }),
    ]))
    expect(JSON.stringify(snapshot)).not.toContain('cliente-sintetico')
    expect(snapshot.contractRefs.publicRelease).toBe('cohort-de-marketing@ff1e014')
  })

  it('falha fechado para versão, comando ou hash público divergente', () => {
    expect(() => createProjectJourneySnapshot({
      projectSlug: 'fixture', catalog: { ...catalog, schemaVersion: '9.9.9' }, rules,
      projectBrief: brief, artifactIndex: emptyIndex,
      contract: PUBLIC_PROJECT_JOURNEY_CONTRACT,
    })).toThrow(ProjectJourneyError)
    expect(() => decideNextSkill({
      rules: { ...rules, skills: { ...rules.skills, alpha: { ...rules.skills.alpha, command: '/outro' } } },
      contractRefs: createReadinessContractRefs(rules),
      evaluatedSkills: evaluatePublicSkills({ catalog, rules, projectBrief: brief, artifactIndex: emptyIndex }),
      projectBrief: brief,
      artifactIndex: emptyIndex,
    })).toThrowError(expect.objectContaining({ code: 'INVALID_SKILL_COMMAND' }))
  })

  it('rejeita contractRefs com chaves extras, subset divergente ou avaliação duplicada como o decider público', () => {
    const refs = createReadinessContractRefs(rules)
    expect(() => decideNextSkill({
      rules, contractRefs: { ...refs, privateFallback: true } as never,
      evaluatedSkills: evaluatePublicSkills({ catalog, rules, projectBrief: brief, artifactIndex: emptyIndex }),
      projectBrief: brief, artifactIndex: emptyIndex,
    })).toThrowError(expect.objectContaining({ code: 'INVALID_CONTRACT_REFS' }))
    expect(() => decideNextSkill({
      rules, contractRefs: { ...refs, skills: { ...refs.skills, alpha: { ...refs.skills.alpha, requiredFields: [] } } },
      evaluatedSkills: evaluatePublicSkills({ catalog, rules, projectBrief: brief, artifactIndex: emptyIndex }),
      projectBrief: brief, artifactIndex: emptyIndex,
    })).toThrowError(expect.objectContaining({ code: 'INVALID_CONTRACT_REFS' }))
    const evaluations = evaluatePublicSkills({ catalog, rules, projectBrief: brief, artifactIndex: emptyIndex })
    expect(() => decideNextSkill({
      rules, contractRefs: refs, evaluatedSkills: [...evaluations, evaluations[0]!],
      projectBrief: brief, artifactIndex: emptyIndex,
    })).toThrowError(expect.objectContaining({ code: 'INVALID_SKILL_EVALUATION' }))
  })

  it('retorna o mesmo código fail-closed do módulo público vendorizado para entrada adversarial idêntica', () => {
    const refs = createReadinessContractRefs(rules)
    const adversarial = {
      rules,
      contractRefs: { ...refs, privateFallback: true },
      evaluatedSkills: evaluatePublicSkills({ catalog, rules, projectBrief: brief, artifactIndex: emptyIndex }),
      projectBrief: brief,
      artifactIndex: emptyIndex,
    }
    const errorCode = (run: () => unknown) => {
      try { run() } catch (error) { return (error as { code?: unknown }).code }
      return 'accepted'
    }
    expect(errorCode(() => decideNextSkill(adversarial as never))).toBe('INVALID_CONTRACT_REFS')
    expect(errorCode(() => decidePinnedNextSkill(adversarial))).toBe('INVALID_CONTRACT_REFS')
  })

  it('valida o ArtifactIndex público completo, o slug e a proveniência glob antes de calcular', () => {
    expect(() => createProjectJourneySnapshot({
      projectSlug: 'cliente-sintetico', catalog, rules, projectBrief: brief,
      artifactIndex: fullIndex('outro-projeto') as never, contract: PUBLIC_PROJECT_JOURNEY_CONTRACT,
    })).toThrowError(expect.objectContaining({ code: 'INVALID_ARTIFACT_INDEX' }))
    expect(() => createProjectJourneySnapshot({
      projectSlug: 'cliente-sintetico', catalog, rules, projectBrief: brief,
      artifactIndex: fullIndex('cliente-sintetico', 'arbitrary.md') as never, contract: PUBLIC_PROJECT_JOURNEY_CONTRACT,
    })).toThrowError(expect.objectContaining({ code: 'INVALID_ARTIFACT_INDEX' }))
  })

  it('primaryDone conta pending_confirmation como no disco (23.W4.1 / audit 3.3)', () => {
    const rulesWithPrimary = {
      ...rules,
      skills: {
        ...rules.skills,
        alpha: rule(10, {
          command: '/alpha',
          primaryArtifacts: ['avatar'],
          requiredFields: [],
          requiredArtifacts: [],
        }),
      },
    } as unknown as PublicSkillUnlockRules
    const pendingIndex: PublicArtifactIndex = {
      schemaVersion: 'artifact-index-v1',
      project: { slug: 'cliente-sintetico' },
      rules: { schemaVersion: '0.1.0', confirmationRequiredByDefault: true },
      entries: [{
        artifactType: 'avatar',
        path: 'avatar.md',
        sha256: 'b'.repeat(64),
        sizeBytes: 12,
        origin: { kind: 'declared_glob', rule: 'artifactGlobs.avatar', patterns: ['avatar.md'] },
        confirmationStatus: 'pending_confirmation',
        satisfiesCriticalRequirement: false,
      }],
      summary: { total: 1, confirmed: 0, pendingConfirmation: 1 },
    }
    const evaluated = evaluatePublicSkills({
      catalog,
      rules: rulesWithPrimary,
      projectBrief: brief,
      artifactIndex: pendingIndex,
      projectSlug: 'cliente-sintetico',
    })
    expect(evaluated.find((item) => item.skillId === 'alpha')?.state).toBe('done')
  })
})
