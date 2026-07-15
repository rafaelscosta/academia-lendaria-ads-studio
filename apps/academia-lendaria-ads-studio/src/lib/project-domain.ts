import {
  PROJECT_BRIEF_V1_SCHEMA_VERSION,
  projectBriefSchema,
  projectBriefV1Schema,
} from '@/generated/project-brief-schema';
import Ajv2020, { type ErrorObject, type ValidateFunction } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

export const PROJECT_BRIEF_SCHEMA_VERSION = '1.0.0' as const;
export const LEGACY_BRIEF_SCHEMA_VERSION = '0.1.0' as const;

export type FieldSource = 'user' | 'artifact' | 'inferred' | 'migration';
export type FieldConfirmation = 'confirmed' | 'pending' | 'not_applicable';

export interface FieldSourceMeta {
  source: FieldSource;
  confirmation: FieldConfirmation;
  sourceArtifactId?: string;
  sourceRevisionId?: string;
  updatedAt: string;
}

export type BriefSection = Record<string, unknown>;

export interface ProjectBriefData {
  schemaVersion: typeof LEGACY_BRIEF_SCHEMA_VERSION;
  meta?: BriefSection;
  project: BriefSection & { slug?: string; name?: string };
  market?: BriefSection;
  offer?: BriefSection;
  brand?: BriefSection;
  funnel?: BriefSection;
  channels?: BriefSection;
  data?: BriefSection;
  integrations?: BriefSection;
  fieldMeta?: Record<string, { source?: string; sourcePath?: string; updatedAt?: string }>;
}

export interface ProjectBriefRevision {
  schemaVersion: typeof PROJECT_BRIEF_SCHEMA_VERSION;
  id: string;
  workspaceId: string;
  projectId: string;
  revision: number;
  status: 'draft' | 'active' | 'superseded';
  createdAt: string;
  updatedAt: string;
  data: ProjectBriefData;
  fieldSources: Record<string, FieldSourceMeta>;
}

export type LegacyProjectBriefImport = ProjectBriefData;
export type ProjectBriefImport = LegacyProjectBriefImport | ProjectBriefRevision;

export interface MarketingProject {
  id: string;
  workspaceId: string;
  slug: string;
  name: string;
  status: 'active' | 'archived';
  activeBriefRevisionId: string;
  createdAt: string;
  updatedAt: string;
}

export type ArtifactVerification = 'pending' | 'confirmed' | 'missing';
export type ArtifactState = 'real' | 'example' | 'proposal' | 'confirmed' | 'stale';

export interface ProjectArtifact {
  id: string;
  workspaceId: string;
  projectId: string;
  artifactType: string;
  title: string;
  path: string;
  format: 'markdown' | 'html' | 'pdf' | 'docx' | 'image' | 'json' | 'yaml' | 'other';
  state: ArtifactState;
  verification: ArtifactVerification;
  source: 'filesystem' | 'skill_run' | 'migration' | 'demo';
  hash?: string;
  content?: string;
  skillRunId?: string;
  createdAt: string;
  updatedAt: string;
}

export type SkillRunStatus = 'queued' | 'running' | 'needs_review' | 'done' | 'failed' | 'cancelled';

export interface SkillRunRecoveryAttempt {
  attempt: number;
  status: 'running' | 'succeeded' | 'failed' | 'cancelled';
  reason?: string;
  startedAt: string;
  endedAt?: string;
}

/** Read-only provenance projected from the backend-owned skill_run_jobs journal. */
export interface SkillRunRecoveryProvenance {
  jobId: string;
  status: 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';
  attempt: number;
  attempts: SkillRunRecoveryAttempt[];
  updatedAt: string;
}

