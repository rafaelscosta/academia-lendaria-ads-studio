---
status: Ready
story_id: "23.W6.5"
title: "Docs, scripts, vercel, CLI polish e higiene residual"
epic: 23
wave: "W6"
master_plan_ref: "AH-30"
master_phase: "AUDIT-HARDENING"
effort: "6h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@po"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W6.4"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "README.md"
  - "mapa-skills.html"
  - "scripts/**"
  - "vercel.json"
  - "apps/academia-lendaria-ads-studio/src/components/campaign-card.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/app-shell.tsx"
  - "apps/academia-lendaria-ads-studio/server/**"
  - ".claude/skills/**"
  - ".agents/skills/**"
  - "docs/stories/epic-23/**"
audit_findings: ["2.9", "2.10", "4.14", "4.15", "4.16", "5.12", "7.2", "9.2", "9.3", "9.4", "9.5", "9.6", "9.7"]
post_pilot: false
---

# STORY-23.W6.5 — Docs, scripts, vercel, CLI polish e higiene residual

> **Status:** Ready
> **Estimated effort:** 6h
> **Depends on:** 23.W6.4
> **Master plan:** AH-30 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 2.9, 2.10, 4.14, 4.15, 4.16, 5.12, 7.2, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7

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
| **Status** | Ready |
| **Effort** | 6h |
| **Executor** | @dev |
| **Quality Gate** | @po |
| **depends_on** | 23.W6.4 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-30 |
| **Wave** | W6 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Polimento de docs/scripts/CLI; card de métricas honestas; remover código morto; Apify deps nas skills; espelho skills; vercel documentado/removido; miudezas 9.7.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [ ] README paths batem com a árvore real.
2. [ ] mapa-skills instrui HTTP e contagem coerente com 31 skills (ou documenta subset).
3. [ ] Scripts internos marcados; sem /var/folders hardcoded.
4. [ ] campaign-card usa weeklyPanels quando existirem.
5. [ ] Código morto app-shell/campaigns-list removido ou arquivado explicitamente.
6. [ ] vercel.json removido ou com disclaimer; 9.6 não implementa hosting.
7. [ ] Espelho .agents = .claude verificado.
8. [ ] finalizeRejection/parseArgs pontuais corrigidos se ainda válidos.

## Tasks

- [ ] Doc pass.
- [ ] Hygiene scripts.
- [ ] UI polish campaigns.
- [ ] CLI fixes.
- [ ] Mirror check.

## Dev Notes

7.2 parcial: só higiene de espelho, não '4 cópias'. 4.9 não entra.

### Fora de escopo

- ADR Meta 4.9.
- Hosting production.

### Rollback

Reverter docs/UI pontuais.

## Testes requeridos

- Smoke docs links.
- campaign-card unit.
- CLI unit se tocado.

## Riscos

- Escopo largo — checklist no evidence, não big-bang sem lista.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `README.md`
- `mapa-skills.html`
- `scripts/**`
- `vercel.json`
- `apps/academia-lendaria-ads-studio/src/components/campaign-card.tsx`
- `apps/academia-lendaria-ads-studio/src/components/app-shell.tsx`
- `apps/academia-lendaria-ads-studio/server/**`
- `.claude/skills/**`
- `.agents/skills/**`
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
  story_id: "23.W6.5"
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
  story_id: "23.W6.5"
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
| 2026-07-20 | @po (Grok) | Validated for Wave W6 — Draft→Ready (10/10); base `db01a5b`; AUTH-1; no launch. |
