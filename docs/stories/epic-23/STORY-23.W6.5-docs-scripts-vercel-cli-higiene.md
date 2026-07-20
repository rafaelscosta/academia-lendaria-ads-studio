---
status: Done
story_id: "23.W6.5"
title: "Docs, scripts, vercel, CLI polish e higiene residual"
epic: 23
wave: "W6"
master_plan_ref: "AH-30"
master_phase: "AUDIT-HARDENING"
effort: "6h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@po"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W6.4"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "README.md"
  - "mapa-skills.html"
  - "scripts/**"
  - "vercel.json"
  - "apps/academia-lendaria-ads-studio/src/components/campaign-card.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/app-shell.tsx"
  - "apps/academia-lendaria-ads-studio/server/**"
  - ".claude/skills/**"
  - ".agents/skills/**"
  - "docs/stories/epic-23/**"
audit_findings: ["2.9", "2.10", "4.14", "4.15", "4.16", "5.12", "7.2", "9.2", "9.3", "9.4", "9.5", "9.6", "9.7"]
post_pilot: false
---

# STORY-23.W6.5 — Docs, scripts, vercel, CLI polish e higiene residual

> **Status:** Done
> **Estimated effort:** 6h
> **Depends on:** 23.W6.4
> **Master plan:** AH-30 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 2.9, 2.10, 4.14, 4.15, 4.16, 5.12, 7.2, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7

## Executor Assignment

