import type { CreativeFactoryBatchManifest, ProjectArtifact } from '@/lib/project-domain';
import type { SkillProposal } from '@/lib/skill-runtime';

export const CREATIVE_FACTORY_CONTRACT_VERSION = '1.0.0' as const;
export interface CreativeFactoryExecutionContract {
  schema_version: typeof CREATIVE_FACTORY_CONTRACT_VERSION;
  brand_pack: { id: string; path?: string };
  persona_pack?: { id: string; path?: string };
  output_root: string;
}

export function makeCreativeFactoryContract(input: CreativeFactoryExecutionContract): CreativeFactoryExecutionContract {
  if (!input.brand_pack.id || !input.output_root || input.output_root.startsWith('/') || input.output_root.split('/').includes('..')) {
    throw new Error('Creative Factory exige brand_pack e output_root relativo e explícito.');
  }
  return { ...input, schema_version: CREATIVE_FACTORY_CONTRACT_VERSION };
}

function baseUrl(): string {
  return import.meta.env.VITE_BFF_URL?.replace(/\/$/, '') ?? '';
}

export interface CreativePackOption {
  id: string;
  label: string;
  type: 'brand' | 'persona';
  source: 'external' | 'fixture';
}

export async function listCreativePacks(type: 'brand' | 'persona'): Promise<CreativePackOption[]> {
  const response = await fetch(`${baseUrl()}/api/local/creative-factory/packs?type=${type}`);
  if (!response.ok) throw new Error(await readError(response));
  const payload = await response.json() as { schemaVersion?: string; packs?: CreativePackOption[] };
  if (payload.schemaVersion !== '1.0.0' || !Array.isArray(payload.packs)) {
    throw new Error('Catálogo de packs incompatível.');
  }
  return payload.packs;
}

async function readError(response: Response): Promise<string> {
  const payload = await response.json().catch(() => ({})) as { message?: string };
  return payload.message ?? `Creative Factory respondeu ${response.status}.`;
}

export function manifestFromProposal(proposal: SkillProposal): CreativeFactoryBatchManifest {
  const artifact = proposal.artifacts.find((candidate) => candidate.artifactType === 'creativeFactoryBatch');
  if (!artifact) throw new Error('O runner não devolveu o manifesto do lote criativo.');
  const manifest = JSON.parse(artifact.content) as CreativeFactoryBatchManifest;
  if (manifest.schemaVersion !== '1.0.0' || !manifest.batchId || !Array.isArray(manifest.items)) {
    throw new Error('O manifesto criativo devolvido pelo runner é incompatível.');
  }
  return manifest;
}

export function creativeAssetUrl(batchId: string, assetId: string): string {
  return `${baseUrl()}/api/local/creative-factory/batches/${encodeURIComponent(batchId)}/assets/${encodeURIComponent(assetId)}`;
}

export interface CreativePromotionResponse {
  batchId: string;
  artifactPath: string;
  artifactContent: string;
  artifactHash: string;
  promotedAssets: Array<{ itemId: string; assetId: string; relativePath: string }>;
}

export async function promoteCreativeBatch(input: {
  batchId: string;
  projectId: string;
  selectedItemIds: string[];
}): Promise<CreativePromotionResponse> {
  const response = await fetch(`${baseUrl()}/api/local/creative-factory/batches/${encodeURIComponent(input.batchId)}/promote`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ projectId: input.projectId, selectedItemIds: input.selectedItemIds }),
  });
  if (!response.ok) throw new Error(await readError(response));
  return await response.json() as CreativePromotionResponse;
}

export function promotionArtifact(input: {
  workspaceId: string;
  projectId: string;
  response: CreativePromotionResponse;
  artifactType?: string;
  title?: string;
}): Omit<ProjectArtifact, 'id' | 'createdAt' | 'updatedAt'> {
  return {
    workspaceId: input.workspaceId,
    projectId: input.projectId,
    artifactType: input.artifactType ?? 'creativeFactoryBatch',
    title: input.title ?? 'Pacote criativo aprovado',
    path: input.response.artifactPath,
    format: 'json',
    state: 'confirmed',
    verification: 'confirmed',
    source: 'skill_run',
    hash: input.response.artifactHash,
    content: input.response.artifactContent,
  };
}
