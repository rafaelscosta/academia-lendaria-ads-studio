import {
  SkillReadinessError as PinnedSkillReadinessError,
  decideNextSkill as decidePinnedNextSkill,
} from './public-skill-readiness.mjs'

export type PublicReadinessState = 'available' | 'recommended' | 'almost' | 'blocked' | 'not_applicable' | 'done'

export interface PublicSkillCatalog {
  schemaVersion: string
  skills: Array<{ id: string; title?: string; order: number }>
  edges?: Array<{ from: string; to: string; type: string }>
}

interface PublicCondition { field: string; equals?: unknown; in?: readonly unknown[]; reason?: string }
interface PublicAnyOf { label: string; fields?: readonly string[]; artifacts?: readonly string[]; matches?: Readonly<Record<string, unknown>> }
export interface PublicUnlockRule {
  command: string
  priority: number
  recommendationEligible: boolean
  primaryArtifacts?: readonly string[]
  requiredFields?: readonly string[]
  requiredArtifacts?: readonly string[]
  recommendedFields?: readonly string[]
  recommendedArtifacts?: readonly string[]
  anyOf?: readonly PublicAnyOf[]
  notApplicableWhen?: readonly PublicCondition[]
}

export interface PublicSkillUnlockRules {
  schemaVersion: string
  states: PublicReadinessState[]
  artifactGlobs: Record<string, string[]>
  artifactIndex: { schemaVersion: string; confirmationRequiredByDefault: boolean }
  skills: Record<string, PublicUnlockRule>
}

export interface PublicProjectBrief {
  schemaVersion: string
  status: 'draft' | 'active' | 'superseded'
  data: Record<string, unknown>
}

export interface PublicArtifactIndexEntry {
  artifactType: string
  path: string
  sha256: string
  sizeBytes: number
  origin: { kind: 'declared_glob'; rule: string; patterns: string[] }
  confirmationStatus: 'confirmed' | 'pending_confirmation'
  satisfiesCriticalRequirement: boolean
}

export interface PublicArtifactIndex {
  schemaVersion: 'artifact-index-v1'
  project: { slug: string }
  rules: { schemaVersion: '0.1.0'; confirmationRequiredByDefault: boolean }
  entries: PublicArtifactIndexEntry[]
  summary: { total: number; confirmed: number; pendingConfirmation: number }
}

export interface PublicSkillEvaluation {
  skillId: string
  state: PublicReadinessState
  missingFields: string[]
  missingArtifacts: string[]
  missingAnyOf: string[]
  metAnyOf: string[]
  recommendedMissing: string[]
  reason?: string
}

export interface ReadinessContractRefs {
  schemaVersion: 'skill-readiness-contract-refs-v1'
  rulesSchemaVersion: '0.1.0'
  projectBriefSchemaVersion: '1.0.0'
  artifactIndexSchemaVersion: 'artifact-index-v1'
  artifactTypes: string[]
  skills: Record<string, {
    requiredFields: string[]
    requiredArtifacts: string[]
    anyOfLabels: string[]
    recommended: string[]
  }>
}

export interface PublicReadinessDecision {
  schemaVersion: 'skill-readiness-decision-v1'
  state: PublicReadinessState
  nextSkill: { id: string; command: string; state: PublicReadinessState; priority: number } | null
  metRequirements: { fields: string[]; artifacts: string[]; paths: string[] }
  missingRequirements: { fields: string[]; artifacts: string[]; paths: string[]; recommended: string[] }
  evidence: {
    projectBrief: { present: boolean; contract: 'project-brief-v1' | 'none'; status: string }
    artifactIndex: { present: boolean; contract: 'artifact-index-v1' | 'none'; total: number; confirmed: number; pendingConfirmation: number }
  }
  reason: string
}

export const PUBLIC_PROJECT_JOURNEY_CONTRACT = Object.freeze({
  publicRelease: 'cohort-de-marketing@ff1e014',
  catalogVersion: '1.0.0',
  catalogSha256: 'f1c0818e5a858567a9ecf73be8c0ec56211d66fb257b764587d23396c24b38e2',
  rulesVersion: '0.1.0',
  rulesSha256: 'c74d592979332212a639385058f52eb8327e3b4495bff352d61ed7845346e75c',
})

