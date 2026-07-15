# Evidência - STORY-18.W1.2

## Escopo validado

Execução local sobre `4b9192c`, sem push, PR, merge ou deploy. O PR #6 aberto
cobre o hardening já incorporado à baseline e não cobre esta story.

## Matriz de transporte

| Cenário | Baseline | Resultado |
|---|---|---|
| SSE saudável | Polling iniciado incondicionalmente; 2 consultas no intervalo observado | 0 consultas enquanto `open` e heartbeat permanecem válidos |
| Perda de heartbeat | Sem estado explícito de degradação | Estado `degraded`, polling iniciado e reconexão agendada |
| Reconexão | Stream encerrado sem retomada | Nova conexão usa `cursor=7`; polling para após `open` |
| Replay | Sem ids ou janela de replay | Eventos recebem ids monotônicos; cursor `1` reproduz somente `2` e posteriores |
| Duplicação | Sem deduplicação por id | Evento `9` entregue uma vez após reconexão |
| Terminal concorrente | Poll e SSE concorrentes permanentemente | Callback terminal observado exatamente uma vez |
| Configuração | Literais dispersos | Políticas tipadas e validadas no cliente e no BFF |

## Remediação do QG Round 1

- Cada `EventSource` recebe uma geração. Todos os listeners (`open`,
  `heartbeat`, `cursor-reset`, `snapshot`, `progress`, `done` e `error`) e o
  timer de heartbeat ignoram callbacks de fontes antigas. Um teste adversarial
  dispara todos esses eventos na fonte anterior depois da reconexão e prova que
  ela não altera saúde, polling, cursor, terminal ou a fonte corrente.
- O cursor aceita somente decimal canônico no intervalo seguro de JavaScript.
  Cliente, BFF e barramento rejeitam valores fracionários, não canônicos,
  negativos ou acima de `Number.MAX_SAFE_INTEGER`; ids duplicados ou regressivos
  não avançam o cursor. Exaustão da sequência é recusada antes de publicar.
- Cursor à frente da janela produz `cursor-reset` explícito no stream e retoma
  do watermark conhecido. Query e `Last-Event-ID` incompatíveis retornam 400;
  cursor inválido também retorna 400 sem coerção silenciosa.
- O teste de integração usa o endpoint SSE real e cobre `id`, cursor por query,
  `Last-Event-ID`, replay, heartbeat, cursor inválido, reset, queda da conexão e
  reconexão.
- Todos os timers são inteiros seguros entre 1 e 2.147.483.647 ms e
  `reconnectBaseDelayMs <= reconnectMaxDelayMs`. A matriz testa zero,
  fracionário e valor acima do máximo em cada campo, além de base maior que max.

Os testes usam somente identificadores e payloads sintéticos; nenhuma entrada de
usuário ou segredo foi registrada.

## Gates executados

- Teste congelado antes da implementação: 3 falhas esperadas na baseline.
- Testes focados finais: 84/84 no recorte cliente + worker + endpoint SSE.
- Suíte Vitest integral: 615 testes passaram, 5 foram ignorados e 1 teste
  Playwright alheio à story (`carousel-production/renderer.test.ts`) excedeu o
  timeout fixo de 20 s em cold start, tanto no modo paralelo quanto serial.
  Executado isoladamente após o warm-up, o mesmo arquivo passou: 13 testes e
  2 ignorados. Nenhum arquivo fora da allow-list foi alterado para ocultar a
  instabilidade ambiental.
- Catálogo: 31 skills, 41 arestas, 31 em full parity; espelho canônico verificado.
- Typecheck: passou.
- ESLint: passou.
- Build do servidor: passou.
- Build do frontend: passou.
- Smoke Playwright do preview: HTTP 200, título correto, 2 filhos no `#root`,
  nenhum `pageerror`.

## Observações de ambiente

- A instalação encontrou zero vulnerabilidades.
- O host executou Node 25.9.0, enquanto o pacote declara Node 22.x; o aviso de
  engine não impediu nenhum gate local.
- O deploy é `none`; publicação permanece bloqueada pelo Gate 0 local.
