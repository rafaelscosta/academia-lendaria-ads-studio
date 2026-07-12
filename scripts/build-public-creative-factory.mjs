#!/usr/bin/env node

/**
 * Build the reviewable, public candidate of Ads Creative Factory.
 *
 * This is deliberately a small dependency-free boundary. The source tree is
 * private; only PUBLIC_ALLOWLIST is eligible for the candidate artifact.
 * Brand packs, people, generated references, fonts and campaign examples are
 * never copied implicitly. A manifest entry is required for every copied file
 * and the generated artifact carries hashes and a HOLD verdict while rights
 * are pending.
 */

import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');
const SOURCE_ROOT = path.join(REPO_ROOT, '.claude', 'skills', 'ads-creative-factory');
const DEFAULT_MANIFEST = path.join(SOURCE_ROOT, 'data', 'source-manifest.json');
const DEFAULT_OUTPUT = path.join(REPO_ROOT, 'dist', 'ads-creative-factory');

// Exact paths are intentional. New files are not public until they are
// reviewed, classified and added to the manifest and this list.
export const PUBLIC_ALLOWLIST = Object.freeze([
  'LICENSE',
  'SKILL.md',
  'THIRD_PARTY_NOTICES.md',
  'requirements.txt',
  'data/archetypes.yaml',
  'data/hooks-library.yaml',
  'data/variation-axes.yaml',
  'fonts/InstrumentSerif-Italic.ttf',
  'fonts/InstrumentSerif-Regular.ttf',
  'fonts/InterTight.ttf',
  'fonts/JetBrainsMono.ttf',
  'licenses/OFL-1.1.txt',
  'schemas/brand-pack.v1.schema.json',
  'schemas/persona-pack.v1.schema.json',
  'scripts/alib.py',
  'scripts/anchors.py',
  'scripts/archetype_render.py',
  'scripts/build_brand_pack.py',
  'scripts/carousel.py',
  'scripts/carousel_copy_adapter.py',
  'scripts/collect_finals.py',
  'scripts/compose.py',
  'scripts/didactic.py',
  'scripts/doctor.py',
  'scripts/factory.py',
  'scripts/finish.py',
  'scripts/formats.py',
  'scripts/formats_hybrid.py',
  'scripts/gate.py',
  'scripts/generate.py',
  'scripts/pack_loader.py',
  'scripts/person.py',
  'scripts/prepare_assets.py',
  'scripts/refine.py',
  'scripts/review.py',
  'scripts/saturation.py',
  'scripts/typeset.py',
  'scripts/ugc.py',
  'scripts/variation.py',
]);

const SECRET_PATH = /(?:^|\/)(?:\.env(?:\..*)?|secrets?|credentials?|private|id_rsa|.*\.(?:pem|key|p12|pfx))$/i;
const PRIVATE_PATH = /(?:^|\/)(?:brand(?:-packs?)?|personas|assets\/brand|refs|campaigns?|academia(?:[-_ ]|$)|alan(?:[-_ ]|$)|fran(?:[-_ ]|$)|erica(?:[-_ ]|$)|rafael(?:[-_ ]|$)|bruno(?:[-_ ]|$))(?:\/|$)/i;
const SECRET_CONTENT = /(?:BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY|(?:OPENAI|CODEX|ANTHROPIC|AWS)_API_KEY\s*[:=]\s*["']?[A-Za-z0-9_\-]{12,}|(?:password|passwd|secret)\s*[:=]\s*["'][^"']{8,})/i;

function fail(message) {
  throw new Error(`public creative factory build blocked: ${message}`);
}

function normalizeRelative(value, label = 'path') {
  if (typeof value !== 'string' || !value || path.isAbsolute(value) || value.includes('\\')) {
    fail(`${label} must be a relative POSIX path`);
  }
  const normalized = path.posix.normalize(value);
  if (normalized === '.' || normalized === '..' || normalized.startsWith('../') || normalized.includes('/../')) {
    fail(`${label} escapes its root: ${value}`);
  }
  return normalized;
}

function manifestEntryMap(manifest) {
  const entries = Array.isArray(manifest.files) ? manifest.files : [];
  return new Map(entries.map((entry) => [normalizeRelative(entry.path, 'manifest file'), entry]));
}

