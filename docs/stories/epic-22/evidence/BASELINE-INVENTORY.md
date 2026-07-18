# BASELINE-INVENTORY — Epics 17 / 20 / 21 (Story 22.W1.2)

> **Role:** `@po` (AIOX Pax / Grok) — supervised docs-only inventory  
> **Date:** 2026-07-18  
> **Story:** 22.W1.2 — Fechar inventário Epic 17, 20 e 21 com HEAD e bloqueios  
> **Master plan:** MP-02 (P0)  
> **Accountable:** Pedro Valério  
> **Scope:** documentation / state only. **No** code/runtime. **No** stage/commit/push/PR/merge/deploy/publish.  
> **AUTH-1 / sinkra-wave-execute:** pipeline never remote-writes; unattended Grok remains **PROHIBITED**.  
> **Remote CI / npm publish / human pilot:** **not simulated**; classified honestly.

---

## 0. Baseline medido (local-only)

| Campo | Valor |
|-------|-------|
| **Repo** | `/Users/rafaelcosta/Projects/academia-lendaria-ads-studio-epic-20-campaign-readiness` |
| **Branch** | `codex/epic-20-campaign-readiness` |
| **HEAD (inventory tip)** | `51d39e9d68b58a4767d08b04b3c726c8d266cce8` |
| **origin/main (local ref, no fetch)** | `364f13c039f16e2e509da6525d4c12ca9042f6ed` |
| **W1.1 local merge** | `37aa302cbae485b198911e1c978b800bf7c28435` |
| **W1.1 pre-sync START_HEAD** | `5659c710f0322ca19faf2723c716d5dfffd0d1ca` |
| **W1.1 executor tip (docs pós-merge)** | `f9b08497cdb5200d594034f40cfffe98d59dc4c2` |
| **origin/main is ancestor of HEAD** | **YES** (`git merge-base --is-ancestor 364f13c HEAD` → 0) |
| **ahead origin/main** | **21** commits (`git rev-list --count origin/main..HEAD`) |
| **ahead origin/codex/epic-20-campaign-readiness** | **24** commits (local tip includes docs commits not pushed) |
| **Working tree at story start** | **clean** (no porcelain) |
| **Remote push / PR / merge** | **NOT_DONE** (HB-DEVOPS-PR-MERGE) |
| **Remote CI green invented?** | **NO** |

### Fontes lidas (canônicas / locais)

- Story `docs/stories/epic-22/STORY-22.W1.2-fechar-inventario-epic-17-20-e-21-com-head-e-bloqueios.md`
- `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md` (MP-01..MP-29)
- `docs/stories/epic-22/epic-22-state.json`, `RECONCILIATION.md`, W1.1 close evidence
- `docs/stories/epic-17/epic-17-state.json` + all `STORY-17.*` frontmatter
- `docs/stories/epic-20/epic-20-state.json` + all `STORY-20.*` + `docs/qa/epic-20-release-gate.yaml`
- `docs/stories/epic-21/epic-21-state.json` + all `STORY-21.*` + `packages/marketing-studio/package.json`
- Cross-check only (não reabertos): epic-10/12/19 state for human blockers
- Workflows locais: `.github/workflows/quality.yml`, `marketing-studio-package.yml`
- `AGENTS.md` / `Agents.md` (consumer); Constitution **ausente** no consumer (mesmo achado W1.1)
- sinkra-wave-execute path (hub worktree, read-only context from state): AUTH-1 preserved

---

## 1. Resumo executivo (não otimista)

| Epic | Status real | verification / residual | No `origin/main`? | No branch HEAD? | Done claim safe? |
|------|-------------|-------------------------|-------------------|-----------------|------------------|
| **17** | **in_progress** | **FAIL** (W3.2 NO_GO residual; W4.4 InReview FAIL; W4.1/2/3/5 ReadyForHumanPilot) | Jornada core yes (main merge); full pilot closure **no** | **yes** (incl. 17.W4.5 post-W1.1) | **NO** — epic not Done |
| **20** | **Done** | **PASS** (release gate + evidence versionados) | **yes** (ancestral em main) | **yes** | **YES** — revalidação só em 22.W3.5 |
| **21** | **blocked** | W1–W4 Done local; **W5.1 Blocked** (piloto humano Pedro); `private:true`; package **não** em main | **no** (`packages/marketing-studio` absent on origin/main) | **yes** | **NO** — blocked + off-main |

