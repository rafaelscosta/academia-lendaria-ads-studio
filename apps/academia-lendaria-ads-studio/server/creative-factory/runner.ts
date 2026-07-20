import { createHash } from 'node:crypto';
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { cp, copyFile, mkdir, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';
import { z } from 'zod';
import {
  LocalSkillRunAbortError,
  type LocalSkillRunner,
  type LocalSkillRunInput,
  type LocalSkillRunOptions,
  type LocalSkillRunResult,
  type SkillProposal,
} from '../local-skill-runner.js';
import { sanitizeCodexEnv } from '../local-runner-security.js';
import {
  CREATIVE_FACTORY_CONTRACT_VERSION,
  creativeFactoryExecutionContractSchema,
  creativeExtensionPackRefSchema,
  creativePackRefSchema,
} from './contract.js';
import {
  createCreativeCatalogService,
  type CreativeCatalogEntity,
  type CreativeCatalogPack,
} from './catalog.js';

export const CREATIVE_FACTORY_SKILL_ID = 'ads-creative-factory';

export const creativeFormatSchema = z.enum(['feed', 'story', 'square']);
export const creativeArchetypeSchema = z.string()
  .regex(/^(?:[a-z0-9][a-z0-9._-]{1,95}|[a-z0-9][a-z0-9-]{1,31}\.[a-z0-9][a-z0-9._-]{1,63})$/);

const creativePersonaSchema = z.string().regex(/^[a-z0-9][a-z0-9._-]{1,95}$/);

export const likenessAuthorizationSchema = z.object({
  persona: creativePersonaSchema,
  photoSha256: z.string().regex(/^[a-f0-9]{64}$/),
  consentReference: z.string().trim().min(8).max(500),
}).strict();

/** Legacy fixed pool — used only when the catalog has no mechanisms (rollback path). */
export const FALLBACK_MECHANISM_IDS = [
  'visual_metaphor_object',
  'listicle_number',
  'authority_founder',
  'system_network',
  'bold_question',
  'comparative_split',
] as const;

const mechanismIdSchema = z.string()
  .regex(/^(?:[a-z0-9][a-z0-9._-]{1,95}|[a-z0-9][a-z0-9-]{1,31}\.[a-z0-9][a-z0-9._-]{1,63})$/);

/** Didactic species fields (renderer_mode=didactic). */
export const creativeFinalistCompareSchema = z.object({
  eyebrow: z.string().trim().max(120).optional(),
  title_left: z.string().trim().max(120).optional(),
  title_mid: z.string().trim().max(120).optional(),
  title_right: z.string().trim().max(120).optional(),
  left: z.array(z.string().trim().min(1).max(200)).max(8).optional(),
  right: z.array(z.string().trim().min(1).max(200)).max(8).optional(),
  cta: z.string().trim().max(80).optional(),
}).strict();

/** Chat species passthrough (audit 5.6 wording; optional until a chat renderer lands). */
export const creativeFinalistChatSchema = z.object({
  handle: z.string().trim().max(80).optional(),
  messages: z.array(z.object({
    role: z.string().trim().min(1).max(40),
    text: z.string().trim().min(1).max(500),
  }).strict()).min(1).max(20),
}).strict();

/** Tweet species passthrough (audit 5.6 wording). */
export const creativeFinalistTweetSchema = z.object({
  handle: z.string().trim().max(80).optional(),
  text: z.string().trim().min(1).max(280),
}).strict();

/** Finalist contract with optional rich species fields (STORY-23.W5.4). */
export const creativeFinalistSchema = z.object({
  id: z.string().min(1).max(120),
  hook: z.string().trim().min(1).max(240),
  copy: z.string().trim().min(1).max(10_000),
  format: z.enum(['feed', 'reels-9x16']),
  /** Preferred: explicit visual mechanism from catalog. */
  visual_mechanism_id: mechanismIdSchema.optional(),
  /** Legacy alias accepted by factory.py (_normalize_hook_mechanisms). */
  mechanism: mechanismIdSchema.optional(),
  /** UGC species (renderer_mode=ugc). */
  native_text: z.string().trim().min(1).max(500).optional(),
  /** Didactic species (renderer_mode=didactic). */
  compare: creativeFinalistCompareSchema.optional(),
  /** Chat species fields — propagated to campaign.yaml when present. */
  chat: creativeFinalistChatSchema.optional(),
  /** Tweet species fields — propagated to campaign.yaml when present. */
  tweet: creativeFinalistTweetSchema.optional(),
}).strict();

export type CreativeFinalist = z.infer<typeof creativeFinalistSchema>;

/** Output piece mode: single-image (default) or carousel with slides[] (STORY-23.W5.5). */
export const creativeOutputModeSchema = z.enum(['single', 'carousel']);
export type CreativeOutputMode = z.infer<typeof creativeOutputModeSchema>;

export const CAROUSEL_SLIDE_MIN = 3;
export const CAROUSEL_SLIDE_MAX = 10;
export const CAROUSEL_SLIDE_DEFAULT = 5;
/** Formats accepted by the carousel motor (story is filtered out). */
export const CAROUSEL_ALLOWED_FORMATS = ['feed', 'square'] as const;

export const campaignCarouselSlideSchema = z.object({
  role: z.enum(['hook', 'body', 'cta']),
  headline: z.string().trim().min(1).max(240),
  sub: z.string().trim().max(500).optional(),
  cta: z.string().trim().max(80).optional(),
  source_slide: z.number().int().min(1).max(10).optional(),
}).strict();

export type CampaignCarouselSlide = z.infer<typeof campaignCarouselSlideSchema>;

export const creativeFactoryContextSchema = z.object({
  ...creativeFactoryExecutionContractSchema.shape,
  campaign_id: z.string().min(1).max(120),
  production_skill_id: z.enum(['ads-creative-factory', 'criativos-funil', 'mockup-produto-funil']).default('ads-creative-factory'),
  formats: z.array(creativeFormatSchema).min(1).max(3),
  archetypes: z.array(creativeArchetypeSchema).min(1).max(6),
  variants: z.number().int().min(1).max(3).default(1),
  personas: z.array(creativePersonaSchema).max(12).default([]),
  likeness_authorizations: z.array(likenessAuthorizationSchema).max(12).default([]),
  /** Selected mechanism IDs from the catalog (STORY-23.W5.4 AC2). Empty → use full catalog pool / fallback. */
  mechanisms: z.array(mechanismIdSchema).max(24).default([]),
  /**
   * STORY-23.W5.5 — piece mode. Default single-image (no mode/slides on hooks).
   * When `carousel`, adapter emits mode:carousel + slides[] (3–10) consumable by factory.py.
   */
  mode: creativeOutputModeSchema.optional(),
  /** Slide count for carousel mode only (clamped 3–10). Ignored for single. */
  slide_count: z.number().int().min(CAROUSEL_SLIDE_MIN).max(CAROUSEL_SLIDE_MAX).optional(),
  cta: z.string().trim().min(1).max(80),
  link_description: z.string().trim().max(180).optional(),
  finalists: z.array(creativeFinalistSchema).min(1).max(6),
}).strict();

export type CreativeFactoryContext = z.infer<typeof creativeFactoryContextSchema>;
export type CreativeFormat = z.infer<typeof creativeFormatSchema>;

/** Campaign.yaml hook produced by the panel adapter (single-image default; carousel optional). */
export type CampaignYamlHook = {
  id: string;
  mechanism: string;
  visual_mechanism_id: string;
  eyebrow: string;
  headline: string;
  emphasis_word: string;
  sub: string;
  cta: string;
  caption: string;
  link_description: string;
  native_text?: string;
  compare?: z.infer<typeof creativeFinalistCompareSchema>;
  chat?: z.infer<typeof creativeFinalistChatSchema>;
  tweet?: z.infer<typeof creativeFinalistTweetSchema>;
  /** Present only when context.mode === 'carousel' (STORY-23.W5.5). */
  mode?: 'carousel';
  slides?: CampaignCarouselSlide[];
};

/**
 * Resolve the mechanism rotation pool (STORY-23.W5.4 AC2).
 * Preference: explicit selection ∩ catalog → catalog mechanisms → legacy index%6 pool.
 */
export function resolveMechanismPool(options: {
  catalogMechanismIds?: string[];
  selectedMechanismIds?: string[];
}): string[] {
  const catalog = (options.catalogMechanismIds ?? []).filter(Boolean);
  const selected = (options.selectedMechanismIds ?? []).filter(Boolean);
  if (selected.length > 0) {
    if (catalog.length === 0) return [...new Set(selected)];
    const known = selected.filter((id) => catalog.includes(id));
    return known.length > 0 ? [...new Set(known)] : [...new Set(selected)];
  }
  if (catalog.length > 0) return [...new Set(catalog)];
  return [...FALLBACK_MECHANISM_IDS];
}

function emphasisFromHeadline(headline: string): string {
  return headline.trim().split(/\s+/).at(-1)?.replace(/[^\p{L}\p{N}]/gu, '') ?? '';
}

/** Clamp slide count to motor contract 3–10 (STORY-23.W5.5). */
export function clampCarouselSlideCount(value?: number): number {
  if (value == null || !Number.isFinite(value)) return CAROUSEL_SLIDE_DEFAULT;
  return Math.min(CAROUSEL_SLIDE_MAX, Math.max(CAROUSEL_SLIDE_MIN, Math.trunc(value)));
}

/**
 * Derive 3–10 slides for a carousel hook consumable by factory.py / carousel.py.
 * First role=hook, last role=cta, middle body — matches motor validate_carousel_hook.
 */
export function buildCarouselSlides(options: {
  finalist: CreativeFinalist;
  cta: string;
  slideCount?: number;
}): CampaignCarouselSlide[] {
  const count = clampCarouselSlideCount(options.slideCount);
  const { finalist, cta } = options;
  const copyLines = finalist.copy
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  const bodyPool = copyLines.length > 0
    ? copyLines
    : [finalist.copy.slice(0, 220) || finalist.hook];

  const slides: CampaignCarouselSlide[] = [{
    role: 'hook',
    headline: finalist.hook,
    source_slide: 1,
  }];

  const bodyCount = count - 2;
  for (let i = 0; i < bodyCount; i += 1) {
    const line = bodyPool[i % bodyPool.length]!;
    slides.push({
      role: 'body',
      headline: line.slice(0, 120) || finalist.hook,
      sub: line.slice(0, 220),
      source_slide: i + 2,
    });
  }

  slides.push({
    role: 'cta',
    headline: finalist.hook,
    cta,
    source_slide: count,
  });

  return slides;
}

/** Filter formats to those the carousel motor accepts (feed/square). */
export function resolveCampaignFormats(options: {
  formats: CreativeFormat[];
  mode?: CreativeOutputMode | null;
}): CreativeFormat[] {
  const requested = [...new Set(options.formats)];
  if ((options.mode ?? 'single') !== 'carousel') return requested;
  const filtered = requested.filter((format): format is 'feed' | 'square' =>
    (CAROUSEL_ALLOWED_FORMATS as readonly string[]).includes(format));
  return filtered.length > 0 ? filtered : ['feed'];
}

/**
 * Adapter finalist → campaign.yaml hook, including species-rich fields (STORY-23.W5.4 AC1)
 * and optional carousel mode/slides (STORY-23.W5.5 AC1–AC2).
 * Single-image remains the default: without mode=carousel, no mode/slides keys are emitted.
 */
export function adaptFinalistToCampaignHook(options: {
  finalist: CreativeFinalist;
  index: number;
  cta: string;
  linkDescription?: string;
  mechanismPool: string[];
  /** Renderer modes of the selected archetypes — drives default species fields. */
  rendererModes?: Array<'hybrid' | 'person' | 'mockup' | 'ugc' | 'didactic' | string>;
  /** STORY-23.W5.5 — when carousel, emit mode + slides[] for the motor. */
  mode?: CreativeOutputMode;
  slideCount?: number;
}): CampaignYamlHook {
  const { finalist, index, cta, linkDescription, mechanismPool } = options;
  const pool = mechanismPool.length > 0 ? mechanismPool : [...FALLBACK_MECHANISM_IDS];
  const mechanism = finalist.visual_mechanism_id
    ?? finalist.mechanism
    ?? pool[index % pool.length]!;
  const modes = new Set(options.rendererModes ?? []);
  const hook: CampaignYamlHook = {
    id: safeSegment(finalist.id, `finalist-${index + 1}`),
    mechanism,
    visual_mechanism_id: mechanism,
    eyebrow: 'ANÚNCIO · CURADORIA HUMANA',
    headline: finalist.hook,
    emphasis_word: emphasisFromHeadline(finalist.hook),
    sub: finalist.copy.slice(0, 220),
    cta,
    caption: finalist.copy,
    link_description: linkDescription ?? cta,
  };

  // UGC species
  if (finalist.native_text) {
    hook.native_text = finalist.native_text;
  } else if (modes.has('ugc')) {
    hook.native_text = `${finalist.hook} ${finalist.copy}`.trim().slice(0, 500);
  }

  // Didactic species
  if (finalist.compare) {
    hook.compare = finalist.compare;
  } else if (modes.has('didactic')) {
    hook.compare = {
      title_right: finalist.hook,
      left: ['Abordagem antiga'],
      right: [finalist.copy.slice(0, 120) || finalist.hook],
      cta,
    };
  }

  // Chat / tweet species passthrough when present on the finalist
  if (finalist.chat) hook.chat = finalist.chat;
  if (finalist.tweet) hook.tweet = finalist.tweet;

  // STORY-23.W5.5 — carousel only when explicitly requested
  if (options.mode === 'carousel') {
    hook.mode = 'carousel';
    hook.slides = buildCarouselSlides({
      finalist,
      cta,
      slideCount: options.slideCount,
    });
  }

  return hook;
}

/** Build the full hooks[] array for campaign.yaml from context + catalog. */
export function buildCampaignHooks(options: {
  finalists: CreativeFinalist[];
  cta: string;
  linkDescription?: string;
  selectedMechanismIds?: string[];
  catalogMechanismIds?: string[];
  rendererModes?: Array<'hybrid' | 'person' | 'mockup' | 'ugc' | 'didactic' | string>;
  mode?: CreativeOutputMode;
  slideCount?: number;
}): CampaignYamlHook[] {
  const mechanismPool = resolveMechanismPool({
    catalogMechanismIds: options.catalogMechanismIds,
    selectedMechanismIds: options.selectedMechanismIds,
  });
  return options.finalists.map((finalist, index) => adaptFinalistToCampaignHook({
    finalist,
    index,
    cta: options.cta,
    linkDescription: options.linkDescription,
    mechanismPool,
    rendererModes: options.rendererModes,
    mode: options.mode,
    slideCount: options.slideCount,
  }));
}

export interface CreativeFactoryAsset {
  id: string;
  format: CreativeFormat;
  width: number;
  height: number;
  sha256: string;
  bytes: number;
}

export interface CreativeFactoryItem {
  id: string;
  status: 'ready' | 'flagged';
  archetype: string;
  headline: string;
  caption: string;
  linkDescription: string;
  cta: string;
  promptSanitized: string;
  promptSha256: string;
  gate: Record<string, unknown>;
  review: Record<string, unknown>;
  assets: CreativeFactoryAsset[];
}

export interface CreativeFactoryPublicManifest {
  schemaVersion: '1.0.0';
  batchId: string;
  projectId: string;
  campaignId: string;
  productionSkillId: 'ads-creative-factory' | 'criativos-funil' | 'mockup-produto-funil';
  status: 'ready_for_review';
  createdAt: string;
  outputRoot: string;
  catalogHash: string;
  extensionPacks: CreativeCatalogPack[];
  items: CreativeFactoryItem[];
}

interface RawManifestItem extends Record<string, unknown> {
  id?: string;
  status?: string;
  archetype?: string;
  headline?: string;
  caption?: string;
  link_description?: string;
  cta?: string;
  final?: string;
  formats?: unknown;
  gate?: Record<string, unknown>;
  review?: Record<string, unknown>;
  error?: string;
}

interface RawManifest {
  catalog_hash?: string;
  extension_packs?: Array<Record<string, unknown>>;
  hooks?: RawManifestItem[];
}

interface ProcessExecution {
  command: string;
  args: string[];
  cwd: string;
  env: NodeJS.ProcessEnv;
  timeoutMs: number;
  killGraceMs: number;
  signal?: AbortSignal;
}

type ProcessExecutor = (execution: ProcessExecution) => Promise<void>;

function safeSegment(value: string, fallback: string): string {
  const normalized = value.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 72);
  return normalized || fallback;
}

