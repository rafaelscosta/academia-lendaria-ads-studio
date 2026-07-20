---
epic_id: 23
title: "Ads Studio — Audit Hardening (pré-canário)"
state_file: "docs/stories/epic-23/epic-23-state.json"
status: "In Progress"
owner: cohort-marketing
accountable: "Pedro Valério"
created: 2026-07-18
source: "docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md"
baseline_head: "dd325495802e0608f21d0d529321908aae0513f3"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
execution_readiness: "READY_FOR_SUPERVISED_STORY_BY_STORY"
sinkra_executable: true
implementation_authorized: true
depends_on_epics: ["22"]
blocks_epic_phases: ["22.W3 re-entry pilot","22.W4 npm integrate","22.W5 canary"]
---

# EPIC-23 — Audit Hardening (pré-canário)

## Objetivo

Materializar o relatório de auditoria técnica (2026-07-18) como **hardening
obrigatório de integridade operacional** antes de qualquer re-entry em piloto
humano de jornada (Epic 22 W3) e antes do canário npm (Epic 22 W4/W5).

Este epic **não reabre a Epic 20**. A política Meta Ads permanece
**manual / fail-closed**. Achado 4.8 vira correção de copy/estado (23.W4.5);
**4.9 fica fora** até ADR.

## Resultado esperado

- Recognition de artefatos e contratos pinados coerentes (W1).
- Fluxo principal executável em Windows (W2).
- Pasta de projetos configurável + intake tolerante (W3).
- Jornada e campanhas sem fantasma/mistura/overwrite cego (W4).
- Auth recuperável + CF doctor/likeness mínimos (W5; extensões POST_PILOTO).
- Modelabilidade e higiene (W6).
- QA cross-platform + piloto Windows Pedro + re-entry Epic 22 (W7).

## Fontes

1. Relatório: auditoria Ads Studio v2 (2026-07-18)
2. Triagem: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`
3. Master plan: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`
4. Epic 22: `docs/stories/epic-22/**`
5. HEAD baseline: `dd325495802e0608f21d0d529321908aae0513f3`

## Decisões preservadas

| Tema | Decisão |
|---|---|
| Meta Ads | Manual / fail-closed (Epic 20). Sem mutação API neste epic. |
| 4.9 spokes | Fora do epic até ADR |
| 1.1 / 2.5 / 5.9 | Falso positivo neste HEAD — sem story de código |
| 5.8 | Resolvido — no-action código |
| 9.1 | Árvore limpa; rotação histórica = HB humano |
| 7.2 | Parcial — sem 4 cópias; higiene de espelho em W6 |
| POST_PILOTO | 23.W5.4, 23.W5.5 |


## Progresso (marco local W1+W2+W3+W4+W5+W6 + W7.1)

| Métrica | Valor |
|---|---|
| **Stories Done** | **31/33** |
| **Waves Done** | **W1, W2, W3, W4, W5, W6** (local) |
| **Waves restantes** | W7 **In Progress** (parcial: 23.W7.1 Done+integrada; W7.2 pacote humano OPEN; W7.3 bloqueado) |
| **SHA W1+W2 (produto local)** | `379f231` (`379f2317833061fff152fabeab08e8ae9acdf5e5`) |
| **Branch integração W3** | `wave/23-3/integration` (base `5d1d27c`; AUTH-1 sem remoto) |
| **Branch integração W4** | `wave/23-4/integration` (base `fd194e9`; AUTH-1 sem remoto) |
| **Branch integração W5** | `wave/23-5/integration` (base `c6a00de`; AUTH-1 sem remoto) |
| **Branch integração W6** | `wave/23-6/integration` (base `c39d2ba`; AUTH-1 sem remoto) |
| **Branch integração W7 (parcial)** | `wave/23-7/automation-integration` (base `9909e34`; tip `0cf4416`; AUTH-1 sem remoto) |
| **HB-APIFY-TOKEN-ROTATION** | **OPEN** (não resolvido) |
| **HB-WINDOWS-PILOT-PEDRO** | **OPEN** |
| **HB-META-ADS-ADR** | **OPEN** |
| **HB-REENTRY-EPIC22** | **BLOCKED_UNTIL_W7_2_GO** |