**Nenhuma story Done pré-existente foi reaberta.** Status de stories alinhados story frontmatter ↔ state (ver §2–4).

---

## 2. Epic 17 — inventário por story

**State file:** `docs/stories/epic-17/epic-17-state.json`  
**Epic status:** `in_progress` · **verification_verdict:** `FAIL`  
**Fonte:** state + frontmatter de cada `STORY-17.*` (2026-07-18)

| Story | Status | Classificação | Fonte | Evidência / nota |
|-------|--------|---------------|-------|------------------|
| 17.W1.1 | Done | **Done** | story + state | Implementação integrada; não reabrir |
| 17.W1.2 | Done | **Done** | story + state | idem |
| 17.W2.1 | Done | **Done** | story + state | idem |
| 17.W2.2 | Done | **Done** | story + state | idem |
| 17.W2.3 | Done | **Done** | story + state | idem |
| 17.W3.1 | Done | **Done** | story + state | E2E sintético; não substitui piloto humano |
| 17.W3.2 | Done (lifecycle) | **Done** + **human residual NO_GO** | story: `po_decision: NO_GO`, `pilot_outcome: NOT_COMPLETED`, `quality_gate` FAIL semantics | Story fechada como decisão NO_GO registrada — **não** significa jornada OK |
| 17.W4.1 | ReadyForHumanPilot | **ReadyForHumanPilot** | story + state | QG técnico PASS; sessão humana NOT_STARTED |
| 17.W4.2 | ReadyForHumanPilot | **ReadyForHumanPilot** | story + state | idem |
| 17.W4.3 | ReadyForHumanPilot | **ReadyForHumanPilot** | story + state | idem |
| 17.W4.4 | InReview | **InReview** + **QG FAIL** | story + state `quality_gate_verdict: FAIL` | Automação residual; **não** Done |
| 17.W4.5 | ReadyForHumanPilot | **ReadyForHumanPilot** | story + state + evidence `docs/stories/epic-17/evidence/STORY-17.W4.5.md` | Presente em HEAD e origin/main; **ausente** no pre-sync `5659c71` |

### Gap W4.5 (fechado por 22.W1.1, documentado aqui)

| Ref | 17.W4.5 story path |
|-----|--------------------|
| Pre-sync `5659c71` | **ABSENT** (`git cat-file -e` fatal) |
| Merge `37aa302` / HEAD / origin/main | **PRESENT** |

→ Gap de branch vs main para W4.5 **resolvido localmente** pelo merge W1.1.  
→ **Não** resolve piloto humano nem FAIL de W4.4.

### Epic 17 → Master plan / Epic 22

| Residual Epic 17 | MP / Story 22 | Automático vs humano |
|------------------|---------------|----------------------|
| Reexecutar piloto W3.2 | MP-06 / 22.W3.1 | **HUMAN** (Pedro) |
| Validar W4.1/2/3/5 visual | MP-07 / 22.W3.2 | **HUMAN** |
| Fechar W4.4 FAIL | MP-08 / 22.W3.3 | Automatizável (@dev/@qa) após/parallel com sessão |
| Atualizar state pós PASS humano | MP-09 / 22.W3.4 | **HUMAN gate** (só após sessão PASS) |
| Revalidar campanhas pós-jornada | MP-09A / 22.W3.5 | Validação (não inventa piloto) |

**Bloqueio humano primário:** `HB-PEDRO-PILOT-17`.

---

## 3. Epic 20 — inventário por story

**State file:** `docs/stories/epic-20/epic-20-state.json`  
**Epic status:** `Done` · **verification_verdict:** `PASS` · **closed:** `2026-07-17`

| Story | Status | Classificação | Fonte |
|-------|--------|---------------|-------|
| 20.W1.1 | Done | **Done** | story + state |
| 20.W2.1 | Done | **Done** | story + state |
| 20.W3.1 | Done | **Done** | story + state |
| 20.W4.1 | Done | **Done** | story + state |
| 20.W4.2 | Done | **Done** | story + state |
| 20.W5.1 | Done | **Done** | story + state + release gate |

### Evidências versionadas (não reexecutadas nesta story)

| Artefato | Path | Conteúdo auditável |
|----------|------|--------------------|
| Release gate | `docs/qa/epic-20-release-gate.yaml` | `verdict: PASS`, date 2026-07-17 |
| Report | `docs/qa/epic-20-campaign-readiness.md` | relatório QA |
| Evidence JSON | `docs/qa/evidence/epic-20-campaign-readiness.json` | raw evidence |
| Manifest | `docs/qa/epic-20-deliverable-manifest.yaml` | deliverable |

