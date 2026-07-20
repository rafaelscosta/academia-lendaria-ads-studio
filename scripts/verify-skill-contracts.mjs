#!/usr/bin/env node
/**
 * Generic skill×artifact contract verifier (23.W6.4 / audit 7.6).
 *
 * Derives skills from `data/skill-catalog.json` (not a hardcoded list) and
 * checks primary-artifact globs from `data/skill-unlock-rules.json` against a
 * project directory supplied via `--project`.
 *
 * Usage:
 *   node scripts/verify-skill-contracts.mjs --project <slug|path> [options]
 *   node scripts/verify-skill-contracts.mjs --catalog-only
 *   node scripts/verify-skill-contracts.mjs --help
 *
 * Options:
 *   --project <slug|path>   Project under `projetos/<slug>` or absolute/relative path
 *   --catalog <path>        Catalog JSON (default: data/skill-catalog.json)
 *   --rules <path>          Unlock rules JSON (default: data/skill-unlock-rules.json)
 *   --skills <id,id>        Optional skill id filter (comma-separated)
 *   --catalog-only          Only validate catalog→SKILL.md + globs (no project files)
 *   --allow-missing         Report missing primary artifacts as warnings (exit 0 if structure OK)
 *   --json                  Emit machine-readable JSON summary on stdout (still prints lines)
 *   --help                  Show usage
 *
 * Exit codes:
 *   0 — all required checks passed
 *   1 — contract / artifact mismatch
 *   2 — usage, missing inputs, or unreadable config
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_CATALOG = join(ROOT, 'data/skill-catalog.json');
const DEFAULT_RULES = join(ROOT, 'data/skill-unlock-rules.json');
const PROJECTS_ROOT = join(ROOT, 'projetos');

export const EXIT_OK = 0;
export const EXIT_MISMATCH = 1;
export const EXIT_USAGE = 2;

/**
 * @param {string[]} argv
 */
export function parseArgs(argv = process.argv.slice(2)) {
  /** @type {{
   *  project: string | null,
   *  catalog: string,
   *  rules: string,
   *  skills: string[] | null,
   *  catalogOnly: boolean,
   *  allowMissing: boolean,
   *  json: boolean,
   *  help: boolean,
   * }} */
  const opts = {
    project: null,
    catalog: DEFAULT_CATALOG,
    rules: DEFAULT_RULES,
    skills: null,
    catalogOnly: false,
    allowMissing: false,
    json: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      opts.help = true;
      continue;
    }
    if (arg === '--catalog-only') {
      opts.catalogOnly = true;
      continue;
    }
    if (arg === '--allow-missing') {
      opts.allowMissing = true;
      continue;
    }
    if (arg === '--json') {
      opts.json = true;
      continue;
    }
    if (arg === '--project' || arg === '-p') {
      opts.project = argv[++i] ?? null;
      continue;
    }
    if (arg.startsWith('--project=')) {
      opts.project = arg.slice('--project='.length) || null;
      continue;
    }
    if (arg === '--catalog') {
      opts.catalog = resolve(argv[++i] ?? '');
      continue;
    }
    if (arg.startsWith('--catalog=')) {
      opts.catalog = resolve(arg.slice('--catalog='.length));
      continue;
    }
    if (arg === '--rules') {
      opts.rules = resolve(argv[++i] ?? '');
      continue;
    }
    if (arg.startsWith('--rules=')) {
      opts.rules = resolve(arg.slice('--rules='.length));
      continue;
    }
    if (arg === '--skills') {
      const raw = argv[++i] ?? '';
      opts.skills = raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      continue;
    }
    if (arg.startsWith('--skills=')) {
      opts.skills = arg
        .slice('--skills='.length)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      continue;
    }
    throw Object.assign(new Error(`Unknown argument: ${arg}`), { code: 'USAGE' });
  }

  return opts;
}

