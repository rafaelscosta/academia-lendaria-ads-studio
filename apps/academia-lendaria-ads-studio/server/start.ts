/**
 * BFF/worker entrypoint — `CMD ["node", "dist/server/start.js"]` in the worker
 * image (deploy-topology §1.5). Port 3002 (distinct from squad-engine:3001 on
 * the same VPS).
 *
 * STORY-AL-ADS-1.3 (AC8, AC9).
 */
import { buildApp } from './app.js'
import { resolveLocalBindHost } from './local-runner-security.js'
import { pathToFileURL } from 'node:url'
import type { FastifyInstance } from 'fastify'

const PORT = Number(process.env.PORT) || 3002
// Loopback por padrão (AC1). Um bind público (ex.: 0.0.0.0) exige HOST explícito.
const HOST = resolveLocalBindHost()

export interface StartServerOptions {
  port?: number
  host?: string
  appFactory?: () => Promise<FastifyInstance>
  installSignalHandlers?: boolean
}

/** Explicit, testable startup lifecycle with idempotent signal cleanup. */
export async function startServer(options: StartServerOptions = {}): Promise<FastifyInstance> {
  const app = await (options.appFactory ?? (() => buildApp()))()
  const port = options.port ?? PORT
  const host = options.host ?? HOST
  try {
    await app.listen({ port, host })
    app.log.info({ host, port }, 'ads-studio-runtime-listening')
  } catch (err) {
    await app.close().catch(() => undefined)
    throw err
  }

  if (options.installSignalHandlers !== false) {
    let closing: Promise<void> | null = null
    const shutdown = (): void => {
      closing ??= app.close()
      void closing.catch(() => { process.exitCode = 1 })
    }
    process.once('SIGINT', shutdown)
    process.once('SIGTERM', shutdown)
    app.server.once('close', () => {
      process.removeListener('SIGINT', shutdown)
      process.removeListener('SIGTERM', shutdown)
    })
  }
  return app
}

const invokedAsEntrypoint = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]!).href
if (invokedAsEntrypoint) {
  void startServer().catch(() => { process.exitCode = 1 })
}
