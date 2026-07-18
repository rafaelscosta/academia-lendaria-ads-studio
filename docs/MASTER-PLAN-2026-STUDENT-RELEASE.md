# Master Plan — conclusão do Marketing Studio

**Data de baseline:** 2026-07-17
**Inventário P0 (MP-02 / 22.W1.2):** 2026-07-18 — **Done** local (@po formal
close; QG PASS 9.0). Ver `docs/stories/epic-22/evidence/BASELINE-INVENTORY.md`
+ `docs/stories/epic-22/evidence/W1.2-PO-CLOSE-2026-07-18.md` (HEAD inventário
`51d39e9`; status 17/20/21 ancorados; Wave W1 **local Done**; Epic 22 **In
Progress**; remote push/PR/merge **NOT_DONE**).
**CI remoto (MP-03 / 22.W2.1):** 2026-07-18 — **Blocked** formal close
(@qa PASS_BLOCKED 9.1 + @po; `HB-CI-RUNNER-BILLING` OPEN → Pedro; causa B).
Evidence `W2.1-CI-REMOTE-DIAGNOSTIC-2026-07-18.md` +
`W2.1-QA-QG-AND-PO-BLOCK-CLOSE-2026-07-18.md` (run `29610120499`).
W2.2/W2.3 **Draft NOT STARTED**.
**Responsável pelo aceite operacional:** Pedro Valério
**Objetivo:** sair do estado de teste local integrado para uma versão canária
que os alunos consigam instalar, iniciar e usar com segurança, e então fechar
as pendências de produto, qualidade, direitos e operação.

## 1. Estado atual consolidado

### Entregue no `main`

- Gate 0 e as ondas principais da Jornada estão integrados no `main` no merge
  `364f13c`.
- O fluxo de provisionamento, requisitos inline, arquivamento, observabilidade
  de execução e o replay headed da Academia Lendária já possuem implementação e
  evidências versionadas.
- A criação de campanhas possui o gate de prontidão da Epic 20.
- A Epic 18 (confiança, privacidade e escala do runtime) está marcada como
  concluída com veredito PASS.
- O modo demo local funciona no painel de desenvolvimento; ele não é uma
  estratégia de autenticação ou hospedagem para alunos.

### Implementado, mas ainda fora do `main`

- A Epic 21 (distribuição npm) está no branch
  `codex/epic-20-campaign-readiness`. Medição local 2026-07-18 (sem fetch):
  **21** commits ahead de `origin/main` (`364f13c`) e **24** ahead de
  `origin/codex/epic-20-campaign-readiness` — sync local de main feito em
  22.W1.1 (merge `37aa302`); push/PR/merge remoto ainda **não** feitos
  (contagem anterior “13 commits” está supersedida pelo inventário MP-02).
- O pacote local `marketing-studio@0.1.0-alpha.2` possui CLI, runtime portátil,
  `init`, `doctor`, `status`, `start` e `stop`.
- A suíte local do pacote passa (11 testes) e o tarball instala em um projeto
  vazio. O pacote requer Node 22.x.
- O workflow de publicação npm existe no branch da Epic 21, mas não está no
  `main`.

### Bloqueios confirmados

1. `npm install marketing-studio` ainda retorna 404 porque o pacote não foi
   publicado no registry.
2. O manifesto ainda declara `private: true`; portanto, mesmo após integrar o
   branch, a publicação pública continuará bloqueada até a decisão de
   distribuição/licença.
3. As execuções remotas de `app-quality` e `creative-factory-python` falham
   antes de obter um runner (`runner_name` vazio e nenhuma etapa executada).
   O repositório não possui runners próprios disponíveis.
4. O gate de runtime local rejeita o diff histórico por achados de privacidade
   em fixtures antigas. O gate deve continuar fail-closed, mas precisa ser
   corrigido para avaliar o delta correto sem bloquear código de teste seguro.
5. A Epic 17 continua `in_progress`: o piloto W3.2 terminou em `NO_GO`, W4.4
   está em revisão com veredito FAIL, e W4.1, W4.2, W4.3 e W4.5 ainda aguardam
   sessão humana.
6. A Epic 19 (cockpit de dados e ciclo de aprendizado) está em `Draft` e não
   possui implementação autorizada.
