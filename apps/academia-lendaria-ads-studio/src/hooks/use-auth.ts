import { useEffect, useState } from 'react';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { DEMO_AUTH_ENABLED, DEMO_AUTH_EVENT, getDemoSession } from '@/lib/demo-mode';
import { supabase } from '@/lib/supabase';

/**
 * Sessão do usuário (AC1 — STORY-AL-ADS-1.2; hardened 23.W5.1 findings 6.1/6.5).
 *
 * Fonte da verdade da sessão é o próprio `supabase-js` (persistida + auto-refresh).
 * Este hook só espelha o estado reativo: `loading` cobre o boot inicial; o
 * `onAuthStateChange` mantém o React em sincronia com login/logout/refresh.
 *
 * Em PASSWORD_RECOVERY, o cliente Supabase mantém a sessão de recovery, mas o
 * React expõe `session: null` + `passwordRecovery: true` para forçar a UI de
 * nova senha no LoginForm (sem rota dedicada fora do file_scope).
 */

const SESSION_NOTICE_KEY = 'al-ads-studio.session-notice';

export type SessionNotice =
  | 'session_expired'
  | 'signed_out'
  | null;

export interface UseAuthResult {
  session: Session | null;
  loading: boolean;
  /** True quando o usuário chegou via link de recovery (esqueci senha). */
  passwordRecovery: boolean;
  /** Aviso honesto de sessão expirada / sign-out forçado (finding 6.5). */
  sessionNotice: SessionNotice;
  clearSessionNotice: () => void;
  clearPasswordRecovery: () => void;
}

function readStoredNotice(): SessionNotice {
  if (typeof window === 'undefined') return null;
  const raw = window.sessionStorage.getItem(SESSION_NOTICE_KEY);
  if (raw === 'session_expired' || raw === 'signed_out') return raw;
  return null;
}

function writeStoredNotice(notice: SessionNotice) {
  if (typeof window === 'undefined') return;
  if (!notice) {
    window.sessionStorage.removeItem(SESSION_NOTICE_KEY);
    return;
  }
  window.sessionStorage.setItem(SESSION_NOTICE_KEY, notice);
}

function urlLooksLikeRecovery(): boolean {
  if (typeof window === 'undefined') return false;
  const blob = `${window.location.hash}${window.location.search}`;
  return /type=recovery/i.test(blob);
}

export function useAuth(): UseAuthResult {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [passwordRecovery, setPasswordRecovery] = useState(false);
  const [sessionNotice, setSessionNotice] = useState<SessionNotice>(() => readStoredNotice());

  const clearSessionNotice = () => {
    writeStoredNotice(null);
    setSessionNotice(null);
  };

  const clearPasswordRecovery = () => {
    setPasswordRecovery(false);
  };

  useEffect(() => {
    if (DEMO_AUTH_ENABLED) {
      const syncDemoSession = () => {
        setSession(getDemoSession());
        setLoading(false);
        setPasswordRecovery(false);
      };
      syncDemoSession();
      window.addEventListener(DEMO_AUTH_EVENT, syncDemoSession);
      return () => window.removeEventListener(DEMO_AUTH_EVENT, syncDemoSession);
    }

    let mounted = true;
    let hadSession = false;

    const applyAuthEvent = (event: AuthChangeEvent | 'PASSWORD_RECOVERY', next: Session | null) => {
      if (!mounted) return;

      const recoveryEvent = event === 'PASSWORD_RECOVERY';
      const recoveryFromUrl =
        Boolean(next)
        && urlLooksLikeRecovery()
        && (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION');

      if ((recoveryEvent || recoveryFromUrl) && next) {
        setPasswordRecovery(true);
        // Mantém a sessão no cliente Supabase para updateUser, mas oculta do app
        // até a nova senha ser definida — LoginForm assume a UI de update.
        setSession(null);
        hadSession = false;
        setLoading(false);
        return;
      }

      if (event === 'SIGNED_OUT') {
        if (hadSession) {
          const notice: SessionNotice = 'session_expired';
          writeStoredNotice(notice);
          setSessionNotice(notice);
        }
        hadSession = false;
        setPasswordRecovery(false);
        setSession(null);
        setLoading(false);
        return;
      }

      if (next) {
        hadSession = true;
        setPasswordRecovery(false);
        setSession(next);
      } else {
        setSession(null);
      }
      setLoading(false);
    };

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      if (data.session && urlLooksLikeRecovery()) {
        applyAuthEvent('PASSWORD_RECOVERY', data.session);
        return;
      }
      if (data.session) hadSession = true;
      setSession(data.session);
      setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, next) => {
      applyAuthEvent(event, next);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return {
    session,
    loading,
    passwordRecovery,
    sessionNotice,
    clearSessionNotice,
    clearPasswordRecovery,
  };
}

/** Mensagem amigável do aviso de sessão (finding 6.5). */
export function sessionNoticeMessage(notice: SessionNotice): string | null {
  if (notice === 'session_expired') {
    return 'Sua sessão expirou ou foi encerrada. Entre novamente para continuar.';
  }
  if (notice === 'signed_out') {
    return 'Você saiu da conta. Entre novamente quando quiser continuar.';
  }
  return null;
}
