# Epic 22 Wave W1 — Architect Readiness Gate (independent)

> **Role:** `@architect` (Grok independent) — quality gate de readiness / pré-dispatch
> **Date:** 2026-07-17
> **Scope:** docs-only. **Sem** implementação de produto. **Sem** commit/push/PR/merge.
> **Sanitização:** sem tokens, env values, PII ou segredos.

---

## 0. Veredito executivo

| Dimensão | Veredito |
|----------|----------|
| **Story validation (ATM-WE-002)** | **PASS** — 22.W1.1 score 9.7 Ready; 22.W1.2 score 9.5 Ready |
| **Wave W1 content readiness** | Stories permanecem **Ready** |
| **Wave W1 real dispatch** | **BLOCKED_BY_ADAPTER_PORTABILITY** |
| **`execution_readiness.wave_1_real_dispatch`** | **BLOCKED** |
| **Gate “Ready for Commit / authorize real dispatch”** | **FAIL — não autorizar** |
| **Unattended Grok / conductor+grok** | Continua **PROHIBITED_BY_ADR** |

**Questão central:** é possível dispatch real supervisionado de story **externa** usando
`wave-launch` do executor + `--repo-root` do consumidor **sem copiar** `services/mux-adapter`
para o produto?

**Resposta:** **NÃO** no executor HEAD `2eb085a` (v8.7). Bloqueio material no path de
resolução do adapter — não é story de produto falsa.

---

## 1. Baseline medido (gate)

### Consumidor

| Campo | Valor |
|-------|-------|
| path | `/Users/rafaelcosta/Projects/academia-lendaria-ads-studio-epic-20-campaign-readiness` |
| HEAD esperado | `42dcc1b4568888904cb63a45d19778b9a7ad1a7f` |
| HEAD medido | `42dcc1b4568888904cb63a45d19778b9a7ad1a7f` |
| branch | `codex/epic-20-campaign-readiness` |
| mutações de código app/runtime/test/workflow/package | **nenhuma** |
| sujo | somente `docs/stories/epic-22/**` + `outputs/**` |

### Executor

| Campo | Valor |
|-------|-------|
| path | `/Users/rafaelcosta/Projects/AIOX/sinkra-hub/.claude/worktrees/epic-224-grok-wave-bootstrap` |
| HEAD | `2eb085a7c6c5fb0587c5c72aeae9f307e99c49d6` |
| skill | `sinkra-wave-execute` v8.7.0 |
| `services/mux-adapter/dist/interface.js` no executor | **existe** |
| mesmo path no consumer | **não existe** |

### Epic 224 (contexto)

| Campo | Valor |
|-------|-------|
| status | Done 3/3 |
| `operational_graduation` | BLOCKED (constraint) |
| smoke W1.3 | PARTIAL (Draft-era) — não confunde com este gate |

---

## 2. Separação de gates (obrigatória)

### (a) Story validation — PASS (mantém Ready)

Revisão independente da evidência `@po` (`W1-READINESS-VALIDATION-2026-07-17.md`):

| Story | Score | Status | QG architect |
|-------|-------|--------|--------------|
| 22.W1.1 | 9.7 | Ready | **confirmado** — ACs testáveis, executor≠QG, scope docs, AUTH-1, No Invention |
| 22.W1.2 | 9.5 | Ready | **confirmado** — inventário docs; depends_on same-wave ADAPT aceitável |

**Não** rebaixar stories para Draft. Conteúdo/prontidão de story ≠ executabilidade de wave.

### (b) Wave dispatch executability — BLOCKED

Critério do gate: path de adapter real existe **ou** é configurável **e** dry-run
**completo** com `--engine grok --spawn-external <adapter>` passa exit 0.

| Check | Resultado |
|-------|-----------|
| Preflight exit 0 | PASS |
| build-wave-dag dry-run exit 0 | PASS |
| Jobs listados (22.W1.1 → 22.W1.2) | PASS (insuficiente sozinho) |
| `--engine grok` sem `--spawn-external` exit 0 | **FAIL** exit 1 (requisito spawn-external) |
| `--engine grok --spawn-external auto` dry-run exit 0 | **FAIL** exit 1 (mux interface sob consumer ROOT) |
| Flag/config real para adapter root/path/bin | **NÃO EXISTE** (help + source) |
| Spawn real / worktree story / unattended | **zero** (seguro) |

**Jobs listados antes do erro NÃO autorizam execução real.**

---

## 3. Findings (com arquivo/linha)

### P0 — BLOCKER: mux-adapter capability path amarra a `ROOT` do consumidor

**Arquivo:**
`…/sinkra-wave-execute/scripts/wave-launch.js` **L3215–L3218**

