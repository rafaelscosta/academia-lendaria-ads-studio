import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { isAlreadyConfiguredError, LocalFirstRun } from './local-first-run'

const { signInWithPassword } = vi.hoisted(() => ({
  signInWithPassword: vi.fn().mockResolvedValue({ error: null }),
}))
vi.mock('@/lib/supabase', () => ({ supabase: { auth: { signInWithPassword } } }))

describe('LocalFirstRun', () => {
  afterEach(() => vi.restoreAllMocks())

  it('offers the first access only when the local runtime is empty', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ status: 'empty' }), { status: 200 })))
    render(<LocalFirstRun />)
    expect(await screen.findByRole('heading', { name: 'Seu primeiro acesso' })).toBeInTheDocument()
  })

  it('creates the access and signs in through Supabase', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: 'empty' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: 'created' }), { status: 201 }))
    vi.stubGlobal('fetch', fetch)
    const user = userEvent.setup()
    render(<LocalFirstRun />)
    await screen.findByRole('heading', { name: 'Seu primeiro acesso' })
    await user.type(screen.getByLabelText('E-mail'), 'owner@example.com')
    await user.type(screen.getByLabelText('Senha'), 'strong-password')
    await user.type(screen.getByLabelText('Nome do seu negócio'), 'Meu negócio')
    await user.click(screen.getByRole('button', { name: 'Criar meu acesso' }))
    await waitFor(() => expect(signInWithPassword).toHaveBeenCalledWith({ email: 'owner@example.com', password: 'strong-password' }))
    expect(fetch).toHaveBeenLastCalledWith('/api/local/bootstrap', expect.objectContaining({ method: 'POST' }))
  })

  it('on retry after closed bootstrap, orients to login instead of generic error (finding 6.2)', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: 'empty' }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'O primeiro acesso local já foi configurado.' }), { status: 409 }),
      )
    vi.stubGlobal('fetch', fetch)
    const user = userEvent.setup()
    render(<LocalFirstRun />)
    await screen.findByRole('heading', { name: 'Seu primeiro acesso' })
    await user.type(screen.getByLabelText('E-mail'), 'owner@example.com')
    await user.type(screen.getByLabelText('Senha'), 'strong-password')
    await user.type(screen.getByLabelText('Nome do seu negócio'), 'Meu negócio')
    await user.click(screen.getByRole('button', { name: 'Criar meu acesso' }))

    const hint = await screen.findByTestId('first-run-use-login')
    expect(hint).toHaveTextContent(/Use o formulário Entrar/i)
    expect(screen.queryByRole('heading', { name: 'Seu primeiro acesso' })).not.toBeInTheDocument()
    expect(screen.queryByText(/Não foi possível criar seu acesso agora/i)).not.toBeInTheDocument()
  })

  it('detects already-configured messages', () => {
    expect(isAlreadyConfiguredError('O primeiro acesso local já foi configurado.')).toBe(true)
    expect(isAlreadyConfiguredError('network timeout')).toBe(false)
  })
})