export function usageText() {
  return `Usage:
  node scripts/verify-skill-contracts.mjs --project <slug|path> [options]
  node scripts/verify-skill-contracts.mjs --catalog-only

Options:
  --project, -p <slug|path>  Project directory (projetos/<slug> or path)
  --catalog <path>           Skill catalog JSON (default: data/skill-catalog.json)
  --rules <path>             Unlock rules JSON (default: data/skill-unlock-rules.json)
  --skills <id,id>           Limit to these catalog skill ids
  --catalog-only             Validate catalog structure only (no project)
  --allow-missing            Missing project artifacts are warnings (exit 0 if structure OK)
  --json                     Include JSON summary after the line report
  --help                     Show this help

Exit codes: 0=ok, 1=mismatch, 2=usage/config error

Examples:
  node scripts/verify-skill-contracts.mjs --project academia-fit
  node scripts/verify-skill-contracts.mjs --project ./docs/stories/epic-23/evidence/23.W6.4-fixture-project --skills avatar-funil,offerbook
  node scripts/verify-skill-contracts.mjs --catalog-only
`;
}

/**
 * Resolve --project to an absolute directory.
 * Accepts absolute path, relative path, or slug under projetos/.
 * @param {string} projectArg
 * @param {{ root?: string, projectsRoot?: string }} [paths]
 */
export function resolveProjectPath(projectArg, paths = {}) {
  const root = paths.root ?? ROOT;
  const projectsRoot = paths.projectsRoot ?? PROJECTS_ROOT;
  if (!projectArg || !String(projectArg).trim()) {
    throw Object.assign(new Error('--project is required (slug or path)'), { code: 'USAGE' });
  }
  const raw = String(projectArg).trim();
  const candidates = [];
  if (isAbsolute(raw)) candidates.push(raw);
  else {
    candidates.push(resolve(process.cwd(), raw));
    candidates.push(resolve(root, raw));
    candidates.push(join(projectsRoot, raw));
  }
  for (const candidate of candidates) {
    if (existsSync(candidate) && statSync(candidate).isDirectory()) {
      return resolve(candidate);
    }
  }
  throw Object.assign(
    new Error(
      `Project directory not found for --project=${raw}. Tried: ${candidates.join(', ')}`,
    ),
    { code: 'USAGE' },
  );
}

/**
 * Segment-level * / ? match (no path separators inside a segment).
 * @param {string} value
 * @param {string} pattern
 */
function matchSegment(value, pattern) {
  if (value.includes('/') || pattern.includes('/')) return false;
  let previous = Array(pattern.length + 1).fill(false);
  previous[0] = true;
  for (let pi = 1; pi <= pattern.length; pi += 1) {
    if (pattern[pi - 1] === '*') previous[pi] = previous[pi - 1];
  }
  for (let vi = 1; vi <= value.length; vi += 1) {
    const current = Array(pattern.length + 1).fill(false);
    for (let pi = 1; pi <= pattern.length; pi += 1) {
      const token = pattern[pi - 1];
      if (token === '*') current[pi] = current[pi - 1] || previous[pi];
      else if (token === '?' || token === value[vi - 1]) current[pi] = previous[pi - 1];
    }
    previous = current;
  }
  return previous[pattern.length];
}

/**
 * Glob match for relative POSIX paths. Supports * / ? per segment and ** as a full segment.
 * @param {string} relativePath
 * @param {string} pattern
 */
export function matchesArtifactGlob(relativePath, pattern) {
  if (!relativePath || !pattern) return false;
  if (relativePath.includes('\\') || pattern.includes('\\')) return false;
  if (relativePath.startsWith('/') || pattern.startsWith('/')) return false;
  if (relativePath.split('/').some((part) => part === '' || part === '.' || part === '..')) return false;
  if (pattern.split('/').some((part) => part === '' || part === '.' || part === '..')) return false;
  if (pattern.split('/').some((part) => part !== '**' && part.includes('**'))) return false;

  const valueSegments = relativePath.split('/');
  const patternSegments = pattern.split('/');
  const memo = new Map();
  const matches = (valueIndex, patternIndex) => {
    const key = `${valueIndex}:${patternIndex}`;
    if (memo.has(key)) return memo.get(key);
    let result;
    if (patternIndex === patternSegments.length) result = valueIndex === valueSegments.length;
    else if (patternSegments[patternIndex] === '**') {
      result =
        matches(valueIndex, patternIndex + 1) ||
        (valueIndex < valueSegments.length && matches(valueIndex + 1, patternIndex));
    } else {
      result =
        valueIndex < valueSegments.length &&
        matchSegment(valueSegments[valueIndex], patternSegments[patternIndex]) &&
        matches(valueIndex + 1, patternIndex + 1);
    }
    memo.set(key, result);
    return result;
  };
  return matches(0, 0);
}

