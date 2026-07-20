---
status: Done
story_id: "23.W5.4"
title: "Campos ricos por espécie e mecanismos do catálogo"
epic: 23
wave: "W5"
master_plan_ref: "AH-23"
master_phase: "AUDIT-HARDENING"
effort: "7h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W5.3"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/server/creative-factory/runner.ts"
  - "apps/academia-lendaria-ads-studio/src/components/real-creative-factory.tsx"
  - "docs/stories/epic-23/**"
audit_findings: ["5.6", "5.7"]
post_pilot: true
---

# STORY-23.W5.4 — Campos ricos por espécie e mecanismos do catálogo

> **POST_PILOTO:** extensão não bloqueante do GO Windows / re-entry Epic 22. Pode esperar após 23.W7.2 se capacidade limitada.

> **Status:** Done
> **Estimated effort:** 7h
> **Depends on:** 23.W5.3
> **Master plan:** AH-23 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 5.6, 5.7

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
| **Effort** | 7h |
| **Executor** | @dev |
| **Quality Gate** | @qa |
| **depends_on** | 23.W5.3 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-22 / AH-23 |
| **Wave** | W5 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Propagar campos de espécie (chat/tweet/ugc/didactic) e seleção de mecanismos por catálogo até campaign.yaml — extensão POST_PILOTO.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).
- Fan-in cumulativo W5.2+W5.3+W5.6 Done: `d8f2a42e0b4cd7e5a8578ceaaee53c99b0479d43` (ff-only).

## Acceptance Criteria

1. [x] Finalistas com estrutura rica geram campaign.yaml com campos da espécie.
2. [x] Mecanismos selecionáveis (não só index%6) quando catálogo disponível.
3. [x] Sem regressão no single-image default.

## Tasks

- [x] Estender contrato finalista.
- [x] Adapter yaml.
- [x] UI fields mínimos.

## Dev Notes

POST_PILOTO: não bloqueia 23.W7.2.

### Fora de escopo

- Carousel completo.

### Rollback

Voltar defaults index%6 (`FALLBACK_MECHANISM_IDS`).

## Testes requeridos

- Adapter unit per species. ✅

## Riscos

- Escopo UI grande — MVP fields only. ✅ mitigado (multi-select + species opcionais).

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/server/creative-factory/runner.ts`
- `apps/academia-lendaria-ads-studio/src/components/real-creative-factory.tsx` (path real: `src/components/creative-factory/real-creative-factory.tsx`)
- `docs/stories/epic-23/**`

## Dev Agent Record

### Agent Model Used

Grok 4.5 (sinkra-full-cycle · Mode 8 · sem subagentes)

### Debug Log References

- Fan-in: `git merge --ff-only d8f2a42e0b4cd7e5a8578ceaaee53c99b0479d43` (W5.2+W5.3+W5.6)
- Tests: `npm test -- server/creative-factory/creative-factory.test.ts src/components/creative-factory/real-creative-factory.test.tsx` → **41/41 PASS**
- `git diff --check` clean

### Completion Notes List

1. **Contrato finalista** estendido: `visual_mechanism_id`, `mechanism`, `native_text` (ugc), `compare` (didactic), `chat`, `tweet`; `mechanisms[]` no context.
2. **Adapter YAML** exportado: `resolveMechanismPool`, `adaptFinalistToCampaignHook`, `buildCampaignHooks` — pool selecionável do catálogo; fallback legado só sem catálogo.
3. **Runner** grava `campaign.yaml` via adapter (sem `mode:carousel` / `slides[]`).
4. **UI MVP**: multi-select de mecanismos; campos ricos por finalista (native_text/compare/chat/tweet) quando espécies relevantes.
5. **Testes**: 7 unit/integration adapter + 2 UI + regressões W5.2/W5.3/W5.6 = 41 PASS.
6. HBs intactos; AUTH-1; post_pilot=true (não inventa GO Windows).

### File List

| Path | Operação |
|---|---|
| `apps/academia-lendaria-ads-studio/server/creative-factory/runner.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/server/creative-factory/creative-factory.test.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/components/creative-factory/real-creative-factory.tsx` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/components/creative-factory/real-creative-factory.test.tsx` | MODIFY |
| `docs/stories/epic-23/STORY-23.W5.4-campos-ricos-e-mecanismos-catalogo.md` | MODIFY |
| `docs/stories/epic-23/epic-23-state.json` | MODIFY (nó 23.W5.4 only) |
| `docs/stories/epic-23/evidence/status-23.W5.4.json` | ADD |
| `docs/qa/gates/23.W5.4-campos-ricos-e-mecanismos-catalogo.yml` | ADD |

## QA Results

```yaml
qa_results:
  story_id: "23.W5.4"
  verdict: PASS
  score: 95
  findings: []
  all_acs_verified: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-20T04:12:00Z"
  gate_file: "docs/qa/gates/23.W5.4-campos-ricos-e-mecanismos-catalogo.yml"
  tests: "41/41 PASS"
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W5.4"
  verdict: PASS
  score: 95
  findings: []
  all_acs_verified: true
  dev_agent_record_complete: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-20T04:12:00Z"
  tools_executed:
    - "npm test -- server/creative-factory/creative-factory.test.ts src/components/creative-factory/real-creative-factory.test.tsx (41/41)"
    - "git diff --check (clean)"
  gate_file: "docs/qa/gates/23.W5.4-campos-ricos-e-mecanismos-catalogo.yml"
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-20 | @po (Pax / Grok) | Validated for Wave W5 — Draft → Ready (GO real; preflight only; AUTH-1). |
| 2026-07-20 | @dev (Grok 4.5) | Implement: finalist rich fields + catalog mechanisms adapter + MVP UI; tests 41/41. |
| 2026-07-20 | @qa (Grok 4.5) | QG PASS score 95; all ACs verified; gate file written. |
| 2026-07-20 | @po (Grok 4.5) | Close: status → Done; epic-23-state nó 23.W5.4 Done; CHK-8 skip (deploy none); HBs intactos; AUTH-1. |
