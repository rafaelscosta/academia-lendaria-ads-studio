import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import {
  normalizePublicConfig,
  readProjectPublicConfig,
  renderPublicConfigScript,
  writePublicConfigScript,
} from './public-runtime-config.mjs'

test('normaliza somente URL e anon key públicos', () => {
  assert.deepEqual(normalizePublicConfig({ supabase: { url: 'https://example.supabase.co/', anonKey: 'anon-public' } }), {
    schemaVersion: 1,
    supabase: { url: 'https://example.supabase.co', anonKey: 'anon-public' },
  })
  assert.throws(() => normalizePublicConfig({ supabase: { url: 'https://example.supabase.co', serviceRole: 'must-not-pass' } }), /Campo privado|Campo não permitido/)
})

test('ambiente público substitui somente os valores públicos do projeto', async () => {
  const root = await mkdtemp(resolve(tmpdir(), 'marketing-studio-public-config-'))
  await mkdir(resolve(root, '.marketing-studio'), { recursive: true })
  await writeFile(resolve(root, '.marketing-studio', 'public-config.json'), JSON.stringify({ supabase: { url: 'https://old.example', anonKey: 'old' } }))
  const loaded = await readProjectPublicConfig(root, { VITE_SUPABASE_URL: 'https://new.example', VITE_SUPABASE_ANON_KEY: 'new-anon' })
  assert.deepEqual(loaded.supabase, { url: 'https://new.example', anonKey: 'new-anon' })
})

test('script de configuração é data-only e escapa HTML', () => {
  const script = renderPublicConfigScript({ supabase: { url: 'https://example.test', anonKey: '</script><script>bad' } })
  assert.match(script, /__MARKETING_STUDIO_PUBLIC_CONFIG__/)
  assert.doesNotMatch(script, /<\/script>/)
  assert.doesNotMatch(script, /service_role/)
})

test('materializa o script fora do pacote, preservando o bundle imutável', async () => {
  const root = await mkdtemp(resolve(tmpdir(), 'marketing-studio-public-script-'))
  const output = resolve(root, '.marketing-studio', 'runtime', 'marketing-studio-config.js')
  await writePublicConfigScript(output, { supabase: { url: 'https://example.test', anonKey: 'anon' } })
  assert.match(await readFile(output, 'utf8'), /example\.test/)
})