```yaml
executor: "@dev"
quality_gate: "@po"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Done |
| **Effort** | 6h |
| **Executor** | @dev |
| **Quality Gate** | @po |
| **depends_on** | 23.W6.4 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-30 |
| **Wave** | W6 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Polimento de docs/scripts/CLI; card de métricas honestas; remover código morto; Apify deps nas skills; espelho skills; vercel documentado/removido; miudezas 9.7.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Fan-in W6: base `db01a5b` + W6.3 `c2182d72` (inclui W6.1+W6.2) + W6.4 `7b972b04`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [x] README paths batem com a árvore real.
2. [x] mapa-skills instrui HTTP e contagem coerente com 31 skills (ou documenta subset).
3. [x] Scripts internos marcados; sem /var/folders hardcoded.
4. [x] campaign-card usa weeklyPanels quando existirem.
5. [x] Código morto app-shell/campaigns-list removido ou arquivado explicitamente.
6. [x] vercel.json removido ou com disclaimer; 9.6 não implementa hosting.
7. [x] Espelho .agents = .claude verificado.
8. [x] finalizeRejection/parseArgs pontuais corrigidos se ainda válidos.

## Tasks

- [x] Doc pass.
- [x] Hygiene scripts.
- [x] UI polish campaigns.
- [x] CLI fixes.
- [x] Mirror check.

## Dev Notes

7.2 parcial: só higiene de espelho, não '4 cópias'. 4.9 não entra.

### Fora de escopo

- ADR Meta 4.9.
- Hosting production.
- Cosmético catálogo 2.10 big-bang (deferido; não bloqueante).

### Rollback

Reverter docs/UI pontuais.

## Testes requeridos

- Smoke docs links. → `node scripts/smoke-docs-links.mjs` PASS
- campaign-card unit. → 4 tests PASS
- CLI unit se tocado. → parseArgs + skill-cli suite PASS (26 total com dashboard)

## Riscos

- Escopo largo — checklist no evidence, não big-bang sem lista.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `README.md`
- `mapa-skills.html`
- `scripts/**`
- `vercel.json`
- `apps/academia-lendaria-ads-studio/src/components/campaign-card.tsx`
- `apps/academia-lendaria-ads-studio/src/components/app-shell.tsx`
- `apps/academia-lendaria-ads-studio/server/**`
- `.claude/skills/**`
- `.agents/skills/**`
- `docs/stories/epic-23/**`

## Dev Agent Record

### Agent Model Used

Grok 4.5 (Mode 8, supervised, no subagents) — sinkra-full-cycle yolo.

### Debug Log References

- Fan-in merge: W6.3 `c2182d72` clean; W6.4 `7b972b04` conflict only in `EPIC-23-AUDIT-HARDENING.md` (combined Done nodes).
- `npm ci` em `apps/academia-lendaria-ads-studio` (Node 25 warn engine 22.x — não bloqueante).
- Tests: 3 files / 26 passed (campaign-card, skill-cli, dashboard).

### Completion Notes List

1. README raiz + app README: paths reais, HTTP mapa, CLI-first catalog, hosting disclaimer, sem vercel.
2. mapa-skills: banner file:// → HTTP; 31 skills.
3. scripts validate-mapa: INTERNAL + `tmpdir()`; smoke + mirror-check scripts.
4. campaign-card + dashboard: weeklyPanels honestos; unit tests.
5. app-shell + campaigns-list arquivados em `_archived/`.
6. vercel.json removido.
7. parseArgs: boolean `--approve` + wiring CLI; unit tests.
8. Apify DEPENDÊNCIAS em 4 skills + espelho .agents.
9. HBs preservados; AUTH-1 (local only).

### File List

| Path | Operação |
|---|---|
| `README.md` | MODIFY |
| `mapa-skills.html` | MODIFY |
| `scripts/validate-mapa-wiring.mjs` | MODIFY |
| `scripts/validate-mapa-preview.mjs` | MODIFY |
| `scripts/check-skills-mirror.mjs` | ADD |
| `scripts/smoke-docs-links.mjs` | ADD |
| `apps/academia-lendaria-ads-studio/vercel.json` | DELETE |
| `apps/academia-lendaria-ads-studio/README.md` | MODIFY |
| `apps/academia-lendaria-ads-studio/design-qa.md` | MODIFY |
| `apps/academia-lendaria-ads-studio/package.json` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/components/campaign-card.tsx` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/components/campaign-card.test.tsx` | ADD |
| `apps/academia-lendaria-ads-studio/src/components/dashboard.tsx` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/components/_archived/app-shell.tsx` | MOVE |
| `apps/academia-lendaria-ads-studio/src/components/_archived/campaigns-list.tsx` | MOVE |
| `apps/academia-lendaria-ads-studio/src/components/_archived/README.md` | ADD |
| `apps/academia-lendaria-ads-studio/server/skill-cli.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/server/skill-cli.test.ts` | MODIFY |
| `.claude/skills/{espiao-do-concorrente,trend-hunting,conteudo-funil,criativos-funil}/SKILL.md` | MODIFY |
| `.agents/skills/{espiao-do-concorrente,trend-hunting,conteudo-funil,criativos-funil}/SKILL.md` | MODIFY |
| `docs/stories/epic-23/STORY-23.W6.5-docs-scripts-vercel-cli-higiene.md` | MODIFY |
| `docs/stories/epic-23/evidence/23.W6.5-hygiene-checklist.md` | ADD |

## QA Results

```yaml
qa_results:
  story_id: "23.W6.5"
  verdict: PASS
  score: 94
  findings: []
  all_acs_verified: true
  reviewed_by: "@po"
  reviewed_at: "2026-07-20T05:10:00Z"
  gate_file: "docs/qa/gates/23.W6.5-docs-scripts-vercel-cli-higiene.yml"
  notes: "8/8 ACs PASS; smoke+mirror+26 unit tests PASS; HBs intact; AUTH-1"
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W6.5"
  verdict: PASS
  score: 94
  findings: []
  all_acs_verified: true
  dev_agent_record_complete: true
  reviewed_by: "@po"
  reviewed_at: "2026-07-20T05:10:00Z"
  tools_executed:
    - "node scripts/smoke-docs-links.mjs"
    - "node scripts/check-skills-mirror.mjs"
    - "npm test -- campaign-card/skill-cli/dashboard (26 PASS)"
    - "git diff --check (advisory: trailing ws preexistente fan-in)"
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-20 | @po (Grok) | Validated for Wave W6 — Draft→Ready (10/10); base `db01a5b`; AUTH-1; no launch. |
| 2026-07-20 | @po (Grok) | PO validate GO — fan-in W6.3+W6.4; HBs OPEN; AUTH-1. |
| 2026-07-20 | @dev (Grok) | Implement hygiene ACs 1–8; tests 26 PASS; status Ready→InProgress. |
| 2026-07-20 | @po (Grok) | QG PASS 94 — 8/8 ACs; smoke+mirror+26 unit; HBs OPEN; AUTH-1. |
| 2026-07-20 | @po (Grok) | Close Done local — deploy skipped; HBs OPEN; AUTH-1; sdc-complete. |