function sha256(buffer: Buffer | string): string {
  return createHash('sha256').update(buffer).digest('hex');
}

function assertLikenessAuthorizations(
  context: CreativeFactoryContext,
  archetypes: CreativeCatalogEntity[],
): void {
  const requiresPerson = archetypes.some((archetype) => archetype.needsPersona);
  if (!requiresPerson) return;
  if (!context.persona_pack) {
    throw new Error('Arquétipo com pessoa exige persona_pack explícito. Selecione um pack de persona e tente novamente.');
  }
  if (context.personas.length === 0) {
    throw new Error(
      'Sem consentimento de likeness: arquétipo com pessoa exige ao menos uma persona autorizada com photoSha256 e consentReference.',
    );
  }
  for (const persona of context.personas) {
    const authorization = context.likeness_authorizations.find((candidate) => candidate.persona === persona);
    if (!authorization) {
      throw new Error(
        `Persona ${persona} exige foto (photoSha256) e autorização explícita (consentReference). Sem consentimento, a geração fica bloqueada.`,
      );
    }
    // Fail-closed defensivo: contrato runner.ts:38-42 (também validado pelo zod no parse).
    if (!/^[a-f0-9]{64}$/.test(authorization.photoSha256)) {
      throw new Error(
        `Persona ${persona}: photoSha256 inválido. Informe o SHA-256 (64 hex) da foto autorizada.`,
      );
    }
    if (authorization.consentReference.trim().length < 8) {
      throw new Error(
        `Persona ${persona}: consentReference inválido. Informe a referência de consentimento (mín. 8 caracteres).`,
      );
    }
  }
}

