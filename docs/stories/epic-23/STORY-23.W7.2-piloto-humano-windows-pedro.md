---
status: Draft
story_id: "23.W7.2"
title: "Piloto humano Windows com Pedro"
epic: 23
wave: "W7"
master_plan_ref: "AH-32"
master_phase: "AUDIT-HARDENING"
effort: "4h"
deploy_type: none
task_mode: EXECUTAR
executor: "@qa"
quality_gate: "@po"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W7.1"]
accountable: "Pedro Valério"
human_gate: true
file_scope: shared
touched_paths:
  - "docs/stories/epic-23/evidence/**"
  - "docs/stories/epic-23/epic-23-state.json"
audit_findings: []
post_pilot: false
---

# STORY-23.W7.2 — Piloto humano Windows com Pedro

> **Status:** Draft
> **Estimated effort:** 4h
> **Depends on:** 23.W7.1
> **Master plan:** AH-32 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:**

## Executor Assignment

```yaml
executor: "@qa"
quality_gate: "@po"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Draft |
| **Effort** | 4h |
| **Executor** | @qa |
| **Quality Gate** | @po |
| **depends_on** | 23.W7.1 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-32 |
| **Wave** | W7 |
| **file_scope** | shared |
| **human_gate** | True |

## Objetivo

Pedro executa checklist Windows sem assistência de dev: instalar/start, ver projetos, recognition de artefatos, skill run, painel semanal básico, CF doctor. Registrar GO/NO_GO real.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [ ] Checklist humano preenchido por Pedro (não pelo agente).
2. [ ] GO ou NO_GO explícito com achados P0/P1.
3. [ ] Agente não inventa outcome; status permanece AwaitingHuman até evidência.
4. [ ] HB-WINDOWS-PILOT-PEDRO fecha só com evidência assinada.

## Tasks

- [ ] Publicar checklist.
- [ ] Aguardar sessão.
- [ ] Registrar veredito quando existir.

## Dev Notes

Gate humano real.

### Fora de escopo

- Correções de código (voltam waves).

### Rollback

N/A

## Testes requeridos

- Checklist items.

## Riscos

- Agenda humana.

## Human Gate

**HB-WINDOWS-PILOT-PEDRO** — somente Pedro Valério pode declarar GO/NO_GO. Agentes não preenchem resultado do piloto.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `docs/stories/epic-23/evidence/**`
- `docs/stories/epic-23/epic-23-state.json`


## Package Materialization (PO prep — 2026-07-20)

> **Não é GO. Não é sessão. Não fecha HB-WINDOWS-PILOT-PEDRO.**

Pacote humano materializado sob `docs/stories/epic-23/evidence/`:

| Artefato | Path |
|---|---|
| Checklist Windows (resultado vazio) | `W7.2-WINDOWS-PILOT-CHECKLIST-PEDRO.md` |
| Runbook + handoff Pedro | `W7.2-WINDOWS-PILOT-RUNBOOK-AND-HANDOFF.md` |
| Prep / validação de pacote | `W7.2-PILOT-PACKAGE-VALIDATE-2026-07-20.md` |

**Status da story:** permanece **Draft** (não Ready para worker agente).  
**Sessão humana:** `NOT_STARTED`.  
**Outcome / GO / NO_GO:** **não inventados** — só Pedro preenche após sessão real.  
**HB-WINDOWS-PILOT-PEDRO:** **OPEN**.  
**Pré-condição 23.W7.1:** **SATISFEITA** — Done + integrada no HEAD local `842af281a8f7f8f6b665d368b1fc898fa59e03cc` (`wave/23-7/automation-integration`).  
**Pré-condição de host:** ambiente Windows real do Pedro (ainda pendente de sessão).  
**Meta publish:** **OFF**. **23.W7.3:** **BLOCKED_UNTIL_W7_2_GO**. **AUTH-1:** local only.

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
  story_id: "23.W7.2"
  verdict: PENDING
  score: null
  findings: []
  all_acs_verified: false
  reviewed_by: "@po"
  reviewed_at: null
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W7.2"
  verdict: PENDING
  score: null
  findings: []
  all_acs_verified: false
  dev_agent_record_complete: false
  reviewed_by: "@po"
  reviewed_at: null
  tools_executed: []
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-20 | @po (Grok) | Pacote/runbook Windows materializado+validado (prep only); status permanece Draft; HB-WINDOWS OPEN; sem GO/sessão inventados; sem worker humano. |
