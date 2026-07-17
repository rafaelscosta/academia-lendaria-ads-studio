# Epic 22 Wave W1 — Readiness Validation (ATM-WE-002 + executor reconciliation)

> **Role:** `@po` (Grok) — Synkra AIOX, repositório consumidor
> **Date:** 2026-07-17
> **Scope:** docs-only (Epic 22 W1 readiness). **Sem** implementação de produto.
> **Sanitização:** sem tokens, env values, PII ou segredos.

---

## 0. Baseline inicial (antes de mutações)

### Consumidor (target)

| Campo | Valor |
|-------|-------|
| path | `/Users/rafaelcosta/Projects/academia-lendaria-ads-studio-epic-20-campaign-readiness` |
| branch | `codex/epic-20-campaign-readiness` |
| HEAD (baseline esperado) | `42dcc1b4568888904cb63a45d19778b9a7ad1a7f` |
| HEAD (medido pré/pós) | `42dcc1b4568888904cb63a45d19778b9a7ad1a7f` (inalterado — sem commit) |
| tracking | `origin/codex/epic-20-campaign-readiness` (ahead 14; sem push) |

### Executor (sinkra-hub worktree)

| Campo | Valor |
|-------|-------|
| path | `/Users/rafaelcosta/Projects/AIOX/sinkra-hub/.claude/worktrees/epic-224-grok-wave-bootstrap` |
| branch | `codex/epic-224-grok-wave-bootstrap` |
| HEAD | `2eb085a7c6c5fb0587c5c72aeae9f307e99c49d6` |
| ancestor 224.W1.1 | `697f3fa0d435500583a5fcf37543b8f1d14a5b97` — YES |
| ancestor 224.W1.2 | `308327d077c552cc2508c2e78876248c0bc5dec4` — YES |
| skill | `sinkra-wave-execute` **v8.7.0** |
| Grok CLI | `0.2.103` (stable); modelo `grok-4.5` |

### Epic 224

| Campo | Valor |
|-------|-------|
| status | Done 3/3 |
| operational_graduation | BLOCKED (constraint) |
| smoke W1.3 | PARTIAL (Draft filter na época) |

### Estado consumidor pré-validação

| Item | Valor |
|------|-------|
| Epic 22 | Draft |
| Wave W1 | BLOCKED_BY_EXECUTOR |
| 22.W1.1 / 22.W1.2 | Draft |
| `implementation_authorized` | **true** (Pedro Valério — preservado) |

---

## 1. Plano executado

1. ATM-WE-002 checklist 10-pt + governança em 22.W1.1 / 22.W1.2
2. Promoção Ready (somente W1) após score ≥ 8.0
3. Reconciliação docs executor (state/master/handoff/reconciliation)
4. Dry-run preflight → DAG → launch grok (zero spawn real)
5. Captura de exits/outputs; restauração de telemetria/plan transitório sob `.aiox/waves/22-wave-1`
6. Sem commit/push/PR

---

## 2. Trilha incremental

| # | Timestamp (UTC) | Ação | Resultado |
|---|-----------------|------|-----------|
| 0 | 2026-07-17T23:44:25Z | Baseline SHA | consumer `42dcc1b…` / executor `2eb085a…` OK |
| 1 | 2026-07-17T23:44:25Z | Criar este evidence | criado |
| 2 | 2026-07-17T23:45:xxZ | ATM-WE-002 | 22.W1.1=9.7, 22.W1.2=9.5 PASS |
| 3 | 2026-07-17T23:45:xxZ | Promote Ready | W1.1, W1.2, Wave W1 Ready |
| 4 | 2026-07-17T23:45:39Z | Dry-run preflight/DAG/launch | pre=0, dag=0, launch=1 (jobs listed) |
| 5 | 2026-07-17T23:46:xxZ | Reconciliação state/handoff/master | READY_SUPERVISED |
| 6 | 2026-07-17T23:47:xxZ | Cleanup `.aiox/waves/22-wave-1` + finalize evidence | restored |

---

## 3. ATM-WE-002 — Story Validation scores

Checklist canônico: `wave-execute/checklists/story-validation-10pt.md` (min 8.0)
+ agent authority, human gates, file scope, rollback, evidence, No Invention.

### 22.W1.1 — score **9.7 / 10** — PASS → **Ready**

