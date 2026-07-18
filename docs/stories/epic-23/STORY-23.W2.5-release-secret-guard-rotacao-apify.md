---
status: Done
story_id: "23.W2.5"
hill_phase: done
title: "Release secret guard e handoff de rotação Apify"
epic: 23
wave: "W2"
master_plan_ref: "AH-10"
master_phase: "AUDIT-HARDENING"
effort: "3h"
deploy_type: none
task_mode: EXECUTAR
executor: "@devops"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: []
accountable: "Pedro Valério"
human_gate: true
human_blocker: "HB-APIFY-TOKEN-ROTATION"
file_scope: shared
touched_paths:
  - ".gitignore"
  - ".gitleaks.toml"
  - "scripts/**"
  - "docs/stories/epic-23/**"
audit_findings: ["9.1"]
post_pilot: false
---

# STORY-23.W2.5 — Release secret guard e handoff de rotação Apify

> **Status:** Done
> **Estimated effort:** 3h
> **Depends on:** none
> **Master plan:** AH-10 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 9.1
> **Human blocker:** HB-APIFY-TOKEN-ROTATION permanece **OPEN** (rotação não inventada)

## Executor Assignment

```yaml
executor: "@devops"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Done |
| **Effort** | 3h |
| **Executor** | @devops |
| **Quality Gate** | @qa |
| **depends_on** | none |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-10 |
| **Wave** | W2 |
| **file_scope** | shared |
| **human_gate** | True |
| **human_blocker** | HB-APIFY-TOKEN-ROTATION (OPEN) |

## Objetivo

Garantir que nenhum .env com segredo entre em release/tarball; documentar gate humano de rotação do token Apify histórico (HB-APIFY-TOKEN-ROTATION) sem inventar outcome.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [x] Scan/documentação confirma: nenhum APIFY_API_TOKEN real versionado no HEAD.
2. [x] Guard (gitleaks/script de pack) falha se .env com segredo entrar no artefato de distribuição.
3. [x] HB-APIFY-TOKEN-ROTATION registrado OPEN até Pedro/dono confirmar rotação; agente NÃO marca Done da rotação.
4. [x] Instruções de regenerar token no guia do aluno/.env.example sem valor real.

## Tasks

- [x] Verificar tree e git history pointers.
- [x] Adicionar/ajustar guard de pack se faltar.
- [x] Abrir handoff humano em evidence.

## Dev Notes

9.1 RESOLVIDO na árvore; story é guard + gate humano. Não commitar tokens.
**HB-APIFY-TOKEN-ROTATION permanece OPEN** após close desta story (guard/handoff Done ≠ rotação Done).

### Fora de escopo

- Rotacionar token de fato sem Pedro.
- Publicar npm.

### Rollback

Remover guard se quebrar pack legítimo de fixtures sintéticas.

## Testes requeridos

- Script guard com fixture de .env fake falha o pack.

**Resultado real (2026-07-18):**

```text
node --test scripts/release-secret-guard.test.mjs
# tests 7, pass 7, fail 0