export class ProjectJourneyError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'ProjectJourneyError'
    this.code = code
  }
}

const PUBLIC_STATES: PublicReadinessState[] = ['available', 'recommended', 'almost', 'blocked', 'not_applicable', 'done']
// Explicitly reject C0/C1 controls in public artifact paths.
// eslint-disable-next-line no-control-regex
const SAFE_PATH = /^(?!\/)(?![A-Za-z]:[\\/])(?!.*\\)(?!.*(?:^|\/)\.\.?(?:\/|$))[^\u0000-\u001f\u007f-\u009f]+$/u
const SAFE_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const SAFE_TYPE = /^[A-Za-z][A-Za-z0-9]*$/
const SENSITIVE_TOKENS = new Set([
  'credential', 'credentials', 'credencial', 'credenciais', 'env', 'password', 'passwords',
  'private', 'privado', 'secret', 'secrets', 'segredo', 'segredos', 'senha', 'senhas',
  'token', 'tokens',
])
const SENSITIVE_PATTERNS = [
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bsk_(?:live|test)_[A-Za-z0-9]{16,}\b/,
  /\bsk-(?:live-|test-|proj-)?[A-Za-z0-9_-]{20,}\b/,
  /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/i,
  /\bglpat-[A-Za-z0-9_-]{20,}\b/i,
  /\bnpm_[A-Za-z0-9]{30,}\b/i,
  /\bpypi-[A-Za-z0-9_-]{20,}\b/i,
  /\bxox[baprs]-[A-Za-z0-9-]{20,}\b/i,
  /\bAIza[A-Za-z0-9_-]{30,}\b/,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{6,}\b/,
]

function fail(code: string, message: string): never { throw new ProjectJourneyError(code, message) }
function isRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === 'object' && !Array.isArray(value) }
function sorted(values: readonly string[]): string[] { return [...new Set(values)].sort((a, b) => a.localeCompare(b)) }
function sameSet(left: Iterable<string>, right: Iterable<string>): boolean { return JSON.stringify(sorted([...left])) === JSON.stringify(sorted([...right])) }
function safeList(value: unknown): value is string[] { return Array.isArray(value) && value.every((item) => typeof item === 'string' && item.length > 0) && new Set(value).size === value.length }
function exactKeys(value: unknown, expected: readonly string[]): boolean {
  return isRecord(value) && Object.keys(value).sort().join('|') === [...expected].sort().join('|')
}
function safePath(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 512 && SAFE_PATH.test(value)
    && value.split('/').every((segment) => segment.length > 0 && !segment.toLowerCase().split(/[._-]+/).some((token) => SENSITIVE_TOKENS.has(token)))
}
function assertSafeReference(value: string): void {
  if (SENSITIVE_PATTERNS.some((pattern) => pattern.test(value))) fail('INVALID_ARTIFACT_INDEX', 'Um path de artefato contém uma assinatura sensível.')
}
function matchArtifactSegment(value: string, pattern: string): boolean {
  if (value.includes('/') || pattern.includes('/')) return false
  let previous = Array(pattern.length + 1).fill(false) as boolean[]
  previous[0] = true
  for (let patternIndex = 1; patternIndex <= pattern.length; patternIndex += 1) {
    if (pattern[patternIndex - 1] === '*') previous[patternIndex] = previous[patternIndex - 1]!
  }
  for (let valueIndex = 1; valueIndex <= value.length; valueIndex += 1) {
    const current = Array(pattern.length + 1).fill(false) as boolean[]
    for (let patternIndex = 1; patternIndex <= pattern.length; patternIndex += 1) {
      const token = pattern[patternIndex - 1]
      if (token === '*') current[patternIndex] = current[patternIndex - 1]! || previous[patternIndex]!
      else if (token === '?' || token === value[valueIndex - 1]) current[patternIndex] = previous[patternIndex - 1]!
    }
    previous = current
  }
  return previous[pattern.length]!
}
export function matchesArtifactGlob(relativePath: string, pattern: string): boolean {
  if (!safePath(relativePath) || !safePath(pattern)
    || pattern.split('/').at(-1) === '**'
    || pattern.split('/').some((part) => part === '**' ? false : part.includes('**'))) return false
  const valueSegments = relativePath.split('/')
  const patternSegments = pattern.split('/')
  const memo = new Map<string, boolean>()
  const matches = (valueIndex: number, patternIndex: number): boolean => {
    const key = `${valueIndex}:${patternIndex}`
    const known = memo.get(key)
    if (known != null) return known
    let result: boolean
    if (patternIndex === patternSegments.length) result = valueIndex === valueSegments.length
    else if (patternSegments[patternIndex] === '**') {
      result = matches(valueIndex, patternIndex + 1)
        || (valueIndex < valueSegments.length && matches(valueIndex + 1, patternIndex))
    } else {
      result = valueIndex < valueSegments.length
        && matchArtifactSegment(valueSegments[valueIndex]!, patternSegments[patternIndex]!)
        && matches(valueIndex + 1, patternIndex + 1)
    }
    memo.set(key, result)
    return result
  }
  return matches(0, 0)
}
function getPath(document: Record<string, unknown>, dottedPath: string): unknown {
  return dottedPath.split('.').reduce<unknown>((value, key) => isRecord(value) ? value[key] : undefined, document)
}
function filled(value: unknown): boolean {
  if (Array.isArray(value)) return value.length > 0
  if (isRecord(value)) return Object.values(value).some(filled)
  return value !== undefined && value !== null && value !== '' && value !== false && value !== 0
}

