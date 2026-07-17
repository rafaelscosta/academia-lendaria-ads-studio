# EPIC-17 - Jornada operacional completa do aluno

## Status

Em progresso na W4. W1, W2 e W3 estão concluídas; a remediação da W4 está em
revisão. `17.W4.4` cobre a observabilidade da execução e o preenchimento inline
solicitado no piloto, mas ainda está `InReview` porque o projeto visual usado
no piloto não tem snapshot público válido, apesar da suíte completa estar
verde.
O veredito global continua `NO_GO` até esses bloqueios serem resolvidos e a
sessão humana repetir a jornada.

## Objetivo

Levar um operador não técnico de novo projeto até decisão semanal registrada,
com estado persistente, próxima ação explicável, revisão humana e recovery.

## Boundary

- O Studio consome contratos públicos versionados; não mantém fork sem versão.
- Execução pode preparar propostas e artefatos, mas decisões e publicação são humanas.
- Estado autoritativo vem do repositório persistente, não de cache visual.
- O core flow deve funcionar sem assistência de desenvolvimento.

## Fluxo

```text
ProjectBrief v1 -> readiness -> skill run -> proposal/artifact
      -> human review -> campaign -> weekly operation -> decision
```

## Stories

| Onda | Story | Entrega | Dependências |
|---|---|---|---|
| W1 | 17.W1.1 | Intake e retomada com ProjectBrief v1 | Gate 0, 16.W1.1 pública |
| W1 | 17.W1.2 | Jornada e próxima skill determinísticas | 17.W1.1, 16.W2.3 pública |
| W2 | 17.W2.1 | Timeline de revisão humana | 17.W1.1 |
| W2 | 17.W2.2 | Recovery da jornada | 17.W1.2, 17.W2.1, APP-18.W1.2 |
| W2 | 17.W2.3 | Acessibilidade dos fluxos críticos | 17.W1.2, 17.W2.1 |
| W3 | 17.W3.1 | E2E integrado | W2 |
| W3 | 17.W3.2 | Piloto com operador real | 17.W3.1 |
| W4 | 17.W4.1 | Provisionamento persistente antes da Jornada | 17.W3.2 |
| W4 | 17.W4.2 | Requisitos públicos compreensíveis | 17.W4.1 |
| W4 | 17.W4.3 | Arquivamento seguro de projetos | 17.W4.1 |
| W4 | 17.W4.4 | Execução observável e preenchimento inline | 17.W4.2, 17.W4.3 |

## Ordem de dispatch da W1

1. `17.W1.1` após o contrato público `16.W1.1` estar congelado e verificável.
2. `17.W1.2` somente após `17.W1.1` e a readiness pública `16.W2.3` estarem concluídas.

As duas stories compartilham `scripts/generate-skill-catalog.mjs`; portanto a W1
é sequencial mesmo que a maior parte dos arquivos de domínio seja distinta.

## Gate de conclusão

A epic só pode ficar `Done` quando a mesma jornada passar em desktop/mobile,
sobreviver aos cenários de recovery e for concluída por operador-alvo sem ajuda
de desenvolvimento.
