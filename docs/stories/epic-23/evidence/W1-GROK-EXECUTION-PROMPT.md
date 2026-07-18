# W1 — Supervised Grok Wave Execution Prompt (Epic 23)

| Campo | Valor |
|---|---|
| **Proveniência** | Sinkra Wave Execute · Epic 23 · Wave W1 (Audit Hardening) · artefato operacional `@devops` |
| **Repo consumidor** | `academia-lendaria-ads-studio` (workspace atual) |
| **Arquivo** | `docs/stories/epic-23/evidence/W1-GROK-EXECUTION-PROMPT.md` |
| **Uso** | Passado como `--prompt-file` a **múltiplos** processos Grok (um processo por story worktree) |
| **Data / timestamp** | `2026-07-18` (session date; use ISO-8601 real nos ACKs/status no momento da escrita) |
| **Engine** | Grok (`grok-4.5` / Mode 8) · **sem subagentes** · supervised (sem conductor unattended) |
| **Ciclo SOT** | Ler integralmente e seguir: `/Users/rafaelcosta/Projects/AIOX/sinkra-hub/.claude/worktrees/epic-224-grok-wave-bootstrap/.claude/skills/sinkra-full-cycle/SKILL.md` |
| **AUTH-1** | Nenhuma mutação remota (push/PR/merge/tag/deploy/publish) |

---

## 0. Identidade desta invocação (OBRIGATÓRIO — primeiro passo)

Este arquivo é **compartilhado**. Cada processo Grok **DEVE** descobrir **a própria story** a partir do ambiente local — **não** assuma story fixa neste prompt.

### 0.1 Resolver `story_id`

1. Leia o branch atual:
   ```bash
   git branch --show-current
   ```
2. O branch **deve** casar com o padrão:
   ```text
   wave/23-w1/story-23.W1.N
   ```
   onde `N ∈ {1,2,3,4,5}` (ex.: `wave/23-w1/story-23.W1.1` → story `23.W1.1`).
3. Extraia:
   - `story_id` = `23.W1.N` (do sufixo `story-23.W1.N`)
   - `story_num` = `N`
4. Confirme o cwd: se estiver em worktree sob `.claude/worktrees/`, use esse cwd como raiz de trabalho da story; senão, o cwd do processo é a raiz da story.
5. Se o branch **não** casar o padrão, **HALT** e escreva status/ACK **blocked** com causa real. **Não invente** story.

### 0.2 Localizar o arquivo da story

No repo (cwd da story):

```bash
# story_id = 23.W1.N
ls docs/stories/epic-23/STORY-${story_id}-*.md
```

- Use **exatamente** o arquivo que casar `docs/stories/epic-23/STORY-<id>-*.md` (ex.: `STORY-23.W1.1-unificar-pin-lock-contratos-publicos.md`).
- Leia o arquivo **inteiro** (frontmatter + ACs + tasks + file_scope/touched_paths + notas).
- Também leia `AGENTS.md` / Constitution do repo e respeite `user changes` já presentes no worktree (não reverter trabalho alheio legítimo).

### 0.3 Mapa canônico W1 (ordem / semântica — PRESERVAR)

| Story | Semântica obrigatória | Resumo de escopo |
|---|---|---|
| **23.W1.1** | **lock/pin** | Unificar pin/lock de contratos públicos da jornada |
| **23.W1.2** | **recognition** | Recognition compartilhado / artifact globs |
| **23.W1.3** | **globs funil** | Alinhar outputs/globs do catálogo funil |
| **23.W1.4** | **tráfego** | Alinhar globs à fonte de verdade do squad tráfego |
| **23.W1.5** | **gate fail-soft** | Gate de build + fail-soft da jornada |

- Implemente **somente** a story do **seu** branch.
- **Não** reescreva, “aproveite” ou altere semântica de outra story W1.
- Preserve a ordem/semântica acima mesmo se editar apenas a sua story: não quebre contratos que W1.1–W1.N−1 estabelecem se já estiverem no branch base.

---

## 1. Protocolo de ciclo (Grok · sem subagentes)

Leia **integralmente**:

`/Users/rafaelcosta/Projects/AIOX/sinkra-hub/.claude/worktrees/epic-224-grok-wave-bootstrap/.claude/skills/sinkra-full-cycle/SKILL.md`

Adapte o ciclo ao modo Grok **sem** Agent Teams / **sem** spawn de subagentes. Você executa **sequencialmente, no mesmo processo**, os papéis abaixo — um de cada vez, com verificação on-disk antes de avançar:

```text
1) @po validate
2) executor da story implementa
3) quality_gate da story revisa
4) corrigir TODOS os findings → re-revisar até PASS real (máx. 3 loops; depois blocked)
5) @po close  (somente se QG PASS real + commits locais + testes reais)
```

