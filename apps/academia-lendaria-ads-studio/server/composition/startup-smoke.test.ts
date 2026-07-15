import { describe, expect, it } from 'vitest'
import { startServer } from '../start.js'

describe('runtime startup and shutdown smoke', () => {
  it('starts on an ephemeral loopback port and closes idempotently', async () => {
    const app = await startServer({ port: 0, host: '127.0.0.1', installSignalHandlers: false })
    expect(app.server.listening).toBe(true)

    await app.close()
    await app.close()

    expect(app.server.listening).toBe(false)
  })
})
