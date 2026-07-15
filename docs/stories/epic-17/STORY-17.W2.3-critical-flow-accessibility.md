---
status: Done
story_id: "17.W2.3"
title: "Acessibilidade dos fluxos críticos"
epic: 17
wave: "W2"
parent_epic: "docs/stories/epic-17/EPIC-17-STUDENT-OPERATIONAL-JOURNEY.md"
effort: 8h
deploy_type: none
appetite: 1d
hill_phase: done
confidence_level: know-how
involves_ui: true
task_mode: EXECUTAR
cli: codex
executor: "@ux-design-expert"
quality_gate: "@qa"
model: "sonnet"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
accountable: "Rafael Costa"
depends_on: ["17.W1.2", "17.W2.1"]
consumes_artifacts_of: ["17.W1.2", "17.W2.1"]
entity_input:
  entity_type: "CriticalStudentFlows"
  description: "Briefing, jornada, revisão e operação semanal funcionais, ainda sem gate integrado de acessibilidade."
  status_expected: "a11y-unverified"
entity_output:
  entity_type: "CriticalStudentFlows"
  description: "Fluxos críticos operáveis por teclado e tecnologia assistiva em desktop e mobile."
  status_expected: "a11y-verified"
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/src/components/project-briefing.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-journey.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/artifact-approval-review.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-activity.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-weeks.tsx"
  - "apps/academia-lendaria-ads-studio/src/index.css"
  - "apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/briefing/$sectionId.tsx"
  - "apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/journey.tsx"
  - "apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/weeks.tsx"
  - "apps/academia-lendaria-ads-studio/e2e/epic-17-accessibility.spec.ts"
  - "docs/stories/epic-17/STORY-17.W2.3-critical-flow-accessibility.md"
  - "docs/stories/epic-17/evidence/STORY-17.W2.3.md"
affected_paths:
  - "apps/academia-lendaria-ads-studio/src/components/project-briefing.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-journey.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/artifact-approval-review.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-activity.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-weeks.tsx"
  - "apps/academia-lendaria-ads-studio/src/index.css"
  - "apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/briefing/$sectionId.tsx"
  - "apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/journey.tsx"
  - "apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/weeks.tsx"
  - "apps/academia-lendaria-ads-studio/e2e/epic-17-accessibility.spec.ts"
  - "docs/stories/epic-17/STORY-17.W2.3-critical-flow-accessibility.md"
  - "docs/stories/epic-17/evidence/STORY-17.W2.3.md"
---

# STORY-17.W2.3 - Acessibilidade dos fluxos críticos

## Story

**Como** aluno que opera com teclado ou tecnologia assistiva
**Quero** executar briefing, jornada, revisão e semana sem barreiras
**Para** concluir as decisões críticas com contexto e feedback equivalentes.

## Acceptance Criteria

1. Labels apontam para controles focáveis e nomes acessíveis estáveis; nenhum controle crítico depende só de ícone, cor ou posição.
2. Ordem de foco acompanha a ordem visual, modais/overlays confinam e restauram foco e nenhuma ação fica inacessível por teclado.
3. Loading, erro, bloqueio, conflito, progresso e sucesso são anunciados semanticamente sem produzir anúncios duplicados em re-render/reconexão.
4. Fluxos críticos passam Testing Library por role/name, axe (ou equivalente aprovado) e roteiro manual de teclado documentado.
5. Desktop 1440x1000 e mobile 390x844 preservam ação, contexto, zoom/reflow e alvo mínimo sem scroll bidimensional no fluxo principal.
6. Correções preservam semântica e contratos da jornada/timeline de `17.W1.2` e `17.W2.1`; screenshot isolado não é evidência suficiente.

## Tasks

- [x] Confirmar `17.W2.1` como `Done`, baseline e ausência de PR aberto equivalente.
- [x] Congelar testes RED por role/name, foco, live regions e viewport.
- [x] Implementar correções dentro da File List aprovada sem reduzir informação ou ação.
- [x] Rodar unitários, axe/equivalente, E2E e roteiro manual desktop/mobile.
- [x] Registrar evidência sanitizada e File List real; manter epic state reservado ao fan-in.

