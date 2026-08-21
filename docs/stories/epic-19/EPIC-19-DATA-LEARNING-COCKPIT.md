# EPIC-19 - Cockpit de dados e ciclo de aprendizado

## Status

Draft. Fan-in de APP-17, APP-18 e PUB-17.

## Objetivo

Materializar no Studio o ciclo hipótese, decisão, ação humana e resultado
observado usando os contratos públicos da Aula 4 e preservando qualidade de
dados, revisão e privacidade.

## Arquitetura

```text
public weekly ledger -> private repository/projections
       -> quality-aware series
       -> experiment timeline
       -> single-lever proposal
       -> human decision
       -> next observed week
```

O contrato e a semântica são públicos; persistência, query e UX são privadas.
Agregações, thresholds e visual policies mutáveis ficam em
`data/data-cockpit.yaml`.

## Boundary

- Nenhuma métrica sem proveniência é completada.
- Nenhuma recomendação é tratada como decisão.
- Nenhuma decisão publica ou altera campanha.
- PII de comprador não é necessária para o cockpit.

## Stories

| Onda | Story | Entrega | Dependências |
|---|---|---|---|
| W1 | 19.W1.1 | Persistência e consulta do ledger | PUB-17.W1.2, APP-18.W2.1 |
| W1 | 19.W1.2 | Séries conscientes de qualidade | 19.W1.1, PUB-17.W2.3 |
| W2 | 19.W2.1 | Timeline de experimentos | 19.W1.1, APP-17.W2.1, PUB-17.W2.2 |
| W2 | 19.W2.2 | Alavanca única com decisão humana | 19.W1.2, 19.W2.1 |
| W3 | 19.W3.1 | Cockpit de dados | W1 e W2 |
| W3 | 19.W3.2 | Gate com dados reais sanitizados | 19.W3.1, APP-18.W3.1, PUB-17.W3.2 |

## Gate de conclusão

A epic só pode ficar `Done` quando o ciclo completo operar sobre dados reais
sanitizados, representar gaps honestamente e terminar em decisão humana
auditável sem qualquer mutação de plataforma.

