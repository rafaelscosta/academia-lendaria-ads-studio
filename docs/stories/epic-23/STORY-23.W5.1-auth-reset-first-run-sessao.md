---
status: Ready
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

> **Status:** Ready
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
| **Status** | Ready |
| **Effort** | 7h |
| **Executor** | @dev |
| **Quality Gate** | @qa |
| **depends_on** | 23.W2.4 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-20 |
| **Wave** | W5 |
| **file_scope** | shared |
| **human_gate** | False |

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

1. [ ] Link de reset + fluxo update password funcional em Supabase local (Inbucket).
2. [ ] Retry após bootstrap não mostra erro genérico — orienta login quando conta já existe; teste de regressão.
3. [ ] Mensagens de login com próximo passo.
4. [ ] SIGNED_OUT/expiração exibe aviso.
5. [ ] Demo password não vaza para build de produção hospedada (guard/flag).

## Tasks

- [ ] Reset UI + routes.
- [ ] Fix local-first-run catch.
- [ ] Session toast.
- [ ] Tests.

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

_Pendente — preencher na execução._

### Debug Log References

_Pendente._

### Completion Notes List

_Pendente._

### File List

_Pendente — listar arquivos realmente tocados._

## QA Results

```yaml
qa_results:
  story_id: "23.W5.1"
  verdict: PENDING
  score: null
  findings: []
  all_acs_verified: false
  reviewed_by: "@qa"
  reviewed_at: null
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W5.1"
  verdict: PENDING
  score: null
  findings: []
  all_acs_verified: false
  dev_agent_record_complete: false
  reviewed_by: "@qa"
  reviewed_at: null
  tools_executed: []
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |

| 2026-07-20 | @po (Pax / Grok) | Validated for Wave W5 — Draft → Ready (GO real; preflight only; AUTH-1). |
