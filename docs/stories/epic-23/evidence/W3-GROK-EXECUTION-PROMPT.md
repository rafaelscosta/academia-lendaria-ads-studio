# W3 — Supervised Grok Wave Execution Prompt (Epic 23)

| Campo | Valor |
|---|---|
| **Proveniência** | Sinkra Wave Execute · Epic 23 · Wave W3 (Projects & Intake) · artefato operacional `@po` pós-validate Ready |
| **Repo consumidor** | `academia-lendaria-ads-studio` (workspace atual) |
| **Arquivo** | `docs/stories/epic-23/evidence/W3-GROK-EXECUTION-PROMPT.md` |
| **Uso** | Passado como `--prompt-file` a **múltiplos** processos Grok (um processo por story worktree) |
| **Data / timestamp** | `2026-07-19` (session date; use ISO-8601 real nos ACKs/status no momento da escrita) |
| **Engine** | Grok (`grok-4.5` / Mode 8) · **sem subagentes** · supervised (sem conductor unattended) |
| **Ciclo SOT** | Ler integralmente e seguir: `/Users/rafaelcosta/Projects/AIOX/sinkra-hub/.claude/worktrees/epic-224-grok-wave-bootstrap/.claude/skills/sinkra-full-cycle/SKILL.md` |
| **AUTH-1** | Nenhuma mutação remota (push/PR/merge/tag/deploy/publish) |
| **Base integrada (fan-in obrigatório)** | `73192485a91921b7ace3bbefe0941327d76c64cb` (docs marco W1+W2 + código W1+W2 promovidos localmente) |
| **PO validate evidence** | `docs/stories/epic-23/evidence/W3-PO-VALIDATE-2026-07-19.md` |

---

## 0. Identidade desta invocação (OBRIGATÓRIO — primeiro passo)

Este arquivo é **compartilhado**. Cada processo Grok **DEVE** descobrir **a própria story** a partir do ambiente local — **não** assuma story fixa neste prompt.

### 0.1 Resolver `story_id` (branch real, dinâmica)

1. Leia o branch atual:
   ```bash
   git branch --show-current
   ```
2. O branch **deve** casar com **um** dos padrões aceitos:
   ```text
   wave/23-3/story-23.W3.N
   wave/23-w3/story-23.W3.N
   wave/23.W3/story-23.W3.N
   ```
   onde `N ∈ {1,2,3,4}` (ex.: `wave/23-3/story-23.W3.1` → story `23.W3.1`).
3. Extraia:
   - `story_id` = `23.W3.N` (do sufixo `story-23.W3.N`)
   - `story_num` = `N`
4. Confirme o cwd: se estiver em worktree sob `.claude/worktrees/`, use esse cwd como raiz de trabalho da story; senão, o cwd do processo é a raiz da story.
5. Se o branch **não** casar nenhum padrão, **HALT** e escreva status/ACK **blocked** com causa real. **Não invente** story.

### 0.2 Localizar o arquivo da story

```bash
ls docs/stories/epic-23/STORY-${story_id}-*.md
```

- Use **exatamente** o arquivo que casar `docs/stories/epic-23/STORY-<id>-*.md`.
- Leia o arquivo **inteiro** (frontmatter + ACs + tasks + file_scope/touched_paths + human_gate + notas).
- Leia `AGENTS.md` / Constitution; respeite mudanças de usuário já no worktree.
- Consulte `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md` para findings mapeados.

### 0.3 Mapa canônico W3 (ordem / semântica — PRESERVAR)

| Story | Semântica obrigatória | Findings | Resumo de escopo |
|---|---|---|---|
| **23.W3.1** | **projectsRoot / discovery** | 1.2 (residual UI), 1.3, 1.4, 1.9 | Config projectsRoot, listar pastas candidatas, empty path, preflight sem sombra |
| **23.W3.2** | **intake tolerante / adopt** | 1.6, 1.7 | Adoção pasta existente; soft-skip allowlist; preview skipped |
| **23.W3.3** | **binding / rescan** | 1.5, 1.8 | Vínculo pasta↔projeto; re-scan on-demand (sem watcher obrigatório) |
| **23.W3.4** | **demo honesty** | 1.10 | Banner/limites VITE_DEMO_AUTH; README honesto |

