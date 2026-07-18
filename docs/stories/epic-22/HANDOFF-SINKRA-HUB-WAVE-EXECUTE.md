# Handoff — Sinkra Wave Execute (Hub) × Epic 22

**Tipo:** contrato de executor externo (Sinkra Hub) para o repositório consumidor
`academia-lendaria-ads-studio`.

**Atualizado:** 2026-07-18 (@po Pax / Grok — consumer 22.W1.2 formal close + Wave W1 local Done; prior: hub 225.W1.2 portability smoke PASS)
**Accountable produto (notify):** Pedro Valério
**Repo consumidor:** `rafaelscosta/academia-lendaria-ads-studio`
**Epic:** Epic 22 Wave 1

---

## Status atual (2026-07-18 — pós 22.W1.2 PO close / Wave W1 local Done)

| Campo | Valor |
|-------|-------|
| Executor legado v3.2 (hub-only) | **SUPERSEDED** (histórico preservado abaixo) |
| Executor canônico atual | `sinkra-wave-execute` no worktree Epic 224/225 |
| Executor HEAD (smoke 225.W1.2) | `358e81c640dc918032459e73c6aa5317c9440209` |
| Functional commits | `697f3fa0…` (ROOT), `308327d0…` (engine grok), `4b40322420…` (MUX_ROOT split 225.W1.1) |
| Epic 224 | Done 3/3 (reference) |
| Epic 225 W1.1 | **Done** (MUX_ROOT/CONSUMER_ROOT split) |
| Epic 225 W1.2 | smoke **PASS** (hub evidence; consumer pointer present) |
| Consumer story 22.W1.1 | **Done** local (@po close 2026-07-18; merge `37aa302`) — **remote push/PR/merge NOT_DONE** |
| Consumer story 22.W1.2 | **Done** local (@po formal close 2026-07-18; QG PASS 9.0) — inventário 17/20/21 |
| Consumer Wave W1 | **Done (local P0 definition only)** — gate: states 17/20/21 alinhados + plano integração |
| Consumer Epic 22 | **In Progress** — **não** Done |
| Wave W2+ | **NOT STARTED** (planned/Draft) |
| Story validation gate | **PASS** (ATM-WE-002 W1.1 9.7 / W1.2 9.5) |
| `executor_compatibility` | **ROOT_AND_ADAPTER_OK** |
| `wave_1_dry_run` | **PASS** (preflight0 + dag0 + launch0 completo) |
| `wave_1_real_dispatch` | **EXECUTED_LOCAL_DONE** (W1.1+W1.2 local Done) — **não** remote complete |
| `remote_push_pr_merge` | **NOT_DONE** (HB-DEVOPS-PR-MERGE; AUTH-1) |
| `wave_1_dispatch` | **DONE_LOCAL_SUPERVISED** |
| `unattended_grok_wave` | **PROHIBITED_BY_ADR** |
| Human UI pilot claim | **none** |
| HB-SINKRA-HUB-EXECUTOR | **RESOLVED_SUPERSEDED** (BUG-1/2/3) |
| HB-MUX-ADAPTER-PORTABILITY | **RESOLVED** por evidence hub **225.W1.2** |

**AUTH-1 intacto:** builder/launcher **nunca** faz push/tag/PR/merge. Remote push/PR/merge
de 22.W1.1 permanece **humano @devops** (HB-DEVOPS-PR-MERGE).

**Questão central (architect):** dispatch real supervisionado de story externa com
`wave-launch` do executor + `--repo-root` do consumidor **sem copiar** mux-adapter?

**Resposta (pós 225.W1.2 + consumer W1 local Done):** dry-run path **SIM** (exit 0 com
`--mux-root` executor). Product stories 22.W1.1/W1.2 foram executadas **supervisionadas
story-by-story** (local Done). **Remote** permanece **NOT_DONE**. Unattended Grok
**PROHIBITED**. Wave W2 **não** autorizada por este handoff.

