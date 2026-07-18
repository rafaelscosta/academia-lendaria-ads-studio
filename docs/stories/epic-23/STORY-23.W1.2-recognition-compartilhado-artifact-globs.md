---
status: Done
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
hill_phase: done
---

# STORY-23.W1.2 — Recognition compartilhado por artifactGlobs

> **Status:** Done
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
| **Status** | Done |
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

1. [x] Arquivos reais offerbook-*.md, DESIGN.md, emails/trilhas.md (após globs) resolvem para artifactType canônico via globs.
2. [x] Implementação única em shared/ (ou equivalente) usada por intake, status e readiness do cliente.
3. [x] Artefatos sem match são reportados (log/lista unknown) — intake não some em silêncio; público sem glob não derruba índice inteiro sem diagnóstico.
4. [x] Testes unitários cobrem casos do relatório (offerbook slug, DESIGN casing, single-word).
5. [x] Nenhuma skill SKILL.md alterada nesta story (só código de recognition).

## Tasks

- [x] Implementar matchPathToArtifactType(globs, path) isomórfico.
- [x] Trocar deriveArtifactType e readiness.ts para a função compartilhada.
- [x] Ajustar project-status service para unknown diagnostics.
- [x] Testes com fixtures de path reais.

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
- Match com fixture `offerbook-*.md` prova o mechanism; release pública ainda tem `offerbook.md` exact até W1.3.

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

Grok 4.5 (supervised Sinkra wave W1 · story 23.W1.2)

### Debug Log References

- Base: `git merge --ff-only f21de43` (23.W1.1) — clean worktree, FF OK.
- `npm ci` em `apps/academia-lendaria-ads-studio` (sem `npm install`; package.json/lock preservados).
- Vitest recognition suite: 58/58 PASS.
- project-status + contract: 19/19 PASS.
- `npm run typecheck`: exit 0.

### Completion Notes List

1. Shared `matchPathToArtifactType` / `matchesArtifactGlob` em `shared/artifact-glob-match.ts` (isomórfico).
2. Intake deixa de inventar camelCase; unmatched → `unknown` + `unknownArtifacts[]`.
3. project-status re-reconhece path via globs e reporta `unknownArtifacts` sem derrubar o índice para metadata non-public.
4. readiness.ts reexporta o matcher e expõe `deriveArtifactTypeFromPath` / `publicArtifactGlobs`.
5. `runtime-adapters` passa `repoRoot` ao intake para carregar artifactGlobs da release pública.
6. Zero alteração de SKILL.md.

### File List

| Path | Operação |
|---|---|
| `apps/academia-lendaria-ads-studio/shared/artifact-glob-match.ts` | ADD |
| `apps/academia-lendaria-ads-studio/shared/artifact-glob-match.test.ts` | ADD |
| `apps/academia-lendaria-ads-studio/server/project-intake.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/server/project-intake.test.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/server/project-status/status.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/server/project-status/service.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/server/project-status/service.test.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/lib/readiness.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/server/composition/runtime-adapters.ts` | MODIFY |
| `docs/stories/epic-23/STORY-23.W1.2-recognition-compartilhado-artifact-globs.md` | MODIFY |
| `docs/stories/epic-23/evidence/23.W1.2-shared-artifact-recognition.md` | ADD |
| `docs/qa/gates/23.W1.2-recognition-compartilhado-artifact-globs.yml` | ADD |
| `docs/stories/epic-23/epic-23-state.json` | MODIFY (nó 23.W1.2 only) |

## QA Results

```yaml
qa_results:
  story_id: "23.W1.2"
  verdict: PASS
  score: 93
  findings: []
  concerns:
    - "runtime-adapters wiring fora da lista formal touched_paths; limitado a repoRoot do intake"
    - "globs públicos ainda exact offerbook.md até W1.3; mechanism coberto com fixture offerbook-*.md"
  all_acs_verified: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-18T07:26:13Z"
  gate_file: "docs/qa/gates/23.W1.2-recognition-compartilhado-artifact-globs.yml"
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W1.2"
  verdict: PASS
  score: 93
  findings: []
  all_acs_verified: true
  dev_agent_record_complete: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-18T07:26:13Z"
  tools_executed:
    - "npm ci (exit 0)"
    - "vitest recognition suite 58/58"
    - "vitest project-status+contract 19/19"
    - "npm run typecheck (exit 0)"
  status_after_review: Done
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Ready. |
| 2026-07-18 | @po (Grok supervised) | validate GO — depends_on 23.W1.1 merged ff-only; status InProgress. |
| 2026-07-18 | @dev (Grok supervised) | Shared artifact-glob-match; intake/status/readiness wired; tests+typecheck green. |
| 2026-07-18 | @qa (Grok supervised) | QG PASS (score 93); gate file + evidence; status permanece InProgress até close. |
| 2026-07-18 | @po (Grok supervised) | close — status Done, hill_phase done, QG PASS, ACKs. |