**Presença em origin/main:** ancestral `364f13c` contido em HEAD; evidências e stories Epic 20 presentes no tree.

### Epic 20 → Master plan / Epic 22

| Item | MP / Story 22 | Nota |
|------|---------------|------|
| Revalidação pós-jornada | MP-09A / 22.W3.5 | **não** reabre Done; só revalida gate |
| Privacy/CI residual | MP-04 / 22.W2.2 | gate privacy fail-closed (main) — workstream separado |

**Nenhum bloqueio humano novo da Epic 20.** Bloqueios de CI org são do trilho Epic 22 W2, não regressão de 20.

---

## 4. Epic 21 — inventário por story

**State file:** `docs/stories/epic-21/epic-21-state.json` (enriched by this inventory)  
**Epic status:** `blocked` · **current_wave:** `W5`  
**Package local:** `marketing-studio@0.1.0-alpha.2` · **`private: true`** (lido de `packages/marketing-studio/package.json`)  
**No origin/main:** `packages/marketing-studio/package.json` **ABSENT** em `364f13c`  
**No HEAD:** **PRESENT**

| Story | Status | Classificação | Fonte |
|-------|--------|---------------|-------|
| 21.W1.1 | Done | **Done** | story + state |
| 21.W2.1 | Done | **Done** | story + state |
| 21.W2.2 | Done | **Done** | story + state |
| 21.W3.1 | Done | **Done** | story + state |
| 21.W3.2 | Done | **Done** | story + state |
| 21.W4.1 | Done | **Done** | story + state (pipeline docs/workflow local) |
| 21.W5.1 | Blocked | **Blocked** (humano) | story: technical ACs checked; Pedro onboarding **PENDENTE** |

### Separação técnica vs humana (21.W5.1)

| Camada | Resultado documentado | Inventável por agente? |
|--------|----------------------|------------------------|
| Tarball install + init/doctor/start/stop Node 22 | PASS (story Dev Agent Record / QG Report) | Já documentado; **não reexecutado** nesta story |
| Piloto onboarding Pedro | **PENDENTE** | **NÃO** — HB humano |
| `npm install marketing-studio` do registry | **não comprovado localmente como 404 nesta sessão** (sem rede inventada); master plan + story affirm package not published | **Registry publish = HUMAN** (HB-NPM-CREDENTIAL) |
| `private: true` | **confirmado local** | Bloqueia publish público sem decisão (HB-LICENSE-DISTRIBUTION) |
| Integração main via PR | **NOT_DONE** remoto | HB-DEVOPS-PR-MERGE / 22.W4.1 |

### Epic 21 → Master plan / Epic 22

| Residual | MP / Story 22 | Tipo |
|----------|---------------|------|
| Sync branch (local) | MP-01 / 22.W1.1 | **Done local**; remote PR still open |
| Integrar PR main | MP-10 / 22.W4.1 | **HUMAN devops** |
| Manifesto public/license | MP-11 / 22.W4.2 | **HUMAN** |
| Install contract empty project | MP-12 / 22.W4.3 | Automatizável pós manifesto |
| Pipeline + secret npm | MP-13 / 22.W4.4 | **HUMAN credential** |
| Publish canary `next` | MP-14 / 22.W5.1 | **HUMAN publish** |
| Piloto Pedro install | MP-15 / 22.W5.2 | **HUMAN** |

---

## 5. Bloqueios humanos vs trabalho automatizável

### 5.1 Humanos (preservar abertos — não simular)

