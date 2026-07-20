import type { CreativeFactoryBatchManifest, ProjectArtifact } from '@/lib/project-domain';
import type { SkillProposal } from '@/lib/skill-runtime';

export const CREATIVE_FACTORY_CONTRACT_VERSION = '1.0.0' as const;
export interface CreativeFactoryExecutionContract {
  schema_version: typeof CREATIVE_FACTORY_CONTRACT_VERSION;
  brand_pack: { id: string; path?: string };
  persona_pack?: { id: string; path?: string };
  extension_packs: Array<{ id: string; version: string; path?: string }>;
  catalog_hash?: string;
  output_root: string;
}

export function makeCreativeFactoryContract(input: CreativeFactoryExecutionContract): CreativeFactoryExecutionContract {
  if (!input.brand_pack.id || !input.output_root || input.output_root.startsWith('/') || input.output_root.split('/').includes('..')) {
    throw new Error('Creative Factory exige brand_pack e output_root relativo e explícito.');
  }
  if (input.extension_packs.length > 0 && !/^[a-f0-9]{64}$/.test(input.catalog_hash ?? '')) {
    throw new Error('Extension Packs exigem catalog_hash válido e persistido.');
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
  source: 'external' | 'fixture' | 'project';
  path?: string;
}

export async function listCreativePacks(type: 'brand' | 'persona', projectId?: string): Promise<CreativePackOption[]> {
  const query = new URLSearchParams({ type });
  if (projectId) query.set('projectId', projectId);
  const response = await fetch(`${baseUrl()}/api/local/creative-factory/packs?${query}`);
  if (!response.ok) throw new Error(await readError(response));
  const payload = await response.json() as { schemaVersion?: string; packs?: CreativePackOption[] };
  if (payload.schemaVersion !== '1.0.0' || !Array.isArray(payload.packs)) {
    throw new Error('Catálogo de packs incompatível.');
  }
  return payload.packs;
}

export interface CreativeCatalogPack {
  id: string;
  version: string;
  path?: string;
}

export interface CreativeCatalogEntity {
  id: string;
  entityType: 'archetypes' | 'mechanisms' | 'ugc_scenes' | 'variations' | 'references' | 'gate_profiles';
  label: string;
  origin: 'builtin' | 'extension';
  packId: string;
  packVersion: string;
  rendererMode?: 'hybrid' | 'person' | 'mockup' | 'ugc' | 'didactic';
  theme?: 'dark' | 'light' | 'native';
  formats: string[];
  requiredFields: string[];
  compatibleMechanisms: string[];
  compatibleArchetypes: string[];
  internalVariants: string[];
  gateProfile?: string;
  needsPersona: boolean;
  availability: 'available' | 'requires_authorization';
  blockedReason?: string;
}

export interface CreativeCatalogSnapshot {
  schemaVersion: '1.0.0';
  factoryVersion: string;
  catalogHash: string;
  packs: CreativeCatalogPack[];
  entities: CreativeCatalogEntity[];
}

export async function readCreativeCatalog(projectId?: string): Promise<CreativeCatalogSnapshot> {
  const query = new URLSearchParams();
  if (projectId) query.set('projectId', projectId);
  const response = await fetch(`${baseUrl()}/api/local/creative-factory/catalog?${query}`);
  if (!response.ok) throw new Error(await readError(response));
  const payload = await response.json() as CreativeCatalogSnapshot;
  if (payload.schemaVersion !== '1.0.0' || !/^[a-f0-9]{64}$/.test(payload.catalogHash) || !Array.isArray(payload.entities)) {
    throw new Error('Catálogo criativo incompatível.');
  }
  return payload;
}

/** STORY-23.W5.2 — full doctor preflight (ImageMagick/Codex/Python), never pack-only. */
export interface CreativeFactoryDoctorCheck {
  id: string;
  label: string;
  required: boolean;
  status: string;
  detail: string;
  action: string | null;
}

export interface CreativeFactoryDoctorResult {
  schemaVersion: '1.0.0';
  status: 'ready' | 'blocked';
  checks: CreativeFactoryDoctorCheck[];
  requiredBlockers: number;
  instructions: string;
  packOnly: boolean;
  apiKeyRequired: boolean;
}

export async function readCreativeFactoryDoctor(): Promise<CreativeFactoryDoctorResult> {
  const response = await fetch(`${baseUrl()}/api/local/creative-factory/doctor`);
  if (!response.ok) throw new Error(await readError(response));
  const payload = await response.json() as CreativeFactoryDoctorResult;
  if (payload.schemaVersion !== '1.0.0' || !Array.isArray(payload.checks)) {
    throw new Error('Diagnóstico da Creative Factory incompatível.');
  }
  if (payload.packOnly) {
    throw new Error('Diagnóstico incompleto: o servidor devolveu doctor --pack-only. Recarregue e tente novamente.');
  }
  return payload;
}

export interface BrandPackBuildInput {
  projectId: string;
  designMarkdown: string;
  displayName?: string;
  rightsNotice: string;
  logo?: { fileName: string; mimeType: 'image/png' | 'image/jpeg' | 'image/webp'; base64: string };
}

export interface BrandPackSummary {
  schemaVersion: '1.0.0';
  status: 'valid';
  id: string;
  displayName: string;
  description: string;
  palette: { primary: string; secondary: string; background: string; foreground: string; accent: string };
  typography: { heading: string; body: string };
  assetCount: number;
  redistributable: false;
  rightsNotice: string;
  projectPath?: string;
}

export interface BrandPackPreviewResponse {
  summary: BrandPackSummary;
  previewHtml: string;
}

async function sendBrandPack(path: string, input: BrandPackBuildInput): Promise<BrandPackPreviewResponse> {
  const response = await fetch(`${baseUrl()}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw new Error(await readError(response));
  return await response.json() as BrandPackPreviewResponse;
}

export function previewBrandPack(input: BrandPackBuildInput): Promise<BrandPackPreviewResponse> {
  return sendBrandPack('/api/local/creative-factory/brand-packs/preview', input);
}

export function saveBrandPack(input: BrandPackBuildInput): Promise<BrandPackPreviewResponse> {
  return sendBrandPack('/api/local/creative-factory/brand-packs', input);
}

export async function logoFilePayload(file: File): Promise<NonNullable<BrandPackBuildInput['logo']>> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    throw new Error('Use um logo PNG, JPEG ou WebP.');
  }
  if (file.size > 4_000_000) throw new Error('O logo deve ter no máximo 4 MB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 32_768) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 32_768));
  }
  return {
    fileName: file.name,
    mimeType: file.type as NonNullable<BrandPackBuildInput['logo']>['mimeType'],
    base64: btoa(binary),
  };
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
