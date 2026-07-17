# Handoff — Sinkra Wave Execute (Hub) × Epic 22

**Tipo:** contrato de executor externo (Sinkra Hub) para o repositório consumidor
`academia-lendaria-ads-studio`.

**Atualizado:** 2026-07-17 (@architect Grok independent — W1 readiness gate)
**Accountable produto (notify):** Pedro Valério
**Repo consumidor:** `rafaelscosta/academia-lendaria-ads-studio`
**Epic:** Epic 22 Wave 1

---

## Status atual (2026-07-17 — post architect gate)

| Campo | Valor |
|-------|-------|
| Executor legado v3.2 (hub-only) | **SUPERSEDED** (histórico preservado abaixo) |
| Executor canônico atual | `sinkra-wave-execute` **v8.7.0** no worktree Epic 224 |
| Executor HEAD | `2eb085a7c6c5fb0587c5c72aeae9f307e99c49d6` |
| Functional commits | `697f3fa0…` (ROOT portável), `308327d0…` (`--engine grok`) |
| Epic 224 | Done 3/3; `operational_graduation=BLOCKED` (constraint) |
| Consumer stories 22.W1.1 / 22.W1.2 | **Ready** (ATM-WE-002 PASS 9.7 / 9.5) |
| Consumer Wave W1 | **BLOCKED_BY_ADAPTER_PORTABILITY** |
| Story validation gate | **PASS** (separado do dispatch) |
| `executor_compatibility` | **PARTIAL_ROOT_OK_ADAPTER_BLOCKED** |
| `wave_1_dry_run` | **PARTIAL** (jobs listados; full path exit 1) |
| `wave_1_real_dispatch` | **BLOCKED** |
| `wave_1_dispatch` | **BLOCKED_BY_ADAPTER_PORTABILITY** |
| `unattended_grok_wave` | **PROHIBITED_BY_ADR** |
| HB-SINKRA-HUB-EXECUTOR | **RESOLVED_SUPERSEDED** (BUG-1/2/3) |
| HB-MUX-ADAPTER-PORTABILITY | **OPEN** (novo — architect gate) |

**AUTH-1 intacto:** builder/launcher **nunca** faz push/tag/PR/merge. Sem remotos nesta
sessão de readiness.

**Questão central (architect):** dispatch real supervisionado de story externa com
`wave-launch` do executor + `--repo-root` do consumidor **sem copiar** mux-adapter?

**Resposta:** **NÃO** no HEAD `2eb085a`. Ver § Contrato de correção mínimo.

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

### Help real (capturado — sem flag de adapter root)

```text
wave-preflight.js <epic> <wave> [--json] [--out <path>] [--root <path>]

build-wave-dag.js <epic> <wave>
  --dry-run | --json | --repo-root <path> | --root <path> | --help

wave-launch.js <epic> <wave>
  --dry-run | --no-worktree | --repo-root | --root
  --engine claude|codex|grok | --prompt-file <path>  # required for grok
  --spawn-external <rmux|wezterm|nyx|cnvs|auto> | --conduct | --viewer | --help
  # NÃO existe: --mux-adapter-root | --adapter-path | MUX_ADAPTER_ROOT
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

#### 3b) com `--spawn-external auto` — exit 1 (blocker material)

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

| Campo | Valor |
|-------|-------|
| Adapter init | **OK** — `WezTermAdapter` (factory via `__dirname` / executor) |
| Capability import | **FAIL** — `Cannot find module <TARGET>/services/mux-adapter/dist/interface.js` |
| spawn real | **NENHUM** |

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

### Após o fix

Re-rodar gate @architect no consumer; só então considerar desbloquear
`wave_1_real_dispatch` sob supervisão humana (unattended continua proibido).

---

## O que NÃO fazer

- Declarar execução real de 22.W1.* ou wave dispatch READY sem full dry-run exit 0.
- Tratar “jobs listados” como autorização de dispatch.
- Unattended Grok wave (`PROHIBITED_BY_ADR`).
- `--conduct nyx|cnvs` com `--engine grok`.
- `bypassPermissions` / `always-approve` / `--resume` inventados.
- Copiar/vendorizar `services/mux-adapter` no repositório produto.
- Inventar story de produto para corrigir portabilidade do adapter.
- Push / PR / merge / tag / deploy / publish (AUTH-1).
- Apagar o histórico BUG-1/2/3 deste handoff.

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

### BUG-2 — `ROOT` preso ao Hub — SUPERSEDED (parcial)

`--repo-root` / `--root` apontam o consumidor para stories/state/DAG — **comprovado**.
**Residual P0:** capability imports de mux-adapter ainda usam o mesmo `ROOT` consumer
→ ver `HB-MUX-ADAPTER-PORTABILITY`.

### BUG-3 — Regex de story ID incompatível com `N.Wn.M` — SUPERSEDED

IDs `22.W1.1` / `22.W1.2` parseados e listados no DAG após Ready.

### Critérios de aceite originais → estado

| Critério | Estado 2026-07-17 |
|----------|-------------------|
| `node -c` / load sem SyntaxError | PASS (v8.7) |
| Dry-run epic-22 1 no cwd consumidor (DAG) | PASS (exit 0 pós-Ready) |
| Plano com 22.W1.1/22.W1.2 + executor/QG/depends_on | PASS |
| AUTH-1 intacto | PASS |
| Full wave-launch Grok+spawn-external dry-run exit 0 | **FAIL** (adapter portability) |
| Dispatch real | **BLOCKED** |

---

## Evidências no consumidor

| Artefato | Path |
|----------|------|
| Readiness validation (@po) | `docs/stories/epic-22/evidence/W1-READINESS-VALIDATION-2026-07-17.md` |
| Architect gate | `docs/stories/epic-22/evidence/W1-READINESS-ARCHITECT-REVIEW-2026-07-17.md` |
| Architect exits / path proof | `docs/stories/epic-22/evidence/w1-architect-*.txt` |
| State | `docs/stories/epic-22/epic-22-state.json` |
| Outputs dry-run PO | `outputs/verification/epic-22/w1-readiness/` |
| Outputs dry-run architect | `outputs/verification/epic-22/w1-architect-gate/` |
| Epic 224 smoke (hub) | `docs/stories/epic-224/evidence/w1.3-smoke-evidence.md` (executor) |
| Epic 224 architect QG | `docs/stories/epic-224/evidence/w1.3-architect-review.md` (executor) |

## Contato / autoridade

- Aceite de dispatch real Wave 1: **somente após** fix de adapter portability + full dry-run exit 0 + QG @architect + ack humano (Pedro)
- Merge de correções no Hub: donos Sinkra Hub / `@devops` do Hub
- Implementação 22.W1.1: **@devops** · 22.W1.2: **@po** · QG ambos: **@architect**
- Fallback se urgente: execução **manual** supervisionada fora do wave-launch — **não** conta como wave dispatch READY