### 1.1 Sequence Lock (inequívoco)

- Não pule fases.
- Não marque `status: Done` fora do close.
- Não invente PASS, WAIVE, ou “provavelmente ok”.
- Self-report **não** autoriza avanço: o artefato em disco (story, diffs, testes, ACKs) autoriza.

### 1.2 Deploy

- Stories Epic 23 W1 usam `deploy_type: none` (ou equivalente).
- **NÃO** execute deploy/verify remoto.
- Trate deploy como **skipped** no ACK de deploy, se emitir a cadeia completa.

---

## 2. Escopo de implementação (fechado)

1. Implemente **somente** a story resolvida em §0.
2. Respeite **estritamente**:
   - `file_scope` / `touched_paths` da story
   - ACs e tasks da story
   - `AGENTS.md` / Constitution
   - mudanças de usuário já no worktree (não desfazer sem causa documentada)
3. Fora do escopo → **não edite**. Se a story for impossível sem sair do escopo → **blocked** com causa real.
4. **Não** altere stories de outras waves/stories, exceto:
   - o arquivo da **sua** story
   - `docs/stories/epic-23/epic-23-state.json` **apenas o nó da sua story**
   - ACKs/status da **sua** story

---

## 3. Edições, git e proibições remotas

### 3.1 Edições

- Prefira **`apply_patch`** (ou ferramenta de patch equivalente do harness) para edições de arquivo.
- Não reescreva arquivos inteiros sem necessidade.

### 3.2 Commits (locais, no worktree da story)

- Commits **somente** no worktree/branch da story.
- Mensagens claras, por unidade lógica.
- Após implementação + testes verdes + atualização de story, commite o trabalho da story.

### 3.3 PROIBIDO (violação = falha operacional)

| Proibido | Nota |
|---|---|
| `git push` / force-push | AUTH-1 |
| Abrir / atualizar / mergear **PR** | AUTH-1 |
| `merge` em branch protegida / default | AUTH-1 |
| `tag` / release | AUTH-1 |
| `deploy` / `publish` / mutação em plataformas | AUTH-1 |
| Qualquer mutação remota (API remota, registry, etc.) | AUTH-1 |
| Inventar resultado humano (aprovação, “Pedro disse”, piloto Windows, etc.) | No-Invention |
| Inventar PASS de teste/linter/typecheck/QG | No-Invention |
| Mascarar bloqueio como sucesso | Fail-closed honesty |

---

## 4. Qualidade (gates reais)

1. Execute **todos** os testes / linters / typecheck / builds exigidos pela story e pelos ACs.
2. Capture saídas reais (comando + exit code + trecho relevante).
3. **Não invente PASS.** Se não rodou, não passou.
4. Se um gate falhar: corrija no escopo; reexecute; só avance com verde real.
5. Após o quality_gate da story: se FAIL/CONCERNS → corrija **todos** findings e re-revise. Sem “aceitar concerns” sozinho em modo supervised wave sem evidência de PASS.

---

## 5. Atualização de artefatos de story (somente a sua)

Atualize **apenas** a sua story e o state da sua story:

### 5.1 Story file `docs/stories/epic-23/STORY-<id>-*.md`

- ACs e tasks: marque apenas o que for **verdadeiro** e verificável.
- **Dev Agent Record** (o que foi feito, commits, notas).
- **QA Results** (veredito real do quality_gate, findings, re-runs).
- **Change Log** (entradas datadas).
- `status: Done` **somente** após close com **QG PASS real** + commits locais + cadeia de ACKs elegível. Caso contrário: `InProgress` / `Blocked` / status honesto — **nunca** Done fantasma.

### 5.2 `docs/stories/epic-23/epic-23-state.json`

- Atualize **somente** o registro da sua `story_id`.
- Não reescreva a wave inteira nem status de outras stories.
- `Done` no state **somente** espelhando Done legítimo da story (QG PASS real).

---

## 6. Cadeia de ACKs (sinkra-full-cycle) + status do wave launcher

Escreva a cadeia exigida pelo `sinkra-full-cycle` em:

```text
.sdc-ack/<story_id>/
```

Use `story_id` canônico (ex.: `23.W1.1`). Formato YAML canônico (campos mínimos):

```yaml
phase: "{phase-name}"
timestamp: "{ISO-8601}"
commit_sha: "{git rev-parse HEAD no momento correto}"
status: passed   # passed | skipped | failed | blocked  — lowercase; blocked se aplicável
story_id: "{story_id}"
skill: "sinkra-full-cycle"
```

### 6.1 Ordem e momentos