export function sanitizePublicDiagnostics(value: unknown, depth = 0): unknown {
  if (depth > 6 || value === null || typeof value === 'boolean' || typeof value === 'number') return value;
  if (typeof value === 'string') {
    if (value.startsWith('/') || /^[A-Za-z]:[\\/]/.test(value)) return '[redacted-path]';
    return value.slice(0, 500);
  }
  if (Array.isArray(value)) return value.slice(0, 40).map((entry) => sanitizePublicDiagnostics(entry, depth + 1));
  if (typeof value !== 'object') return String(value).slice(0, 200);
  return Object.fromEntries(Object.entries(value as Record<string, unknown>)
    .filter(([key]) => !/(^|_)(?:path|img|image|final|ref|source)(?:$|_)/i.test(key))
    .slice(0, 80)
    .map(([key, entry]) => [key, sanitizePublicDiagnostics(entry, depth + 1)]));
}

function pngDimensions(buffer: Buffer): { width: number; height: number } {
  const signature = '89504e470d0a1a0a';
  if (buffer.length < 24 || buffer.subarray(0, 8).toString('hex') !== signature) {
    throw new Error('Creative Factory produziu um asset que não é PNG válido.');
  }
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function normalizeFormatEntries(item: RawManifestItem): Array<{ format: CreativeFormat; path: string }> {
  const entries: Array<{ format: CreativeFormat; path: string }> = [];
  if (item.formats && !Array.isArray(item.formats) && typeof item.formats === 'object') {
    for (const [format, path] of Object.entries(item.formats)) {
      const parsed = creativeFormatSchema.safeParse(format);
      if (parsed.success && typeof path === 'string') entries.push({ format: parsed.data, path });
    }
  } else if (Array.isArray(item.formats)) {
    for (const candidate of item.formats) {
      if (!candidate || typeof candidate !== 'object') continue;
      const record = candidate as Record<string, unknown>;
      const parsed = creativeFormatSchema.safeParse(record.target);
      if (parsed.success && typeof record.path === 'string') entries.push({ format: parsed.data, path: record.path });
    }
  }
  if (entries.length === 0 && typeof item.final === 'string') entries.push({ format: 'feed', path: item.final });
  return entries;
}

async function assertInside(root: string, candidate: string): Promise<string> {
  const realRoot = await realpath(root);
  const realCandidate = await realpath(candidate);
  if (realCandidate !== realRoot && !realCandidate.startsWith(`${realRoot}${sep}`)) {
    throw new Error('Creative Factory tentou referenciar asset fora do lote confinado.');
  }
  return realCandidate;
}

function terminateTree(child: ChildProcess, signal: NodeJS.Signals): void {
  if (!child.pid) return;
  if (process.platform === 'win32') {
    spawn('taskkill', ['/PID', String(child.pid), '/T', ...(signal === 'SIGKILL' ? ['/F'] : [])], { stdio: 'ignore' });
    return;
  }
  try {
    process.kill(-child.pid, signal);
  } catch {
    child.kill(signal);
  }
}

function defaultProcessExecutor(): ProcessExecutor {
  return ({ command, args, cwd, env, timeoutMs, killGraceMs, signal }) => new Promise((resolvePromise, reject) => {
    if (signal?.aborted) return reject(new LocalSkillRunAbortError());
    const child = spawn(command, args, {
      cwd,
      env,
      detached: process.platform !== 'win32',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    let settled = false;
    let killTimer: ReturnType<typeof setTimeout> | undefined;
    const finish = (error?: Error, preserveKillTimer = false) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (killTimer && !preserveKillTimer) clearTimeout(killTimer);
      signal?.removeEventListener('abort', onAbort);
      if (error) reject(error);
      else resolvePromise();
    };
    const stop = (error: Error) => {
      terminateTree(child, 'SIGTERM');
      killTimer = setTimeout(() => terminateTree(child, 'SIGKILL'), killGraceMs);
      killTimer.unref?.();
      finish(error, true);
    };
    const timer = setTimeout(() => stop(new Error(`Creative Factory excedeu ${Math.round(timeoutMs / 1000)} segundos.`)), timeoutMs);
    const onAbort = () => stop(new LocalSkillRunAbortError('Geração de criativos cancelada.'));
    signal?.addEventListener('abort', onAbort, { once: true });
    child.stdout?.on('data', (chunk: Buffer) => { if (stdout.length < 64_000) stdout += chunk.toString(); });
    child.stderr?.on('data', (chunk: Buffer) => { if (stderr.length < 64_000) stderr += chunk.toString(); });
    child.once('error', (error) => finish(new Error(`Não foi possível iniciar a Creative Factory: ${error.message}`)));
    child.once('close', (code, closeSignal) => {
      if (settled) return;
      if (code === 0) finish();
      else finish(new Error(`Creative Factory falhou (${closeSignal ?? `exit ${code}`}): ${(stderr || stdout).trim().slice(-2000) || 'sem detalhes'}`));
    });
  });
}

const execFileAsync = promisify(execFile);
const PACK_ID = /^[a-z0-9][a-z0-9._-]{1,63}$/;

/** STORY-23.W5.2 — full doctor (env + deps), not pack-only. */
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

export type RunCreativeFactoryDoctorOptions = {
  repoRoot: string;
  pythonPath?: string;
  /** Default false = full environment doctor. true = pack contract only. */
  packOnly?: boolean;
  pack?: string;
  type?: 'brand' | 'persona' | 'creative-extension';
  extensionPacks?: string[];
  timeoutMs?: number;
};

export type CreativeFactoryDoctorFn = (
  options: RunCreativeFactoryDoctorOptions,
) => Promise<CreativeFactoryDoctorResult>;

/**
 * Builds argv for doctor.py. Full doctor (default) MUST omit --pack-only so
 * ImageMagick/Codex/Python module checks run (finding 5.3).
 */
export function buildCreativeFactoryDoctorArgs(options: {
  doctorScript: string;
  packOnly?: boolean;
  pack?: string;
  type?: string;
  extensionPacks?: string[];
}): string[] {
  const args = [options.doctorScript, '--json'];
  if (options.packOnly) args.push('--pack-only');
  if (options.pack) args.push('--pack', options.pack);
  if (options.type) args.push('--type', options.type);
  for (const extension of options.extensionPacks ?? []) {
    args.push('--extension-pack', extension);
  }
  return args;
}

function normalizeDoctorCheck(raw: unknown): CreativeFactoryDoctorCheck | null {
  if (!raw || typeof raw !== 'object') return null;
  const check = raw as Record<string, unknown>;
  const id = typeof check.id === 'string' ? check.id : '';
  const label = typeof check.label === 'string' ? check.label : id || 'check';
  if (!id && !label) return null;
  return {
    id: id || label.toLowerCase().replace(/\s+/g, '-').slice(0, 64),
    label,
    required: check.required !== false,
    status: typeof check.status === 'string' ? check.status : 'blocked',
    detail: typeof check.detail === 'string' ? check.detail.slice(0, 500) : '',
    action: typeof check.action === 'string' ? check.action.slice(0, 500) : null,
  };
}

export function normalizeCreativeFactoryDoctorResult(
  raw: Record<string, unknown>,
  packOnly: boolean,
): CreativeFactoryDoctorResult {
  const checks = (Array.isArray(raw.checks) ? raw.checks : [])
    .map(normalizeDoctorCheck)
    .filter((check): check is CreativeFactoryDoctorCheck => Boolean(check));
  const requiredBlockers = checks.filter((check) => check.required && check.status !== 'ready').length;
  const status: 'ready' | 'blocked' = raw.status === 'ready' && requiredBlockers === 0 ? 'ready' : 'blocked';
  return {
    schemaVersion: '1.0.0',
    status: requiredBlockers > 0 ? 'blocked' : status,
    checks,
    requiredBlockers,
    instructions: typeof raw.instructions === 'string'
      ? raw.instructions.slice(0, 1_000)
      : (requiredBlockers > 0
        ? 'Corrija os checks blocked antes de gerar o lote.'
        : 'Ambiente da Creative Factory pronto.'),
    packOnly,
    apiKeyRequired: raw.api_key_required === true,
  };
}

export function formatCreativeFactoryDoctorBlockers(result: CreativeFactoryDoctorResult): string {
  const blockers = result.checks.filter((check) => check.required && check.status !== 'ready');
  if (blockers.length === 0) {
    return result.instructions || 'Creative Factory doctor bloqueou a geração.';
  }
  return [
    'Creative Factory doctor bloqueou a geração:',
    ...blockers.map((check) => {
      const action = check.action ? ` → ${check.action}` : '';
      return `- ${check.label}: ${check.detail}${action}`;
    }),
  ].join('\n');
}

/** Runs doctor.py. Default is FULL doctor (no --pack-only). */
export async function runCreativeFactoryDoctor(
  options: RunCreativeFactoryDoctorOptions,
): Promise<CreativeFactoryDoctorResult> {
  const doctorScript = resolve(options.repoRoot, '.claude/skills/ads-creative-factory/scripts/doctor.py');
  const pythonPath = options.pythonPath ?? 'python3';
  const packOnly = options.packOnly === true;
  const args = buildCreativeFactoryDoctorArgs({
    doctorScript,
    packOnly,
    pack: options.pack,
    type: options.type,
    extensionPacks: options.extensionPacks,
  });
  try {
    const { stdout } = await execFileAsync(pythonPath, args, {
      cwd: options.repoRoot,
      timeout: options.timeoutMs ?? 20_000,
      maxBuffer: 256_000,
    });
    return normalizeCreativeFactoryDoctorResult(JSON.parse(stdout) as Record<string, unknown>, packOnly);
  } catch (error) {
    const err = error as { stdout?: string | Buffer; message?: string };
    const stdout = typeof err.stdout === 'string' ? err.stdout : err.stdout?.toString('utf8');
    if (stdout?.trim()) {
      try {
        return normalizeCreativeFactoryDoctorResult(JSON.parse(stdout) as Record<string, unknown>, packOnly);
      } catch {
        // fall through
      }
    }
    const detail = (err.message ?? String(error)).slice(-1_000);
    throw new Error(`Doctor da Creative Factory falhou: ${detail}`);
  }
}

function allowedPackRoots(repoRoot: string): string[] {
  const configured = (process.env.CREATIVE_FACTORY_PACK_ROOTS ?? '')
    .split(process.platform === 'win32' ? ';' : ':')
    .map((entry) => entry.trim())
    .filter(Boolean);
  return [
    resolve(repoRoot, 'brand-packs'),
    resolve(repoRoot, 'projetos'),
    resolve(repoRoot, '.claude/skills/ads-creative-factory/fixtures/packs'),
    ...configured.map((entry) => resolve(entry)),
  ];
}

export interface CreativePackOption {
  id: string;
  label: string;
  type: 'brand' | 'persona';
  source: 'external' | 'fixture' | 'project';
  path?: string;
}

export async function listAvailableCreativePacks(
  repoRoot: string,
  type: 'brand' | 'persona',
  projectSlug?: string,
): Promise<CreativePackOption[]> {
  const discovered = new Map<string, CreativePackOption>();
  for (const configuredRoot of allowedPackRoots(repoRoot)) {
    const root = await realpath(configuredRoot).catch(() => null);
    if (!root) continue;
    const source = root.includes(`${sep}fixtures${sep}packs`) ? 'fixture' : 'external';
    const entries = await readdir(root, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      if (!entry.isDirectory() || !PACK_ID.test(entry.name) || discovered.has(entry.name)) continue;
      const candidate = resolve(root, entry.name);
      const manifest = await readFile(resolve(candidate, 'pack.json'), 'utf8')
        .then((content) => JSON.parse(content) as Record<string, unknown>)
        .catch(() => null);
      if (manifest) {
        try {
          if (manifest.pack_type !== type || manifest.id !== entry.name) continue;
          const identity = requiredRecord(manifest.identity, 'identity');
          discovered.set(entry.name, {
            id: entry.name,
            label: requiredString(identity.display_name, 'identity.display_name'),
            type,
            source,
          });
        } catch {
          continue;
        }
        continue;
      }
      const legacyFile = type === 'brand' ? 'brand.yaml' : 'personas.yaml';
      const legacy = await readFile(resolve(candidate, legacyFile), 'utf8')
        .then((content) => parseYaml(content) as Record<string, unknown>)
        .catch(() => null);
      if (!legacy) continue;
      const label = type === 'brand' ? requiredString(legacy.name, 'name') : entry.name;
      discovered.set(entry.name, { id: entry.name, label, type, source });
    }
  }
  if (type === 'brand' && projectSlug && /^[a-z0-9][a-z0-9._-]{0,119}$/.test(projectSlug)) {
    const candidate = resolve(repoRoot, 'projetos', projectSlug, 'brand-pack');
    const manifest = await readFile(resolve(candidate, 'pack.json'), 'utf8')
      .then((content) => JSON.parse(content) as Record<string, unknown>)
      .catch(() => null);
    if (manifest?.pack_type === 'brand' && typeof manifest.id === 'string' && PACK_ID.test(manifest.id)) {
      try {
        const identity = requiredRecord(manifest.identity, 'identity');
        discovered.set(manifest.id, {
          id: manifest.id,
          label: requiredString(identity.display_name, 'identity.display_name'),
          type: 'brand',
          source: 'project',
          path: `projetos/${projectSlug}/brand-pack`,
        });
      } catch {
        // Invalid project packs remain undiscoverable until rebuilt.
      }
    }
  }
  return [...discovered.values()].sort((left, right) => left.label.localeCompare(right.label, 'pt-BR'));
}

async function findPackRoot(repoRoot: string, ref: z.infer<typeof creativePackRefSchema>): Promise<string> {
  if (!PACK_ID.test(ref.id)) throw new Error(`Pack id inválido: ${ref.id}.`);
  const roots = await Promise.all(allowedPackRoots(repoRoot).map(async (root) => realpath(root).catch(() => null)));
  const candidates = ref.path
    ? [resolve(repoRoot, ref.path)]
    : roots.filter((root): root is string => Boolean(root)).map((root) => resolve(root, ref.id));
  for (const candidate of candidates) {
    try {
      const resolvedCandidate = await realpath(candidate);
      const isAllowed = roots.some((root) => root && (resolvedCandidate === root || resolvedCandidate.startsWith(`${root}${sep}`)));
      if (!isAllowed) throw new Error(`Pack ${ref.id} está fora dos roots autorizados.`);
      return resolvedCandidate;
    } catch (error) {
      if (error instanceof Error && error.message.includes('fora dos roots')) throw error;
    }
  }
  throw new Error(`Pack ${ref.id} não foi encontrado. Selecione um pack disponível ou informe um path explícito no CLI.`);
}

function requiredRecord(value: unknown, field: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`Pack legado exige ${field}.`);
  return value as Record<string, unknown>;
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`Pack legado exige ${field}.`);
  return value.trim();
}