### Gates independentes registrados (W2.4 / integração)

| Gate | Resultado |
|---|---|
| Launcher unit (`node --test scripts/marketing-studio.test.mjs`) | **16 pass** |
| Server unit foco W2.4 (local-skill-runner + runtime-composition + resolve-python) | **63 pass** |
| Typecheck (`tsc -b` pós-`npm ci`) | **pass** |
| Pós-integração W2.5 (launcher+secret-guard node + vitest crítico W2) | **23 + 89 pass** |

*Escopo de conclusão de wave: `LOCAL_WAVE_DEFINITION_ONLY` — stories + gates locais Done; sem push/PR/merge remoto.*

## Waves

### Wave 1 — Contracts & Recognition

**Status:** Done (10/10 ACs locais; todas as stories Done)
**Gate:** pin único + recognition por globs + globs funil/tráfego alinhados + build gate + fail-soft
**Depende de:** nenhuma

| Story | Título | Effort | Executor | QG | Status |
|---|---|---|---|---|---|
| 23.W1.1 | Pin/lock único | 6h | @dev | @architect | Done |
| 23.W1.2 | Recognition artifactGlobs | 8h | @dev | @qa | Done |
| 23.W1.3 | Globs/catálogo funil | 8h | @dev | @qa | Done |
| 23.W1.4 | Globs squad tráfego | 6h | @dev | @architect | Done |
| 23.W1.5 | Build gate + fail-soft | 6h | @dev | @qa | Done |

### Wave 2 — Windows & Launcher

**Status:** Done (stories Done; HB-APIFY permanece OPEN)
**Gate:** artefatos/skills/CF executam em Windows; secret guard + handoff rotação
**Depende de:** W1 (exceto 23.W2.5 paralelizável)

| Story | Título | Effort | Executor | QG | Status |
|---|---|---|---|---|---|
| 23.W2.1 | O_NOFOLLOW 3 sítios | 8h | @dev | @qa | Done |
| 23.W2.2 | Paths/spawn multi-OS | 7h | @dev | @qa | Done |
| 23.W2.3 | Python multi-OS | 4h | @dev | @qa | Done |
| 23.W2.4 | Preflight/env/tmp | 7h | @dev | @devops | Done |
| 23.W2.5 | Secret guard + rotação HB | 3h | @devops | @qa | Done (HB-APIFY OPEN) |

### Wave 3 — Projects & Intake

**Status:** Done (local; 4/4 stories Done; HB-APIFY permanece OPEN) · **Depende de:** W2 Done (base `5d1d27c`)

| Story | Título | Effort | Executor | QG | Status | Tip SHA |
|---|---|---|---|---|---|---|
| 23.W3.1 | projectsRoot + discovery | 8h | @dev | @qa | Done | `5bf2b5f` |
| 23.W3.2 | tolerate + adopt | 7h | @dev | @qa | Done | `0d6cb5a` |
| 23.W3.3 | binding + rescan | 6h | @dev | @qa | Done | `49214ec` |
| 23.W3.4 | demo/empty honesty | 3h | @dev | @qa | Done | `28096f9` |

**DAG / batches:** B1 `23.W3.1` → B2 `23.W3.2 ‖ 23.W3.4` → B3 `23.W3.3`. Fan-in: merge W3.3 (inclui W3.1+W3.2) depois W3.4; branch `wave/23-3/integration`.

### Wave 4 — Journey & Campaign Integrity

**Status:** Done (local; 5/5 stories Done; HB-META-ADS-ADR permanece OPEN) · **Depende de:** W1 + W3
**Base integração W4:** `fd194e926428e9058b11fa79e658ac81b661fdca`
**HB-META-ADS-ADR:** OPEN (4.9 fora do epic) · demais HBs intactos

