---
status: Ready
story_id: "23.W2.5"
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

> **Status:** Ready
> **Estimated effort:** 3h
> **Depends on:** none
> **Master plan:** AH-10 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 9.1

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
| **Status** | Ready |
| **Effort** | 3h |
| **Executor** | @devops |
| **Quality Gate** | @qa |
| **depends_on** | none |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-10 |
| **Wave** | W2 |
| **file_scope** | shared |
| **human_gate** | True |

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

1. [ ] Scan/documentação confirma: nenhum APIFY_API_TOKEN real versionado no HEAD.
2. [ ] Guard (gitleaks/script de pack) falha se .env com segredo entrar no artefato de distribuição.
3. [ ] HB-APIFY-TOKEN-ROTATION registrado OPEN até Pedro/dono confirmar rotação; agente NÃO marca Done da rotação.
4. [ ] Instruções de regenerar token no guia do aluno/.env.example sem valor real.

## Tasks

- [ ] Verificar tree e git history pointers.
- [ ] Adicionar/ajustar guard de pack se faltar.
- [ ] Abrir handoff humano em evidence.

## Dev Notes

9.1 RESOLVIDO na árvore; story é guard + gate humano. Não commitar tokens.

### Fora de escopo

- Rotacionar token de fato sem Pedro.
- Publicar npm.

### Rollback

Remover guard se quebrar pack legítimo de fixtures sintéticas.

## Testes requeridos

- Script guard com fixture de .env fake falha o pack.

## Riscos

- Falso senso de segurança se ZIP antigo circular — handoff humano obrigatório.

## Human Gate

**HB-APIFY-TOKEN-ROTATION** OPEN → Pedro Valério / dono da conta Apify deve rotacionar token histórico e invalidar ZIPs. Agente não inventa consentimento nem marca rotação como feita.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `.gitignore`
- `.gitleaks.toml`
- `scripts/**`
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
  story_id: "23.W2.5"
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
  story_id: "23.W2.5"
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
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-18 | @po (Grok) | PO validate GO pós-W1 (HEAD f08db3f); promove Draft → Ready para wave W2. |
