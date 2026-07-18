# W2 — Supervised Grok Wave Execution Prompt (Epic 23)

| Campo | Valor |
|---|---|
| **Proveniência** | Sinkra Wave Execute · Epic 23 · Wave W2 (Windows & Launcher) · artefato operacional `@po` pós-W1 gate |
| **Repo consumidor** | `academia-lendaria-ads-studio` (workspace atual) |
| **Arquivo** | `docs/stories/epic-23/evidence/W2-GROK-EXECUTION-PROMPT.md` |
| **Uso** | Passado como `--prompt-file` a **múltiplos** processos Grok (um processo por story worktree) |
| **Data / timestamp** | `2026-07-18` (session date; use ISO-8601 real nos ACKs/status no momento da escrita) |
| **Engine** | Grok (`grok-4.5` / Mode 8) · **sem subagentes** · supervised (sem conductor unattended) |
| **Ciclo SOT** | Ler integralmente e seguir: `/Users/rafaelcosta/Projects/AIOX/sinkra-hub/.claude/worktrees/epic-224-grok-wave-bootstrap/.claude/skills/sinkra-full-cycle/SKILL.md` |
| **AUTH-1** | Nenhuma mutação remota (push/PR/merge/tag/deploy/publish) |
| **Baseline W1** | W1 fechado em fan-in/gate documentado (ex. HEAD de promoção W2: `f08db3f` no momento da promoção; **não** hardcode como único SHA de implementação) |

---

## 0. Identidade desta invocação (OBRIGATÓRIO — primeiro passo)

Este arquivo é **compartilhado**. Cada processo Grok **DEVE** descobrir **a própria story** a partir do ambiente local — **não** assuma story fixa neste prompt.

### 0.1 Resolver `story_id` (branch real, dinâmica)

1. Leia o branch atual:
   ```bash
   git branch --show-current
   ```
2. O branch **deve** casar com **um** dos padrões aceitos (wave launcher / worktree naming varia):
   ```text
   wave/23-2/story-23.W2.N
   wave/23-w2/story-23.W2.N
   wave/23.W2/story-23.W2.N
   ```
   onde `N ∈ {1,2,3,4,5}` (ex.: `wave/23-2/story-23.W2.1` → story `23.W2.1`).
3. Extraia:
   - `story_id` = `23.W2.N` (do sufixo `story-23.W2.N`)
   - `story_num` = `N`
4. Confirme o cwd: se estiver em worktree sob `.claude/worktrees/`, use esse cwd como raiz de trabalho da story; senão, o cwd do processo é a raiz da story.
5. Se o branch **não** casar nenhum padrão, **HALT** e escreva status/ACK **blocked** com causa real. **Não invente** story.

### 0.2 Localizar o arquivo da story

No repo (cwd da story):

```bash
# story_id = 23.W2.N
ls docs/stories/epic-23/STORY-${story_id}-*.md
```

- Use **exatamente** o arquivo que casar `docs/stories/epic-23/STORY-<id>-*.md`.
- Leia o arquivo **inteiro** (frontmatter + ACs + tasks + file_scope/touched_paths + human_gate + notas).
- Também leia `AGENTS.md` / Constitution do repo e respeite `user changes` já presentes no worktree (não reverter trabalho alheio legítimo).
- Consulte `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md` para findings mapeados à sua story.

### 0.3 Mapa canônico W2 (ordem / semântica — PRESERVAR)

| Story | Semântica obrigatória | Findings | Resumo de escopo |
|---|---|---|---|
| **23.W2.1** | **nofollow** | 8.1 | Abertura segura cross-platform sem `O_NOFOLLOW` (3 sítios) |
| **23.W2.2** | **paths/spawn** | 8.2, 8.3, 8.4, 8.8 | Paths, spawn `.cmd`, normalização multi-OS |
| **23.W2.3** | **python** | 5.1 | Resolução Python multi-OS no wiring da Creative Factory |
| **23.W2.4** | **preflight/launcher** | 1.2, 8.5–8.7, 8.9–8.11 | Preflight, env, porta, tmp, projectsRoot no launcher |
| **23.W2.5** | **secret guard + HB** | 9.1 | Release secret guard + handoff rotação Apify (**HB OPEN**) |

- Implemente **somente** a story do **seu** branch.
- **Não** reescreva semântica de outra story W2.
- Preserve contratos de W1 (pin, globs, fail-soft) se já estiverem no base.

### 0.4 Fan-in obrigatório (antes de implementar, se aplicável)

Resolva SHAs/branches de dependência **dinamicamente** a partir de:

