---
status: Ready
story_id: "23.W2.4"
title: "Preflight, env, porta, tmp e projectsRoot no launcher"
epic: 23
wave: "W2"
master_plan_ref: "AH-09"
master_phase: "AUDIT-HARDENING"
effort: "7h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@devops"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W2.2", "23.W2.3"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "scripts/marketing-studio.mjs"
  - "packages/marketing-studio/**"
  - "apps/academia-lendaria-ads-studio/.env.example"
  - "apps/academia-lendaria-ads-studio/server/composition/runtime-composition.ts"
  - "apps/academia-lendaria-ads-studio/server/local-skill-runner.ts"
  - "docs/stories/epic-23/**"
audit_findings: ["1.2", "8.5", "8.6", "8.7", "8.9", "8.10", "8.11"]
post_pilot: false
---

# STORY-23.W2.4 — Preflight, env, porta, tmp e projectsRoot no launcher

> **Status:** Ready
> **Estimated effort:** 7h
> **Depends on:** 23.W2.2, 23.W2.3
> **Master plan:** AH-09 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 1.2, 8.5, 8.6, 8.7, 8.9, 8.10, 8.11

## Executor Assignment

```yaml
executor: "@dev"
quality_gate: "@devops"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Ready |
| **Effort** | 7h |
| **Executor** | @dev |
| **Quality Gate** | @devops |
| **depends_on** | 23.W2.2, 23.W2.3 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-09 |
| **Wave** | W2 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Launcher respeita COHORT_REPO_ROOT/PROJECTS_ROOT se definidos; preflight checa Python/ImageMagick; alinha porta exemplo; os.tmpdir(); truncamento Codex explícito; mensagens multi-OS; documenta LOCAL_SKILL_RUNNER_ENABLED.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [ ] Se COHORT_REPO_ROOT ou PROJECTS_ROOT estiver no ambiente do usuário antes do start, o launcher não sobrescreve silenciosamente sem documentar precedência (precedência: env usuário > default repoRoot).
2. [ ] Preflight reporta ausência de Python/ImageMagick com remediação macOS e Windows.
3. [ ] .env.example alinhado à porta real do config.toml / injeção do launcher.
4. [ ] TMP usa os.tmpdir() (sem '/tmp' fixo no Windows).
5. [ ] Truncamento de stdout Codex gera erro explícito.
6. [ ] Docs/mensagem Supabase CLI incluem Windows.

## Tasks

- [ ] Ajustar Object.assign/env merge.
- [ ] Checks preflight.
- [ ] tmpdir + truncate error.
- [ ] env.example + copy Windows.

## Dev Notes

1.2 residual de config UI fica em W3.1; aqui só launcher/env.

### Fora de escopo

- UI escolha de pasta (W3.1).
- Secret rotation (W2.5).

### Rollback

Restaurar marketing-studio.mjs e runtime-composition tmp.

## Testes requeridos

- Unit launcher env precedence.
- tmpdir selection test.

## Riscos

- Quebrar start se env inválida — validar path exists.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `scripts/marketing-studio.mjs`
- `packages/marketing-studio/**`
- `apps/academia-lendaria-ads-studio/.env.example`
- `apps/academia-lendaria-ads-studio/server/composition/runtime-composition.ts`
- `apps/academia-lendaria-ads-studio/server/local-skill-runner.ts`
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
  story_id: "23.W2.4"
  verdict: PENDING
  score: null
  findings: []
  all_acs_verified: false
  reviewed_by: "@devops"
  reviewed_at: null
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W2.4"
  verdict: PENDING
  score: null
  findings: []
  all_acs_verified: false
  dev_agent_record_complete: false
  reviewed_by: "@devops"
  reviewed_at: null
  tools_executed: []
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-18 | @po (Grok) | PO validate GO pós-W1 (HEAD f08db3f); promove Draft → Ready para wave W2. |