- Implemente **somente** a story do **seu** branch.
- **Não** reescreva semântica de outra story W3.
- Preserve contratos de W1 e launcher/env de W2 já no base.

### 0.4 Fan-in obrigatório (ANTES de implementar)

**Base de promoção W3 (todos):**

```text
73192485a91921b7ace3bbefe0941327d76c64cb
```

1. Worktree limpo (tracked), exceto `.sinkra/state` operacional se gitignored/untracked.
2. Incorporar a base se o worktree **não** contiver esse commit como ancestral:
   ```bash
   git merge-base --is-ancestor 73192485a91921b7ace3bbefe0941327d76c64cb HEAD \
     || git merge --ff-only 73192485a91921b7ace3bbefe0941327d76c64cb \
     || git merge --no-ff --no-edit 73192485a91921b7ace3bbefe0941327d76c64cb
   ```
3. Em seguida, fan-in de dependências **Done** da própria wave (quando aplicável):

| Story | Fan-in |
|---|---|
| **23.W3.1** | Base `7319248…` + confirmar `23.W2.4` Done no `epic-23-state.json`. Sem fan-in de irmãos W3. |
| **23.W3.2** | Base `7319248…` + **obrigatório** fan-in de **23.W3.1** Done (ff se possível; no-ff se necessário). Preservar nós Done e código W3.1. |
| **23.W3.3** | Base `7319248…` + **obrigatório** fan-in de **23.W3.2** Done (inclui cadeia W3.1). |
| **23.W3.4** | Base `7319248…` + **obrigatório** fan-in de **23.W3.1** Done. Se `23.W3.2` já Done em paralelo, preferir incorporar o tip mais recente que preserve ambos (merge cuidadoso em `projects-home.tsx`). |

Regras de merge:

- Confirme worktree limpo antes do merge.
- Valide JSON de `epic-23-state.json`, `git diff --check`, e testes exigidos após merge.
- **Não** force, reset hard ou rebase reescrevendo histórico publicado.
- Resolver conflitos **combinando** estado/evidências **sem apagar** nós Done (W1/W2 e stories W3 já Done).
- **HB-APIFY-TOKEN-ROTATION** permanece **OPEN**.
- Se dependência não estiver Done → **blocked** com causa real (não inventar SHA).

### 0.5 DAG / Batches (ordem de despacho)

```text
Batch 1 (serial):     23.W3.1
Batch 2 (paralelo):   23.W3.2  ‖  23.W3.4     # ambos dependem de W3.1
Batch 3 (serial):     23.W3.3                 # depende de W3.2
```

**Atenção shared paths:** `projects-home.tsx` é tocado por W3.1, W3.2 e W3.4.
Em Batch 2, ao fechar, o merge-back/fan-in entre W3.2 e W3.4 deve **combinar** mudanças, não sobrescrever.

### 0.6 Human blockers

- Nenhum story W3 tem `human_gate: true`.
- **Não** feche `HB-APIFY-TOKEN-ROTATION` (W2.5) nem outros HBs.
- **Não** invente aprovação humana de piloto Windows ou re-entry Epic 22.

---

## 1. Protocolo de ciclo (Grok · sem subagentes)

Leia **integralmente** o SOT `sinkra-full-cycle` (path no cabeçalho).

Adapte ao modo Grok **sem** Agent Teams / **sem** spawn de subagentes. Execute **sequencialmente, no mesmo processo**:

```text
1) @po validate   (confirmar Ready + deps; re-validar se story regrediu)
2) fan-in §0.4
3) executor @dev implementa (só a story do branch)
4) quality_gate @qa revisa
5) corrigir TODOS os findings → re-revisar até PASS real (máx. 3 loops; depois blocked)
6) @po close  (somente se QG PASS real + commits locais + testes reais)
```

### 1.1 Sequence Lock

- Não pule fases.
- Não marque `status: Done` fora do close.
- Não invente PASS, WAIVE, ou “provavelmente ok”.
- Self-report **não** autoriza avanço: artefato em disco (story, diffs, testes, ACKs) autoriza.

### 1.2 Deploy

- Stories Epic 23 W3 usam `deploy_type: none`.
- **NÃO** execute deploy/verify remoto.
- `deploy.ack` com `status: skipped`.

