---
status: Done
story_id: "23.W4.4"
title: "Painel semanal: seletor, upsert, validação, decisão, timezone e cache"
epic: 23
wave: "W4"
master_plan_ref: "AH-18"
master_phase: "AUDIT-HARDENING"
effort: "8h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W4.3"]
accountable: "Pedro Valério"
human_gate: false
hill_phase: done
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/src/lib/weekly-panel.ts"
  - "apps/academia-lendaria-ads-studio/src/components/project-weeks.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-campaigns.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/dashboard.tsx"
  - "apps/academia-lendaria-ads-studio/src/stores/**"
  - "apps/academia-lendaria-ads-studio/src/lib/project-repository.ts"
  - "docs/stories/epic-23/**"
audit_findings: ["4.2", "4.4", "4.5", "4.6", "4.7", "4.10", "4.11", "4.12"]
post_pilot: false
---

# STORY-23.W4.4 — Painel semanal: seletor, upsert, validação, decisão, timezone e cache

> **Status:** Done
> **Estimated effort:** 8h
> **Depends on:** 23.W4.3
> **Master plan:** AH-18 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 4.2, 4.4, 4.5, 4.6, 4.7, 4.10, 4.11, 4.12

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
| **depends_on** | 23.W4.3 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-18 |
| **Wave** | W4 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Seletor de semana + confirmação de overwrite; upsert estável de artefatos; validações Real/fonte/CPA; decisão imutável sem reopen; timezone correto; cache central de campanhas; import valida campaignId.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).
- Fan-in W4.3 Done: `163576c83e891931d378c797848b4d77e148bed0` (ff-only).

## Acceptance Criteria

1. [x] UI permite escolher weekStart (ex. semana anterior) e pede confirmação antes de sobrescrever painel existente.
2. [x] Reconfirmar leitura/diagnóstico não duplica artefato (upsert por campaignId+weekStart+tipo).
3. [x] Confirmar leitura desabilitado sem métricas; Real exige Fonte; CPA segue salvaguarda análoga ao ROAS.
4. [x] Após decisão de alavanca, botões desabilitados até reopen explícito; teste cobre 2ª decisão.
5. [x] mondayOf não desloca o dia em UTC-3 à noite.
6. [x] Campanhas vêm de cache/store compartilhado entre telas.
7. [x] Import de painel rejeita ou religa campaignId órfão com erro claro.

## Tasks

- [x] Week selector UX.
- [x] upsertArtifact paths.
- [x] Validation rules.
- [x] Decision lock.
- [x] Timezone fix.
- [x] Campaign cache.
- [x] Import validation.

## Dev Notes

Não implementar Meta API.

### Fora de escopo

- 4.8 copy Meta (W4.5).
- 4.13 product policy (W6.2).

### Rollback

Reverter weekly-panel e store changes.

## Testes requeridos

- weekly-panel unit matrix.
- store upsert.
- timezone fixture America/Sao_Paulo.

## Riscos

- Effort no limite — se estourar, fatiar timezone/cache em follow-up com @po.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/src/lib/weekly-panel.ts`
- `apps/academia-lendaria-ads-studio/src/components/project-weeks.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-campaigns.tsx`
- `apps/academia-lendaria-ads-studio/src/components/dashboard.tsx`
- `apps/academia-lendaria-ads-studio/src/stores/**`
- `apps/academia-lendaria-ads-studio/src/lib/project-repository.ts`
- `docs/stories/epic-23/**`

## Dev Agent Record

### Agent Model Used

Grok 4.5 (sinkra-full-cycle / sinkra-wave-execute supervised · no subagents)

### Debug Log References

- Fan-in: `git merge --ff-only 163576c83e891931d378c797848b4d77e148bed0` (W4.3 tip Done)
- Base W3 ancestral: `380000b8ab18d9c94e16638869330a907b17eeea`
- Testes: `npm test -- weekly-panel / campaign-store / project-store / traffic-panel / dashboard / project-campaigns / monitor-alerts` → 58 passed
- Typecheck: `npm run typecheck` → PASS
- AUTH-1: zero push/PR/merge remoto

### Completion Notes List

1. **4.2** — Seletor `weekStart` (últimas 8 segundas) + confirmação de sobrescrita em `project-weeks.tsx`.
2. **4.6** — `upsertArtifact` / `upsertWeeklyPanel` por path+tipo e campaignId+weekStart; leitura/diagnóstico não duplicam.
3. **4.5/4.7** — `canConfirmLiteralReading` + Real exige Fonte; CPA Real downgrade sem amostra (≥8 compras), análogo ao ROAS/cash.
4. **4.11** — `decideWeeklyLever` falha se já decidido; `reopenWeeklyDecision` + botões UI bloqueados.
5. **4.10** — `mondayOf` via `America/Sao_Paulo` / `Intl` (sem `toISOString` local leak).
6. **4.4** — `campaign-store` compartilhado por Dashboard, ProjectCampaigns e ProjectWeeks.
7. **4.12** — `assertImportedPanelCampaign` rejeita campaignId órfão com erro claro.
8. `project-repository.ts` não precisou de mudança (import/upsert no cliente + store); path permaneceu elegível sem regressão.

### File List

| Path | Operação |
|---|---|
| `apps/academia-lendaria-ads-studio/src/lib/weekly-panel.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/lib/weekly-panel.test.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/components/project-weeks.tsx` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/components/project-campaigns.tsx` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/components/project-campaigns.test.tsx` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/components/dashboard.tsx` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/components/dashboard.test.tsx` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/stores/campaign-store.ts` | ADD |
| `apps/academia-lendaria-ads-studio/src/stores/campaign-store.test.ts` | ADD |
| `apps/academia-lendaria-ads-studio/src/stores/project-store.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/stores/project-store.test.ts` | MODIFY |
| `docs/stories/epic-23/STORY-23.W4.4-painel-semanal-seletor-upsert-validacao.md` | MODIFY |

## QA Results

```yaml
qa_results:
  story_id: "23.W4.4"
  verdict: PASS
  score: 94
  findings: []
  all_acs_verified: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-20T03:02:30Z"
  gate_file: "docs/qa/gates/23.W4.4-painel-semanal-seletor-upsert-validacao.yml"
  commit_reviewed: "a3f0c113b20ef480c753b06978415f54aaff36aa"
  notes: >
    7/7 ACs verificados on-disk + testes reais (58 passed) + typecheck PASS.
    L2: status InProgress (não mutado para Done por review).
    HBs OPEN preservados. Sem mutação Meta Marketing API.
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W4.4"
  verdict: PASS
  score: 94
  findings: []
  all_acs_verified: true
  dev_agent_record_complete: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-20T03:02:30Z"
  tools_executed:
    - "npm test (58 passed)"
    - "npm run typecheck (PASS)"
    - "AC matrix on-disk (7/7 PASS)"
    - "scope + HB integrity check"
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-20 | @po (Grok) | PO validate GO (10/10) — Draft→Ready; wave W4 preflight; base `380000b`; HB-META-ADS-ADR OPEN. |
| 2026-07-20 | @dev (Grok) | Implementação findings 4.2/4.4–4.7/4.10–4.12; fan-in W4.3; testes unitários reais; status InProgress. |
| 2026-07-20 | @qa (Grok) | Quality gate PASS (94/100); gate file escrito; L2 status InProgress; HBs intactos. |
| 2026-07-20 | @po (Grok) | Close: status→Done, hill_phase→done; epic-state + EPIC table; CHK-8 SKIP deploy; CHK-13 deliverables; AUTH-1. |