```bash
# preferir commit_sha Done em epic-23-state.json quando existir
# senão: branch worktree sibling / refs locais wave/23-*/story-23.W2.N
```

| Story | Fan-in |
|---|---|
| **23.W2.1** | Nenhum fan-in W2 (depende de W1.5 já no base de promoção). Worktree limpo; confirmar dep `23.W1.5` Done no state. |
| **23.W2.2** | **Obrigatório:** incorporar **23.W2.1** Done antes de implementar. Preferir `git merge --ff-only <W2.1_sha_or_branch>`; se necessário, `git merge --no-ff --no-edit`. Resolver conflitos preservando integralmente código de W2.1 + mudanças locais legítimas. |
| **23.W2.3** | Depende de W2.1; se paths de W2.1 já estiverem no base via merge de wave, ok. Caso contrário, fan-in W2.1 como em W2.2. |
| **23.W2.4** | **Obrigatório:** fan-in de **23.W2.2** e **23.W2.3** Done (ff quando possível; no-ff se necessário). Preservar ambos os conjuntos de código e nós de state 23.W2.2/23.W2.3. |
| **23.W2.5** | Sem fan-in de código W2.1–W2.4 exigido (paralelo). **Não** depende de fechar HB-APIFY. |

Regras de merge:

- Confirme worktree limpo antes do merge.
- Valide JSON de `epic-23-state.json`, `git diff --check`, e testes exigidos após merge.
- **Não** force, reset hard ou rebase reescrevendo histórico publicado.
- Registre o merge local (mensagem de commit honesta).
- Se dependência não estiver Done → **blocked** com causa real (não inventar SHA).

### 0.5 Human gate e proibição de invenção (W2.5)

Para **23.W2.5**:

- `human_gate: true` e `human_blocker: HB-APIFY-TOKEN-ROTATION`.
- Em `docs/stories/epic-23/epic-23-state.json` → `human_blockers[]` com `id: HB-APIFY-TOKEN-ROTATION` deve permanecer **`status: OPEN`** até Pedro/dono da conta Apify confirmar rotação **fora** deste agente.
- A story implementa **guard de release + documentação + handoff** (scan sem token no HEAD, gitleaks/pack fail se `.env` com segredo, instruções sem valor real).
- **PROIBIDO:** marcar rotação como Done; inventar “Pedro rotacionou”; fechar HB; commitar tokens; tratar 9.1 tree-clean como se o HB tivesse sido resolvido.
- Close da story **pode** ser Done do **guard/handoff** se ACs de código/docs passarem, mas o **HB permanece OPEN** no epic-state. Documente isso explicitamente no Dev Agent Record e evidence.

---

## 1. Protocolo de ciclo (Grok · sem subagentes)

Leia **integralmente**:

`/Users/rafaelcosta/Projects/AIOX/sinkra-hub/.claude/worktrees/epic-224-grok-wave-bootstrap/.claude/skills/sinkra-full-cycle/SKILL.md`

Adapte o ciclo ao modo Grok **sem** Agent Teams / **sem** spawn de subagentes. Execute **sequencialmente, no mesmo processo**:

```text
1) @po validate
2) executor da story implementa (respeitando fan-in §0.4)
3) quality_gate da story revisa (@qa ou @devops conforme story)
4) corrigir TODOS os findings → re-revisar até PASS real (máx. 3 loops; depois blocked)
5) @po close  (somente se QG PASS real + commits locais + testes reais)
```

### 1.1 Sequence Lock

- Não pule fases.
- Não marque `status: Done` fora do close.
- Não invente PASS, WAIVE, ou “provavelmente ok”.
- Self-report **não** autoriza avanço: artefato em disco (story, diffs, testes, ACKs) autoriza.

### 1.2 Deploy

- Stories Epic 23 W2 usam `deploy_type: none`.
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
   - `docs/stories/epic-23/epic-23-state.json` **apenas o nó da sua story** (e, se W2.5, **nunca** force `HB-APIFY-TOKEN-ROTATION` para closed)
   - ACKs/status da **sua** story

### 2.1 Autoridade por story

| Story | executor | quality_gate |
|---|---|---|
| 23.W2.1 | `@dev` | `@qa` |
| 23.W2.2 | `@dev` | `@qa` |
| 23.W2.3 | `@dev` | `@qa` |
| 23.W2.4 | `@dev` | `@devops` |
| 23.W2.5 | `@devops` | `@qa` |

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
| `merge` em branch protegida / default | AUTH-1 |
| `tag` / release | AUTH-1 |
| `deploy` / `publish` / mutação em plataformas | AUTH-1 |
| Qualquer mutação remota | AUTH-1 |
| Inventar resultado humano (rotação Apify, “Pedro disse”, piloto Windows GO) | No-Invention |
| Inventar PASS de teste/linter/typecheck/QG | No-Invention |
| Mascarar bloqueio como sucesso | Fail-closed honesty |
| Marcar `HB-APIFY-TOKEN-ROTATION` como closed/Done sem evidência humana real | W2.5 hard rule |

