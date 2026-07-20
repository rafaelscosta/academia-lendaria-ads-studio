# Epic 23 W4 — PO Validate (Draft → Ready)

**Data:** 2026-07-20
**Agente:** @po (Grok supervised · sinkra-wave-execute promotion/preflight)
**Base integrada W3 (HEAD local):** `380000b8ab18d9c94e16638869330a907b17eeea`
**AUTH-1:** sem push/PR/merge remoto/deploy/publish
**Escopo desta fase:** promoção + materialização DAG/plan/manifest/prompt + worktrees + preflight + dry-run launcher. **Sem launch real. Sem código de produto.**

## Checklist de 10 pontos (por story)

1. `1_story_id_filename_match` — `STORY-23.W4.N-*.md` ↔ `story_id`
2. `2_frontmatter_complete` — status, executor, quality_gate, depends_on, effort, repo_target, file_scope, touched_paths
3. `3_acs_testable` — ACs com critérios pass/fail concretos
4. `4_tasks_present` — tasks não vazias, sequência lógica
5. `5_file_scope_touched_paths` — paths elegíveis presentes
6. `6_depends_on_satisfied` — deps Done (cross-wave) ou da própria wave (sequenciadas)
7. `7_audit_findings_mapped` — findings da triagem presentes
8. `8_human_gate_deploy_type` — `human_gate: false`; `deploy_type: none`
9. `9_out_of_scope_clear_no_invention` — fora de escopo + Meta fail-closed / 4.9 ADR preservados
10. `10_executor_qg_assigned` — executor ≠ quality_gate

> Nota: o script `validate-story-checklist.js` (ATM genérico) reporta 7/10 por regex legado (`STORY-{E}.{N}` de 2 segmentos e heading `## Story`). O checklist **canônico desta promoção** é o de 10 pontos acima (mesmo padrão W3). Verdict **GO** por inspeção integral das 5 stories.

## Dependências reais (validadas no state + HEAD)

| Story | depends_on | Status deps | Satisfied? |
|---|---|---|---|
| 23.W4.1 | 23.W1.5, 23.W3.3 | Done, Done | **yes** |
| 23.W4.2 | 23.W1.5 | Done | **yes** |
| 23.W4.3 | 23.W1.4 | Done | **yes** |
| 23.W4.4 | 23.W4.3 | Ready (mesma wave; batch posterior) | **yes** (sequenciada) |
| 23.W4.5 | 23.W4.4 | Ready (mesma wave; batch posterior) | **yes** (sequenciada) |

Base local contém W1+W2+W3 Done (`380000b…` fecha W3 docs + integração código).

## Resultados

| Story | Verdict | ACs | Tasks | depends_on | Findings | Failed checks |
|---|---|---|---|---|---|---|
| 23.W4.1 | **GO** | 5 | 5 | 23.W1.5, 23.W3.3 | 3.1–3.5, 3.7 | — |
| 23.W4.2 | **GO** | 4 | 4 | 23.W1.5 | 4.1 | — |
| 23.W4.3 | **GO** | 3 | 3 | 23.W1.4 | 4.3 | — |
| 23.W4.4 | **GO** | 7 | 7 | 23.W4.3 | 4.2, 4.4–4.7, 4.10–4.12 | — |
| 23.W4.5 | **GO** | 4 | 3 | 23.W4.4 | 4.8 | — |

## DAG / Batches (deps + WL-5 file-ownership)

Path conflict WL-5: **23.W4.1 ∩ 23.W4.3** em `project-journey.tsx` → não paralelos.
**23.W4.1 ∩ 23.W4.4** disjuntos (código); **23.W4.2** só e2e/playwright.

```text
Batch 0 (PARALLEL):  23.W4.2 ‖ 23.W4.3
                     (deps cross-wave Done; paths disjuntos)
Batch 1 (PARALLEL):  23.W4.1 ‖ 23.W4.4
                     (W4.4 após W4.3; W4.1 após B0 p/ evitar journey∩W4.3)
Batch 2 (serial):    23.W4.5
                     (dep W4.4; Meta copy fail-closed; QG @po)
```

Fan-in de código: **todos** os worktrees W4 partem de (ou incorporam) `380000b8ab18d9c94e16638869330a907b17eeea` antes de implementar.

Branches canônicas (convenção usuário / W3 numérica):

```text
wave/23-4/story-23.W4.1
wave/23-4/story-23.W4.2
wave/23-4/story-23.W4.3
wave/23-4/story-23.W4.4
wave/23-4/story-23.W4.5
```

Worktrees: `.claude/worktrees/story-23.W4.N`

## Human blockers (intactos — NÃO fechar)

| ID | Status | Nota |
|---|---|---|
| HB-APIFY-TOKEN-ROTATION | **OPEN** | W2.5 residual |
| HB-WINDOWS-PILOT-PEDRO | **OPEN** | W7.2 |
| HB-META-ADS-ADR | **OPEN** | 4.9 fora do epic; W4.5 = copy/estado only |
| HB-REENTRY-EPIC22 | **BLOCKED_UNTIL_W7_2_GO** | W7.3 |

## Decisão

**GO** — promover 23.W4.1–W4.5 Draft → Ready. Wave W4 status → Ready (dispatch supervisionado).
Nenhum requisito inventado; ACs/tasks/findings da materialização preservados.
**Sem launch real nesta fase.** Preflight + dry-run launcher apenas.
**AUTH-1** mantido: zero push / PR / merge remoto / main / deploy / publish.
