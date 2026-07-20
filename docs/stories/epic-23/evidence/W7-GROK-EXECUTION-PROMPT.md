# W7 — Supervised Grok Wave Execution Prompt (Epic 23) — **somente 23.W7.1**

| Campo | Valor |
|---|---|
| **Proveniência** | Sinkra Wave Execute · Epic 23 · Wave W7 · artefato `@po` pós-validate parcial |
| **Repo consumidor** | `academia-lendaria-ads-studio` (workspace atual) |
| **Arquivo** | `docs/stories/epic-23/evidence/W7-GROK-EXECUTION-PROMPT.md` |
| **Uso** | `--prompt-file` para **um** processo Grok (story **23.W7.1** apenas) |
| **Data** | `2026-07-20` |
| **Engine** | Grok (`grok-4.5`) · **sem subagentes** · supervised |
| **Ciclo SOT** | `/Users/rafaelcosta/Projects/AIOX/sinkra-hub/.claude/worktrees/epic-224-grok-wave-bootstrap/.claude/skills/sinkra-full-cycle/SKILL.md` |
| **AUTH-1** | Nenhuma mutação remota (push/PR/merge/tag/deploy/publish) |
| **Base W6 promovida** | `b65f4facacc35f3b523bea2ce4aaab9f790c2530` |
| **PO validate** | `docs/stories/epic-23/evidence/W7-PO-VALIDATE-2026-07-20.md` |
| **Escopo executável** | **somente 23.W7.1** |
| **Fora deste prompt** | 23.W7.2 (humano Pedro) · 23.W7.3 (BLOCKED_UNTIL_W7_2_GO) |

---

## 0. Identidade (OBRIGATÓRIO)

### 0.1 Resolver story

1. `git branch --show-current` deve casar:
   ```text
   wave/23-7/story-23.W7.1
   wave/23-w7/story-23.W7.1
   wave/23.W7/story-23.W7.1
   ```
2. `story_id` = **23.W7.1** apenas.  
3. Se o branch for W7.2 / W7.3 ou outro → **HALT** (essas stories **não** são despachadas por este prompt).

### 0.2 Arquivo da story

```bash
ls docs/stories/epic-23/STORY-23.W7.1-*.md
```

Leia integralmente. Consulte `AUDIT-TRIAGE-2026-07-18.md` e evidências W1–W6 Done.

### 0.3 Semântica obrigatória 23.W7.1

| Story | Semântica | executor / QG |
|---|---|---|
| **23.W7.1** | Matriz QA cross-platform de regressão do hardening (macOS+Windows ou simulação documentada); P0 triage; evidence; **sem** claim de piloto Pedro | @qa / @architect |

**NÃO** implementar 23.W7.2 (piloto humano) nem 23.W7.3 (re-entry).  
**NÃO** fechar HBs.  
**NÃO** inventar GO Windows.

### 0.4 Fan-in

Base:

```text
b65f4facacc35f3b523bea2ce4aaab9f790c2530
```

```bash
git merge-base --is-ancestor b65f4facacc35f3b523bea2ce4aaab9f790c2530 HEAD \
  || git merge --ff-only b65f4facacc35f3b523bea2ce4aaab9f790c2530 \
  || git merge --no-ff --no-edit b65f4facacc35f3b523bea2ce4aaab9f790c2530
```

Confirmar no `epic-23-state.json` que deps estão **Done**:  
`23.W1.5, 23.W2.4, 23.W3.3, 23.W4.1, 23.W4.2, 23.W4.5, 23.W5.1, 23.W5.3, 23.W5.6`.

Sem fan-in de W7.2/W7.3.

### 0.5 Human blockers (intactos)

| ID | Status |
|---|---|
| HB-APIFY-TOKEN-ROTATION | OPEN |
| HB-WINDOWS-PILOT-PEDRO | OPEN |
| HB-META-ADS-ADR | OPEN |
| HB-REENTRY-EPIC22 | BLOCKED_UNTIL_W7_2_GO |

