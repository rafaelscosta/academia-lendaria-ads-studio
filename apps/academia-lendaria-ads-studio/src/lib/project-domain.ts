import {
  PROJECT_BRIEF_V1_SCHEMA_VERSION,
  projectBriefSchema,
  projectBriefV1Schema,
} from '@/generated/project-brief-schema';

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

export type LegacyProjectBriefImport = ProjectBriefData & { artifacts?: Record<string, boolean> };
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

const LEGACY_BRIEF_ROOT_FIELDS = new Set([
  'schemaVersion',
  'meta',
  'project',
  'market',
  'offer',
  'brand',
  'funnel',
  'channels',
  'data',
  'integrations',
  'fieldMeta',
  'artifacts',
]);

interface ValidationSchema {
  $ref?: string;
  type?: string;
  properties?: Record<string, ValidationSchema | false>;
  additionalProperties?: boolean | ValidationSchema;
  propertyNames?: ValidationSchema;
  required?: string[];
  enum?: unknown[];
  const?: unknown;
  pattern?: string;
  minLength?: number;
  maxLength?: number;
  items?: ValidationSchema;
  minimum?: number;
  maximum?: number;
  minItems?: number;
  maxItems?: number;
  format?: string;
}

function collectCanonicalFieldPaths(
  schema: ValidationSchema,
  prefix = '',
  paths = new Set<string>(),
): Set<string> {
  for (const [key, child] of Object.entries(schema.properties ?? {})) {
    if (child === false || key === 'schemaVersion' || key === 'meta' || key === 'fieldMeta') continue;
    const path = prefix ? `${prefix}.${key}` : key;
    if (child.properties && Object.keys(child.properties).length > 0) collectCanonicalFieldPaths(child, path, paths);
    else paths.add(path);
  }
  return paths;
}

const CANONICAL_BRIEF_FIELD_PATHS = collectCanonicalFieldPaths(projectBriefSchema as unknown as ValidationSchema);

