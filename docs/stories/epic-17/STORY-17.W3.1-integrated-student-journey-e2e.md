---
status: Done
story_id: "17.W3.1"
title: "E2E integrado da jornada do aluno"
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
quality_gate: "@architect"
model: "sonnet"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
accountable: "Rafael Costa"
depends_on: ["17.W2.2", "17.W2.3", "18.W3.1"]
consumes_artifacts_of: ["17.W2.1", "17.W2.2", "17.W2.3", "18.W1.2", "18.W2.2", "18.W3.1"]
entity_input:
  entity_type: "IntegratedStudentJourney"
  description: "Briefing, jornada, revisão, recovery, campanha e semana aprovados separadamente, ainda sem uma prova única reproduzível."
  status_expected: "component-gates-passed"
entity_output:
  entity_type: "IntegratedStudentJourney"
  description: "Jornada sintética comprovada em build de produção, desktop/mobile, com decisão humana e recovery autoritativo."
  status_expected: "integrated-e2e-reviewed"
artifact_contract:
  schema_version: "artifact-contract-v1"
  primary_artifact: "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/integrated-student-journey.json"
  evidence_document: "docs/stories/epic-17/evidence/STORY-17.W3.1.md"
  test_manifest: "apps/academia-lendaria-ads-studio/e2e/epic-17-student-journey.spec.ts"
  required_signoffs: ["@qa", "@architect"]
file_scope: exclusive
touched_paths:
  - "apps/academia-lendaria-ads-studio/e2e/epic-17-student-journey.spec.ts"
  - "apps/academia-lendaria-ads-studio/e2e/story-8-w3-2.mjs"
  - "apps/academia-lendaria-ads-studio/e2e/run-standard-e2e.mjs"
  - "apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w3/index.html"
  - "apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w3/main.tsx"
  - "apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w3/vite.config.mjs"
  - "apps/academia-lendaria-ads-studio/package.json"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/integrated-student-journey.json"
  - "docs/stories/epic-17/STORY-17.W3.1-integrated-student-journey-e2e.md"
  - "docs/stories/epic-17/evidence/STORY-17.W3.1.md"
affected_paths:
  - "apps/academia-lendaria-ads-studio/e2e/epic-17-student-journey.spec.ts"
  - "apps/academia-lendaria-ads-studio/e2e/story-8-w3-2.mjs"
  - "apps/academia-lendaria-ads-studio/e2e/run-standard-e2e.mjs"
  - "apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w3/index.html"
  - "apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w3/main.tsx"
  - "apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w3/vite.config.mjs"
  - "apps/academia-lendaria-ads-studio/package.json"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/integrated-student-journey.json"
  - "docs/stories/epic-17/STORY-17.W3.1-integrated-student-journey-e2e.md"
  - "docs/stories/epic-17/evidence/STORY-17.W3.1.md"
---

# STORY-17.W3.1 - E2E integrado da jornada do aluno

## Story

**Como** aluno operando o Studio sem assistência de desenvolvimento
**Quero** concluir uma jornada sintética ponta a ponta em uma única suíte
**Para** provar que briefing, execução, revisão, campanha, semana e recovery
compõem o mesmo fluxo antes do piloto com operador real.

## Acceptance Criteria

1. A suíte usa a UI e os contratos reais para importar um ProjectBrief v1
   sintético, consumir a próxima skill pinada pelo contrato público, persistir
   job/proposta e concluir revisão humana com artefato confirmado.
2. A mesma sessão cria campanha e semana, confirma leitura literal, recebe uma
   proposta do Diagnosticador e registra uma decisão humana append-only; nenhuma
   chamada de mutação Meta é emitida.
3. Chromium executa o build de produção em 1440x1000 e 390x844, preservando
   ação, contexto, estado concluído e ausência de overflow horizontal.
4. Fault injection prova tentativa falha, retry rastreável, cancelamento
   confirmado, novo retry e sucesso; restart do frontend mais reload preservam
   o runtime autoritativo sem reviver terminal ou duplicar efeito.
5. O snapshot usa exatamente os hashes/releases públicos pinados; testes de
   regressão preservam tenant binding, RLS/grants, SSE→polling failover,
   CAS/attempt e `service_role` backend-only sem migration ou relaxamento.
6. Fixtures e evidência contêm somente dados sintéticos e IDs opacos; a policy
   central rejeita segredo, PII, path absoluto e payload bruto no pacote e no
   diff da story.
7. `npm run test:e2e` inclui esta suíte contra build de produção e falha se
   qualquer etapa, fronteira de privacidade ou prova de restart ficar vazia.
8. `@qa` entrega apenas `InReview`; `@architect` independente registra o gate.
   Operador real, fan-in, state, push, PR e deploy continuam fora desta story.

## Tasks

- [x] Confirmar baseline, dependências W2/APP-18 e cobertura de PR aberta.
- [x] Congelar fixture sintética, fault injection e RED ponta a ponta.
- [x] Implementar a suíte e o comando E2E padrão dentro da allowlist.
- [x] Rodar browser desktop/mobile, recovery/restart e gates proporcionais.
- [x] Registrar evidência sanitizada, File List real e handoff `InReview`.