## File List proposta

- `apps/academia-lendaria-ads-studio/src/components/project-briefing.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-journey.tsx`
- `apps/academia-lendaria-ads-studio/src/components/artifact-approval-review.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-activity.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-weeks.tsx`
- `apps/academia-lendaria-ads-studio/src/index.css`
- `apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/briefing/$sectionId.tsx`
- `apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/journey.tsx`
- `apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/weeks.tsx`
- `apps/academia-lendaria-ads-studio/e2e/epic-17-accessibility.spec.ts`
- `docs/stories/epic-17/STORY-17.W2.3-critical-flow-accessibility.md`
- `docs/stories/epic-17/evidence/STORY-17.W2.3.md`

## Dev Notes

- O dispatch inicia somente depois de `17.W2.1` ficar `Done`; a timeline criada ali faz parte do fluxo crítico.
- Prefira semântica nativa e queries por role/name; atributos ARIA não substituem controles nativos.
- Screenshots complementam, mas não substituem, checks automatizados e roteiro manual de teclado.
- `deploy_type: none`; nenhum dado de operador real é necessário.

### Contrato Round 2 após QG1

- A allowlist é ampliada por exatamente um path:
  `apps/academia-lendaria-ads-studio/src/index.css`.
- Importar/exportar no briefing e na semana devem manter nome acessível, foco e
  alvo, mas também exibir rótulo textual perceptível nos dois viewports.
- A timeline deve separar visualmente estado, revisão, data e ação; o gate mede
  geometria, espaçamento e reflow, não pixels de screenshot.
- As capturas QG1 são referência diagnóstica; RED, GREEN e aprovação continuam
  dependentes de comportamento executável.

## Executor Assignment

```yaml
executor: "@ux-design-expert"
quality_gate: "@qa"
quality_gate_tools: ["testing-library", "axe", "keyboard-script", "viewport-smoke"]
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
```

## Validação

- Testing Library por role/name e foco.
- Automação axe ou equivalente aprovado pelo repo.
- Roteiro manual de teclado e viewports 1440x1000/390x844.

## Stop Conditions

- Correção visual reduzir informação, ação ou rastreabilidade existente.
- Teste depender somente de screenshot ou seletor de classe.
- Dependência `17.W2.1` não estar `Done`.

## Dev Agent Record

### Preflight

- Baseline de integração privado: `1bd61dcb4cf67cc17e2e7163bc86b5900fd7c27b`.
- Dependências `17.W1.2` e `17.W2.1` confirmadas como `Done`.
- PR aberta #6 inspecionada; cobre CI/runtime privado e não contém os fluxos ou
  arquivos de acessibilidade desta story.
- Branch isolada: `wave/17-w2/story-17.W2.3`; nenhum fan-in, push, PR ou deploy.

### Execução test-first

- RED `64ca406`: 5/5 testes falharam exclusivamente nos contratos congelados de
  região/nome, foco, live regions e busca acessível em desktop/mobile.
- GREEN `4d26d87`: semântica nativa, nomes estáveis, progressbar, feedback
  `status`/`alert`, foco de edição com Escape/restore e estados `aria-pressed`.
- `92ef924` ampliou a prova de teclado real para a ordem briefing e semana, sem
  alterar comportamento produtivo.
- Após o QG1, a allowlist foi rematerializada em `2b4dc64`, antes de qualquer
  alteração de código, adicionando somente `src/index.css` ao escopo.
- RED Round 2 `1040b6c`: os 5 checks anteriores permaneceram verdes e 2 novos
  checks falharam por ausência de lista nomeada/layout mensurável da timeline.
- GREEN Round 2 `f2f60e9`: rótulos textuais visíveis em importar/exportar,
  timeline responsiva com agrupamento legível e captura opcional sanitizada.

