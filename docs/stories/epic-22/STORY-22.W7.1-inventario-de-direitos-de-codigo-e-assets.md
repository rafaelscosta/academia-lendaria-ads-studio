---
status: Draft
story_id: "22.W7.1"
title: "Inventário de direitos de código e assets"
epic: 22
wave: "W7"
master_plan_ref: "MP-20"
master_phase: "P6"
effort: "6h"
deploy_type: none
task_mode: VALIDAR
executor: "@architect"
quality_gate: "@po"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["22.W4.1"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "docs/stories/epic-22/**"
  - "THIRD_PARTY_NOTICES.md"
  - "docs/stories/epic-10/**"
  - "docs/stories/epic-12/**"
---

# STORY-22.W7.1 — Inventário de direitos de código e assets

> **Status:** Draft
> **Estimated effort:** 6h
> **Depends on:** 22.W4.1
> **Master plan:** MP-20 (P6)
> **Accountable:** Pedro Valério

## Executor Assignment

```yaml
executor: "@architect"
quality_gate: "@po"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Draft |
| **Effort** | 6h |
| **Executor** | @architect |
| **Quality Gate** | @po |
| **depends_on** | 22.W4.1 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | MP-20 |

## Objetivo

Revisar código, fontes, logos, fotos, referências e assets gerados com origem, licença e uso permitido.

## Contexto e reconciliação

- Epic 10 ImplementedLocalReleaseBlocked; Epic 12 HOLD_RIGHTS.
- THIRD_PARTY_NOTICES.md deve ser respeitado; não redistribuir assets CF sem compliance.

## Acceptance Criteria

1. [ ] Inventário tabular versionado: asset → origem → licença → uso permitido → status.
2. [ ] Itens sem direito claro marcados HOLD, nunca como livres.
3. [ ] Nenhuma autorização jurídica inventada.

## Tasks

- [ ] Varredura de THIRD_PARTY_NOTICES, packs e assets referenciados pelo pacote público.
- [ ] Produzir inventário e gaps.
- [ ] QG @po.

## Dev Notes

- Fonte canônica do plano: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`.
- Autoridade: implementação @dev; arquitetura @architect; UX @ux-design-expert; QA @qa; push/PR/merge/deploy somente @devops.
- Pipeline sinkra-wave-execute **nunca** faz `git push`, tag, PR ou merge (AUTH-1).
- Não inventar autorização jurídica, credencial npm, billing/runner, topologia ou resultado de piloto humano.
- Skills canônicas em `.claude/skills/`; espelho `.agents/skills/` não deve divergir se tocado.
- Publicação em plataformas de anúncios permanece ação humana explícita.

### Fora de escopo

- Liberar HOLD_RIGHTS nesta story.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `docs/stories/epic-22/**`
- `THIRD_PARTY_NOTICES.md`
- `docs/stories/epic-10/**`
- `docs/stories/epic-12/**`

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
  story_id: "22.W7.1"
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
| 2026-07-17 | @po (Grok PM bootstrap) | Story materializada a partir do master plan MP-20; status Draft. |
