---
status: Done
story_id: "23.W3.2"
title: "Intake tolerante e adoção de pasta existente"
epic: 23
wave: "W3"
master_plan_ref: "AH-12"
master_phase: "AUDIT-HARDENING"
effort: "7h"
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
  - "apps/academia-lendaria-ads-studio/server/project-provisioning.ts"
  - "apps/academia-lendaria-ads-studio/server/project-intake.ts"
  - "apps/academia-lendaria-ads-studio/src/components/projects-home.tsx"
  - "docs/stories/epic-23/**"
audit_findings: ["1.6", "1.7"]
post_pilot: false
hill_phase: done
---

# STORY-23.W3.2 — Intake tolerante e adoção de pasta existente

> **Status:** Done
> **Estimated effort:** 7h
> **Depends on:** 23.W3.1
> **Master plan:** AH-12 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 1.6, 1.7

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
| **depends_on** | 23.W3.1 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-12 |
| **Wave** | W3 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Oferecer adoção quando slug=pasta existente; filtrar allowlist item a item com preview dos rejeitados (não abortar pasta inteira).

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [x] Criar projeto com nome de pasta existente oferece adoção em vez de root-ownership-conflict genérico (conflito real de ownership permanece bloqueado).
2. [x] Arquivo .docx/symlink/secret no meio da pasta não aborta o preview dos válidos; UI lista skipped com motivo.
3. [x] Mensagem identifica o arquivo problemático.
4. [x] Testes cobrem mixed folder e adopt path.

## Tasks

- [x] Mudar collectFiles para soft-skip.
- [x] Fluxo adopt no provisioning.
- [x] UI copy.

## Dev Notes

docx de offerbook é caso de prova do relatório.

### Fora de escopo

- Binding persistente completo (W3.3).

### Rollback

Restaurar throw no primeiro inválido e conflict rígido.

## Testes requeridos

- Intake unit mixed allowlist.
- Provisioning adopt.

## Riscos

- Adotar pasta errada — exigir confirmação explícita.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/server/project-provisioning.ts`
- `apps/academia-lendaria-ads-studio/server/project-intake.ts`
- `apps/academia-lendaria-ads-studio/src/components/projects-home.tsx`
- `docs/stories/epic-23/**`

## Dev Agent Record

### Agent Model Used

Grok 4.5 (supervised Sinkra wave execute · story 23.W3.2 · recovery)

### Debug Log References

- Fan-in base `73192485a91921b7ace3bbefe0941327d76c64cb` + tip Done 23.W3.1 `5bf2b5ffd71a7eb8ac42f16bc3aa37c5dea7a1ce` (ff-only).
- Vitest: project-intake + project-provisioning + projects-home → 37/37 pass.
- Client project-provisioning → 2/2 pass.
- `tsc -b` exit 0; eslint scoped exit 0.
- AUTH-1: zero push/PR/merge remoto.

### Completion Notes List

1. `collectFiles` soft-skip: allowlist-violation, symlink-rejected, secret-rejected — preview dos válidos continua; `skipped[]` com path+reason+message.
2. Provisioning: pasta existente → `root-adopt-available` (409) em vez de ownership-conflict genérico; `adoptExisting: true` reutiliza raiz (`created: false` OK); conflitos estruturais (not-a-directory/symlink-escape/race) permanecem bloqueados.
3. UI: lista skipped no intake; confirmação explícita "Adotar pasta e criar" quando slug casa candidata em disco ou backend retorna adopt-available.
4. Wiring mínimo: schema HTTP `adoptExisting`, client body, `createProject(name, options)`.
5. HB-APIFY-TOKEN-ROTATION permanece **OPEN**.

### File List

- `apps/academia-lendaria-ads-studio/server/project-intake.ts` (MODIFY)
- `apps/academia-lendaria-ads-studio/server/project-intake.test.ts` (MODIFY)
- `apps/academia-lendaria-ads-studio/server/project-provisioning.ts` (MODIFY)
- `apps/academia-lendaria-ads-studio/server/project-provisioning.test.ts` (MODIFY)
- `apps/academia-lendaria-ads-studio/server/composition/routes/project-routes.ts` (MODIFY)
- `apps/academia-lendaria-ads-studio/src/lib/project-provisioning.ts` (MODIFY)
- `apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.ts` (MODIFY)
- `apps/academia-lendaria-ads-studio/src/components/projects-home.tsx` (MODIFY)
- `apps/academia-lendaria-ads-studio/src/components/projects-home.test.tsx` (MODIFY)
- `docs/stories/epic-23/STORY-23.W3.2-intake-tolerante-e-adocao-pasta.md` (MODIFY)

## QA Results

```yaml
qa_results:
  story_id: "23.W3.2"
  verdict: PASS
  score: 94
  findings: []
  all_acs_verified: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-20T01:26:00Z"
  gate_file: "docs/qa/gates/23.W3.2-intake-tolerante-e-adocao-pasta.yml"
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W3.2"
  verdict: PASS
  score: 94
  findings: []
  all_acs_verified: true
  dev_agent_record_complete: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-20T01:26:00Z"
  tools_executed:
    - "vitest intake+provisioning+projects-home (37/37)"
    - "vitest client project-provisioning (2/2)"
    - "tsc -b (exit 0)"
    - "eslint scoped (exit 0)"
  notes: "L2 status not Done at review time; AUTH-1 honored; HB-APIFY OPEN"
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-20 | @po (Grok supervised) | Validate GO: depends_on 23.W3.1 Done; ACs testáveis; Draft→Ready; fan-in base+W3.1 tip. |
| 2026-07-20 | @dev (Grok) | Soft-skip intake + adopt provisioning + UI; testes 37/37; status InProgress. |
| 2026-07-20 | @qa (Grok) | QG PASS score 94; ACs 1–4 verificados; findings none; L2 status InProgress OK. |
| 2026-07-20 | @po (Grok) | Close: status Done; QG PASS; deploy skipped; HB-APIFY OPEN; AUTH-1 local only. |