```js
const ifaceUrl = … path.join(ROOT, 'services', 'mux-adapter', 'dist', 'interface.js')
const capRegUrl = … path.join(ROOT, 'services', 'mux-adapter', 'dist', 'capabilities.js')
```

Com `--repo-root <CONSUMER>`, `ROOT` = consumer. Consumer **não** tem
`services/mux-adapter/`. Dry-run reexecutado:

```text
[WAVE-LAUNCH] Adapter ready: WezTermAdapter
[WAVE-LAUNCH] Fatal: Cannot find module
  '<CONSUMER>/services/mux-adapter/dist/interface.js'
  imported from …/wave-launch.js
```

**Impacto:** Grok **exige** `--spawn-external` (L3332–L3337). Path completo de dispatch
supervisionado Grok **não completa**.

### P0 — BLOCKER: split-brain DEFAULT_ROOT vs ROOT (mesma sessão)

| Resolução | Âncora | Resultado medido |
|-----------|--------|------------------|
| `getMuxAdapterInstance` factory/adapters | `__dirname` → monorepo executor (`DEFAULT_ROOT`) L2528–L2529 | **OK** — WezTermAdapter ready |
| `EngineCommandBuilder` CJS | `DEFAULT_ROOT` L82–L87 | **OK** (script-anchored) |
| capability/conductor imports | `ROOT` (= `--repo-root` consumer) L3215–L3218, L3385–L3388 | **FAIL** no consumer |

Factory carrega do hub; capabilities exigem o mesmo tree sob o consumer → portabilidade
incompleta para story externa.

### P1 — Não há flag/config real para adapter root/path/bin

Help real de `wave-launch.js` (L748–L779) expõe:

- `--repo-root` / `--root` (repo de **produto/stories**)
- `--spawn-external <rmux|wezterm|nyx|cnvs|auto>`
- `--engine`, `--prompt-file`, `--conduct`, `--viewer`, …

**Não** expõe: `--mux-adapter-root`, `--adapter-path`, `MUX_ADAPTER_ROOT`, bin override
de path de `interface.js`.

Busca em skill + services por flags de adapter root: **sem contrato configurável**
separando “executor monorepo” de “consumer repo-root”.

Inventar env/flag não documentada = **No Invention** → proibido neste gate.

### P1 — Classificação incorreta do `@po` de “dispatch ready”

| Campo (pré-gate) | Valor PO | Correção architect |
|------------------|----------|--------------------|
| `wave_1_dry_run` | PASS | **PARTIAL** (jobs+engine sim; full path exit ≠ 0) |
| `wave_1_dispatch` | READY_FOR_SUPERVISED_DISPATCH | **BLOCKED_BY_ADAPTER_PORTABILITY** |
| `wave_1_real_dispatch` | NOT_STARTED | **BLOCKED** (não autorizado) |
| Wave W1 status | Ready | **BLOCKED_BY_ADAPTER_PORTABILITY** (stories Ready) |

Jobs listados ≠ dry-run completo pass.

### P2 — token-registry ausente no consumer (não-bloqueante de adapter)

Com `--repo-root` consumer, budget registry tenta:

`ROOT/squads/sinkra-squad/data/token-registry.yaml` → ENOENT; fallback `"warn"`.

Não impede schedule; acoplamento residual de assets do hub ao consumer ROOT.

### P3 — Epic 224 operational_graduation ainda BLOCKED

Constraint honesta: Done 3/3 bootstrap ≠ graduação operacional unattended. Este gate
**não** contesta; reforça que unattended continua proibido.

---

## 4. Dry-run reexecutado (architect) — exits

CWD: consumer root (fora de `.claude/worktrees/*`).
Scripts: `$EXEC_ROOT/.claude/skills/sinkra-wave-execute/scripts/*`
Outputs: `outputs/verification/epic-22/w1-architect-gate/`
Telemetria transitória `.aiox/waves/22-wave-1` **removida** após captura.

| Step | Exit | Nota |
|------|------|------|
| wave-preflight | **0** | wave-plan-v1; Ready/Ready |
| build-wave-dag `--dry-run` | **0** | 22.W1.1 → 22.W1.2 |
| wave-launch grok dry-run **sem** spawn-external | **1** | jobs listados; fail: requires `--spawn-external` |
| wave-launch grok `--spawn-external auto` dry-run | **1** | Adapter ready; fail: consumer `interface.js` |
| spawn Grok real / worktree story / conductor | **NO** | |

Prova de paths (`evidence/w1-architect-path-resolution.txt`):

