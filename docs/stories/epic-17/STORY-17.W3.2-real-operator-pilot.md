---
status: Draft
story_id: "17.W3.2"
title: "Piloto com operador real sem assistência"
epic: 17
wave: "W3"
task_mode: VALIDAR
cli: codex
executor: "@qa"
quality_gate: "@po"
depends_on: ["17.W3.1"]
file_scope: exclusive
touched_paths:
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/**"
  - "docs/stories/epic-17/EPIC-17-EVIDENCE.md"
  - "docs/stories/epic-17/epic-17-state.json"
---

# STORY-17.W3.2 - Piloto com operador real sem assistência

## Objetivo

Validar que um operador-alvo conclui a jornada sem instruções ad hoc ou intervenção de desenvolvimento.

## Acceptance Criteria

1. Perfil do operador, ambiente e roteiro são registrados sem PII desnecessária.
2. Operador conclui o core flow usando somente material suportado.
3. Bloqueios, tempo por etapa e pedidos de ajuda são registrados literalmente.
4. Falha não é convertida em PASS por assistência durante a sessão.
5. PO decide go, conditional-go ou no-go com follow-ups explícitos.

## Tasks

- [ ] Confirmar baseline e cobertura de PR.
- [ ] Congelar contratos, fixtures e testes.
- [ ] Implementar dentro da File List aprovada.
- [ ] Rodar testes incrementais e registrar evidência sanitizada.
- [ ] Atualizar checkboxes, File List real e epic state.

## File List proposta

- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/**`
- `docs/stories/epic-17/EPIC-17-EVIDENCE.md`
- `docs/stories/epic-17/epic-17-state.json`

## Validação

- Sessão observada com consentimento.
- Checklist de sucesso e assistência.
- Decisão PO registrada.

## Stop Conditions

- Não houver operador-alvo disponível.
- Sessão exigir dado real sensível sem base/consentimento.

