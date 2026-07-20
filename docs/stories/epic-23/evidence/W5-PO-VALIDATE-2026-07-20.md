# Epic 23 W5 — PO Validate (Draft → Ready)

**Data:** 2026-07-20
**Agente:** @po (Grok supervised · sinkra-wave-execute promotion/preflight)
**Base integrada W4 (HEAD local):** `55ba597522a0880e8d48eb9f373a155f9e770e9a`
**AUTH-1:** sem push/PR/merge remoto/deploy/publish
**Escopo desta fase:** promoção + materialização DAG/plan/manifest/prompt + worktrees + preflight + dry-run launcher. **Sem launch real. Sem código de produto.**

## Checklist de 10 pontos (por story)

1. `1_story_id_filename_match` — `STORY-23.W5.N-*.md` ↔ `story_id`
2. `2_frontmatter_complete` — status, executor, quality_gate, depends_on, effort, repo_target, file_scope, touched_paths
3. `3_acs_testable` — ACs com critérios pass/fail concretos
4. `4_tasks_present` — tasks não vazias, sequência lógica
5. `5_file_scope_touched_paths` — paths elegíveis presentes
6. `6_depends_on_satisfied` — deps Done (cross-wave) ou da própria wave (sequenciadas)
7. `7_audit_findings_mapped` — findings da triagem presentes
8. `8_human_gate_deploy_type` — `human_gate: false`; `deploy_type: none`
9. `9_out_of_scope_clear_no_invention` — fora de escopo + post_pilot flags preservados
10. `10_executor_qg_assigned` — executor ≠ quality_gate (`@dev` / `@qa`)

> Nota: o script `validate-story-checklist.js` (ATM genérico) reporta 7/10 por regex legado (`STORY-{E}.{N}` de 2 segmentos e heading `## Story`). O checklist **canônico desta promoção** é o de 10 pontos acima (mesmo padrão W3/W4). Verdict **GO** por inspeção integral das 6 stories.

## Dependências reais (validadas no state + HEAD)

| Story | depends_on | Status deps | Satisfied? |
|---|---|---|---|
| 23.W5.1 | 23.W2.4 | Done | **yes** |
| 23.W5.2 | 23.W2.3, 23.W2.4 | Done, Done | **yes** |
| 23.W5.3 | 23.W5.2 | Ready (mesma wave; batch posterior) | **yes** (sequenciada) |
| 23.W5.4 | 23.W5.3 | Ready (mesma wave; batch posterior) | **yes** (sequenciada) |
| 23.W5.5 | 23.W5.4 | Ready (mesma wave; batch posterior) | **yes** (sequenciada) |
| 23.W5.6 | 23.W5.2 | Ready (mesma wave; batch posterior) | **yes** (sequenciada) |

Base local contém W1–W4 Done (`55ba597…` fecha stamp W4 docs tip + integration_sha).

## Resultados

| Story | Verdict | ACs | Tasks | depends_on | Findings | post_pilot | Failed checks |
|---|---|---|---|---|---|---|---|
| 23.W5.1 | **GO** | 5 | 4 | 23.W2.4 | 6.1–6.5 | false | — |
| 23.W5.2 | **GO** | 3 | 3 | 23.W2.3, 23.W2.4 | 5.2, 5.3 | false | — |
| 23.W5.3 | **GO** | 4 | 3 | 23.W5.2 | 5.5 | false | — |
| 23.W5.4 | **GO** | 3 | 3 | 23.W5.3 | 5.6, 5.7 | **true** | — |
| 23.W5.5 | **GO** | 3 | 3 | 23.W5.4 | 5.4 | **true** | — |
| 23.W5.6 | **GO** | 3 | 3 | 23.W5.2 | 5.10, 5.11 | false | — |

## DAG / Batches (deps + WL-5 file-ownership)

Path conflict WL-5: **23.W5.3 ∩ 23.W5.6** em `real-creative-factory.tsx` → **não paralelos** (override do parallel_group original `[W5.6, W5.3]`).
Cadeia CF compartilha `runner.ts` / `real-creative-factory.tsx` → serializada por deps W5.2→W5.3→W5.4→W5.5.
**23.W5.1** só auth paths → **PARALLEL** com **23.W5.2**.

```text
Batch 0 (PARALLEL):  23.W5.1 ‖ 23.W5.2
                     (deps cross-wave Done; paths disjuntos auth vs CF doctor)
Batch 1 (serial):    23.W5.3
                     (dep W5.2; likeness critical path)
Batch 2 (serial):    23.W5.6
                     (dep W5.2; WL-5 after W5.3 — real-creative-factory.tsx)
Batch 3 (serial):    23.W5.4
                     (dep W5.3; post_pilot=true)
Batch 4 (serial):    23.W5.5
                     (dep W5.4; post_pilot=true)
```

`build-wave-dag.js` emitiu Batch1 com W5.3∥W5.6 (só deps). **PO/WL-5 override** sequencia — wave-plan `parallel_groups` do `epic-23-state.json` vence para composição.

Fan-in de código: **todos** os worktrees W5 partem de `55ba597522a0880e8d48eb9f373a155f9e770e9a` antes de implementar.

Branches canônicas (convenção usuário / W4 numérica):

```text
wave/23-5/story-23.W5.1
wave/23-5/story-23.W5.2
wave/23-5/story-23.W5.3
wave/23-5/story-23.W5.4
wave/23-5/story-23.W5.5
wave/23-5/story-23.W5.6
```

Worktrees: `.claude/worktrees/story-23.W5.N`

## Human blockers (intactos — NÃO fechar)

| ID | Status | Nota |
|---|---|---|
| HB-APIFY-TOKEN-ROTATION | **OPEN** | W2.5 residual |
| HB-WINDOWS-PILOT-PEDRO | **OPEN** | W7.2 |
| HB-META-ADS-ADR | **OPEN** | 4.9 fora do epic |
| HB-REENTRY-EPIC22 | **BLOCKED_UNTIL_W7_2_GO** | W7.3 |

## Post-pilot (preservado)

| Story | post_pilot | Nota |
|---|---|---|
| 23.W5.4 | **true** | Campos ricos — extensão não bloqueante do GO Windows |
| 23.W5.5 | **true** | Carrossel — extensão não bloqueante do GO Windows |

Status **Ready** (promovidos com GO real). Dispatch supervisionado pode priorizar W5.1–W5.3+W5.6; W5.4/W5.5 podem esperar capacidade pós-piloto **sem** rebaixar Ready.

## Decisão

**GO** — promover 23.W5.1–W5.6 Draft → Ready. Wave W5 status → Ready (dispatch supervisionado).
Nenhum requisito inventado; ACs/tasks/findings da materialização preservados.
**Sem launch real nesta fase.** Preflight + dry-run launcher apenas.
**AUTH-1** mantido: zero push / PR / merge remoto / main / deploy / publish.
