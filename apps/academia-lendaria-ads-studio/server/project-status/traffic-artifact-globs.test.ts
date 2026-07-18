import { describe, expect, it } from 'vitest'
import { matchesArtifactGlob } from './status.js'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const repoRoot = resolve(import.meta.dirname, '../../../..')
const rules = JSON.parse(
  readFileSync(resolve(repoRoot, 'data/skill-unlock-rules.json'), 'utf8'),
) as { artifactGlobs: Record<string, string[]> }

function anyMatch(path: string, artifactType: string): boolean {
  const patterns = rules.artifactGlobs[artifactType] ?? []
  return patterns.some((pattern) => matchesArtifactGlob(path, pattern))
}

describe('23.W1.4 traffic artifactGlobs align to app writers + panel', () => {
  it('matches campaign-scoped tracking-audit.json (Zelador / app)', () => {
    expect(anyMatch('generated/squad-trafego/campaign-1/tracking-audit.json', 'trafficTrackingAudit')).toBe(true)
  })

  it('matches metric-reading.yaml and diagnosis.md under campaignId/weekStart', () => {
    expect(anyMatch(
      'generated/squad-trafego/campaign-1/2026-07-06/metric-reading.yaml',
      'trafficMetricReading',
    )).toBe(true)
    expect(anyMatch(
      'generated/squad-trafego/campaign-1/2026-07-06/diagnosis.md',
      'trafficDiagnosis',
    )).toBe(true)
  })

  it('matches briefista.md and estruturador.md campaign materializations', () => {
    expect(anyMatch('generated/squad-trafego/campaign-1/briefista.md', 'trafficCreativeBattery')).toBe(true)
    expect(anyMatch('generated/squad-trafego/campaign-1/estruturador.md', 'trafficCampaignPlan')).toBe(true)
  })

  it('matches PAINEL-DA-SEMANA.yaml for all five traffic artifact types', () => {
    for (const type of [
      'trafficTrackingAudit',
      'trafficCreativeBattery',
      'trafficCampaignPlan',
      'trafficMetricReading',
      'trafficDiagnosis',
    ] as const) {
      expect(anyMatch('PAINEL-DA-SEMANA.yaml', type)).toBe(true)
    }
  })

  it('rejects legacy flat squad-trafego/*.json without generated/ prefix', () => {
    expect(anyMatch('squad-trafego/tracking-audit.json', 'trafficTrackingAudit')).toBe(false)
    expect(anyMatch('squad-trafego/metric-reading.json', 'trafficMetricReading')).toBe(false)
    expect(anyMatch('squad-trafego/diagnosis.json', 'trafficDiagnosis')).toBe(false)
  })
})