### Histórico (snapshot 2026-07-17/18 pós 225.W1.2 — não apagar)

Na resolução do adapter portability, consumer ainda estava:

| Campo (época) | Valor histórico |
|---------------|-----------------|
| 22.W1.1 / 22.W1.2 | Ready (ATM-WE-002) — **não** InProgress/Done |
| Wave W1 | READY_FOR_SUPERVISED_STORY_BY_STORY |
| `wave_1_real_dispatch` | **NOT_STARTED** |

Esse snapshot permanece no audit trail (`epic-22-state.w1_architect_gate.superseded_by`,
`historical_snapshot: true`). Path ativo: `execution_readiness`.

---

## Paths e comandos reproduzíveis (v8.7)

```bash
export EXEC_ROOT="/Users/rafaelcosta/Projects/AIOX/sinkra-hub/.claude/worktrees/epic-224-grok-wave-bootstrap"
export TARGET_ROOT="/Users/rafaelcosta/Projects/academia-lendaria-ads-studio-epic-20-campaign-readiness"
export SCRIPTS="$EXEC_ROOT/.claude/skills/sinkra-wave-execute/scripts"
export OUT="$TARGET_ROOT/outputs/verification/epic-22/w1-architect-gate"
mkdir -p "$OUT"

# Prompt dry-run seguro (sem secrets)
cat > "$OUT/dry-run-prompt.txt" <<'EOF'
# dry-run only — do not implement product stories
EOF
```

### Help real (pós 225.W1.1 — `--mux-root` existe)

```text
wave-preflight.js <epic> <wave> [--json] [--out <path>] [--root <path>]

build-wave-dag.js <epic> <wave>
  --dry-run | --json | --repo-root <path> | --root <path> | --help

wave-launch.js <epic> <wave>
  --dry-run | --no-worktree | --repo-root | --root
  --mux-root <path>   # optional monorepo root for services/mux-adapter (default: script-anchored executor)
  --engine claude|codex|grok | --prompt-file <path>  # required for grok
  --spawn-external <rmux|wezterm|nyx|cnvs|auto> | --conduct | --viewer | --help
```

### 1) Preflight — exit 0 (PASS)

```bash
node "$SCRIPTS/wave-preflight.js" epic-22 W1 \
  --json \
  --root "$TARGET_ROOT" \
  --out "$OUT/wave-plan-epic-22-W1.json"
```

**Medido @po e reconfirmado @architect:** exit `0`; `wave-plan-v1`; groups
`[["22.W1.1"],["22.W1.2"]]`; statuses Ready.

### 2) build-wave-dag dry-run — exit 0 (PASS)

```bash
node "$SCRIPTS/build-wave-dag.js" epic-22 1 \
  --dry-run --json \
  --repo-root "$TARGET_ROOT"
```

**Medido:** exit `0`; 2 stories Ready; batches `22.W1.1 → 22.W1.2`.

### 3) wave-launch dry-run (engine grok) — full path FAIL

**CWD:** root do consumidor (fora de `.claude/worktrees/*` — Invariant 2).

#### 3a) sem `--spawn-external` — exit 1 (após schedule)

```bash
cd "$TARGET_ROOT"
node "$SCRIPTS/wave-launch.js" epic-22 W1 \
  --repo-root "$TARGET_ROOT" \
  --engine grok \
  --prompt-file "$OUT/dry-run-prompt.txt" \
  --dry-run \
  --no-worktree \
  --viewer none
```

| Campo | Valor |
|-------|-------|
| jobs | 22.W1.1 / 22.W1.2 listados |
| engine | grok |
| fail | `--engine grok requires --spawn-external <adapter>` |
| spawn real | **NENHUM** |

#### 3b) com `--spawn-external auto` — histórico exit 1 (pré 225.W1.1)

