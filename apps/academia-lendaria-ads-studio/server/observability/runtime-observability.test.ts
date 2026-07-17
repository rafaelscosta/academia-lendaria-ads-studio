import { describe, expect, it } from 'vitest'
import {
  RUNTIME_METRIC_CATALOG,
  createOpaqueCorrelationId,
  parseRuntimeObservabilityConfig,
  sanitizeTelemetry,
  createRuntimeMetricEmitter,
} from './runtime-observability.js'

describe('runtime observability contract', () => {
  it('derives stable opaque correlation ids without leaking their source', () => {
    const source = 'project-customer@example.com-/Users/operator/private'
    const first = createOpaqueCorrelationId('project', source)
    const second = createOpaqueCorrelationId('project', source)

    expect(first).toBe(second)
    expect(first).toMatch(/^corr_project_[a-f0-9]{24}$/)
    expect(first).not.toContain('customer')
    expect(first).not.toContain('Users')
  })

  it('reuses the central evidence policy and removes raw identity fields', () => {
    const result = sanitizeTelemetry({
      projectId: 'project-secret-source',
      artifactId: 'artifact-secret-source',
      detail: 'customer@example.com at /Users/operator/project token=sk-1234567890',
    })

    expect(result.value).toEqual(expect.objectContaining({
      projectCorrelationId: expect.stringMatching(/^corr_project_/),
      artifactCorrelationId: expect.stringMatching(/^corr_artifact_/),
      detail: expect.not.stringContaining('customer@example.com'),
    }))
    expect(JSON.stringify(result.value)).not.toContain('/Users/operator')
    expect(JSON.stringify(result.value)).not.toContain('project-secret-source')
    expect(result.metadata.policyVersion).toBe('central-evidence-redaction.v1')
  })

  it('publishes bounded metric definitions for every required runtime signal', () => {
    expect(Object.keys(RUNTIME_METRIC_CATALOG).sort()).toEqual([
      'runtime_errors_total',
      'runtime_journal_operations_total',
      'runtime_query_duration_ms',
      'runtime_recovery_runs_total',
      'runtime_stream_connections',
    ])
    for (const metric of Object.values(RUNTIME_METRIC_CATALOG)) {
      expect(metric).toEqual(expect.objectContaining({
        type: expect.stringMatching(/^(counter|gauge|histogram)$/),
        unit: expect.any(String),
        origin: expect.any(String),
      }))
      expect(metric.labels).not.toContain('projectId')
      expect(metric.labels).not.toContain('artifactId')
      expect(metric.labels).not.toContain('jobId')
    }
  })

  it('validates thresholds and rejects unknown or unsafe configuration', () => {
    expect(parseRuntimeObservabilityConfig({
      querySlowMs: 250,
      streamWarningConnections: 50,
      journalSlowMs: 500,
      recoveryWarningRuns: 10,
    }).querySlowMs).toBe(250)

    expect(() => parseRuntimeObservabilityConfig({ querySlowMs: 0 })).toThrow()
    expect(() => parseRuntimeObservabilityConfig({ querySlowMs: 1, unknown: true })).toThrow()
  })

  it('rejects unknown metrics/labels and redacts every sample before the sink', () => {
    const samples: unknown[] = []
    const emit = createRuntimeMetricEmitter({ observe: (sample) => samples.push(sample) })

    emit('runtime_errors_total', 1, {
      route: '/Users/customer@example.com/private',
      errorClass: 'runtime',
    }, { request: 'request-customer@example.com' })

    expect(JSON.stringify(samples)).not.toContain('customer@example.com')
    expect(JSON.stringify(samples)).not.toContain('/Users/')
    const emitUnchecked = emit as unknown as (name: string, value: number, labels: object, correlation: object) => void
    expect(() => emitUnchecked('unknown_metric', 1, {}, {})).toThrow(/unknown metric/i)
    expect(() => emit('runtime_errors_total', 1, { arbitrary: 'value' } as never, {})).toThrow(/label/i)
    expect(() => emit('runtime_errors_total', 1, { route: '/x', errorClass: 'unbounded-value' } as never, {})).toThrow(/label/i)
  })
})