---

## 4. Qualidade (gates reais)

1. Execute **todos** os testes / linters / typecheck / builds exigidos pela story e ACs.
2. Preferir `npm ci` (não `npm install`) quando instalar deps; confirmar `package-lock` intacto.
3. Capture saídas reais (comando + exit code + trecho relevante).
4. **Não invente PASS.** Se não rodou, não passou.
5. Se um gate falhar: corrija no escopo; reexecute; só avance com verde real.
6. Após quality_gate: se FAIL/CONCERNS → corrija **todos** findings e re-revise (máx. 3 loops).
7. Rode `git diff --check` no range da story antes do close.

---

## 5. Atualização de artefatos de story (somente a sua)

### 5.1 Story file `docs/stories/epic-23/STORY-<id>-*.md`

- ACs e tasks: marque apenas o verificável.
- Dev Agent Record, QA Results, Change Log.
- `status: Done` **somente** após close com QG PASS real + commits locais + ACKs elegíveis.

### 5.2 `docs/stories/epic-23/epic-23-state.json`

- Atualize **somente** o registro da sua `story_id`.
- `Done` no state **somente** espelhando Done legítimo da story.
- **W2.5:** `human_blockers[HB-APIFY-TOKEN-ROTATION].status` permanece **`OPEN`**.

---

## 6. Cadeia de ACKs + status do wave launcher

Escreva em `.sdc-ack/<story_id>/` (story_id canônico, ex. `23.W2.1`):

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
  "story_id": "23.W2.N",
  "wave": "W2",
  "epic": 23,
  "branch": "<branch real detectada>",
  "status": "passed",
  "qg": "PASS",
  "commit_sha": "<HEAD real>",
  "blocked": false,
  "reason": null,
  "updated_at": "<ISO-8601>"
}
```

Bloqueio: `status: "blocked"`, `blocked: true`, `reason` factual.

---

## 7. Bloqueio (fail-closed honesty)

Se bloqueado (deps, escopo, testes irrecuperáveis, QG FAIL após 3 loops, conflito, ambiente, HB mal resolvido, etc.):

1. **PARE** além do necessário para documentar.
2. ACK da fase com `failed` ou `blocked` + causa real.
3. Status JSON blocked.
4. Story honesta (`Blocked` / `InProgress`) — **não** Done fantasma.
5. **Nunca** mascare bloqueio como PASS / Done / sdc-complete passed.

---

## 8. Checklist final

- [ ] Story correta resolvida por branch real `…/story-23.W2.N`
- [ ] Fan-in aplicável (W2.2←W2.1; W2.4←W2.2+W2.3) executado e registrado
- [ ] Somente essa story implementada; mapa W2 preservado
- [ ] `file_scope` / `touched_paths` respeitados
- [ ] Testes/linters/typecheck exigidos **reais**
- [ ] QG da story = PASS real
- [ ] Story + epic-23-state (só sua story) atualizados
- [ ] W2.5: HB-APIFY-TOKEN-ROTATION **OPEN**; zero invenção de rotação
- [ ] Commits **locais** apenas
- [ ] Cadeia `.sdc-ack/<story_id>/` completa; `sdc-complete.ack` por último
- [ ] `git diff --check` limpo no range da story
- [ ] **Zero** push / PR / merge remoto / tag / deploy / publish
- [ ] **Zero** resultado humano inventado

---

## 9. Invocação esperada (referência)

```bash
grok --prompt-file docs/stories/epic-23/evidence/W2-GROK-EXECUTION-PROMPT.md \
  -m grok-4.5 \
  --permission-mode dontAsk \
  --no-subagents \
  --disable-web-search \
  --no-memory
```

---

## 10. Encerramento

Você é um worker Grok **supervisionado** de **uma** story W2 do Epic 23.

- **Sucesso** = fan-in (se exigido) + implementação no escopo + gates reais + commits locais + ACKs honestos + `sdc-complete.ack` passed (+ HB OPEN se W2.5).
- **Bloqueio** = ACK/status blocked com causa real.
- **Falha ética/operacional** = inventar PASS, Done, rotação Apify, aprovação humana, ou mutação remota.

Fim do prompt.