## File List

- `apps/academia-lendaria-ads-studio/e2e/epic-17-student-journey.spec.ts`
- `apps/academia-lendaria-ads-studio/e2e/story-8-w3-2.mjs`
- `apps/academia-lendaria-ads-studio/e2e/run-standard-e2e.mjs`
- `apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w3/index.html`
- `apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w3/main.tsx`
- `apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w3/vite.config.mjs`
- `apps/academia-lendaria-ads-studio/package.json`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/integrated-student-journey.json`
- `docs/stories/epic-17/STORY-17.W3.1-integrated-student-journey-e2e.md`
- `docs/stories/epic-17/evidence/STORY-17.W3.1.md`

## Dev Notes

- Baseline integrado: `443abf8560bb2f2d98f8d6f889cc2a143d571eff`.
- A única PR aberta, `#6`, cobre hardening/CI e não contém esta suíte, fixture,
  comando ou evidência integrada.
- A fixture é um boundary sintético: serve a aplicação real compilada e um
  runtime em memória fora do bundle; não substitui RLS nem vira SOT produtivo.
- A perda de stream é intencional para provar polling fallback; o journal
  sintético permanece vivo durante o restart do frontend.
- W3.2 é o único lugar autorizado para operador real e assistência observada.

## Executor Assignment

```yaml
executor: "@qa"
quality_gate: "@architect"
quality_gate_tools:
  - "production-build"
  - "playwright-chromium"
  - "fault-injection"
  - "privacy-scan"
  - "vitest"
  - "typecheck-lint-build"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
```

## Validação

- Build/preview de produção e Chromium desktop/mobile.
- Falha → retry → cancel → retry → sucesso, restart e reload.
- Regressões focais W2/APP-18, typecheck, lint, builds e suíte proporcional.
- `scanEvidencePrivacy` no artefato e diff; inspeção de zero mutação Meta.

## Stop Conditions

- Teste usar dado real, segredo, operador humano ou endpoint Meta.
- Fixture calcular readiness, aceitar contrato público divergente ou tratar
  cache local como confirmação do journal.
- Recovery reabrir terminal, perder attempt/CAS ou passar sem restart real.
- Mudança exigir migration, relaxamento de RLS/grants ou `service_role` no cliente.
- Qualquer path fora da allowlist, gate vermelho ou evidência com path absoluto.
- Alteração de epic state, fan-in, push, PR, deploy ou canonical main.

## QA Executor Record

### Preflight

- Worktree: `wave/17-w3/story-17.W3.1`, criada do baseline integrado acima.
- `17.W2.2`, `17.W2.3` e `18.W3.1`: `Done`; W2 da APP-17: `completed`.
- PR `#6` inspecionada por arquivos; não cobre o E2E integrado.
- Nenhum dado real, fan-in, state, push, PR ou deploy autorizado.

### RED / GREEN

- Materialização antes dos testes: `7be80e4`.
- RED congelado em `796f3bb`: `0/1`, `UNRESOLVED_ENTRY` porque a fixture W3
  ainda não existia; nenhuma asserção anterior foi alterada para obter GREEN.
- GREEN em `e2a75c2`: `1/1` no build de produção e Chromium real.
- Contrato público v1 fechado em `fb5d117`: a fixture injeta somente o adapter
  de persistência sintético e importa o envelope v1 real pela UI.
- O runtime sintético registrou `failed -> cancelled -> succeeded` nas tentativas
  `1 -> 2 -> 3`, uma perda de stream com fallback por polling, um restart real
  do preview e zero efeito terminal duplicado.

### Acceptance Criteria

| AC | Resultado | Evidência |
|---|---|---|
| 1 | PASS | ProjectBrief v1 sintético importado pela UI; contrato público pinado; job/proposta/revisão e artefato confirmado. |
| 2 | PASS | Campanha, semana, leitura literal, proposta do Diagnosticador e decisão humana; zero mutação Meta. |
| 3 | PASS | Build de produção em Chromium 1440x1000 e 390x844, sem overflow horizontal. |
| 4 | PASS | Falha, retry, cancelamento, novo retry, sucesso e restart/reload sem reviver terminal. |
| 5 | PASS | Regressões W2.1/W2.2/W2.3, full suite, typecheck e builds verdes; zero migration/RLS/grant. |
| 6 | PASS | Fixture exclusivamente sintética; artefato e diff com zero findings na policy central. |
| 7 | PASS | O comando padrão executa legado e jornada integrada, reporta ambas e preserva exit não-zero se qualquer suíte falhar. |
| 8 | PASS | Executor entregou `InReview`; QG2 independente aprovou o HEAD sem qualquer operação externa. |

### Gates

