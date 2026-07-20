import { useState } from 'react';
import type { FormEvent } from 'react';
import { Button, Card, CardHeader, CardTitle, CardDescription, CardContent, Input, Label, Alert } from '@/lib/lendaria-ds';
import { DEMO_AUTH_ENABLED, DEMO_EMAIL, DEMO_PASSWORD, signInDemo } from '@/lib/demo-mode';
import { supabase } from '@/lib/supabase';
import { LocalFirstRun } from '@/components/local-first-run';
import { sessionNoticeMessage, useAuth } from '@/hooks/use-auth';

type LoginMode = 'login' | 'forgot' | 'forgot_sent' | 'update_password';

/**
 * Login + reset de senha + update password (AC1–AC5 — STORY-23.W5.1).
 *
 * - Email/senha via Supabase Auth.
 * - Fluxo "esqueci minha senha" → resetPasswordForEmail (Inbucket no local).
 * - Fluxo update password quando useAuth.passwordRecovery (link do e-mail).
 * - Copy de erro com próximo passo (finding 6.3).
 * - Aviso de sessão expirada (finding 6.5).
 * - Demo password nunca exibido em build de produção hospedada (finding 6.4).
 */
export function LoginForm() {
  const {
    passwordRecovery,
    sessionNotice,
    clearSessionNotice,
    clearPasswordRecovery,
  } = useAuth();

  const [mode, setMode] = useState<LoginMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const effectiveMode: LoginMode = passwordRecovery ? 'update_password' : mode;

  /** Demo credentials only outside production builds (finding 6.4). */
  const showDemoCredentials = DEMO_AUTH_ENABLED && import.meta.env.PROD !== true;
  const allowDemoSignIn = DEMO_AUTH_ENABLED && import.meta.env.PROD !== true;

  const noticeText = sessionNoticeMessage(sessionNotice);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setInfo(null);
    clearSessionNotice();
    setSubmitting(true);

    if (allowDemoSignIn) {
      if (!signInDemo(email, password)) {
        setError('Credenciais demo inválidas. Use o e-mail e a senha mostrados no aviso de demo local.');
        setSubmitting(false);
      }
      return;
    }

    if (DEMO_AUTH_ENABLED && import.meta.env.PROD) {
      setError('Modo demo desativado em builds de produção. Use autenticação real (Supabase).');
      setSubmitting(false);
      return;
    }

    const { error: err } = await supabase.auth.signInWithPassword({ email, password });
    if (err) {
      setError(mapLoginError(err.message));
      setSubmitting(false);
    }
    // Sucesso: use-auth reage via onAuthStateChange.
  }

  async function handleForgot(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setInfo(null);
    setSubmitting(true);

    const redirectTo = typeof window !== 'undefined'
      ? `${window.location.origin}/projects`
      : undefined;

    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo,
    });

    if (err) {
      setError(mapResetError(err.message));
      setSubmitting(false);
      return;
    }

    setMode('forgot_sent');
    setInfo(
      'Se existir uma conta com esse e-mail, enviamos o link de redefinição. No ambiente local, abra o Inbucket (porta 54324) para ver a mensagem.',
    );
    setSubmitting(false);
  }

  async function handleUpdatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setInfo(null);

    if (password.length < 8) {
      setError('A nova senha deve ter pelo menos 8 caracteres.');
      return;
    }
    if (password !== passwordConfirm) {
      setError('As senhas não coincidem. Digite a mesma senha nos dois campos.');
      return;
    }

    setSubmitting(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    if (err) {
      setError(mapResetError(err.message));
      setSubmitting(false);
      return;
    }

    clearPasswordRecovery();
    // Sessão de recovery vira sessão normal; puxar estado atual.
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      // onAuthStateChange também reage; reload limpa hash de recovery da URL.
      if (typeof window !== 'undefined' && window.location.hash) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
      window.location.assign('/projects');
      return;
    }

    setInfo('Senha atualizada. Entre com a nova senha.');
    setMode('login');
    setPassword('');
    setPasswordConfirm('');
    setSubmitting(false);
  }

  return (
    <main style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: '2rem' }}>
      <Card style={{ width: '100%', maxWidth: '24rem' }}>
        <CardHeader>
          <CardTitle>Academia Lendária Ads Studio</CardTitle>
          <CardDescription>
            {effectiveMode === 'update_password'
              ? 'Defina uma nova senha para continuar.'
              : effectiveMode === 'forgot' || effectiveMode === 'forgot_sent'
                ? 'Recupere o acesso à sua conta.'
                : 'Entre para continuar seu projeto de marketing.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {noticeText ? (
            <Alert variant="warning" style={{ marginBottom: '1rem' }} data-testid="session-notice">
              {noticeText}
            </Alert>
          ) : null}

          {effectiveMode === 'login' && !allowDemoSignIn ? <LocalFirstRun /> : null}

          {showDemoCredentials ? (
            <Alert variant="info" style={{ marginBottom: '1rem' }} data-testid="demo-credentials">
              Demo local: {DEMO_EMAIL} / {DEMO_PASSWORD}
            </Alert>
          ) : null}

          {DEMO_AUTH_ENABLED && import.meta.env.PROD ? (
            <Alert variant="warning" style={{ marginBottom: '1rem' }} data-testid="demo-prod-guard">
              Modo demo bloqueado em produção hospedada. Credenciais de demonstração não são expostas.
            </Alert>
          ) : null}

          {effectiveMode === 'login' ? (
            <form onSubmit={handleLogin} style={{ display: 'grid', gap: '1rem' }}>
              <div style={{ display: 'grid', gap: '0.375rem' }}>
                <Label htmlFor="email">E-mail</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div style={{ display: 'grid', gap: '0.375rem' }}>
                <Label htmlFor="password">Senha</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              {error ? (
                <Alert variant="destructive" data-testid="login-error">{error}</Alert>
              ) : null}
              {info ? <Alert variant="info">{info}</Alert> : null}
              <Button type="submit" variant="default" disabled={submitting}>
                {submitting ? 'Entrando…' : 'Entrar'}
              </Button>
              {!allowDemoSignIn ? (
                <Button
                  type="button"
                  variant="ghost"
                  data-testid="forgot-password-link"
                  onClick={() => {
                    setError(null);
                    setInfo(null);
                    setMode('forgot');
                  }}
                >
                  Esqueci minha senha
                </Button>
              ) : null}
            </form>
          ) : null}

          {effectiveMode === 'forgot' || effectiveMode === 'forgot_sent' ? (
            <form onSubmit={handleForgot} style={{ display: 'grid', gap: '1rem' }}>
              <div style={{ display: 'grid', gap: '0.375rem' }}>
                <Label htmlFor="reset-email">E-mail da conta</Label>
                <Input
                  id="reset-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={effectiveMode === 'forgot_sent'}
                />
              </div>
              {error ? (
                <Alert variant="destructive">{error}</Alert>
              ) : null}
              {info ? (
                <Alert variant="success" data-testid="reset-sent">{info}</Alert>
              ) : null}
              {effectiveMode === 'forgot' ? (
                <Button type="submit" variant="default" disabled={submitting}>
                  {submitting ? 'Enviando…' : 'Enviar link de redefinição'}
                </Button>
              ) : null}
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setError(null);
                  setInfo(null);
                  setMode('login');
                }}
              >
                Voltar ao login
              </Button>
            </form>
          ) : null}

          {effectiveMode === 'update_password' ? (
            <form onSubmit={handleUpdatePassword} style={{ display: 'grid', gap: '1rem' }} data-testid="update-password-form">
              <div style={{ display: 'grid', gap: '0.375rem' }}>
                <Label htmlFor="new-password">Nova senha</Label>
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <div style={{ display: 'grid', gap: '0.375rem' }}>
                <Label htmlFor="new-password-confirm">Confirmar nova senha</Label>
                <Input
                  id="new-password-confirm"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={passwordConfirm}
                  onChange={(e) => setPasswordConfirm(e.target.value)}
                />
              </div>
              {error ? (
                <Alert variant="destructive">{error}</Alert>
              ) : null}
              {info ? <Alert variant="info">{info}</Alert> : null}
              <Button type="submit" variant="default" disabled={submitting}>
                {submitting ? 'Salvando…' : 'Salvar nova senha'}
              </Button>
            </form>
          ) : null}
        </CardContent>
      </Card>
    </main>
  );
}

