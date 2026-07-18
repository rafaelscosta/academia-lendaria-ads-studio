/**
 * Release secret guard — Epic 23 / Story 23.W2.5 (finding 9.1).
 *
 * Fail-closed scanner for distribution artifacts and tracked trees:
 * - any `.env` / `.env.*` (except pure placeholders in `.env.example`) that
 *   carries secret-like values fails the pack;
 * - APIFY / OpenAI / Meta-style tokens outside known placeholders fail.
 *
 * No real tokens are logged; values are redacted in findings.
 */

import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';

/** Paths that must never ship in a release/tarball (basename or relative path). */
export const FORBIDDEN_ENV_BASENAMES = Object.freeze([
  '.env',
  '.env.local',
  '.env.development',
  '.env.production',
  '.env.staging',
  '.env.test',
]);

/** Placeholders accepted in docs / .env.example (never real credentials). */
export const PLACEHOLDER_VALUE = /^(?:|x+|X+|your[_-]?token|changeme|replace[_-]?me|cole[_-]?o[_-]?seu[_-]?aqui|apify_api_x+|apify_api_\.+\.*|\.+\.*|<[^>]+>|\$\{[^}]+\}|TODO|FIXME|example|dummy|fake|test)$/i;

const ENV_PATH = /(?:^|\/)\.env(?:\.|$)/i;
const ENV_EXAMPLE_PATH = /(?:^|\/)\.env\.example$/i;