function assertProvenance(entry, relative) {
  if (!entry) fail(`missing manifest entry for ${relative}`);
  if (!entry.origin || typeof entry.origin !== 'object' || !entry.origin.repository || !entry.origin.commit) {
    fail(`missing provenance for ${relative}`);
  }
  if (!entry.license || typeof entry.license !== 'object' || !entry.license.spdx || !entry.license.status) {
    fail(`missing license classification for ${relative}`);
  }
  if (!entry.redistribution || typeof entry.redistribution !== 'object' || !entry.redistribution.status) {
    fail(`missing redistribution status for ${relative}`);
  }
}

function publicOrigin(origin) {
  return {
    ...origin,
    repository: /academia[-_ ]lendaria/i.test(origin.repository)
      ? 'private-upstream'
      : origin.repository,
  };
}

async function assertSafeSource(sourcePath, relative) {
  if (SECRET_PATH.test(relative)) fail(`secret/private path is not eligible: ${relative}`);
  if (PRIVATE_PATH.test(relative)) fail(`private path is not eligible: ${relative}`);
  const stat = await fs.stat(sourcePath).catch(() => null);
  if (!stat?.isFile()) fail(`allow-listed source does not exist as a file: ${relative}`);
  const content = await fs.readFile(sourcePath);
  if (SECRET_CONTENT.test(content.toString('utf8'))) fail(`secret-like content detected in ${relative}`);
  return { stat, content };
}

async function sha256(content) {
  return createHash('sha256').update(content).digest('hex');
}

async function readManifest(manifestPath) {
  let raw;
  try {
    raw = await fs.readFile(manifestPath, 'utf8');
  } catch (error) {
    fail(`manifest cannot be read: ${manifestPath} (${error.message})`);
  }
  let manifest;
  try {
    manifest = JSON.parse(raw);
  } catch (error) {
    fail(`manifest is not valid JSON (${error.message})`);
  }
  if (manifest.schemaVersion !== '2.0.0') fail('manifest schemaVersion must be 2.0.0');
  if (!['blocked_pending_rights', 'released'].includes(manifest.publication?.status)) {
    fail('publication status must be blocked_pending_rights or released');
  }
  const declaredAllowList = Array.isArray(manifest.publicAllowList)
    ? manifest.publicAllowList.map((entry) => normalizeRelative(entry, 'manifest allow-list')).sort()
    : [];
  const implementationAllowList = [...PUBLIC_ALLOWLIST].sort();
  if (JSON.stringify(declaredAllowList) !== JSON.stringify(implementationAllowList)) {
    fail('manifest publicAllowList differs from the builder allow-list');
  }
  if (manifest.publication.status === 'released') {
    if ((manifest.publication.requiredApprovals ?? []).length > 0) {
      fail('released manifest cannot have required approvals');
    }
    const unresolved = (manifest.files ?? []).filter((entry) => entry.package === 'public').filter((entry) => (
      !['verified', 'approved', 'redistributable'].includes(entry.license?.status)
      || !['cleared', 'approved', 'redistributable'].includes(entry.redistribution?.status)
    ));
    if (unresolved.length > 0) fail(`released manifest has ${unresolved.length} unresolved public file(s)`);
  }
  return manifest;
}

async function listFiles(root, relative = '') {
  const directory = path.join(root, relative);
  const names = await fs.readdir(directory, { withFileTypes: true });
  const files = [];
  for (const name of names) {
    const child = path.posix.join(relative, name.name);
    if (name.isDirectory()) files.push(...await listFiles(root, child));
    else if (name.isFile()) files.push(child);
  }
  return files;
}

async function validatePrivatePack({ manifestEntries, repoRoot = REPO_ROOT }) {
  const privateRoot = path.join(repoRoot, 'brand-packs', 'academia-lendaria');
  const exists = await fs.stat(privateRoot).catch(() => null);
  if (!exists) return;
  for (const relative of await listFiles(privateRoot)) {
    const manifestPath = path.posix.join('brand-packs/academia-lendaria', relative);
    const entry = manifestEntries.get(manifestPath);
    if (!entry || entry.package !== 'private') fail(`private pack file lacks private manifest classification: ${manifestPath}`);
    assertProvenance(entry, manifestPath);
  }
}