function validatePinnedContract(contract: typeof PUBLIC_PROJECT_JOURNEY_CONTRACT): void {
  for (const [key, expected] of Object.entries(PUBLIC_PROJECT_JOURNEY_CONTRACT)) {
    if (contract[key as keyof typeof contract] !== expected) fail('PUBLIC_CONTRACT_MISMATCH', 'A release pública pinada diverge do contrato aprovado.')
  }
}

function validateInputs(catalog: PublicSkillCatalog, rules: PublicSkillUnlockRules): void {
  if (!isRecord(catalog) || catalog.schemaVersion !== PUBLIC_PROJECT_JOURNEY_CONTRACT.catalogVersion || !Array.isArray(catalog.skills)) {
    fail('INVALID_SKILL_CATALOG', 'O catálogo público está ausente ou em versão não suportada.')
  }
  if (!isRecord(rules) || rules.schemaVersion !== '0.1.0' || !isRecord(rules.skills)
    || !Array.isArray(rules.states) || !sameSet(rules.states, PUBLIC_STATES)
    || !isRecord(rules.artifactGlobs) || rules.artifactIndex?.schemaVersion !== 'artifact-index-v1') {
    fail('INVALID_READINESS_RULES', 'As regras públicas estão ausentes ou em versão não suportada.')
  }
  const ids = catalog.skills.map((skill) => skill.id)
  if (!safeList(ids) || !sameSet(ids, Object.keys(rules.skills))) fail('CATALOG_RULES_DRIFT', 'Catálogo e regras públicas divergem na lista de skills.')
  for (const [skillId, rule] of Object.entries(rules.skills)) {
    if (rule.command !== `/${skillId}`) fail('INVALID_SKILL_COMMAND', `O comando canônico de ${skillId} diverge do ID público.`)
    if (!Number.isSafeInteger(rule.priority) || rule.priority < 0) fail('INVALID_SKILL_PRIORITY', `A prioridade pública de ${skillId} é inválida.`)
    if (typeof rule.recommendationEligible !== 'boolean') fail('INVALID_RECOMMENDATION_POLICY', `A elegibilidade pública de ${skillId} é inválida.`)
  }
}

