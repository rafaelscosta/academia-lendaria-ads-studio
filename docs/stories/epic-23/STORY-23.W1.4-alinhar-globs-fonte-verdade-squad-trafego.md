---
status: Done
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
hill_phase: done
---

# STORY-23.W1.4 — Alinhar globs e fonte de verdade do squad de tráfego

> **Status:** Done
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
| **Status** | Done |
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

1. [x] ADR curto em evidence escolhe fonte de verdade com @architect.
2. [x] artifactGlobs das 5 skills de tráfego cobrem os paths reais pós-decisão.
3. [x] Nenhuma das duas convenções fica 'meia-implementada' na documentação das skills tocadas.
4. [x] Re-pin de contratos após data/*.
5. [x] Não altera gate de readiness de campanha da Epic 20 além do necessário para paths.

## Tasks

- [x] Comparar app writers (project-weeks, traffic-campaign-workspace, campaign-plan) vs SKILL.md.
- [x] Escrever ADR + alinhar o lado perdedor.
- [x] Atualizar globs/catálogo e espelho.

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

Grok 4.5 (supervised sinkra-full-cycle, no subagents)

### Debug Log References

- Base merge: `git merge --ff-only b3df3c9` (W1.1 + W1.3) on clean worktree → HEAD start `b3df3c9`
- Writers: `traffic-campaign-workspace.tsx` (`generated/squad-trafego/{campaignId}/…`), `project-weeks.tsx` (`…/{weekStart}/metric-reading.yaml|diagnosis.md`)
- Pre: globs flat `squad-trafego/*.json` + panel; post: generated campaign-scoped + panel
- Gates: `npm run catalog:validate` OK; `npm run typecheck` OK; vitest 23/23 pass (traffic globs + status + service + contract)

### Completion Notes List

- ADR escolhe SoT do ArtifactIndex = `generated/squad-trafego/{campaignId}/…`; painel YAML = orquestração skills (ambas cobertas).
- Removidos globs flat legado `squad-trafego/*.json` não gravados por app/skills.
- Catalog outputs das 5 skills alinhados aos globs; espelho `.agents` idêntico; source-lock rehash.
- Re-pin W1.1 via `npm run contracts:release`.
- Teste unitário `traffic-artifact-globs.test.ts` + matriz evidence.

### File List

- `data/skill-unlock-rules.json` (MODIFY)
- `data/skill-catalog.json` (MODIFY)
- `data/contracts/public-skill-unlock-rules.0.1.0.json` (MODIFY)
- `data/contracts/public-skill-catalog.1.0.0.json` (MODIFY)
- `data/contracts/public-skill-contract.lock.json` (MODIFY)
- `apps/academia-lendaria-ads-studio/shared/public-skill-contract.ts` (MODIFY)
- `apps/academia-lendaria-ads-studio/src/generated/skill-catalog.ts` (MODIFY)
- `apps/academia-lendaria-ads-studio/server/project-status/traffic-artifact-globs.test.ts` (ADD)
- `.claude/skills/zelador/SKILL.md` (MODIFY)
- `.claude/skills/briefista/SKILL.md` (MODIFY)
- `.claude/skills/estruturador/SKILL.md` (MODIFY)
- `.claude/skills/leitor-de-metricas/SKILL.md` (MODIFY)
- `.claude/skills/diagnosticador/SKILL.md` (MODIFY)
- `.claude/skills/_shared/squad-trafego/README.md` (MODIFY)
- `.claude/skills/_shared/squad-trafego/source-lock.json` (MODIFY)
- `.agents/skills/**` (MODIFY mirror)
- `docs/stories/epic-23/evidence/23.W1.4-traffic-sot-adr.md` (ADD)
- `docs/stories/epic-23/evidence/23.W1.4-traffic-globs-matrix.md` (ADD)
- `docs/stories/epic-23/evidence/23.W1.4-traffic-globs-matrix.json` (ADD)
- `docs/stories/epic-23/STORY-23.W1.4-alinhar-globs-fonte-verdade-squad-trafego.md` (MODIFY)

## QA Results

```yaml
qa_results:
  story_id: "23.W1.4"
  verdict: PASS
  score: 96
  findings: []
  all_acs_verified: true
  reviewed_by: "@architect"
  reviewed_at: "2026-07-18T08:19:03Z"
  gate_file: "docs/qa/gates/23.W1.4-alinhar-globs-fonte-verdade-squad-trafego.yml"
  evidence:
    - "docs/stories/epic-23/evidence/23.W1.4-traffic-sot-adr.md"
    - "docs/stories/epic-23/evidence/23.W1.4-traffic-globs-matrix.md"
  notes: "5/5 ACs; globs match app writers + panel; re-pin W1.1 OK; catalog/typecheck/vitest green; L2 status=InProgress"
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W1.4"
  verdict: PASS
  score: 96
  findings: []
  all_acs_verified: true
  dev_agent_record_complete: true
  reviewed_by: "@architect"
  reviewed_at: "2026-07-18T08:19:03Z"
  tools_executed:
    - "npm run catalog:validate"
    - "npm run typecheck"
    - "vitest run traffic-artifact-globs + status + service + public-skill-contract (23/23)"
    - "node --test scripts/generate-skill-catalog.contract-lock.test.mjs (2/2)"
  gate_file: "docs/qa/gates/23.W1.4-alinhar-globs-fonte-verdade-squad-trafego.yml"
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Ready. |
| 2026-07-18 | @architect+@qa (QG) | depends_on += 23.W1.3 (serializar após funil; conflito shared `data/*` + espelho skills). |
| 2026-07-18 | @po (Grok) | Validate GO; base ff-only b3df3c9 (W1.1+W1.3). |
| 2026-07-18 | @dev (Grok) | ADR SoT + globs/catalog/skills/espelho + re-pin + testes; status InProgress. |
| 2026-07-18T08:19:03Z | @architect (Grok QG) | Quality gate PASS (96); gate file + AC verification; status permanece InProgress até close. |
| 2026-07-18T08:20:18Z | @po (Grok close) | close — status Done, hill_phase done; CHK-8 SKIP (deploy none); CHK-13 deliverables committed. |
