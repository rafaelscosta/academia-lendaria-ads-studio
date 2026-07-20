---
status: Ready
story_id: "23.W5.4"
title: "Campos ricos por espécie e mecanismos do catálogo"
epic: 23
wave: "W5"
master_plan_ref: "AH-23"
master_phase: "AUDIT-HARDENING"
effort: "7h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W5.3"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/server/creative-factory/runner.ts"
  - "apps/academia-lendaria-ads-studio/src/components/real-creative-factory.tsx"
  - "docs/stories/epic-23/**"
audit_findings: ["5.6", "5.7"]
post_pilot: true
---

# STORY-23.W5.4 — Campos ricos por espécie e mecanismos do catálogo

> **POST_PILOTO:** extensão não bloqueante do GO Windows / re-entry Epic 22. Pode esperar após 23.W7.2 se capacidade limitada.

> **Status:** Ready
> **Estimated effort:** 7h
> **Depends on:** 23.W5.3
> **Master plan:** AH-23 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 5.6, 5.7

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
| **depends_on** | 23.W5.3 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-23 |
| **Wave** | W5 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Propagar campos de espécie (chat/tweet/ugc/didactic) e seleção de mecanismos por catálogo até campaign.yaml — extensão POST_PILOTO.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [ ] Finalistas com estrutura rica geram campaign.yaml com campos da espécie.
2. [ ] Mecanismos selecionáveis (não só index%6) quando catálogo disponível.
3. [ ] Sem regressão no single-image default.

## Tasks

- [ ] Estender contrato finalista.
- [ ] Adapter yaml.
- [ ] UI fields mínimos.

## Dev Notes

POST_PILOTO: não bloqueia 23.W7.2.

### Fora de escopo

- Carousel completo.

### Rollback

Voltar defaults index%6.

## Testes requeridos

- Adapter unit per species.

## Riscos

- Escopo UI grande — MVP fields only.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/server/creative-factory/runner.ts`
- `apps/academia-lendaria-ads-studio/src/components/real-creative-factory.tsx`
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
  story_id: "23.W5.4"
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
  story_id: "23.W5.4"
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
