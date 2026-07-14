import { execFile } from 'node:child_process';
import { readFile, realpath } from 'node:fs/promises';
import { relative, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import { z } from 'zod';
import { sanitizeCodexEnv } from '../local-runner-security.js';

const execFileAsync = promisify(execFile);
const projectSlugSchema = z.string().regex(/^[a-z0-9][a-z0-9._-]{0,119}$/);
const safeIdSchema = z.string().regex(/^[a-z0-9][a-z0-9._-]{1,95}$/);
const entityGroupSchema = z.enum([
  'archetypes', 'mechanisms', 'ugc_scenes', 'variations', 'references', 'gate_profiles',
]);
const installedPacksSchema = z.object({
  schema_version: z.literal('1.0.0'),
  packs: z.array(z.object({
    id: safeIdSchema,
    version: z.string().regex(/^\d+\.\d+\.\d+$/),
    path: z.string().min(1).max(500),
    catalog_hash: z.string().regex(/^[a-f0-9]{64}$/),
  }).strict()).max(50),
}).strict();
const rawCatalogSchema = z.object({
  schema_version: z.literal('1.0.0'),
  factory_version: z.string().regex(/^\d+\.\d+\.\d+$/),
  status: z.literal('ready'),
  catalog_hash: z.string().regex(/^[a-f0-9]{64}$/),
  count: z.number().int().nonnegative(),
  items: z.array(z.object({
    id: z.string().min(1).max(96),
    entity_type: entityGroupSchema,
    origin: z.enum(['builtin', 'extension']),
    pack_id: safeIdSchema,
    pack_version: z.string().regex(/^\d+\.\d+\.\d+$/),
  }).passthrough()),
}).strict();

export interface CreativeCatalogPack {
  id: string;
  version: string;
  path?: string;
}

export interface CreativeCatalogEntity {
  id: string;
  entityType: z.infer<typeof entityGroupSchema>;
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

export interface CreativeCatalogService {
  read(projectSlug?: string): Promise<CreativeCatalogSnapshot>;
  resolveExplicit(packPaths: string[]): Promise<CreativeCatalogSnapshot>;
}

type CatalogExecutor = (args: string[]) => Promise<string>;

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string').slice(0, 100) : [];
}

function publicEntity(item: z.infer<typeof rawCatalogSchema>['items'][number]): CreativeCatalogEntity {
  const needsPersona = item.needs_persona === true;
  const rendererMode = ['hybrid', 'person', 'mockup', 'ugc', 'didactic'].includes(String(item.renderer_mode))
    ? item.renderer_mode as CreativeCatalogEntity['rendererMode']
    : undefined;
  const theme = ['dark', 'light', 'native'].includes(String(item.theme))
    ? item.theme as CreativeCatalogEntity['theme']
    : undefined;
  return {
    id: item.id,
    entityType: item.entity_type,
    label: typeof item.label === 'string' ? item.label.slice(0, 200) : item.id,
    origin: item.origin,
    packId: item.pack_id,
    packVersion: item.pack_version,
    ...(rendererMode ? { rendererMode } : {}),
    ...(theme ? { theme } : {}),
    formats: stringList(item.formats),
    requiredFields: stringList(item.required_fields),
    compatibleMechanisms: stringList(item.compatible_mechanisms),
    compatibleArchetypes: stringList(item.compatible_archetypes),
    internalVariants: stringList(item.internal_variants),
    ...(typeof item.gate_profile === 'string' ? { gateProfile: item.gate_profile } : {}),
    needsPersona,
    availability: needsPersona ? 'requires_authorization' : 'available',
    ...(needsPersona ? { blockedReason: 'Exige Persona Pack, foto com hash e consentimento verificável.' } : {}),
  };
}

function assertRelativePackPath(value: string): string {
  const normalized = value.replaceAll('\\', '/');
  if (normalized.startsWith('/') || /^[A-Za-z]:\//.test(normalized) || normalized.split('/').includes('..')) {
    throw new Error('Configuração de pack contém path fora do projeto.');
  }
  return normalized;
}

function sanitizedError(error: unknown, roots: string[]): Error {
  let message = error instanceof Error ? error.message : String(error);
  for (const root of roots.sort((left, right) => right.length - left.length)) {
    message = message.replaceAll(root, '[path]');
  }
  return new Error(message.slice(-2_000));
}

export function createCreativeCatalogService(options: {
  repoRoot: string;
  projectsRoot?: string;
  skillRoot?: string;
  pythonPath?: string;
  execute?: CatalogExecutor;
}): CreativeCatalogService {
  const repoRoot = resolve(options.repoRoot);
  const projectsRoot = resolve(options.projectsRoot ?? resolve(repoRoot, 'projetos'));
  const skillRoot = resolve(options.skillRoot ?? resolve(repoRoot, '.claude/skills/ads-creative-factory'));
  const script = resolve(skillRoot, 'scripts/catalog_cli.py');
  const execute: CatalogExecutor = options.execute ?? (async (args) => {
    const env = sanitizeCodexEnv(process.env);
    const result = await execFileAsync(options.pythonPath ?? 'python3', [script, '--json', ...args], {
      cwd: skillRoot,
      env,
      timeout: 20_000,
      maxBuffer: 2_000_000,
    });
    return result.stdout;
  });

  async function invoke(packRoots: string[], packs: CreativeCatalogPack[]): Promise<CreativeCatalogSnapshot> {
    try {
      const args = ['catalog', 'list'];
      for (const pack of packRoots) args.push('--pack', pack);
      const raw = rawCatalogSchema.parse(JSON.parse(await execute(args)));
      if (raw.count !== raw.items.length) throw new Error('Contagem do catálogo CLI diverge da lista retornada.');
      return {
        schemaVersion: '1.0.0',
        factoryVersion: raw.factory_version,
        catalogHash: raw.catalog_hash,
        packs,
        entities: raw.items.map(publicEntity),
      };
    } catch (error) {
      throw sanitizedError(error, [repoRoot, projectsRoot, skillRoot, ...packRoots]);
    }
  }

  return {
    async read(projectSlug) {
      if (!projectSlug) return invoke([], []);
      const slug = projectSlugSchema.parse(projectSlug);
      const projectRoot = resolve(projectsRoot, slug);
      const resolvedProjectsRoot = await realpath(projectsRoot).catch(() => projectsRoot);
      const resolvedProject = await realpath(projectRoot).catch(() => projectRoot);
      if (resolvedProject !== resolvedProjectsRoot && !resolvedProject.startsWith(`${resolvedProjectsRoot}${sep}`)) {
        throw new Error('Projeto fora da raiz autorizada.');
      }
      const configPath = resolve(projectRoot, 'creative-factory/installed-packs.json');
      const config = await readFile(configPath, 'utf8')
        .then((content) => installedPacksSchema.parse(JSON.parse(content)))
        .catch((error: unknown) => {
          if ((error as NodeJS.ErrnoException)?.code === 'ENOENT') {
            return { schema_version: '1.0.0' as const, packs: [] };
          }
          throw error;
        });
      const roots: string[] = [];
      const packs: CreativeCatalogPack[] = [];
      for (const pack of config.packs) {
        const configured = assertRelativePackPath(pack.path);
        const candidate = await realpath(resolve(projectRoot, configured));
        if (candidate !== resolvedProject && !candidate.startsWith(`${resolvedProject}${sep}`)) {
          throw new Error(`Pack ${pack.id} está fora do projeto.`);
        }
        roots.push(candidate);
        const resolvedRepoRoot = await realpath(repoRoot).catch(() => repoRoot);
        const repoPath = relative(resolvedRepoRoot, candidate).replaceAll('\\', '/');
        if (repoPath.startsWith('../')) throw new Error(`Pack ${pack.id} está fora do repositório.`);
        packs.push({ id: pack.id, version: pack.version, path: repoPath });
      }
      return invoke(roots, packs);
    },

    async resolveExplicit(packPaths) {
      const roots = await Promise.all(packPaths.map((packPath) => realpath(packPath)));
      return invoke(roots, []);
    },
  };
}