7. A Epic 10 ainda está `ImplementedLocalReleaseBlocked` e a Epic 12 permanece
   em `HOLD_RIGHTS`; materiais Creative Factory não podem ser tratados como
   distribuição pública até os direitos estarem liberados.
8. Não há deploy de produção ou ambiente hospedado de alunos validado. O
   estado atual é local-first.

## 2. Definição de conclusão

O plano só será considerado concluído quando todos os itens abaixo forem
verdadeiros:

- `main` contém o produto da Jornada, o gate de campanhas e o pacote npm.
- A qualidade remota executa em runner real e fica verde em PR e em `main`.
- Um projeto vazio instala o pacote pela registry com Node 22, executa `init`,
  `doctor` e `start`, e recebe instruções acionáveis quando uma dependência
  estiver ausente.
- Uma pessoa sem assistência completa o fluxo principal da Jornada e cria uma
  campanha somente depois de atender os requisitos exibidos inline.
- O canário npm foi usado por alunos, sem regressão P0/P1 e com rollback
  documentado.
- O modo de autenticação, tenancy, persistência e hospedagem escolhido para os
  alunos está documentado e testado; o modo demo não é usado como substituto.
- Direitos de código, fontes, imagens, logos e dados estão aprovados para o
  canal de distribuição escolhido.
- A Epic 19 foi encerrada como entregue ou explicitamente retirada do escopo
  com decisão do PO registrada.

## 3. Plano por fases e stories

### Fase P0 — Reconciliação do baseline

**Objetivo:** eliminar divergência entre `main`, a branch da Epic 21 e o
estado documentado.

- **MP-01 — Sincronizar branch da Epic 21:** atualizar a branch com o `main`
  atual, resolver conflitos e preservar apenas o runtime npm intencional.
  *(22.W1.1: Done local 2026-07-18; remote PR/merge ainda HB-DEVOPS-PR-MERGE.)*
- **MP-02 — Fechar inventário:** atualizar estados de Epic 17, Epic 20 e Epic
  21 com HEAD, evidências e bloqueios reproduzíveis.
  *(22.W1.2: **Done** local 2026-07-18 @po formal close após QG PASS 9.0; ver
  `docs/stories/epic-22/evidence/BASELINE-INVENTORY.md` +
  `docs/stories/epic-22/evidence/W1.2-PO-CLOSE-2026-07-18.md`. Wave W1 local
  Done; Epic 22 permanece In Progress; remote push/PR/merge NOT_DONE.)*
- **Gate P0:** `git diff` revisado, sem arquivos gerados indevidos, e um único
  plano de integração aprovado por @architect/@po.
  *(P0 local satisfeito 2026-07-18 — Wave W1 Done local; não autoriza W2 nem
  remote merge.)*

### Fase P1 — Recuperar o gate de qualidade

**Objetivo:** transformar o CI em uma fonte confiável de decisão.

- **MP-03 — Habilitar execução remota:** corrigir a disponibilidade de runners
  GitHub (ou mover o workflow para um ambiente com runners/billing ativos) e
  provar uma execução completa.
  *(22.W2.1: **Blocked** formal close 2026-07-18 — annotation GitHub “payments
  failed / spending limit”; jobs `app-quality` e `creative-factory-python` com
  `runner_name` vazio e `steps: []` em 6/6 runs; YAML `ubuntu-latest` OK;
  **HB-CI-RUNNER-BILLING** OPEN → Pedro Valério; QG **PASS_BLOCKED 9.1**;
  AC1 aberto; AC2–4 PASS; ver diagnostic +
  `docs/stories/epic-22/evidence/W2.1-QA-QG-AND-PO-BLOCK-CLOSE-2026-07-18.md`.
  Sem contorno de gate; W2.2 não inicia.)*
- **MP-04 — Corrigir o gate de privacidade:** separar código/fixtures sintéticos
  de evidência exportável, revisar o baseline do diff e manter bloqueio para
  segredo, PII, path absoluto e payload privado reais.
- **MP-05 — Reproducibilidade CI/local:** alinhar Node 22, Python 3.12,
  instalação de dependências e comandos do workflow; registrar os mesmos
  comandos para execução local.