export interface SkillRun {
  id: string;
  workspaceId: string;
  projectId: string;
  skillId: string;
  status: SkillRunStatus;
  skillHash: string;
  inputSnapshot: Record<string, unknown>;
  proposal?: Record<string, unknown>;
  /**
   * Canonical hash of the reviewable proposal (STORY-8.W2.3). Set on `needs_review`
   * and bumped alongside `proposalRevision` when the reviewer edits the proposal;
   * a stale expected hash is rejected by the approval endpoint.
   */
  proposalHash?: string;
  /** Bumped on each proposal edit — invalidates a stale in-flight approval. */
  proposalRevision?: number;
  /** Journal attempt evidence used only to reconcile authoritative recovery. */
  recovery?: SkillRunRecoveryProvenance;
  error?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignOverride {
  value: unknown;
  reason: string;
  updatedAt: string;
}

export interface CampaignPlanRevision {
  schemaVersion: '1.0.0';
  id: string;
  projectId: string;
  campaignId: string;
  revision: number;
  sourceBrief: { id: string; revision: number };
  platform: 'meta';
  objective: 'sales' | 'leads';
  landingPageUrl?: string;
  budget: { daily: number; periodDays: number; currency: 'BRL' };
  angles: Array<{ id: string; name: string; awarenessLevel: number; source: 'brief' | 'artifact' | 'human' }>;
  finalists: Array<{
    id: string;
    angleId: string;
    hook: string;
    copy: string;
    format: 'feed' | 'reels-9x16';
    selectedByHuman: true;
  }>;
  tracking: {
    status: 'PENDING' | 'OK' | 'PARCIAL' | 'CRITICO';
    criticalItemsConfirmed: boolean;
    auditArtifactId?: string;
    checks: Record<string, { value: boolean | null; evidence: string; critical: boolean }>;
  };
  structure: Record<string, unknown> | null;
  creativeFactorySelection?: {
    brandPackId: string;
    brandPackPath?: string;
    personaPackId?: string;
    outputRoot: string;
    archetypeIds?: string[];
    catalogHash?: string;
    extensionPacks?: Array<{ id: string; version: string; path?: string }>;
  };
  creativeFactory?: {
    jobId: string;
    brandPackId: string;
    brandPackPath?: string;
    personaPackId?: string;
    outputRoot: string;
    archetypeIds?: string[];
    catalogHash?: string;
    extensionPacks?: Array<{ id: string; version: string; path?: string }>;
    batchId?: string;
    status: 'queued' | 'running' | 'review' | 'failed' | 'approved';
    manifest?: CreativeFactoryBatchManifest;
    selectedItemIds: string[];
    artifactId?: string;
    error?: string;
  };
  manualSubmission: {
    status: 'not_ready' | 'ready' | 'confirmed_by_human';
    confirmedAt?: string;
    confirmedBy?: string;
  };
  overrides: Record<string, CampaignOverride>;
  updatedAt: string;
}

export interface CreativeFactoryBatchManifest {
  schemaVersion: '1.0.0';
  batchId: string;
  projectId: string;
  campaignId: string;
  productionSkillId?: 'ads-creative-factory' | 'criativos-funil' | 'mockup-produto-funil';
  status: 'ready_for_review';
  createdAt: string;
  catalogHash?: string;
  extensionPacks?: Array<{ id: string; version: string }>;
  items: Array<{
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
    assets: Array<{
      id: string;
      format: 'feed' | 'story' | 'square';
      width: number;
      height: number;
      sha256: string;
      bytes: number;
    }>;
  }>;
}

export interface WeeklyMetric {
  name: string;
  value: number | null;
  seal: 'Real' | 'Estimado' | 'nao_fornecido';
  source: string;
  attributionWindow: string | null;
  premise: string | null;
  confirmedByHuman: boolean;
  cashConfirmed?: boolean;
}

export interface WeeklyPanel {
  schemaVersion: '1.0.0';
  id: string;
  projectId: string;
  campaignId: string;
  weekStart: string;
  revision: number;
  status: 'draft' | 'reading_ready' | 'diagnosed' | 'decided' | 'closed';
  metrics: WeeklyMetric[];
  reader: { literalOnly: true; sampleSufficientForCpa: boolean; note: string; reviewedAt?: string };
  diagnosis: {
    hypothesis: string;
    singleLever: string;
    successCriterion: string;
    reversalCriterion: string;
    circuitBreakerTriggered: boolean;
  } | null;
  decision: {
    status: 'pending' | 'approved' | 'rejected';
    decidedBy?: string;
    decidedAt?: string;
    humanAction?: string;
  };
  events: Array<{
    id: string;
    type: string;
    actor: 'human' | 'system' | 'skill';
    createdAt: string;
    payload?: unknown;
  }>;
}

export interface PathLookup {
  exists: boolean;
  value: unknown;
}

export function getPath(source: unknown, path: string): PathLookup {
  let cursor: unknown = source;
  for (const part of path.split('.')) {
    if (!cursor || typeof cursor !== 'object' || !Object.prototype.hasOwnProperty.call(cursor, part)) {
      return { exists: false, value: undefined };
    }
    cursor = (cursor as Record<string, unknown>)[part];
  }
  return { exists: true, value: cursor };
}

export function setPath<T extends object>(source: T, path: string, value: unknown): T {
  const clone = structuredClone(source);
  const parts = path.split('.');
  let cursor = clone as Record<string, unknown>;
  for (const part of parts.slice(0, -1)) {
    const child = cursor[part];
    if (!child || typeof child !== 'object' || Array.isArray(child)) cursor[part] = {};
    cursor = cursor[part] as Record<string, unknown>;
  }
  cursor[parts.at(-1) ?? path] = value;
  return clone;
}

export function slugifyProjectName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'novo-projeto';
}