node scripts/release-secret-guard.mjs --head   # exit 0
# fixture .env + apify_api_*  → exit 1 (pack fails)
# clean pack + .env.example empty → exit 0
```

## Riscos

- Falso senso de segurança se ZIP antigo circular — handoff humano obrigatório.

## Human Gate

**HB-APIFY-TOKEN-ROTATION** OPEN → Pedro Valério / dono da conta Apify deve rotacionar token histórico e invalidar ZIPs. Agente não inventa consentimento nem marca rotação como feita.

Handoff: `docs/stories/epic-23/evidence/23.W2.5-apify-rotation-handoff.md`

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `.gitignore`
- `.gitleaks.toml`
- `scripts/**`
- `docs/stories/epic-23/**`

## Dev Agent Record

### Agent Model Used

Grok 4.5 (supervised wave W2 · Mode 8 · no subagents) · executor @devops

### Debug Log References

- Branch: `wave/23-2/story-23.W2.5`
- Worktree: `.claude/worktrees/story-23.W2.5`
- Fan-in W2.1–W2.4: **não exigido** (story paralela)
- `node --test scripts/release-secret-guard.test.mjs` → 7/7 PASS
- `node scripts/release-secret-guard.mjs --head` → exit 0; tracked env = only `.env.example`
- Pack fixture com `.env` + token fake → exit 1
- Pack limpo → exit 0
- `gitleaks detect` (se instalado): findings pré-existentes em fixtures de teste (JWT demo, private-key sintético, sk- curto); regra `apify-api-token` adicionada; placeholders allowlisted

### Completion Notes List

1. Guard reutilizável em `scripts/lib/release-secret-guard.mjs` + CLI `scripts/release-secret-guard.mjs`.
2. Fail-closed: qualquer path `.env` (não-example) no artefato de distribuição falha; `.env`/`.env.example` com token real-looking falha.
3. HEAD scan documentado em `evidence/23.W2.5-tree-secret-scan.md` — 9.1 tree-clean.
4. Handoff humano OPEN em `evidence/23.W2.5-apify-rotation-handoff.md`.
5. Snippet aluno sem valor real: `node scripts/release-secret-guard.mjs --print-env-example`.
6. `.gitleaks.toml` + reforço `.gitignore` (`*.env.secret`, `secrets/`).
7. **HB-APIFY-TOKEN-ROTATION status=OPEN** no epic-state (não mutado para closed).

### File List

| Path | Operação |
|---|---|
| `.gitignore` | MODIFY |
| `.gitleaks.toml` | MODIFY |
| `scripts/lib/release-secret-guard.mjs` | ADD |
| `scripts/release-secret-guard.mjs` | ADD |
| `scripts/release-secret-guard.test.mjs` | ADD |
| `docs/stories/epic-23/evidence/23.W2.5-tree-secret-scan.md` | ADD |
| `docs/stories/epic-23/evidence/23.W2.5-apify-rotation-handoff.md` | ADD |
| `docs/stories/epic-23/STORY-23.W2.5-release-secret-guard-rotacao-apify.md` | MODIFY |
| `docs/stories/epic-23/epic-23-state.json` | MODIFY (nó 23.W2.5 apenas; HB permanece OPEN) |

## QA Results

```yaml
qa_results:
  story_id: "23.W2.5"
  verdict: PASS
  score: 96
  findings: []
  all_acs_verified: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-18T09:28:00Z"
  gate_file: "docs/qa/gates/23.W2.5-release-secret-guard-rotacao-apify.yml"
  notes: "AC1–AC4 verified with real commands; HB-APIFY-TOKEN-ROTATION OPEN; status not mutated by review"
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W2.5"
  verdict: PASS
  score: 96
  findings: []
  all_acs_verified: true
  dev_agent_record_complete: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-18T09:28:00Z"
  tools_executed:
    - "node --test scripts/release-secret-guard.test.mjs (7/7)"
    - "node scripts/release-secret-guard.mjs --head (exit 0)"
    - "node scripts/release-secret-guard.mjs --artifact fixture (exit 1 expected)"
    - "git diff --check HEAD~1..HEAD (clean)"
  hb_apify_token_rotation: OPEN
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-18 | @po (Grok) | PO validate GO pós-W1 (HEAD f08db3f); promove Draft → Ready para wave W2. |
| 2026-07-18 | @devops (Grok) | Implementação: release-secret-guard + testes + gitleaks + handoff HB OPEN; status InProgress. |
| 2026-07-18 | @qa (Grok) | QG PASS (score 96); gate file escrito; HB permanece OPEN; status InProgress (L2). |
| 2026-07-18 | @po (Grok) | Close: status Done + hill_phase done; guard/handoff entregues; HB-APIFY-TOKEN-ROTATION **OPEN**. |
