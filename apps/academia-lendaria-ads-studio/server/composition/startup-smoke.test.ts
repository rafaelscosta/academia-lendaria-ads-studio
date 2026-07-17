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

  it('removes signal listeners on close and keeps multiple apps isolated', async () => {
    const beforeInt = process.listenerCount('SIGINT')
    const beforeTerm = process.listenerCount('SIGTERM')
    const first = await startServer({ port: 0, host: '127.0.0.1' })
    const second = await startServer({ port: 0, host: '127.0.0.1' })
    expect(process.listenerCount('SIGINT')).toBe(beforeInt + 2)
    expect(process.listenerCount('SIGTERM')).toBe(beforeTerm + 2)

    await first.close()
    expect(second.server.listening).toBe(true)
    await second.close()

    expect(process.listenerCount('SIGINT')).toBe(beforeInt)
    expect(process.listenerCount('SIGTERM')).toBe(beforeTerm)
  })
})
