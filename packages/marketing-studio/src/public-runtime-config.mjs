import { access, mkdir, readFile, writeFile } from 'node:fs/promises'
import { constants as fsConstants } from 'node:fs'
import { resolve } from 'node:path'

export const PUBLIC_CONFIG_SCHEMA_VERSION = 1
export const PUBLIC_CONFIG_RELATIVE_PATH = '.marketing-studio/public-config.json'
export const PUBLIC_CONFIG_SCRIPT_NAME = 'marketing-studio-config.js'

const SAFE_KEYS = new Set(['url', 'anonKey'])
const SECRET_KEY = /(service[_-]?role|secret|password|token|private[_-]?key)/i

export class PublicConfigError extends Error {
  constructor(message) {
    super(message)
    this.name = 'MarketingStudioPublicConfigError'
  }
}

function asRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null
}

function trimString(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function publicUrl(value) {
  const candidate = trimString(value)
  if (!candidate) return ''
  let parsed
  try { parsed = new URL(candidate) } catch { throw new PublicConfigError('A URL pública do Supabase é inválida.') }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new PublicConfigError('A URL pública do Supabase deve usar http ou https.')
  }
  return parsed.toString().replace(/\/$/, '')
}

/** Parse the student-owned, public-only configuration contract. */
export function normalizePublicConfig(value = {}) {
  const root = asRecord(value) ?? {}
  const supabase = asRecord(root.supabase) ?? root
  for (const key of Object.keys(root)) {
    if (key !== 'schemaVersion' && key !== 'supabase' && SECRET_KEY.test(key)) {
      throw new PublicConfigError(`Campo privado não permitido na configuração pública: ${key}.`)
    }
  }
  for (const key of Object.keys(supabase)) {
    if (!SAFE_KEYS.has(key) && key !== 'schemaVersion') {
      throw new PublicConfigError(`Campo não permitido na configuração pública: ${key}.`)
    }
  }
  const url = publicUrl(supabase.url ?? root.VITE_SUPABASE_URL)
  const anonKey = trimString(supabase.anonKey ?? root.VITE_SUPABASE_ANON_KEY)
  if (SECRET_KEY.test('anonKey') || SECRET_KEY.test(anonKey)) {
    throw new PublicConfigError('A configuração aceita somente a chave anon pública do Supabase.')
  }
  return {
    schemaVersion: PUBLIC_CONFIG_SCHEMA_VERSION,
    supabase: { url, anonKey },
  }
}

async function readJson(path) {
  try { return JSON.parse(await readFile(path, 'utf8')) } catch { return {} }
}

export async function readProjectPublicConfig(projectRoot, env = process.env) {
  const file = await readJson(resolve(projectRoot, PUBLIC_CONFIG_RELATIVE_PATH))
  return normalizePublicConfig({
    ...file,
    supabase: {
      ...(asRecord(file.supabase) ?? {}),
      url: env.VITE_SUPABASE_URL ?? asRecord(file.supabase)?.url,
      anonKey: env.VITE_SUPABASE_ANON_KEY ?? asRecord(file.supabase)?.anonKey,
    },
  })
}

export function renderPublicConfigScript(config) {
  const normalized = normalizePublicConfig(config)
  const payload = {
    supabaseUrl: normalized.supabase.url,
    supabaseAnonKey: normalized.supabase.anonKey,
  }
  // JSON.stringify is used as a data-only payload. The generated script never
  // evaluates student input as code and protects the closing script sequence.
  const serialized = JSON.stringify(payload).replace(/</g, '\\u003c')
  return `globalThis.__MARKETING_STUDIO_PUBLIC_CONFIG__ = ${serialized};\n`
}

export async function writePublicConfigScript(outputPath, config) {
  const parent = resolve(outputPath, '..')
  await mkdir(parent, { recursive: true })
  await writeFile(outputPath, renderPublicConfigScript(config), { encoding: 'utf8', mode: 0o600 })
  return outputPath
}

export async function canReadPublicConfig(path) {
  try { await access(path, fsConstants.R_OK); return true } catch { return false }
}

