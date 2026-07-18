---
status: Done
story_id: "22.W1.1"
title: "Sincronizar branch da Epic 21 com origin/main"
epic: 22
wave: "W1"
master_plan_ref: "MP-01"
master_phase: "P0"
effort: "4h"
deploy_type: none
task_mode: EXECUTAR
executor: "@devops"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: []
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "docs/stories/epic-22/**"
  - "docs/stories/epic-21/**"
  - ".aiox/waves/epic-22/**"
  - "apps/academia-lendaria-ads-studio/**"
  - "docs/stories/epic-17/**"
  - "docs/architecture/project-provisioning.md"
validation:
  validated_at: "2026-07-17"
  validated_by: "@po (Grok)"
  checklist: "ATM-WE-002 story-validation-10pt"
  score: 9.7
  min_score: 8.0
  verdict: PASS
po_close:
  closed_at: "2026-07-18"
  closed_by: "@po (Pax / Grok)"
  merge_sha: "37aa302cbae485b198911e1c978b800bf7c28435"
  executor_tip: "f9b08497cdb5200d594034f40cfffe98d59dc4c2"
  architect_qg: "PASS 9.2"
  evidence: "docs/stories/epic-22/evidence/W1.1-PO-CLOSE-2026-07-18.md"
  remote_push_pr_merge: "NOT_DONE"
---

# STORY-22.W1.1 — Sincronizar branch da Epic 21 com origin/main

> **Status:** Done (formal close @po 2026-07-18)
> **Estimated effort:** 4h
> **Depends on:** none
> **Master plan:** MP-01 (P0)
> **Accountable:** Pedro Valério

## Executor Assignment

```yaml
executor: "@devops"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Done (formal close @po 2026-07-18) |
| **Effort** | 4h |
| **Executor** | @devops |
| **Quality Gate** | @architect |
| **depends_on** | none |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | MP-01 |
| **Validation score** | 9.7 / 10 (ATM-WE-002 PASS @po Grok 2026-07-17) |
| **Architect QG** | 9.2 / 10 PASS @architect Grok 2026-07-18 |
| **PO close** | 2026-07-18 — merge `37aa302` · tip `f9b0849` · QG PASS · remote NOT_DONE |
| **Close evidence** | `docs/stories/epic-22/evidence/W1.1-PO-CLOSE-2026-07-18.md` |

## Objetivo

Atualizar a branch que carrega o runtime npm (codex/epic-20-campaign-readiness / conteúdo Epic 21) sobre origin/main atual, resolver conflitos e preservar apenas o runtime npm intencional, sem publicar nem mergear.

## Contexto e reconciliação

- origin/main HEAD (pós-fetch 2026-07-17): `364f13c039f16e2e509da6525d4c12ca9042f6ed` (merge 364f13c — Gate 0 + Jornada + Epic 20 + Story 17.W4.5).
- Branch pre-sync START_HEAD: `5659c710f0322ca19faf2723c716d5dfffd0d1ca` (Epic 21 + Epic 22 docs readiness).
- Post-merge HEAD (local): `37aa302cbae485b198911e1c978b800bf7c28435`.
- main NÃO contém packages/marketing-studio; o pacote vive só no branch da Epic 21 — **preservado**.
- W4.5 da Epic 17 existia em origin/main e estava ausente no worktree pré-sync — **reintroduzida pelo merge**.
- AUTH-1: pipeline NUNCA faz push/PR/merge; @devops executa sync local e prepara o material de PR; abertura de PR é ação @devops humana explícita.
- Local `main` `44b8548` **não foi usado**.

## Acceptance Criteria

1. [x] Rebase ou merge de origin/main na branch da Epic 21 documentado com comando, HEAD resultante e lista de conflitos resolvidos.
2. [x] packages/marketing-studio e stories da Epic 21 permanecem presentes após o sync; nenhuma alteração destrutiva em projetos/{slug}/.
3. [x] STORY-17.W4.5 e evidência associada de origin/main estão presentes no tree resultante (ou a ausência está justificada com decisão @po registrada).
4. [x] Nenhum arquivo gerado indevido (node_modules, .env, tarball não intencional, paths absolutos de aluno) entra no diff de integração.
5. [x] Plano de integração escrito em docs/stories/epic-22/evidence/ com ordem PR → CI → merge → follow-ups; sem merge automático.
6. [x] git push NÃO é executado por agente de story; handoff explícito para @devops humano.

## Tasks

- [x] Capturar HEADs de origin/main e da branch Epic 21 e listar commits exclusivos de cada lado.
- [x] Executar merge/rebase local de origin/main; registrar conflitos e resolução (somente docs/runtime npm intencional).
- [x] Verificar presença de packages/marketing-studio e de docs/stories/epic-17/STORY-17.W4.5-*.md no tree.
- [x] Produzir plano de integração (PR checklist) sem abrir PR nesta story se credenciais/autorização humana faltarem — nesse caso marcar handoff.
- [x] Atualizar File List real, Dev Agent Record e Change Log; status → InReview para QG @architect.

## Dev Notes

- Fonte canônica do plano: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`.
- Autoridade: implementação @dev; arquitetura @architect; UX @ux-design-expert; QA @qa; push/PR/merge/deploy somente @devops.
- Pipeline sinkra-wave-execute **nunca** faz `git push`, tag, PR ou merge (AUTH-1).
- Não inventar autorização jurídica, credencial npm, billing/runner, topologia ou resultado de piloto humano.
- Skills canônicas em `.claude/skills/`; espelho `.agents/skills/` não deve divergir se tocado.
- Publicação em plataformas de anúncios permanece ação humana explícita.

