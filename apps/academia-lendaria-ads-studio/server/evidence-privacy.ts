import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml'

export const EVIDENCE_PRIVACY_POLICY_VERSION = 'central-evidence-redaction.v1' as const

export type EvidencePrivacyCategory =
  | 'input'
  | 'log'
  | 'proposal'
  | 'failure'
  | 'artifact'
  | 'decision'
  | 'approved_evidence'

export type EvidencePrivacyFindingCode =
  | 'secret'
  | 'credential'
  | 'credential-url'
  | 'email'
  | 'phone'
  | 'absolute-path'
  | 'private-key'
  | 'private-content-key'

export interface EvidencePrivacyFinding {
  code: EvidencePrivacyFindingCode
  location: string
}

export interface EvidencePrivacyMetadata {
  policyVersion: typeof EVIDENCE_PRIVACY_POLICY_VERSION
  category: EvidencePrivacyCategory
  total: number
  counts: Partial<Record<EvidencePrivacyFindingCode, number>>
}

export interface EvidencePrivacyResult<T> {
  value: T
  metadata: EvidencePrivacyMetadata
}

const REDACTION_MARKER = /^\[REDACTED:[a-z-]+\]$/
const PRIVATE_CONTENT_KEYS = new Set(['rawcontent', 'privatecontent'])
const CREDENTIAL_KEYS = new Set([
  'apikey', 'api_key', 'authorization', 'clientsecret', 'client_secret', 'credential', 'credentials',
  'password', 'passphrase', 'privatekey', 'private_key', 'secret', 'service_role_key', 'token',
])
const CREDENTIAL_KEY_SOURCE = [
  'api[_-]?key', 'authorization', 'client[_-]?secret', 'credentials?', 'password', 'passphrase',
  'private[_-]?key', 'secret', 'service[_-]?role[_-]?key', 'token',
].join('|')
const PRIVATE_KEY_PATTERN = /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/gi
const CREDENTIAL_URL_PATTERN = /https?:\/\/[^\s"'<>]+/gi
const KNOWN_SECRET_PATTERN = /(?:apify_api_|sk-|sb_(?:secret|publishable)_|ghp_|(?:EAAB|EAAJ|EAAG)|AKIA)[A-Za-z0-9_-]{8,}/gi
const SECRET_NAME_PATTERN = /\b(?:OPENAI_API_KEY|CODEX_API_KEY|APIFY_API_TOKEN|SUPABASE_SERVICE_ROLE_KEY|SERVICE_ROLE_KEY|LOCAL_SKILL_RUNNER_TOKEN|META_ACCESS_TOKEN|META_SYSTEM_USER_TOKEN)\b/gi
const CREDENTIAL_PAIR_PATTERN = new RegExp(`\\b(${CREDENTIAL_KEY_SOURCE})\\s*([:=])\\s*("[^"]*"|'[^']*'|[^\\s,;]+)`, 'gi')
const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi
const PHONE_PATTERN = /(?<![A-Za-z0-9])(?:\+\d{1,3}[ .-]?)?(?:\(?\d{3}\)?[ .-]?)\d{3}[ .-]\d{4}(?![A-Za-z0-9])/g
const POSIX_ABSOLUTE_PATH_PATTERN = /\/(?:Users|home|private|var|tmp|opt|etc)\/[^\s"'<>]+/g
const WINDOWS_ABSOLUTE_PATH_PATTERN = /[A-Za-z]:\\(?:Users|Documents and Settings)\\[^\s"'<>]+/g

function increment(counts: Partial<Record<EvidencePrivacyFindingCode, number>>, code: EvidencePrivacyFindingCode): void {
  counts[code] = (counts[code] ?? 0) + 1
}

function isCredentialUrl(value: string): boolean {
  try {
    const parsed = new URL(value)
    if (parsed.username || parsed.password) return true
    return [...parsed.searchParams.keys()].some((key) => CREDENTIAL_KEYS.has(key.toLowerCase()))
  } catch {
    return false
  }
}

function redactString(value: string, counts: Partial<Record<EvidencePrivacyFindingCode, number>>): string {
  if (REDACTION_MARKER.test(value)) return value
  let redacted = value
  redacted = redacted.replace(PRIVATE_KEY_PATTERN, () => {
    increment(counts, 'private-key')
    return '[REDACTED:private-key]'
  })
  redacted = redacted.replace(CREDENTIAL_URL_PATTERN, (candidate) => {
    if (!isCredentialUrl(candidate)) return candidate
    increment(counts, 'credential-url')
    return '[REDACTED:credential-url]'
  })
  redacted = redacted.replace(KNOWN_SECRET_PATTERN, () => {
    increment(counts, 'secret')
    return '[REDACTED:secret]'
  })
  redacted = redacted.replace(SECRET_NAME_PATTERN, () => {
    increment(counts, 'secret')
    return '[REDACTED:secret]'
  })
  redacted = redacted.replace(CREDENTIAL_PAIR_PATTERN, (match, key: string, separator: string, candidate: string) => {
    if (candidate.includes('[REDACTED:credential]')) return match
    increment(counts, 'credential')
    return `${key}${separator}[REDACTED:credential]`
  })
  redacted = redacted.replace(EMAIL_PATTERN, () => {
    increment(counts, 'email')
    return '[REDACTED:email]'
  })
  redacted = redacted.replace(PHONE_PATTERN, () => {
    increment(counts, 'phone')
    return '[REDACTED:phone]'
  })
  redacted = redacted.replace(POSIX_ABSOLUTE_PATH_PATTERN, () => {
    increment(counts, 'absolute-path')
    return '[REDACTED:absolute-path]'
  })
  redacted = redacted.replace(WINDOWS_ABSOLUTE_PATH_PATTERN, () => {
    increment(counts, 'absolute-path')
    return '[REDACTED:absolute-path]'
  })
  return redacted
}

function marker(code: EvidencePrivacyFindingCode): string {
  return `[REDACTED:${code}]`
}

export function redactEvidence<T>(value: T, context: { category: EvidencePrivacyCategory }): EvidencePrivacyResult<T> {
  const counts: Partial<Record<EvidencePrivacyFindingCode, number>> = {}
  function walk(candidate: unknown): unknown {
    if (typeof candidate === 'string') {
      const trimmed = candidate.trim()
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        try {
          const parsed = JSON.parse(candidate)
          const before = Object.values(counts).reduce((sum, count) => sum + (count ?? 0), 0)
          const nested = walk(parsed)
          const after = Object.values(counts).reduce((sum, count) => sum + (count ?? 0), 0)
          if (after > before) return JSON.stringify(nested)
        } catch {
          // Keep malformed/ordinary text on the scalar redaction path.
        }
      }
      return redactString(candidate, counts)
    }
    if (Array.isArray(candidate)) return candidate.map(walk)
    if (!candidate || typeof candidate !== 'object') return candidate
    return Object.fromEntries(Object.entries(candidate).map(([key, entry]) => {
      const normalizedKey = key.toLowerCase().replaceAll('-', '_')
      const compactKey = normalizedKey.replaceAll('_', '')
      if (CREDENTIAL_KEYS.has(normalizedKey) || CREDENTIAL_KEYS.has(compactKey)) {
        if (typeof entry === 'string' && REDACTION_MARKER.test(entry)) return [key, entry]
        increment(counts, 'credential')
        return [key, marker('credential')]
      }
      if (PRIVATE_CONTENT_KEYS.has(compactKey)) {
        if (typeof entry === 'string' && REDACTION_MARKER.test(entry)) return [key, entry]
        increment(counts, 'private-content-key')
        return [key, marker('private-content-key')]
      }
      return [key, walk(entry)]
    }))
  }
  const sanitized = walk(value) as T
  return {
    value: sanitized,
    metadata: {
      policyVersion: EVIDENCE_PRIVACY_POLICY_VERSION,
      category: context.category,
      total: Object.values(counts).reduce((sum, count) => sum + (count ?? 0), 0),
      counts,
    },
  }
}

export function formatEvidencePrivacyLog(metadata: EvidencePrivacyMetadata): string {
  const counts = Object.entries(metadata.counts)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([code, count]) => `${code}(${count})`)
    .join(',') || 'none'
  return `privacy policy=${metadata.policyVersion} category=${metadata.category} redactions=${metadata.total} counts=${counts}`
}

export function redactArtifactContent(
  format: 'markdown' | 'json' | 'yaml' | 'html' | 'text',
  content: string,
): EvidencePrivacyResult<string> {
  if (format === 'json' || format === 'yaml') {
    const parsed = format === 'json' ? JSON.parse(content) : parseYaml(content)
    const result = redactEvidence(parsed, { category: 'artifact' })
    if (result.metadata.total === 0) return { value: content, metadata: result.metadata }
    return {
      value: format === 'json' ? `${JSON.stringify(result.value, null, 2)}\n` : stringifyYaml(result.value),
      metadata: result.metadata,
    }
  }
  return redactEvidence(content, { category: 'artifact' })
}

export function scanEvidencePrivacy(value: unknown): EvidencePrivacyFinding[] {
  const findings: EvidencePrivacyFinding[] = []
  function walk(candidate: unknown, location: string): void {
    if (typeof candidate === 'string') {
      const counts = redactEvidence(candidate, { category: 'approved_evidence' }).metadata.counts
      for (const [code, count] of Object.entries(counts)) {
        for (let index = 0; index < (count ?? 0); index += 1) findings.push({ code: code as EvidencePrivacyFindingCode, location })
      }
      return
    }
    if (Array.isArray(candidate)) {
      candidate.forEach((entry, index) => walk(entry, `${location}[${index}]`))
      return
    }
    if (!candidate || typeof candidate !== 'object') return
    for (const [key, entry] of Object.entries(candidate)) {
      const child = location ? `${location}.${key}` : key
      const normalizedKey = key.toLowerCase().replaceAll('-', '_')
      const compactKey = normalizedKey.replaceAll('_', '')
      if (!(typeof entry === 'string' && REDACTION_MARKER.test(entry))) {
        if (
          CREDENTIAL_KEYS.has(normalizedKey) || CREDENTIAL_KEYS.has(compactKey) ||
          PRIVATE_CONTENT_KEYS.has(compactKey)
        ) {
          findings.push({ code: 'private-content-key', location: child })
        }
      }
      walk(entry, child)
    }
  }
  walk(value, '$')
  return findings
}

export async function validateEvidencePrivacy(paths: string[]): Promise<void> {
  const failures: string[] = []
  for (const path of paths) {
    const findings = scanEvidencePrivacy(JSON.parse(await readFile(resolve(path), 'utf8')))
    failures.push(...findings.map((finding) => `${path}: ${finding.code} em ${finding.location}`))
  }
  if (failures.length) throw new Error(`Privacy gate reprovado:\n${failures.join('\n')}`)
}

async function main() {
  const paths = process.argv.slice(2)
  if (!paths.length) throw new Error('Uso: npm run evidence:privacy -- <evidence.json> [...]')
  await validateEvidencePrivacy(paths)
  process.stdout.write(`Privacy gate aprovado: ${paths.length} arquivo(s).\n`)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((error: unknown) => {
    process.stderr.write(`${error instanceof Error ? error.message : 'Falha no privacy gate.'}\n`)
    process.exitCode = 1
  })
}
