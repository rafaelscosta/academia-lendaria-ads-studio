/**
 * Catalog-driven skill capability resolution (Epic 23 / 23.W6.1 / finding 7.3).
 *
 * Server adapters and runners MUST resolve behavior via these capabilities,
 * not via hardcoded skill-id allowlists. A new skill that declares an existing
 * capability in `data/skill-catalog.json` is routed without server list edits.
 */

export const SKILL_CAPABILITIES = [
  'external_research',
  'media_intake',
  'brand_design',
  'visual_production',
  'creative_factory',
  'traffic_panel',
  'traffic_diagnostics',
] as const

export type SkillCapability = (typeof SKILL_CAPABILITIES)[number]

export interface CatalogSkillWithCapabilities {
  id: string
  capabilities?: readonly string[] | null
}

/** Runner port selected by capability (routed-skill-runner). */
export type SkillRunnerPort = 'default' | 'creative_factory' | 'visual_production'

const CAPABILITY_SET: ReadonlySet<string> = new Set(SKILL_CAPABILITIES)

export function isSkillCapability(value: string): value is SkillCapability {
  return CAPABILITY_SET.has(value)
}

/**
 * Normalize catalog capabilities: drop unknown tokens, preserve order, unique.
 * Unknown tokens are ignored (fail-soft) so older catalog clients stay forward-compatible.
 */
export function normalizeSkillCapabilities(
  raw: readonly string[] | null | undefined,
): readonly SkillCapability[] {
  if (!raw?.length) return []
  const seen = new Set<SkillCapability>()
  const out: SkillCapability[] = []
  for (const item of raw) {
    if (!isSkillCapability(item) || seen.has(item)) continue
    seen.add(item)
    out.push(item)
  }
  return out
}

export function skillCapabilitiesOf(
  skill: CatalogSkillWithCapabilities | null | undefined,
): readonly SkillCapability[] {
  return normalizeSkillCapabilities(skill?.capabilities ?? undefined)
}

export function hasSkillCapability(
  skill: CatalogSkillWithCapabilities | null | undefined,
  capability: SkillCapability,
): boolean {
  return skillCapabilitiesOf(skill).includes(capability)
}

/** O(1) lookup map: skillId → capability set. */
export function buildCapabilityIndex(
  skills: readonly CatalogSkillWithCapabilities[],
): Map<string, ReadonlySet<SkillCapability>> {
  const index = new Map<string, ReadonlySet<SkillCapability>>()
  for (const skill of skills) {
    index.set(skill.id, new Set(skillCapabilitiesOf(skill)))
  }
  return index
}

export function indexHasCapability(
  index: Map<string, ReadonlySet<SkillCapability>>,
  skillId: string,
  capability: SkillCapability,
): boolean {
  return index.get(skillId)?.has(capability) === true
}

/**
 * Resolve which specialized runner port handles a skill, from catalog capabilities.
 * Priority: creative_factory > visual_production > default.
 */
export function resolveRunnerPort(
  skill: CatalogSkillWithCapabilities | null | undefined,
): SkillRunnerPort {
  const caps = skillCapabilitiesOf(skill)
  if (caps.includes('creative_factory')) return 'creative_factory'
  if (caps.includes('visual_production')) return 'visual_production'
  return 'default'
}

export function resolveRunnerPortFromIndex(
  index: Map<string, ReadonlySet<SkillCapability>>,
  skillId: string,
): SkillRunnerPort {
  const caps = index.get(skillId)
  if (caps?.has('creative_factory')) return 'creative_factory'
  if (caps?.has('visual_production')) return 'visual_production'
  return 'default'
}

/**
 * Catalog-backed external-research gate (replaces hardcoded EXTERNAL_RESEARCH_SKILLS).
 * Prefer `hasSkillCapability(skill, 'external_research')` at call sites that already
 * hold the catalog skill entry.
 */
export function isExternalResearchCapable(
  skill: CatalogSkillWithCapabilities | null | undefined,
): boolean {
  return hasSkillCapability(skill, 'external_research')
}