- **Gate P1:** `app-quality` e `creative-factory-python` verdes em PR e em
  push de `main`; nenhuma aprovação manual para contornar o gate.

### Fase P2 — Encerrar a Jornada operacional

**Objetivo:** converter a implementação da W4 em aceite humano real.

- **MP-06 — Reexecutar o piloto W3.2:** Pedro opera sem assistência, usando a
  interface real, e registra cada bloqueio ou conclusão.
- **MP-07 — Validar W4.1/W4.2/W4.3/W4.5:** provisionamento, requisitos inline,
  arquivamento, loader/estado de execução e replay headed em desktop/mobile.
  A checklist visual precisa cobrir os problemas já observados: selects
  expandidos no tema escuro, texto sem overflow, requisitos preenchidos na
  própria Jornada, estado de execução com progresso/erro/terminal inequívoco e
  ação de arquivar para projetos antigos.
- **MP-08 — Fechar W4.4:** resolver os achados do painel de execução e obter
  PASS independente de @qa.
- **MP-09 — Atualizar o estado da Epic 17:** somente após a sessão humana PASS,
  mover W3.2/W4 para Done e registrar a decisão do PO.
- **MP-09A — Revalidar o gate de campanhas:** confirmar que a área de
  campanhas permanece bloqueada enquanto briefing/skills não atenderem os
  requisitos e que cada bloqueio aponta para a correção inline correspondente.
- **Gate P2:** jornada ponta a ponta concluída por operador real, sem erro de
  snapshot público, sem salto confuso entre telas, com recovery verificável e
  com a campanha impossibilitada de quebrar por dados ausentes.

### Fase P3 — Integrar e tornar publicável o npm

**Objetivo:** fazer o comando funcionar no registry, não somente em tarball
local.

- **MP-10 — Integrar Epic 21:** abrir PR da branch npm contra o `main` atual;
  incluir workflow, runtime empacotado, docs e stories.
- **MP-11 — Ajustar manifesto público:** remover `private`, definir licença,
  versão canária e política de suporte; confirmar que o nome do pacote está
  disponível e que não há material privado no tarball.
- **MP-12 — Fechar o contrato de instalação:** testar projeto vazio com Node
  22: `npm install`, `npx marketing-studio init`, `doctor`, `status`, `start`
  e `stop`; verificar idempotência e ausência de sobrescrita destrutiva.
- **MP-13 — Pipeline de publicação:** configurar environment de release,
  provenance e credencial de publicação sem inserir segredo no repositório.
- **Gate P3:** `npm pack --dry-run`, scan de conteúdo, instalação limpa e
  smoke do runtime PASS em Node 22.

### Fase P4 — Canário para alunos

**Objetivo:** liberar uma versão testável com rollback simples.

- **MP-14 — Publicar canário:** publicar com tag `next`, nunca `latest` na
  primeira execução.
- **MP-15 — Piloto de instalação:** Pedro e um pequeno grupo instalam em
  projetos vazios e em projetos existentes, registrando OS, Node, tempo de
  instalação, diagnóstico e primeiro start.
- **MP-16 — Triagem e correção:** classificar falhas P0/P1/P2, corrigir P0/P1
  antes de ampliar o grupo e manter changelog da versão.
- **Gate P4:** pelo menos dois ambientes limpos e um projeto existente passam
  pelo fluxo; nenhum segredo ou dado de aluno aparece no pacote/log.

### Fase P5 — Ambiente de alunos e autenticação

**Objetivo:** escolher e validar o modelo operacional além do demo local.

- **MP-17 — Decisão de topologia:** registrar se a primeira turma usará
  local-first com Supabase do aluno ou um ambiente hospedado multi-tenant.
- **MP-18 — Provisionamento e tenancy:** migrations, workspace, membership,
  RLS, configuração pública e recuperação de acesso devem ser testados no
  ambiente escolhido.
- **MP-19 — Onboarding e suporte:** atualizar README/guia do aluno com
  pré-requisitos, `doctor`, troubleshooting, reset seguro e canal de suporte.
- **Gate P5:** um aluno novo consegue sair do projeto vazio até o dashboard sem
  intervenção manual do desenvolvedor.

