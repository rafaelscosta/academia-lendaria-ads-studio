import type { SupabaseClient } from '@supabase/supabase-js'
import { parse } from 'yaml'
import type { EvidenceRetentionStore } from './jobs/store.js'

export const RETENTION_CATEGORIES = [
  'input',
  'log',
  'proposal',
  'failure',
  'artifact',
  'decision',
  'approved_evidence',
] as const

export type RetentionCategory = (typeof RETENTION_CATEGORIES)[number]
export type RetentionAction = 'redact' | 'compact' | 'delete' | 'retain'

export interface RetentionRule {
  retentionDays: number
  action: RetentionAction
  owner: string
  reason: string
  overrideAudited: true
}

export interface RuntimeGovernance {
  schemaVersion: 1
  retention: {
    defaultMode: 'dry-run'
    retryGraceDays: number
    categories: Record<RetentionCategory, RetentionRule>
  }
}

const EXPECTED_ACTION: Record<RetentionCategory, RetentionAction> = {
  input: 'redact',
  log: 'compact',
  proposal: 'redact',
  failure: 'compact',
  artifact: 'delete',
  decision: 'compact',
  approved_evidence: 'retain',
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function exactKeys(value: Record<string, unknown>, expected: readonly string[]): boolean {
  const actual = Object.keys(value).sort()
  return actual.length === expected.length && actual.every((key, index) => key === [...expected].sort()[index])
}

function invalid(detail: string): never {
  throw new Error(`[runtime governance] ${detail}`)
}

/** Fail-closed loader mirroring runtime-governance.schema.json. */
export function parseRuntimeGovernance(source: string): RuntimeGovernance {
  let document: unknown
  try {
    document = parse(source)
  } catch (error) {
    invalid(`invalid YAML: ${(error as Error).message}`)
  }
  if (!isRecord(document) || !exactKeys(document, ['schemaVersion', 'retention'])) {
    invalid('root must contain only schemaVersion and retention')
  }
  if (document.schemaVersion !== 1 || !isRecord(document.retention)) invalid('unsupported schemaVersion or retention')
  const retention = document.retention
  if (!exactKeys(retention, ['defaultMode', 'retryGraceDays', 'categories'])) invalid('invalid retention fields')
  if (retention.defaultMode !== 'dry-run') invalid('defaultMode must be dry-run')
  if (!Number.isInteger(retention.retryGraceDays) || Number(retention.retryGraceDays) < 1 || Number(retention.retryGraceDays) > 90) {
    invalid('retryGraceDays must be an integer between 1 and 90')
  }
  if (!isRecord(retention.categories) || !exactKeys(retention.categories, RETENTION_CATEGORIES)) {
    invalid('all and only canonical retention categories are required')
  }

  const categories = {} as Record<RetentionCategory, RetentionRule>
  for (const category of RETENTION_CATEGORIES) {
    const rule = retention.categories[category]
    if (!isRecord(rule) || !exactKeys(rule, ['retentionDays', 'action', 'owner', 'reason', 'overrideAudited'])) {
      invalid(`${category} has an invalid rule shape`)
    }
    if (!Number.isInteger(rule.retentionDays) || Number(rule.retentionDays) < 1 || Number(rule.retentionDays) > 3650) {
      invalid(`${category}.retentionDays must be an integer between 1 and 3650`)
    }
    if (rule.action !== EXPECTED_ACTION[category]) invalid(`${category}.action must be ${EXPECTED_ACTION[category]}`)
    if (typeof rule.owner !== 'string' || rule.owner.trim().length < 1 || rule.owner.length > 64) invalid(`${category}.owner is required`)
    if (typeof rule.reason !== 'string' || rule.reason.trim().length < 1 || rule.reason.length > 128) invalid(`${category}.reason is required`)
    if (rule.overrideAudited !== true) invalid(`${category}.overrideAudited must be true`)
    categories[category] = {
      retentionDays: Number(rule.retentionDays),
      action: rule.action as RetentionAction,
      owner: rule.owner.trim(),
      reason: rule.reason.trim(),
      overrideAudited: true,
    }
  }

  return {
    schemaVersion: 1,
    retention: {
      defaultMode: 'dry-run',
      retryGraceDays: Number(retention.retryGraceDays),
      categories,
    },
  }
}

interface RetentionRpcRow {
  category: string
  reason: string
  action: string
  candidate_count: number | string
  applied_count: number | string
}

function assertIsoTimestamp(value: string): void {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value) || Number.isNaN(Date.parse(value))) {
    throw new Error('[evidence retention] asOf must be an explicit UTC ISO-8601 timestamp')
  }
}

/** Backend-only adapter; the database function is denied to anon/authenticated. */
export function createSupabaseEvidenceRetentionStore(
  client: SupabaseClient,
  governance: RuntimeGovernance,
): EvidenceRetentionStore {
  return {
    async run(options) {
      assertIsoTimestamp(options.asOf)
      const apply = options.apply === true
      if (apply && options.confirmApply !== true) {
        throw new Error('[evidence retention] confirmApply=true is required for mutation')
      }
      if (apply && (!options.overrideReason || !/^[a-z0-9][a-z0-9._:-]{7,159}$/i.test(options.overrideReason))) {
        throw new Error('[evidence retention] an audited override reason is required for mutation')
      }

      const { data, error } = await client.rpc('run_evidence_retention', {
        p_policy: {
          retryGraceDays: governance.retention.retryGraceDays,
          categories: governance.retention.categories,
        },
        p_as_of: options.asOf,
        p_apply: apply,
        p_override_reason: apply ? options.overrideReason : null,
      })
      if (error) throw new Error(`[evidence retention] database run failed: ${error.message}`)

      const aggregates = ((data as RetentionRpcRow[] | null) ?? []).map((row) => {
        if (!RETENTION_CATEGORIES.includes(row.category as RetentionCategory)) {
          throw new Error(`[evidence retention] database returned an unknown category: ${row.category}`)
        }
        if (row.action !== EXPECTED_ACTION[row.category as RetentionCategory]) {
          throw new Error(`[evidence retention] database returned an invalid action for ${row.category}`)
        }
        return {
          category: row.category as RetentionCategory,
          reason: String(row.reason),
          action: row.action as RetentionAction,
          candidates: Number(row.candidate_count),
          applied: Number(row.applied_count),
        }
      })
      return {
        mode: apply ? 'apply' as const : 'dry-run' as const,
        asOf: options.asOf,
        aggregates,
        totals: aggregates.reduce(
          (totals, aggregate) => ({
            candidates: totals.candidates + aggregate.candidates,
            applied: totals.applied + aggregate.applied,
          }),
          { candidates: 0, applied: 0 },
        ),
      }
    },
  }
}