function isPortableArtifactReference(value: string, allowBackslash: boolean): boolean {
  // Bridge one-way for the private 0.1.0 pilot vocabulary. These are opaque
  // provenance IDs, not URIs; materialization canonicalizes them to POSIX.
  if (allowBackslash && /^(?:fact|gap):[A-Za-z0-9][A-Za-z0-9._-]*$/.test(value)) return true;
  const normalized = allowBackslash ? value.replaceAll('\\', '/') : value;
  if (!allowBackslash && value.includes('\\')) return false;
  if (!normalized || normalized.startsWith('/') || /^[A-Za-z]:\//.test(normalized) || /^[a-z][a-z0-9+.-]*:/i.test(normalized)) return false;
  const segments = normalized.split('/');
  if (segments.some((segment) => !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(segment))) return false;
  const sensitiveTokens = new Set(['env', 'secret', 'secrets', 'credential', 'credentials', 'private']);
  return !segments.some((segment) =>
    segment.toLowerCase().split(/[._-]+/).some((token) => sensitiveTokens.has(token)));
}

function validateSchemaValue(value: unknown, schema: ValidationSchema, path: string, issues: BriefValidationIssue[]): void {
  if (schema.const !== undefined && value !== schema.const) {
    issues.push({ path, message: `deve ser ${String(schema.const)}.` });
    return;
  }
  if (schema.type === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      issues.push({ path, message: 'deve ser um objeto.' });
      return;
    }
    const object = value as Record<string, unknown>;
    for (const required of schema.required ?? []) {
      if (!Object.prototype.hasOwnProperty.call(object, required)) {
        issues.push({ path: `${path}.${required}`, message: 'é obrigatório.' });
      }
    }
    if (schema.propertyNames?.format === 'canonical-field-path') {
      for (const key of Object.keys(object)) {
        if (!CANONICAL_BRIEF_FIELD_PATHS.has(key)) {
          issues.push({ path: `${path}.${key}`, message: 'não é um campo canônico.' });
        }
      }
    }
    for (const [key, child] of Object.entries(object)) {
      const childPath = `${path}.${key}`;
      const propertySchema = schema.properties?.[key];
      if (propertySchema === false) issues.push({ path: childPath, message: 'campo não permitido.' });
      else if (propertySchema) validateSchemaValue(child, propertySchema, childPath, issues);
      else if (schema.additionalProperties && typeof schema.additionalProperties === 'object') {
        validateSchemaValue(child, schema.additionalProperties, childPath, issues);
      } else if (schema.additionalProperties === false) {
        issues.push({ path: childPath, message: 'campo não permitido.' });
      }
    }
    return;
  }
  if (schema.type === 'array') {
    if (!Array.isArray(value)) {
      issues.push({ path, message: 'deve ser uma lista.' });
      return;
    }
    if (schema.minItems !== undefined && value.length < schema.minItems) issues.push({ path, message: `deve ter ao menos ${schema.minItems} item(ns).` });
    if (schema.maxItems !== undefined && value.length > schema.maxItems) issues.push({ path, message: `deve ter no máximo ${schema.maxItems} item(ns).` });
    if (schema.items) value.forEach((item, index) => validateSchemaValue(item, schema.items!, `${path}.${index}`, issues));
    return;
  }
  if (schema.type === 'string' && typeof value !== 'string') {
    issues.push({ path, message: 'deve ser texto.' });
    return;
  }
  if (typeof value === 'string') {
    if (schema.minLength !== undefined && value.length < schema.minLength) issues.push({ path, message: `deve ter ao menos ${schema.minLength} caractere(s).` });
    if (schema.maxLength !== undefined && value.length > schema.maxLength) issues.push({ path, message: `deve ter no máximo ${schema.maxLength} caractere(s).` });
  }
  if (schema.type === 'number' && (typeof value !== 'number' || !Number.isFinite(value))) {
    issues.push({ path, message: 'deve ser número.' });
    return;
  }
  if (schema.type === 'integer' && (typeof value !== 'number' || !Number.isInteger(value))) {
    issues.push({ path, message: 'deve ser número inteiro.' });
    return;
  }
  if (schema.type === 'boolean' && typeof value !== 'boolean') {
    issues.push({ path, message: 'deve ser booleano.' });
    return;
  }
  if (typeof value === 'number') {
    if (schema.minimum !== undefined && value < schema.minimum) issues.push({ path, message: `deve ser maior ou igual a ${schema.minimum}.` });
    if (schema.maximum !== undefined && value > schema.maximum) issues.push({ path, message: `deve ser menor ou igual a ${schema.maximum}.` });
  }
  if (schema.enum && !schema.enum.includes(value)) {
    issues.push({ path, message: `deve ser um de: ${schema.enum.join(', ')}.` });
  }
  if (schema.pattern && typeof value === 'string' && !new RegExp(schema.pattern).test(value)) {
    issues.push({ path, message: 'não corresponde ao formato esperado.' });
  }
  if (schema.format === 'date-time' && typeof value === 'string' && Number.isNaN(Date.parse(value))) {
    issues.push({ path, message: 'deve ser uma data e hora válida.' });
  }
  if (schema.format === 'date' && typeof value === 'string' && !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    issues.push({ path, message: 'deve ser uma data válida no formato AAAA-MM-DD.' });
  }
  if (schema.format === 'portable-legacy-source-path' && typeof value === 'string' && !isPortableArtifactReference(value, true)) {
    issues.push({ path, message: 'deve ser uma referência relativa e portável.' });
  }
  if (schema.format === 'portable-artifact-reference' && typeof value === 'string' && !isPortableArtifactReference(value, false)) {
    issues.push({ path, message: 'deve ser uma referência POSIX relativa e portável.' });
  }
}