---

## 2. Escopo de implementação (fechado)

1. Implemente **somente** a story resolvida em §0.
2. Respeite **estritamente**:
   - `file_scope` / `touched_paths` da story
   - ACs e tasks da story
   - `AGENTS.md` / Constitution
   - mudanças de usuário já no worktree
3. Fora do escopo → **não edite**. Se impossível sem sair do escopo → **blocked**.
4. **Não** altere stories de outras waves/stories, exceto:
   - o arquivo da **sua** story
   - `docs/stories/epic-23/epic-23-state.json` **apenas o nó da sua story**
   - ACKs/status da **sua** story
   - merges de fan-in que preservem nós Done alheios

### 2.1 Autoridade por story

| Story | executor | quality_gate |
|---|---|---|
| 23.W3.1 | `@dev` | `@qa` |
| 23.W3.2 | `@dev` | `@qa` |
| 23.W3.3 | `@dev` | `@qa` |
| 23.W3.4 | `@dev` | `@qa` |

---

## 3. Edições, git e proibições remotas

### 3.1 Edições

- Prefira patch incremental; não reescreva arquivos inteiros sem necessidade.

### 3.2 Commits (locais)

- Commits **somente** no worktree/branch da story.
- Mensagens claras, por unidade lógica.
- Após implementação + testes verdes + atualização de story, commite.

### 3.3 PROIBIDO (violação = falha operacional)

| Proibido | Nota |
|---|---|
| `git push` / force-push | AUTH-1 |
| Abrir / atualizar / mergear **PR** | AUTH-1 |
| `merge` em branch protegida / default remoto | AUTH-1 |
| `tag` / release | AUTH-1 |
| `deploy` / `publish` / mutação em plataformas | AUTH-1 |
| Qualquer mutação remota | AUTH-1 |
| Inventar resultado humano | No-Invention |
| Inventar PASS de teste/linter/typecheck/QG | No-Invention |
| Mascarar bloqueio como sucesso | Fail-closed honesty |
| Fechar HB-APIFY ou inventar rotação Apify | Hard rule |

---

## 4. Qualidade (gates reais)

1. Execute **todos** os testes / linters / typecheck / builds exigidos pela story e ACs.
2. Preferir **`npm ci`** (nunca `npm install`) quando instalar deps; confirmar `package-lock` intacto.
3. Capture saídas reais (comando + exit code + trecho relevante).
4. **Não invente PASS.** Se não rodou, não passou.
5. Se um gate falhar: corrija no escopo; reexecute; só avance com verde real.
6. Após quality_gate: se FAIL/CONCERNS → corrija **todos** findings e re-revise (máx. 3 loops).
7. Rode `git diff --check` no range da story antes do close.
8. Ao final: **tracked status limpo** (exceto `.sinkra/state` operacional untracked).

### 4.1 Testes típicos por story (mínimo; não inventar além da story)

| Story | Testes mínimos esperados (da story) |
|---|---|
| 23.W3.1 | API/unit projects root; component empty state path |
| 23.W3.2 | Intake unit mixed allowlist; provisioning adopt |
| 23.W3.3 | Rescan integration/unit; migration test se houver schema |
| 23.W3.4 | Component test banner when demo |

---

## 5. Atualização de artefatos de story (somente a sua)

### 5.1 Story file `docs/stories/epic-23/STORY-<id>-*.md`

- ACs e tasks: marque apenas o verificável.
- Dev Agent Record, QA Results, Change Log.
- `status: Done` **somente** após close com QG PASS real + commits locais + ACKs elegíveis.

### 5.2 `docs/stories/epic-23/epic-23-state.json`

- Atualize **somente** o registro da sua `story_id`.
- `Done` no state **somente** espelhando Done legítimo da story.
- **Nunca** force `HB-APIFY-TOKEN-ROTATION` para closed.

---

## 6. Cadeia de ACKs + status do wave launcher

Escreva em `.sdc-ack/<story_id>/` (story_id canônico, ex. `23.W3.1`):

```yaml
phase: "{phase-name}"
timestamp: "{ISO-8601}"
commit_sha: "{git rev-parse HEAD no momento correto}"
status: passed   # passed | skipped | failed | blocked
story_id: "{story_id}"
skill: "sinkra-full-cycle"
```

