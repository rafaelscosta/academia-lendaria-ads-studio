# W4 — Supervised Grok Wave Execution Prompt (Epic 23)

| Campo | Valor |
|---|---|
| **Proveniência** | Sinkra Wave Execute · Epic 23 · Wave W4 (Journey & Campaign Integrity) · artefato operacional `@po` pós-validate Ready |
| **Repo consumidor** | `academia-lendaria-ads-studio` (workspace atual) |
| **Arquivo** | `docs/stories/epic-23/evidence/W4-GROK-EXECUTION-PROMPT.md` |
| **Uso** | Passado como `--prompt-file` a **múltiplos** processos Grok (um processo por story worktree) |
| **Data / timestamp** | `2026-07-20` (session date; use ISO-8601 real nos ACKs/status no momento da escrita) |
| **Engine** | Grok (`grok-4.5` / Mode 8) · **sem subagentes** · supervised (sem conductor unattended) |
| **Ciclo SOT** | Ler integralmente e seguir: `/Users/rafaelcosta/Projects/AIOX/sinkra-hub/.claude/worktrees/epic-224-grok-wave-bootstrap/.claude/skills/sinkra-full-cycle/SKILL.md` |
| **AUTH-1** | Nenhuma mutação remota (push/PR/merge/tag/deploy/publish) |
| **Base integrada (fan-in obrigatório)** | `380000b8ab18d9c94e16638869330a907b17eeea` (W3 closed local / HEAD integrado) |
| **PO validate evidence** | `docs/stories/epic-23/evidence/W4-PO-VALIDATE-2026-07-20.md` |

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
   wave/23-4/story-23.W4.N
   wave/23-w4/story-23.W4.N
   wave/23.W4/story-23.W4.N
   ```
   onde `N ∈ {1,2,3,4,5}` (ex.: `wave/23-4/story-23.W4.1` → story `23.W4.1`).
3. Extraia:
   - `story_id` = `23.W4.N` (do sufixo `story-23.W4.N`)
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

### 0.3 Mapa canônico W4 (ordem / semântica — PRESERVAR)

| Story | Semântica obrigatória | Findings | Resumo de escopo |
|---|---|---|---|
| **23.W4.1** | **journey integrity** | 3.1–3.5, 3.7 | Fonte única Overview; pending vs confirmed; batch confirm; timeline intake; AbortSignal |
| **23.W4.2** | **e2e isolation** | 4.1 | Fixtures e2e isoladas do DB da UI; teardown; Playwright sem DB aluno silencioso |
| **23.W4.3** | **campaignId scope** | 4.3 | `buildTrafficPanelContext` filtra por campaignId; sem merge cruzado |
| **23.W4.4** | **week/upsert/validation** | 4.2, 4.4–4.7, 4.10–4.12 | Seletor semana; upsert; validações; decisão lock; timezone; cache; import |
| **23.W4.5** | **Meta copy fail-closed** | 4.8 | Copy/estado manual only; **sem** mutação Marketing API; 4.9 fora |

- Implemente **somente** a story do **seu** branch.
- **Não** reescreva semântica de outra story W4.
- Preserve contratos W1, launcher W2 e projects/intake W3 já no base.
- **HB-META-ADS-ADR** permanece **OPEN** (4.9). W4.5 **não** implementa mutação Meta.

### 0.4 Fan-in obrigatório (ANTES de implementar)

**Base de promoção W4 (todos):**

```text
380000b8ab18d9c94e16638869330a907b17eeea
```

1. Worktree limpo (tracked), exceto `.sinkra/state` operacional se gitignored/untracked.
2. Incorporar a base se o worktree **não** contiver esse commit como ancestral:
   ```bash
   git merge-base --is-ancestor 380000b8ab18d9c94e16638869330a907b17eeea HEAD \
     || git merge --ff-only 380000b8ab18d9c94e16638869330a907b17eeea \
     || git merge --no-ff --no-edit 380000b8ab18d9c94e16638869330a907b17eeea
   ```
3. Em seguida, fan-in de dependências **Done** da própria wave (quando aplicável):

| Story | Fan-in |
|---|---|
| **23.W4.1** | Base `380000b…` + confirmar `23.W1.5` e `23.W3.3` Done no `epic-23-state.json`. Sem fan-in de irmãos W4 obrigatório. |
| **23.W4.2** | Base `380000b…` + confirmar `23.W1.5` Done. Sem fan-in de irmãos W4. |
| **23.W4.3** | Base `380000b…` + confirmar `23.W1.4` Done. Sem fan-in de irmãos W4. |
| **23.W4.4** | Base `380000b…` + **obrigatório** fan-in de **23.W4.3** Done (ff se possível; no-ff se necessário). |
| **23.W4.5** | Base `380000b…` + **obrigatório** fan-in de **23.W4.4** Done (inclui cadeia W4.3). |

Regras de merge:

- Confirme worktree limpo antes do merge.
- Valide JSON de `epic-23-state.json`, `git diff --check`, e testes exigidos após merge.
- **Não** force, reset hard ou rebase reescrevendo histórico publicado.
- Resolver conflitos **combinando** estado/evidências **sem apagar** nós Done (W1–W3 e stories W4 já Done).
- **HB-META-ADS-ADR**, **HB-APIFY-TOKEN-ROTATION**, **HB-WINDOWS-PILOT-PEDRO**, **HB-REENTRY-EPIC22** permanecem nos estados atuais (OPEN / BLOCKED_UNTIL_W7_2_GO).
- Se dependência não estiver Done → **blocked** com causa real (não inventar SHA).

### 0.5 DAG / Batches (ordem de despacho)

```text
Batch 0 (paralelo):   23.W4.2  ‖  23.W4.3
Batch 1 (paralelo):   23.W4.1  ‖  23.W4.4     # W4.4 dep W4.3; W4.1 após B0 (journey∩W4.3)
Batch 2 (serial):     23.W4.5                 # dep W4.4
```

**Atenção shared paths:**
- `project-journey.tsx` — W4.1 e W4.3 (sequenciados entre batches).
- `project-weeks.tsx` — W4.3 e W4.4 (dep já serializa).
- `docs/stories/epic-23/**` — todos; merge-back combina nós, não sobrescreve Done alheios.

### 0.6 Human blockers

- Nenhum story W4 tem `human_gate: true`.
- **Não** feche `HB-META-ADS-ADR` (4.9).
- **Não** feche `HB-APIFY-TOKEN-ROTATION`, `HB-WINDOWS-PILOT-PEDRO`, `HB-REENTRY-EPIC22`.
- **Não** invente aprovação humana de piloto Windows ou re-entry Epic 22.
- **Não** implemente mutação Meta Ads / Marketing API write.

---

## 1. Protocolo de ciclo (Grok · sem subagentes)

Leia **integralmente** o SOT `sinkra-full-cycle` (path no cabeçalho).

Adapte ao modo Grok **sem** Agent Teams / **sem** spawn de subagentes. Execute **sequencialmente, no mesmo processo**:

```text
1) @po validate   (confirmar Ready + deps; re-validar se story regrediu)
2) fan-in §0.4
3) executor @dev implementa (só a story do branch)
4) quality_gate revisa (@qa para W4.1–W4.4; @po para W4.5)
5) corrigir TODOS os findings → re-revisar até PASS real (máx. 3 loops; depois blocked)
6) @po close  (somente se QG PASS real + commits locais + testes reais)
```

### 1.1 Sequence Lock

- Não pule fases.
- Não marque `status: Done` fora do close.
- Não invente PASS, WAIVE, ou “provavelmente ok”.
- Self-report **não** autoriza avanço: artefato em disco (story, diffs, testes, ACKs) autoriza.

### 1.2 Deploy

- Stories Epic 23 W4 usam `deploy_type: none`.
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
| 23.W4.1 | `@dev` | `@qa` |
| 23.W4.2 | `@dev` | `@qa` |
| 23.W4.3 | `@dev` | `@qa` |
| 23.W4.4 | `@dev` | `@qa` |
| 23.W4.5 | `@dev` | `@po` |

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
| Mutação Meta Marketing API (createCampaign/Adset/Ad) | Epic 20 + W4.5 / 4.9 |
| Inventar resultado humano | No-Invention |
| Inventar PASS de teste/linter/typecheck/QG | No-Invention |
| Mascarar bloqueio como sucesso | Fail-closed honesty |
| Fechar HB-META-ADS-ADR / HB-APIFY / inventar ADR 4.9 | Hard rule |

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
| 23.W4.1 | Journey/overview component tests; batch confirm unit |
| 23.W4.2 | e2e smoke isolation proof; checklist abort mid-run |
| 23.W4.3 | traffic-panel unit two-campaign |
| 23.W4.4 | weekly-panel unit matrix; store upsert; timezone America/Sao_Paulo |
| 23.W4.5 | Component/publisher message test (copy/estado; sem API write) |

---

## 5. Atualização de artefatos de story (somente a sua)

### 5.1 Story file `docs/stories/epic-23/STORY-<id>-*.md`

- ACs e tasks: marque apenas o verificável.
- Dev Agent Record, QA Results, Change Log.
- `status: Done` **somente** após close com QG PASS real + commits locais + ACKs elegíveis.

### 5.2 `docs/stories/epic-23/epic-23-state.json`

- Atualize **somente** o registro da sua `story_id`.
- `Done` no state **somente** espelhando Done legítimo da story.
- **Nunca** force `HB-META-ADS-ADR` ou `HB-APIFY-TOKEN-ROTATION` para closed.

---

## 6. Cadeia de ACKs + status do wave launcher

Escreva em `.sdc-ack/<story_id>/` (story_id canônico, ex. `23.W4.1`):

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
  "story_id": "23.W4.N",
  "wave": "W4",
  "epic": 23,
  "branch": "<branch real detectada>",
  "status": "passed",
  "qg": "PASS",
  "commit_sha": "<HEAD real>",
  "blocked": false,
  "reason": null,
  "fan_in_base": "380000b8ab18d9c94e16638869330a907b17eeea",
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

- [ ] Story correta resolvida por branch real `…/story-23.W4.N`
- [ ] Fan-in da base `380000b8ab18d9c94e16638869330a907b17eeea` executado/verificado
- [ ] Fan-in de deps W4 Done aplicável (W4.4←W4.3; W4.5←W4.4)
- [ ] Somente essa story implementada; mapa W4 preservado
- [ ] `file_scope` / `touched_paths` respeitados
- [ ] `npm ci` (nunca `npm install`) quando install necessário
- [ ] Testes/linters/typecheck exigidos **reais**
- [ ] QG da story = PASS real
- [ ] Story + epic-23-state (só sua story) atualizados
- [ ] HB-META-ADS-ADR **OPEN**; demais HBs intactos
- [ ] Commits **locais** apenas
- [ ] Cadeia `.sdc-ack/<story_id>/` completa; `sdc-complete.ack` por último
- [ ] `git diff --check` limpo no range da story
- [ ] Tracked status limpo (exceto `.sinkra/state` operacional)
- [ ] **Zero** push / PR / merge remoto / tag / deploy / publish
- [ ] **Zero** mutação Meta Marketing API
- [ ] **Zero** resultado humano inventado

---

## 9. Invocação esperada (referência)

```bash
# dry-run (esta fase PO — NÃO spawn real):
WAVE_BASE_REF=HEAD node .../wave-launch.js epic-23 4 \
  --repo-root <consumer> \
  --mux-root <sinkra-hub monorepo> \
  --engine grok \
  --spawn-external auto \
  --prompt-file docs/stories/epic-23/evidence/W4-GROK-EXECUTION-PROMPT.md \
  --dry-run

# launch real (fase seguinte — humano/orchestrator, fora deste preflight):
# WAVE_BASE_REF=HEAD node .../wave-launch.js epic-23 4 ... (sem --dry-run)
```

Cada worker:

```bash
grok --prompt-file docs/stories/epic-23/evidence/W4-GROK-EXECUTION-PROMPT.md \
  -m grok-4.5 \
  --permission-mode dontAsk \
  --no-subagents \
  --disable-web-search \
  --no-memory
```

---

## 10. Encerramento

Você é um worker Grok **supervisionado** de **uma** story W4 do Epic 23.

- **Sucesso** = fan-in base+deps + implementação no escopo + gates reais + commits locais + ACKs honestos + `sdc-complete.ack` passed + tracked clean + HBs OPEN.
- **Bloqueio** = ACK/status blocked com causa real.
- **Falha ética/operacional** = inventar PASS, Done, aprovação humana, mutação remota, ou mutação Meta API.

Fim do prompt.