```bash
cd "$TARGET_ROOT"
node "$SCRIPTS/wave-launch.js" epic-22 W1 \
  --repo-root "$TARGET_ROOT" \
  --engine grok \
  --prompt-file "$OUT/dry-run-prompt.txt" \
  --spawn-external auto \
  --dry-run \
  --no-worktree \
  --viewer none
```

| Campo | Valor (pré-fix HEAD `2eb085a`) |
|-------|-------|
| Adapter init | **OK** — `WezTermAdapter` (factory via `__dirname` / executor) |
| Capability import | **FAIL** — `Cannot find module <TARGET>/services/mux-adapter/dist/interface.js` |
| spawn real | **NENHUM** |

#### 3c) pós 225.W1.1 + smoke 225.W1.2 — exit 0 (PASS)

```bash
cd "$TARGET_ROOT"
node "$SCRIPTS/wave-launch.js" epic-22 W1 \
  --repo-root "$TARGET_ROOT" \
  --mux-root "$EXEC_ROOT" \
  --engine grok \
  --prompt-file <safe-prompt> \
  --spawn-external auto \
  --dry-run \
  --no-worktree \
  --viewer none
```

| Campo | Valor (executor HEAD `358e81c6…`, consumer `b498523…`) |
|-------|-------|
| Exit | **0** completo |
| Adapter | **OK** — `WezTermAdapter` |
| Capability import | **OK** via MUX_ROOT=executor (sem vendor no consumer) |
| Jobs | `22.W1.1` + `22.W1.2` listados |
| CMD Grok | `--prompt-file … -m grok-4.5 --permission-mode dontAsk --no-subagents --disable-web-search --no-memory` |
| Forbidden flags | sem `bypassPermissions` / `always-approve` / `--resume` |
| spawn real / worktree / viewer | **NENHUM** |
| Evidence hub | `docs/stories/epic-225/evidence/W1.2-SMOKE-2026-07-17.md` |
| Evidence consumer pointer | `docs/stories/epic-22/evidence/W1.2-HUB-PORTABILITY-SMOKE-PASS-2026-07-17.md` |

**Nota:** exit 0 do dry-run **não** inicia dispatch real de produto.

### Prova de path (architect)

```text
OK   <EXECUTOR>/services/mux-adapter/dist/interface.js
MISS <CONSUMER>/services/mux-adapter/dist/interface.js
OK   factory via __dirname → executor monorepo
```

### Comando Grok planejado (EngineCommandBuilder — sem spawn)

```text
grok --prompt-file "<prompt>" -m grok-4.5 --permission-mode dontAsk \
  --no-subagents --disable-web-search --no-memory
```

| Check | Resultado |
|-------|-----------|
| Grok CLI | 0.2.103 |
| model | grok-4.5 |
| dontAsk | YES |
| bypassPermissions / always-approve | **NO** |
| --resume | **NO** |
| --conduct / nyx / cnvs | **NO** (proibido com grok — ADR G7) |
| recovery | timeout+handoff |

---

## Source analysis (executor HEAD 2eb085a)

| Site | Âncora | Linha (aprox.) | Resultado no consumer |
|------|--------|----------------|------------------------|
| `DEFAULT_ROOT` | `__dirname` → monorepo skill | L66 | executor OK |
| `ROOT` | `--repo-root` override | L68, L149 | consumer |
| `EngineCommandBuilder` require | `DEFAULT_ROOT` | L82–L87 | OK |
| `getMuxAdapterInstance` factory | `__dirname` relative | L2528–L2529 | OK (WezTermAdapter) |
| capability `interface.js` / `capabilities.js` | `path.join(ROOT, 'services/mux-adapter/...')` | **L3215–L3218** | **FAIL** |
| conductor-loop / conductor-state | `ROOT` + mux path | L3385–L3388 | falharia se chegasse |
| grok sem spawn-external | FAIL FAST | L3332–L3337 | exit 1 |

**Não inventado:** não há flag/env documentada para informar adapter root/path/bin.

---