| # | Critério | Veredito | Notas |
|---|----------|----------|-------|
| 1 | Title naming | PASS | `STORY-22.W1.1-…md` (padrão monorepo N.Wn.M) |
| 2 | ACs testáveis | PASS | 6 ACs com pass/fail concretos (HEAD, paths, no push) |
| 3 | executor | PASS | `@devops` |
| 4 | quality_gate ≠ executor | PASS | `@architect` |
| 5 | depends_on | PASS | vazio |
| 6 | effort | PASS | 4h |
| 7 | repo_target | PASS | ads-studio |
| 8 | tasks | PASS | 5 tasks em sequência |
| 9 | dev_notes | PASS | AUTH-1, baseline SHAs, fora de escopo |
| 10 | no duplicate ACs | PASS | distinto de W1.2 (sync vs inventário) |
| G | agent authority | PASS | git sync = @devops; PR humano |
| G | human gates | PASS | human_gate false; AUTH-1 documentado |
| G | file scope | PASS | docs epic-21/22 + waves |
| G | rollback | PASS* | seção Rollback adicionada na validação (*enriquecimento) |
| G | evidence | PASS | AC5 path evidence |
| G | No Invention | PASS | explícito em Dev Notes |
| G | implementation_authorized | PASS | epic-level true (Pedro) — não reescrito |

**Dedução −0.3:** rollback não estava no draft original (corrigido sem mudar escopo material).

### 22.W1.2 — score **9.5 / 10** — PASS → **Ready**

| # | Critério | Veredito | Notas |
|---|----------|----------|-------|
| 1 | Title naming | PASS | `STORY-22.W1.2-…md` |
| 2 | ACs testáveis | PASS | 5 ACs (states, inventory, blockers, no reopen Done) |
| 3 | executor | PASS | `@po` |
| 4 | quality_gate ≠ executor | PASS | `@architect` |
| 5 | depends_on | PASS* | `22.W1.1` same-wave via `parallel_groups` (não exige Done prévio) |
| 6 | effort | PASS | 3h |
| 7 | repo_target | PASS | |
| 8 | tasks | PASS | 4 tasks |
| 9 | dev_notes | PASS | No Invention, AUTH-1 |
| 10 | no duplicate ACs | PASS | |
| G | agent authority | PASS | inventário docs = @po |
| G | human gates | PASS | |
| G | file scope | PASS | states 17/20/21 + epic-22 |
| G | rollback | PASS* | seção adicionada |
| G | evidence | PASS | BASELINE-INVENTORY path |
| G | No Invention | PASS | |

**Dedução −0.5:** depends_on same-wave (ADAPT documentado; alinhado a Epic 224).

### CHK-1 / CHK-2 / CHK-3

| CHK | Resultado |
|-----|-----------|
| CHK-1 status Draft→Ready (não InProgress alheio) | PASS |
| CHK-2 executor + QG non-empty | PASS |
| CHK-3 sensitive domain | N/A / docs baseline (sem domínio sensível novo) |

**Demais waves/stories:** permanecem Draft/planned — **não** promovidas.

---

## 4. Help real capturado (executor v8.7)

```text
wave-preflight.js <epic> <wave> [--json] [--out <path>] [--root <path>]

build-wave-dag.js <epic> <wave>
  --dry-run | --json | --repo-root <path> | --root <path> | --help

wave-launch.js <epic> <wave>
  --dry-run | --no-worktree | --repo-root | --root
  --engine claude|codex|grok | --prompt-file (required for grok)
  --spawn-external | --conduct | --viewer | --allow-nesting | --help
```

---

## 5. Dry-run pós-promoção Ready

**CWD launch:** consumer root (fora de `.claude/worktrees/*`).
**Scripts:** `$EXEC_ROOT/.claude/skills/sinkra-wave-execute/scripts/*`
**Outputs:** `outputs/verification/epic-22/w1-readiness/`

### 5.1 Preflight — exit **0** — PASS

```bash
node …/wave-preflight.js epic-22 W1 --json \
  --root <TARGET> --out outputs/verification/epic-22/w1-readiness/wave-plan-epic-22-W1.json
```

| Campo | Valor |
|-------|-------|
| schema_version | wave-plan-v1 |
| epic_id / wave_id | 22 / W1 |
| parallel_groups | `[["22.W1.1"],["22.W1.2"]]` |
| story status | Ready / Ready |

Artefato: `evidence/w1-readiness-preflight-summary.json`

### 5.2 build-wave-dag dry-run — exit **0** — PASS

```bash
node …/build-wave-dag.js epic-22 1 --dry-run --json --repo-root <TARGET>
```

| Campo | Valor |
|-------|-------|
| stories | 2 Ready |
| batches | 2 |
| order | `22.W1.1 → 22.W1.2` |
| executors | @devops, @po |
| quality_gates | @architect, @architect |

### 5.3 wave-launch `--engine grok` dry-run — jobs **listados** — PASS (exit 1 pós-schedule)

#### Tentativa A — sem `--spawn-external`

```bash
cd <TARGET>
node …/wave-launch.js epic-22 W1 --repo-root <TARGET> \
  --engine grok --prompt-file <safe> --dry-run --no-worktree --viewer none
```

| Campo | Valor |
|-------|-------|
| exit | **1** |
| engine log | `engine: grok` + prompt-file abs |
| schedule | `2 stories \| 2 batches \| 2.1h calibrated` |
| jobs | BATCH 0: `22.W1.1 @devops -> @architect` |
| plan | batches com `22.W1.1` e `22.W1.2` Ready |
| fail reason | `--engine grok requires --spawn-external <adapter>` (após schedule) |
| spawn real | **NENHUM** |