export interface BriefValidationIssue {
  path: string;
  message: string;
}

type SchemaNode = { type?: string; properties?: Record<string, SchemaNode> };

function canonicalFieldPaths(schema: SchemaNode): Set<string> {
  const fields = new Set<string>();
  const walk = (prefix: string, definition: SchemaNode) => {
    for (const [name, child] of Object.entries(definition.properties ?? {})) {
      const path = prefix ? `${prefix}.${name}` : name;
      fields.add(path);
      if (child?.type === 'object' && child.properties) walk(path, child);
    }
  };
  for (const [group, definition] of Object.entries(schema.properties ?? {})) {
    if (definition?.type === 'object' && definition.properties) walk(group, definition);
  }
  return fields;
}

const SENSITIVE_REFERENCE_TOKENS = new Set([
  'credential', 'credentials', 'credencial', 'credenciais', 'env', 'password',
  'passwords', 'private', 'privado', 'secret', 'secrets', 'segredo', 'segredos',
  'senha', 'senhas', 'token', 'tokens',
]);

function hasPortableReferenceSegments(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 256) return false;
  if (value.startsWith('/') || /^[A-Za-z]:\//.test(value)) return false;
  if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(value)) return false;
  const segments = value.split('/');
  if (segments.some((segment) => !segment || segment === '.' || segment === '..')) return false;
  for (const segment of segments) {
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(segment)) return false;
    if (segment.toLowerCase().split(/[._-]+/).some((token) => SENSITIVE_REFERENCE_TOKENS.has(token))) return false;
  }
  return true;
}

function isPortableArtifactReference(value: unknown): boolean {
  return typeof value === 'string' && !value.includes('\\') && hasPortableReferenceSegments(value);
}

function isPortableLegacySourcePath(value: unknown): boolean {
  return typeof value === 'string' && hasPortableReferenceSegments(value.replaceAll('\\', '/'));
}

export const PROJECT_BRIEF_CUSTOM_FORMATS = [
  'canonical-field-path',
  'portable-artifact-reference',
  'portable-legacy-source-path',
] as const;

export const PROJECT_BRIEF_CANONICAL_FIELD_PATHS = Object.freeze(
  [...canonicalFieldPaths(projectBriefSchema as unknown as SchemaNode)].sort(),
);

const canonicalFieldPathSet = new Set(PROJECT_BRIEF_CANONICAL_FIELD_PATHS);
const annotationKeywords = ['x-step', 'x-control', 'x-sensitive', 'x-unit', 'x-steps'];
const ajv = new Ajv2020({ allErrors: true, strict: true, validateFormats: true });
addFormats(ajv);
for (const keyword of annotationKeywords) ajv.addKeyword({ keyword });
ajv.addFormat('canonical-field-path', { type: 'string', validate: (path: string) => canonicalFieldPathSet.has(path) });
ajv.addFormat('portable-artifact-reference', { type: 'string', validate: isPortableArtifactReference });
ajv.addFormat('portable-legacy-source-path', { type: 'string', validate: isPortableLegacySourcePath });
ajv.addSchema(projectBriefSchema as object);
const validateLegacy = ajv.getSchema(projectBriefSchema.$id) as ValidateFunction;
const validateV1 = ajv.compile(projectBriefV1Schema as object);

function jsonPointerToPath(pointer: string): string {
  if (!pointer) return '$';
  return pointer.slice(1).split('/').map((segment) => segment.replaceAll('~1', '/').replaceAll('~0', '~')).join('.');
}

function issuePath(error: ErrorObject): string {
  const base = jsonPointerToPath(error.instancePath);
  if (error.keyword === 'required') return base === '$' ? String(error.params.missingProperty) : `${base}.${String(error.params.missingProperty)}`;
  if (error.keyword === 'additionalProperties') return base === '$' ? String(error.params.additionalProperty) : `${base}.${String(error.params.additionalProperty)}`;
  if (error.keyword === 'format' && typeof error.params === 'object' && 'format' in error.params) {
    const propertyName = (error.params as { propertyName?: string }).propertyName;
    if (propertyName) return base === '$' ? propertyName : `${base}.${propertyName}`;
  }
  if (typeof error.propertyName === 'string') return base === '$' ? error.propertyName : `${base}.${error.propertyName}`;
  return base;
}

function validationIssues(validate: ValidateFunction, input: unknown): BriefValidationIssue[] {
  if (validate(input)) return [];
  return (validate.errors ?? []).map((error) => ({
    path: issuePath(error),
    message: error.message ?? `falhou em ${error.keyword}.`,
  }));
}

