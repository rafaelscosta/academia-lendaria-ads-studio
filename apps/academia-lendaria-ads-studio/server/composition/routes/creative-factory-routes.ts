import type { FastifyInstance, FastifyRequest, RouteHandlerMethod } from 'fastify'
import { z } from 'zod'
import {
  listAvailableCreativePacks,
  runCreativeFactoryDoctor,
  type CreativeFactoryDoctorFn,
} from '../../creative-factory/runner.js'
import { brandPackBuildRequestSchema, type BrandPackBuilderService } from '../../creative-factory/brand-pack-builder.js'
import { promoteCreativeFactoryBatch, readCreativeFactoryAsset, readCreativeFactoryManifest } from '../../creative-factory/storage.js'
import type { CreativeCatalogService } from '../../creative-factory/catalog.js'
import type { SkillRunJobStore } from '../../jobs/store.js'
import type { RuntimeGuards } from '../runtime-guards.js'

type FailureLogger = (request: FastifyRequest, level: 'error' | 'warn', event: string, error: unknown) => void

export function registerCreativeFactoryRoutes(app: FastifyInstance, input: {
  bodyLimit: number
  guards: RuntimeGuards
  cohortRepoRoot: string
  projectsRoot: string
  runtimeRoot: string
  store: SkillRunJobStore
  resolveProjectSlug(projectId: string): Promise<string | null>
  brandPackBuilderService: BrandPackBuilderService | null
  catalogService: CreativeCatalogService | null
  logFailure: FailureLogger
  /** Resolved multi-OS Python binary (STORY-23.W2.3). */
  pythonPath?: string
  /** Injectable doctor for tests; production uses full doctor (no --pack-only). */
  doctor?: CreativeFactoryDoctorFn
}): void {
  const assetParamsSchema = z.object({ batchId: z.string().regex(/^[a-f0-9-]{16,64}$/i), assetId: z.string().regex(/^[a-z0-9-]{1,120}$/) }).strict()
  const promotionSchema = z.object({ projectId: z.string().min(1).max(200), selectedItemIds: z.array(z.string().regex(/^[a-z0-9-]{1,120}$/)).min(1).max(36) }).strict()
  const publicBrandPackError = (error: unknown): string => {
    const message = error instanceof Error ? error.message : 'Falha desconhecida no Brand Pack.'
    return message.replace(/\/(?:Users|private|tmp|var|home)\/[^\s:]+/g, '[path]').slice(0, 1_500)
  }
  const factoryJobId = (batchId: string): string => batchId.replace(/-a\d+$/, '')
  const packs: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.creativeFactory(req, reply)) return reply
    const parsed = z.object({ type: z.enum(['brand', 'persona']).default('brand'), projectId: z.string().min(1).max(200).optional() }).safeParse(req.query)
    if (!parsed.success) return reply.status(400).send({ code: 'INVALID_CREATIVE_PACK_QUERY', issues: parsed.error.issues })
    try {
      const slug = parsed.data.projectId ? await input.resolveProjectSlug(parsed.data.projectId) : undefined
      const available = await listAvailableCreativePacks(input.cohortRepoRoot, parsed.data.type, slug ?? undefined)
      reply.header('cache-control', 'private, no-store')
      return reply.status(200).send({ schemaVersion: '1.0.0', packs: available })
    } catch (error) {
      input.logFailure(req, 'warn', 'creative-pack-discovery-failed', error)
      return reply.status(500).send({ code: 'CREATIVE_PACK_DISCOVERY_FAILED', message: 'Não foi possível listar os packs disponíveis.' })
    }
  }
  const catalog: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.creativeFactory(req, reply)) return reply
    if (!input.catalogService) return reply.status(503).send({ code: 'CREATIVE_CATALOG_UNAVAILABLE', message: 'Catálogo criativo indisponível.' })
    const parsed = z.object({ projectId: z.string().min(1).max(200).optional() }).strict().safeParse(req.query)
    if (!parsed.success) return reply.status(400).send({ code: 'INVALID_CREATIVE_CATALOG_QUERY', issues: parsed.error.issues })
    try {
      const slug = parsed.data.projectId ? await input.resolveProjectSlug(parsed.data.projectId) : undefined
      const result = await input.catalogService.read(slug ?? undefined)
      reply.header('cache-control', 'private, no-store')
      return reply.status(200).send(result)
    } catch (error) {
      input.logFailure(req, 'warn', 'creative-catalog-resolution-failed', error)
      return reply.status(422).send({ code: 'CREATIVE_CATALOG_BLOCKED', message: publicBrandPackError(error) })
    }
  }
  const previewBrandPack: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.creativeFactory(req, reply)) return reply
    if (!input.brandPackBuilderService) return reply.status(503).send({ code: 'BRAND_PACK_BUILDER_UNAVAILABLE', message: 'Builder de Brand Pack indisponível.' })
    const body = brandPackBuildRequestSchema.safeParse(req.body)
    if (!body.success) return reply.status(400).send({ code: 'INVALID_BRAND_PACK_INPUT', issues: body.error.issues })
    try {
      const result = await input.brandPackBuilderService.preview(body.data)
      reply.header('cache-control', 'private, no-store')
      return reply.status(200).send(result)
    } catch (error) {
      input.logFailure(req, 'warn', 'brand-pack-preview-rejected', error)
      return reply.status(422).send({ code: 'BRAND_PACK_PREVIEW_REJECTED', message: publicBrandPackError(error) })
    }
  }
  const saveBrandPack: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.creativeFactory(req, reply)) return reply
    if (!input.brandPackBuilderService) return reply.status(503).send({ code: 'BRAND_PACK_BUILDER_UNAVAILABLE', message: 'Builder de Brand Pack indisponível.' })
    const body = brandPackBuildRequestSchema.safeParse(req.body)
    if (!body.success) return reply.status(400).send({ code: 'INVALID_BRAND_PACK_INPUT', issues: body.error.issues })
    try {
      const result = await input.brandPackBuilderService.save(body.data)
      reply.header('cache-control', 'private, no-store')
      return reply.status(201).send(result)
    } catch (error) {
      input.logFailure(req, 'warn', 'brand-pack-save-rejected', error)
      return reply.status(422).send({ code: 'BRAND_PACK_SAVE_REJECTED', message: publicBrandPackError(error) })
    }
  }
  const asset: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.creativeFactory(req, reply)) return reply
    const parsed = assetParamsSchema.safeParse(req.params)
    if (!parsed.success) return reply.status(400).send({ code: 'INVALID_CREATIVE_ASSET', issues: parsed.error.issues })
    try {
      const job = await input.store.get(factoryJobId(parsed.data.batchId))
      if (!job || !['ads-creative-factory', 'criativos-funil', 'mockup-produto-funil'].includes(job.skillId) || job.status !== 'succeeded') return reply.status(404).send({ code: 'CREATIVE_BATCH_NOT_FOUND', message: 'Lote criativo não encontrado.' })
      const manifest = await readCreativeFactoryManifest(input.runtimeRoot, parsed.data.batchId)
      if (manifest.projectId !== job.projectId) throw new Error('Projeto do manifesto diverge do journal.')
      const result = await readCreativeFactoryAsset({ runtimeRoot: input.runtimeRoot, ...parsed.data })
      reply.header('content-type', 'image/png').header('cache-control', 'private, no-store').header('etag', `"${result.sha256}"`)
      return reply.status(200).send(result.content)
    } catch (error) {
      input.logFailure(req, 'warn', 'creative-asset-read-rejected', error)
      return reply.status(404).send({ code: 'CREATIVE_ASSET_NOT_FOUND', message: 'Asset criativo indisponível ou inválido.' })
    }
  }
  const promote: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.creativeFactory(req, reply)) return reply
    const batch = z.object({ batchId: z.string().regex(/^[a-f0-9-]{16,64}$/i) }).safeParse(req.params)
    const body = promotionSchema.safeParse(req.body)
    if (!batch.success || !body.success) return reply.status(400).send({ code: 'INVALID_CREATIVE_PROMOTION', issues: [...(!batch.success ? batch.error.issues : []), ...(!body.success ? body.error.issues : [])] })
    try {
      const job = await input.store.get(factoryJobId(batch.data.batchId))
      if (!job || !['ads-creative-factory', 'criativos-funil', 'mockup-produto-funil'].includes(job.skillId) || job.status !== 'succeeded') return reply.status(404).send({ code: 'CREATIVE_BATCH_NOT_FOUND', message: 'Lote criativo não encontrado.' })
      if (job.projectId !== body.data.projectId) return reply.status(403).send({ code: 'CREATIVE_PROJECT_MISMATCH', message: 'O lote não pertence ao projeto informado.' })
      const slug = await input.resolveProjectSlug(body.data.projectId)
      if (!slug) return reply.status(503).send({ code: 'CREATIVE_PROJECT_UNAVAILABLE', message: 'Projeto não possui slug autoritativo para promoção.' })
      return reply.status(200).send(await promoteCreativeFactoryBatch({ runtimeRoot: input.runtimeRoot, projectsRoot: input.projectsRoot, projectSlug: slug, batchId: batch.data.batchId, selectedItemIds: body.data.selectedItemIds, authoritativeProjectId: job.projectId }))
    } catch (error) {
      input.logFailure(req, 'error', 'creative-batch-promotion-failed', error)
      return reply.status(409).send({ code: 'CREATIVE_PROMOTION_REJECTED', message: error instanceof Error ? error.message : 'Não foi possível promover o lote criativo.' })
    }
  }
  // STORY-23.W5.2 — full doctor preflight for UI (never --pack-only).
  const doctor: RouteHandlerMethod = async (req, reply) => {
    if (!input.guards.creativeFactory(req, reply)) return reply
    try {
      const runDoctor = input.doctor ?? runCreativeFactoryDoctor
      const result = await runDoctor({
        repoRoot: input.cohortRepoRoot,
        pythonPath: input.pythonPath,
        packOnly: false,
      })
      reply.header('cache-control', 'private, no-store')
      return reply.status(200).send(result)
    } catch (error) {
      input.logFailure(req, 'warn', 'creative-factory-doctor-failed', error)
      return reply.status(503).send({
        code: 'CREATIVE_FACTORY_DOCTOR_FAILED',
        message: error instanceof Error ? error.message.slice(0, 1_500) : 'Doctor da Creative Factory indisponível.',
      })
    }
  }
  app.get('/api/local/creative-factory/packs', packs)
  app.get('/api/local/creative-factory/catalog', catalog)
  app.get('/api/local/creative-factory/doctor', doctor)
  app.post('/api/local/creative-factory/brand-packs/preview', { bodyLimit: 6_000_000 }, previewBrandPack)
  app.post('/api/local/creative-factory/brand-packs', { bodyLimit: 6_000_000 }, saveBrandPack)
  app.get('/api/local/creative-factory/batches/:batchId/assets/:assetId', asset)
  app.post('/api/local/creative-factory/batches/:batchId/promote', { bodyLimit: input.bodyLimit }, promote)
}