/**
 * List relative POSIX file paths under a directory (non-hidden by default).
 * @param {string} absDir
 * @param {{ maxFiles?: number }} [opts]
 */
export function listProjectFiles(absDir, opts = {}) {
  const maxFiles = opts.maxFiles ?? 50_000;
  /** @type {string[]} */
  const files = [];
  const walk = (dir, prefix = '') => {
    if (files.length >= maxFiles) return;
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (files.length >= maxFiles) return;
      if (entry.name === '.git' || entry.name === 'node_modules' || entry.name === '.DS_Store') continue;
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      const abs = join(dir, entry.name);
      if (entry.isDirectory()) walk(abs, rel);
      else if (entry.isFile()) files.push(rel.split(sep).join('/'));
    }
  };
  walk(absDir);
  return files;
}

/**
 * @param {string[]} files
 * @param {string} pattern
 */
export function findMatchingFiles(files, pattern) {
  return files.filter((file) => matchesArtifactGlob(file, pattern));
}

/**
 * Load catalog + rules and build per-skill contracts.
 * @param {{ catalogPath: string, rulesPath: string, skillFilter?: string[] | null }} input
 */
export function loadSkillContracts(input) {
  if (!existsSync(input.catalogPath)) {
    throw Object.assign(new Error(`Catalog not found: ${input.catalogPath}`), { code: 'USAGE' });
  }
  if (!existsSync(input.rulesPath)) {
    throw Object.assign(new Error(`Rules not found: ${input.rulesPath}`), { code: 'USAGE' });
  }

  const catalog = JSON.parse(readFileSync(input.catalogPath, 'utf8'));
  const rules = JSON.parse(readFileSync(input.rulesPath, 'utf8'));

  if (!Array.isArray(catalog.skills)) {
    throw Object.assign(new Error('catalog.skills must be an array'), { code: 'USAGE' });
  }
  if (!rules.artifactGlobs || typeof rules.artifactGlobs !== 'object') {
    throw Object.assign(new Error('rules.artifactGlobs must be an object'), { code: 'USAGE' });
  }

  const filter = input.skillFilter?.length ? new Set(input.skillFilter) : null;
  if (filter) {
    for (const id of filter) {
      if (!catalog.skills.some((skill) => skill.id === id)) {
        throw Object.assign(new Error(`Unknown skill id in --skills: ${id}`), { code: 'USAGE' });
      }
    }
  }

  const canonicalRoot = catalog.canonicalSkillRoot || '.claude/skills';

  /** @type {Array<{
   *  id: string,
   *  skillPath: string,
   *  skillMdAbs: string,
   *  primaryArtifacts: string[],
   *  outputs: string[],
   *  patternsByType: Record<string, string[]>,
   *  allPatterns: string[],
   * }>} */
  const contracts = [];

  for (const skill of catalog.skills) {
    if (!skill?.id) continue;
    if (filter && !filter.has(skill.id)) continue;

    const primaryArtifacts = Array.isArray(skill.primaryArtifacts) ? [...skill.primaryArtifacts] : [];
    const outputs = Array.isArray(skill.outputs)
      ? skill.outputs.filter((o) => typeof o === 'string' && !o.startsWith('('))
      : [];

    /** @type {Record<string, string[]>} */
    const patternsByType = {};
    for (const type of primaryArtifacts) {
      const patterns = rules.artifactGlobs[type];
      patternsByType[type] = Array.isArray(patterns) ? [...patterns] : [];
    }

    const allPatterns = [
      ...new Set([
        ...Object.values(patternsByType).flat(),
        // Catalog outputs that look like concrete file patterns (not prose).
        ...outputs.filter((o) => !o.includes(' ') && o !== '(leitura — sem arquivo novo)'),
      ]),
    ];

    const skillPath =
      typeof skill.skillPath === 'string' && skill.skillPath.length > 0
        ? skill.skillPath
        : `${canonicalRoot}/${skill.id}/SKILL.md`;

    contracts.push({
      id: skill.id,
      skillPath,
      skillMdAbs: resolve(ROOT, skillPath),
      primaryArtifacts,
      outputs,
      patternsByType,
      allPatterns,
    });
  }

  return { catalog, rules, contracts, catalogPath: input.catalogPath, rulesPath: input.rulesPath };
}