### Fora de escopo

- Abrir PR, mergear em main, publicar npm ou alterar package private/license.
- Reescrever implementação do runtime além do necessário para resolver conflitos de merge.
- Iniciar Story 22.W1.2.

### Rollback

- Antes do sync: registrar `git rev-parse HEAD` da branch e de `origin/main`.
- Se o merge/rebase corromper o tree: `git reset --hard 5659c710f0322ca19faf2723c716d5dfffd0d1ca` (somente local; sem force-push).
- Não publicar nem abrir PR até QG @architect PASS no plano de integração.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.  
Push/PR/merge remoto permanecem exclusivos @devops humano (HB-DEVOPS-PR-MERGE).

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `docs/stories/epic-22/**`
- `docs/stories/epic-21/**`
- `.aiox/waves/epic-22/**`

## Dev Agent Record

### Agent Model Used

Grok 4.5 (@devops Gage) — supervised execution of Story 22.W1.1 only

### Debug Log References

- Evidence: `docs/stories/epic-22/evidence/W1.1-SYNC-ORIGIN-MAIN-2026-07-17.md`
- Merge commit: `37aa302cbae485b198911e1c978b800bf7c28435`
- Pre-sync HEAD: `5659c710f0322ca19faf2723c716d5dfffd0d1ca`
- origin/main: `364f13c039f16e2e509da6525d4c12ca9042f6ed`

### Completion Notes List

1. Baseline clean; START_HEAD match; local main not used.
2. `git fetch origin main` exit 0; origin/main confirmed `364f13c`.
3. Strategy: local `git merge origin/main --no-ff` (no rebase).
4. Preview: only overlap `apps/academia-lendaria-ads-studio/index.html`; merge-tree clean.
5. Merge exit 0; zero manual conflict resolutions; auto-merge kept favicon (main) + marketing-studio-config.js (Epic 21).
6. Preserved `packages/marketing-studio` and all Epic 21 stories; reintroduced Story 17.W4.5 + evidence + headed e2e.
7. Artifact scan clean for node_modules/.env/tracked tarball/projetos slug; absolute paths only inside main-origin W4.5 docs (pilot command evidence).
8. Validations: JSON parse OK; node --check e2e OK; focused vitest 50/50 PASS. No remote CI claimed.
9. Integration plan written (PR→CI→merge→follow-ups); **no PR opened**.
10. Status InReview for @architect; W1.2 not started; NO PUSH/NO PR/NO REMOTE MERGE.

### File List

**Merge-introduced (from origin/main via merge commit `37aa302`):**

- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/w4-5-academia-lendaria/desktop.png`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/w4-5-academia-lendaria/evidence.json`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/w4-5-academia-lendaria/mobile.png`
- `apps/academia-lendaria-ads-studio/e2e/story-17-w4-5-academia-lendaria-headed.mjs`
- `apps/academia-lendaria-ads-studio/index.html` (auto-merged)
- `apps/academia-lendaria-ads-studio/package.json`
- `apps/academia-lendaria-ads-studio/public/favicon.svg`
- `apps/academia-lendaria-ads-studio/server/project-status/service.test.ts`
- `apps/academia-lendaria-ads-studio/server/project-status/service.ts`
- `apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.test.ts`
- `apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.ts`
- `apps/academia-lendaria-ads-studio/src/index.css`
- `docs/architecture/project-provisioning.md`
- `docs/stories/epic-17/STORY-17.W4.5-academia-lendaria-headed-e2e.md`
- `docs/stories/epic-17/epic-17-state.json`
- `docs/stories/epic-17/evidence/STORY-17.W4.5.md`

**Docs/evidence (this story commit):**

- `docs/stories/epic-22/STORY-22.W1.1-sincronizar-branch-da-epic-21-com-origin-main.md`
- `docs/stories/epic-22/epic-22-state.json`
- `docs/stories/epic-22/RECONCILIATION.md`
- `docs/stories/epic-22/evidence/W1.1-SYNC-ORIGIN-MAIN-2026-07-17.md`

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "22.W1.1"
  verdict: PASS
  score: 9.2
  findings:
    - severity: P2
      id: F-W1.1-DOC-SHA-THRASH
      summary: "Three docs-only commits for evidence SHA backfill; tip f9b0849 not listed in evidence table. Do not rewrite history."
    - severity: P3
      id: F-W1.1-EVIDENCE-TIP-STALE
      summary: "Evidence tip wording may lag one hop; use git rev-parse HEAD."
    - severity: P3
      id: F-W1.1-RECON-HEAD-LABEL
      summary: "RECONCILIATION post-merge SHA labels merge commit 37aa302, not docs tip."
  all_acs_verified: true
  dev_agent_record_complete: true
  reviewed_by: "@architect (Grok independent)"
  reviewed_at: "2026-07-18"
  tools_executed:
    - "git forensics (status/log/reflog/parents/diff/worktrees; no network)"
    - "presence proofs marketing-studio / Epic21 / STORY-17.W4.5 / index.html both sides"
    - "artifact scan node_modules/.env/tarball/projetos"
    - "JSON.parse epic-17/21/22 + W4.5 evidence.json"
    - "node --check headed e2e"
    - "vitest focused 50/50 PASS"
  evidence: "docs/stories/epic-22/evidence/W1.1-ARCHITECT-QG-2026-07-18.md"
  next_status: "Ready for Commit / Ready for PO Close"
  never_done_by_architect: true
  w1_2_started: false
```

## PO Closure Record

```yaml
po_closure:
  story_id: "22.W1.1"
  verdict: Done
  closed_by: "@po (Pax / Grok)"
  closed_at: "2026-07-18"
  eligible: true
  all_acs_verified: true
  architect_qg: "PASS 9.2"
  architect_qg_evidence: "docs/stories/epic-22/evidence/W1.1-ARCHITECT-QG-2026-07-18.md"
  executor_evidence: "docs/stories/epic-22/evidence/W1.1-SYNC-ORIGIN-MAIN-2026-07-17.md"
  close_evidence: "docs/stories/epic-22/evidence/W1.1-PO-CLOSE-2026-07-18.md"
  merge_sha: "37aa302cbae485b198911e1c978b800bf7c28435"
  executor_tip: "f9b08497cdb5200d594034f40cfffe98d59dc4c2"
  origin_main_synced: "364f13c039f16e2e509da6525d4c12ca9042f6ed"
  pre_sync_head: "5659c710f0322ca19faf2723c716d5dfffd0d1ca"
  residual_findings: "P2/P3 docs-traceability only; history not rewritten"
  remote_push_pr_merge: "NOT_DONE"
  w1_2_started: false
  wave_1_marked_done: false
  epic_22_marked_done: false
  unattended_grok: "PROHIBITED_BY_ADR"
  wave_1_real_dispatch: "PARTIAL / WAITING_W1.2"
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-17 | @po (Grok PM bootstrap) | Story materializada a partir do master plan MP-01; status Draft. |
| 2026-07-17 | @po (Grok) | Validated for Wave W1 (ATM-WE-002 score 9.7/10). Status Draft → Ready. Escopo material preservado; rollback section + validation metadata. |
| 2026-07-17 | @devops (Grok Gage) | Executed supervised local merge of origin/main; W4.5 restored; marketing-studio preserved; evidence + integration plan; status Ready → InReview. NO PUSH/NO PR. W1.2 not started. |
| 2026-07-18 | @architect (Grok independent) | QG PASS 9.2/10. AC 1–6 verificados; merge parents OK; vitest 50/50; zero P0/P1. Status InReview → Ready for Commit / Ready for PO Close (**não** Done). W1.2 não iniciada. NO PUSH/NO PR/NO commit pelo QG. Evidence: `W1.1-ARCHITECT-QG-2026-07-18.md`. |
| 2026-07-18 | @po (Pax / Grok) | Formal close: Ready for PO Close → **Done**. Merge SHA `37aa302`, executor tip `f9b0849`, QG PASS 9.2. Wave W1 / Epic 22 **não** Done. W1.2 Ready/NOT_STARTED. real_dispatch PARTIAL/WAITING_W1.2. Unattended Grok PROHIBITED. Human blockers preservados. NO stage/commit/push/PR. Evidence: `W1.1-PO-CLOSE-2026-07-18.md`. |
