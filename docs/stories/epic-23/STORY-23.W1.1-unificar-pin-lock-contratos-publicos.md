---
status: Done
story_id: "23.W1.1"
title: "Unificar pin/lock de contratos públicos da jornada"
epic: 23
wave: "W1"
master_plan_ref: "AH-01"
master_phase: "AUDIT-HARDENING"
effort: "6h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: []
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "scripts/generate-skill-catalog.mjs"
  - "apps/academia-lendaria-ads-studio/server/project-status/**"
  - "apps/academia-lendaria-ads-studio/src/lib/project-status.ts"
  - "apps/academia-lendaria-ads-studio/shared/**"
  - "data/**"
  - "docs/stories/epic-23/**"
audit_findings: ["7.1"]
post_pilot: false
hill_phase: done
---

# STORY-23.W1.1 — Unificar pin/lock de contratos públicos da jornada

> **Status:** Done
> **Estimated effort:** 6h
> **Depends on:** none
> **Master plan:** AH-01 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 7.1

## Executor Assignment

```yaml
executor: "@dev"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Done |
| **Effort** | 6h |
| **Executor** | @dev |
| **Quality Gate** | @architect |
| **depends_on** | none |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-01 |
| **Wave** | W1 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Eliminar os três literais de hash pinados independentemente (gerador, servidor, cliente) e emitir um único módulo/lock importável, com comando de re-pin atômico.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [x] Existe uma única fonte de verdade para publicRelease/catalogSha256/rulesSha256 consumida por gerador, servidor e cliente (sem literais triplicados).
2. [x] Comando documentado (ex.: contracts:release / generate-skill-catalog) re-pina atomicamente; falha se catálogo/rules divergirem do lock.
3. [x] Teste ou smoke prova que divergência intencional falha o build; pin coerente passa.
4. [x] Nenhuma mudança de regra de negócio de readiness além do mecanismo de pin.
5. [x] File List real e evidência em docs/stories/epic-23/evidence/.

## Tasks

- [x] Mapear os 3 pontos PINNED/PUBLIC_* no HEAD e extrair contrato único gerado.
- [x] Fazer servidor e cliente importarem o módulo gerado (ou shared).
- [x] Documentar fluxo de release de contratos no README/AGENTS ou docs/stories/epic-23.
- [x] Adicionar/ajustar teste de mismatch e rodar typecheck/testes locais afetados.

## Dev Notes

Alavancagem máxima (triagem 7.1). Pré-requisito prático de 23.W1.2–W1.5. Não alterar globs/skills nesta story.

### Fora de escopo

- Alinhar globs de skills (W1.3/W1.4).
- Fail-soft da UI (W1.5).

### Rollback

Reverter módulo único e restaurar literais pinados anteriores do commit pré-story; revalidar snapshot journey.

## Testes requeridos

- Unit/contract: pin mismatch fails; pin match accepts snapshot mínimo.
- typecheck nos packages tocados.

## Riscos

- Quebrar jornada se pin divergir durante a migração.
- Caminhos de import client/server distintos.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `scripts/generate-skill-catalog.mjs`
- `apps/academia-lendaria-ads-studio/server/project-status/**`
- `apps/academia-lendaria-ads-studio/src/lib/project-status.ts`
- `apps/academia-lendaria-ads-studio/shared/**`
- `data/**`
- `docs/stories/epic-23/**`

## Dev Agent Record

### Agent Model Used

Grok 4.5 (supervised Sinkra wave W1 · story-23.W1.1)

### Debug Log References

- Branch: `wave/23-1/story-23.W1.1` (formato válido wave/23-1/story-23.W1.N)
- Triple pin mapeado: `generate-skill-catalog.mjs` + `server/project-status/status.ts` + `src/lib/project-status.ts`
- typecheck: `npm run typecheck` exit 0 (após `npm ci` no worktree)
- vitest: 29/29 pass (shared contract + client/server project-status)
- node:test: 2/2 pass (match + intentional mismatch fail-closed)

### Completion Notes List

1. Criado SOT `data/contracts/public-skill-contract.lock.json` (schema `public-skill-contract-lock-v1`).
2. Gerador lê o lock; `--repin` / `CONTRACTS_REPIN=1` reescreve lock atomicamente e regenera módulos.
3. Emite `shared/public-skill-contract.ts` (servidor) e `publicSkillContract` em `skill-catalog.ts` (cliente).
4. Servidor importa `PUBLIC_PROJECT_JOURNEY_CONTRACT` do shared; cliente usa `publicSkillContract` (sem literal `PINNED`).
5. Documentação em README + `docs/stories/epic-23/evidence/23.W1.1-public-contract-lock.md`.
6. Script npm `contracts:release` adicionado.

### File List

| Path | Operação |
|---|---|
| `data/contracts/public-skill-contract.lock.json` | ADD |
| `scripts/generate-skill-catalog.mjs` | MODIFY |
| `scripts/generate-skill-catalog.contract-lock.test.mjs` | ADD |
| `apps/academia-lendaria-ads-studio/shared/public-skill-contract.ts` | ADD (generated) |
| `apps/academia-lendaria-ads-studio/shared/public-skill-contract.test.ts` | ADD |
| `apps/academia-lendaria-ads-studio/server/project-status/status.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/lib/project-status.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/lib/project-status.test.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/package.json` | MODIFY |
| `README.md` | MODIFY |
| `docs/stories/epic-23/evidence/23.W1.1-public-contract-lock.md` | ADD |
| `docs/stories/epic-23/STORY-23.W1.1-unificar-pin-lock-contratos-publicos.md` | MODIFY |
| `docs/stories/epic-23/epic-23-state.json` | MODIFY (nó 23.W1.1 only) |

## QA Results

```yaml
qa_results:
  story_id: "23.W1.1"
  verdict: PASS
  score: 92
  findings: []
  all_acs_verified: true
  reviewed_by: "@architect"
  reviewed_at: "2026-07-18T06:49:00Z"
  gate_file: "docs/qa/gates/23.W1.1-unificar-pin-lock-contratos-publicos.yml"
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W1.1"
  verdict: PASS
  score: 92
  findings: []
  all_acs_verified: true
  dev_agent_record_complete: true
  reviewed_by: "@architect"
  reviewed_at: "2026-07-18T06:49:00Z"
  tools_executed:
    - "npm run typecheck (exit 0)"
    - "vitest project-status + public-skill-contract (29/29)"
    - "node --test generate-skill-catalog.contract-lock.test.mjs (2/2)"
  gate_file: "docs/qa/gates/23.W1.1-unificar-pin-lock-contratos-publicos.yml"
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Ready. |
| 2026-07-18 | @dev (Grok 4.5) | Implementação pin/lock único; testes match/mismatch; typecheck PASS; status InProgress. |
| 2026-07-18 | @architect (Grok 4.5 QG) | Quality gate PASS (92); ACs 1–5 verificados; gate file escrito. |
| 2026-07-18 | @po (Grok 4.5 close) | Close: status Done, hill_phase done; deploy_type none (CHK-8 SKIP); CHK-13 deliverables on disk. |
