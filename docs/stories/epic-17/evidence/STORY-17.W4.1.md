# Evidência - STORY-17.W4.1

## Estado inicial

- Piloto 17.W3.2: `not-completed`.
- Decisão PO: `NO_GO`.
- Causa reproduzida: `400 invalid-artifact-index` para projeto recém-criado sem
  raiz física.
- APP-17: `FAIL`; APP-19: `Draft`, não autorizada.

## Gate arquitetural

- Architect e QA/PO revisaram a fronteira independentemente.
- Opção escolhida: provisionamento mutável no BFF com prepare, raiz confinada e
  commit marker.
- Opção rejeitada: mutar o GET ou aceitar raiz ausente silenciosamente.
- Documento: `docs/architecture/project-provisioning.md`.

## Gates de implementação

### RED

- `project-provisioning.test.ts`: suíte não carrega porque o serviço ainda não
  existe.
- `project-root-provisioning.test.ts`: 2/2 falham porque a primitiva confinada
  ainda não foi exportada.
- Nenhum resultado será promovido antes dos GREENs, regressões e E2E real.

### GREEN direcionado

- Serviço, boundary HTTP, controller, retry persistente, status fail-closed e
  worker confinado: 52/52 testes passaram.
- Concorrência coberta em dois níveis: duas chamadas com a mesma chave não
  abortam a preparação compartilhada; oito workers disputando a mesma raiz
  atribuem `created: true` a exatamente um vencedor.
- Retry humano recria timestamps no segundo submit, mas reutiliza IDs, chave e
  payload original persistido.
- pgTAP: 12/12, incluindo lock global do slug, draft -> active, replay,
  isolamento de tenant e revalidação de membership no abort.

### Regressão e build

- `npm run typecheck`: PASS.
- `npm run lint`: PASS com zero erros e um warning preexistente em
  `src/lib/human-review-timeline.test.ts`.
- `npm run build:server`: PASS.
- `npm run build`: PASS.
- `supabase db lint --local --schema public,private --level warning --fail-on error`:
  PASS.
- Vitest completo com timeout de 10 s: 92 arquivos passaram, 2 foram ignorados;
  813 testes passaram, 5 foram ignorados.
- O timeout padrão de 5 s expôs somente o teste preexistente
  `server/document-pack/contracts-catalog.test.ts`; repetido isoladamente,
  passou em 1,67 s. Nenhum teste da Story 17.W4.1 falhou.

### E2E real

- Runtime isolado validado pelo launcher: web 5194, BFF 3314 e health 200.
- Supabase local, BFF, Vite e filesystem confinados reais; nenhum mock da saga.
- Desktop 1280x900 e mobile 390x844: criação pela UI, commit marker presente,
  raiz física real, Jornada 200, ArtifactIndex com zero entradas, próxima skill
  `avatar-funil`, reload PASS e sem overflow horizontal.
- Evidência estruturada e screenshots:
  `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/w4-project-provisioning/`.
- Privacy gate: zero findings. Fixtures, membership, usuário, projetos e raízes
  foram removidos ao final; contagem residual do workspace fixture: zero.

## Estado de promoção

- Gates automáticos: PASS.
- Revisão final Architect: PASS, sem findings bloqueantes.
- Revisão final QA/PO: PASS, sem findings bloqueantes.
- APP-17 permanece `FAIL/NO_GO` e APP-19 permanece bloqueada.
- Story 17.W4.1 promovida a `ReadyForHumanPilot`.
- Próxima decisão permitida: novo piloto humano, consentido e independente com
  Pedro Valério. A sessão anterior não pode ser reutilizada.