| ID | Descrição | Owner | Stories 22 | Prova / nota local |
|----|-----------|-------|------------|--------------------|
| **HB-PEDRO-PILOT-17** | Piloto UI Epic 17 W3.2 residual + W4.* | Pedro | W3.1–W3.4 | W3.2 NO_GO; W4 ReadyForHumanPilot / W4.4 FAIL |
| **HB-CI-RUNNER-BILLING** | Billing/runner GitHub Actions | Pedro/owner | W2.1 | Workflows usam `ubuntu-latest`; **resultado remoto não medido nesta story** (master plan: failures pré-runner — classificado **blocked-human / remote-only**) |
| **HB-NPM-CREDENTIAL** | Token/aprovação npm publish | Pedro | W4.4, W5.1, W9.2 | Workflow `marketing-studio-package.yml` exige `secrets.NPM_TOKEN` + environment `release` |
| **HB-LICENSE-DISTRIBUTION** | `private`/licença/canal | Pedro | W4.2 | `private: true` confirmado no package.json local |
| **HB-TOPOLOGY** | Hospedagem/auth turma | Pedro | W6.1 | Sem decisão formal inventada |
| **HB-RIGHTS-CF** | HOLD_RIGHTS / Epic 10 release blocked | Pedro | W7.* | epic-10 `ImplementedLocalReleaseBlocked`; epic-12 `HOLD_RIGHTS` |
| **HB-EPIC19-AUTH** | Epic 19 não autorizada | Pedro | W8.1 | epic-19 `implementation_authorized: false`, status Draft |
| **HB-DEVOPS-PR-MERGE** | Push/PR/merge | Pedro/@devops | W1.1, W4.1 | 24 commits ahead of remote branch; no push this session |

### 5.2 Resolvidos / supersedidos (histórico preservado)

| ID | Status | Nota |
|----|--------|------|
| HB-SINKRA-HUB-EXECUTOR | RESOLVED_SUPERSEDED | v3.2 → sinkra-wave-execute v8.7 |
| HB-MUX-ADAPTER-PORTABILITY | RESOLVED | hub 225.W1.2 smoke PASS (pointer consumer) |

### 5.3 Automatizável (sem fechar humano)

| Trabalho | Onde | Dependência |
|----------|------|-------------|
| Inventário/docs (esta story) | 22.W1.2 | Done local → InReview |
| CI quality steps / privacy gate / paridade local | 22.W2.* | Pode preparar código; runner green = human/org |
| Fix 17.W4.4 | 22.W3.3 | Código + QG; Done epic 17 exige humano |
| Docs/state pós-piloto | 22.W3.4 | Só após PASS humano |
| Pack scan / install contract local | 22.W4.3 | Após decisões manifesto |

---

## 6. Workflows / release paths (inventário local — **não** gate W2)

> Observação operacional para classificar HB-CI e npm. **Não** declara CI remota verde.  
> **Não** substitui Story 22.W2.1.

| Path | Name | Triggers | Runner | Secrets / env | Classificação | Local repro |
|------|------|----------|--------|---------------|---------------|-------------|
| `.github/workflows/quality.yml` | quality | `pull_request`, `push`→`main`, `workflow_dispatch` | `ubuntu-latest` (×2 jobs) | none declared; `permissions: contents: read` | **remote-only** execution; local commands mirrorable | app: `npm ci/test/typecheck/lint/build` sob `apps/academia-lendaria-ads-studio`; CF: `python -m unittest discover …` — **não reexecutado** nesta story |
| `.github/workflows/marketing-studio-package.yml` | marketing-studio-package | `pull_request` (paths), `workflow_dispatch` (publish/dist_tag) | `ubuntu-latest` | `NODE_AUTH_TOKEN: secrets.NPM_TOKEN`; job publish `environment: release` | package-quality: **remote-only** (local mirror: `npm test/prepack/pack:scan` no package); publish: **blocked-human** | Local mirror documentado em 21.W5.1; publish **proibido** a agente |

**YAML basic structure check (local):** both workflows have `name`/`on`/`jobs`, no tabs — **EXIT 0** (python structural check; PyYAML not installed).

**Custo/risco inferível do YAML (sem inventar billing $):**

- quality: até ~30+15 min de `ubuntu-latest` por run; 2 jobs paralelos possíveis
- marketing-studio-package publish: job gated por `workflow_dispatch && inputs.publish`; risco de publish indevido mitigado por environment `release` + secret — **humano**

---

## 7. Cruzamento Master Plan (MP-01..MP-29)

| MP | Story 22 | Fase | Dependência inventário 17/20/21 |
|----|----------|------|----------------------------------|
| MP-01 | 22.W1.1 | P0 | **Done local** (merge main); remote PR open |
| MP-02 | 22.W1.2 | P0 | **Esta story** — inventário |
| MP-03..05 | W2.* | P1 | CI quality (humano runner) |
| MP-06..09A | W3.* | P2 | Epic 17 residual + reval Epic 20 |
| MP-10..13 | W4.* | P3 | Epic 21 off-main + npm policy |
| MP-14..16 | W5.* | P4 | Canário + piloto install |
| MP-17..19 | W6.* | P5 | Topologia |
| MP-20..22 | W7.* | P6 | Rights CF / Epic 10–12 |
| MP-23..26 | W8.* | P7 | Epic 19 auth |
| MP-29 | W9.* | P8 | Stable |

