import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { LocalSkillRunner, LocalSkillRunInput, LocalSkillRunOptions, LocalSkillRunResult } from './local-skill-runner.js'
import {
  buildCapabilityIndex,
  resolveRunnerPortFromIndex,
  type SkillCapability,
} from './external-research/skill-capabilities.js'
import { VisualProductionLocalRunner } from './visual-production/runner.js'

interface CatalogSkillCapabilitiesRow {
  id: string
  capabilities?: readonly string[]
}

/**
 * Routes skill runs to specialized adapters based on catalog `capabilities`
 * (23.W6.1 / finding 7.3) — not hardcoded skill-id lists.
 *
 * - `creative_factory` → Creative Factory runner
 * - `visual_production` → Visual production runner
 * - default → generic local skill runner
 */
export class RoutedLocalSkillRunner implements LocalSkillRunner {
  private readonly defaultRunner: LocalSkillRunner
  private readonly creativeRunner: LocalSkillRunner
  private readonly visualRunner: LocalSkillRunner
  private readonly repoRoot: string
  private capabilityIndex: Map<string, ReadonlySet<SkillCapability>> | null = null
  private capabilityIndexLoad: Promise<Map<string, ReadonlySet<SkillCapability>>> | null = null

  constructor(
    defaultRunner: LocalSkillRunner,
    creativeRunner: LocalSkillRunner,
    options?: { repoRoot?: string; capabilityIndex?: Map<string, ReadonlySet<SkillCapability>> },
  ) {
    this.defaultRunner = defaultRunner
    this.creativeRunner = creativeRunner
    this.visualRunner = new VisualProductionLocalRunner(defaultRunner, creativeRunner)
    this.repoRoot = options?.repoRoot
      ?? process.env.COHORT_REPO_ROOT
      ?? resolve(process.cwd(), '../..')
    if (options?.capabilityIndex) {
      this.capabilityIndex = options.capabilityIndex
    }
  }

  private async loadCapabilityIndex(): Promise<Map<string, ReadonlySet<SkillCapability>>> {
    if (this.capabilityIndex) return this.capabilityIndex
    if (!this.capabilityIndexLoad) {
      this.capabilityIndexLoad = (async () => {
        const catalogPath = resolve(this.repoRoot, 'data/skill-catalog.json')
        const catalog = JSON.parse(await readFile(catalogPath, 'utf8')) as {
          skills: CatalogSkillCapabilitiesRow[]
        }
        const index = buildCapabilityIndex(catalog.skills)
        this.capabilityIndex = index
        return index
      })().catch((error) => {
        this.capabilityIndexLoad = null
        throw error
      })
    }
    return this.capabilityIndexLoad
  }

  async run(skillId: string, input: LocalSkillRunInput, options?: LocalSkillRunOptions): Promise<LocalSkillRunResult> {
    const index = await this.loadCapabilityIndex()
    const port = resolveRunnerPortFromIndex(index, skillId)
    if (port === 'creative_factory') return this.creativeRunner.run(skillId, input, options)
    if (port === 'visual_production') return this.visualRunner.run(skillId, input, options)
    return this.defaultRunner.run(skillId, input, options)
  }
}