function requiredColor(value: unknown, field: string): string {
  const color = requiredString(value, field);
  if (!/^#[0-9a-f]{6}$/i.test(color)) throw new Error(`Pack legado exige ${field} em #RRGGBB.`);
  return color;
}

function legacyBrandContract(legacy: Record<string, unknown>, id: string): Record<string, unknown> {
  const palette = requiredRecord(legacy.palette, 'palette');
  const formats = requiredRecord(legacy.formats, 'formats');
  const typography = requiredRecord(legacy.typography, 'typography');
  const formatContract = Object.fromEntries(['feed', 'story', 'square'].map((format) => {
    const value = requiredRecord(formats[format], `formats.${format}`);
    const width = Number(value.w);
    const height = Number(value.h);
    if (!Number.isInteger(width) || width < 1 || !Number.isInteger(height) || height < 1) {
      throw new Error(`Pack legado exige dimensões inteiras em formats.${format}.`);
    }
    return [format, { width, height, aspect: requiredString(value.aspect, `formats.${format}.aspect`) }];
  }));
  const aesthetic = requiredString(legacy.aesthetic, 'aesthetic');
  const negative = requiredString(legacy.negative, 'negative');
  return {
    schema_version: CREATIVE_FACTORY_CONTRACT_VERSION,
    pack_type: 'brand', id,
    identity: { display_name: requiredString(legacy.name, 'name'), description: aesthetic },
    palette: {
      primary: requiredColor(palette.gold, 'palette.gold'),
      secondary: requiredColor(palette.gold_deep, 'palette.gold_deep'),
      background: requiredColor(palette.surface, 'palette.surface'),
      foreground: requiredColor(palette.text, 'palette.text'),
      accent: requiredColor(palette.gold, 'palette.gold'),
    },
    typography: {
      heading: requiredString(typography.display_serif, 'typography.display_serif'),
      body: requiredString(typography.body_sans, 'typography.body_sans'),
    },
    formats: formatContract,
    voice: { tone: aesthetic, principles: [requiredString(legacy.prompt_header, 'prompt_header')], avoid: [negative] },
    assets: { files: [{ id: `${id}-source`, path: 'pack-source.txt', kind: 'other', rights_id: 'private-pack' }] },
    rights: {
      redistributable: false, notice: 'Pack externo privado; não redistribuir.',
      licenses: [{ id: 'private-pack', name: 'Private pack terms', spdx: 'LicenseRef-Private-Pack', redistributable: false, notice: 'Uso somente no ambiente autorizado.' }],
    },
  };
}

function legacyPersonaContract(id: string): Record<string, unknown> {
  return {
    schema_version: CREATIVE_FACTORY_CONTRACT_VERSION, pack_type: 'persona', id,
    identity: { display_name: id, role: 'persona autorizada', description: 'Persona declarada por pack externo explícito.' },
    voice: { tone: 'autêntico e claro', topics: ['comunicação'], avoid: ['likeness inventada'] },
    assets: { files: [{ id: `${id}-source`, path: 'pack-source.txt', kind: 'other', rights_id: 'private-pack' }] },
    rights: {
      redistributable: false, notice: 'Pack externo privado; não redistribuir.',
      licenses: [{ id: 'private-pack', name: 'Private pack terms', spdx: 'LicenseRef-Private-Pack', redistributable: false, notice: 'Uso somente no ambiente autorizado.' }],
    },
  };
}

interface StagedPack { id: string; type: 'brand' | 'persona'; root: string; runtimePath: string; contractPath: string; versioned: boolean; }
interface StagedExtensionPack { id: string; version: string; root: string; campaignPath: string; }

async function stageExtensionPack(
  repoRoot: string,
  ref: z.infer<typeof creativeExtensionPackRefSchema>,
  batchRoot: string,
  pythonPath: string,
): Promise<StagedExtensionPack> {
  const sourceRoot = await findPackRoot(repoRoot, ref);
  const destination = resolve(batchRoot, 'packs', 'extensions', ref.id);
  await mkdir(resolve(batchRoot, 'packs', 'extensions'), { recursive: true });
  await cp(sourceRoot, destination, { recursive: true, force: true });
  const manifest = JSON.parse(await readFile(resolve(destination, 'pack.json'), 'utf8')) as Record<string, unknown>;
  if (manifest.id !== ref.id || manifest.version !== ref.version || manifest.pack_type !== 'creative-extension') {
    throw new Error(`Extension Pack ${ref.id} não corresponde ao id, versão ou tipo selecionado.`);
  }
  const doctor = resolve(repoRoot, '.claude/skills/ads-creative-factory/scripts/doctor.py');
  try {
    await execFileAsync(
      pythonPath,
      [doctor, '--json', '--pack-only', '--extension-pack', destination],
      { cwd: repoRoot, timeout: 15_000, maxBuffer: 256_000 },
    );
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Extension Pack ${ref.id} recusado pelo contrato 2.2: ${detail.slice(-1_000)}`);
  }
  return {
    id: ref.id,
    version: ref.version,
    root: destination,
    campaignPath: `packs/extensions/${ref.id}`,
  };
}

async function stageExplicitPack(
  repoRoot: string,
  ref: z.infer<typeof creativePackRefSchema>,
  type: 'brand' | 'persona',
  batchRoot: string,
  pythonPath: string,
): Promise<StagedPack> {
  const sourceRoot = await findPackRoot(repoRoot, ref);
  const destination = resolve(batchRoot, 'packs', type, ref.id);
  await mkdir(resolve(batchRoot, 'packs', type), { recursive: true });
  await cp(sourceRoot, destination, { recursive: true, force: true });
  const sourceManifest = resolve(sourceRoot, 'pack.json');
  const destinationManifest = resolve(destination, 'pack.json');
  const hasManifest = await readFile(sourceManifest, 'utf8').then(() => true).catch(() => false);
  let canonical: Record<string, unknown>;
  if (hasManifest) {
    canonical = JSON.parse(await readFile(destinationManifest, 'utf8')) as Record<string, unknown>;
  } else if (type === 'brand') {
    const legacy = parseYaml(await readFile(resolve(sourceRoot, 'brand.yaml'), 'utf8')) as Record<string, unknown>;
    canonical = legacyBrandContract(legacy, ref.id);
  } else {
    await readFile(resolve(sourceRoot, 'personas.yaml'), 'utf8').catch(() => {
      throw new Error(`Pack de persona ${ref.id} não possui pack.json nem personas.yaml.`);
    });
    canonical = legacyPersonaContract(ref.id);
  }
  if (canonical.id !== ref.id || canonical.pack_type !== type) throw new Error(`Pack ${ref.id} não corresponde ao tipo ${type}.`);
  await writeFile(resolve(destination, 'pack-source.txt'), `${type}:${ref.id}\n`, 'utf8');
  await writeFile(destinationManifest, JSON.stringify(canonical, null, 2), 'utf8');
  const doctor = resolve(repoRoot, '.claude/skills/ads-creative-factory/scripts/doctor.py');
  try {
    await execFileAsync(pythonPath, [doctor, '--json', '--pack-only', '--pack', destinationManifest, '--type', type], { cwd: repoRoot, timeout: 15_000, maxBuffer: 128_000 });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Pack ${ref.id} recusado pelo contrato W1: ${detail.slice(-1_000)}`);
  }
  let runtimePath = destinationManifest;
  if (type === 'brand' && !hasManifest) {
    runtimePath = resolve(destination, 'brand.yaml');
  } else if (type === 'brand') {
    const palette = canonical.palette as Record<string, unknown>;
    const formats = canonical.formats as Record<string, Record<string, unknown>>;
    const typography = canonical.typography as Record<string, unknown>;
    const identity = canonical.identity as Record<string, unknown>;
    const runtimeBrand = {
      id: ref.id, name: identity.display_name,
      palette: { bg_deep: palette.background, surface: palette.background, card: palette.background, text: palette.foreground, text_muted: palette.secondary, gold: palette.accent, gold_bright: palette.accent, gold_deep: palette.secondary, cream: palette.foreground, cream_ink: palette.background },
      rules: { gold_ideal_accent_pct: 8, gold_max_coverage_pct: 100, gold_min_coverage_pct: 0, min_text_height_pct: 3, min_text_contrast: 4.5 },
      typography: { display_serif: typography.heading, body_sans: typography.body, mono: typography.body, emphasis_rule: 'destaque uma palavra de carga' },
      aesthetic: identity.description,
      prompt_header: [
        `Performance advertising creative for ${ref.id}, {aspect} aspect ratio.`,
        `Identity: ${identity.description}.`,
        `Palette: background ${palette.background}, foreground ${palette.foreground}, accent ${palette.accent}.`,
        `Typography: heading ${typography.heading}, body ${typography.body}.`,
        `Voice: ${(canonical.voice as Record<string, unknown>).tone}.`,
      ].join(' '),
      logo_guard: 'Do not render a logo or brand name; reserve a clean safe zone.',
      negative: ((canonical.voice as Record<string, unknown>).avoid as string[]).join(', '),
      assets: { source_dir: resolve(destination, 'assets', 'brand') },
      founder: { name: '', face_refs_dir: '', refs_for_gen: 0 },
      formats: Object.fromEntries(Object.entries(formats).map(([key, value]) => [key, { aspect: value.aspect, w: value.width, h: value.height }])),
    };
    runtimePath = resolve(destination, 'brand.yaml');
    await writeFile(runtimePath, stringifyYaml(runtimeBrand), 'utf8');
  }
  return { id: ref.id, type, root: destination, runtimePath, contractPath: destinationManifest, versioned: hasManifest };
}

