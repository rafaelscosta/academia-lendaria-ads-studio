---
status: Ready
story_id: "23.W1.1"
title: "Unificar pin/lock de contratos públicos da jornada"
epic: 23
wave: "W1"
master_plan_ref: "AH-01"
master_phase: "AUDIT-HARDENING"
effort: "6h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: []
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "scripts/generate-skill-catalog.mjs"
  - "apps/academia-lendaria-ads-studio/server/project-status/**"
  - "apps/academia-lendaria-ads-studio/src/lib/project-status.ts"
  - "apps/academia-lendaria-ads-studio/shared/**"
  - "data/**"
  - "docs/stories/epic-23/**"
audit_findings: ["7.1"]
post_pilot: false
---

# STORY-23.W1.1 — Unificar pin/lock de contratos públicos da jornada

> **Status:** Ready
> **Estimated effort:** 6h
> **Depends on:** none
> **Master plan:** AH-01 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 7.1

## Executor Assignment

```yaml
executor: "@dev"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Ready |
| **Effort** | 6h |
| **Executor** | @dev |
| **Quality Gate** | @architect |
| **depends_on** | none |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-01 |
| **Wave** | W1 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Eliminar os três literais de hash pinados independentemente (gerador, servidor, cliente) e emitir um único módulo/lock importável, com comando de re-pin atômico.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [ ] Existe uma única fonte de verdade para publicRelease/catalogSha256/rulesSha256 consumida por gerador, servidor e cliente (sem literais triplicados).
2. [ ] Comando documentado (ex.: contracts:release / generate-skill-catalog) re-pina atomicamente; falha se catálogo/rules divergirem do lock.
3. [ ] Teste ou smoke prova que divergência intencional falha o build; pin coerente passa.
4. [ ] Nenhuma mudança de regra de negócio de readiness além do mecanismo de pin.
5. [ ] File List real e evidência em docs/stories/epic-23/evidence/.

## Tasks

- [ ] Mapear os 3 pontos PINNED/PUBLIC_* no HEAD e extrair contrato único gerado.
- [ ] Fazer servidor e cliente importarem o módulo gerado (ou shared).
- [ ] Documentar fluxo de release de contratos no README/AGENTS ou docs/stories/epic-23.
- [ ] Adicionar/ajustar teste de mismatch e rodar typecheck/testes locais afetados.

## Dev Notes

Alavancagem máxima (triagem 7.1). Pré-requisito prático de 23.W1.2–W1.5. Não alterar globs/skills nesta story.

### Fora de escopo

- Alinhar globs de skills (W1.3/W1.4).
- Fail-soft da UI (W1.5).

### Rollback

Reverter módulo único e restaurar literais pinados anteriores do commit pré-story; revalidar snapshot journey.

## Testes requeridos

- Unit/contract: pin mismatch fails; pin match accepts snapshot mínimo.
- typecheck nos packages tocados.

## Riscos

- Quebrar jornada se pin divergir durante a migração.
- Caminhos de import client/server distintos.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `scripts/generate-skill-catalog.mjs`
- `apps/academia-lendaria-ads-studio/server/project-status/**`
- `apps/academia-lendaria-ads-studio/src/lib/project-status.ts`
- `apps/academia-lendaria-ads-studio/shared/**`
- `data/**`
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
  story_id: "23.W1.1"
  verdict: PENDING
  score: null
  findings: []
  all_acs_verified: false
  reviewed_by: "@architect"
  reviewed_at: null
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W1.1"
  verdict: PENDING
  score: null
  findings: []
  all_acs_verified: false
  dev_agent_record_complete: false
  reviewed_by: "@architect"
  reviewed_at: null
  tools_executed: []
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Ready. |