#### Tentativa B/C — `--spawn-external auto` / `rmux`

| Campo | Valor |
|-------|-------|
| exit | **1** |
| engine | grok; Mode MuxAdapter |
| fail | `Cannot find module <TARGET>/services/mux-adapter/dist/interface.js` |
| spawn real | **NENHUM** |

**Interpretação No Invention:** jobs e engine Grok **apareceram** no schedule após Ready.
Exit ≠ 0 reflete path de adapter (mux no consumer) / requisito spawn-external — **não**
regressão Draft e **não** prova de dispatch real.

### 5.4 EngineCommandBuilder (sem spawn) — PASS

```text
grok --prompt-file "…" -m grok-4.5 --permission-mode dontAsk \
  --no-subagents --disable-web-search --no-memory
```

| Check | |
|-------|--|
| bypass / always-approve | NO |
| --resume | NO |
| --conduct / nyx | NO |
| model | grok-4.5 |
| recovery | timeout+handoff |

Artefato: `evidence/w1-readiness-engine-command.json`

### 5.5 Plan summary (jobs)

Ver `evidence/w1-readiness-plan-summary.json`:

- Batch 0: `22.W1.1` Ready @devops → @architect
- Batch 1: `22.W1.2` Ready @po → @architect depends_on `22.W1.1`
- dag_order: `["22.W1.1","22.W1.2"]`

### 5.6 No-mutation / cleanup

| Check | Resultado |
|-------|-----------|
| consumer HEAD | `42dcc1b…` estável |
| plan transitório `.aiox/waves/22-wave-1` | copiado para outputs; **removido** do tree |
| `.synapse` | ausente / limpo |
| spawn Grok/app/worktree story | zero |
| commit/push/PR | zero |

---

## 6. execution_readiness (registrado em state)

| Campo | Valor |
|-------|-------|
| `executor_compatibility` | **READY_SUPERVISED** |
| `wave_1_dry_run` | **PASS** (jobs listados + engine grok) |
| `wave_1_real_dispatch` | **NOT_STARTED** |
| `unattended_grok_wave` | **PROHIBITED_BY_ADR** |

### HB-SINKRA-HUB-EXECUTOR

**RESOLVED_SUPERSEDED** (histórico preservado em state + handoff; não apagado).

Motivo: v3.2 BUG-1/2/3 superseded por Epic 224 v8.7 + dry-run jobs no consumidor.

---

## 7. Constraints (não alegar o contrário)

1. **Nenhuma execução real** de 22.W1.1 / 22.W1.2 ocorreu.
2. Unattended Grok wave proibido (ADR-GROK-EXEC).
3. AUTH-1: sem push/PR/merge/tag/deploy.
4. Launch full path com MuxAdapter no consumer ainda falha por ausência de
   `services/mux-adapter` no ads-studio — dispatch supervisionado deve usar path
   de scripts/adapter do hub ou adapter local aprovado.
5. Epic 224 `operational_graduation` permanece constraint no hub.
6. Demais human blockers (Pedro pilot, npm, billing, rights, Epic19) intactos.

---

## 8. Arquivos alterados nesta sessão (docs-only)

| Path | Ação |
|------|------|
| `docs/stories/epic-22/evidence/W1-READINESS-VALIDATION-2026-07-17.md` | create |
| `docs/stories/epic-22/evidence/w1-readiness-*.json/txt` | create |
| `docs/stories/epic-22/STORY-22.W1.1-*.md` | Ready + validation |
| `docs/stories/epic-22/STORY-22.W1.2-*.md` | Ready + validation |
| `docs/stories/epic-22/epic-22-state.json` | In Progress / Ready W1 / readiness |
| `docs/stories/epic-22/EPIC-22-STUDENT-RELEASE-2026.md` | reconciliação executor |
| `docs/stories/epic-22/HANDOFF-SINKRA-HUB-WAVE-EXECUTE.md` | v8.7 + histórico |
| `docs/stories/epic-22/RECONCILIATION.md` | update |
| `outputs/verification/epic-22/w1-readiness/**` | dry-run artifacts |

**Não tocados:** código app/runtime/test/workflow/package; waves W2–W9 stories.

---

## 9. Próximo gate

**@architect** — quality gate de readiness / pré-dispatch:

1. Revisar scores ATM-WE-002 e promoção Ready.
2. Confirmar dry-run evidence (jobs + engine grok + zero spawn).
3. Autorizar (ou não) **dispatch real supervisionado** de W1.1 (@devops) → W1.2 (@po).
4. Não autorizar unattended Grok nem `--conduct` com grok.

---

*Validator: @po (Grok) · Epic 22 W1 readiness · 2026-07-17 · real_dispatch=NOT_STARTED*