/** Non-placeholder secret-like content. */
export const SECRET_LINE_PATTERNS = Object.freeze([
  {
    id: 'apify-token',
    // real-looking Apify token: apify_api_ + >=16 non-placeholder chars
    re: /(?:^|\s)(?:APIFY_API_TOKEN|APIFY_API_KEY)\s*[=:]\s*["']?(apify_api_[A-Za-z0-9]{16,})["']?/im,
  },
  {
    id: 'apify-bare',
    re: /(?:^|["'\s=])apify_api_[A-Za-z0-9]{20,}(?:["'\s]|$)/im,
  },
  {
    id: 'openai-sk',
    re: /(?:^|["'\s=])sk-[A-Za-z0-9_-]{16,}/im,
  },
  {
    id: 'supabase-service',
    re: /(?:SUPABASE_SERVICE_ROLE_KEY|SERVICE_ROLE_KEY)\s*[=:]\s*["']?[A-Za-z0-9._-]{20,}/im,
  },
  {
    id: 'meta-token',
    re: /(?:META_ACCESS_TOKEN|META_SYSTEM_USER_TOKEN)\s*[=:]\s*["']?[A-Za-z0-9]{20,}/im,
  },
  {
    id: 'private-key',
    re: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/im,
  },
  {
    id: 'generic-secret-assignment',
    re: /(?:password|passwd|secret|token|api[_-]?key)\s*[=:]\s*["'][^"']{12,}["']/im,
  },
]);

function normalizeRelative(value) {
  return String(value).split(path.sep).join('/');
}

function basenameOf(relativePath) {
  const parts = normalizeRelative(relativePath).split('/');
  return parts[parts.length - 1] ?? relativePath;
}

function redactSecrets(text) {
  return String(text)
    .replace(/apify_api_[A-Za-z0-9]{8,}/gi, 'apify_api_[REDACTED]')
    .replace(/sk-[A-Za-z0-9_-]{8,}/g, 'sk-[REDACTED]')
    .replace(/(=)(["']?)[^"'#\n]{8,}/g, '$1$2[REDACTED]');
}

function isPlaceholderAssignment(line) {
  const match = line.match(/^[A-Za-z_][A-Za-z0-9_]*\s*[=:]\s*(.*)$/);
  if (!match) return false;
  const raw = match[1].trim().replace(/^["']|["']$/g, '');
  if (!raw) return true;
  if (PLACEHOLDER_VALUE.test(raw)) return true;
  // explicit x-fill after apify_api_
  if (/^apify_api_x+$/i.test(raw)) return true;
  if (/^apify_api_\.+$/i.test(raw)) return true;
  if (/^apify_api_COLE/i.test(raw)) return true;
  return false;
}

function lineLooksSecret(line) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) return null;
  if (isPlaceholderAssignment(trimmed)) return null;
  for (const pattern of SECRET_LINE_PATTERNS) {
    if (pattern.re.test(trimmed)) return pattern.id;
  }
  return null;
}

/**
 * Classify a single file relative path + content.
 * @returns {{ ok: true } | { ok: false, reason: string, rule: string }}
 */
export function classifyEnvFile(relativePath, content) {
  const rel = normalizeRelative(relativePath);
  const base = basenameOf(rel);
  const isExample = ENV_EXAMPLE_PATH.test(rel) || base === '.env.example';
  const isEnvNamed =
    FORBIDDEN_ENV_BASENAMES.includes(base) ||
    (ENV_PATH.test(rel) && !isExample);

  const text = String(content ?? '');
  const lines = text.split(/\r?\n/);
  const secretHits = [];

  for (const line of lines) {
    const hit = lineLooksSecret(line);
    if (hit) secretHits.push(hit);
  }

  if (isEnvNamed && secretHits.length > 0) {
    return {
      ok: false,
      reason: `forbidden env file with secret-like content (${secretHits.join(', ')})`,
      rule: 'env-with-secret',
      secretHits,
    };
  }

  // Pack mode: any non-example .env path is forbidden even if empty —
  // distribution must not ship local env files.
  if (isEnvNamed) {
    return {
      ok: false,
      reason: 'forbidden env path in distribution artifact',
      rule: 'env-path-forbidden',
      secretHits: [],
    };
  }

  // .env.example may ship, but never with real secrets
  if (isExample && secretHits.length > 0) {
    return {
      ok: false,
      reason: `.env.example contains secret-like values (${secretHits.join(', ')})`,
      rule: 'env-example-secret',
      secretHits,
    };
  }

  // Non-env files: still fail on high-confidence secret tokens (APIFY real shape, private keys)
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    if (isPlaceholderAssignment(trimmed)) continue;
    for (const pattern of SECRET_LINE_PATTERNS) {
      if (['apify-token', 'apify-bare', 'private-key', 'openai-sk'].includes(pattern.id) && pattern.re.test(trimmed)) {
        return {
          ok: false,
          reason: `secret-like value (${pattern.id}) in ${rel}`,
          rule: pattern.id,
          secretHits: [pattern.id],
        };
      }
    }
  }

  return { ok: true };
}

async function walkFiles(root, prefix = '') {
  const output = [];
  let entries;
  try {
    entries = await readdir(root, { withFileTypes: true });
  } catch {
    return output;
  }
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist') continue;
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    const abs = path.join(root, entry.name);
    if (entry.isDirectory()) {
      output.push(...(await walkFiles(abs, rel)));
    } else if (entry.isFile()) {
      output.push({ relativePath: normalizeRelative(rel), absolutePath: abs });
    }
  }
  return output;
}

/**
 * Scan a directory that is (or will be) a distribution artifact.
 * Fails closed on .env with secrets and high-confidence tokens.
 */
export async function scanArtifactRoot(artifactRoot, options = {}) {
  const { maxBytes = 2 * 1024 * 1024 } = options;
  const findings = [];
  const files = await walkFiles(artifactRoot);

  for (const file of files) {
    let metadata;
    try {
      metadata = await stat(file.absolutePath);
    } catch {
      continue;
    }
    if (!metadata.isFile() || metadata.size > maxBytes) continue;

    // Always evaluate env-named paths even if binary-ish
    const base = basenameOf(file.relativePath);
    const isEnv =
      FORBIDDEN_ENV_BASENAMES.includes(base) ||
      ENV_PATH.test(file.relativePath) ||
      ENV_EXAMPLE_PATH.test(file.relativePath);

    let text = '';
    try {
      text = await readFile(file.absolutePath, 'utf8');
    } catch {
      if (isEnv) {
        findings.push({
          path: file.relativePath,
          rule: 'env-unreadable',
          reason: 'env-like path could not be read as text',
          snippet: '',
        });
      }
      continue;
    }

    const verdict = classifyEnvFile(file.relativePath, text);
    if (!verdict.ok) {
      findings.push({
        path: file.relativePath,
        rule: verdict.rule,
        reason: verdict.reason,
        snippet: redactSecrets(text.slice(0, 200)),
      });
    }
  }

  return {
    ok: findings.length === 0,
    findings,
    scannedFiles: files.length,
    artifactRoot: normalizeRelative(artifactRoot),
  };
}

/**
 * Scan git-tracked content for versioned secrets (HEAD tree pointers).
 * Uses `git ls-files` + read from working tree for tracked paths.
 */
export async function scanTrackedTree(repoRoot, listTrackedFiles) {
  const findings = [];
  const tracked = await listTrackedFiles(repoRoot);
  let scanned = 0;

  for (const rel of tracked) {
    const base = basenameOf(rel);
    const isEnv =
      FORBIDDEN_ENV_BASENAMES.includes(base) ||
      ENV_PATH.test(rel) ||
      ENV_EXAMPLE_PATH.test(rel) ||
      // also scan likely secret containers
      false;

    const shouldRead =
      isEnv ||
      rel.endsWith('.env.example') ||
      // light scan of skill docs that might accidentally embed tokens
      (rel.endsWith('.md') && /apify|env\.example|secret/i.test(rel));

    if (!shouldRead && !/\.env/i.test(rel)) continue;

    const abs = path.join(repoRoot, rel);
    let text = '';
    try {
      text = await readFile(abs, 'utf8');
      scanned += 1;
    } catch {
      continue;
    }

    if (isEnv || ENV_EXAMPLE_PATH.test(rel)) {
      // HEAD: tracked non-example .env is already a leak; .env.example only fails on real secrets
      if (FORBIDDEN_ENV_BASENAMES.includes(base) || (ENV_PATH.test(rel) && !ENV_EXAMPLE_PATH.test(rel))) {
        findings.push({
          path: rel,
          rule: 'tracked-env',
          reason: 'tracked env file must not be versioned',
          snippet: redactSecrets(text.slice(0, 200)),
        });
        continue;
      }
      const verdict = classifyEnvFile(rel, text);
      if (!verdict.ok && verdict.rule !== 'env-path-forbidden') {
        findings.push({
          path: rel,
          rule: verdict.rule,
          reason: verdict.reason,
          snippet: redactSecrets(text.slice(0, 200)),
        });
      }
      continue;
    }

    // docs: only high-confidence non-placeholder tokens
    for (const line of text.split(/\r?\n/)) {
      if (isPlaceholderAssignment(line.trim())) continue;
      for (const pattern of SECRET_LINE_PATTERNS) {
        if (!['apify-token', 'apify-bare', 'private-key'].includes(pattern.id)) continue;
        if (pattern.re.test(line) && !isPlaceholderAssignment(line.trim())) {
          // allow documented placeholder shapes like apify_api_xxxx...
          const m = line.match(/apify_api_([A-Za-z0-9]+)/i);
          if (m && (/^x+$/i.test(m[1]) || /^COLE/i.test(m[1]) || m[1].length < 16)) continue;
          if (m && /^[xX.]+$/.test(m[1])) continue;
          findings.push({
            path: rel,
            rule: pattern.id,
            reason: `possible real token pattern in tracked file`,
            snippet: redactSecrets(line.slice(0, 160)),
          });
          break;
        }
      }
    }
  }

  return {
    ok: findings.length === 0,
    findings,
    scannedFiles: scanned,
    trackedEnvFiles: tracked.filter((p) => /\.env/i.test(p)),
  };
}

export function formatReport(result, title = 'release-secret-guard') {
  const lines = [`[${title}] scanned=${result.scannedFiles ?? '?'} ok=${result.ok}`];
  if (result.trackedEnvFiles) {
    lines.push(`tracked_env_files=${result.trackedEnvFiles.join(',') || '(none)'}`);
  }
  if (!result.ok) {
    lines.push('FINDINGS:');
    for (const finding of result.findings) {
      lines.push(`- ${finding.path}: ${finding.rule} — ${finding.reason}`);
    }
  }
  return lines.join('\n');
}

/** Recommended student .env.example fragment (no real values). */
export const STUDENT_ENV_EXAMPLE_SNIPPET = `# Academia Lendária Ads Studio — variáveis locais (NÃO commitar .env)
# Copie para .env e preencha com OS SEUS valores. Nunca cole token real em
# issues, PRs, ZIPs de release ou mensagens de chat.

# Apify (pesquisa / espionagem / trends / conteúdo) — token da SUA conta:
# 1. Crie conta em https://console.apify.com (plano free ok)
# 2. Settings → Integrations → API tokens → Create
# 3. Cole abaixo (sem aspas). Se o token vazar: revogue e gere outro no console.
APIFY_API_TOKEN=
# Alias aceito pelas skills (opcional; prefira APIFY_API_TOKEN):
# APIFY_API_KEY=

# Client público (Vite) — anon key é público por design; service_role NUNCA aqui.
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
VITE_BFF_URL=http://127.0.0.1:3002
`;
