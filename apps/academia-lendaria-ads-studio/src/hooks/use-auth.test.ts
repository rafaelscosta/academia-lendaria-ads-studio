import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sessionNoticeMessage } from './use-auth'

const authState = vi.hoisted(() => {
  let listener: ((event: string, session: unknown) => void) | null = null
  return {
    getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
    onAuthStateChange: vi.fn((cb: (event: string, session: unknown) => void) => {
      listener = cb
      return { data: { subscription: { unsubscribe: vi.fn() } } }
    }),
    emit(event: string, session: unknown) {
      listener?.(event, session)
    },
    reset() {
      listener = null
    },
  }
})

vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: authState.getSession,
      onAuthStateChange: authState.onAuthStateChange,
    },
  },
}))

vi.mock('@/lib/demo-mode', () => ({
  DEMO_AUTH_ENABLED: false,
  DEMO_AUTH_EVENT: 'al-ads-studio:demo-auth',
  getDemoSession: vi.fn(() => null),
}))

describe('useAuth session notices (finding 6.5)', () => {
  beforeEach(() => {
    sessionStorage.clear()
    authState.reset()
    authState.getSession.mockResolvedValue({ data: { session: null } })
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('sessionNoticeMessage maps expired sessions', () => {
    expect(sessionNoticeMessage('session_expired')).toMatch(/expirou/i)
    expect(sessionNoticeMessage(null)).toBeNull()
  })

  it('records session_expired on SIGNED_OUT after an active session', async () => {
    const priorSession = {
      access_token: 't',
      user: { id: 'u1', email: 'a@b.com' },
    }
    authState.getSession.mockResolvedValue({ data: { session: priorSession } })

    const { useAuth } = await import('./use-auth')
    const { result } = renderHook(() => useAuth())

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.session).toEqual(priorSession)

    act(() => {
      authState.emit('SIGNED_OUT', null)
    })

    await waitFor(() => {
      expect(result.current.session).toBeNull()
      expect(result.current.sessionNotice).toBe('session_expired')
    })
    expect(sessionStorage.getItem('al-ads-studio.session-notice')).toBe('session_expired')
  })

  it('sets passwordRecovery and hides session on PASSWORD_RECOVERY', async () => {
    const recoverySession = {
      access_token: 'recovery',
      user: { id: 'u1', email: 'a@b.com' },
    }
    const { useAuth } = await import('./use-auth')
    const { result } = renderHook(() => useAuth())
    await waitFor(() => expect(result.current.loading).toBe(false))

    act(() => {
      authState.emit('PASSWORD_RECOVERY', recoverySession)
    })

    await waitFor(() => {
      expect(result.current.passwordRecovery).toBe(true)
      expect(result.current.session).toBeNull()
    })
  })
})