/**
 * @typedef {{ ok: boolean, message: string, level: 'pass' | 'fail' | 'warn' | 'skip', skillId?: string }} CheckResult
 */

/**
 * Run verification.
 * @param {{
 *  contracts: ReturnType<typeof loadSkillContracts>['contracts'],
 *  projectPath?: string | null,
 *  catalogOnly?: boolean,
 *  allowMissing?: boolean,
 *  root?: string,
 * }} options
 */
export function verifySkillContracts(options) {
  const root = options.root ?? ROOT;
  const catalogOnly = Boolean(options.catalogOnly);
  const allowMissing = Boolean(options.allowMissing);
  /** @type {CheckResult[]} */
  const checks = [];

  const log = (ok, message, level, skillId) => {
    checks.push({
      ok,
      message,
      level: level ?? (ok ? 'pass' : 'fail'),
      skillId,
    });
  };

  // Guard: must not hardcode a single demo project.
  // (Behavioral: project comes only from options.projectPath / CLI.)

  for (const contract of options.contracts) {
    const skillMdExists = existsSync(contract.skillMdAbs);
    log(skillMdExists, `SKILL.md ${contract.id} (${relative(root, contract.skillMdAbs) || contract.skillPath})`, skillMdExists ? 'pass' : 'fail', contract.id);

    for (const type of contract.primaryArtifacts) {
      const patterns = contract.patternsByType[type] ?? [];
      if (patterns.length === 0) {
        log(false, `[${contract.id}] primaryArtifact "${type}" has no artifactGlobs patterns`, 'fail', contract.id);
      } else {
        log(true, `[${contract.id}] primaryArtifact "${type}" → ${patterns.length} glob(s)`, 'pass', contract.id);
      }
    }

    if (catalogOnly || !options.projectPath) continue;

    // Utility skills with no primary artifacts: nothing to find in project.
    if (contract.primaryArtifacts.length === 0) {
      log(true, `[${contract.id}] no primary artifacts (catalog-only structural check)`, 'skip', contract.id);
      continue;
    }

    const projectFiles = listProjectFiles(options.projectPath);
    for (const type of contract.primaryArtifacts) {
      const patterns = contract.patternsByType[type] ?? [];
      if (patterns.length === 0) continue;
      /** @type {string[]} */
      const hits = [];
      for (const pattern of patterns) {
        hits.push(...findMatchingFiles(projectFiles, pattern));
      }
      const uniqueHits = [...new Set(hits)];
      if (uniqueHits.length > 0) {
        log(
          true,
          `[${contract.id}] artifact "${type}" present (${uniqueHits.slice(0, 3).join(', ')}${uniqueHits.length > 3 ? `, +${uniqueHits.length - 3}` : ''})`,
          'pass',
          contract.id,
        );
      } else if (allowMissing) {
        log(
          true,
          `[${contract.id}] artifact "${type}" missing (allowed) — globs: ${patterns.join(' | ')}`,
          'warn',
          contract.id,
        );
      } else {
        log(
          false,
          `[${contract.id}] artifact "${type}" missing — expected one of: ${patterns.join(' | ')}`,
          'fail',
          contract.id,
        );
      }
    }
  }

  const failed = checks.filter((c) => !c.ok).length;
  const warnings = checks.filter((c) => c.level === 'warn').length;
  return {
    checks,
    failed,
    warnings,
    ok: failed === 0,
    projectPath: options.projectPath ?? null,
    catalogOnly,
    allowMissing,
    skillCount: options.contracts.length,
  };
}

