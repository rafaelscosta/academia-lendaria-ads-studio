---
status: Blocked
story_id: "22.W2.1"
title: "Habilitar execução remota do workflow quality"
epic: 22
wave: "W2"
master_plan_ref: "MP-03"
master_phase: "P1"
effort: "4h"
deploy_type: none
task_mode: EXECUTAR
executor: "@devops"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["22.W1.2"]
accountable: "Pedro Valério"
human_gate: true
file_scope: shared
touched_paths:
  - "docs/stories/epic-22/**"
---

# STORY-22.W2.1 — Habilitar execução remota do workflow quality

> **Status:** Blocked
> **Estimated effort:** 4h
> **Depends on:** 22.W1.2
> **Master plan:** MP-03 (P1)
> **Accountable:** Pedro Valério
> **Blocker:** HB-CI-RUNNER-BILLING (causa B — billing/spending limit) — ver evidence 2026-07-18

## Executor Assignment

```yaml
executor: "@devops"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Blocked |
| **Effort** | 4h |
| **Executor** | @devops |
| **Quality Gate** | @qa |
| **depends_on** | 22.W1.2 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | MP-03 |
| **human_blocker** | HB-CI-RUNNER-BILLING → Pedro Valério |

## Objetivo

Obter uma execução completa e observável de .github/workflows/quality.yml (jobs app-quality e creative-factory-python) com steps executados, não falha pré-runner.

## Contexto e reconciliação

- Evidência 2026-07-17: runs em main concluem failure em ~4–8s com steps: [] (ex.: run 29610120499) — sintoma de falha antes do runner executar o job.
- YAML em main já usa runs-on: ubuntu-latest e Node 22 / Python 3.12.
- Não contornar CI vermelho com merge administrativo (critério master plan §5).
- **Diagnóstico 2026-07-18 (@devops):** annotation GitHub em 6/6 runs — *payments have failed or spending limit needs to be increased*; `runner_name` vazio; logs inexistentes. Causa **B billing**. AC1 inalcançável sem ação humana no console de billing.

## Acceptance Criteria

1. [ ] Pelo menos uma run de quality em branch/PR de prova lista steps com timestamps e logs baixáveis para app-quality e creative-factory-python. **— FAIL nesta sessão (pré-runner billing).**
2. [x] Se a causa for billing/permissões de org, a story fica Blocked com evidência objetiva e handoff ao accountable humano — sem contornar o gate. **— PASS: Blocked + HB-CI-RUNNER-BILLING → Pedro Valério.**
3. [x] Nenhuma alteração remove checks obrigatórios nem troca fail-closed por continue-on-error nos gates de qualidade. **— PASS: quality.yml não tocado.**
4. [x] Comando/URL da run bem-sucedida (ou do bloqueio) registrados na evidência sanitizada. **— PASS: run 29610120499 + evidence W2.1-CI-REMOTE-DIAGNOSTIC-2026-07-18.md.**

## Tasks

- [x] Reproduzir falha atual e capturar diagnóstico (annotations, permissions, billing, runner labels).
- [x] Aplicar correção de infraestrutura autorizada OU registrar Blocked com handoff humano se a correção exigir console GitHub/billing.
- [x] Disparar workflow_dispatch ou PR de prova e arquivar URL + resumo de steps. **— N/A mutação proibida; URL do bloqueio arquivada (sem dispatch).**
- [x] Atualizar story/evidence; sem push se AUTH-1 exigir handoff @devops humano. **— docs only; sem stage/commit/push.**

## Dev Notes

- Fonte canônica do plano: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`.
- Autoridade: implementação @dev; arquitetura @architect; UX @ux-design-expert; QA @qa; push/PR/merge/deploy somente @devops.
- Pipeline sinkra-wave-execute **nunca** faz `git push`, tag, PR ou merge (AUTH-1).
- Não inventar autorização jurídica, credencial npm, billing/runner, topologia ou resultado de piloto humano.
- Skills canônicas em `.claude/skills/`; espelho `.agents/skills/` não deve divergir se tocado.
- Publicação em plataformas de anúncios permanece ação humana explícita.

### Fora de escopo

- Desabilitar o gate ou aprovar merge com CI vermelho.
- Mutação remota (dispatch/rerun/settings/secrets) por agente.
- Início de 22.W2.2 enquanto AC1 não for alcançado.

## Human Gate (não automatizar)

Billing/runner/org settings no GitHub Actions exigem ação humana de Pedro/owner. Agente documentou evidência e handoff; **não** inventa disponibilidade de runner.

Accountable: **Pedro Valério**.

Handoff: **HB-CI-RUNNER-BILLING** — corrigir pagamentos falhos e/ou spending limit de GitHub Actions; então provar uma run com steps reais nos dois jobs.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `docs/stories/epic-22/**` (story + evidence + state/reconciliation mínimos)
- `.github/workflows/quality.yml` — **não modificado** (read-only audit)
- `docs/qa/**` — **não tocado**
- `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md` — nota mínima MP-03 se necessário

## Dev Agent Record

### Agent Model Used

Grok 4.5 (@devops Gage) — supervised sinkra-wave-execute story dispatch; gate @po DISPATCH_READY_READ_ONLY.

