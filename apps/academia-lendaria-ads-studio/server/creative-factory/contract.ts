import { z } from 'zod';

export const CREATIVE_FACTORY_CONTRACT_VERSION = '1.0.0' as const;

const safeId = z.string().regex(/^[a-z0-9][a-z0-9._-]{1,95}$/);
const relativeOutputRoot = z.string().trim().min(1).max(240).refine((value) => {
  const normalized = value.replaceAll('\\', '/');
  return !normalized.startsWith('/')
    && !/^[A-Za-z]:\//.test(normalized)
    && !normalized.split('/').includes('..')
    && !normalized.split('/').includes('');
}, 'output_root deve ser um caminho relativo, sem traversal.');

export const creativePackRefSchema = z.object({
  id: safeId,
  /** Optional only for CLI/bootstrap callers; the panel sends an id. */
  path: z.string().trim().min(1).max(1_000).optional(),
}).strict();

export const creativeExtensionPackRefSchema = creativePackRefSchema.extend({
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
}).strict();

export const creativeFactoryExecutionContractSchema = z.object({
  schema_version: z.literal(CREATIVE_FACTORY_CONTRACT_VERSION),
  brand_pack: creativePackRefSchema,
  persona_pack: creativePackRefSchema.optional(),
  extension_packs: z.array(creativeExtensionPackRefSchema).max(50).default([]),
  catalog_hash: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  output_root: relativeOutputRoot,
}).strict();

export type CreativeFactoryExecutionContract = z.infer<typeof creativeFactoryExecutionContractSchema>;

export function assertRelativeOutputRoot(value: string): string {
  return relativeOutputRoot.parse(value);
}

export function packRef(id: string, path?: string): CreativeFactoryExecutionContract['brand_pack'] {
  return creativePackRefSchema.parse(path ? { id, path } : { id });
}