| Story | Título | Effort | Executor | QG | Status | Tip SHA |
|---|---|---|---|---|---|---|
| 23.W4.1 | Journey integrity | 8h | @dev | @qa | Done | `9ceb0d0` |
| 23.W4.2 | e2e isolation | 8h | @dev | @qa | Done | `c82bd7e` |
| 23.W4.3 | campaignId scope | 4h | @dev | @qa | Done | `163576c` |
| 23.W4.4 | week/upsert/validation | 8h | @dev | @qa | Done | `5142f2d` |
| 23.W4.5 | Meta copy fail-closed | 3h | @dev | @po | Done | `d06d391` |

**DAG / batches (deps reais + WL-5):** B0 `23.W4.2 ‖ 23.W4.3` → B1 `23.W4.1 ‖ 23.W4.4` → B2 `23.W4.5`. Fan-in: merge W4.5 (inclui W4.3+W4.4), depois W4.1 e W4.2; branch `wave/23-4/integration`.

### Wave 5 — Auth & Creative Factory

**Status:** Done (local) · **POST_PILOTO retained:** W5.4, W5.5 (implementados e integrados)

| Story | Título | Effort | Executor | QG | Status | Tip |
|---|---|---|---|---|---|---|
| 23.W5.1 | Auth reset/first-run | 7h | @dev | @qa | Done | `df869fb` |
| 23.W5.2 | Doctor/deps | 5h | @dev | @qa | Done | `52a2592` |
| 23.W5.3 | Likeness | 7h | @dev | @qa | Done | `4fdfe5f` |
| 23.W5.4 | Rich fields/mechanisms | 7h | @dev | @qa | Done | `254356f` |
| 23.W5.5 | Carousel | 6h | @dev | @qa | Done | `3c6408a` |
| 23.W5.6 | onSave/gates UX | 3h | @dev | @qa | Done | `d8f2a42` |

**DAG / fan-in (deps reais + WL-5):** B0 `23.W5.1 ‖ 23.W5.2` → B1 `23.W5.3` → B2 `23.W5.6` → B3 `23.W5.4` → B4 `23.W5.5`. Merge-back: W5.5@`3c6408a` (inclui W5.2+W5.3+W5.6+W5.4) + W5.4-status@`254356f` + W5.1@`df869fb`; branch `wave/23-5/integration`. `project-domain.ts`: **sem alteração** (AC W5.5 coberto em runner + UI CF).

### Wave 6 — Modelability & Hygiene

**Status:** Done (local; 5/5 stories Done; HBs intactos) · **Depende de:** W1 Done · **Base integração:** `c39d2baa9721158afebcaaf7dcfba8a28437e88d`

| Story | Título | Effort | Executor | QG | Status | Tip |
|---|---|---|---|---|---|---|
| 23.W6.1 | Capabilities | 7h | @architect | @dev | Done | `537fc85` |
| 23.W6.2 | Product policy | 6h | @dev | @architect | Done | `201a3c7` |
| 23.W6.3 | Data-driven workflow | 7h | @dev | @architect | Done | `2881a9f` |
| 23.W6.4 | Verifier genérico | 4h | @dev | @qa | Done | `7b972b0` |
| 23.W6.5 | Docs/scripts/hygiene | 6h | @dev | @po | Done | `694e4de` |

**DAG / batches (deps + WL-5 conservador):** B0 `23.W6.1 ‖ 23.W6.2 ‖ 23.W6.4` → B1 `23.W6.3` → B2 `23.W6.5`. Merge-back: W6.5@`694e4de` (cumulativo: capabilities+policy+workflow+verifier+hygiene) + W6.3-status@`2881a9f`; branch `wave/23-6/integration`.

### Wave 7 — Pilot & release re-entry

