#!/usr/bin/env node

/**
 * Reproducible publication gate for the public Creative Factory candidate.
 *
 * The gate is intentionally independent from the application runtime: it
 * builds clean candidates, runs the synthetic CLI/panel lane, scans the
 * resulting bytes and emits one machine-readable verdict. It never publishes
 * or changes a source pack.
 */

import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { buildPublicCreativeFactory, validatePublicBoundary } from './build-public-creative-factory.mjs';

const execFileAsync = promisify(execFile);
const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');
const SOURCE_ROOT = path.join(REPO_ROOT, '.claude', 'skills', 'ads-creative-factory');
const MANIFEST_PATH = path.join(SOURCE_ROOT, 'data', 'source-manifest.json');
const OUTPUT_DIR = path.join(REPO_ROOT, 'dist', 'ads-creative-factory');
const E2E_SCRIPT = path.join(REPO_ROOT, 'apps', 'academia-lendaria-ads-studio', 'e2e', 'epic-12-agnostic-factory.mjs');
const FIXED_DATE = '2026-07-12T00:00:00.000Z';

const PRIVATE_TERMS = Object.freeze([
  'academia lendaria',
  'academia-lendaria',
  'alan nicolas',
  'alan-nicolas',
  'fran martins',
  'fran-martins',
  'erica souza',
  'erica-souza',
  'rafael costa',
  'rafael-costa',
  'bruno gentil',
  'bruno-gentil',
  'brand-packs/academia',
  'assets/brand/',
  'personas/alan-nicolas',
  'personas/fran-martins',
  'personas/erica-souza',
  'personas/rafael-costa',
  'personas/bruno-gentil',
  'refs/anchor-',
]);
const ABSOLUTE_PATH = /(?:\/Users\/|\/private\/var\/|\/tmp\/|(?:^|[\s\"'(])[A-Za-z]:[\\/])/i;
const TEXT_EXTENSIONS = new Set(['.md', '.txt', '.json', '.yaml', '.yml', '.py', '.js', '.mjs', '.ts', '.tsx', '.css', '.html']);
const TEXT_FILENAMES = new Set(['LICENSE', 'NOTICE', 'COPYING']);
const SECRET_PATTERNS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/i,
  /(?:OPENAI|CODEX|ANTHROPIC|AWS)_API_KEY\s*[:=]\s*["']?[A-Za-z0-9_\-]{12,}/i,
  /(?:password|passwd|secret|token)\s*[:=]\s*["'][^"']{8,}/i,
  /(?:sk-[A-Za-z0-9_-]{16,}|sb_(?:secret|publishable)_[A-Za-z0-9_-]{16,})/i,
  /eyJ[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/i,
];

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

function relativeToRepo(value) {
  return path.relative(REPO_ROOT, value).split(path.sep).join('/');
}

function redact(value) {
  return String(value ?? '')
    .replaceAll(REPO_ROOT, '[repo]')
    .replaceAll(process.env.HOME ?? '/Users/unknown', '[home]')
    .replace(/(?:\/Users\/|\/private\/var\/|\/tmp\/)[^\s)]+/g, '[path]');
}

async function listFiles(root, relative = '') {
  const directory = path.join(root, relative);
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const child = path.posix.join(relative, entry.name);
    if (entry.isDirectory()) files.push(...await listFiles(root, child));
    else if (entry.isFile()) files.push(child);
  }
  return files.sort();
}

async function inventory(root, { excludeEvidence = true } = {}) {
  const result = [];
  for (const relative of await listFiles(root)) {
    if (excludeEvidence && (relative === 'release-verdict.json' || relative.startsWith('evidence/'))) continue;
    const content = await fs.readFile(path.join(root, relative));
    result.push({ path: relative, bytes: content.length, sha256: sha256(content) });
  }
  return result;
}

function compareInventories(first, second) {
  return JSON.stringify(first) === JSON.stringify(second);
}

function hasExif(content, relative) {
  const lower = content.toString('latin1').toLowerCase();
  if (lower.includes('exif\u0000\u0000')) return `EXIF marker in ${relative}`;
  if (content.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) {
    let offset = 8;
    while (offset + 12 <= content.length) {
      const size = content.readUInt32BE(offset);
      const type = content.subarray(offset + 4, offset + 8).toString('ascii');
      if (type === 'eXIf') return `PNG eXIf chunk in ${relative}`;
      offset += 12 + size;
      if (type === 'IEND') break;
    }
  }
  return null;
}

export async function scanArtifact(root, { excludeEvidence = true } = {}) {
  const findings = { leaks: [], secrets: [], absolutePaths: [], exif: [] };
  for (const relative of await listFiles(root)) {
    if (excludeEvidence && (relative === 'release-verdict.json' || relative.startsWith('evidence/'))) continue;
    const content = await fs.readFile(path.join(root, relative));
    const isText = TEXT_EXTENSIONS.has(path.extname(relative).toLowerCase()) || TEXT_FILENAMES.has(path.basename(relative));
    const decoded = isText ? content.toString('utf8') : '';
    const text = relative === 'LICENSE'
      ? decoded.toLowerCase().replace('copyright (c) 2026 rafael costa', '')
      : decoded.toLowerCase();
    for (const term of PRIVATE_TERMS) if (text.includes(term)) findings.leaks.push({ path: relative, term });
    if (ABSOLUTE_PATH.test(decoded)) findings.absolutePaths.push(relative);
    for (const pattern of SECRET_PATTERNS) if (pattern.test(decoded)) findings.secrets.push(relative);
    const exif = hasExif(content, relative);
    if (exif) findings.exif.push(exif);
  }
  return findings;
}

async function runCodexStatus() {
  const env = { ...process.env };
  delete env.OPENAI_API_KEY;
  delete env.CODEX_API_KEY;
  try {
    const result = await execFileAsync('codex', ['login', 'status'], { cwd: REPO_ROOT, env, maxBuffer: 32_000 });
    return { status: 'ready', output: redact(`${result.stdout}\n${result.stderr}`).trim() };
  } catch (error) {
    return { status: 'blocked', output: redact(error instanceof Error ? error.message : error) };
  }
}

async function runE2E(evidenceDir) {
  const env = { ...process.env, E2E_EVIDENCE_DIR: evidenceDir };
  delete env.OPENAI_API_KEY;
  delete env.CODEX_API_KEY;
  try {
    const result = await execFileAsync('node', [E2E_SCRIPT], { cwd: REPO_ROOT, env, maxBuffer: 2_000_000 });
    await fs.writeFile(path.join(evidenceDir, 'e2e-command.log'), redact(`${result.stdout}\n${result.stderr}`));
    return { status: 'passed', output: redact(result.stdout).trim() };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    await fs.writeFile(path.join(evidenceDir, 'e2e-command.log'), redact(detail));
    return { status: 'failed', output: redact(detail) };
  }
}

async function runPublicRuntimeSmoke(tempRoot) {
  const pack = path.join(SOURCE_ROOT, 'fixtures', 'packs', 'brand-alpha');
  const output = path.join(tempRoot, 'public-runtime-smoke.png');
  const background = path.join(tempRoot, 'public-runtime-background.png');
  const scripts = path.join(OUTPUT_DIR, 'scripts');
  const code = [
    'import os, sys',
    'from pathlib import Path',
    'from PIL import Image',
    `sys.path.insert(0, ${JSON.stringify(scripts)})`,
    `os.environ['ACF_BRAND_PACK'] = ${JSON.stringify(pack)}`,
    `os.environ['ACF_OUT_DIR'] = ${JSON.stringify(tempRoot)}`,
    'import alib, pack_loader, typeset',
    'brand = alib.load_brand()',
    `bg = Path(${JSON.stringify(background)})`,
    `out = Path(${JSON.stringify(output)})`,
    "Image.new('RGB', (1080, 1350), alib.hex_to_rgb(brand['palette']['background'])).save(bg)",
    "typeset.render_creative(str(bg), {'eyebrow':'SYNTHETIC', 'headline':'A clear next step', 'emphasis_word':'clear', 'sub':'Runtime package smoke test.', 'cta':'Review'}, str(out), H=1350, brand=brand)",
    "assert out.is_file() and out.stat().st_size > 0",
    "print(f\"{brand['id']} {out.stat().st_size}\")",
  ].join('; ');
  const env = { ...process.env, PYTHONDONTWRITEBYTECODE: '1' };
  delete env.OPENAI_API_KEY;
  delete env.CODEX_API_KEY;
  const result = await execFileAsync('python3', ['-c', code], { cwd: OUTPUT_DIR, env, maxBuffer: 128_000 });
  const content = await fs.readFile(output);
  return { status: 'passed', output: redact(result.stdout).trim(), bytes: content.length, sha256: sha256(content) };
}

async function checkPrivateRuntime() {
  const privateRoot = path.join(REPO_ROOT, 'brand-packs', 'academia-lendaria');
  const required = ['brand.yaml', 'personas.yaml'];
  const checks = await Promise.all(required.map(async (file) => {
    const fullPath = path.join(privateRoot, file);
    const stat = await fs.stat(fullPath).catch(() => null);
    return { file, present: Boolean(stat?.isFile()), bytes: stat?.size ?? 0 };
  }));
  return { present: checks.every((check) => check.present), files: checks };
}

function rightsResult(manifest) {
  const blockers = (manifest.files ?? []).filter((entry) => entry.package === 'public').filter((entry) => {
    const redistribution = entry.redistribution?.status;
    const license = entry.license?.status;
    return !['cleared', 'approved', 'redistributable'].includes(redistribution)
      || !['verified', 'approved', 'redistributable'].includes(license);
  }).map((entry) => ({ path: entry.path, redistribution: entry.redistribution?.status ?? 'missing', license: entry.license?.status ?? 'missing' }));
  return {
    status: blockers.length === 0 && manifest.publication?.status === 'released' ? 'cleared' : 'pending',
    blockers,
  };
}

async function main() {
  const evidenceDir = path.join(OUTPUT_DIR, 'evidence');
  const tempRoot = await fs.mkdtemp(path.join('/tmp', 'acf-publication-gate-'));
  const firstOutput = path.join(tempRoot, 'first');
  const secondOutput = path.join(tempRoot, 'second');
  const checks = {};
  let finalManifest;
  let scan = { leaks: [], secrets: [], absolutePaths: [], exif: [] };
  let e2e = { status: 'not-run', output: '' };
  try {
    await fs.rm(OUTPUT_DIR, { recursive: true, force: true });
    const boundary = await validatePublicBoundary({ sourceRoot: SOURCE_ROOT, manifestPath: MANIFEST_PATH });
    checks.allowList = { status: 'passed', files: boundary.files.length };

    await fs.rm(firstOutput, { recursive: true, force: true });
    await fs.rm(secondOutput, { recursive: true, force: true });
    await buildPublicCreativeFactory({ outputDir: firstOutput });
    await buildPublicCreativeFactory({ outputDir: secondOutput });
    const firstInventory = await inventory(firstOutput);
    const secondInventory = await inventory(secondOutput);
    checks.deterministicBuild = { status: compareInventories(firstInventory, secondInventory) ? 'passed' : 'failed', files: firstInventory.length, inventorySha256: sha256(JSON.stringify(firstInventory)) };
    if (checks.deterministicBuild.status === 'failed') throw new Error('duas execuções limpas produziram inventários diferentes');

    const final = await buildPublicCreativeFactory({ outputDir: OUTPUT_DIR });
    finalManifest = final.manifest;
    checks.publicArtifact = { status: 'passed', files: finalManifest.files.length, output: relativeToRepo(OUTPUT_DIR) };
    checks.publicRuntime = await runPublicRuntimeSmoke(tempRoot);
    checks.privateRuntime = await checkPrivateRuntime();
    checks.privateRuntime.status = checks.privateRuntime.present ? 'passed' : 'failed';

    await fs.mkdir(evidenceDir, { recursive: true });
    const codex = await runCodexStatus();
    checks.codexCli = codex;
    await fs.writeFile(path.join(evidenceDir, 'codex-status.log'), `${codex.status}\n${codex.output}\n`);
    e2e = await runE2E(evidenceDir);
    checks.e2e = e2e;
    scan = await scanArtifact(OUTPUT_DIR, { excludeEvidence: false });
    checks.scans = {
      status: Object.values(scan).every((items) => items.length === 0) ? 'passed' : 'failed',
      leak: scan.leaks.length === 0 ? 'passed' : 'failed',
      secret: scan.secrets.length === 0 ? 'passed' : 'failed',
      absolutePath: scan.absolutePaths.length === 0 ? 'passed' : 'failed',
      exif: scan.exif.length === 0 ? 'passed' : 'failed',
      findings: scan,
    };
    const finalInventory = await inventory(OUTPUT_DIR);
    checks.finalInventory = {
      status: compareInventories(firstInventory, finalInventory) ? 'passed' : 'failed',
      files: finalInventory.length,
      inventorySha256: sha256(JSON.stringify(finalInventory)),
    };
    checks.rights = rightsResult(finalManifest);
  } catch (error) {
    checks.technicalError = redact(error instanceof Error ? error.message : error);
  } finally {
    const technicalFailure = Boolean(checks.technicalError)
      || checks.privateRuntime?.status === 'failed'
      || checks.e2e?.status === 'failed'
      || checks.scans?.status === 'failed'
      || checks.publicRuntime?.status === 'failed'
      || checks.finalInventory?.status === 'failed'
      || checks.codexCli?.status === 'blocked';
    const rights = checks.rights ?? { status: 'pending', blockers: [{ path: 'manifest', reason: 'rights scan did not complete' }] };
    const verdict = technicalFailure ? 'FAIL_TECHNICAL' : rights.status === 'pending' ? 'HOLD_RIGHTS' : 'PASS';
    const report = {
      schemaVersion: '1.0.0',
      generatedAt: FIXED_DATE,
      artifact: 'ads-creative-factory',
      verdict,
      publication: 'manual-only; no publication action was attempted',
      checks,
      rights,
      releaseInventory: finalManifest?.files ?? [],
      evidence: {
        root: relativeToRepo(evidenceDir),
        e2e: `${relativeToRepo(evidenceDir)}/e2e.json`,
        screenshots: finalManifest ? 'evidence/{brand-alpha,brand-beta}-{desktop,mobile}.png' : null,
      },
    };
    await fs.mkdir(evidenceDir, { recursive: true });
    await fs.writeFile(path.join(OUTPUT_DIR, 'release-verdict.json'), `${JSON.stringify(report, null, 2)}\n`);
    await fs.rm(tempRoot, { recursive: true, force: true });
    console.log(JSON.stringify({ verdict, artifact: relativeToRepo(OUTPUT_DIR), checks: Object.fromEntries(Object.entries(checks).map(([key, value]) => [key, value.status ?? value])) }, null, 2));
    if (verdict === 'FAIL_TECHNICAL') process.exitCode = 1;
  }
}

if (path.resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) await main();