export class CreativeFactoryLocalRunner implements LocalSkillRunner {
  private readonly repoRoot: string;
  private readonly runtimeRoot: string;
  private readonly pythonPath: string;
  private readonly timeoutMs: number;
  private readonly killGraceMs: number;
  private readonly execute: ProcessExecutor;
  private readonly doctor: CreativeFactoryDoctorFn;

  constructor(options: {
    repoRoot: string;
    runtimeRoot?: string;
    pythonPath?: string;
    timeoutMs?: number;
    killGraceMs?: number;
    execute?: ProcessExecutor;
    /** Injectable for tests; production default is full doctor (no --pack-only). */
    doctor?: CreativeFactoryDoctorFn;
  }) {
    this.repoRoot = options.repoRoot;
    this.runtimeRoot = options.runtimeRoot ?? resolve(tmpdir(), `marketing-studio-creative-${sha256(options.repoRoot).slice(0, 12)}`);
    this.pythonPath = options.pythonPath ?? 'python3';
    this.timeoutMs = options.timeoutMs ?? 30 * 60 * 1000;
    this.killGraceMs = options.killGraceMs ?? 8_000;
    this.execute = options.execute ?? defaultProcessExecutor();
    this.doctor = options.doctor ?? runCreativeFactoryDoctor;
  }