export function createReadinessContractRefs(rules: PublicSkillUnlockRules): ReadinessContractRefs {
  if (!isRecord(rules) || rules.schemaVersion !== '0.1.0' || !isRecord(rules.skills) || !isRecord(rules.artifactGlobs)) {
    fail('INVALID_READINESS_RULES', 'Não foi possível derivar referências das regras públicas.')
  }
  return {
    schemaVersion: 'skill-readiness-contract-refs-v1', rulesSchemaVersion: '0.1.0',
    projectBriefSchemaVersion: '1.0.0', artifactIndexSchemaVersion: 'artifact-index-v1',
    artifactTypes: sorted(Object.keys(rules.artifactGlobs)),
    skills: Object.fromEntries(Object.entries(rules.skills).map(([skillId, rule]) => [skillId, {
      requiredFields: sorted(rule.requiredFields ?? []),
      requiredArtifacts: sorted(rule.requiredArtifacts ?? []),
      anyOfLabels: sorted((rule.anyOf ?? []).map((group) => group.label)),
      recommended: sorted([...(rule.recommendedFields ?? []), ...(rule.recommendedArtifacts ?? [])]),
    }])),
  }
}

function validateEvidence(
  projectBrief: PublicProjectBrief | null,
  artifactIndex: PublicArtifactIndex | null,
  refs: ReadinessContractRefs,
  rules?: PublicSkillUnlockRules,
  projectSlug?: string,
): void {
  if (projectBrief && (projectBrief.schemaVersion !== '1.0.0' || !['draft', 'active', 'superseded'].includes(projectBrief.status) || !isRecord(projectBrief.data))) {
    fail('INVALID_PROJECT_BRIEF_VERSION', 'O ProjectBrief está ausente, malformado ou em versão não suportada.')
  }
  if (!artifactIndex) return
  if (!rules
    || !exactKeys(artifactIndex, ['schemaVersion', 'project', 'rules', 'entries', 'summary'])
    || artifactIndex.schemaVersion !== 'artifact-index-v1'
    || !exactKeys(artifactIndex.project, ['slug']) || !SAFE_SLUG.test(artifactIndex.project.slug)
    || (projectSlug != null && artifactIndex.project.slug !== projectSlug)
    || !exactKeys(artifactIndex.rules, ['schemaVersion', 'confirmationRequiredByDefault'])
    || artifactIndex.rules.schemaVersion !== rules.schemaVersion
    || artifactIndex.rules.confirmationRequiredByDefault !== rules.artifactIndex.confirmationRequiredByDefault
    || !Array.isArray(artifactIndex.entries)
    || !exactKeys(artifactIndex.summary, ['total', 'confirmed', 'pendingConfirmation'])) {
    fail('INVALID_ARTIFACT_INDEX', 'O ArtifactIndex não corresponde ao contrato v1 ou pertence a outro projeto.')
  }
  const paths = new Set<string>()
  for (const entry of artifactIndex.entries) {
    const patterns = rules.artifactGlobs[entry.artifactType]
    if (!exactKeys(entry, ['artifactType', 'path', 'sha256', 'sizeBytes', 'origin', 'confirmationStatus', 'satisfiesCriticalRequirement'])
      || !SAFE_TYPE.test(entry.artifactType) || !refs.artifactTypes.includes(entry.artifactType)
      || !safePath(entry.path) || !/^[a-f0-9]{64}$/.test(entry.sha256)
      || !Number.isSafeInteger(entry.sizeBytes) || entry.sizeBytes < 0
      || !exactKeys(entry.origin, ['kind', 'rule', 'patterns']) || entry.origin.kind !== 'declared_glob'
      || entry.origin.rule !== `artifactGlobs.${entry.artifactType}`
      || !Array.isArray(entry.origin.patterns) || entry.origin.patterns.length === 0
      || !patterns || !entry.origin.patterns.every((pattern) => patterns.includes(pattern) && matchesArtifactGlob(entry.path, pattern))
      || !['confirmed', 'pending_confirmation'].includes(entry.confirmationStatus)
      || entry.satisfiesCriticalRequirement !== (entry.confirmationStatus === 'confirmed')
      || paths.has(entry.path)) {
      fail('INVALID_ARTIFACT_INDEX', 'Uma entrada do ArtifactIndex é inválida ou não corresponde à proveniência pública.')
    }
    for (const reference of [entry.artifactType, entry.path, entry.origin.kind, entry.origin.rule, ...entry.origin.patterns]) assertSafeReference(reference)
    paths.add(entry.path)
  }
  const confirmed = artifactIndex.entries.filter((entry) => entry.confirmationStatus === 'confirmed').length
  if (artifactIndex.summary.total !== artifactIndex.entries.length || artifactIndex.summary.confirmed !== confirmed
    || artifactIndex.summary.pendingConfirmation !== artifactIndex.entries.length - confirmed) {
    fail('INVALID_ARTIFACT_INDEX', 'O resumo do ArtifactIndex é inconsistente.')
  }
}