**Status:** In Progress (parcial — 23.W7.1 Done+integrada local; W7.2/W7.3 abertos) · **Base W7:** `9909e34` · **Tip story:** `0cf4416` · **Merge integração:** `d560330` (`wave/23-7/automation-integration`) · **PO:** GO_PARTIAL · **Dispatch real:** 23.W7.1 only (done)
**Gates humanos:** W7.2 (HB-WINDOWS OPEN), W7.3 (BLOCKED_UNTIL_W7_2_GO)

| Story | Título | Effort | Executor | QG | Human | Status |
|---|---|---|---|---|---|---|
| 23.W7.1 | QA cross-platform | 8h | @qa | @architect | no | **Done** (local; macOS PASS; Windows DEFERRED W7.2) |
| 23.W7.2 | Piloto Windows Pedro | 4h | @qa | @po | **yes** | Draft · pacote MATERIALIZED · sessão NOT_STARTED · HB OPEN |
| 23.W7.3 | Re-entry Epic 22 | 3h | @po | @architect | **yes** | Draft · **BLOCKED_UNTIL_W7_2_GO** |

**DAG executável:** Batch 0 serial `23.W7.1` only. Prompt: `evidence/W7-GROK-EXECUTION-PROMPT.md`. Pacote Pedro: `evidence/W7.2-WINDOWS-PILOT-*.md`. Evidence W7.1: `evidence/23.W7.1-cross-platform-matrix.md`.

## DAG (caminho crítico)

```text
W1.1 pin/lock
 ├─> W1.2 recognition ──┐
 └─> W1.3 globs funil ──┼─> W1.4 globs tráfego (após W1.3; shared data/*) ─> W1.5 gate/fail-soft
                        │
W1 ─────────────────────┴─> W2 (windows/launcher) ──> W3 (projects/intake) ──> W4.1 (journey)
                                      ├─> W5 (auth/CF mín.) ──────────────────────────╗
                                      └─> W4.2 (e2e) / W4.3–W4.5 (campaigns) ────────╬─> W7.1 ─> W7.2 ─> W7.3
W1 ──> W6 (modelability/hygiene) ────────────────────────────────────────────────────╝              │
                                                                                                   ▼
                                                                                    re-entry Epic22 W3/W4 only if PASS
W2.5 (secret guard) paralelo; rotação = HB humano
POST_PILOTO: W5.4, W5.5 após W7.2 se necessário
W7.1 deps = PASS mínimo (W1.5+W2.4+W3.3+W4.1+W4.2+W4.5+W5.1+W5.3+W5.6)
```

## Critérios de PASS do epic (mínimo para re-entry)

1. W1 completa (contratos + recognition + globs + gate).
2. W2.1–W2.4 PASS (Windows showstoppers).
3. W3.1–W3.3 PASS (projetos/intake).
4. W4.1–W4.5 PASS (jornada/campanhas/Meta copy).
5. W5.1–W5.3 e W5.6 PASS (auth + CF mínimo); W5.4/W5.5 opcionais POST_PILOTO.
6. W7.1 matriz + **W7.2 GO humano Pedro**.
7. W6 pode completar em paralelo; bloqueia polish de release mas não o GO Windows se P0 cobertos.

## sinkra-wave-execute

- Story IDs: `23.Wn.m` (ex. 23.W1.1)
- `repo_target`: `rafaelscosta/academia-lendaria-ads-studio`
- AUTH-1: agentes **não** fazem push/PR/merge
- Unattended Grok wave: **PROHIBITED**
- Execução: supervised story-by-story; **W1+W2+W3+W4+W5+W6 Done local** (W1+W2 `@379f231`; W3 `wave/23-3/integration`; W4 `wave/23-4/integration` base `fd194e9`; W5 `wave/23-5/integration` base `c6a00de` / promoted `db01a5b`; W6 `wave/23-6/integration` base `c39d2ba` / promoted tip `b65f4fa`); **W7 In Progress parcial** (23.W7.1 Done+integrada em `wave/23-7/automation-integration` tip `0cf4416` / merge `d560330`; W7.2/W7.3 abertos/bloqueados; AUTH-1)