---

## 1. Protocolo de ciclo (Grok · sem subagentes)

SOT `sinkra-full-cycle`, sequencial no mesmo processo:

```text
1) @po validate (confirmar Ready + deps)
2) fan-in §0.4
3) @qa implementa matriz + execução possível + evidence
4) @architect review
5) corrigir findings → re-review (máx 3)
6) @po close só com QG PASS real + commits locais + ACKs
```

- `deploy_type: none` → `deploy.ack` **skipped**  
- Self-report não autoriza avanço.

---

## 2. Escopo de implementação (fechado)

1. Documentar matriz OS × fluxo × resultado (P0: FS artifacts, skill run, python CF, recognition, intake, painel, auth reset smoke).  
2. Executar o possível no ambiente disponível; gaps Windows = **explícitos** (defer 23.W7.2).  
3. Evidence sob `docs/stories/epic-23/evidence/`.  
4. **Zero** claim de piloto humano Pedro nesta story.  
5. Atualizar **só** o nó `23.W7.1` em `epic-23-state.json` + arquivo da story.

`file_scope` / `touched_paths` da story.

---

## 3. Proibições (AUTH-1 + No-Invention)

| Proibido |
|---|
| `git push` / PR / merge remoto / tag / deploy / publish |
| Mutação Meta Marketing API |
| Inventar PASS de teste |
| Fechar qualquer HB |
| Inventar GO/NO_GO Windows / re-entry Epic 22 |
| Executar ou “simular assinatura” do piloto Pedro |
| Despachar 23.W7.2 / 23.W7.3 |

---

## 4. Qualidade

1. Rode testes/commands reais exigidos pela matriz; capture exit codes.  
2. Preferir `npm ci` se install necessário.  
3. Não invente PASS.  
4. `git diff --check` limpo no range da story.  
5. Tracked clean (exceto `.sinkra/state` operacional untracked).

---

## 5. ACKs

Escreva em `.sdc-ack/23.W7.1/`:

`dispatch` → `validate` → `develop` → `review` → `deploy`(skipped) → `phase-5-checkpoint` → `close` → **`sdc-complete`**

Commit local **antes** de `close`/`sdc-complete` com `commit_sha` real.

---

## 6. Checklist final

- [ ] Branch `…/story-23.W7.1`
- [ ] Fan-in base `b65f4fa…`
- [ ] Matriz + evidence reais; gaps Windows honestos
- [ ] **Sem** claim piloto Pedro
- [ ] QG @architect PASS real
- [ ] HBs intactos
- [ ] Zero push/PR/remote
- [ ] `sdc-complete.ack` por último

---

## 7. Invocação (referência)

```bash
# dry-run (fase PO — NÃO spawn real):
WAVE_BASE_REF=HEAD node .../wave-launch.js epic-23 7 \
  --repo-root <consumer> \
  --mux-root <sinkra-hub monorepo> \
  --engine grok \
  --spawn-external auto \
  --prompt-file docs/stories/epic-23/evidence/W7-GROK-EXECUTION-PROMPT.md \
  --dry-run

# launch real (fase seguinte — humano/orchestrator):
# WAVE_BASE_REF=HEAD node .../wave-launch.js epic-23 7 ... (sem --dry-run)
# Apenas 23.W7.1 deve estar Ready no state
```

Worker:

```bash
grok --prompt-file docs/stories/epic-23/evidence/W7-GROK-EXECUTION-PROMPT.md \
  -m grok-4.5 \
  --permission-mode dontAsk \
  --no-subagents \
  --disable-web-search \
  --no-memory
```

---

## 8. Encerramento

Sucesso W7.1 = matriz + evidence honestas + QG PASS + commits locais + ACKs + HBs OPEN.  
**Não** encerra Epic 23. **Não** libera 22.W3/W4. **Não** fecha HB-WINDOWS.

Fim do prompt (escopo **somente** 23.W7.1).
