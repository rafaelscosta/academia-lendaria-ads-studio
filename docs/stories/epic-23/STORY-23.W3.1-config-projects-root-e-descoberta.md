---
status: Done
story_id: "23.W3.1"
title: "Configuração de projectsRoot e descoberta de pastas"
epic: 23
wave: "W3"
master_plan_ref: "AH-11"
master_phase: "AUDIT-HARDENING"
effort: "8h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W2.4"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/src/components/projects-home.tsx"
  - "apps/academia-lendaria-ads-studio/server/**"
  - "scripts/marketing-studio.mjs"
  - "docs/stories/epic-23/**"
audit_findings: ["1.2", "1.3", "1.4", "1.9"]
post_pilot: false
hill_phase: done
---

# STORY-23.W3.1 — Configuração de projectsRoot e descoberta de pastas

> **Status:** Done
> **Estimated effort:** 8h
> **Depends on:** 23.W2.4
> **Master plan:** AH-11 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 1.2, 1.3, 1.4, 1.9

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
| **depends_on** | 23.W2.4 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-11 |
| **Wave** | W3 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Tornar a pasta de projetos configurável (env + preferência local), listar subpastas como candidatas e exibir caminho varrido em estados vazios; preflight não mascara raiz errada.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [x] Usuário/dev pode definir raiz de projetos efetivamente usada pelo BFF (env e/ou config persistente).
2. [x] UI lista pastas candidatas do disco além dos registros Supabase (ou unifica fluxo de import).
3. [x] Empty states mostram absolute path varrido.
4. [x] Preflight mkdir não cria pasta 'sombra' desconectada da config.

## Tasks

- [x] Persistir config projects root.
- [x] API list candidate folders.
- [x] UI empty path.
- [x] Ajustar preflight.

## Dev Notes

1.1 falso neste HEAD; focar configurabilidade real.

### Fora de escopo

- Adoção conflito (W3.2).
- Watcher (W3.3).

### Rollback

Voltar listProjects só Supabase; remover config.

## Testes requeridos

- API/unit projects root.
- Component empty state path.

## Riscos

- Permissões FS.
- Não vazar paths de outros usuários em multi-tenant futuro.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/src/components/projects-home.tsx`
- `apps/academia-lendaria-ads-studio/server/**`
- `scripts/marketing-studio.mjs`
- `docs/stories/epic-23/**`

## Dev Agent Record

### Agent Model Used

Grok 4.5 (supervised Sinkra wave execute · story 23.W3.1 · recovery)

### Debug Log References

- Fan-in base: `73192485a91921b7ace3bbefe0941327d76c64cb` (ff-only).
- Dep 23.W2.4: Done (`cfc8125…`) in epic-23-state.
- Tests (real): `node --test scripts/marketing-studio.test.mjs` → 18/18 pass; vitest projects-root + projects-home + runtime-composition → 21/21 pass; `tsc --noEmit` exit 0; eslint scoped exit 0.
- AUTH-1: zero push/PR/merge remoto.

### Completion Notes List

1. Preferência local em `{cohortRepoRoot}/.marketing-studio/config.json` (schema `marketing-studio-local-config.v1`) — **fora do pacote app**; cohort é o monorepo/operador externo, não `apps/…`.
2. Precedência: option > env `PROJECTS_ROOT` > preferência local > default `<cohort>/projetos`.
3. API local loopback+token: `GET/PUT /api/local/projects-root`, `GET /api/local/projects-root/candidates` (FS-only, sem Supabase).
4. UI: path absoluto varrido em empty state, lista de candidatas em disco, formulário de pasta (restart para reancorar BFF).
5. Preflight/launcher: mkdir **somente** no projectsRoot efetivo — sem pasta sombra em `cohort/projetos` quando config aponta para outro path.
6. `.gitignore` **não** alterado (fora do `file_scope`); preferência permanece sob cohort externo — documentado no QG.
7. HB-APIFY-TOKEN-ROTATION permanece **OPEN**.

### File List

- `apps/academia-lendaria-ads-studio/server/projects-root.ts` (ADD)
- `apps/academia-lendaria-ads-studio/server/projects-root.test.ts` (ADD)
- `apps/academia-lendaria-ads-studio/server/composition/runtime-composition.ts` (MODIFY)
- `apps/academia-lendaria-ads-studio/server/composition/runtime-guards.ts` (MODIFY)
- `apps/academia-lendaria-ads-studio/server/composition/routes/project-routes.ts` (MODIFY)
- `apps/academia-lendaria-ads-studio/src/components/projects-home.tsx` (MODIFY)
- `apps/academia-lendaria-ads-studio/src/components/projects-home.test.tsx` (MODIFY)
- `apps/academia-lendaria-ads-studio/.env.example` (MODIFY)
- `scripts/marketing-studio.mjs` (MODIFY)
- `scripts/marketing-studio.test.mjs` (MODIFY)
- `docs/stories/epic-23/STORY-23.W3.1-config-projects-root-e-descoberta.md` (MODIFY)

## QA Results

```yaml
qa_results:
  story_id: "23.W3.1"
  verdict: PASS
  score: 93
  findings: []
  all_acs_verified: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-20T00:50:00Z"
  gate_file: "docs/qa/gates/23.W3.1-config-projects-root-e-descoberta.yml"
  decisions:
    - "PREF-COHORT-EXTERNAL: preferência em {cohortRepoRoot}/.marketing-studio/config.json; .gitignore não alterado (fora do file_scope)"
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W3.1"
  verdict: PASS
  score: 93
  findings: []
  all_acs_verified: true
  dev_agent_record_complete: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-20T00:50:00Z"
  tools_executed:
    - "node --test scripts/marketing-studio.test.mjs (18/18)"
    - "vitest projects-root + projects-home + runtime-composition (21/21)"
    - "tsc --noEmit (exit 0)"
    - "eslint scoped (exit 0)"
  notes: "L2 status not Done at review time; AUTH-1 honored; HB-APIFY OPEN"
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-20 | @po (Grok supervised) | Validate GO: depends_on 23.W2.4 Done; ACs testáveis; Draft→Ready; fan-in base 7319248. |
| 2026-07-20 | @dev (Grok) | Implementação: config persistente em cohortRepoRoot externo, API candidatos, empty path, preflight anti-sombra; status InProgress. |
| 2026-07-20 | @qa (Grok) | QG PASS score 93; ACs 1–4 verificados; decisão PREF-COHORT-EXTERNAL documentada; findings none. |
| 2026-07-20 | @po (Grok) | Close: status Done; QG PASS; deploy skipped; HB-APIFY OPEN; AUTH-1 local only. |
