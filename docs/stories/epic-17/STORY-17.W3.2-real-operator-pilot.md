---
status: Done
pilot_readiness: READY_FOR_HUMAN_PILOT
pilot_readiness_gate: PASS
human_session: COMPLETED
pilot_outcome: NOT_COMPLETED
po_decision: NO_GO
story_id: "17.W3.2"
title: "Piloto com operador real sem assistência"
epic: 17
wave: "W3"
parent_epic: "docs/stories/epic-17/EPIC-17-STUDENT-OPERATIONAL-JOURNEY.md"
effort: 8h
deploy_type: none
appetite: 1d
hill_phase: reviewing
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
  description: "Sessão consentida concluída como not-completed e decisão humana no-go registrada com follow-ups."
  status_expected: "human-decision-recorded-no-go"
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
- [x] Congelar schemas, JSONs pending e manifesto de hashes.
- [x] Preparar runbook, checklist do observador e script de consentimento.
- [x] Implementar validador e testes fail-closed por TDD.
- [x] Rodar pacote, privacidade, W3.1/W2 e gates completos.
- [x] Registrar evidência, File List real e handoff `READY_FOR_HUMAN_PILOT`.
- [x] Observar sessão humana consentida; tentativa encerrada sem intervenção após blocker.
- [x] Registrar decisão humana `no-go` do PO com racional e follow-ups.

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

- Preparação automatizável: `READY_FOR_HUMAN_PILOT`.
- Sessão humana: `COMPLETED`; outcome `not-completed`.
- Decisão PO: `NO_GO`.

### Sessão humana consentida - blocker observado

- Participante e consentimento persistidos somente por referências opacas.
- Tentativa independente em desktop: criação do projeto concluída; Jornada bloqueada antes da execução da próxima skill.
- Pedido literal registrado: `Parece que temos um problema`.
- O observador não clicou, orientou ou corrigiu a tentativa; a medição terminou no pedido de ajuda.
- Resposta autenticada do status: `400 invalid-artifact-index`; a raiz física de artefatos exigida pelo contrato não existia para o projeto recém-criado.
- Mobile e as etapas restantes não foram executados após o blocker.
- Resultado canônico: `not-completed`; nunca `PASS`.

### Decisão humana do PO

- Decisão: `no-go`.
- Racional: projeto recém-criado não possui a raiz física exigida pela Jornada;
  o core flow fica bloqueado no passo 2.
- Follow-ups: criação atômica da raiz confinada, cobertura de integração para
  ArtifactIndex vazio e repetição integral do piloto em desktop/mobile.
- A conclusão da story registra a decisão; não aprova epic, go-live ou release.

### QG1 - FAIL

- Gate independente: `FAIL 85/100`, confiança `0.99`.
- Finding bloqueante: `scanTextPrivacy` reconhece somente alguns prefixos POSIX
  privados e não rejeita paths absolutos genéricos como `/etc` e `/tmp`, nem
  cobre de forma completa Windows drive e UNC.
- Risco: material sanitizado poderia carregar um path absoluto não enumerado e
  ainda receber `READY_FOR_HUMAN_PILOT`.
- Remediação autorizada: generalizar a detecção fail-closed dentro da allowlist,
  congelando REDs para POSIX, drive e UNC, com controles que preservam URLs
  válidas e textos comuns sem falso positivo.
- Estado durante a remediação: `InProgress`; sessão humana e PO continuam
  `NOT_RUN`.

### QG4 - Handoff após remediação

- Registro do finding antes do código: `1c7b0d0`.
- RED: `626be1d`; `29/35`, com exatamente seis falhas esperadas: UNC
  serializado em cada `.mjs`, três famílias de escape e escape malformado.
- GREEN: `ecf1865`; `35/35`, com toda a matriz semântica rejeitada.
- O decoder manual cobre contrabarra, barra, hexadecimal e Unicode sem executar
  conteúdo ou usar `eval`; escape malformado produz finding fail-closed.
- Comentários continuam inspecionados, regex literals continuam mascarados e
  valores de tokens independentes recebem delimitadores contra falso positivo.
- Controles preservados nos dois arquivos: regex legítima, URLs válidas e paths
  relativos continuam aceitos.
