---
status: Done
story_id: "23.W3.4"
title: "Estados vazios honestos e limites do modo demo"
epic: 23
wave: "W3"
master_plan_ref: "AH-14"
master_phase: "AUDIT-HARDENING"
effort: "3h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W3.1"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/src/components/projects-home.tsx"
  - "apps/academia-lendaria-ads-studio/src/lib/demo-mode.ts"
  - "apps/academia-lendaria-ads-studio/README.md"
  - "docs/stories/epic-23/**"
audit_findings: ["1.10"]
post_pilot: false
hill_phase: done
---

# STORY-23.W3.4 — Estados vazios honestos e limites do modo demo

> **Status:** Done
> **Estimated effort:** 3h
> **Depends on:** 23.W3.1
> **Master plan:** AH-14 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 1.10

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
| **Effort** | 3h |
| **Executor** | @dev |
| **Quality Gate** | @qa |
| **depends_on** | 23.W3.1 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-14 |
| **Wave** | W3 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Tornar explícito na UI e docs que VITE_DEMO_AUTH desliga intake real; empty/demo states honestos.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).
- Fan-in: base `73192485a91921b7ace3bbefe0941327d76c64cb` + tip Done **23.W3.1** `5bf2b5ffd71a7eb8ac42f16bc3aa37c5dea7a1ce` (ff-only).

## Acceptance Criteria

1. [x] UI demo exibe banner de limitação (sem intake real).
2. [x] README demo mode alinha com comportamento real.
3. [x] Nenhum claim de que demo prova fluxo de turma.

## Tasks

- [x] Banner demo.
- [x] Docs.
- [x] Teste componente opcional.

## Dev Notes

1.9 coberto em W3.1; aqui demo.

### Fora de escopo

- Auth real (W5.1).
- Intake soft-skip / adopt (W3.2).
- Binding / rescan (W3.3).

### Rollback

Remover banner.

## Testes requeridos

- Component test banner when demo.

## Riscos

- Nenhum crítico.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/src/components/projects-home.tsx`
- `apps/academia-lendaria-ads-studio/src/lib/demo-mode.ts`
- `apps/academia-lendaria-ads-studio/README.md`
- `docs/stories/epic-23/**`

## Dev Agent Record

### Agent Model Used

Grok 4.5 (supervised wave W3 · story 23.W3.4)

### Debug Log References

- Fan-in: `git merge --ff-only 5bf2b5ffd71a7eb8ac42f16bc3aa37c5dea7a1ce` (preserva base + W3.1 Done).
- Tests: `npx vitest run src/components/projects-home.demo-mode.test.tsx src/components/projects-home.test.tsx src/lib/demo-mode.test.ts` → 14/14 pass.
- Typecheck: `npx tsc -b` → exit 0.
- ESLint scoped changed TS/TSX → exit 0.

### Completion Notes List

- `DEMO_MODE_LIMITATION` + `getDemoModeLimitationBannerText()` em `demo-mode.ts` (finding 1.10).
- Banner `data-testid="demo-mode-limitation-banner"` na home quando `DEMO_AUTH_ENABLED`.
- Empty state demo não promete “trazer materiais” / fluxo de turma.
- README da app documenta limites honestos de `VITE_DEMO_AUTH`.
- Component tests com mock de `DEMO_AUTH_ENABLED=true`.

### File List

- MODIFY `apps/academia-lendaria-ads-studio/src/lib/demo-mode.ts`
- MODIFY `apps/academia-lendaria-ads-studio/src/lib/demo-mode.test.ts`
- MODIFY `apps/academia-lendaria-ads-studio/src/components/projects-home.tsx`
- ADD `apps/academia-lendaria-ads-studio/src/components/projects-home.demo-mode.test.tsx`
- MODIFY `apps/academia-lendaria-ads-studio/README.md`
- MODIFY `docs/stories/epic-23/STORY-23.W3.4-estados-vazios-e-modo-demo.md`
- MODIFY `docs/stories/epic-23/epic-23-state.json` (somente nó 23.W3.4)
- ADD `docs/qa/gates/23.W3.4-estados-vazios-e-modo-demo.yml`
- ADD `docs/stories/epic-23/evidence/status-23.W3.4.json`

## QA Results

```yaml
qa_results:
  story_id: "23.W3.4"
  verdict: PASS
  score: 95
  findings: []
  all_acs_verified: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-20T01:12:00Z"
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W3.4"
  verdict: PASS
  score: 95
  findings: []
  all_acs_verified: true
  dev_agent_record_complete: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-20T01:12:00Z"
  tools_executed:
    - "vitest projects-home + demo-mode (14/14)"
    - "tsc -b exit 0"
    - "eslint scoped exit 0"
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-20 | @po | Validate GO — deps 23.W3.1 Done@5bf2b5f; fan-in ff-only; Ready for develop. |
| 2026-07-20 | @dev | Implement banner demo + copy DEMO_MODE_LIMITATION + README honest + component tests. |
| 2026-07-20 | @qa | QG PASS (score 95); ACs 1–3 verificados; AUTH-1 local only. |
| 2026-07-20 | @po | Close — status Done, hill_phase done, epic-23-state nó 23.W3.4 only; HB-APIFY OPEN. |