| Gate | Resultado |
|---|---|
| `TSX_TSCONFIG_PATH=tsconfig.app.json node --import tsx --test e2e/epic-17-student-journey.spec.ts` | PASS; 1/1 |
| `node e2e/story-17-w2-human-review-timeline.mjs` | PASS; desktop/mobile, zero runtime errors |
| `EPIC_17_RECOVERY_PORT=5231 ... e2e/epic-17-recovery.spec.ts` | PASS; 6 assertions |
| `... --test e2e/epic-17-accessibility.spec.ts` | PASS; 7/7 |
| `npm test` | PASS; 89 files + 2 skipped, 797 tests + 5 skipped |
| `npm run typecheck` | PASS |
| `npm run lint` | PASS; zero erros e um warning preexistente |
| `npm run build` / `npm run build:server` | PASS / PASS |
| `scanEvidencePrivacy` no diff completo | PASS; zero findings |
| migration/RLS/grant e mutação Meta | PASS; zero mudanças / zero requests |
| `node e2e/story-8-w3-2.mjs` | PASS; legado direto e bridge unificado observados |
| `npm run test:e2e` | PASS; legado e jornada integrada executados e reportados |
| fault injection do runner com evidence dir inválido | PASS da prova negativa; legado FAIL, jornada integrada ainda executada e comando retornou exit 1 |

O timeout do baseline foi reproduzido antes da correção. A hipótese de corrida
entre auth e render foi falsificada: com as variáveis públicas sintéticas
presentes, o login ficou visível imediatamente em `10/10` execuções. O erro real
ocorria antes do auth: o processo Vite do legado não recebia URL/anon sintéticos,
o import do cliente Supabase falhava e a espera do bridge mascarava o erro como
timeout. A correção injeta somente valores sintéticos no processo demo; não usa
Supabase remoto, `service_role` ou credencial real.

## QA Results

### QG1 - FAIL

- Gate: `@architect` independente.
- Veredito: `FAIL`.
- Score: `88/100`.
- Confiança: `0.99`.
- Finding bloqueante: `npm run test:e2e` usa short-circuit por `&&`; o timeout
  legado em `story-8-w3-2.mjs` impede a execução da suíte nova e viola o AC7.
- Hipótese a validar por RED: `signInIfNeeded()` consulta visibilidade de forma
  imediata durante a corrida entre restauração de auth e primeiro render; a
  página pode permanecer no login e nunca materializar `unified-cutover-bridge`.
- Remediação autorizada: estabilizar a fronteira auth/render no legado sem
  reduzir assertions ou timeouts e criar um runner agregado que execute legado
  e suíte nova, preservando exit não-zero se qualquer uma falhar.
- Estado após QG1: `InProgress`; novo handoff somente após matriz integral verde.

### Handoff para QG2

- Commits de remediação: `d049013` (registro/allowlist) e `c10442f`
  (correção mínima e runner agregado).
- `npm run test:e2e`: `PASS`, com legado e suíte nova explicitamente executados.
- Prova negativa: falha injetada no legado não impediu a suíte nova e o runner
  preservou exit `1`.
- Legado direto e suíte nova focal: `PASS` / `1 de 1 PASS`.
- W2.1 desktop/mobile, W2.2 recovery e W2.3 acessibilidade `7/7`: `PASS`.
- Vitest: `89` arquivos passados, `2` ignorados; `797` testes passados, `5`
  ignorados.
- Typecheck, build cliente e build servidor: `PASS`.
- Lint: `PASS`, zero erros e um warning preexistente.
- Privacy scan no artefato e diff integral: `PASS`, zero findings.
- File List: corresponde exatamente aos dez paths do delta da story.
- Status: `Done`; QG2 independente aprovado, sem fan-in ou state até o integrador.

### QG2 independente

- Veredito: `PASS 97/100`, confiança `0.99`.
- Blockers funcionais e regressões introduzidas: zero.
- Prova adversarial independente: legado falhou, a jornada integrada ainda passou e o runner agregado preservou exit `1`.
- Finding não bloqueante de File List na evidência foi corrigido antes do fan-in; os dez paths agora constam nos dois documentos canônicos.
- HEAD avaliado: `36b816753b349011bd3166986978106cd1aad133`.

## Change Log

- 2026-07-15: rascunho mínimo rematerializado em contrato completo
  `Ready -> InProgress` antes do RED, com allowlist, entidades, gates,
  privacidade, recovery e fronteira W3.2 explícitos.
- 2026-07-15: RED/GREEN concluído; jornada integrada e regressões proporcionais
  comprovadas; handoff `InProgress -> InReview` sem fan-in ou alteração de state.
- 2026-07-15: QG1 independente registrou `FAIL 88/100` com confiança `0.99`;
  allowlist expandida antes da remediação para o legado W3.2 e runner agregado;
  story retornou a `InProgress` sem fan-in, state ou operação externa.
- 2026-07-15: causa raiz do timeout confirmada no boot sintético do legado;
  comando padrão passou com ambas as suítes, prova negativa preservou exit
  não-zero e matriz completa verde devolveu `InProgress -> InReview` para QG2.
- 2026-07-15: QG2 independente aprovou o HEAD `36b8167` com `PASS 97/100`,
  confiança `0.99`, zero blockers/regressões; File List da evidência alinhada e
  story movida para `Done`.