- Validador canônico: `READY_FOR_HUMAN_PILOT`, zero findings de privacidade,
  `humanSessionRun=false` e `poDecisionRun=false`.
- Solicitação ao QG4: revisar a matriz semântica e a fronteira humana. Este
  handoff não executa sessão humana nem antecipa decisão do PO.

### QG4 - PASS do pacote de readiness

- Gate independente: `PASS 99/100`, confiança `0.99`, zero findings bloqueantes.
- HEAD avaliado: `ca34fb5cbbee81435ce7c3fee33ec76adb1d307c`.
- Adversariais independentes cobriram paths absolutos em docs e ambos `.mjs`,
  UNC semântico serializado, drive, POSIX, escapes simples/hex/Unicode e escape
  inválido; regex, URLs, paths relativos e texto comum permaneceram aceitos.
- Este PASS aprova somente `READY_FOR_HUMAN_PILOT`; sessão humana, decisão PO,
  `Done`, go-live e release continuam `NOT_RUN`/não autorizados.

### QG2 - Handoff após remediação

- Registro do finding antes do código: `2938b16`.
- RED: `5646a07`; `20/24`, com exatamente quatro falhas esperadas para POSIX
  `/etc`, POSIX `/tmp`, Windows drive e UNC.
- GREEN: `cb2a054`; `24/24`, com os quatro paths absolutos rejeitados.
- Controles negativos preservados: URL HTTPS, URL HTTP local, paths relativos e
  texto comum `desktop/mobile` continuam aceitos sem falso positivo.
- Validador canônico: `READY_FOR_HUMAN_PILOT`, zero findings de privacidade,
  `humanSessionRun=false` e `poDecisionRun=false`.
- Solicitação ao QG2: revisar a matriz verde e a fronteira humana. Este handoff
  não executa a sessão humana nem antecipa a decisão do PO.

### QG2 - FAIL

- Gate independente: `FAIL 87/100`, confiança `0.99`.
- Finding bloqueante: o scrubber de regex literals aplicado a arquivos `.mjs`
  pode remover também conteúdo literal com paths POSIX e permitir bypass do
  privacy gate nos próprios arquivos executáveis escaneados.
- Risco: strings contendo paths sob raízes POSIX de sistema ou temporárias no
  validador ou em seus testes podem desaparecer antes da inspeção e ainda
  receber readiness verde.
- Remediação autorizada: congelar REDs nos dois `.mjs` escaneados e substituir
  o scrubber amplo por análise lexical consciente de strings, comentários e
  regex literals, preservando regex legítima, URLs e paths relativos.
- Estado durante a remediação: `InProgress`; sessão humana e PO continuam
  `NOT_RUN`.

### QG3 - Handoff após remediação

- Registro do finding antes do código: `c15f5af`.
- RED: `be76515`; `26/28`, com exatamente dois bypasses reproduzidos, um em
  cada arquivo `.mjs` escaneado.
- GREEN: `0c83a5e`; `28/28`, com ambos os conteúdos literais rejeitados.
- O privacy gate agora faz análise lexical: inspeciona strings e comentários,
  mascara somente regex literals reconhecidos pelo contexto sintático e não
  exclui nenhum `.mjs` do scan.
- Controles preservados nos dois arquivos: regex legítima, URL válida e path
  relativo continuam aceitos sem falso positivo.
- Validador canônico: `READY_FOR_HUMAN_PILOT`, zero findings de privacidade,
  `humanSessionRun=false` e `poDecisionRun=false`.
- Solicitação ao QG3: revisar a matriz adversarial e a fronteira humana. Este
  handoff não executa sessão humana nem antecipa decisão do PO.

### QG3 - FAIL

- Gate independente: `FAIL 89/100`, confiança `0.99`.
- Finding bloqueante: o lexer copia o texto-fonte das strings, mas não emite o
  valor semântico após decodificar escapes JavaScript. Um UNC serializado pode
  manter barras duplicadas no source e escapar da detecção do valor real.
- Risco: conteúdos absolutos codificados com escapes de barra, hexadecimal ou
  Unicode podem receber readiness verde; escape inválido não falha fechado.
- Remediação autorizada: congelar UNC serializado em cada `.mjs`, cobrir escapes
  de contrabarra, barra, hexadecimal e Unicode, e rejeitar escape inválido sem
  executar código ou usar `eval`.
