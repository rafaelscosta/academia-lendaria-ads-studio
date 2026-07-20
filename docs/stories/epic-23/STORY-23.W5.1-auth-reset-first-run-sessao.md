---
status: Done
story_id: "23.W5.1"
title: "Auth: reset de senha, first-run e sessão"
epic: 23
wave: "W5"
master_plan_ref: "AH-20"
master_phase: "AUDIT-HARDENING"
effort: "7h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W2.4"]
accountable: "Pedro Valério"
human_gate: false
hill_phase: done
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/src/components/login-form.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/local-first-run.tsx"
  - "apps/academia-lendaria-ads-studio/src/hooks/use-auth.ts"
  - "apps/academia-lendaria-ads-studio/supabase/config.toml"
  - "docs/stories/epic-23/**"
audit_findings: ["6.1", "6.2", "6.3", "6.4", "6.5"]
post_pilot: false
---

# STORY-23.W5.1 — Auth: reset de senha, first-run e sessão

> **Status:** Done
> **Estimated effort:** 7h
> **Depends on:** 23.W2.4
> **Master plan:** AH-20 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 6.1, 6.2, 6.3, 6.4, 6.5

## Executor Assignment

```yaml
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Done |
| **Effort** | 7h |
| **Executor** | @dev |
| **Quality Gate** | @qa |
| **depends_on** | 23.W2.4 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-20 |
| **Wave** | W5 |
| **file_scope** | shared |
| **human_gate** | False |
| **hill_phase** | done |

## Objetivo

Fluxo esqueci minha senha + tela nova senha; corrigir loop first-run; copy de login orientada; aviso de sessão expirada; guard demo password fora de prod.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [x] Link de reset + fluxo update password funcional em Supabase local (Inbucket).
2. [x] Retry após bootstrap não mostra erro genérico — orienta login quando conta já existe; teste de regressão.
3. [x] Mensagens de login com próximo passo.
4. [x] SIGNED_OUT/expiração exibe aviso.
5. [x] Demo password não vaza para build de produção hospedada (guard/flag).

## Tasks

- [x] Reset UI + routes.
- [x] Fix local-first-run catch.
- [x] Session toast.
- [x] Tests.

## Dev Notes

Infra já pronta; gap frontend.

### Fora de escopo

- Topologia multi-tenant Epic22 W6.

### Rollback

Remover rotas reset; restaurar first-run.

## Testes requeridos

- local-first-run retry regression.
- login-form copy.
- reset happy path unit/mock.

## Riscos

- redirect_urls http/https mismatch — alinhar config.toml.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/src/components/login-form.tsx`
- `apps/academia-lendaria-ads-studio/src/components/local-first-run.tsx`
- `apps/academia-lendaria-ads-studio/src/hooks/use-auth.ts`
- `apps/academia-lendaria-ads-studio/supabase/config.toml`
- `docs/stories/epic-23/**`

## Dev Agent Record

### Agent Model Used

Grok 4.5 (sinkra-full-cycle / supervised wave W5 · AUTH-1)

### Debug Log References

- Fan-in base `55ba597522a0880e8d48eb9f373a155f9e770e9a` already ancestor of worktree HEAD.
- Dep `23.W2.4` Done confirmed in `epic-23-state.json`.
- `npm ci` + vitest (14) + `tsc -b` exit 0.

### Completion Notes List

- AC1: LoginForm modes `forgot` / `forgot_sent` / `update_password`; `resetPasswordForEmail` + `updateUser`; config.toml redirect allow-list for 3000/5173 http+https.
- AC2: LocalFirstRun maps closed bootstrap to `use_login` hint (no generic recreate loop).
- AC3: `mapLoginError` with next-step CTAs.
- AC4: `useAuth` sets `session_expired` notice on SIGNED_OUT after active session; LoginForm warning Alert.
- AC5: `demo-mode` disables DEMO_AUTH and empties DEMO_PASSWORD on production builds; LoginForm hides credentials when PROD.
- Recovery UI uses passwordRecovery flag (session hidden) so update form appears without new route file outside primary scope.

### File List

| Path | Operação |
|---|---|
| `apps/academia-lendaria-ads-studio/src/components/login-form.tsx` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/components/login-form.test.tsx` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/components/local-first-run.tsx` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/components/local-first-run.test.tsx` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/hooks/use-auth.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/hooks/use-auth.test.ts` | ADD |
| `apps/academia-lendaria-ads-studio/src/lib/demo-mode.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/lib/demo-mode.production-guard.test.ts` | ADD |
| `apps/academia-lendaria-ads-studio/supabase/config.toml` | MODIFY |
| `docs/qa/gates/23.W5.1-auth-reset-first-run-sessao.yml` | ADD |
| `docs/stories/epic-23/STORY-23.W5.1-auth-reset-first-run-sessao.md` | MODIFY |
| `docs/stories/epic-23/epic-23-state.json` | MODIFY (nó 23.W5.1 apenas) |

## QA Results

```yaml
qa_results:
  story_id: "23.W5.1"
  verdict: PASS
  score: 92
  findings: []
  all_acs_verified: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-20T03:42:00Z"
  gate_file: "docs/qa/gates/23.W5.1-auth-reset-first-run-sessao.yml"
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W5.1"
  verdict: PASS
  score: 92
  findings: []
  all_acs_verified: true
  dev_agent_record_complete: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-20T03:42:00Z"
  tools_executed:
    - "vitest run (login-form, local-first-run, use-auth, demo-mode.production-guard) — 14 passed"
    - "tsc -b — exit 0"
    - "git diff --check — clean"
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-20 | @po (Pax / Grok) | Validated for Wave W5 — Draft → Ready (GO real; preflight only; AUTH-1). |
| 2026-07-20 | @dev (Grok) | Implemented ACs 1–5 (findings 6.1–6.5); tests green; commit 2157287. |
| 2026-07-20 | @qa (Grok) | QG PASS score 92; gate file written; all ACs verified. |
| 2026-07-20 | @po (Grok) | Close: status → Done, hill_phase → done; AUTH-1 local only. |
