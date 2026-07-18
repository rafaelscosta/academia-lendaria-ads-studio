---
status: Ready
story_id: "23.W1.3"
title: "Alinhar outputs, globs e catálogo das skills de funil"
epic: 23
wave: "W1"
master_plan_ref: "AH-03"
master_phase: "AUDIT-HARDENING"
effort: "8h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W1.1"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "data/skill-catalog.json"
  - "data/skill-unlock-rules.json"
  - ".claude/skills/**"
  - ".agents/skills/**"
  - "scripts/generate-skill-catalog.mjs"
  - "docs/stories/epic-23/**"
audit_findings: ["2.3", "2.8"]
post_pilot: false
---

# STORY-23.W1.3 — Alinhar outputs, globs e catálogo das skills de funil

> **Status:** Ready
> **Estimated effort:** 8h
> **Depends on:** 23.W1.1
> **Master plan:** AH-03 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 2.3, 2.8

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
| **depends_on** | 23.W1.1 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-03 |
| **Wave** | W1 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Alinhar globs/catálogo aos nomes reais gravados pelas skills de funil (offerbook, email, bonus, backend, quiz, trend, swipe, espiao, avatar) e fixar nomes canônicos nas SKILL.md conflitantes. Exclui squad tráfego (W1.4).

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [ ] Matriz das skills de funil listadas na auditoria 2.3 (exceto tráfego) fica MATCH: outputs SKILL × catalog × artifactGlobs.
2. [ ] offerbook usa glob com wildcard coerente (ex. offerbook*.md / offerbook-*.md) e briefing coberto se existir no disco.
3. [ ] email-funil, bonus-funil, backend-funil, quiz-funil, trend-hunting, swipe-file, espiao, avatar: globs e catálogo coerentes com outputs reais.
4. [ ] Espelho .agents/skills idêntico a .claude/skills se skills tocadas.
5. [ ] Re-pin via fluxo W1.1 após mudanças de data/*.

## Tasks

- [ ] Produzir matriz MATCH/MISMATCH atual no evidence.
- [ ] Corrigir globs/catálogo/SKILL canônicos sem reescrever skills inteiras.
- [ ] Rodar generate-skill-catalog / re-pin.
- [ ] Sincronizar espelho .agents se necessário.

## Dev Notes

Não tocar 2.5 (falso). Não alinhar squad-trafego (W1.4). Skills canônicas em .claude/skills.

### Fora de escopo

- Squad tráfego 2.4.
- Validação cruzada no build (W1.5).

### Rollback

Restaurar data/* e SKILL.md do commit anterior; re-pin.

## Testes requeridos

- Script/build de catálogo verde.
- Amostra de paths reais de projeto (se disponível) casa com globs.

## Riscos

- Mudar nome canônico quebra projetos antigos — preferir globs com aliases.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `data/skill-catalog.json`
- `data/skill-unlock-rules.json`
- `.claude/skills/**`
- `.agents/skills/**`
- `scripts/generate-skill-catalog.mjs`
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
  story_id: "23.W1.3"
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
  story_id: "23.W1.3"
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
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Ready. |