- Estado durante a remediação: `InProgress`; sessão humana e PO continuam
  `NOT_RUN`.

### TDD e pacote

- Materialização: `54b72cc`, antes de qualquer artefato do pacote.
- RED: `bae2716`; módulo do validador ausente, `0/1` arquivo de teste.
- GREEN: `bd19dc4`; `16/16` invariantes, zero falhas.
- Validador canônico: `READY_FOR_HUMAN_PILOT`, `humanSessionRun=false`,
  `poDecisionRun=false`, dez materiais e uma source anchor com SHA-256 válido.
- `operator-pilot.json`: participante, consentimento, sessão, steps, findings e
  outcome permanecem `null`.
- `po-decision.json`: sessão, decisor, decisão, racional, follow-ups e horário
  permanecem `null`.

### Gates automáticos

| Gate | Resultado |
|---|---|
| validador do pacote | `READY_FOR_HUMAN_PILOT` |
| testes do validador | PASS; 35/35 |
| `npm run test:e2e` | PASS; legado + W3.1 desktop/mobile/recovery |
| W2.1 human review | PASS; desktop/mobile, zero runtime errors |
| W2.2 recovery | PASS; 6 assertions |
| W2.3 acessibilidade | PASS; 7/7 |
| `npm test` | PASS; 89 arquivos + 2 ignorados, 797 testes + 5 ignorados |
| `npm run typecheck` | PASS |
| `npm run lint` | PASS; zero erros, um warning preexistente |
| `npm run build` / `npm run build:server` | PASS / PASS |
| privacy gate nos JSONs/manifesto | PASS; 3 arquivos, zero findings |
| privacy gate no diff integral | PASS; zero findings |

### Inputs humanos ainda necessários

Nenhum para encerrar esta tentativa. Um novo consentimento e uma nova sessão
serão necessários somente depois da remediação.

### Stop point

A sessão, sua observação sanitizada e a decisão `no-go` do PO foram concluídas.
Não houve fan-in, push, PR, deploy ou correção funcional nesta wave.

## Change Log

- 2026-07-15: story rematerializada `Ready -> InProgress` antes dos artefatos,
  com allowlist exata de 14 paths, gates fail-closed e fronteira humana explícita.
- 2026-07-15: preparação automatizável concluída `InProgress -> InReview` como
  `READY_FOR_HUMAN_PILOT`; sessão e decisão PO permanecem `NOT_RUN`.
- 2026-07-15: QG1 registrou `FAIL 85/100`, confiança `0.99`; story retornou a
  `InProgress` antes do RED para generalizar o privacy gate de paths absolutos.
- 2026-07-15: remediação concluiu RED `20/24` e GREEN `24/24`; story retornou a
  `InReview` como `READY_FOR_HUMAN_PILOT` para QG2, sem sessão humana ou decisão PO.
- 2026-07-15: QG2 registrou `FAIL 87/100`, confiança `0.99`; story retornou a
  `InProgress` antes do RED para eliminar bypass lexical nos arquivos `.mjs`.
- 2026-07-15: remediação concluiu RED `26/28` e GREEN `28/28`; story retornou a
  `InReview` como `READY_FOR_HUMAN_PILOT` para QG3, sem sessão humana ou decisão PO.
- 2026-07-15: QG3 registrou `FAIL 89/100`, confiança `0.99`; story retornou a
  `InProgress` antes do RED para decodificar strings JavaScript semanticamente.
- 2026-07-15: remediação concluiu RED `29/35` e GREEN `35/35`; story retornou a
  `InReview` como `READY_FOR_HUMAN_PILOT` para QG4, sem sessão humana ou decisão PO.
- 2026-07-15: QG4 independente aprovou o pacote de readiness com `PASS 99/100`,
  confiança `0.99` e zero findings; story permanece `InReview` aguardando os
  gates humanos reais.
- 2026-07-15: sessão consentida observada sem intervenção; blocker de raiz física
  ausente encerrou o core flow no passo 2. Outcome `not-completed`; PO pendente.
- 2026-07-15: PO registrou `no-go` com três follow-ups; story concluída como
  evidência humana, sem aprovar a epic ou autorizar release.
