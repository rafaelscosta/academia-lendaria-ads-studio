import { useEffect, useState } from 'react'
import { Alert, Button, Input, Label } from '@/lib/lendaria-ds'
import { createLocalBootstrap, getLocalBootstrapStatus } from '@/lib/local-bootstrap'
import { supabase } from '@/lib/supabase'

/**
 * First-run local (finding 6.2 — 23.W5.1).
 *
 * Após bootstrap fechado (conta já existe), o catch genérico antigo gerava loop
 * de recriação. Agora orientamos login e paramos de oferecer "criar de novo".
 */
export function LocalFirstRun() {
  const [status, setStatus] = useState<'loading' | 'empty' | 'hidden' | 'use_login'>('loading')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [workspaceName, setWorkspaceName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let mounted = true
    getLocalBootstrapStatus().then((result) => {
      if (!mounted) return
      setStatus(result?.status === 'empty' ? 'empty' : 'hidden')
    }).catch(() => {
      if (mounted) setStatus('hidden')
    })
    return () => { mounted = false }
  }, [])

  if (status === 'loading' || status === 'hidden') return null

  if (status === 'use_login') {
    return (
      <section className="local-first-run" aria-labelledby="local-first-run-login-hint">
        <Alert variant="info" data-testid="first-run-use-login">
          <span id="local-first-run-login-hint">
            {info
              ?? 'Este ambiente já tem um acesso. Use o formulário Entrar abaixo com seu e-mail e senha.'}
          </span>
        </Alert>
      </section>
    )
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setInfo(null)
    setSubmitting(true)
    try {
      await createLocalBootstrap({ email, password, workspaceName })
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })
      if (signInError) {
        setInfo('Acesso criado. Use o formulário Entrar abaixo com o mesmo e-mail e senha.')
        setStatus('use_login')
        setSubmitting(false)
        return
      }
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : ''
      if (isAlreadyConfiguredError(message)) {
        setInfo(
          'Este ambiente já tem um acesso configurado. Use o formulário Entrar abaixo com seu e-mail e senha — não é necessário criar de novo.',
        )
        setStatus('use_login')
        setSubmitting(false)
        return
      }
      setError(
        message && message.length < 180
          ? message
          : 'Não foi possível criar seu acesso agora. Os dados preenchidos continuam aqui; tente novamente.',
      )
      setSubmitting(false)
    }
  }

  return (
    <section className="local-first-run" aria-labelledby="local-first-run-title">
      <div className="local-first-run__header">
        <h2 id="local-first-run-title">Seu primeiro acesso</h2>
        <p>Preencha seus dados para entrar e criar o primeiro projeto.</p>
      </div>
      <form onSubmit={handleSubmit} className="local-first-run__form">
        <div><Label htmlFor="first-run-email">E-mail</Label><Input id="first-run-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></div>
        <div><Label htmlFor="first-run-password">Senha</Label><Input id="first-run-password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} /></div>
        <div><Label htmlFor="first-run-workspace">Nome do seu negócio</Label><Input id="first-run-workspace" required minLength={2} value={workspaceName} onChange={(event) => setWorkspaceName(event.target.value)} /></div>
        {error ? <Alert variant="destructive">{error}</Alert> : null}
        <Button type="submit" disabled={submitting}>{submitting ? 'Criando seu acesso…' : error ? 'Tentar novamente' : 'Criar meu acesso'}</Button>
      </form>
    </section>
  )
}

/** Detecta bootstrap já fechado / conta já existente (finding 6.2). */
export function isAlreadyConfiguredError(message: string): boolean {
  const m = message.toLowerCase()
  return (
    m.includes('já foi configurado')
    || m.includes('ja foi configurado')
    || m.includes('already')
    || m.includes('closed')
    || m.includes('não é mais possível')
    || m.includes('nao e mais possivel')
  )
}
