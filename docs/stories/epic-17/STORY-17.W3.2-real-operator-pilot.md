---
status: InProgress
pilot_readiness: PREPARING_AUTOMATABLE_PACKAGE
story_id: "17.W3.2"
title: "Piloto com operador real sem assistência"
epic: 17
wave: "W3"
parent_epic: "docs/stories/epic-17/EPIC-17-STUDENT-OPERATIONAL-JOURNEY.md"
effort: 8h
deploy_type: none
appetite: 1d
hill_phase: building
confidence_level: high-risk
involves_ui: true
task_mode: VALIDAR
cli: codex
executor: "@qa"
quality_gate: "@po"
model: "sonnet"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
accountable: "Rafael Costa"
depends_on: ["17.W3.1"]
consumes_artifacts_of: ["17.W3.1"]
entity_input:
  entity_type: "IntegratedStudentJourney"
  description: "Jornada sintética desktop/mobile e recovery aprovada pelo QG2 da W3.1, ainda sem sessão humana."
  status_expected: "integrated-e2e-done"
entity_output:
  entity_type: "OperatorPilotPackage"
  description: "Pacote validado e sanitizado, pronto para receber consentimento, observação real e decisão humana do PO."
  status_expected: "ready-for-human-pilot"
artifact_contract:
  schema_version: "operator-pilot-package-v1"
  primary_artifact: "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/operator-pilot.json"
  evidence_document: "docs/stories/epic-17/evidence/STORY-17.W3.2.md"
  test_manifest: "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/evidence-manifest.json"
  required_signoffs: ["operator-consent", "@qa", "@po"]
file_scope: exclusive
touched_paths:
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/README.md"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/operator-pilot.schema.json"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/operator-pilot.json"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/po-decision.schema.json"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/po-decision.json"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/session-runbook.md"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/observer-checklist.md"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/consent-script.md"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/validate-operator-pilot.mjs"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/validate-operator-pilot.test.mjs"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/evidence-manifest.json"
  - "docs/stories/epic-17/STORY-17.W3.2-real-operator-pilot.md"
  - "docs/stories/epic-17/evidence/STORY-17.W3.2.md"
  - "docs/stories/epic-17/EPIC-17-EVIDENCE.md"
affected_paths:
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/README.md"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/operator-pilot.schema.json"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/operator-pilot.json"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/po-decision.schema.json"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/po-decision.json"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/session-runbook.md"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/observer-checklist.md"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/consent-script.md"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/validate-operator-pilot.mjs"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/validate-operator-pilot.test.mjs"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/evidence-manifest.json"
  - "docs/stories/epic-17/STORY-17.W3.2-real-operator-pilot.md"
  - "docs/stories/epic-17/evidence/STORY-17.W3.2.md"
  - "docs/stories/epic-17/EPIC-17-EVIDENCE.md"
---

# STORY-17.W3.2 - Piloto com operador real sem assistência

## Story

**Como** Product Owner responsável pelo go/no-go da jornada do aluno
**Quero** um pacote fail-closed para uma sessão real sem assistência
**Para** observar o core flow sem transformar automação, inferência ou ajuda de
desenvolvimento em evidência humana.

## Acceptance Criteria

1. Schemas Draft 2020-12 distinguem `pending` de `completed` e impedem que o
   pacote pendente contenha participante, consentimento, sessão, horários,
   tempos, achados, pedidos de ajuda, resultado ou decisão humana fabricados.
2. Runbook percorre o core flow aprovado na W3.1 em desktop e mobile usando
   somente material entregue; o observador não instrui, não corrige e registra
   literalmente qualquer ajuda antes de encerrar a validade da tentativa.
3. Checklist e script de consentimento separam recrutamento, consentimento,
   observação, sanitização e retirada; nenhuma PII, gravação ou dado real
   sensível é obrigatório no repositório.
4. Validador Node puro confirma schemas, links locais, hashes do manifesto e
   invariantes de estado; falha para campo humano em `pending`, PII/segredo/path
   absoluto, consentimento inválido, sessão incompleta ou decisão PO prematura.
5. Manifesto referencia todos os materiais do pacote por path relativo e
   SHA-256, sem se auto-hashar, e ancora a preparação no baseline integrado e na
   evidência W3.1 aprovada.
6. Testes automatizados cobrem REDs positivos e negativos; regressões
   proporcionais repetem W3.1 desktop/mobile/recovery, W2, Vitest, typecheck,
   lint, builds, privacidade e File List.
7. A preparação termina em `READY_FOR_HUMAN_PILOT`, nunca `Done` ou `PASS`: os
   JSONs humanos continuam `pending`, com valores humanos ausentes ou nulos.