/** Copy de login com próximo passo (finding 6.3). */
export function mapLoginError(raw: string): string {
  const m = raw.toLowerCase();
  if (m.includes('invalid login') || m.includes('invalid credentials') || m.includes('invalid_credentials')) {
    return 'E-mail ou senha incorretos. Verifique os dados ou use "Esqueci minha senha" para redefinir.';
  }
  if (m.includes('email not confirmed')) {
    return 'Confirme seu e-mail antes de entrar. No local, abra o Inbucket (porta 54324) e use o link de confirmação.';
  }
  if (m.includes('too many requests') || m.includes('rate limit')) {
    return 'Muitas tentativas. Aguarde um minuto e tente de novo.';
  }
  if (m.includes('user not found')) {
    return 'Não encontramos essa conta. Confira o e-mail ou crie o primeiro acesso se o ambiente ainda estiver vazio.';
  }
  return `${raw} Se o problema continuar, use "Esqueci minha senha" ou o primeiro acesso (quando disponível).`;
}

export function mapResetError(raw: string): string {
  const m = raw.toLowerCase();
  if (m.includes('rate limit') || m.includes('too many')) {
    return 'Limite de e-mails atingido. Aguarde e tente novamente (no local, o Inbucket ainda mostra mensagens anteriores).';
  }
  if (m.includes('same password') || m.includes('should be different')) {
    return 'Escolha uma senha diferente da atual.';
  }
  return `${raw} Tente de novo ou volte ao login.`;
}
