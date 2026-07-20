# Epic 23 W6 — PO Validate (Draft → Ready)

**Data:** 2026-07-20  
**Agente:** @po (Grok supervised · sinkra-wave-execute promotion/preflight)  
**Base integrada W5 (HEAD local promovida):** `db01a5b018a0c7347e1f8d0ffb37bd9d5ab444d6`  
**AUTH-1:** sem push/PR/merge remoto/deploy/publish  
**Escopo desta fase:** promoção + materialização DAG/plan/manifest/prompt + preflight + dry-run launcher. **Sem launch real. Sem workers. Sem código de produto.**

## Checklist de 10 pontos (por story)

1. `1_story_id_filename_match` — `STORY-23.W6.N-*.md` ↔ `story_id`
2. `2_frontmatter_complete` — status, executor, quality_gate, depends_on, effort, repo_target, file_scope, touched_paths
3. `3_acs_testable` — ACs com critérios pass/fail concretos
4. `4_tasks_present` — tasks não vazias, sequência lógica
5. `5_file_scope_touched_paths` — paths elegíveis presentes
6. `6_depends_on_satisfied` — deps Done (cross-wave) ou da própria wave (sequenciadas)
7. `7_audit_findings_mapped` — findings da triagem presentes
8. `8_human_gate_deploy_type` — `human_gate: false`; `deploy_type: none`
9. `9_out_of_scope_clear_no_invention` — fora de escopo claro; sem inventar 4.9/Meta write
10. `10_executor_qg_assigned` — executor ≠ quality_gate

> Nota: o script `validate-story-checklist.js` (ATM genérico) pode reportar <10 por regex legado (`STORY-{E}.{N}` de 2 segmentos). O checklist **canônico desta promoção** é o de 10 pontos acima (padrão W3–W5). Verdict **GO** por inspeção integral das 5 stories.

## Dependências reais (validadas no state + HEAD)

| Story | depends_on | Status deps | Satisfied? |
|---|---|---|---|
| 23.W6.1 | 23.W1.1 | Done | **yes** |
| 23.W6.2 | 23.W1.1 | Done | **yes** |
| 23.W6.3 | 23.W6.1, 23.W6.2 | Ready (mesma wave; batch posterior) | **yes** (sequenciada) |
| 23.W6.4 | 23.W1.5 | Done | **yes** |
| 23.W6.5 | 23.W6.4 | Ready (mesma wave; batch posterior) | **yes** (sequenciada) |

Base local `db01a5b…` fecha stamp W5 docs tip + integration (W1–W5 Done local).

## Resultados

| Story | Verdict | ACs | Tasks | depends_on | Findings | executor / QG | Failed checks |
|---|---|---|---|---|---|---|---|
| 23.W6.1 | **GO** | 4 | 4 | 23.W1.1 | 7.3 | @architect / @dev | — |
| 23.W6.2 | **GO** | 3 | 3 | 23.W1.1 | 7.5, 4.13 | @dev / @architect | — |
| 23.W6.3 | **GO** | 3 | 3 | 23.W6.1, 23.W6.2 | 7.4 | @dev / @architect | — |
| 23.W6.4 | **GO** | 3 | 3 | 23.W1.5 | 7.6 | @dev / @qa | — |
| 23.W6.5 | **GO** | 8 | 5 | 23.W6.4 | 2.9, 2.10, 4.14–4.16, 5.12, 7.2, 9.2–9.7 | @dev / @po | — |

## DAG / Batches (deps + WL-5 conservador)

**Conservador:** só paraleliza o que é path-disjoint em código; `docs/stories/epic-23/**` é shared de merge-back e **não** sozinho força SEQUENCED entre stories de código disjunto (padrão W3–W5).

### Conflict pairs (WL-5)

| Pair | Overlap de código | Resolução |
|---|---|---|
| W6.1 ↔ W6.2 | none (catalog/server vs apps data + traffic UI) | **PARALLEL** Batch 0 |
| W6.1 ↔ W6.4 | none (server/catalog vs script) | **PARALLEL** Batch 0 |
| W6.2 ↔ W6.4 | none | **PARALLEL** Batch 0 |
| W6.1 ↔ W6.3 | `data/**` (skill-catalog + data/**) | dep W6.1→W6.3 SEQUENCED |
| W6.2 ↔ W6.3 | `traffic-campaign-workspace.tsx` (+ traffic libs) | dep W6.2→W6.3 SEQUENCED |
| W6.4 ↔ W6.5 | `scripts/**` | dep W6.4→W6.5 SEQUENCED |
| W6.1 ↔ W6.5 | `server/**` | **WL-5 override:** W6.5 após Batch 0 (e após W6.3) |
| W6.3 ↔ W6.5 | só docs (código disjunto) | **conservador:** W6.5 last (Batch 2) |

```text
Batch 0 (PARALLEL):  23.W6.1 ‖ 23.W6.2 ‖ 23.W6.4
                     (deps cross-wave Done; paths disjuntos catalog/server ‖ policy/UI ‖ verifier)
Batch 1 (serial):    23.W6.3
                     (deps W6.1+W6.2; data/** + traffic workspace)
Batch 2 (serial):    23.W6.5
                     (dep W6.4; WL-5 after W6.1 server/** + hygiene broad scope last)
```

Fan-in de código: **todos** os worktrees W6 partem de `db01a5b018a0c7347e1f8d0ffb37bd9d5ab444d6` antes de implementar.

Branches canônicas:

```text
wave/23-6/story-23.W6.1
wave/23-6/story-23.W6.2
wave/23-6/story-23.W6.3
wave/23-6/story-23.W6.4
wave/23-6/story-23.W6.5
```

Worktrees (fase de launch, **não** provisionados nesta prep): `.claude/worktrees/story-23.W6.N`

## Human blockers (intactos — NÃO fechar)

| ID | Status | Nota |
|---|---|---|
| HB-APIFY-TOKEN-ROTATION | **OPEN** | W2.5 residual |
| HB-WINDOWS-PILOT-PEDRO | **OPEN** | W7.2 |
| HB-META-ADS-ADR | **OPEN** | 4.9 fora do epic |
| HB-REENTRY-EPIC22 | **BLOCKED_UNTIL_W7_2_GO** | W7.3 |

## Decisão

**GO** — promover 23.W6.1–W6.5 Draft → Ready. Wave W6 status → Ready (dispatch supervisionado).  
Nenhum requisito inventado; ACs/tasks/findings da materialização preservados.  
**Sem launch real nesta fase.** Preflight + dry-run launcher apenas.  
**AUTH-1** mantido: zero push / PR / merge remoto / main / deploy / publish.
