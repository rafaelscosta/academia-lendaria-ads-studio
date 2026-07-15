import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { loadRuntimeGovernance } from './runtime-governance.js'

describe('runtime observability governance', () => {
  it('loads all thresholds from the canonical YAML and validates them against the schema', async () => {
    const governance = await loadRuntimeGovernance()
    expect(governance.observability.thresholds).toEqual({
      querySlowMs: 1000,
      streamWarningConnections: 100,
      journalSlowMs: 2000,
      recoveryWarningRuns: 100,
    })
  })

  it('has no hidden runtime defaults outside the canonical document', async () => {
    const source = await readFile(new URL('../observability/runtime-observability.ts', import.meta.url), 'utf8')
    expect(source).not.toMatch(/default\(\s*(?:1000|100|2000)\s*\)/)
  })
})