/**
 * @param {ReturnType<typeof verifySkillContracts>} result
 * @param {{ json?: boolean }} [opts]
 */
export function formatReport(result, opts = {}) {
  const lines = [];
  for (const check of result.checks) {
    const mark = check.level === 'pass' ? '✓' : check.level === 'warn' ? '⚠' : check.level === 'skip' ? '·' : '✗';
    lines.push(`${mark} ${check.message}`);
  }
  if (result.ok) {
    lines.push(
      `\nOK: ${result.skillCount} skill(s) from catalog` +
        (result.catalogOnly ? ' (catalog-only)' : ` × project ${result.projectPath ?? ''}`) +
        (result.warnings ? ` · ${result.warnings} warning(s)` : ''),
    );
  } else {
    lines.push(`\nFALHOU: ${result.failed} mismatch(es) across ${result.skillCount} skill(s)`);
  }
  if (opts.json) {
    lines.push(JSON.stringify({
      ok: result.ok,
      failed: result.failed,
      warnings: result.warnings,
      skillCount: result.skillCount,
      projectPath: result.projectPath,
      catalogOnly: result.catalogOnly,
      checks: result.checks,
    }, null, 2));
  }
  return lines.join('\n');
}

/**
 * Programmatic entry used by CLI and tests.
 * @param {string[]} argv
 * @param {{ root?: string, stdout?: (s: string) => void, stderr?: (s: string) => void }} [io]
 */
export function run(argv = process.argv.slice(2), io = {}) {
  const out = io.stdout ?? ((s) => console.log(s));
  const err = io.stderr ?? ((s) => console.error(s));
  const root = io.root ?? ROOT;

  let opts;
  try {
    opts = parseArgs(argv);
  } catch (error) {
    err(String(error?.message || error));
    err(usageText());
    return EXIT_USAGE;
  }

  if (opts.help) {
    out(usageText());
    return EXIT_OK;
  }

  if (!opts.catalogOnly && !opts.project) {
    err('Error: --project is required unless --catalog-only is set.\n');
    err(usageText());
    return EXIT_USAGE;
  }

  // Fail closed: project is required from CLI (or --catalog-only). No default slug.

  let projectPath = null;
  try {
    if (opts.project) {
      projectPath = resolveProjectPath(opts.project, {
        root,
        projectsRoot: join(root, 'projetos'),
      });
    }
    const { contracts } = loadSkillContracts({
      catalogPath: opts.catalog.startsWith('/') ? opts.catalog : resolve(root, opts.catalog),
      rulesPath: opts.rules.startsWith('/') ? opts.rules : resolve(root, opts.rules),
      skillFilter: opts.skills,
    });

    // Re-bind skillMdAbs under custom root for tests.
    const bound = contracts.map((c) => ({
      ...c,
      skillMdAbs: resolve(root, c.skillPath),
    }));

    const result = verifySkillContracts({
      contracts: bound,
      projectPath,
      catalogOnly: opts.catalogOnly || !projectPath,
      allowMissing: opts.allowMissing,
      root,
    });

    out(formatReport(result, { json: opts.json }));
    return result.ok ? EXIT_OK : EXIT_MISMATCH;
  } catch (error) {
    const code = error?.code === 'USAGE' ? EXIT_USAGE : EXIT_USAGE;
    err(String(error?.message || error));
    return code;
  }
}

function isMain() {
  const entry = process.argv[1] ? resolve(process.argv[1]) : '';
  return entry === fileURLToPath(import.meta.url);
}

if (isMain()) {
  process.exit(run(process.argv.slice(2)));
}