## Contrato de correção mínimo (executor bootstrap — NÃO implementar neste handoff)

**Classificação:** story de **bootstrap no Sinkra Hub / `sinkra-wave-execute`**.
**Proibido** transformar em story de produto `22.W*` ou copiar adapter para ads-studio.

### Título sugerido

`STORY-XXX — Separar EXECUTOR_ROOT (mux-adapter) de CONSUMER_ROOT (--repo-root) no wave-launch`

### Aceite mínimo

1. `CONSUMER_ROOT` = `--repo-root`/`--root` (stories, state, waves, worktrees, outputs de produto).
2. `MUX_ROOT` / `EXECUTOR_ROOT` = âncora script (`DEFAULT_ROOT`) para **todos** os imports de
   `services/mux-adapter/**` (factory, interface, capabilities, conductor-*).
3. Opcional: flag documentada `--mux-adapter-root` **somente se** implementada de verdade
   (não inventar env).
4. Default sem `--repo-root` permanece byte-compatible no hub.
5. Claude legado sem `--spawn-external` inalterado.
6. Grok + conductor permanece FAIL FAST (ADR-GROK-EXEC G7).
7. **Prova exit 0:**
   ```bash
   cd <CONSUMER>
   node <EXEC>/…/wave-launch.js epic-22 W1 \
     --repo-root <CONSUMER> \
     --engine grok --prompt-file <safe> \
     --spawn-external auto \
     --dry-run --no-worktree --viewer none
   # expect exit 0; zero spawn real; sem services/mux-adapter no consumer
   ```

### Owner

Sinkra Hub `@dev` / maintainers de `sinkra-wave-execute` · QG `@architect` hub.

### Após o fix (225.W1.1 + 225.W1.2) + consumer W1 local Done — estado atual

- Full dry-run exit **0** comprovado (smoke 225.W1.2).
- `HB-MUX-ADAPTER-PORTABILITY` = **RESOLVED**.
- Consumer Wave W1 = **Done (local P0)** após 22.W1.1 + 22.W1.2 formal close.
- `wave_1_real_dispatch` = **EXECUTED_LOCAL_DONE** (local only).
- `remote_push_pr_merge` = **NOT_DONE**.
- Epic 22 = **In Progress**; Wave W2 = **NOT STARTED**.
- Unattended Grok continua **PROHIBITED**.

---

## O que NÃO fazer

- Declarar Epic 22 Done ou Wave W2 iniciada sem autorização humana story-by-story.
- Tratar dry-run exit 0 como remote complete / CI green / npm publish.
- Confundir Wave W1 **local Done** com remote push/PR/merge Done.
- Unattended Grok wave (`PROHIBITED_BY_ADR`).
- `--conduct nyx|cnvs` com `--engine grok`.
- `bypassPermissions` / `always-approve` / `--resume` inventados.
- Copiar/vendorizar `services/mux-adapter` no repositório produto.
- Push / PR / merge / tag / deploy / publish (AUTH-1) sem `@devops`.
- Apagar o histórico BUG-1/2/3 ou o P0 architect gate deste handoff.
- Claim de piloto UI humano.

---

## Histórico — BUG-1/2/3 do executor v3.2 (SUPERSEDED, não apagar)

> Registro original do bootstrap Epic 22 (2026-07-17). Mantido para auditoria.
> **Status:** SUPERSEDED por Epic 224 (sinkra-wave-execute v8.7 + smoke W1.3).

### Script legado com falha (v3.2)

```text
/Users/rafaelcosta/Projects/AIOX/sinkra-hub/.agents/skills/wave-execute/scripts/build-wave-dag.js
```

Preflight observado (época bootstrap):

```text
SyntaxError: Identifier 'aiox' has already been declared
  at detectStateDir (build-wave-dag.js:~48)
```

### BUG-1 — `const aiox` duplicado em `detectStateDir` — SUPERSEDED

Scripts v8.7 no worktree Epic 224 carregam sem SyntaxError.

