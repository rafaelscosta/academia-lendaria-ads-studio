import { lstat, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { provisionConfinedProjectRoot } from './artifact-fs-worker-client.js'

describe('confined project root provisioning', () => {
  const roots: string[] = []
  afterEach(async () => Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true }))))

  it('cria raiz real e repetir é idempotente', async () => {
    const root = await mkdtemp(join(tmpdir(), 'project-root-'))
    roots.push(root)
    await provisionConfinedProjectRoot(root, 'projeto-novo')
    await provisionConfinedProjectRoot(root, 'projeto-novo')
    expect((await lstat(join(root, 'projeto-novo'))).isDirectory()).toBe(true)
  })

  it('rejeita symlink e arquivo no lugar da raiz', async () => {
    const root = await mkdtemp(join(tmpdir(), 'project-root-'))
    const outside = await mkdtemp(join(tmpdir(), 'project-outside-'))
    roots.push(root, outside)
    await symlink(outside, join(root, 'linked'))
    await writeFile(join(root, 'occupied'), 'file')
    await expect(provisionConfinedProjectRoot(root, 'linked')).rejects.toMatchObject({ code: 'symlink-escape' })
    await expect(provisionConfinedProjectRoot(root, 'occupied')).rejects.toMatchObject({ code: 'not-a-directory' })
  })
})

