---
status: Ready
story_id: "22.W1.1"
title: "Sincronizar branch da Epic 21 com origin/main"
epic: 22
wave: "W1"
master_plan_ref: "MP-01"
master_phase: "P0"
effort: "4h"
deploy_type: none
task_mode: EXECUTAR
executor: "@devops"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: []
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "docs/stories/epic-22/**"
  - "docs/stories/epic-21/**"
  - ".aiox/waves/epic-22/**"
validation:
  validated_at: "2026-07-17"
  validated_by: "@po (Grok)"
  checklist: "ATM-WE-002 story-validation-10pt"
  score: 9.7
  min_score: 8.0
  verdict: PASS
---

# STORY-22.W1.1 — Sincronizar branch da Epic 21 com origin/main

> **Status:** Ready
> **Estimated effort:** 4h
> **Depends on:** none
> **Master plan:** MP-01 (P0)
> **Accountable:** Pedro Valério

## Executor Assignment

```yaml
executor: "@devops"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Ready |
| **Effort** | 4h |
| **Executor** | @devops |
| **Quality Gate** | @architect |
| **depends_on** | none |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | MP-01 |
| **Validation score** | 9.7 / 10 (ATM-WE-002 PASS @po Grok 2026-07-17) |

## Objetivo

Atualizar a branch que carrega o runtime npm (codex/epic-20-campaign-readiness / conteúdo Epic 21) sobre origin/main atual, resolver conflitos e preservar apenas o runtime npm intencional, sem publicar nem mergear.

## Contexto e reconciliação

- origin/main HEAD baseline: 364f13c039f16e2e509da6525d4c12ca9042f6ed (merge 364f13c — Gate 0 + Jornada + Epic 20).
- Branch local HEAD baseline: fd38a9972e9eba24c0d678b8ce4eb99551e6fa42 (Epic 21 W1–W5 técnico; 13 commits à frente do tracking remoto da branch).
- main NÃO contém packages/marketing-studio; o pacote vive só no branch da Epic 21.
- W4.5 da Epic 17 existe em origin/main e está ausente no worktree local desta branch — o rebase/merge deve reintroduzir esse arquivo.
- AUTH-1: pipeline NUNCA faz push/PR/merge; @devops executa sync local e prepara o material de PR; abertura de PR é ação @devops humana explícita.

## Acceptance Criteria

1. [ ] Rebase ou merge de origin/main na branch da Epic 21 documentado com comando, HEAD resultante e lista de conflitos resolvidos.
2. [ ] packages/marketing-studio e stories da Epic 21 permanecem presentes após o sync; nenhuma alteração destrutiva em projetos/{slug}/.
3. [ ] STORY-17.W4.5 e evidência associada de origin/main estão presentes no tree resultante (ou a ausência está justificada com decisão @po registrada).
4. [ ] Nenhum arquivo gerado indevido (node_modules, .env, tarball não intencional, paths absolutos de aluno) entra no diff de integração.
5. [ ] Plano de integração escrito em docs/stories/epic-22/evidence/ com ordem PR → CI → merge → follow-ups; sem merge automático.
6. [ ] git push NÃO é executado por agente de story; handoff explícito para @devops humano.

## Tasks

- [ ] Capturar HEADs de origin/main e da branch Epic 21 e listar commits exclusivos de cada lado.
- [ ] Executar merge/rebase local de origin/main; registrar conflitos e resolução (somente docs/runtime npm intencional).
- [ ] Verificar presença de packages/marketing-studio e de docs/stories/epic-17/STORY-17.W4.5-*.md no tree.
- [ ] Produzir plano de integração (PR checklist) sem abrir PR nesta story se credenciais/autorização humana faltarem — nesse caso marcar handoff.
- [ ] Atualizar File List real, Dev Agent Record e Change Log; status → InReview para QG @architect.

## Dev Notes

- Fonte canônica do plano: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`.
- Autoridade: implementação @dev; arquitetura @architect; UX @ux-design-expert; QA @qa; push/PR/merge/deploy somente @devops.
- Pipeline sinkra-wave-execute **nunca** faz `git push`, tag, PR ou merge (AUTH-1).
- Não inventar autorização jurídica, credencial npm, billing/runner, topologia ou resultado de piloto humano.
- Skills canônicas em `.claude/skills/`; espelho `.agents/skills/` não deve divergir se tocado.
- Publicação em plataformas de anúncios permanece ação humana explícita.

### Fora de escopo

- Abrir PR, mergear em main, publicar npm ou alterar package private/license.
- Reescrecer implementação do runtime além do necessário para resolver conflitos de merge.

### Rollback

- Antes do sync: registrar `git rev-parse HEAD` da branch e de `origin/main`.
- Se o merge/rebase corromper o tree: `git reset --hard <SHA-pré-sync>` (somente local; sem force-push).
- Não publicar nem abrir PR até QG @architect PASS no plano de integração.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `docs/stories/epic-22/**`
- `docs/stories/epic-21/**`
- `.aiox/waves/epic-22/**`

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
  story_id: "22.W1.1"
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
| 2026-07-17 | @po (Grok PM bootstrap) | Story materializada a partir do master plan MP-01; status Draft. |
| 2026-07-17 | @po (Grok) | Validated for Wave W1 (ATM-WE-002 score 9.7/10). Status Draft → Ready. Escopo material preservado; rollback section + validation metadata. |