```text
OK   DEFAULT_ROOT interface  => <EXECUTOR>/services/mux-adapter/dist/interface.js
MISS CONSUMER ROOT interface => <CONSUMER>/services/mux-adapter/dist/interface.js
OK   __dirname-relative factory => <EXECUTOR>/services/mux-adapter/dist/factory.js
```

**Conclusão forte:** não há comando/configuração **real** que faça dry-run completo
exit 0 no consumer sem copiar adapter ou patchar o executor.

---

## 5. Contrato mínimo de correção (executor — NÃO implementar aqui)

**Classificação:** story de **bootstrap no Sinkra Hub / sinkra-wave-execute**, **não**
story de produto no ads-studio.

### Título sugerido (nova story bootstrap — rascunho de contrato)

`STORY-XXX — Separar EXECUTOR_ROOT (mux-adapter) de CONSUMER_ROOT (--repo-root) no wave-launch`

### Aceite mínimo

1. **Split de roots**
   - `CONSUMER_ROOT` = `--repo-root` / `--root` (stories, state, waves, worktrees, outputs do produto).
   - `EXECUTOR_ROOT` / `MUX_ROOT` = âncora do monorepo do skill (`DEFAULT_ROOT` via `__dirname`)
     **ou** flag opcional **documentada** (ex. `--mux-adapter-root`) se o time preferir
     override explícito — só se implementado de verdade, sem env inventado.

2. **Imports de mux-adapter**
   - `interface.js`, `capabilities.js`, `conductor-loop.js`, `conductor-state.js`, factory
     e adapters **sempre** resolvem sob `MUX_ROOT` / `DEFAULT_ROOT`, **nunca** sob
     `CONSUMER_ROOT` por default.

3. **Compatibilidade**
   - Default sem `--repo-root` permanece byte-compatible no hub (ROOT = DEFAULT_ROOT).
   - Claude path legado sem `--spawn-external` inalterado.
   - Grok + conductor continua FAIL FAST (ADR-GROK-EXEC G7).

4. **Prova obrigatória (exit 0)**
   ```bash
   cd <CONSUMER>
   node <EXEC>/…/wave-launch.js epic-22 W1 \
     --repo-root <CONSUMER> \
     --engine grok \
     --prompt-file <safe> \
     --spawn-external auto \
     --dry-run --no-worktree --viewer none
   # expect exit 0; zero spawn real; sem copiar services/mux-adapter para o consumer
   ```

5. **Fora de escopo da correção**
   - Copiar/vendorizar mux-adapter no ads-studio.
   - Transformar o blocker em story de produto (22.W*).
   - Unattended Grok / `--conduct` com grok.
   - Push/PR/merge/tag (AUTH-1).

### Owner sugerido

Sinkra Hub maintainers / `@dev` no worktree executor — QG `@architect` hub.

---

## 6. O que NÃO foi autorizado

- Dispatch real de 22.W1.1 / 22.W1.2
- Unattended Grok wave
- `--conduct nyx|cnvs` com `--engine grok`
- Cópia de `services/mux-adapter` para o consumer
- Patch de código do executor neste gate
- Ações remotas (push/PR/merge/tag/deploy/publish)
- Rebaixar stories Ready por falha de portabilidade do adapter

---

## 7. Correções de estado aplicadas (docs-only)

| Artifact | Mudança |
|----------|---------|
| `epic-22-state.json` | Wave W1 → `BLOCKED_BY_ADAPTER_PORTABILITY`; `wave_1_real_dispatch=BLOCKED`; dry-run partial; HB novo de adapter; stories Ready preservadas |
| `EPIC-22-STUDENT-RELEASE-2026.md` | frontmatter + seção executor alinhados ao blocker |
| `HANDOFF-SINKRA-HUB-WAVE-EXECUTE.md` | contrato de correção + status dispatch BLOCKED |
| `RECONCILIATION.md` | reconciliação architect gate |
| este arquivo | evidência do gate |

---

## 8. Próximo passo

1. **Hub:** abrir/implementar story bootstrap de portabilidade do mux-adapter (contrato §5).
2. **Consumer:** manter 22.W1.1 / 22.W1.2 **Ready**; **não** despachar via wave-launch até dry-run completo exit 0.
3. **Fallback operacional (se urgente):** execução **manual supervisionada** fora do
   wave-launch (humano @devops/@po nas stories) — **não** conta como “wave dispatch
   READY” neste gate.
4. Re-rodar este gate após fix do executor; só então considerar
   `wave_1_real_dispatch` desbloqueável sob supervisão (ainda sem unattended).

---

*Architect: @architect (Grok independent) · Epic 22 W1 readiness gate · 2026-07-17 · real_dispatch=BLOCKED*
