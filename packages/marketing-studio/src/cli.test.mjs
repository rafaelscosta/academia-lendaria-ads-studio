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

test('doctor diagnostica portas ocupadas com causa e próximo comando seguro', async () => {
  const root = await project()
  await runCli(['init', '--project', root])
  const configPath = resolve(root, '.marketing-studio/config.json')
  const before = await readFile(configPath, 'utf8')
  const result = await runCli(['doctor', '--project', root, '--json'], {
    nodeVersion: '22.11.0',
    packageRoot: root,
    findCommand: async (command) => command,
    runCommand: async () => ({ ok: true }),
    isPortAvailable: async (port) => port !== 5177,
  })
  assert.equal(result.data.checks.find((check) => check.id === 'port-web').status, 'blocked')
  const port = result.data.checks.find((check) => check.id === 'port-web')
  assert.match(port.cause, /127\.0\.0\.1:5177/)
  assert.match(port.nextCommand, /marketing-studio doctor/)
  assert.equal(await readFile(configPath, 'utf8'), before)
})

test('doctor mantém saída humana e JSON redigida e equivalente', async () => {
  const root = await project()
  await runCli(['init', '--project', root])
  const dependencies = {
    nodeVersion: '20.11.1 token=nao-vazar',
    packageRoot: root,
    findCommand: async () => null,
    runCommand: async () => ({ ok: false, output: 'OPENAI_API_KEY=nao-vazar' }),
    isPortAvailable: async () => true,
  }
  const jsonResult = await runCli(['doctor', '--project', root, '--json'], dependencies)
  const humanResult = await runCli(['doctor', '--project', root], dependencies)
  const diagnosis = JSON.parse(jsonResult.output)
  assert.equal(jsonResult.exitCode, 1)
  assert.match(humanResult.output, /Causa:/)
  assert.match(humanResult.output, /Próximo comando seguro:/)
  assert.doesNotMatch(jsonResult.output, /nao-vazar/)
  assert.doesNotMatch(humanResult.output, /nao-vazar/)
  for (const check of diagnosis.checks.filter((entry) => entry.status === 'blocked')) {
    assert.ok(check.cause)
    assert.ok(check.nextCommand)
  }
})

test('start falha de forma explícita enquanto o runtime não está empacotado', async () => {
  const root = await project()
  await runCli(['init', '--project', root])
  const result = await runCli(['start', '--project', root])
  assert.equal(result.exitCode, 1)
  assert.match(result.error, /START_BLOCKED/)
})
