import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { open, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { z } from 'zod';
import { type ConfinedMaterializeResult } from '../artifact-fs-worker-client.js';
import {
  ARTIFACT_WRITE_SCHEMA_VERSION,
  materializeArtifactBundle,
  type ArtifactBundleFile,
} from '../artifact-materializer.js';
import { creativeArchetypeSchema, creativeFormatSchema } from './runner.js';

const batchIdSchema = z.string().regex(/^[a-f0-9-]{16,64}$/i);
const segmentSchema = z.string().regex(/^[a-z0-9-]{1,120}$/);

const assetSchema = z.object({
  id: segmentSchema,
  format: creativeFormatSchema,
  width: z.number().int().positive().max(10_000),
  height: z.number().int().positive().max(10_000),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  bytes: z.number().int().positive().max(30_000_000),
}).strict();

export const creativeFactoryPublicManifestSchema = z.object({
  schemaVersion: z.literal('1.0.0'),
  batchId: batchIdSchema,
  projectId: z.string().min(1).max(200),
  campaignId: z.string().min(1).max(120),
  productionSkillId: z.enum(['ads-creative-factory', 'criativos-funil', 'mockup-produto-funil']).default('ads-creative-factory'),
  status: z.literal('ready_for_review'),
  createdAt: z.string().datetime(),
  outputRoot: z.string().regex(/^(?:[a-z0-9._-]+\/)*[a-z0-9._-]+$/i).max(240).optional(),
  catalogHash: z.string().regex(/^[a-f0-9]{64}$/).default('0'.repeat(64)),
  extensionPacks: z.array(z.object({
    id: z.string().regex(/^[a-z0-9][a-z0-9._-]{1,95}$/),
    version: z.string().regex(/^\d+\.\d+\.\d+$/),
  }).strict()).max(50).default([]),
  items: z.array(z.object({
    id: segmentSchema,
    status: z.enum(['ready', 'flagged']),
    archetype: z.union([creativeArchetypeSchema, z.literal('unknown')]),
    headline: z.string().max(500),
    caption: z.string().max(20_000),
    linkDescription: z.string().max(500),
    cta: z.string().max(200),
    promptSanitized: z.string().min(1).max(2_000),
    promptSha256: z.string().regex(/^[a-f0-9]{64}$/),
    gate: z.record(z.string(), z.unknown()),
    review: z.record(z.string(), z.unknown()),
    assets: z.array(assetSchema).min(1).max(3),
  }).strict()).min(1).max(36),
}).strict();

export type CreativeFactoryStoredManifest = z.infer<typeof creativeFactoryPublicManifestSchema>;

function sha256(content: Buffer | string): string {
  return createHash('sha256').update(content).digest('hex');
}

function safePathSegment(value: string, fallback: string): string {
  const normalized = value.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 120);
  return normalized || fallback;
}

function containsAbsolutePath(value: unknown): boolean {
  if (typeof value === 'string') return value.startsWith('/') || /^[A-Za-z]:[\\/]/.test(value);
  if (Array.isArray(value)) return value.some(containsAbsolutePath);
  return Boolean(value && typeof value === 'object' && Object.values(value as Record<string, unknown>).some(containsAbsolutePath));
}

function batchRoot(runtimeRoot: string, batchId: string): string {
  return resolve(runtimeRoot, batchIdSchema.parse(batchId));
}

export async function readCreativeFactoryManifest(runtimeRoot: string, batchId: string): Promise<CreativeFactoryStoredManifest> {
  const content = await readFile(resolve(batchRoot(runtimeRoot, batchId), 'manifest.json'), 'utf8');
  const manifest = creativeFactoryPublicManifestSchema.parse(JSON.parse(content));
  if (manifest.batchId !== batchId) throw new Error('Identidade do lote criativo não confere.');
  if (containsAbsolutePath(manifest)) throw new Error('Manifesto criativo contém path absoluto e foi recusado.');
  return manifest;
}

export async function readCreativeFactoryAsset(input: {
  runtimeRoot: string;
  batchId: string;
  assetId: string;
}): Promise<{ content: Buffer; sha256: string }> {
  const manifest = await readCreativeFactoryManifest(input.runtimeRoot, input.batchId);
  const asset = manifest.items.flatMap((item) => item.assets).find((candidate) => candidate.id === input.assetId);
  if (!asset) throw new Error('Asset criativo não encontrado no manifesto do lote.');
  const path = resolve(batchRoot(input.runtimeRoot, input.batchId), 'assets', `${segmentSchema.parse(input.assetId)}.png`);
  const noFollow = (constants as unknown as Record<string, number | undefined>).O_NOFOLLOW;
  if (typeof noFollow !== 'number') throw new Error('O runtime não suporta abertura segura de arquivos.');
  const handle = await open(path, constants.O_RDONLY | noFollow);
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || stat.size !== asset.bytes) throw new Error('Asset criativo divergiu do manifesto.');
    const content = await handle.readFile();
    const digest = sha256(content);
    if (digest !== asset.sha256) throw new Error('Hash do asset criativo divergiu do manifesto.');
    return { content, sha256: digest };
  } finally {
    await handle.close();
  }
}

export interface CreativePromotionResult {
  batchId: string;
  artifactPath: string;
  artifactContent: string;
  artifactHash: string;
  promotedAssets: Array<{ itemId: string; assetId: string; relativePath: string; result: ConfinedMaterializeResult }>;
}

