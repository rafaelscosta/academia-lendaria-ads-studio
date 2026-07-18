---
status: Ready
story_id: "23.W1.2"
title: "Recognition compartilhado por artifactGlobs"
epic: 23
wave: "W1"
master_plan_ref: "AH-02"
master_phase: "AUDIT-HARDENING"
effort: "8h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W1.1"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/server/project-intake.ts"
  - "apps/academia-lendaria-ads-studio/server/project-status/**"
  - "apps/academia-lendaria-ads-studio/src/lib/readiness.ts"
  - "apps/academia-lendaria-ads-studio/shared/**"
  - "docs/stories/epic-23/**"
audit_findings: ["2.1", "2.2", "2.7"]
post_pilot: false
---

# STORY-23.W1.2 — Recognition compartilhado por artifactGlobs

> **Status:** Ready
> **Estimated effort:** 8h
> **Depends on:** 23.W1.1
> **Master plan:** AH-02 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 2.1, 2.2, 2.7

## Executor Assignment

```yaml
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Ready |
| **Effort** | 8h |
| **Executor** | @dev |
| **Quality Gate** | @qa |
| **depends_on** | 23.W1.1 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-02 |
| **Wave** | W1 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Substituir deriveArtifactType baseado no nome completo por matching de path contra artifactGlobs, com implementação única compartilhada cliente/servidor; reportar desconhecidos em vez de descartar em silêncio.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [ ] Arquivos reais offerbook-*.md, DESIGN.md, emails/trilhas.md (após globs) resolvem para artifactType canônico via globs.
2. [ ] Implementação única em shared/ (ou equivalente) usada por intake, status e readiness do cliente.
3. [ ] Artefatos sem match são reportados (log/lista unknown) — intake não some em silêncio; público sem glob não derruba índice inteiro sem diagnóstico.
4. [ ] Testes unitários cobrem casos do relatório (offerbook slug, DESIGN casing, single-word).
5. [ ] Nenhuma skill SKILL.md alterada nesta story (só código de recognition).

## Tasks

- [ ] Implementar matchPathToArtifactType(globs, path) isomórfico.
- [ ] Trocar deriveArtifactType e readiness.ts para a função compartilhada.
- [ ] Ajustar project-status service para unknown diagnostics.
- [ ] Testes com fixtures de path reais.

## Dev Notes

Depende de pin estável (W1.1) se tocar rules. Complementa W1.3/W1.4 para fechar o sintoma 'não traqueia'.

### Fora de escopo

- Corrigir globs (W1.3/W1.4).
- UI de confirmação em lote (W4.1).

### Rollback

Restaurar deriveArtifactType anterior; reverter shared match.

## Testes requeridos

- Unit: path→type matrix.
- Regression: intake index não descarta offerbook-* quando glob existir.

## Riscos

- Globs ainda desalinhados (W1.3) limitam PASS ponta a ponta — documentar dependência.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/server/project-intake.ts`
- `apps/academia-lendaria-ads-studio/server/project-status/**`
- `apps/academia-lendaria-ads-studio/src/lib/readiness.ts`
- `apps/academia-lendaria-ads-studio/shared/**`
- `docs/stories/epic-23/**`

## Dev Agent Record

### Agent Model Used

_Pendente — preencher na execução._

### Debug Log References

_Pendente._

### Completion Notes List

_Pendente._

### File List

_Pendente — listar arquivos realmente tocados._

## QA Results

```yaml
qa_results:
  story_id: "23.W1.2"
  verdict: PENDING
  score: null
  findings: []
  all_acs_verified: false
  reviewed_by: "@qa"
  reviewed_at: null
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W1.2"
  verdict: PENDING
  score: null
  findings: []
  all_acs_verified: false
  dev_agent_record_complete: false
  reviewed_by: "@qa"
  reviewed_at: null
  tools_executed: []
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Ready. |
