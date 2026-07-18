---
status: Ready
story_id: "23.W2.1"
title: "Abertura segura cross-platform sem O_NOFOLLOW (3 sítios)"
epic: 23
wave: "W2"
master_plan_ref: "AH-06"
master_phase: "AUDIT-HARDENING"
effort: "8h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W1.5"]
accountable: "Pedro Valério"
human_gate: false
file_scope: exclusive
touched_paths:
  - "apps/academia-lendaria-ads-studio/server/artifact-fs-worker.ts"
  - "apps/academia-lendaria-ads-studio/server/creative-factory/storage.ts"
  - "apps/academia-lendaria-ads-studio/server/external-research/media-intake.ts"
  - "docs/stories/epic-23/**"
audit_findings: ["8.1"]
post_pilot: false
---

# STORY-23.W2.1 — Abertura segura cross-platform sem O_NOFOLLOW (3 sítios)

> **Status:** Ready
> **Estimated effort:** 8h
> **Depends on:** 23.W1.5
> **Master plan:** AH-06 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 8.1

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
| **Effort** | 8h |
| **Executor** | @dev |
| **Quality Gate** | @qa |
| **depends_on** | 23.W1.5 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-06 |
| **Wave** | W2 |
| **file_scope** | exclusive |
| **human_gate** | False |

## Objetivo

Substituir o gate que exige fs.constants.O_NOFOLLOW por abertura segura multi-OS (stat+realpath / sem seguir symlink) nos 3 sítios, preservando fail-closed contra symlink escape.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [ ] Em runtime sem O_NOFOLLOW, leitura/gravação/promoção de artefato e assets CF não lançam 'O_NOFOLLOW não é suportado'.
2. [ ] Symlink escape para fora de projectsRoot continua bloqueado (teste negativo).
3. [ ] Os 3 sítios usam helper compartilhado ou padrão idêntico documentado.
4. [ ] Testes unitários do worker cobrem win32-sim (sem constant) e *nix com constant.

## Tasks

- [ ] Extrair openNoFollowSafe.
- [ ] Aplicar nos 3 sítios.
- [ ] Testes de confinamento.

## Dev Notes

Showstopper Windows. Coordenar com 8.8 (normalização) em W2.2 se necessário.

### Fora de escopo

- Spawn .cmd.
- Python path.

### Rollback

Restaurar assertNoFollowSupport anterior.

## Testes requeridos

- Worker FS unit tests platform matrix.
- CF storage open path.

## Riscos

- Regressão de segurança se realpath mal normalizado — exigir QG @qa com casos symlink.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/server/artifact-fs-worker.ts`
- `apps/academia-lendaria-ads-studio/server/creative-factory/storage.ts`
- `apps/academia-lendaria-ads-studio/server/external-research/media-intake.ts`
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
  story_id: "23.W2.1"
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
  story_id: "23.W2.1"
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
| 2026-07-18 | @po (Grok) | PO validate GO pós-W1 (HEAD f08db3f); promove Draft → Ready para wave W2. |