export function evaluatePublicSkills(input: {
  catalog: PublicSkillCatalog; rules: PublicSkillUnlockRules; projectBrief: PublicProjectBrief | null;
  artifactIndex: PublicArtifactIndex | null; projectSlug?: string
}): PublicSkillEvaluation[] {
  validateInputs(input.catalog, input.rules)
  const refs = createReadinessContractRefs(input.rules)
  validateEvidence(input.projectBrief, input.artifactIndex, refs, input.rules, input.projectSlug)
  const data = input.projectBrief?.data ?? {}
  const artifacts = new Set(input.artifactIndex?.entries.filter((entry) => entry.confirmationStatus === 'confirmed').map((entry) => entry.artifactType) ?? [])
  const conditionMatches = (condition: PublicCondition) => {
    const value = getPath(data, condition.field)
    return Object.hasOwn(condition, 'equals') ? value === condition.equals : Array.isArray(condition.in) && condition.in.includes(value)
  }
  const groupMatches = (group: PublicAnyOf) => {
    if (group.matches && Object.entries(group.matches).some(([field, expected]) => {
      const value = getPath(data, field)
      return Array.isArray(expected) ? !expected.includes(value) : value !== expected
    })) return false
    return (group.fields ?? []).every((field) => filled(getPath(data, field)))
      && (group.artifacts ?? []).every((artifact) => artifacts.has(artifact))
  }
  return input.catalog.skills.map((skill) => {
    const rule = input.rules.skills[skill.id]!
    const notApplicable = (rule.notApplicableWhen ?? []).find(conditionMatches)
    if (notApplicable) return { skillId: skill.id, state: 'not_applicable' as const, missingFields: [], missingArtifacts: [], missingAnyOf: [], metAnyOf: [], recommendedMissing: [], reason: notApplicable.reason }
    const primaryDone = (rule.primaryArtifacts ?? []).length > 0 && (rule.primaryArtifacts ?? []).every((artifact) => artifacts.has(artifact))
    if (primaryDone) return { skillId: skill.id, state: 'done' as const, missingFields: [], missingArtifacts: [], missingAnyOf: [], metAnyOf: [], recommendedMissing: [] }
    const missingFields = (rule.requiredFields ?? []).filter((field) => !filled(getPath(data, field)))
    const missingArtifacts = (rule.requiredArtifacts ?? []).filter((artifact) => !artifacts.has(artifact))
    const groups = rule.anyOf ?? []
    const metAnyOf = groups.filter(groupMatches).map((group) => group.label)
    const missingAnyOf = groups.length === 0 || metAnyOf.length > 0 ? [] : groups.map((group) => group.label)
    const recommendedMissing = [
      ...(rule.recommendedFields ?? []).filter((field) => !filled(getPath(data, field))),
      ...(rule.recommendedArtifacts ?? []).filter((artifact) => !artifacts.has(artifact)),
    ]
    const hardMissing = missingFields.length + missingArtifacts.length + missingAnyOf.length
    const state: PublicReadinessState = hardMissing > 0 ? hardMissing <= 2 ? 'almost' : 'blocked' : recommendedMissing.length ? 'recommended' : 'available'
    return { skillId: skill.id, state, missingFields, missingArtifacts, missingAnyOf, metAnyOf, recommendedMissing }
  })
}

