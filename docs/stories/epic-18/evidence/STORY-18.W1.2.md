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

Os testes usam somente identificadores e payloads sintéticos; nenhuma entrada de
usuário ou segredo foi registrada.

## Gates executados

- Teste congelado antes da implementação: 3 falhas esperadas na baseline.
- Testes focados finais: 13/13 (`skill-runtime`) e 66/66 no recorte
  cliente + worker + endpoint SSE.
- Suíte Vitest integral: 76 arquivos passaram, 2 ignorados; 598 testes passaram,
  5 ignorados.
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
