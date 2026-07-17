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
  | 'meta-mutation'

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
function normalizeSensitiveKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '')
}

const PRIVATE_CONTENT_KEYS = new Set([
  'rawcontent', 'privatecontent', 'rawpayload', 'payloadraw', 'businesspayload', 'rawbusinesspayload',
  'payloadrawbusiness', 'businesspayloadraw',
])
const CREDENTIAL_KEYS = new Set([
  'accesstoken', 'access_token', 'apikey', 'api_key', 'authorization', 'clientsecret', 'client_secret', 'credential', 'credentials',
  'password', 'passphrase', 'privatekey', 'private_key', 'secret', 'service_role_key', 'token',
])
const CREDENTIAL_KEY_SOURCE = [
  'access[\\s._-]*token', 'api[\\s._-]*key', 'authorization', 'client[\\s._-]*secret', 'credentials?', 'password', 'passphrase',
  'private[\\s._-]*key', 'secret', 'service[\\s._-]*role[\\s._-]*key', 'token',
].join('|')
const PRIVATE_CONTENT_KEY_SOURCE = [
  'raw[\\s._-]*content', 'private[\\s._-]*content', 'raw[\\s._-]*payload',
  'payload[\\s._-]*raw(?:[\\s._-]*business)?', 'business[\\s._-]*payload(?:[\\s._-]*raw)?',
  'raw[\\s._-]*business[\\s._-]*payload',
].join('|')
const NORMALIZED_CREDENTIAL_KEYS = new Set([...CREDENTIAL_KEYS].map(normalizeSensitiveKey))
const PRIVATE_KEY_PATTERN = /-----BEGIN (?:(?:RSA|EC|OPENSSH|DSA|PGP|ENCRYPTED) )?PRIVATE KEY-----[\s\S]*?-----END (?:(?:RSA|EC|OPENSSH|DSA|PGP|ENCRYPTED) )?PRIVATE KEY-----/gi
const CREDENTIAL_URL_PATTERN = /https?:\/\/[^\s"'<>]+/gi
const KNOWN_SECRET_PATTERN = /(?:apify_api_|sk-|sb_(?:secret|publishable)_|ghp_|(?:EAAB|EAAJ|EAAG)|AKIA)[A-Za-z0-9_-]{8,}/gi
const SECRET_NAME_PATTERN = /\b(?:OPENAI_API_KEY|CODEX_API_KEY|APIFY_API_TOKEN|SUPABASE_SERVICE_ROLE_KEY|SERVICE_ROLE_KEY|LOCAL_SKILL_RUNNER_TOKEN|META_ACCESS_TOKEN|META_SYSTEM_USER_TOKEN)\b/gi
const CREDENTIAL_PAIR_PATTERN = new RegExp(`\\b(${CREDENTIAL_KEY_SOURCE})\\s*([:=])\\s*("[^"]*"|'[^']*'|[^\\s,;]+)`, 'gi')
const PRIVATE_CONTENT_PAIR_PATTERN = new RegExp(`\\b(${PRIVATE_CONTENT_KEY_SOURCE})\\s*([:=])\\s*("[^"]*"|'[^']*'|[^\\s,;]+)`, 'gi')
const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi
const PHONE_PATTERN = /(?<![A-Za-z0-9])(?:\+\d{1,3}[ .-]?)?(?:\(?\d{3}\)?[ .-]?)\d{3}[ .-]\d{4}(?![A-Za-z0-9])/g
const POSIX_ABSOLUTE_PATH_PATTERN = /\/(?:Users|home|private|var|tmp|opt|etc|root)\/[^\s"'<>]+/g
const WINDOWS_ABSOLUTE_PATH_PATTERN = /\b[A-Za-z]:\\[^\s"'<>]+/g

function increment(counts: Partial<Record<EvidencePrivacyFindingCode, number>>, code: EvidencePrivacyFindingCode): void {
  counts[code] = (counts[code] ?? 0) + 1
}

function isCredentialUrl(value: string): boolean {
  try {
    const parsed = new URL(value)
    if (parsed.username || parsed.password) return true
    return [...parsed.searchParams.keys()].some((key) => {
      return NORMALIZED_CREDENTIAL_KEYS.has(normalizeSensitiveKey(key))
    })
  } catch {
    return false
  }
}

function totalOf(counts: Partial<Record<EvidencePrivacyFindingCode, number>>): number {
  return Object.values(counts).reduce((sum, count) => sum + (count ?? 0), 0)
}

function redactScalar(value: string, counts: Partial<Record<EvidencePrivacyFindingCode, number>>): string {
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
  redacted = redacted.replace(PRIVATE_CONTENT_PAIR_PATTERN, (match, key: string, separator: string, candidate: string) => {
    if (candidate.includes('[REDACTED:private-content-key]')) return match
    increment(counts, 'private-content-key')
    return `${key}${separator}[REDACTED:private-content-key]`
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

  function redactString(value: string): string {
    if (REDACTION_MARKER.test(value)) return value
    let decoded: unknown = value
    let encodingLayers = 0
    while (typeof decoded === 'string' && encodingLayers < 32) {
      const trimmed = decoded.trim()
      if (!(trimmed.startsWith('{') || trimmed.startsWith('[') || trimmed.startsWith('"'))) break
      try {
        const parsed = JSON.parse(decoded)
        if (parsed === decoded) break
        decoded = parsed
        encodingLayers += 1
      } catch {
        break
      }
    }
    if (encodingLayers > 0) {
      const before = totalOf(counts)
      const sanitizedDecoded = sanitizeGraph(decoded)
      if (totalOf(counts) > before) {
        try {
          let encoded = JSON.stringify(sanitizedDecoded)
          for (let layer = 1; layer < encodingLayers; layer += 1) encoded = JSON.stringify(encoded)
          return encoded
        } catch {
          // A parsed JSON value cannot be circular; retain the scalar fallback if
          // an exotic host object still refuses serialization.
        }
      }
    }
    return redactScalar(value, counts)
  }

  function sanitizeGraph(candidate: unknown): unknown {
    if (typeof candidate === 'string') return redactString(candidate)
    if (!candidate || typeof candidate !== 'object') return candidate

    const root = Array.isArray(candidate) ? [] : {}
    const seen = new WeakMap<object, object>([[candidate, root]])
    const queue: Array<{ source: object; target: Record<string, unknown> | unknown[] }> = [
      { source: candidate, target: root },
    ]
    for (let cursor = 0; cursor < queue.length; cursor += 1) {
      const { source, target } = queue[cursor]!
      for (const [key, entry] of Object.entries(source)) {
        const compactKey = normalizeSensitiveKey(key)
        let sanitizedEntry: unknown
        if (NORMALIZED_CREDENTIAL_KEYS.has(compactKey)) {
          if (typeof entry === 'string' && REDACTION_MARKER.test(entry)) sanitizedEntry = entry
          else {
            increment(counts, 'credential')
            sanitizedEntry = marker('credential')
          }
        } else if (PRIVATE_CONTENT_KEYS.has(compactKey)) {
          if (typeof entry === 'string' && REDACTION_MARKER.test(entry)) sanitizedEntry = entry
          else {
            increment(counts, 'private-content-key')
            sanitizedEntry = marker('private-content-key')
          }
        } else if (typeof entry === 'string') {
          sanitizedEntry = redactString(entry)
        } else if (entry && typeof entry === 'object') {
          const known = seen.get(entry)
          if (known) sanitizedEntry = known
          else {
            const child: Record<string, unknown> | unknown[] = Array.isArray(entry) ? [] : {}
            seen.set(entry, child)
            queue.push({ source: entry, target: child })
            sanitizedEntry = child
          }
        } else sanitizedEntry = entry
        ;(target as Record<string, unknown>)[key] = sanitizedEntry
      }
    }
    return root
  }

  const sanitized = sanitizeGraph(value) as T
  return {
    value: sanitized,
    metadata: {
      policyVersion: EVIDENCE_PRIVACY_POLICY_VERSION,
      category: context.category,
      total: totalOf(counts),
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
  const addMatches = (candidate: string, pattern: RegExp, code: EvidencePrivacyFindingCode, location: string): void => {
    const matches = [...candidate.matchAll(pattern)].length
    for (let index = 0; index < matches; index += 1) findings.push({ code, location })
  }
  const scanString = (candidate: string, location: string): void => {
    if (REDACTION_MARKER.test(candidate)) return
    addMatches(candidate, new RegExp(PRIVATE_KEY_PATTERN.source, 'gi'), 'private-key', location)
    for (const match of candidate.matchAll(new RegExp(CREDENTIAL_URL_PATTERN.source, 'gi'))) {
      if (isCredentialUrl(match[0])) findings.push({ code: 'credential-url', location })
    }
    addMatches(candidate, new RegExp(KNOWN_SECRET_PATTERN.source, 'gi'), 'secret', location)
    addMatches(candidate, new RegExp(SECRET_NAME_PATTERN.source, 'gi'), 'secret', location)
    for (const match of candidate.matchAll(new RegExp(CREDENTIAL_PAIR_PATTERN.source, 'gi'))) {
      if (!match[0].includes('[REDACTED:')) findings.push({ code: 'credential', location })
    }
    for (const match of candidate.matchAll(new RegExp(PRIVATE_CONTENT_PAIR_PATTERN.source, 'gi'))) {
      if (!match[0].includes('[REDACTED:')) findings.push({ code: 'private-content-key', location })
    }
    addMatches(candidate, new RegExp(EMAIL_PATTERN.source, 'gi'), 'email', location)
    addMatches(candidate, new RegExp(PHONE_PATTERN.source, 'g'), 'phone', location)
    addMatches(candidate, new RegExp(POSIX_ABSOLUTE_PATH_PATTERN.source, 'g'), 'absolute-path', location)
    addMatches(candidate, new RegExp(WINDOWS_ABSOLUTE_PATH_PATTERN.source, 'g'), 'absolute-path', location)
  }

  const seen = new WeakSet<object>()
  const queue: Array<{ candidate: unknown; location: string }> = [{ candidate: value, location: '$' }]
  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const { candidate, location } = queue[cursor]!
    if (typeof candidate === 'string') {
      scanString(candidate, location)
      let decoded: unknown = candidate
      let layers = 0
      while (typeof decoded === 'string' && layers < 32) {
        const trimmed = decoded.trim()
        if (!(trimmed.startsWith('{') || trimmed.startsWith('[') || trimmed.startsWith('"'))) break
        try {
          const parsed = JSON.parse(decoded)
          if (parsed === decoded) break
          decoded = parsed
          layers += 1
        } catch {
          break
        }
      }
      if (layers > 0) queue.push({ candidate: decoded, location: `${location}#decoded` })
      continue
    }
    if (!candidate || typeof candidate !== 'object' || seen.has(candidate)) continue
    seen.add(candidate)
    for (const [key, entry] of Object.entries(candidate)) {
      const child = Array.isArray(candidate) ? `${location}[${key}]` : `${location}.${key}`
      const compactKey = normalizeSensitiveKey(key)
      if (key === 'meta-mutation-requests' && Array.isArray(entry) && entry.length > 0) {
        findings.push({ code: 'meta-mutation', location: child })
      }
      const keyCarriesPrivatePayload = typeof entry === 'string' || Boolean(entry && typeof entry === 'object')
      if (keyCarriesPrivatePayload && !(typeof entry === 'string' && REDACTION_MARKER.test(entry))) {
        if (NORMALIZED_CREDENTIAL_KEYS.has(compactKey) || PRIVATE_CONTENT_KEYS.has(compactKey)) {
          findings.push({ code: 'private-content-key', location: child })
        }
      }
      queue.push({ candidate: entry, location: child })
    }
  }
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
