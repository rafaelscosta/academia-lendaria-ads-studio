---
status: Done
hill_phase: done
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

> **Status:** Done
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
| **Status** | Done |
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

1. [x] Matriz das skills de funil listadas na auditoria 2.3 (exceto tráfego) fica MATCH: outputs SKILL × catalog × artifactGlobs.
2. [x] offerbook usa glob com wildcard coerente (ex. offerbook*.md / offerbook-*.md) e briefing coberto se existir no disco.
3. [x] email-funil, bonus-funil, backend-funil, quiz-funil, trend-hunting, swipe-file, espiao, avatar: globs e catálogo coerentes com outputs reais.
4. [x] Espelho .agents/skills idêntico a .claude/skills se skills tocadas.
5. [x] Re-pin via fluxo W1.1 após mudanças de data/*.

## Tasks

- [x] Produzir matriz MATCH/MISMATCH atual no evidence.
- [x] Corrigir globs/catálogo/SKILL canônicos sem reescrever skills inteiras.
- [x] Rodar generate-skill-catalog / re-pin.
- [x] Sincronizar espelho .agents se necessário.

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

Grok 4.5 (supervised Sinkra full-cycle, story 23.W1.3)

### Debug Log References

- `docs/stories/epic-23/evidence/23.W1.3-funil-globs-matrix.md`
- `docs/stories/epic-23/evidence/23.W1.3-funil-globs-matrix.json`
- Base merge: `git merge --ff-only f21de43` (23.W1.1)

### Completion Notes List

- Alinhados `artifactGlobs` private+public para 9 artifact types de funil (offerbook, avatar, emails, bonuses, backend, quiz, trendReport, swipeBrief, competitorDossier).
- Catálogo private e public: outputs das 9 skills funil coerentes com SKILL.md + document-pack.
- SKILL canônicos (2.8): offerbook dual-name (`offerbook.md` / `offerbook-{slug}.md` + briefing); avatar `relatorio-avatar.md` principal + `avatar.md` forma curta.
- Espelho `.agents/skills` sincronizado (offerbook, avatar-funil).
- Re-pin W1.1: `npm run contracts:release` → lock `cohort-de-marketing@…`.
- Tráfego (W1.4) intocado.
- Gates: catalog:validate OK; generate-skill-catalog.contract-lock.test PASS; vitest public-skill-contract + project-status 19/19; typecheck OK.

### File List

- `data/skill-catalog.json` (MODIFY)
- `data/skill-unlock-rules.json` (MODIFY)
- `data/contracts/public-skill-catalog.1.0.0.json` (MODIFY)
- `data/contracts/public-skill-unlock-rules.0.1.0.json` (MODIFY)
- `data/contracts/public-skill-contract.lock.json` (MODIFY)
- `apps/academia-lendaria-ads-studio/shared/public-skill-contract.ts` (MODIFY, gerado)
- `apps/academia-lendaria-ads-studio/src/generated/skill-catalog.ts` (MODIFY, gerado)
- `.claude/skills/offerbook/SKILL.md` (MODIFY)
- `.claude/skills/avatar-funil/SKILL.md` (MODIFY)
- `.agents/skills/offerbook/SKILL.md` (MODIFY, espelho)
- `.agents/skills/avatar-funil/SKILL.md` (MODIFY, espelho)
- `docs/stories/epic-23/evidence/23.W1.3-funil-globs-matrix.md` (ADD)
- `docs/stories/epic-23/evidence/23.W1.3-funil-globs-matrix.json` (ADD)
- `docs/stories/epic-23/STORY-23.W1.3-alinhar-outputs-globs-catalogo-funil.md` (MODIFY)


## QA Results

```yaml
qa_results:
  story_id: "23.W1.3"
  verdict: PASS
  score: 96
  findings: []
  all_acs_verified: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-18T07:40:00Z"
  gate_file: "docs/qa/gates/23.W1.3-alinhar-outputs-globs-catalogo-funil.yml"
  evidence:
    - "docs/stories/epic-23/evidence/23.W1.3-funil-globs-matrix.md"
  notes: "9/9 funil skills MATCH; traffic globs untouched; re-pin W1.1 OK; catalog/typecheck/vitest green"
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W1.3"
  verdict: PASS
  score: 96
  findings: []
  all_acs_verified: true
  dev_agent_record_complete: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-18T07:40:00Z"
  tools_executed:
    - catalog:validate
    - generate-skill-catalog
    - generate-skill-catalog.contract-lock.test
    - vitest public-skill-contract + project-status (19)
    - typecheck
  gate_file: "docs/qa/gates/23.W1.3-alinhar-outputs-globs-catalogo-funil.yml"
```


## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Ready. |
| 2026-07-18 | @dev (Grok) | Implementação: globs/catálogo funil MATCH; SKILL 2.8; re-pin W1.1; evidence matrix; testes verdes. Status InProgress (pré-QG). |
| 2026-07-18 | @qa (Grok) | QG PASS (96). Gate file 23.W1.3-*.yml. Status permanece InProgress até close. |
| 2026-07-18 | @po (Grok) | Close: status→Done; QG PASS real; commits locais; deploy skipped. |