  async run(skillId: string, input: LocalSkillRunInput, options: LocalSkillRunOptions = {}): Promise<LocalSkillRunResult> {
    if (skillId !== CREATIVE_FACTORY_SKILL_ID) throw new Error(`Runner criativo não atende ${skillId}.`);
    const jobId = options.jobId;
    if (!jobId || !/^[a-f0-9-]{16,64}$/i.test(jobId)) throw new Error('Creative Factory exige jobId durável válido.');
    const batchId = options.attempt && options.attempt > 1 ? `${jobId}-a${options.attempt}` : jobId;
    const context = creativeFactoryContextSchema.parse(input.context?.creativeFactory);
    const skillRoot = resolve(this.repoRoot, '.claude/skills/ads-creative-factory');
    const instructions = await readFile(resolve(skillRoot, 'SKILL.md'), 'utf8');
    const batchRoot = resolve(this.runtimeRoot, batchId);
    const outputRoot = resolve(batchRoot, 'output');
    const assetRoot = resolve(batchRoot, 'assets');
    const campaignSlug = `batch-${safeSegment(batchId, 'creative')}`;
    const campaignPath = resolve(batchRoot, 'campaign.yaml');

    // STORY-23.W5.2 AC1/AC2: full doctor (env deps) before any batch work.
    options.onStep?.({ id: 'doctor', label: 'Diagnosticar dependências', status: 'running' });
    const doctorResult = await this.doctor({
      repoRoot: this.repoRoot,
      pythonPath: this.pythonPath,
      packOnly: false,
    });
    if (doctorResult.packOnly) {
      throw new Error('Creative Factory exige doctor completo (sem --pack-only) antes de gerar o lote.');
    }
    if (doctorResult.status === 'blocked' || doctorResult.requiredBlockers > 0) {
      throw new Error(formatCreativeFactoryDoctorBlockers(doctorResult));
    }
    options.onStep?.({ id: 'doctor', label: 'Diagnosticar dependências', status: 'done' });

    await rm(batchRoot, { recursive: true, force: true });
    const brand = await stageExplicitPack(this.repoRoot, context.brand_pack, 'brand', batchRoot, this.pythonPath);
    const persona = context.persona_pack
      ? await stageExplicitPack(this.repoRoot, context.persona_pack, 'persona', batchRoot, this.pythonPath)
      : undefined;
    const extensions = await Promise.all(context.extension_packs.map((pack) =>
      stageExtensionPack(this.repoRoot, pack, batchRoot, this.pythonPath)));
    const catalog = await createCreativeCatalogService({
      repoRoot: this.repoRoot,
      skillRoot,
      pythonPath: this.pythonPath,
    }).resolveExplicit(extensions.map((pack) => pack.root));
    if (extensions.length > 0 && !context.catalog_hash) {
      throw new Error('Extension Packs exigem catalog_hash persistido pela seleção do painel.');
    }
    if (context.catalog_hash && context.catalog_hash !== catalog.catalogHash) {
      throw new Error('O catálogo mudou desde a seleção. Recarregue e crie uma nova versão do lote.');
    }
    const archetypeCatalog = new Map(
      catalog.entities
        .filter((entity) => entity.entityType === 'archetypes')
        .map((entity) => [entity.id, entity]),
    );
    const selectedArchetypes = context.archetypes.map((id) => {
      const archetype = archetypeCatalog.get(id);
      if (!archetype) throw new Error(`Arquétipo ${id} não existe no catálogo ${catalog.catalogHash.slice(0, 12)}.`);
      return archetype;
    });
    assertLikenessAuthorizations(context, selectedArchetypes);
    await mkdir(assetRoot, { recursive: true });

    // STORY-23.W5.4 — mechanisms from catalog (selectable) + species-rich hook fields.
    // STORY-23.W5.5 — optional carousel mode/slides[] (single-image default).
    const catalogMechanismIds = catalog.entities
      .filter((entity) => entity.entityType === 'mechanisms')
      .map((entity) => entity.id);
    const rendererModes = selectedArchetypes
      .map((archetype) => archetype.rendererMode)
      .filter((mode): mode is NonNullable<typeof mode> => Boolean(mode));
    const outputMode = context.mode ?? 'single';
    const formats = resolveCampaignFormats({ formats: context.formats, mode: outputMode });
    const hooks = buildCampaignHooks({
      finalists: context.finalists,
      cta: context.cta,
      linkDescription: context.link_description,
      selectedMechanismIds: context.mechanisms,
      catalogMechanismIds,
      rendererModes,
      mode: outputMode,
      slideCount: context.slide_count,
    });
    const campaign = {
      campaign: campaignSlug,
      brand_id: brand.id,
      extension_packs: extensions.map((pack) => pack.campaignPath),
      params: {
        primary_axis: 'archetype',
        variants_per_hook: context.variants * context.archetypes.length,
        base_format: formats[0],
        formats,
        archetypes: [...new Set(context.archetypes)],
        personas: persona?.versioned ? [persona.contractPath] : context.personas,
        catalog_hash_expected: catalog.catalogHash,
        concurrency: Math.min(3, context.archetypes.length),
        promote_anchors: false,
        ...(outputMode === 'carousel' ? { mode: 'carousel' as const } : {}),
      },
      hooks,
    };
    await writeFile(campaignPath, stringifyYaml(campaign), 'utf8');

    try {
      options.onStep?.({ id: 'prepare', label: 'Preparar lote criativo', status: 'done' });
      options.onStep?.({ id: 'generate', label: 'Gerar imagens com Codex', status: 'running' });
      options.onLog?.({ level: 'info', message: `Gerando lote ${batchId.slice(0, 8)} com ${context.archetypes.length} arquétipos.` });
      const env = sanitizeCodexEnv(process.env);
      env.ACF_OUT_DIR = outputRoot;
      // Pack paths stay in the confined attempt environment and never enter a public artifact.
      env.ACF_BRAND_PACK = brand.runtimePath;
      env.ACF_PERSONA_PACK = persona?.contractPath ?? '';
      env.ACF_OUTPUT_ROOT = context.output_root;
      env.ACF_CODEX_TIMEOUT = String(Math.min(900, Math.floor(this.timeoutMs / 1000)));
      env.ACF_CODEX_RETRIES = '2';
      env.ACF_CONCURRENCY = String(Math.min(3, context.archetypes.length));
      env.CLAUDE_PROJECT_DIR = this.repoRoot;
      await this.execute({
        command: this.pythonPath,
        args: [resolve(skillRoot, 'scripts/factory.py'), campaignPath],
        cwd: skillRoot,
        env,
        timeoutMs: this.timeoutMs,
        killGraceMs: this.killGraceMs,
        signal: options.signal,
      });
      options.onStep?.({ id: 'generate', label: 'Gerar imagens com Codex', status: 'done' });
      options.onStep?.({ id: 'manifest', label: 'Validar imagens e legendas', status: 'running' });

      const rawManifestPath = resolve(outputRoot, campaignSlug, 'manifest.json');
      const raw = JSON.parse(await readFile(rawManifestPath, 'utf8')) as RawManifest;
      if (raw.catalog_hash !== catalog.catalogHash) {
        throw new Error('Manifesto da factory diverge do catalog_hash validado pelo painel.');
      }
      const items: CreativeFactoryItem[] = [];
      for (const [index, item] of (raw.hooks ?? []).entries()) {
        const id = safeSegment(String(item.id ?? `creative-${index + 1}`), `creative-${index + 1}`);
        const assets: CreativeFactoryAsset[] = [];
        for (const entry of normalizeFormatEntries(item)) {
          const source = await assertInside(resolve(outputRoot, campaignSlug), entry.path);
          const buffer = await readFile(source);
          const dimensions = pngDimensions(buffer);
          const assetId = safeSegment(`${id}-${entry.format}`, `asset-${index + 1}`);
          await copyFile(source, resolve(assetRoot, `${assetId}.png`));
          assets.push({ id: assetId, format: entry.format, ...dimensions, sha256: sha256(buffer), bytes: buffer.length });
        }
        if (assets.length === 0) continue;
        const promptSanitized = [
          `brand=${brand.id}`,
          `archetype=${String(item.archetype ?? 'unknown')}`,
          `headline=${String(item.headline ?? '').replace(/[\r\n]+/g, ' ').slice(0, 240)}`,
          `formats=${assets.map((asset) => asset.format).join(',')}`,
        ].join('; ');
        items.push({
          id,
          status: item.status === 'OK' ? 'ready' : 'flagged',
          archetype: String(item.archetype ?? 'unknown'),
          headline: String(item.headline ?? ''),
          caption: String(item.caption ?? ''),
          linkDescription: String(item.link_description ?? ''),
          cta: String(item.cta ?? context.cta),
          promptSanitized,
          promptSha256: sha256(promptSanitized),
          gate: sanitizePublicDiagnostics(item.gate ?? {}) as Record<string, unknown>,
          review: sanitizePublicDiagnostics(item.review ?? {}) as Record<string, unknown>,
          assets,
        });
      }
      if (items.length === 0) {
        const causes = (raw.hooks ?? []).slice(0, 4).map((item) => {
          const status = String(item.status ?? 'UNKNOWN').replace(/[^A-Z0-9_-]/gi, '').slice(0, 48);
          const reason = String(item.error ?? 'sem detalhe').replace(/[\r\n]+/g, ' ').slice(0, 280);
          return `${status}: ${reason}`;
        });
        throw new Error(`Creative Factory não produziu PNG revisável${causes.length ? ` (${causes.join(' | ')})` : ''}.`);
      }
      const manifest: CreativeFactoryPublicManifest = {
        schemaVersion: '1.0.0',
        batchId,
        projectId: input.projectId,
        campaignId: context.campaign_id,
        productionSkillId: context.production_skill_id,
        status: 'ready_for_review',
        createdAt: new Date().toISOString(),
        outputRoot: context.output_root,
        catalogHash: catalog.catalogHash,
        extensionPacks: extensions.map(({ id, version }) => ({ id, version })),
        items,
      };
      const manifestContent = JSON.stringify(manifest, null, 2);
      await writeFile(resolve(batchRoot, 'manifest.json'), manifestContent, 'utf8');
      options.onStep?.({ id: 'manifest', label: 'Validar imagens e legendas', status: 'done' });
      const proposal: SkillProposal = {
        summary: `${items.length} criativos prontos para revisão humana.`,
        resultMarkdown: `# Lote criativo\n\n${items.length} peças geradas. Aprove somente os itens que passaram por sua revisão visual.`,
        artifacts: [{
          artifactType: 'creativeFactoryBatch',
          title: 'Lote da Creative Factory',
          path: `${context.output_root}/${safeSegment(context.campaign_id, 'campaign')}/${batchId}/manifest.json`,
          format: 'json',
          content: manifestContent,
        }],
        fields: [
          { key: 'batchId', value: batchId },
          { key: 'generatedItems', value: String(items.length) },
          { key: 'contractVersion', value: CREATIVE_FACTORY_CONTRACT_VERSION },
          { key: 'catalogHash', value: catalog.catalogHash },
          { key: 'brandPack', value: brand.id },
          ...(persona ? [{ key: 'personaPack', value: persona.id }] : []),
        ],
        questions: ['Quais peças devem entrar no pacote aprovado?'],
        warnings: items.some((item) => item.status === 'flagged') ? ['Há peças sinalizadas pelo gate visual; elas começam desmarcadas.'] : [],
      };
      return {
        skillId,
        skillHash: sha256(instructions),
        model: 'codex-cli-image-gen',
        proposal,
      };
    } catch (error) {
      await rm(batchRoot, { recursive: true, force: true });
      throw error;
    }
  }
}