export function decideNextSkill(input: {
  rules: PublicSkillUnlockRules; contractRefs: ReadinessContractRefs; evaluatedSkills: PublicSkillEvaluation[];
  projectBrief: PublicProjectBrief | null; artifactIndex: PublicArtifactIndex | null
}): PublicReadinessDecision {
  try {
    return decidePinnedNextSkill(input) as PublicReadinessDecision
  } catch (error) {
    if (error instanceof PinnedSkillReadinessError) throw new ProjectJourneyError(error.code, error.message)
    throw error
  }
}

export type RequirementRole = 'required_field' | 'required_artifact' | 'alternative' | 'recommended_field' | 'recommended_artifact' | 'scope'
export interface ProjectJourneyRequirement { name: string; role: RequirementRole; status: 'met' | 'missing' | 'not_applicable'; reason: string }
export interface ProjectJourneySkill { skillId: string; state: PublicReadinessState; requirements: ProjectJourneyRequirement[]; reason?: string }
export interface ProjectJourneySnapshot {
  schemaVersion: 'project-journey-v1'; readOnly: true; contractRefs: typeof PUBLIC_PROJECT_JOURNEY_CONTRACT & ReadinessContractRefs;
  decision: PublicReadinessDecision; skills: ProjectJourneySkill[]
}

export function createProjectJourneySnapshot(input: {
  projectSlug: string; catalog: PublicSkillCatalog; rules: PublicSkillUnlockRules;
  projectBrief: PublicProjectBrief | null; artifactIndex: PublicArtifactIndex | null;
  contract: typeof PUBLIC_PROJECT_JOURNEY_CONTRACT
}): ProjectJourneySnapshot {
  validatePinnedContract(input.contract)
  validateInputs(input.catalog, input.rules)
  const refs = createReadinessContractRefs(input.rules)
  const evaluations = evaluatePublicSkills(input)
  const decision = decideNextSkill({ rules: input.rules, contractRefs: refs, evaluatedSkills: evaluations, projectBrief: input.projectBrief, artifactIndex: input.artifactIndex })
  const skills = evaluations.map<ProjectJourneySkill>((evaluation) => {
    const rule = input.rules.skills[evaluation.skillId]!
    if (evaluation.state === 'not_applicable') return {
      skillId: evaluation.skillId, state: evaluation.state,
      requirements: [{ name: 'applicability', role: 'scope', status: 'not_applicable', reason: evaluation.reason ?? 'A skill não se aplica ao contexto declarado.' }],
      reason: evaluation.reason,
    }
    const requirement = (name: string, role: RequirementRole, missing: boolean): ProjectJourneyRequirement => ({ name, role, status: missing ? 'missing' : 'met', reason: `${role}:${missing ? 'missing' : 'met'}` })
    return {
      skillId: evaluation.skillId, state: evaluation.state,
      requirements: [
        ...(rule.requiredFields ?? []).map((name) => requirement(name, 'required_field', evaluation.missingFields.includes(name))),
        ...(rule.requiredArtifacts ?? []).map((name) => requirement(name, 'required_artifact', evaluation.missingArtifacts.includes(name))),
        ...(rule.anyOf ?? []).map(({ label }) => requirement(label, 'alternative', evaluation.missingAnyOf.includes(label))),
        ...(rule.recommendedFields ?? []).map((name) => requirement(name, 'recommended_field', evaluation.recommendedMissing.includes(name))),
        ...(rule.recommendedArtifacts ?? []).map((name) => requirement(name, 'recommended_artifact', evaluation.recommendedMissing.includes(name))),
      ],
    }
  })
  return { schemaVersion: 'project-journey-v1', readOnly: true, contractRefs: { ...PUBLIC_PROJECT_JOURNEY_CONTRACT, ...refs }, decision, skills }
}