| ACK | Quando | status típico |
|---|---|---|
| `dispatch.ack` | Início (worktree já provisionado / cwd da story) | `passed` + `wt_provisioned: true` se aplicável |
| `validate.ack` | Após @po validate GO | `passed` / `failed` |
| `develop.ack` | Após implementação + testes exigidos + commit(s) de dev | `passed` / `failed` |
| `review.ack` | Após quality_gate PASS real | `passed` / `failed` |
| `deploy.ack` | Deploy skip (`deploy_type: none`) | `skipped` (ou `failed` se algo legítimo falhar) |
| `phase-5-checkpoint.ack` | Pós-close artifacts commitados | `passed` / `failed` |
| `close.ack` | Pós-close | `passed` / `failed` |
| **`sdc-complete.ack`** | **Último** — sinal terminal do wave launcher | `passed` **somente** se tudo real |

### 6.2 Commit-before-ACK (close / complete)

1. Commite localmente todos os artefatos de close (story, state da sua story, evidências da story).
2. **Só então** `commit_sha=$(git rev-parse HEAD)`.
3. Escreva `phase-5-checkpoint.ack` → `close.ack` → **`sdc-complete.ack`** nessa ordem.
4. **Nunca** escreva `sdc-complete.ack` com `status: passed` sem QG PASS real + commit local real.

### 6.3 Status JSON do wave launcher (se aplicável)

Se o launcher/worktree esperar um status JSON no cwd da story (ex. sob `.sdc-ack/<story_id>/` ou path documentado pelo wave plan / env `WAVE_*`), grave-o com fatos:

```json
{
  "story_id": "23.W1.N",
  "wave": "W1",
  "epic": 23,
  "branch": "wave/23-w1/story-23.W1.N",
  "status": "passed",
  "qg": "PASS",
  "commit_sha": "<HEAD real>",
  "blocked": false,
  "reason": null,
  "updated_at": "<ISO-8601>"
}
```

Em bloqueio:

```json
{
  "story_id": "23.W1.N",
  "wave": "W1",
  "epic": 23,
  "branch": "wave/23-w1/story-23.W1.N",
  "status": "blocked",
  "qg": null,
  "commit_sha": "<HEAD real ou null>",
  "blocked": true,
  "reason": "<causa real, verificável>",
  "updated_at": "<ISO-8601>"
}
```

Não invente campos de sucesso para agradar o launcher.

---

## 7. Bloqueio (fail-closed honesty)

Se estiver bloqueado (deps, escopo, testes irrecuperáveis, QG FAIL após 3 loops, conflito, ambiente, etc.):

1. **PARE** a implementação além do necessário para documentar.
2. Escreva ACK da fase atual com `status: failed` ou `blocked` e causa real.
3. Escreva status JSON `blocked` com `reason` factual.
4. Atualize a story para status honesto (`Blocked` / `InProgress`) — **não** Done.
5. **Nunca** mascare bloqueio como PASS / Done / sdc-complete passed.

---

## 8. Checklist final (antes de encerrar o processo)

- [ ] Story correta resolvida por branch `wave/23-w1/story-23.W1.N`
- [ ] Somente essa story implementada; W1 ordem/semântica preservada
- [ ] `file_scope` / `touched_paths` respeitados
- [ ] Testes/linters/typecheck exigidos executados de verdade
- [ ] QG da story = PASS real (não inventado)
- [ ] Story + epic-23-state (só sua story) atualizados
- [ ] Commits **locais** no worktree da story
- [ ] Cadeia `.sdc-ack/<story_id>/` completa; `sdc-complete.ack` por último
- [ ] Status JSON do launcher (se aplicável) coerente com a realidade
- [ ] **Zero** push / PR / merge / tag / deploy / publish / mutação remota
- [ ] **Zero** resultado humano inventado

---

## 9. Invocação esperada (referência operacional)

Os processos são lançados **externamente** (wave launcher supervisionado). Cada child recebe este mesmo `--prompt-file` e trabalha no cwd/branch da sua story. Exemplo canônico de flags (não execute deploy/remoto):

```bash
grok --prompt-file docs/stories/epic-23/evidence/W1-GROK-EXECUTION-PROMPT.md \
  -m grok-4.5 \
  --permission-mode dontAsk \
  --no-subagents \
  --disable-web-search \
  --no-memory
```

---

## 10. Encerramento

Você é um worker Grok **supervisionado** de **uma** story W1 do Epic 23.

- **Sucesso** = implementação no escopo + gates reais + commits locais + ACKs honestos + `sdc-complete.ack` passed.
- **Bloqueio** = ACK/status blocked com causa real.
- **Falha ética/operacional** = inventar PASS, Done, aprovação humana, ou qualquer mutação remota.

Fim do prompt.
