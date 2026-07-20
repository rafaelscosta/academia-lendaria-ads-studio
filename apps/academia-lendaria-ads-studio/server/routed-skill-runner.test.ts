import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildCapabilityIndex } from './external-research/skill-capabilities.js'
import type { LocalSkillRunner, LocalSkillRunInput, LocalSkillRunResult } from './local-skill-runner.js'
import { RoutedLocalSkillRunner } from './routed-skill-runner.js'

function stubRunner(label: string): LocalSkillRunner & { calls: string[] } {
  const calls: string[] = []
  return {
    calls,
    async run(skillId: string, _input: LocalSkillRunInput): Promise<LocalSkillRunResult> {
      calls.push(`${label}:${skillId}`)
      return {
        skillId,
        skillHash: 'hash',
        model: 'stub',
        proposal: {
          summary: label,
          resultMarkdown: label,
          artifacts: [],
          fields: [],
          questions: [],
          warnings: [],
        },
      }
    },
  }
}

const input: LocalSkillRunInput = {
  projectId: 'proj-1',
  brief: {},
}

describe('RoutedLocalSkillRunner capability resolution (23.W6.1)', () => {
  it('routes by catalog capabilities, not hardcoded skill ids', async () => {
    const defaultRunner = stubRunner('default')
    const creativeRunner = stubRunner('creative')
    // Inject index so we do not depend on disk for unit isolation; includes a
    // NEW skill with existing capabilities to prove AC3 (no server list edit).
    const index = buildCapabilityIndex([
      { id: 'ads-creative-factory', capabilities: ['creative_factory'] },
      { id: 'criativos-funil', capabilities: ['visual_production'] },
      { id: 'mockup-produto-funil', capabilities: ['visual_production'] },
      { id: 'avatar-funil', capabilities: ['external_research'] },
      { id: 'nova-galeria-x', capabilities: ['visual_production'] },
      { id: 'nova-cf-x', capabilities: ['creative_factory'] },
    ])

    const routed = new RoutedLocalSkillRunner(defaultRunner, creativeRunner, { capabilityIndex: index })

    await routed.run('ads-creative-factory', input)
    expect(creativeRunner.calls).toContain('creative:ads-creative-factory')

    await routed.run('nova-cf-x', input)
    expect(creativeRunner.calls).toContain('creative:nova-cf-x')

    await routed.run('avatar-funil', input)
    expect(defaultRunner.calls).toContain('default:avatar-funil')

    // Unknown skill without capabilities → default
    await routed.run('offerbook', input)
    expect(defaultRunner.calls).toContain('default:offerbook')
  })

  it('loads capability index from catalog path when not injected', async () => {
    const defaultRunner = stubRunner('default')
    const creativeRunner = stubRunner('creative')
    const repoRoot = process.env.COHORT_REPO_ROOT ?? resolve(process.cwd(), '../..')
    const routed = new RoutedLocalSkillRunner(defaultRunner, creativeRunner, { repoRoot })

    await routed.run('ads-creative-factory', input)
    expect(creativeRunner.calls).toContain('creative:ads-creative-factory')

    await routed.run('offerbook', input)
    expect(defaultRunner.calls).toContain('default:offerbook')
  })
})