export async function validatePublicBoundary({
  sourceRoot = SOURCE_ROOT,
  manifestPath = DEFAULT_MANIFEST,
} = {}) {
  const manifest = await readManifest(manifestPath);
  const entries = manifestEntryMap(manifest);
  await validatePrivatePack({ manifestEntries: entries });
  const files = [];
  for (const relative of PUBLIC_ALLOWLIST) {
    const normalized = normalizeRelative(relative, 'allow-list path');
    const sourcePath = path.join(sourceRoot, normalized);
    const { stat, content } = await assertSafeSource(sourcePath, normalized);
    const entry = entries.get(normalized);
    assertProvenance(entry, normalized);
    if (entry.package !== 'public') fail(`allow-list entry is not classified as public: ${normalized}`);
    files.push({
      path: normalized,
      package: 'public',
      kind: entry.kind,
      origin: publicOrigin(entry.origin),
      license: entry.license,
      redistribution: entry.redistribution,
      bytes: stat.size,
      sha256: await sha256(content),
    });
  }

  for (const entry of entries.values()) {
    const normalized = normalizeRelative(entry.path, 'manifest file');
    if (entry.package === 'public' && !PUBLIC_ALLOWLIST.includes(normalized)) {
      fail(`manifest marks a non-allow-listed file as public: ${normalized}`);
    }
  }
  return { manifest, files };
}

async function copyFile(sourceRoot, outputDir, entry) {
  const destination = path.join(outputDir, entry.path);
  await fs.mkdir(path.dirname(destination), { recursive: true });
  await fs.copyFile(path.join(sourceRoot, entry.path), destination);
}

export async function buildPublicCreativeFactory({
  sourceRoot = SOURCE_ROOT,
  manifestPath = DEFAULT_MANIFEST,
  outputDir = DEFAULT_OUTPUT,
} = {}) {
  const validated = await validatePublicBoundary({ sourceRoot, manifestPath });
  const output = path.resolve(outputDir);
  if (output === path.resolve(sourceRoot) || output.startsWith(`${path.resolve(sourceRoot)}${path.sep}`)) {
    fail('output must be outside the private source root');
  }
  await fs.rm(output, { recursive: true, force: true });
  await fs.mkdir(output, { recursive: true });
  for (const entry of validated.files) await copyFile(sourceRoot, output, entry);

  const generatedManifest = {
    schemaVersion: '2.0.0',
    artifact: 'ads-creative-factory',
    publication: {
      status: validated.manifest.publication.status,
      verdict: validated.manifest.publication.status === 'released' ? 'PASS' : 'HOLD',
      reason: validated.manifest.publication.status === 'released'
        ? 'All allow-listed files have verified licenses and redistribution clearance.'
        : 'Redistribution rights are pending; this artifact is for private evaluation only.',
    },
    allowList: [...PUBLIC_ALLOWLIST],
    files: validated.files,
  };
  await fs.writeFile(path.join(output, 'source-manifest.json'), `${JSON.stringify(generatedManifest, null, 2)}\n`);
  return { output, manifest: generatedManifest };
}

function parseArgs(argv) {
  const args = { outputDir: DEFAULT_OUTPUT, manifestPath: DEFAULT_MANIFEST, check: false };
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (value === '--check') args.check = true;
    else if (value === '--output') args.outputDir = argv[++index];
    else if (value === '--manifest') args.manifestPath = argv[++index];
    else if (value === '--help') {
      console.log('Usage: node scripts/build-public-creative-factory.mjs [--check] [--output DIR] [--manifest FILE]');
      return null;
    } else fail(`unknown argument: ${value}`);
  }
  return args;
}

if (path.resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  try {
    const args = parseArgs(process.argv.slice(2));
    if (!args) process.exit(0);
    if (args.check) {
      const result = await validatePublicBoundary({ manifestPath: args.manifestPath });
      console.log(`OK: ${result.files.length} allow-listed files have provenance; verdict=${result.manifest.publication.verdict}`);
    } else {
      const result = await buildPublicCreativeFactory(args);
      console.log(`OK: built ${result.manifest.files.length} files at ${result.output}; verdict=${result.manifest.publication.verdict}`);
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
