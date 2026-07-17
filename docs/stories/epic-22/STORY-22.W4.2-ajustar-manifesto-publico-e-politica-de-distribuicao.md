---
status: Draft
story_id: "22.W4.2"
title: "Ajustar manifesto público e política de distribuição"
epic: 22
wave: "W4"
master_plan_ref: "MP-11"
master_phase: "P3"
effort: "3h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@po"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["22.W4.1"]
accountable: "Pedro Valério"
human_gate: true
file_scope: shared
touched_paths:
  - "packages/marketing-studio/package.json"
  - "packages/marketing-studio/README.md"
  - "docs/stories/epic-22/**"
  - "THIRD_PARTY_NOTICES.md"
---

# STORY-22.W4.2 — Ajustar manifesto público e política de distribuição

> **Status:** Draft
> **Estimated effort:** 3h
> **Depends on:** 22.W4.1
> **Master plan:** MP-11 (P3)
> **Accountable:** Pedro Valério

## Executor Assignment

```yaml
executor: "@dev"
quality_gate: "@po"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Draft |
| **Effort** | 3h |
| **Executor** | @dev |
| **Quality Gate** | @po |
| **depends_on** | 22.W4.1 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | MP-11 |

## Objetivo

Preparar manifesto canário (versão, license, private) somente após decisão humana registrada; confirmar nome disponível e ausência de material privado no tarball.

## Contexto e reconciliação

- package atual: marketing-studio@0.1.0-alpha.2, private: true, engines node >=22 <23.
- npm install marketing-studio → 404 até publish.

## Acceptance Criteria

1. [ ] Decisão humana de licença/canal/versão canária versionada em evidence (quem, quando, o quê).
2. [ ] Enquanto a decisão não existir, manifesto permanece private e a story fica Blocked — sem publicar.
3. [ ] Após decisão: private removido conforme política, license e version canária aplicadas; npm pack dry-run sem paths privados.
4. [ ] Nome do pacote verificado quanto a disponibilidade/colisão (registro documentado).

## Tasks

- [ ] Coletar decisão humana (Pedro/PO) sobre licença e canal; se ausente, Blocked com template de decisão.
- [ ] Aplicar mudanças de manifesto somente com decisão registrada.
- [ ] Rodar pack scan / dry-run e arquivar lista de arquivos do tarball.
- [ ] QG @po.

## Dev Notes

- Fonte canônica do plano: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`.
- Autoridade: implementação @dev; arquitetura @architect; UX @ux-design-expert; QA @qa; push/PR/merge/deploy somente @devops.
- Pipeline sinkra-wave-execute **nunca** faz `git push`, tag, PR ou merge (AUTH-1).
- Não inventar autorização jurídica, credencial npm, billing/runner, topologia ou resultado de piloto humano.
- Skills canônicas em `.claude/skills/`; espelho `.agents/skills/` não deve divergir se tocado.
- Publicação em plataformas de anúncios permanece ação humana explícita.

### Fora de escopo

- Publicar na registry nesta story.

## Human Gate (não automatizar)

Remover private:true, definir licença e canal público exige decisão humana de distribuição/direitos. Não inventar autorização jurídica.

Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `packages/marketing-studio/package.json`
- `packages/marketing-studio/README.md`
- `docs/stories/epic-22/**`
- `THIRD_PARTY_NOTICES.md`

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
  story_id: "22.W4.2"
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
| 2026-07-17 | @po (Grok PM bootstrap) | Story materializada a partir do master plan MP-11; status Draft. |
