---
status: Ready
story_id: "22.W1.2"
title: "Fechar inventário Epic 17, 20 e 21 com HEAD e bloqueios"
epic: 22
wave: "W1"
master_plan_ref: "MP-02"
master_phase: "P0"
effort: "3h"
deploy_type: none
task_mode: VALIDAR
executor: "@po"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["22.W1.1"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "docs/stories/epic-22/**"
  - "docs/stories/epic-17/epic-17-state.json"
  - "docs/stories/epic-20/epic-20-state.json"
  - "docs/stories/epic-21/epic-21-state.json"
  - "docs/MASTER-PLAN-2026-STUDENT-RELEASE.md"
validation:
  validated_at: "2026-07-17"
  validated_by: "@po (Grok)"
  checklist: "ATM-WE-002 story-validation-10pt"
  score: 9.5
  min_score: 8.0
  verdict: PASS
  notes:
    - "depends_on 22.W1.1 same-wave; sequenced via parallel_groups [[22.W1.1],[22.W1.2]]"
---

# STORY-22.W1.2 — Fechar inventário Epic 17, 20 e 21 com HEAD e bloqueios

> **Status:** Ready
> **Estimated effort:** 3h
> **Depends on:** 22.W1.1
> **Master plan:** MP-02 (P0)
> **Accountable:** Pedro Valério

## Executor Assignment

```yaml
executor: "@po"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Ready |
| **Effort** | 3h |
| **Executor** | @po |
| **Quality Gate** | @architect |
| **depends_on** | 22.W1.1 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | MP-02 |
| **Validation score** | 9.5 / 10 (ATM-WE-002 PASS @po Grok 2026-07-17) |

## Objetivo

Atualizar estados documentados das Epics 17, 20 e 21 com HEAD, evidências e bloqueios reproduzíveis, sem declarar Done o que ainda depende de humano.

## Contexto e reconciliação

- Epic 20: Done + verification PASS em origin/main e local.
- Epic 17: in_progress; W3.2 NO_GO; W4.1/2/3/5 ReadyForHumanPilot; W4.4 InReview FAIL; sessão humana pendente.
- Epic 21: W1–W4 Done; W5.1 Blocked só por piloto humano Pedro; pacote private:true; npm registry 404.
- Não inventar resultado de piloto humano nem autorização jurídica.

## Acceptance Criteria

1. [ ] epic-17-state.json, epic-20-state.json e epic-21-state.json refletem status real (não otimista) com referências a commits/evidências.
2. [ ] Inventário em docs/stories/epic-22/evidence/BASELINE-INVENTORY.md lista Done / InReview / Blocked / ReadyForHumanPilot com fonte.
3. [ ] Bloqueios humanos (Pedro, credencial npm, billing/runner, direitos) estão separados de trabalho automatizável.
4. [ ] Nenhuma story Done pré-existente é reaberta sem evidência de regressão.
5. [ ] Referências cruzadas ao master plan (MP-01..MP-29) e a este epic estão corretas.

## Tasks

- [ ] Ler estados e stories de epic-17/20/21 e origin/main; tabular status vs master plan.
- [ ] Escrever BASELINE-INVENTORY.md com HEAD, gaps (ex.: W4.5 ausente no branch) e bloqueios.
- [ ] Atualizar epic-*-state.json apenas onde o inventário prova divergência documental (sem mudar código).
- [ ] Registrar Change Log e submeter a QG @architect.

## Dev Notes

- Fonte canônica do plano: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`.
- Autoridade: implementação @dev; arquitetura @architect; UX @ux-design-expert; QA @qa; push/PR/merge/deploy somente @devops.
- Pipeline sinkra-wave-execute **nunca** faz `git push`, tag, PR ou merge (AUTH-1).
- Não inventar autorização jurídica, credencial npm, billing/runner, topologia ou resultado de piloto humano.
- Skills canônicas em `.claude/skills/`; espelho `.agents/skills/` não deve divergir se tocado.
- Publicação em plataformas de anúncios permanece ação humana explícita.

### Fora de escopo

- Fechar piloto humano da Epic 17 ou publicar o pacote.

### Rollback

- Inventário e state JSON são docs-only: reverter com `git checkout --` nos paths tocados se a reconciliação estiver incorreta.
- Nunca reabrir story Done pré-existente sem evidência de regressão (AC4).

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `docs/stories/epic-22/**`
- `docs/stories/epic-17/epic-17-state.json`
- `docs/stories/epic-20/epic-20-state.json`
- `docs/stories/epic-21/epic-21-state.json`
- `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`

## Dev Agent Record

### Agent Model Used

_Pendente — preencher na execução._

### Debug Log References

_Pendente._

### Completion Notes List

_Pendente._

### File List

_Pendente — listar arquivos realmente tocados._

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "22.W1.2"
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
| 2026-07-17 | @po (Grok PM bootstrap) | Story materializada a partir do master plan MP-02; status Draft. |
| 2026-07-17 | @po (Grok) | Validated for Wave W1 (ATM-WE-002 score 9.5/10). Status Draft → Ready. depends_on same-wave via parallel_groups; rollback + validation metadata. |