### Fase P6 — Direitos e distribuição Creative Factory

**Objetivo:** não confundir “funciona localmente” com “pode ser redistribuído”.

- **MP-20 — Inventário de direitos:** revisar código, fontes, logos, fotos,
  referências e assets gerados com origem, licença e uso permitido.
- **MP-21 — Decisão de canal:** separar o pacote público de qualquer conteúdo
  privado; manter itens não liberados atrás de adapter/pack autorizado.
- **MP-22 — Liberar Epic 10/12:** somente alterar `HOLD_RIGHTS` e
  `ImplementedLocalReleaseBlocked` após evidência documental e verificador
  PASS.
- **Gate P6:** notices completos, manifest determinístico e nenhum asset
  pendente no pacote público.

### Fase P7 — Cockpit de dados (Epic 19)

**Objetivo:** concluir o ciclo de aprendizado depois de a Jornada e o runtime
  estarem estáveis.

- **MP-23 — Autorizar Epic 19:** decisão explícita do PO, escopo e dados
  sanitizados.
- **MP-24 — Wave W1:** ledger semanal persistente e séries conscientes de
  qualidade.
- **MP-25 — Wave W2:** timeline de experimentos e decisão de alavanca única
  com aprovação humana.
- **MP-26 — Wave W3:** cockpit do projeto e gate ponta a ponta com dados reais
  sanitizados.
- **Gate P7:** métrica, decisão, experimento e resultado são rastreáveis sem
  expor dados privados; @architect registra PASS.

### Fase P8 — Estabilização e versão estável

**Objetivo:** transformar o canário em release sustentada.

- **MP-27 — Hardening final:** repetir testes completos, E2E, acessibilidade,
  performance, privacidade, instalação limpa e recovery.
- **MP-28 — Publicação estável:** promover `next` para `latest` somente após o
  aceite do piloto e a resolução dos gates P1–P7 aplicáveis.
- **MP-29 — Operação pós-release:** monitoramento, matriz de incidentes,
  política de rollback, changelog e revisão após a primeira turma.
- **Gate P8:** release estável aprovada pelo PO, com evidência e plano de
  rollback acessíveis.

## 4. Dependências e caminho crítico

```text
P0
 ├─> P1 (CI e privacy gate)
 └─> P2 (piloto humano da Jornada)
       └─> P3 (integração e publicação npm)
             ├─> P4 (canário de alunos)
             │     └─> P5 (ambiente/auth definitivo)
             └─> P6 (direitos para distribuição Creative Factory)

P2 + P1 ──> P7 (Epic 19, em paralelo ao canário quando os dados forem aprovados)
P4 + P5 + P6 + P7 ──> P8 (versão estável)
```

## 5. Critérios de decisão

- **Não publicar `latest`** enquanto P1, P2 e P3 não estiverem verdes.
- **Não distribuir Creative Factory** enquanto P6 estiver em HOLD.
- **Não usar o modo demo** como prova de autenticação, tenancy ou segurança de
  uma turma.
- **Não contornar CI vermelho** com merge administrativo; se a infraestrutura
  do GitHub estiver indisponível, executar o mesmo gate em runner controlado e
  registrar o incidente até a recuperação do CI oficial.
- **Não iniciar Epic 19 com dados reais** antes de P2 e da decisão formal de
  escopo.

## 6. Próximas cinco ações

1. Corrigir a disponibilidade de runners e obter uma execução observável do
   workflow `quality`.
2. Atualizar a branch da Epic 21 sobre o `main` atual e abrir o PR de
   integração.
3. Reexecutar o piloto humano da Jornada com Pedro e fechar W4.4/W4.5.
4. Preparar a mudança de manifesto e publicar o primeiro canário npm com tag
   `next` após P1–P3.
5. Registrar a decisão de topologia dos alunos e abrir a autorização formal da
   Epic 19.

## 7. Evidência mínima por fase

Cada fase deve deixar no repositório: story atualizada, File List real, comando
executado, HEAD, resultado, limitações e decisão do gate. Evidências de UI e
logs devem ser sanitizadas; não versionar `.env`, tokens, dados reais ou paths
locais.