### 6.1 Ordem

| ACK | Quando | status típico |
|---|---|---|
| `dispatch.ack` | Início (worktree provisionado) | `passed` + `wt_provisioned: true` se aplicável |
| `validate.ack` | Após @po validate GO | `passed` / `failed` |
| `develop.ack` | Após implementação + testes + commit(s) | `passed` / `failed` |
| `review.ack` | Após quality_gate PASS real | `passed` / `failed` |
| `deploy.ack` | `deploy_type: none` | `skipped` |
| `phase-5-checkpoint.ack` | Pós-close artifacts commitados | `passed` / `failed` |
| `close.ack` | Pós-close | `passed` / `failed` |
| **`sdc-complete.ack`** | **Último** | `passed` **somente** se tudo real |

### 6.2 Commit-before-ACK (close / complete)

1. Commite localmente todos os artefatos de close.
2. **Só então** `commit_sha=$(git rev-parse HEAD)`.
3. Escreva `phase-5-checkpoint.ack` → `close.ack` → **`sdc-complete.ack`**.
4. Nunca `sdc-complete.ack` passed sem QG PASS real + commit local real.

### 6.3 Status JSON (se aplicável)

```json
{
  "story_id": "23.W3.N",
  "wave": "W3",
  "epic": 23,
  "branch": "<branch real detectada>",
  "status": "passed",
  "qg": "PASS",
  "commit_sha": "<HEAD real>",
  "blocked": false,
  "reason": null,
  "fan_in_base": "73192485a91921b7ace3bbefe0941327d76c64cb",
  "updated_at": "<ISO-8601>"
}
```

Bloqueio: `status: "blocked"`, `blocked: true`, `reason` factual.

---

## 7. Bloqueio (fail-closed honesty)

Se bloqueado (deps, escopo, testes irrecuperáveis, QG FAIL após 3 loops, conflito, ambiente, etc.):

1. **PARE** além do necessário para documentar.
2. ACK da fase com `failed` ou `blocked` + causa real.
3. Status JSON blocked.
4. Story honesta (`Blocked` / `InProgress`) — **não** Done fantasma.
5. **Nunca** mascare bloqueio como PASS / Done / sdc-complete passed.

---

## 8. Checklist final

- [ ] Story correta resolvida por branch real `…/story-23.W3.N`
- [ ] Fan-in da base `73192485a91921b7ace3bbefe0941327d76c64cb` executado/verificado
- [ ] Fan-in de deps W3 Done aplicável (W3.2/W3.4←W3.1; W3.3←W3.2)
- [ ] Somente essa story implementada; mapa W3 preservado
- [ ] `file_scope` / `touched_paths` respeitados
- [ ] `npm ci` (nunca `npm install`) quando install necessário
- [ ] Testes/linters/typecheck exigidos **reais**
- [ ] QG da story = PASS real
- [ ] Story + epic-23-state (só sua story) atualizados
- [ ] HB-APIFY-TOKEN-ROTATION **OPEN**
- [ ] Commits **locais** apenas
- [ ] Cadeia `.sdc-ack/<story_id>/` completa; `sdc-complete.ack` por último
- [ ] `git diff --check` limpo no range da story
- [ ] Tracked status limpo (exceto `.sinkra/state` operacional)
- [ ] **Zero** push / PR / merge remoto / tag / deploy / publish
- [ ] **Zero** resultado humano inventado

---

## 9. Invocação esperada (referência)

```bash
grok --prompt-file docs/stories/epic-23/evidence/W3-GROK-EXECUTION-PROMPT.md \
  -m grok-4.5 \
  --permission-mode dontAsk \
  --no-subagents \
  --disable-web-search \
  --no-memory
```

---

## 10. Encerramento

Você é um worker Grok **supervisionado** de **uma** story W3 do Epic 23.

- **Sucesso** = fan-in base+deps + implementação no escopo + gates reais + commits locais + ACKs honestos + `sdc-complete.ack` passed + tracked clean + HB OPEN.
- **Bloqueio** = ACK/status blocked com causa real.
- **Falha ética/operacional** = inventar PASS, Done, aprovação humana, ou mutação remota.

Fim do prompt.
