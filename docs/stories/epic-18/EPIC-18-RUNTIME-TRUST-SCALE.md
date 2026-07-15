# EPIC-18 - Confiança, privacidade e escala do runtime

## Status

Done. Gate 0, W1 e W2 foram concluídos localmente; W3 passou o gate integrado
Round 3 e o QG3 independente em `98/100`, confiança alta e zero blockers, sem
deploy nem dados reais.

## Objetivo

Preparar o Studio para mais projetos e histórico reduzindo fan-out, duplicação de
transporte e amplificação de escrita, com retenção, redação e observabilidade
explícitas.

## Arquitetura

```text
UI projections -> repository -> persistence
       |
       +-> SSE primary -> polling failover
       |
       +-> append-efficient journal -> retention/redaction
       |
       +-> correlated observability
```

Valores mutáveis de timeout, backoff, retenção e thresholds pertencem a
`data/runtime-governance.yaml` validado por schema.

## Não regressão

Os planos 001, 002, 003 e 005 são baseline: terminal CAS, promoção atômica,
binding de projeto e remoção de endpoints legados não serão reimplementados nem
enfraquecidos.

## Stories

| Onda | Story | Entrega | Dependências | Status |
|---|---|---|---|---|
| W1 | 18.W1.1 | Hidratação por projeções | Gate 0 | Done |
| W1 | 18.W1.2 | Stream primário e polling fallback | Gate 0 | Done |
| W1 | 18.W1.3 | Journal eficiente | Gate 0 | Done |
| W2 | 18.W2.1 | Retenção de evidências | 18.W1.3 | Done |
| W2 | 18.W2.2 | Redação central | 18.W2.1 | Done |
| W2 | 18.W2.3 | Composition root e observabilidade | 18.W1.1, 18.W1.2, 18.W2.1, 18.W2.2 | Done |
| W3 | 18.W3.1 | Gate de escala/recovery/segurança | W1 e W2 | Done |

## Gate de conclusão

A epic só pode ficar `Done` quando métricas antes/depois demonstrarem melhora,
os cenários de falha preservarem corretude e os scans provarem minimização de
dados em evidências e logs.

Gate satisfeito: W3 comprovou volumes, budgets, recovery forward, segurança e
privacidade; QG3 aprovou o review target limpo com zero blockers.