/** Valida o envelope importável sem normalizar nem descartar o documento original. */
export function validateLegacyBrief(input: unknown): BriefValidationIssue[] {
  const issues: BriefValidationIssue[] = [];
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return [{ path: '$', message: 'deve ser um objeto JSON.' }];
  }
  const document = input as Record<string, unknown>;
  for (const key of Object.keys(document)) {
    if (!LEGACY_BRIEF_ROOT_FIELDS.has(key)) issues.push({ path: key, message: 'campo não permitido.' });
  }
  const canonicalRoot = projectBriefSchema as unknown as ValidationSchema;
  for (const required of canonicalRoot.required ?? []) {
    if (!Object.prototype.hasOwnProperty.call(document, required)) {
      issues.push({ path: required, message: 'é obrigatório.' });
    }
  }
  const canonicalProperties = projectBriefSchema.properties as unknown as Record<string, ValidationSchema>;
  for (const [key, schema] of Object.entries(canonicalProperties)) {
    if (document[key] !== undefined) validateSchemaValue(document[key], schema, key, issues);
  }
  if (document.artifacts !== undefined) {
    if (!document.artifacts || typeof document.artifacts !== 'object' || Array.isArray(document.artifacts)) {
      issues.push({ path: 'artifacts', message: 'deve ser um objeto de flags booleanas.' });
    } else {
      for (const [artifactType, declared] of Object.entries(document.artifacts as Record<string, unknown>)) {
        if (typeof declared !== 'boolean') issues.push({ path: `artifacts.${artifactType}`, message: 'deve ser booleano.' });
      }
    }
  }
  return issues;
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

  const issues: BriefValidationIssue[] = [];
  const schemaIssues: BriefValidationIssue[] = [];
  validateSchemaValue(document, projectBriefV1Schema as unknown as ValidationSchema, '$', schemaIssues);
  issues.push(...schemaIssues.map((issue) => ({
    path: issue.path.startsWith('$.') ? issue.path.slice(2) : issue.path,
    message: issue.message,
  })));
  const data = document.data;
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const legacyIssues = validateLegacyBrief(data);
    issues.push(...legacyIssues.map((issue) => ({
      path: issue.path === '$' ? 'data' : `data.${issue.path}`,
      message: issue.message,
    })));
    const publicData = data as Record<string, unknown>;
    if (Object.prototype.hasOwnProperty.call(publicData, 'fieldMeta')) {
      issues.push({ path: 'data.fieldMeta', message: 'campo não permitido no envelope v1.' });
    }
    if (Object.prototype.hasOwnProperty.call(publicData, 'artifacts')) {
      issues.push({ path: 'data.artifacts', message: 'campo não permitido no envelope v1.' });
    }
  }
  return issues;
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
  const declaredArtifactTypes = Object.entries(data.artifacts ?? {})
    .filter(([, declared]) => declared)
    .map(([artifactType]) => artifactType);
  delete data.artifacts;

  const fieldSources = Object.fromEntries(
    Object.entries(data.fieldMeta ?? {}).map(([path, meta]) => [
      path,
      {
        source: meta.source === 'artifact' ? 'artifact' : meta.source === 'inferred' ? 'inferred' : 'migration',
        confirmation:
          meta.source === 'pending_confirmation'
            ? 'pending'
            : meta.source === 'not_applicable'
              ? 'not_applicable'
              : 'confirmed',
        ...(meta.sourcePath ? {
          sourceArtifactId: meta.sourcePath
            .replace(/^(fact|gap):/, '$1/')
            .replaceAll('\\', '/'),
        } : {}),
        updatedAt: meta.updatedAt ?? String(data.meta?.updatedAt ?? data.meta?.createdAt ?? '1970-01-01T00:00:00.000Z'),
      } satisfies FieldSourceMeta,
    ]),
  );
  delete data.fieldMeta;

  return {
    document: {
      schemaVersion: PROJECT_BRIEF_SCHEMA_VERSION,
      id: options.id,
      workspaceId: options.workspaceId,
      projectId: options.projectId,
      revision: 1,
      status: 'active',
      createdAt: String(data.meta?.createdAt ?? options.now),
      updatedAt: String(data.meta?.updatedAt ?? options.now),
      data,
      fieldSources,
    },
    declaredArtifactTypes,
  };
}
