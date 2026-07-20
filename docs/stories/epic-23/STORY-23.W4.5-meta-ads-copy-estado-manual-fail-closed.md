---
status: Done
story_id: "23.W4.5"
title: "Meta Ads: copy e estado manual fail-closed (sem mutação)"
epic: 23
wave: "W4"
master_plan_ref: "AH-19"
master_phase: "AUDIT-HARDENING"
effort: "3h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@po"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W4.4"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/server/publisher/**"
  - "apps/academia-lendaria-ads-studio/src/**"
  - "docs/stories/epic-23/**"
audit_findings: ["4.8"]
post_pilot: false
hill_phase: done
---

# STORY-23.W4.5 — Meta Ads: copy e estado manual fail-closed (sem mutação)

> **Status:** Done
> **Estimated effort:** 3h
> **Depends on:** 23.W4.4
> **Master plan:** AH-19 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 4.8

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
| **Status** | Done |
| **Effort** | 3h |
| **Executor** | @dev |
| **Quality Gate** | @po |
| **depends_on** | 23.W4.4 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-19 |
| **Wave** | W4 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Rotular explicitamente a publicação Meta como manual/futura/fail-closed em UI e API, sem implementar Marketing API mutations. Preserva decisão Epic 20.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [x] UI e mensagens de erro não afirmam publicação real no Meta quando NotImplementedInSkeleton.
2. [x] Estados/CTAs orientam export/manual checklist.
3. [x] Nenhuma chamada real createCampaign/Adset/Ad na Marketing API é adicionada.
4. [x] 4.9 permanece fora de escopo (ADR futuro).

## Tasks

- [x] Audit copy UI publisher.
- [x] Ajustar labels/estados.
- [x] Teste copy/estado.

## Dev Notes

CORREÇÃO DE COPY/ESTADO APENAS. Mutação real proibida neste epic.

### Fora de escopo

- 4.9 spokes.
- Implementar meta-ads write.

### Rollback

Restaurar labels anteriores.

## Testes requeridos

- Component/publisher message test.

## Riscos

- Pressão para 'só plugar a API' — recusar sem ADR.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/server/publisher/**`
- `apps/academia-lendaria-ads-studio/src/**`
- `docs/stories/epic-23/**`

## Dev Agent Record

### Agent Model Used

Grok 4.5 (sinkra-full-cycle · supervised · no subagents)

### Debug Log References

- Fan-in: `git merge --ff-only 5142f2d44bb976a37918d63e1643c89e469800cc` (W4.4 tip Done; includes W4.3 chain)
- Tests: `npm test -- campaign-publication campaign-operation-steps ad-publisher campaign-publication-step traffic-campaign-workspace` → 21 passed
- Typecheck: `npm run typecheck` → PASS
- AUTH-1: zero push/PR/merge remoto/deploy; zero Meta Marketing API write

### Completion Notes List

- Publisher write methods remain fail-closed (`NotImplementedInSkeleton` + `META_WRITE_FAIL_CLOSED_MESSAGE`); no createCampaign/Adset/Ad implementation.
- Wizard publication UI/logs re-labeled as manual export + checklist demo; removed “Publicar via agente / Campanha publicada / Árvore confirmada pela Meta”.
- Traffic workspace submission stage reinforces export + manual Ads Manager checklist.
- HB-META-ADS-ADR remains OPEN; 4.9 not implemented.

### File List

- `apps/academia-lendaria-ads-studio/server/publisher/ad-publisher.ts` (MODIFY)
- `apps/academia-lendaria-ads-studio/server/publisher/ad-publisher.test.ts` (ADD)
- `apps/academia-lendaria-ads-studio/src/lib/campaign-publication.ts` (MODIFY)
- `apps/academia-lendaria-ads-studio/src/lib/campaign-publication.test.ts` (ADD)
- `apps/academia-lendaria-ads-studio/src/components/wizard/campaign-publication-step.tsx` (MODIFY)
- `apps/academia-lendaria-ads-studio/src/components/wizard/campaign-publication-step.test.tsx` (ADD)
- `apps/academia-lendaria-ads-studio/src/components/traffic-campaign-workspace.tsx` (MODIFY)
- `docs/stories/epic-23/STORY-23.W4.5-meta-ads-copy-estado-manual-fail-closed.md` (MODIFY)

## QA Results

```yaml
qa_results:
  story_id: "23.W4.5"
  verdict: PASS
  score: 96
  findings: []
  all_acs_verified: true
  reviewed_by: "@po"
  reviewed_at: "2026-07-20T03:10:30Z"
  gate_file: "docs/qa/gates/23.W4.5-meta-ads-copy-estado-manual-fail-closed.yml"
  notes: "Copy/estado fail-closed verified; zero Meta Marketing API write; HB-META-ADS-ADR OPEN; 4.9 out of scope."
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W4.5"
  verdict: PASS
  score: 96
  findings: []
  all_acs_verified: true
  dev_agent_record_complete: true
  reviewed_by: "@po"
  reviewed_at: "2026-07-20T03:10:30Z"
  tools_executed:
    - "npm test -- campaign-publication ad-publisher campaign-publication-step campaign-operation-steps (18 pass)"
    - "npm run typecheck (PASS)"
    - "static no-meta-write audit on ad-publisher.ts"
  l2_status: "InProgress (not Done — close pending)"
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-20 | @po (Grok) | PO validate GO (10/10) — Draft→Ready; wave W4 preflight; base `380000b`; HB-META-ADS-ADR OPEN. |
| 2026-07-20 | @dev (Grok) | Fan-in W4.4@5142f2d; implement copy/estado Meta fail-closed + testes (21 pass); status InProgress. |
| 2026-07-20 | @po (Grok QG) | Quality gate PASS (96); gate file 23.W4.5-*.yml; L2 status InProgress; HB-META-ADS-ADR OPEN. |
| 2026-07-20 | @po (Grok) | Close: status→Done, hill_phase→done; epic-state + EPIC table; CHK-8 SKIP; CHK-13 deliverables; AUTH-1; HB-META-ADS-ADR OPEN. |