### BUG-2 — `ROOT` preso ao Hub — SUPERSEDED (portabilidade completa em 225)

`--repo-root` / `--root` apontam o consumidor para stories/state/DAG — **comprovado**.
Residual P0 de mux-adapter sob consumer ROOT: **RESOLVED** por hub Epic 225
(W1.1 MUX_ROOT split + W1.2 external smoke PASS). Histórico OPEN preservado.

### BUG-3 — Regex de story ID incompatível com `N.Wn.M` — SUPERSEDED

IDs `22.W1.1` / `22.W1.2` parseados e listados no DAG após Ready.

### Critérios de aceite originais → estado

| Critério | Estado (atualizado 2026-07-17/18) |
|----------|-----------------------------------|
| `node -c` / load sem SyntaxError | PASS (v8.7) |
| Dry-run epic-22 1 no cwd consumidor (DAG) | PASS (exit 0 pós-Ready) |
| Plano com 22.W1.1/22.W1.2 + executor/QG/depends_on | PASS |
| AUTH-1 intacto | PASS |
| Full wave-launch Grok+spawn-external dry-run exit 0 | **PASS** (hub **225.W1.2**; era FAIL pre-MUX_ROOT split) |
| Dispatch real (consumer W1 product stories) | **EXECUTED_LOCAL_DONE** (22.W1.1 + 22.W1.2 supervised; remote **NOT_DONE**) |

---

## Evidências no consumidor

| Artefato | Path |
|----------|------|
| Readiness validation (@po) | `docs/stories/epic-22/evidence/W1-READINESS-VALIDATION-2026-07-17.md` |
| Architect gate (histórico P0 2026-07-17) | `docs/stories/epic-22/evidence/W1-READINESS-ARCHITECT-REVIEW-2026-07-17.md` |
| Architect exits / path proof | `docs/stories/epic-22/evidence/w1-architect-*.txt` |
| Portability smoke PASS pointer | `docs/stories/epic-22/evidence/W1.2-HUB-PORTABILITY-SMOKE-PASS-2026-07-17.md` |
| W1.1 sync / QG / PO close | `docs/stories/epic-22/evidence/W1.1-*-2026-07-1*.md` |
| W1.2 inventory / QG / PO close | `docs/stories/epic-22/evidence/BASELINE-INVENTORY.md`, `W1.2-*-2026-07-18.md` |
| State | `docs/stories/epic-22/epic-22-state.json` |
| Outputs dry-run PO | `outputs/verification/epic-22/w1-readiness/` |
| Outputs dry-run architect | `outputs/verification/epic-22/w1-architect-gate/` |
| Epic 224 smoke (hub) | `docs/stories/epic-224/evidence/w1.3-smoke-evidence.md` (executor) |
| Epic 224 architect QG | `docs/stories/epic-224/evidence/w1.3-architect-review.md` (executor) |
| Epic 225 W1.2 smoke (hub) | `docs/stories/epic-225/evidence/W1.2-SMOKE-2026-07-17.md` (executor) |

## Contato / autoridade

- Wave W1 **local** está **Done** (22.W1.1 + 22.W1.2 formal close). **Remote** push/PR/merge e Wave **W2** exigem autorização humana story-by-story / `@devops`. Unattended Grok **PROHIBITED**.
- Path ativo de lifecycle: `execution_readiness` + `waves[W1]` no `epic-22-state.json` (não o snapshot histórico `w1_architect_gate.superseded_by`).
- Merge de correções no Hub: donos Sinkra Hub / `@devops` do Hub
- Implementação 22.W1.1: **@devops** · 22.W1.2: **@po** · QG ambos: **@architect** · close: **@po**
- Fallback se urgente: execução **manual** supervisionada fora do wave-launch
- Operacional: preferir `cwd = consumer` (não cwd dentro de `.claude/worktrees/*` no executor) para evitar HALT Invariant 2