## Fora de escopo

- Reabrir Epic 20 readiness gate (só preservar)
- Implementar mutação Meta Ads / 4.9 spokes
- Publicar npm / canário (Epic 22)
- Inventar outcomes de gates humanos

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-20 | @devops (Grok) | W7 merge-back local parcial: tip 23.W7.1@0cf4416 sobre base 9909e34 → `wave/23-7/automation-integration` (merge `d560330`); progress 31/33; mirror FAIL_TRANSIENT+rerun PASS honesto; W7.2/W7.3 abertos/bloqueados; HBs intactos; AUTH-1. |
| 2026-07-20 | @po (Grok) | Close 23.W7.1 Done local — QG PASS 96; matrix+evidence; Windows DEFERRED; HBs OPEN; AUTH-1; no W7.2/W7.3.
| 2026-07-20 | @qa+@architect (Grok) | 23.W7.1 execução: matriz cross-platform + regressão macOS automatable PASS; Windows gaps defer 23.W7.2; sem claim piloto/GO; HBs OPEN; AUTH-1 local. |
| 2026-07-20 | @po (Grok) | W7 PO validate GO_PARTIAL: 23.W7.1 Draft→Ready; plan/prompt só W7.1; W7.2 pacote/runbook materializado (HB-WINDOWS OPEN, sem GO); W7.3 BLOCKED_UNTIL_W7_2_GO; base `b65f4fa`; preflight+dry-run only (AUTH-1, no launch). |
| 2026-07-20 | @devops (Grok) | W6 merge-back local: W6.5@694e4de + W6.3-status@2881a9f → `wave/23-6/integration`; wave W6 Done (30/33); capabilities/policy/workflow/verifier/hygiene preserved; HBs intactos; AUTH-1. |
| 2026-07-20 | @po (Grok) | Close 23.W6.5 Done local — docs/scripts/vercel/CLI hygiene; QG PASS 94; wave W6 Done local (30/33); HBs OPEN; AUTH-1. |
| 2026-07-20 | @po (Grok) | W6 PO validate GO (10/10): 23.W6.1–W6.5 Draft→Ready; wave W6 Ready; base `db01a5b`; DAG B0‖→B1→B2 conservador; HBs OPEN; preflight+dry-run only (AUTH-1, no launch). |
| 2026-07-20 | @devops (Grok) | W5 merge-back local: W5.5@3c6408a + W5.4-status@254356f + W5.1@df869fb → `wave/23-5/integration`; wave W5 Done (25/33); HBs intactos; AUTH-1. |
| 2026-07-20 | @devops (Grok) | W4 merge-back local: W4.5@d06d391 + W4.1@9ceb0d0 + W4.2@c82bd7e → `wave/23-4/integration`; wave W4 Done (19/33); HB-META-ADS-ADR OPEN; AUTH-1. |
| 2026-07-20 | @po (Grok) | Close 23.W4.4 Done local (week/upsert/validation; findings 4.2/4.4–4.7/4.10–4.12); fan-in W4.3; QG PASS 94; HB-META-ADS-ADR OPEN; AUTH-1. |
| 2026-07-20 | @po (Grok) | Close 23.W4.5 Done — Meta copy fail-closed; QG PASS 96; HB-META-ADS-ADR OPEN; AUTH-1 local only. |
| 2026-07-20 | @po (Grok) | W4 PO validate GO (10/10): 23.W4.1–W4.5 Draft→Ready; wave W4 Ready; base `380000b`; DAG B0‖→B1‖→B2; HB-META-ADS-ADR OPEN; preflight+dry-run only (AUTH-1, no launch). |
| 2026-07-20 | @devops (Grok) | W3 merge-back local: W3.3@49214ec + W3.4@28096f9 → `wave/23-3/integration`; wave W3 Done (14/33); HB-APIFY OPEN; AUTH-1. |
| 2026-07-19 | @po (Grok) | W3 PO validate GO (10/10): 23.W3.1–W3.4 Draft→Ready; wave W3 Ready; base `7319248`; DAG B1→B2‖→B3; HB-APIFY OPEN. |
| 2026-07-18 | @po (Pax / Grok) | Epic 23 materializado (SDD + sinkra); triagem + stories W1–W7. |
| 2026-07-18 | @architect+@qa (QG) | Fix bloqueante: serializar 23.W1.4 após 23.W1.3 (shared `data/*`/espelho); expandir deps 23.W7.1 ao PASS mínimo; parallel_groups W1 atualizados. |