### Acceptance Criteria verification

| AC | Status | Evidência |
|---|---|---|
| 1 | PASS | Controles críticos possuem nome estável; importar/exportar exibem texto perceptível no briefing e na semana em desktop/mobile; briefing vincula labels, erros, `aria-invalid` e `aria-describedby`. |
| 2 | PASS | Ordem natural sem `tabindex` positivo; edição recebe foco, Escape fecha e restaura a ação; toggles e fluxos funcionam por teclado. |
| 3 | PASS | Loading, indisponibilidade, erro, progresso e decisão usam `status`/`alert` atômicos e o teste rejeita duplicação. |
| 4 | PASS | Testing Library por role/name, auditoria semântica equivalente e Chromium keyboard script aprovados. |
| 5 | PASS | Chromium 1440x1000 e 390x844 sem overflow horizontal; ações críticas mantêm alvo mínimo e a timeline prova gaps entre estado/revisão, data/ação e eventos. |
| 6 | PASS | Geometria executável e inspeção das 6 capturas atuais confirmam reflow; 33 testes focais, E2E W2.1 e suíte completa preservam jornada/timeline. |

### File List real

- `apps/academia-lendaria-ads-studio/e2e/epic-17-accessibility.spec.ts`
- `apps/academia-lendaria-ads-studio/src/components/artifact-approval-review.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-activity.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-briefing.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-journey.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-weeks.tsx`
- `apps/academia-lendaria-ads-studio/src/index.css`
- `docs/stories/epic-17/STORY-17.W2.3-critical-flow-accessibility.md`
- `docs/stories/epic-17/evidence/STORY-17.W2.3.md`

### Validação

- Gate acessível Round 2: 7/7 testes aprovados com Testing Library e Chromium real.
- Regressão focal: 4 arquivos e 33 testes aprovados.
- Timeline W2.1: desktop/mobile aprovados, sem erro de runtime ou overflow.
- Suíte completa: 89 arquivos aprovados, 2 skipped; 785 testes aprovados, 5 skipped.
- Typecheck, lint sem erros e build client: `PASS`.
- Lint mantém um warning preexistente em `src/lib/human-review-timeline.test.ts`,
  fora da File List; nenhum warning foi introduzido pela story.
- Capturas Round 2: jornada, briefing e semana em 1440x1000 e 390x844,
  recapturadas em diretório temporário e inspecionadas visualmente.
- `scanEvidencePrivacy` no diff completo: `PASS`, zero findings.

### Handoff

- Functional HEAD Round 2: `f2f60e97eaa6bd23869aeed7d6ef82f4373c2dfd`;
  RED visual: `1040b6c888e0d7d33ac2bcc4b4abbfe67322292a`.
- `@ux-design-expert`: ACK Round 2 — os 2 blockers do QG1 foram remediados;
  ACs, tasks, File List e evidência completos.
- `@qa`: QG2 PENDING — quality gate independente obrigatório no review target limpo.
- Story em `InReview`; epic state não alterado e reservado ao fan-in.
- Nenhum fan-in, push, PR, deploy ou alteração do canonical main.

## QA Results

| Round | Executor | Veredito | Blockers | Resultado |
|---|---|---|---:|---|
| Executor | `@ux-design-expert` | PASS | 0 | RED/GREEN, automação semântica, teclado e viewports aprovados. |
| QG1 | `@qa` | FAIL 78/100 | 2 | Captura visual atual encontrou ações críticas icon-only e timeline sem separação visual legível. |
| Executor Round 2 | `@ux-design-expert` | PASS | 0 | RED geométrico, GREEN visual, 6 capturas inspecionadas e matriz completa verde. |
| QG2 | `@qa` | PASS 98/100 | 0 | Teste 7/7 reexecutado e captura atual confirmou labels visíveis e timeline refluída em 390x844. |

### QG1 independente — auditoria combinada

