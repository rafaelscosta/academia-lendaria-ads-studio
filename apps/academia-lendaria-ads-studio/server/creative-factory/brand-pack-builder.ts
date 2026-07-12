import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { z } from 'zod';
import { materializeConfinedBinaryArtifact } from '../artifact-fs-worker-client.js';

const execFileAsync = promisify(execFile);
const MAX_DESIGN_BYTES = 500_000;
const MAX_LOGO_BYTES = 4_000_000;
const PROJECT_SLUG = /^[a-z0-9][a-z0-9._-]{0,119}$/;
const MIME_EXTENSIONS = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
} as const;

export const brandPackLogoSchema = z.object({
  fileName: z.string().trim().min(1).max(180),
  mimeType: z.enum(['image/png', 'image/jpeg', 'image/webp']),
  base64: z.string().min(4).max(Math.ceil(MAX_LOGO_BYTES * 4 / 3) + 16),
}).strict();

export const brandPackBuildRequestSchema = z.object({
  projectId: z.string().min(1).max(200),
  designMarkdown: z.string().min(20).max(MAX_DESIGN_BYTES),
  displayName: z.string().trim().min(2).max(120).optional(),
  rightsNotice: z.string().trim().min(12).max(500),
  logo: brandPackLogoSchema.optional(),
}).strict();

export type BrandPackBuildRequest = z.infer<typeof brandPackBuildRequestSchema>;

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

export interface BrandPackPreview {
  summary: BrandPackSummary;
  previewHtml: string;
}

export interface BrandPackBuilderService {
  preview(input: BrandPackBuildRequest): Promise<BrandPackPreview>;
  save(input: BrandPackBuildRequest): Promise<BrandPackPreview>;
}

function sha256(content: Buffer): string {
  return createHash('sha256').update(content).digest('hex');
}

function decodeLogo(input: NonNullable<BrandPackBuildRequest['logo']>): { content: Buffer; fileName: string } {
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(input.base64) || input.base64.length % 4 !== 0) {
    throw new Error('Logo possui base64 inválido. Selecione o arquivo novamente.');
  }
  const content = Buffer.from(input.base64, 'base64');
  if (content.length < 12 || content.length > MAX_LOGO_BYTES) throw new Error('Logo deve ter entre 12 bytes e 4 MB.');
  const valid = input.mimeType === 'image/png'
    ? content.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
    : input.mimeType === 'image/jpeg'
      ? content.subarray(0, 3).toString('hex') === 'ffd8ff'
      : content.subarray(0, 4).toString('ascii') === 'RIFF' && content.subarray(8, 12).toString('ascii') === 'WEBP';
  if (!valid) throw new Error(`O conteúdo do logo não corresponde a ${input.mimeType}.`);
  return { content, fileName: `logo-upload${MIME_EXTENSIONS[input.mimeType]}` };
}

function sanitizeBuilderEnvironment(): NodeJS.ProcessEnv {
  const allowed = ['PATH', 'HOME', 'TMPDIR', 'LANG', 'LC_ALL', 'PYTHONPATH', 'VIRTUAL_ENV'];
  return Object.fromEntries(allowed.flatMap((key) => process.env[key] ? [[key, process.env[key]]] : []));
}

function parseSummary(stdout: string): BrandPackSummary {
  const line = stdout.trim().split('\n').at(-1);
  if (!line) throw new Error('Builder não devolveu o resumo JSON.');
  const raw = JSON.parse(line) as BrandPackSummary & { output?: string };
  if (raw.schemaVersion !== '1.0.0' || raw.status !== 'valid' || !raw.id || raw.redistributable !== false) {
    throw new Error('Builder devolveu um resumo incompatível.');
  }
  return Object.fromEntries(Object.entries(raw).filter(([key]) => key !== 'output')) as BrandPackSummary;
}

export function createBrandPackBuilderService(options: {
  repoRoot: string;
  projectsRoot: string;
  resolveProjectSlug: (projectId: string) => Promise<string | null>;
  pythonPath?: string;
}): BrandPackBuilderService {
  const script = resolve(options.repoRoot, '.claude/skills/ads-creative-factory/scripts/build_brand_pack.py');
  const pythonPath = options.pythonPath ?? 'python3';

  async function stage(inputValue: BrandPackBuildRequest): Promise<{ root: string; preview: BrandPackPreview }> {
    const input = brandPackBuildRequestSchema.parse(inputValue);
    const root = await mkdtemp(join(tmpdir(), 'brand-pack-builder-'));
    const designPath = join(root, 'DESIGN.md');
    const outputPath = join(root, 'brand-pack');
    await writeFile(designPath, input.designMarkdown, 'utf8');
    const args = [script, '--design', designPath, '--output', outputPath, '--rights-notice', input.rightsNotice, '--json'];
    if (input.displayName) args.push('--name', input.displayName);
    if (input.logo) {
      const logo = decodeLogo(input.logo);
      const logoPath = join(root, logo.fileName);
      await writeFile(logoPath, logo.content);
      args.push('--asset', `logo:${logoPath}`);
    }
    try {
      const { stdout } = await execFileAsync(pythonPath, args, {
        cwd: options.repoRoot,
        env: sanitizeBuilderEnvironment(),
        timeout: 20_000,
        maxBuffer: 512_000,
      });
      const summary = parseSummary(stdout);
      const previewHtml = await readFile(join(outputPath, 'preview.html'), 'utf8');
      return { root, preview: { summary, previewHtml } };
    } catch (error) {
      await rm(root, { recursive: true, force: true });
      const detail = error instanceof Error ? error.message : String(error);
      throw new Error(`Não foi possível criar o Brand Pack: ${detail.slice(-1_500)}`);
    }
  }

  async function projectSlug(projectId: string): Promise<string> {
    const slug = await options.resolveProjectSlug(projectId);
    if (!slug || !PROJECT_SLUG.test(slug)) throw new Error('Projeto não possui slug autoritativo e seguro para salvar o Brand Pack.');
    return slug;
  }

  return {
    async preview(input) {
      const staged = await stage(input);
      await rm(staged.root, { recursive: true, force: true });
      return staged.preview;
    },

    async save(input) {
      const parsed = brandPackBuildRequestSchema.parse(input);
      const slug = await projectSlug(parsed.projectId);
      const staged = await stage(parsed);
      const outputRoot = join(staged.root, 'brand-pack');
      try {
        const assetNames = await readdir(join(outputRoot, 'assets'));
        const relativeFiles = [
          ...assetNames.map((name) => `assets/${basename(name)}`),
          'preview.html',
          'build-report.json',
          'pack.json',
        ];
        // Manifest is written last: an interrupted save never becomes discoverable.
        for (const relativePath of relativeFiles) {
          const content = await readFile(join(outputRoot, relativePath));
          const result = await materializeConfinedBinaryArtifact({
            projectsRoot: options.projectsRoot,
            slug,
            relativePath: `brand-pack/${relativePath}`,
            content,
            hashAfter: sha256(content),
            onConflict: 'overwrite',
          });
          if (result.outcome === 'conflict') throw new Error(`Conflito ao salvar brand-pack/${relativePath}.`);
        }
        return {
          summary: { ...staged.preview.summary, projectPath: `projetos/${slug}/brand-pack` },
          previewHtml: staged.preview.previewHtml,
        };
      } finally {
        await rm(staged.root, { recursive: true, force: true });
      }
    },
  };
}