## Development Log

| Data | Story | Nota |
|---|---|---|
| 2026-07-20 | 23.W7.1 | Done local — matriz OS×fluxo; macOS P0 automatable PASS; Windows DEFERRED W7.2; QG PASS 96; sem piloto Pedro; HBs OPEN; AUTH-1. |
| 2026-07-20 | 23.W6.5 | Done local — docs/scripts/vercel/CLI hygiene; campaign-card weeklyPanels; mirror check; QG PASS 94; fan-in W6.3+W6.4; HBs OPEN; AUTH-1. |
| 2026-07-20 | 23.W6.4 | Done local — verifier genérico skill×artefato (`--project` + catálogo); QG PASS 96; tip branch `wave/23-6/story-23.W6.4`; fan-in `c39d2ba`; HBs OPEN; AUTH-1. |
| 2026-07-20 | 23.W6.3 | Done local — campaign workflow YAML data-driven; QG PASS 95; fan-in W6.1+W6.2; AUTH-1. |
| 2026-07-20 | 23.W6.2 | Done local — product policy YAML+schema+loader; campaign-plan/UI/workflow consume same SOT; QG PASS 94; base fan-in `c39d2ba`; AUTH-1. |
| 2026-07-20 | 23.W6.1 | Done local — capabilities catalog + runner resolution (finding 7.3); QG PASS; AUTH-1. |
| 2026-07-20 | 23.W6.1–W6.5 | PO validate GO — Draft→Ready; wave W6 Ready for supervised dispatch; base `db01a5b`; DAG B0 W6.1‖W6.2‖W6.4 → B1 W6.3 → B2 W6.5; no launch. |
| 2026-07-20 | 23.W4.1–W4.5 | Wave W4 Done local (journey/campaigns/e2e/Meta copy); tips 9ceb0d0/c82bd7e/163576c/5142f2d/d06d391; branch `wave/23-4/integration`. |
| 2026-07-20 | 23.W4.4 | Done local — week selector, upsert, validation, decision lock, timezone SP, campaign cache, import orphan reject; QG PASS; fan-in W4.3@163576c. |
| 2026-07-20 | 23.W4.1–W4.5 | PO validate GO — Draft→Ready; wave W4 Ready for supervised dispatch; base `380000b`; HB-META-ADS-ADR OPEN. |
| 2026-07-20 | 23.W3.1–W3.4 | Wave W3 Done local (projects/intake); tips 5bf2b5f/0d6cb5a/49214ec/28096f9; branch `wave/23-3/integration`. |
| 2026-07-18 | 23.W1.1–W1.5 | Wave W1 Done local (contracts & recognition). |
| 2026-07-18 | 23.W2.1–W2.5 | Wave W2 Done local (Windows & launcher); integração `379f231` no produto local. |
| 2026-07-18 | 23.W2.5 | Done — release secret guard + handoff; HB-APIFY-TOKEN-ROTATION permanece OPEN. |
| 2026-07-18 | marco W1+W2 | Promoção local FF `codex/epic-20-campaign-readiness` @ `379f231`; AUTH-1 sem remoto. |
| 2026-07-19 | 23.W3.1–W3.4 | PO validate GO — Draft→Ready; wave W3 Ready for supervised dispatch; base `7319248`. |

### Development Log — 23.W6.1

- 2026-07-20: 23.W6.1 Done (QG PASS) — capabilities catalog + runner resolution (finding 7.3). Local only; AUTH-1.