- Confiança alta; automação `5/5`, focais `33/33`, full `785/785`, browser e
  build permanecem verdes, mas não cobrem dois critérios visuais explícitos.
- Blocker 1 (AC1): importação/exportação no briefing e na operação semanal
  continuam visíveis somente como setas. `aria-label` e `title` dão nome à
  tecnologia assistiva/hover, porém a ação crítica ainda depende exclusivamente
  do ícone — especialmente no mobile. Evidência de código:
  `src/components/project-briefing.tsx:278-297` e
  `src/components/project-weeks.tsx:216-224`.
- Blocker 2 (AC5/AC6): a timeline não possui regra visual para
  `.cms-project-activity__list`; no desktop e no mobile, estado, revisão, data e
  link aparecem concatenados (`AprovadaRevisão 1`, `07:00Abrir revisão`). A DOM
  permanece semântica, mas o contexto equivalente não está perceptível para o
  aluno visual. Evidência: `src/components/project-activity.tsx:59-85`; não há
  regra correspondente em `src/index.css`.
- Capturas atuais inspecionadas pelo revisor em diretório temporário
  sanitizado: desktop journey/briefing e mobile 390x844 journey/briefing/weeks.
- Remediação obrigatória: rematerializar `src/index.css`; adicionar rótulos
  visíveis aos comandos críticos sem perder nome/foco; criar layout legível da
  timeline; congelar REDs que verifiquem texto visível e separação/reflow, não
  apenas accessible name e ausência de overflow.
- Story permanece `InReview`; nenhum fan-in autorizado.

### Remediação Round 2 — pronta para QG2

- Os comandos importar/exportar preservam os `aria-labels` específicos e agora
  exibem “Importar”/“Exportar” dentro do próprio alvo em ambos os viewports.
- A timeline expõe uma lista nomeada e separa estado/revisão e data/ação com
  grid responsivo; no mobile, cada evento refluí em duas linhas sem overflow.
- Os 2 novos testes medem visibilidade, contenção do texto no botão, alvo,
  gaps horizontais/verticais e overflow; screenshot continua evidência auxiliar.
- As seis capturas Round 2 foram recapturadas e inspecionadas após o 7/7 verde.
- O executor entregou a Round 2 em `InReview`, sem fan-in e sem autoaprovação.

### QG2 independente — auditoria combinada

- **PASS 98/100**, confiança alta, zero blockers.
- Reexecução independente: `7/7`; a geometria prova texto visível dentro dos
  alvos, gaps de no mínimo 8/12px e ausência de overflow.
- Captura atual do revisor em viewport efetivo 389x843 (calibrado para o alvo
  390x844) confirmou “Importar”/“Exportar” no briefing e semana, além de quatro
  eventos da timeline separados e refluídos.
- Evidência visual atual: diretório temporário sanitizado
  `/var/folders/6c/d7ws84896057zvsl4kdbznnh0000gn/T/app17-w2-3-qg2-audit/`.
- Limite: o gate comprova os ACs desta story por semântica, teclado, geometria,
  reflow e captura; não declara conformidade WCAG total.
- Story movida para `Done`; fan-in local reservado a `@devops`.

## Change Log

- 2026-07-15: contrato materializado para APP-17 W2; acessibilidade, viewports, gates e dependências tornados explícitos.
- 2026-07-15: RED/GREEN concluídos; fluxos críticos aprovados por role/name,
  foco, live regions, teclado, auditoria equivalente e Chromium desktop/mobile;
  handoff `InReview` entregue ao `@qa` sem alterar epic state.
- 2026-07-15: QG1 independente falhou após captura visual atual; controles
  críticos icon-only e timeline concatenada exigem segundo ciclo RED -> GREEN.
- 2026-07-15: Round 2 concluiu rematerialização, RED geométrico, GREEN visual,
  recaptura desktop/mobile e regressão completa; handoff reenviado ao QG2.
- 2026-07-15: QG2 independente aprovado com 98/100; blockers visuais fechados
  e story movida para `Done` para fan-in local.
