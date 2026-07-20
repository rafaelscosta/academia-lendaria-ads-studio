/**
 * Product policy loader — findings 7.5 / 4.13 (STORY-23.W6.2).
 *
 * SOT on disk: `apps/academia-lendaria-ads-studio/data/product-policy.yaml`
 * (+ `product-policy.schema.json`). UI and campaign-plan read the same
 * validated object via {@link PRODUCT_POLICY} / {@link getProductPolicy}.
 *
 * Evolution: edit the YAML only (and schema if the shape changes). Do not
 * re-hardcode budget floors, finalist counts, or audience defaults in
 * components or campaign-plan.
 */
import { parse } from 'yaml';
import policyYaml from '../../data/product-policy.yaml?raw';

export interface ProductPolicyBudget {
  minDailyReais: number;
  currency: 'BRL';
}

export interface ProductPolicyFinalists {
  minCount: number;
  maxCount: number;
}

export interface ProductPolicyAudience {
  defaultLabel: string;
  kind: 'broad_cold_advantage_plus';
}

export interface ProductPolicyMessages {
  budgetBelowFloor: string;
  finalistsCurationHint: string;
  finalistsWorkflowBlock: string;
}

export interface ProductPolicy {
  schemaVersion: 1;
  budget: ProductPolicyBudget;
  finalists: ProductPolicyFinalists;
  audience: ProductPolicyAudience;
  messages: ProductPolicyMessages;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function exactKeys(value: Record<string, unknown>, expected: readonly string[]): boolean {
  const actual = Object.keys(value).sort();
  const wanted = [...expected].sort();
  return actual.length === wanted.length && actual.every((key, index) => key === wanted[index]);
}

function invalid(detail: string): never {
  throw new Error(`[product policy] ${detail}`);
}

/**
 * Fail-closed parser mirroring the runtime-governance pattern.
 * Accepts the YAML document string (or equivalent object graph after parse).
 */
export function parseProductPolicy(source: string): ProductPolicy {
  let document: unknown;
  try {
    document = parse(source);
  } catch (error) {
    invalid(`invalid YAML: ${(error as Error).message}`);
  }
  if (!isRecord(document) || !exactKeys(document, ['schemaVersion', 'budget', 'finalists', 'audience', 'messages'])) {
    invalid('root must contain only schemaVersion, budget, finalists, audience and messages');
  }
  if (document.schemaVersion !== 1) invalid('unsupported schemaVersion');

  const budget = document.budget;
  if (!isRecord(budget) || !exactKeys(budget, ['minDailyReais', 'currency'])) invalid('invalid budget fields');
  if (typeof budget.minDailyReais !== 'number' || !Number.isFinite(budget.minDailyReais) || budget.minDailyReais <= 0) {
    invalid('budget.minDailyReais must be a finite number > 0');
  }
  if (budget.currency !== 'BRL') invalid('budget.currency must be BRL');

  const finalists = document.finalists;
  if (!isRecord(finalists) || !exactKeys(finalists, ['minCount', 'maxCount'])) invalid('invalid finalists fields');
  if (!Number.isInteger(finalists.minCount) || Number(finalists.minCount) < 1) invalid('finalists.minCount must be an integer >= 1');
  if (!Number.isInteger(finalists.maxCount) || Number(finalists.maxCount) < 1) invalid('finalists.maxCount must be an integer >= 1');
  if (Number(finalists.minCount) > Number(finalists.maxCount)) invalid('finalists.minCount must be <= maxCount');

  const audience = document.audience;
  if (!isRecord(audience) || !exactKeys(audience, ['defaultLabel', 'kind'])) invalid('invalid audience fields');
  if (typeof audience.defaultLabel !== 'string' || audience.defaultLabel.trim().length < 1) {
    invalid('audience.defaultLabel is required');
  }
  if (audience.kind !== 'broad_cold_advantage_plus') invalid('audience.kind must be broad_cold_advantage_plus');

  const messages = document.messages;
  if (!isRecord(messages) || !exactKeys(messages, ['budgetBelowFloor', 'finalistsCurationHint', 'finalistsWorkflowBlock'])) {
    invalid('invalid messages fields');
  }
  for (const key of ['budgetBelowFloor', 'finalistsCurationHint', 'finalistsWorkflowBlock'] as const) {
    if (typeof messages[key] !== 'string' || messages[key].trim().length < 1) invalid(`messages.${key} is required`);
  }

  return {
    schemaVersion: 1,
    budget: {
      minDailyReais: Number(budget.minDailyReais),
      currency: 'BRL',
    },
    finalists: {
      minCount: Number(finalists.minCount),
      maxCount: Number(finalists.maxCount),
    },
    audience: {
      defaultLabel: String(audience.defaultLabel).trim(),
      kind: 'broad_cold_advantage_plus',
    },
    messages: {
      budgetBelowFloor: String(messages.budgetBelowFloor).trim(),
      finalistsCurationHint: String(messages.finalistsCurationHint).trim(),
      finalistsWorkflowBlock: String(messages.finalistsWorkflowBlock).trim(),
    },
  };
}

/** Canonical product policy loaded from the versioned YAML SOT. */
export const PRODUCT_POLICY: ProductPolicy = parseProductPolicy(policyYaml);

/** Accessor for injectability in tests / skill context. */
export function getProductPolicy(): ProductPolicy {
  return PRODUCT_POLICY;
}

/** Renders the budget-floor error with the live minDailyReais value. */
export function budgetBelowFloorMessage(policy: ProductPolicy = PRODUCT_POLICY): string {
  return policy.messages.budgetBelowFloor.replace(
    /\{minDailyReais\}/g,
    String(policy.budget.minDailyReais),
  );
}

/** True when daily budget meets the product floor. */
export function meetsMinDailyBudget(daily: number, policy: ProductPolicy = PRODUCT_POLICY): boolean {
  return Number.isFinite(daily) && daily >= policy.budget.minDailyReais;
}

/** True when curated finalist count is inside the product window. */
export function meetsFinalistCount(count: number, policy: ProductPolicy = PRODUCT_POLICY): boolean {
  return Number.isInteger(count)
    && count >= policy.finalists.minCount
    && count <= policy.finalists.maxCount;
}
