import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import { runCli } from './cli.mjs'

async function project() {
  return await mkdtemp(resolve(tmpdir(), 'marketing-studio-cli-'))
}

test('status é somente leitura antes do init', async () => {
  const root = await project()
  const result = await runCli(['status', '--project', root, '--json'])
  assert.equal(result.exitCode, 0)
  assert.deepEqual(JSON.parse(result.output), { state: 'stopped', running: false, reason: 'Nenhum processo do Studio está registrado.' })
})

test('init cria configuração e diretórios mínimos', async () => {
  const root = await project()
  const result = await runCli(['init', '--project', root, '--json'])
  assert.equal(result.exitCode, 0)
  assert.equal(JSON.parse(result.output).created, true)
  const config = JSON.parse(await readFile(resolve(root, '.marketing-studio/config.json'), 'utf8'))
  assert.equal(config.package, 'marketing-studio')
  assert.equal(config.schemaVersion, 1)
})

test('init é idempotente e preserva configuração existente', async () => {
  const root = await project()
  await runCli(['init', '--project', root])
  const path = resolve(root, '.marketing-studio/config.json')
  const custom = { schemaVersion: 1, package: 'marketing-studio', runtimeVersion: 'custom', projectRoot: '.', ports: { web: 5187, bff: 3302 } }
  await writeFile(path, `${JSON.stringify(custom)}\n`)
  const result = await runCli(['init', '--project', root, '--json'])
  assert.equal(JSON.parse(result.output).created, false)
  assert.deepEqual(JSON.parse(await readFile(path, 'utf8')), custom)
})

test('doctor em JSON aponta runtime ausente e Node incompatível', async () => {
  const root = await project()
  await runCli(['init', '--project', root])
  const result = await runCli(['doctor', '--project', root, '--json'], { nodeVersion: '20.11.1', packageRoot: root })
  assert.equal(result.exitCode, 1)
  const diagnosis = JSON.parse(result.output)
  assert.equal(diagnosis.schemaVersion, 1)
  assert.equal(diagnosis.checks.find((check) => check.id === 'node').status, 'blocked')
  assert.equal(diagnosis.checks.find((check) => check.id === 'runtime').status, 'blocked')
})

test('start falha de forma explícita enquanto o runtime não está empacotado', async () => {
  const root = await project()
  await runCli(['init', '--project', root])
  const result = await runCli(['start', '--project', root])
  assert.equal(result.exitCode, 1)
  assert.match(result.error, /START_BLOCKED/)
})
