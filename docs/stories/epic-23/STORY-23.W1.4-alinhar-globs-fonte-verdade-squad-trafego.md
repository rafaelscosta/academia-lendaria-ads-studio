---
status: Ready
story_id: "23.W1.4"
title: "Alinhar globs e fonte de verdade do squad de tráfego"
epic: 23
wave: "W1"
master_plan_ref: "AH-04"
master_phase: "AUDIT-HARDENING"
effort: "6h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W1.1", "23.W1.3"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "data/skill-unlock-rules.json"
  - "data/skill-catalog.json"
  - ".claude/skills/zelador/**"
  - ".claude/skills/briefista/**"
  - ".claude/skills/estruturador/**"
  - ".claude/skills/leitor-de-metricas/**"
  - ".claude/skills/diagnosticador/**"
  - ".claude/skills/_shared/**"
  - ".agents/skills/**"
  - "apps/academia-lendaria-ads-studio/src/**"
  - "docs/stories/epic-23/**"
audit_findings: ["2.4"]
post_pilot: false
---

# STORY-23.W1.4 — Alinhar globs e fonte de verdade do squad de tráfego

> **Status:** Ready
> **Estimated effort:** 6h
> **Depends on:** 23.W1.1, 23.W1.3
> **Master plan:** AH-04 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 2.4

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
| **depends_on** | 23.W1.1, 23.W1.3 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-04 |
| **Wave** | W1 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Decidir e implementar UMA fonte de verdade para artefatos do squad de tráfego (padrão generated/squad-trafego/{campaignId}/… do app vs PAINEL-DA-SEMANA.yaml das skills) e alinhar globs, catálogo e docs das 5 skills.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [ ] ADR curto em evidence escolhe fonte de verdade com @architect.
2. [ ] artifactGlobs das 5 skills de tráfego cobrem os paths reais pós-decisão.
3. [ ] Nenhuma das duas convenções fica 'meia-implementada' na documentação das skills tocadas.
4. [ ] Re-pin de contratos após data/*.
5. [ ] Não altera gate de readiness de campanha da Epic 20 além do necessário para paths.

## Tasks

- [ ] Comparar app writers (project-weeks, traffic-campaign-workspace, campaign-plan) vs SKILL.md.
- [ ] Escrever ADR + alinhar o lado perdedor.
- [ ] Atualizar globs/catálogo e espelho.

## Dev Notes

Padrão monitor-alerts (path inclui campaignId) é referência. Não implementar mutação Meta.
**Sequência W1:** depende de 23.W1.3 para evitar escrita paralela em `data/skill-catalog.json`, `data/skill-unlock-rules.json` e espelho `.agents/skills/**` (WL-5 / file-ownership).

### Fora de escopo

- 4.3 campaignId context (W4.3).
- Publicação Meta (4.8/4.9).

### Rollback

Reverter globs/skills ao pré-ADR; re-pin.

## Testes requeridos

- Unit/glob match para metric-reading.yaml, diagnosis.md, tracking-audit.json (ou paths ADR).

## Riscos

- Conflito com painel semanal — coordenar com W4.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `data/skill-unlock-rules.json`
- `data/skill-catalog.json`
- `.claude/skills/zelador/**`
- `.claude/skills/briefista/**`
- `.claude/skills/estruturador/**`
- `.claude/skills/leitor-de-metricas/**`
- `.claude/skills/diagnosticador/**`
- `.claude/skills/_shared/**`
- `.agents/skills/**`
- `apps/academia-lendaria-ads-studio/src/**`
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
  story_id: "23.W1.4"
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
  story_id: "23.W1.4"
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
| 2026-07-18 | @architect+@qa (QG) | depends_on += 23.W1.3 (serializar após funil; conflito shared `data/*` + espelho skills). |
