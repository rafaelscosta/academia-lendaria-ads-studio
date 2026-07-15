import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  EVIDENCE_PRIVACY_POLICY_VERSION,
  formatEvidencePrivacyLog,
  redactArtifactContent,
  redactEvidence,
  scanEvidencePrivacy,
} from './evidence-privacy.js'

interface FixtureCase {
  id: string
  classification: 'true-positive' | 'true-negative' | 'accepted-false-positive' | 'false-negative-regression'
  input: string
  expectedCategories: string[]
}

const corpus = JSON.parse(
  readFileSync(new URL('../design-qa-evidence/privacy-fixtures/central-redaction.v1.json', import.meta.url), 'utf8'),
) as { policyVersion: string; syntheticOnly: boolean; cases: FixtureCase[] }

describe('evidence privacy gate', () => {
  it('accepts hashes, relative paths and aggregate counts', () => {
    expect(scanEvidencePrivacy({ path: 'screens/panel.png', sha256: 'a'.repeat(64), count: 3 })).toEqual([])
  })

  it('blocks credentials, PII, absolute paths and raw private fields', () => {
    const findings = scanEvidencePrivacy({
      token: 'secret', email: 'person@example.com', path: '/Users/person/project/file.md', env: 'APIFY_API_TOKEN=hidden',
    })
    expect(new Set(findings.map((finding) => finding.code))).toEqual(new Set(['private-content-key', 'email', 'absolute-path', 'secret']))
  })

  it('freezes a wholly synthetic corpus with explicit TP/TN/accepted-FP/FN-regression classes', () => {
    expect(corpus.syntheticOnly).toBe(true)
    expect(corpus.policyVersion).toBe(EVIDENCE_PRIVACY_POLICY_VERSION)
    expect(new Set(corpus.cases.map((entry) => entry.classification))).toEqual(new Set([
      'true-positive',
      'true-negative',
      'accepted-false-positive',
      'false-negative-regression',
    ]))
  })

  it('matches the versioned governance default without changing the retention v1 wire shape', () => {
    const schema = JSON.parse(
      readFileSync(new URL('../data/runtime-governance.schema.json', import.meta.url), 'utf8'),
    ) as { properties: { redaction: { default: Record<string, unknown> } } }
    expect(schema.properties.redaction.default).toEqual({
      policyVersion: EVIDENCE_PRIVACY_POLICY_VERSION,
      configuredPii: ['email', 'phone'],
      applyBefore: ['persistence', 'export'],
      aggregateLogsOnly: true,
    })
  })

  it.each(corpus.cases)('redacts corpus case $id deterministically', ({ input, expectedCategories }) => {
    const first = redactEvidence(input, { category: 'approved_evidence' })
    const second = redactEvidence(first.value, { category: 'approved_evidence' })

    expect(Object.keys(first.metadata.counts).sort()).toEqual([...expectedCategories].sort())
    expect(second).toEqual({ value: first.value, metadata: { ...first.metadata, total: 0, counts: {} } })
    expect(scanEvidencePrivacy(first.value)).toEqual([])
  })

  it('redacts sensitive keys without changing hashes, relative origins or correlation ids', () => {
    const original = {
      hash: 'a'.repeat(64),
      origin: 'research/sources.json',
      correlationId: 'job-synthetic-1',
      authorization: 'SYNTHETIC_CREDENTIAL_TEST_ONLY',
      nested: { email: 'person@example.invalid' },
    }
    const result = redactEvidence(original, { category: 'input' })

    expect(result.value).toMatchObject({
      hash: original.hash,
      origin: original.origin,
      correlationId: original.correlationId,
    })
    expect(JSON.stringify(result.value)).not.toContain('SYNTHETIC_CREDENTIAL_TEST_ONLY')
    expect(JSON.stringify(result.value)).not.toContain('person@example.invalid')
    const aggregateLog = formatEvidencePrivacyLog(result.metadata)
    expect(aggregateLog).toBe(
      'privacy policy=central-evidence-redaction.v1 category=input redactions=2 counts=credential(1),email(1)',
    )
    expect(scanEvidencePrivacy(aggregateLog)).toEqual([])
  })

  it('keeps JSON exports valid while removing nested values before materialization', () => {
    const content = JSON.stringify({ token: 'SYNTHETIC_CREDENTIAL_TEST_ONLY', path: 'reports/result.json' })
    const result = redactArtifactContent('json', content)
    expect(() => JSON.parse(result.value)).not.toThrow()
    expect(result.value).not.toContain('SYNTHETIC_CREDENTIAL_TEST_ONLY')
    expect(JSON.parse(result.value).path).toBe('reports/result.json')
  })
})