export async function promoteCreativeFactoryBatch(input: {
  runtimeRoot: string;
  projectsRoot: string;
  projectSlug: string;
  batchId: string;
  selectedItemIds: string[];
  /** Projeto do journal — a única autoridade. Nunca derive do request body nem do manifesto. */
  authoritativeProjectId: string;
}): Promise<CreativePromotionResult> {
  const manifest = await readCreativeFactoryManifest(input.runtimeRoot, input.batchId);
  // Antes de ler assets ou montar o bundle: o manifesto não pode ser materializado
  // no slug de outro projeto. A mensagem não revela paths nem conteúdo do manifesto.
  if (manifest.projectId !== input.authoritativeProjectId) {
    throw new Error('O lote criativo não pertence ao projeto autoritativo do journal.');
  }
  const selected = new Set(input.selectedItemIds.map((id) => segmentSchema.parse(id)));
  if (selected.size === 0) throw new Error('Selecione ao menos um criativo aprovado.');
  const items = manifest.items.filter((item) => selected.has(item.id));
  if (items.length !== selected.size) throw new Error('A seleção contém criativo ausente do lote.');
  if (items.some((item) => item.status !== 'ready')) throw new Error('Criativos sinalizados pelo gate não podem ser promovidos.');

  const productionRoot = manifest.productionSkillId === 'mockup-produto-funil'
    ? 'mockups/factory'
    : manifest.productionSkillId === 'criativos-funil'
      ? 'criativos/banners'
      : 'criativos/factory';
  const requestedRoot = manifest.outputRoot || productionRoot;
  if (requestedRoot.startsWith('/') || requestedRoot.split('/').includes('..')) {
    throw new Error('Raiz de saída do manifesto é insegura.');
  }
  const basePath = `${requestedRoot}/${safePathSegment(manifest.campaignId, 'campaign')}/${manifest.batchId}/final`;

  // Todos os assets são lidos e verificados contra o manifesto ANTES de qualquer
  // escrita: o lote é publicado como um bundle único ou não é publicado.
  const sources: Array<{ itemId: string; assetId: string; relativePath: string; sha256: string; content: Buffer }> = [];
  for (const item of items) {
    for (const asset of item.assets) {
      const source = await readCreativeFactoryAsset({ runtimeRoot: input.runtimeRoot, batchId: input.batchId, assetId: asset.id });
      sources.push({
        itemId: item.id,
        assetId: asset.id,
        relativePath: `${basePath}/${asset.format}/${asset.id}.png`,
        sha256: asset.sha256,
        content: source.content,
      });
    }
  }

  const approved = {
    schemaVersion: '1.0.0',
    batchId: manifest.batchId,
    projectId: manifest.projectId,
    campaignId: manifest.campaignId,
    productionSkillId: manifest.productionSkillId,
    catalogHash: manifest.catalogHash,
    extensionPacks: manifest.extensionPacks,
    approvedAt: manifest.createdAt,
    items: items.map((item) => ({
      ...item,
      assets: item.assets.map((asset) => ({
        ...asset,
        path: sources.find((entry) => entry.assetId === asset.id)?.relativePath,
      })),
    })),
  };
  const artifactContent = JSON.stringify(approved, null, 2);
  const artifactHash = sha256(artifactContent);
  const artifactPath = `${basePath}/manifest.json`;
  const captions = items.map((item) => `## ${item.headline}\n\n${item.caption}\n\n**CTA:** ${item.cta}\n\n**Descrição do link:** ${item.linkDescription}`).join('\n\n---\n\n');
  const captionsPath = `${basePath}/legendas.md`;

  const files: ArtifactBundleFile[] = [
    ...sources.map((source) => ({ relativePath: source.relativePath, content: source.content, expectedHash: source.sha256 })),
    { relativePath: artifactPath, content: artifactContent, expectedHash: artifactHash },
    { relativePath: captionsPath, content: captions, expectedHash: sha256(captions) },
  ];

  const bundle = await materializeArtifactBundle(
    { schemaVersion: ARTIFACT_WRITE_SCHEMA_VERSION, projectSlug: input.projectSlug, basePath, files },
    { projectsRoot: input.projectsRoot },
  );
  if (bundle.outcome === 'conflict') {
    throw new Error(`Conflito ao promover o lote criativo ${manifest.batchId}: o destino final diverge do bundle aprovado.`);
  }

  // O bundle é atômico: todo asset compartilha o desfecho da publicação.
  const created = bundle.outcome === 'created';
  const promotedAssets: CreativePromotionResult['promotedAssets'] = sources.map((source) => ({
    itemId: source.itemId,
    assetId: source.assetId,
    relativePath: source.relativePath,
    result: {
      outcome: created ? 'written' : 'unchanged',
      hashBefore: created ? null : source.sha256,
      hashAfter: source.sha256,
      absolutePath: `${bundle.absolutePath}/${source.relativePath.slice(basePath.length + 1)}`,
      relativePath: source.relativePath,
      bytesWritten: created ? source.content.length : 0,
    } satisfies ConfinedMaterializeResult,
  }));

  return { batchId: manifest.batchId, artifactPath, artifactContent, artifactHash, promotedAssets };
}