**MP refs no `epic-22-state.json`:** 30 stories, MP-01..MP-29 + MP-09A — **completos e únicos** (verificação local 2026-07-18).

### Stale note no Master Plan (documental)

Master plan baseline texto ainda menciona “13 commits locais” na branch Epic 21.  
**Medição atual (sem fetch):** **21** ahead de `origin/main`, **24** ahead de `origin/codex/epic-20-campaign-readiness`.  
Inventário **supersede** o contador; master plan patched levemente se tocado na story — verdades de bloqueio permanecem.

---

## 8. Decisões de alinhamento de state (sem reabrir Done)

| Arquivo | Divergência pré-inventário | Ação 22.W1.2 |
|---------|---------------------------|--------------|
| `epic-17-state.json` | Status stories **já alinhados**; faltava âncora HEAD/inventário pós-W1.1 | Add `inventory_snapshot` only; **status inalterados** |
| `epic-20-state.json` | Done/PASS correto; refs existiam; faltava HEAD inventário | Add inventory anchors; **status inalterados** |
| `epic-21-state.json` | Schema mínimo; sem HEAD/`private`/main-gap | Enrich to honest inventory; **W5.1 blocked preservado**; Done W1–W4 preservados |
| Stories 17/20/21 | Alinhadas | **Não reabrir** Done |

---

## 9. O que **não** foi inventado / não foi feito

- Resultado de piloto humano Pedro (UI ou install)
- CI remota green / billing fix / runner availability medida
- npm registry 404 revalidado via rede nesta sessão (claim de master plan permanece **documental**, não re-provado)
- Autorização jurídica / license final
- Topologia de hospedagem
- Liberação HOLD_RIGHTS
- Autorização Epic 19
- Push / PR / merge / tag / release / deploy
- Wave W1 Done / Epic 22 Done
- Unattended Grok wave
- Início de qualquer story W2+

---

## 10. Decisão recomendada para o próximo gate

| Gate | Recomendação |
|------|--------------|
| **Imediato** | `@architect` QG de **22.W1.2** (InReview) — docs-only allowlist |
| **Após QG PASS + @po close** | Wave W1 pode fechar **somente** se W1.1 Done + W1.2 Done; ainda **não** autoriza W2 sozinha se HBs CI abertos |
| **W2.1** | Depende de humano/org para runner/billing; agente não inventa disponibilidade |
| **W3.\*** | Continua blocked por HB-PEDRO-PILOT-17 para aceite de jornada |
| **W4.1** | Continua HB-DEVOPS-PR-MERGE para Epic 21 → main |

**Classificação da execução 22.W1.2:**  
`EXECUTED_LOCAL_IN_REVIEW` — inventário local verificável completo; partes remotas **BLOCKED_HUMAN** / não simuladas.

---

## 11. Comandos e exits desta sessão (proporcional)

| Comando | Exit | Nota |
|---------|------|------|
| `git rev-parse HEAD` | 0 | `51d39e9…` |
| `git status --porcelain` (start) | 0 | empty |
| `git merge-base --is-ancestor 364f13c HEAD` | 0 | main ⊂ HEAD |
| `git rev-list --count origin/main..HEAD` | 0 | prints `21` |
| `git rev-list --count origin/codex/epic-20-campaign-readiness..HEAD` | 0 | prints `24` |
| `git cat-file -e 5659c71:…/STORY-17.W4.5-…` | ≠0 | W4.5 absent pre-sync |
| `git cat-file -e HEAD:…/STORY-17.W4.5-…` | 0 | present |
| `git cat-file -e 364f13c:packages/marketing-studio/package.json` | ≠0 | absent on main |
| `node -e` read package.json private | 0 | `private:true` |
| python JSON load epic-17/20/21/22 state | 0 | JSON_OK |
| python YAML structural workflows | 0 | both OK_BASIC |
| Full app test suite / remote Actions | **NOT RUN** | fora de escopo / remote-only |

Evidence companion: `docs/stories/epic-22/evidence/W1.2-INVENTORY-VALIDATION-2026-07-18.md`

---

*Inventário docs-only · @po Pax supervised · AUTH-1 · unattended Grok PROHIBITED · Pedro Valério accountable*
