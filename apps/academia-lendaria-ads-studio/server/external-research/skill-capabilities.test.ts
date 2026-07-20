import { describe, expect, it } from 'vitest'
import {
  buildCapabilityIndex,
  hasSkillCapability,
  isExternalResearchCapable,
  isSkillCapability,
  normalizeSkillCapabilities,
  resolveRunnerPort,
  resolveRunnerPortFromIndex,
  skillCapabilitiesOf,
  type CatalogSkillWithCapabilities,
} from './skill-capabilities.js'

const sampleCatalog: CatalogSkillWithCapabilities[] = [
  { id: 'avatar-funil', capabilities: ['external_research'] },
  { id: 'conteudo-funil', capabilities: ['external_research', 'media_intake'] },
  {
    id: 'criativos-funil',
    capabilities: ['external_research', 'media_intake', 'visual_production'],
  },
  { id: 'mockup-produto-funil', capabilities: ['visual_production'] },
  { id: 'ads-creative-factory', capabilities: ['creative_factory'] },
  { id: 'design-md', capabilities: ['brand_design'] },
  { id: 'diagnosticador', capabilities: ['traffic_panel', 'traffic_diagnostics'] },
  { id: 'offerbook', capabilities: [] },
  { id: 'legacy-no-caps' },
]

describe('skill-capabilities (23.W6.1 / finding 7.3)', () => {
  it('normalizes typed capabilities and drops unknown tokens', () => {
    expect(normalizeSkillCapabilities(['external_research', 'nope', 'external_research', 'media_intake']))
      .toEqual(['external_research', 'media_intake'])
    expect(isSkillCapability('external_research')).toBe(true)
    expect(isSkillCapability('meta_write')).toBe(false)
  })

  it('resolves capabilities from catalog skill entries, not id lists', () => {
    const avatar = sampleCatalog.find((s) => s.id === 'avatar-funil')
    const offerbook = sampleCatalog.find((s) => s.id === 'offerbook')
    const legacy = sampleCatalog.find((s) => s.id === 'legacy-no-caps')

    expect(hasSkillCapability(avatar, 'external_research')).toBe(true)
    expect(isExternalResearchCapable(avatar)).toBe(true)
    expect(hasSkillCapability(offerbook, 'external_research')).toBe(false)
    expect(isExternalResearchCapable(offerbook)).toBe(false)
    expect(skillCapabilitiesOf(legacy)).toEqual([])
    expect(hasSkillCapability(undefined, 'external_research')).toBe(false)
  })

  it('routes specialized runners by capability (creative > visual > default)', () => {
    expect(resolveRunnerPort(sampleCatalog.find((s) => s.id === 'ads-creative-factory')))
      .toBe('creative_factory')
    expect(resolveRunnerPort(sampleCatalog.find((s) => s.id === 'criativos-funil')))
      .toBe('visual_production')
    expect(resolveRunnerPort(sampleCatalog.find((s) => s.id === 'mockup-produto-funil')))
      .toBe('visual_production')
    expect(resolveRunnerPort(sampleCatalog.find((s) => s.id === 'avatar-funil')))
      .toBe('default')
    expect(resolveRunnerPort(undefined)).toBe('default')
  })

  it('indexes capabilities so a NEW skill with an existing capability needs no server list edit', () => {
    const extended: CatalogSkillWithCapabilities[] = [
      ...sampleCatalog,
      // New research skill: only catalog change — same external_research capability.
      { id: 'nova-pesquisa-funil', capabilities: ['external_research'] },
      // New visual skill: only catalog change.
      { id: 'nova-galeria-funil', capabilities: ['visual_production'] },
    ]
    const index = buildCapabilityIndex(extended)

    expect(indexHasExternal(index, 'nova-pesquisa-funil')).toBe(true)
    expect(indexHasExternal(index, 'offerbook')).toBe(false)
    expect(resolveRunnerPortFromIndex(index, 'nova-galeria-funil')).toBe('visual_production')
    expect(resolveRunnerPortFromIndex(index, 'nova-pesquisa-funil')).toBe('default')
    expect(resolveRunnerPortFromIndex(index, 'ads-creative-factory')).toBe('creative_factory')
    expect(resolveRunnerPortFromIndex(index, 'unknown-skill')).toBe('default')
  })

  it('maps traffic panel / diagnostics capabilities independently of skill ids', () => {
    const diag = sampleCatalog.find((s) => s.id === 'diagnosticador')
    expect(hasSkillCapability(diag, 'traffic_panel')).toBe(true)
    expect(hasSkillCapability(diag, 'traffic_diagnostics')).toBe(true)
    expect(hasSkillCapability(sampleCatalog.find((s) => s.id === 'design-md'), 'brand_design')).toBe(true)
    expect(hasSkillCapability(sampleCatalog.find((s) => s.id === 'conteudo-funil'), 'media_intake')).toBe(true)
  })
})

function indexHasExternal(
  index: Map<string, ReadonlySet<string>>,
  skillId: string,
): boolean {
  return index.get(skillId)?.has('external_research') === true
}
