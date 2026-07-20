import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LoginForm, mapLoginError } from './login-form'

const authMocks = vi.hoisted(() => ({
  signInWithPassword: vi.fn().mockResolvedValue({ error: null }),
  resetPasswordForEmail: vi.fn().mockResolvedValue({ error: null }),
  updateUser: vi.fn().mockResolvedValue({ error: null }),
  getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
  onAuthStateChange: vi.fn().mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } }),
}))

vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      signInWithPassword: authMocks.signInWithPassword,
      resetPasswordForEmail: authMocks.resetPasswordForEmail,
      updateUser: authMocks.updateUser,
      getSession: authMocks.getSession,
      onAuthStateChange: authMocks.onAuthStateChange,
    },
  },
}))

vi.mock('@/lib/demo-mode', () => ({
  DEMO_AUTH_ENABLED: false,
  DEMO_EMAIL: 'demo@academialendaria.local',
  DEMO_PASSWORD: 'adsfactory',
  signInDemo: vi.fn(() => false),
}))

describe('LoginForm', () => {
  beforeEach(() => {
    authMocks.signInWithPassword.mockResolvedValue({ error: null })
    authMocks.resetPasswordForEmail.mockResolvedValue({ error: null })
    authMocks.getSession.mockResolvedValue({ data: { session: null } })
    sessionStorage.clear()
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('keeps normal login available while exposing empty-runtime setup', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ status: 'empty' }), { status: 200 })))
    render(<LoginForm />)
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Seu primeiro acesso' })).toBeInTheDocument()
  })

  it('maps login errors with a next-step CTA (finding 6.3)', () => {
    expect(mapLoginError('Invalid login credentials')).toMatch(/Esqueci minha senha/)
    expect(mapLoginError('Email not confirmed')).toMatch(/Inbucket|confirme/i)
  })

  it('exposes forgot-password flow and calls resetPasswordForEmail (finding 6.1)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ status: 'closed' }), { status: 200 })))
    const user = userEvent.setup()
    render(<LoginForm />)

    await user.click(screen.getByTestId('forgot-password-link'))
    expect(screen.getByLabelText('E-mail da conta')).toBeInTheDocument()

    await user.type(screen.getByLabelText('E-mail da conta'), 'owner@example.com')
    await user.click(screen.getByRole('button', { name: 'Enviar link de redefinição' }))

    await waitFor(() => {
      expect(authMocks.resetPasswordForEmail).toHaveBeenCalledWith(
        'owner@example.com',
        expect.objectContaining({ redirectTo: expect.stringMatching(/\/projects$/) }),
      )
    })
    expect(await screen.findByTestId('reset-sent')).toBeInTheDocument()
  })

  it('shows friendly error on failed login with next step', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ status: 'closed' }), { status: 200 })))
    authMocks.signInWithPassword.mockResolvedValue({ error: { message: 'Invalid login credentials' } })
    const user = userEvent.setup()
    render(<LoginForm />)

    await user.type(screen.getByLabelText('E-mail'), 'a@b.com')
    await user.type(screen.getByLabelText('Senha'), 'wrong-password')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByTestId('login-error')).toHaveTextContent(/Esqueci minha senha/)
  })
})