/** Fronteira canônica 0.1.0, validada pelo AJV draft 2020-12 da release pinada. */
export function validateLegacyBrief(input: unknown): BriefValidationIssue[] {
  return validationIssues(validateLegacy, input);
}

/** Valida, sem escrever ou normalizar, os dois formatos públicos aceitos pelo intake. */
export function validateProjectBriefImport(input: unknown): BriefValidationIssue[] {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return [{ path: '$', message: 'deve ser um objeto JSON.' }];
  }
  const document = input as Record<string, unknown>;
  if (document.schemaVersion === LEGACY_BRIEF_SCHEMA_VERSION) return validateLegacyBrief(document);
  if (document.schemaVersion !== PROJECT_BRIEF_V1_SCHEMA_VERSION) {
    return [{
      path: 'schemaVersion',
      message: `versão não suportada: ${String(document.schemaVersion ?? 'ausente')}.`,
    }];
  }

  return validationIssues(validateV1, document);
}

function invalidBriefMessage(issues: BriefValidationIssue[]): string {
  return `Briefing inválido: ${issues.map((issue) => `${issue.path} (${issue.message})`).join('; ')}`;
}

export function materializeProjectBriefImport(
  input: ProjectBriefImport,
  options: {
    id: string;
    workspaceId: string;
    projectId: string;
    now: string;
    targetVersion?: typeof PROJECT_BRIEF_SCHEMA_VERSION | typeof LEGACY_BRIEF_SCHEMA_VERSION;
  },
): { document: ProjectBriefRevision; declaredArtifactTypes: string[] } {
  const issues = validateProjectBriefImport(input);
  if (issues.length) throw new Error(invalidBriefMessage(issues));
  if (input.schemaVersion === PROJECT_BRIEF_V1_SCHEMA_VERSION) {
    if (options.targetVersion === LEGACY_BRIEF_SCHEMA_VERSION) {
      throw new Error('Downgrade implícito de ProjectBrief v1 para 0.1.0 não é permitido.');
    }
    return {
      document: {
        schemaVersion: PROJECT_BRIEF_SCHEMA_VERSION,
        id: options.id,
        workspaceId: options.workspaceId,
        projectId: options.projectId,
        revision: 1,
        status: 'active',
        createdAt: input.createdAt,
        updatedAt: input.updatedAt,
        data: structuredClone(input.data),
        fieldSources: structuredClone(input.fieldSources),
      },
      declaredArtifactTypes: [],
    };
  }
  return migrateLegacyBrief(input, options);
}

export function migrateLegacyBrief(
  input: LegacyProjectBriefImport,
  options: { id: string; workspaceId: string; projectId: string; now: string },
): { document: ProjectBriefRevision; declaredArtifactTypes: string[] } {
  const issues = validateLegacyBrief(input);
  if (issues.length) {
    throw new Error(invalidBriefMessage(issues));
  }

  const data = structuredClone(input);
  const migrationTimestamp = String(data.meta?.updatedAt ?? data.meta?.createdAt ?? '1970-01-01T00:00:00.000Z');
  const v1Sources = new Set<FieldSource>(['user', 'artifact', 'inferred', 'migration']);

  const fieldSources = Object.fromEntries(
    Object.entries(data.fieldMeta ?? {}).map(([path, meta]) => [
      path,
      {
        source: v1Sources.has(meta.source as FieldSource) ? meta.source as FieldSource : 'migration',
        confirmation:
          meta.source === 'pending_confirmation'
            ? 'pending'
            : meta.source === 'not_applicable'
              ? 'not_applicable'
              : 'confirmed',
        ...(meta.sourcePath ? { sourceArtifactId: meta.sourcePath.replaceAll('\\', '/') } : {}),
        updatedAt: meta.updatedAt ?? migrationTimestamp,
      } satisfies FieldSourceMeta,
    ]),
  );
  delete data.fieldMeta;

  const result: { document: ProjectBriefRevision; declaredArtifactTypes: string[] } = {
    document: {
      schemaVersion: PROJECT_BRIEF_SCHEMA_VERSION,
      id: options.id,
      workspaceId: options.workspaceId,
      projectId: options.projectId,
      revision: 1,
      status: 'active',
      createdAt: String(data.meta?.createdAt ?? migrationTimestamp),
      updatedAt: String(data.meta?.updatedAt ?? migrationTimestamp),
      data,
      fieldSources,
    },
    declaredArtifactTypes: [],
  };
  const outputIssues = validateProjectBriefImport(result.document);
  if (outputIssues.length) throw new Error(invalidBriefMessage(outputIssues));
  return result;
}
