---
status: Done
story_id: "23.W5.3"
title: "Likeness/person_authority: coletar e enviar consentimento real"
epic: 23
wave: "W5"
master_plan_ref: "AH-22"
master_phase: "AUDIT-HARDENING"
effort: "7h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W5.2"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/src/components/real-creative-factory.tsx"
  - "apps/academia-lendaria-ads-studio/server/creative-factory/runner.ts"
  - "docs/stories/epic-23/**"
audit_findings: ["5.5"]
post_pilot: false
---

# STORY-23.W5.3 — Likeness/person_authority: coletar e enviar consentimento real

> **Status:** Done
> **Estimated effort:** 7h
> **Depends on:** 23.W5.2
> **Master plan:** AH-22 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 5.5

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
| **depends_on** | 23.W5.2 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-22 |
| **Wave** | W5 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

UI coleta photoSha256/consentReference e envia personas/likeness_authorizations reais; servidor mantém fail-closed.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).
- Fan-in W5.2 Done: `52a25924bec6855be6039a15a098ef5dd7be10fc` (ff-only).

## Acceptance Criteria

1. [x] Selecionar persona pack com arquétipo person não falha por arrays vazios quando consentimento válido é fornecido.
2. [x] Sem consentimento, fail-closed permanece com mensagem clara.
3. [x] Campos do contrato runner.ts:38-42 preenchidos pela UI.
4. [x] Testes UI+server.

## Tasks

- [x] Form consentimento.
- [x] Wire payload.
- [x] Tests.

## Dev Notes

Não enfraquecer fail-closed do servidor.

### Fora de escopo

- Carousel (W5.5).

### Rollback

Restaurar personas:[].

## Testes requeridos

- Runner rejects empty likeness.
- UI submits fields.

## Riscos

- PII de foto — não versionar imagens de aluno.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/src/components/real-creative-factory.tsx`
- `apps/academia-lendaria-ads-studio/server/creative-factory/runner.ts`
- `docs/stories/epic-23/**`

## Dev Agent Record

### Agent Model Used

Grok 4.5 (Mode 8 · sinkra-full-cycle · no subagents)

### Debug Log References

- Fan-in: `git merge --ff-only 52a25924bec6855be6039a15a098ef5dd7be10fc` → HEAD `52a2592` (W5.2 Done)
- Base W4 ancestral: `55ba597522a0880e8d48eb9f373a155f9e770e9a`
- `npx vitest run server/creative-factory/creative-factory.test.ts src/components/creative-factory/real-creative-factory.test.tsx` → **28/28 pass**
- `git diff --check` → clean
- HBs: OPEN / BLOCKED_UNTIL_W7_2_GO intactos

### Completion Notes List

1. **UI form de consentimento:** quando Persona pack selecionado, exibe `photoSha256` + `consentReference` (+ upload local só para calcular hash; imagem nunca enviada/versionada).
2. **Wire payload:** `generate()` envia `personas: [personaPackId]` e `likeness_authorizations: [{ persona, photoSha256, consentReference }]` quando arquétipo `needsPersona`; sem consentimento → botão desabilitado + mensagem fail-closed clara.
3. **Server fail-closed reforçado:** `assertLikenessAuthorizations` mensagens explícitas (arrays vazios, photoSha256 inválido, consentReference curto); contrato zod 38–42 intacto.
4. **Testes:** UI bloqueia sem consent e envia campos reais com consent; server rejeita empty e aceita authorization válida (person_authority).
5. **HBs intactos.** AUTH-1 (sem push/PR).

### File List

| Path | Operação |
|---|---|
| `apps/academia-lendaria-ads-studio/src/components/creative-factory/real-creative-factory.tsx` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/components/creative-factory/real-creative-factory.test.tsx` | MODIFY |
| `apps/academia-lendaria-ads-studio/server/creative-factory/runner.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/server/creative-factory/creative-factory.test.ts` | MODIFY |
| `docs/stories/epic-23/STORY-23.W5.3-likeness-consentimento-real.md` | MODIFY |
| `docs/stories/epic-23/epic-23-state.json` | MODIFY (nó 23.W5.3 only) |
| `docs/stories/epic-23/evidence/status-23.W5.3.json` | ADD |
| `docs/qa/gates/23.W5.3-likeness-consentimento-real.yml` | ADD (pós-QG) |

## QA Results

```yaml
qa_results:
  story_id: "23.W5.3"
  verdict: PASS
  score: 95
  findings: []
  all_acs_verified: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-20T03:53:30Z"
  gate_file: "docs/qa/gates/23.W5.3-likeness-consentimento-real.yml"
  summary: >
    AC1–AC4 verificados: UI coleta e envia photoSha256/consentReference;
    fail-closed sem consent (UI+server); contrato runner 38-42 preenchido;
    28/28 testes; typecheck limpo. HBs intactos. AUTH-1.
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W5.3"
  verdict: PASS
  score: 95
  findings: []
  all_acs_verified: true
  dev_agent_record_complete: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-20T03:53:30Z"
  tools_executed:
    - "vitest creative-factory + real-creative-factory (28/28 PASS)"
    - "tsc tsconfig.json + tsconfig.server.json (exit 0)"
    - "git diff --check (clean)"
    - "on-disk AC evidence review"
  gate_file: "docs/qa/gates/23.W5.3-likeness-consentimento-real.yml"
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-20 | @po (Pax / Grok) | Validated for Wave W5 — Draft → Ready (GO real; preflight only; AUTH-1). |
| 2026-07-20 | @dev (Grok 4.5) | Fan-in W5.2 `52a2592`; form consent + wire payload + fail-closed server; testes 28/28; Ready → InProgress. |
| 2026-07-20 | @qa (Grok 4.5) | QG PASS (95). Gate file escrito. status permanece InProgress até close. |
| 2026-07-20 | @po (Grok 4.5) | Close: status → Done; epic-23-state nó 23.W5.3 Done; CHK-8 skip (deploy none); HBs intactos; AUTH-1. |