8. Somente uma sessão genuína com consentimento pode preencher a observação;
   somente o PO humano pode registrar `go`, `conditional-go` ou `no-go`.

## Tasks

- [x] Confirmar baseline exato, dependência W3.1 e cobertura de PR aberta.
- [x] Rematerializar contrato, allowlist, REDs e fronteira humana antes do código.
- [ ] Congelar schemas, JSONs pending e manifesto de hashes.
- [ ] Preparar runbook, checklist do observador e script de consentimento.
- [ ] Implementar validador e testes fail-closed por TDD.
- [ ] Rodar pacote, privacidade, W3.1/W2 e gates completos.
- [ ] Registrar evidência, File List real e handoff `READY_FOR_HUMAN_PILOT`.
- [ ] Observar sessão humana consentida. **HUMAN-ONLY / não executar nesta wave.**
- [ ] Registrar decisão do PO. **HUMAN-ONLY / não executar nesta wave.**

## File List

- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/README.md`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/operator-pilot.schema.json`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/operator-pilot.json`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/po-decision.schema.json`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/po-decision.json`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/session-runbook.md`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/observer-checklist.md`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/consent-script.md`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/validate-operator-pilot.mjs`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/validate-operator-pilot.test.mjs`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/evidence-manifest.json`
- `docs/stories/epic-17/STORY-17.W3.2-real-operator-pilot.md`
- `docs/stories/epic-17/evidence/STORY-17.W3.2.md`
- `docs/stories/epic-17/EPIC-17-EVIDENCE.md`

`docs/stories/epic-17/epic-17-state.json` é reservado exclusivamente ao fan-in
após sessão humana e QG do PO; não pertence à allowlist do executor.

## Baseline e cobertura

- Integration target: `577a9432191773c80c37ea937a648ccc3d95baa2`.
- `17.W3.1`: `Done`, QG2 `PASS 97/100`, confiança `0.99`.
- PR aberta `#6`: CI/runtime hardening; nenhum dos 14 paths desta story.
- Branch isolada: `wave/17-w3/story-17.W3.2`.

## Executor Assignment

```yaml
executor: "@qa"
quality_gate: "@po"
quality_gate_tools:
  - "json-schema-draft-2020-12"
  - "node-test"
  - "sha256-manifest"
  - "playwright-chromium"
  - "privacy-scan"
  - "typecheck-lint-build"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
```

## REDs obrigatórios

- Estado `pending` com qualquer identidade, consentimento, tempo, finding,
  assistência, conclusão ou decisão preenchida.
- Estado `completed` sem consentimento explícito, core flow integral, tempos,
  assistance log, outcome e sanitização.
- Decisão diferente de `pending` sem sessão `completed`, decisor humano,
  racional e follow-ups compatíveis.
- Email, telefone, segredo, token, path absoluto, conteúdo privado ou gravação.
- Link ausente, path fora do pacote, hash divergente ou manifesto auto-referente.
- Material que permita ajuda ad hoc, publicação Meta ou conversão automática de
  falha em PASS.

## Validação

- Validador e testes Node diretos do pacote.
- W3.1 integrado em produção, desktop/mobile e recovery.
- Regressões W2.1/W2.2/W2.3.
- Vitest, typecheck, lint, build cliente/servidor e `git diff --check`.
- `scanEvidencePrivacy` nos JSONs, manifesto e diff integral.
- Comparação determinística entre File List e delta real da story.

## Stop Conditions

- Falta de operador-alvo, consentimento ou PO não autoriza preencher placeholders.
- Qualquer pedido para recrutar, contactar, identificar ou representar pessoa real.
- Sessão exigir dado real sensível, gravação, segredo ou acesso remoto não fornecido.
- Observador precisar orientar, corrigir ou intervir; registrar literalmente e
  encerrar a tentativa como não independente.
- Qualquer publicação/mutação Meta, `service_role` no cliente ou mudança de produção.
- Alteração fora dos 14 paths, especialmente epic state, fan-in, push, PR ou deploy.
- Gate automático vermelho, hash divergente ou finding de privacidade.

## QA Executor Record

### Preflight

- Baseline e dependência confirmados; worktree criada no SHA exato.
- Cobertura de PR reconsultada ao vivo; sem duplicação do pacote.
- Nenhum operador foi contactado e nenhum dado humano foi criado.

## QA Results

- Preparação automatizável: `IN_PROGRESS`.
- Sessão humana: `NOT_RUN`.
- Decisão PO: `NOT_RUN`.

## Change Log

- 2026-07-15: story rematerializada `Ready -> InProgress` antes dos artefatos,
  com allowlist exata de 14 paths, gates fail-closed e fronteira humana explícita.