### Debug Log References

- `gh run view 29610120499 --repo rafaelscosta/academia-lendaria-ads-studio` (annotations billing)
- `gh api …/actions/runs/29610120499/jobs` (`steps: []`, `runner_name: ""`)
- `gh api …/actions/permissions` → enabled=true
- `gh api …/actions/runners` → total_count=0
- Evidence: `docs/stories/epic-22/evidence/W2.1-CI-REMOTE-DIAGNOSTIC-2026-07-18.md`

### Completion Notes List

1. Pré-condições HEAD/branch/tree OK (`61e352da…`, `codex/epic-20-campaign-readiness`, limpo).
2. Inventário completo de 6 runs do workflow `quality` — todas failure pré-runner.
3. Run referência 29610120499 acessível; jobs app-quality + creative-factory-python com steps vazios.
4. Annotation idêntica em 6/6 runs: payments failed / spending limit.
5. Causa classificada **B billing** (evidência direta). A/C/D descartadas com evidência.
6. AC1 não alcançável sem mutação/ação humana → status **Blocked** (nunca Done; não Ready for QA).
7. AC2/AC3/AC4 satisfeitos; handoff HB-CI-RUNNER-BILLING a Pedro Valério.
8. Zero operação remota mutante; zero stage/commit; quality.yml intocado.
9. W2.2 **não** iniciada; Epic 22 permanece In Progress.

### File List

- `docs/stories/epic-22/evidence/W2.1-CI-REMOTE-DIAGNOSTIC-2026-07-18.md` (created; Wave W2 wording → Blocked at PO close)
- `docs/stories/epic-22/evidence/W2.1-QA-QG-AND-PO-BLOCK-CLOSE-2026-07-18.md` (created — QG PASS_BLOCKED + PO formal Block close)
- `docs/stories/epic-22/STORY-22.W2.1-habilitar-execucao-remota-do-workflow-quality.md` (updated)
- `docs/stories/epic-22/epic-22-state.json` (minimal W2.1 lifecycle + QG/PO close fields)
- `docs/stories/epic-22/RECONCILIATION.md` (minimal W2.1 note + PO close pointer)
- `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md` (minimal MP-03 note)

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "22.W2.1"
  verdict: PASS_BLOCKED
  score: 9.1
  findings:
    - id: P2-1
      severity: MINOR
      description: "Evidence §0 said Wave W2 In Progress; canonical state is Wave W2 Blocked."
      location: "docs/stories/epic-22/evidence/W2.1-CI-REMOTE-DIAGNOSTIC-2026-07-18.md §0"
      prescription: "Align wording to Wave W2 Blocked (resolved at PO close)."
      status: RESOLVED_AT_PO_CLOSE
    - id: P3-1
      severity: COSMETIC
      description: "quality_gate_report still PENDING after executor Blocked handoff."
      location: "STORY-22.W2.1 quality_gate_report"
      prescription: "Fill QG with PASS_BLOCKED 9.1 (this report)."
      status: RESOLVED_AT_PO_CLOSE
    - id: P3-2
      severity: COSMETIC
      description: "Billing API unavailable without user scope; annotations suffice for cause B."
      location: "diagnostic §1 Billing API"
      prescription: "Acceptable; do not invent billing balances."
      status: ACCEPTED
  all_acs_verified: false
  dev_agent_record_complete: true
  reviewed_by: "@qa Quinn Grok independent"
  reviewed_at: "2026-07-18"
  tools_executed:
    - tool: "read-only audit of story + evidence + epic-22-state + RECONCILIATION + MASTER-PLAN"
      result: "PASS_BLOCKED — AC1 FAIL honest; AC2–AC4 PASS; 0 P0/0 P1"
    - tool: "git rev-parse HEAD + git status/diff (precondition 61e352da…, docs-only)"
      result: "PASS — no code/YAML mutation"
  note: "Formal Block close @po. Story remains Blocked (never Done). Wave W2 Blocked. W2.2/W2.3 Draft NOT STARTED. Epic 22 In Progress. HB-CI-RUNNER-BILLING OPEN → Pedro Valério. Evidence: W2.1-QA-QG-AND-PO-BLOCK-CLOSE-2026-07-18.md"
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-17 | @po (Grok PM bootstrap) | Story materializada a partir do master plan MP-03; status Draft. |
| 2026-07-18 | @devops (Gage / Grok) | Diagnóstico CI remoto read-only; causa B billing confirmada; status → Blocked; evidence W2.1-CI-REMOTE-DIAGNOSTIC; handoff HB-CI-RUNNER-BILLING; sem mutação remota/YAML/commit. |
| 2026-07-18 | @qa Quinn Grok independent | QG PASS_BLOCKED 9.1/10; P0=0 P1=0; AC1 FAIL honesto; AC2–4 PASS; findings P2-1/P3-1/P3-2. |
| 2026-07-18 | @po (Pax / Grok) | Formal Block close: QG report filled; P2-1 evidence Wave W2 Blocked; evidence W2.1-QA-QG-AND-PO-BLOCK-CLOSE; story permanece Blocked (nunca Done); W2.2 não inicia; handoff @devops commit local docs-only. |
