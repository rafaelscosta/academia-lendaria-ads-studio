# EPIC-13 - Governanca da publicacao da Ads Creative Factory

## Status

Done

## Objetivo

Transformar o candidato tecnico do Epic 12 em um pacote publicamente
redistribuivel, com licencas verificadas, autorizacao explicita do codigo,
verdict `PASS` e instalacao validada no repositorio publico alvo.

## Decisoes

1. Evidencia tecnica de licenca e autorizacao do proprietario sao gates distintos.
2. Fontes so entram no pacote com OFL exata, copyright e provenance verificaveis.
3. A autorizacao do codigo exige decisao registrada pelo accountable; o agente nao presume consentimento.
4. A publicacao ocorre somente quando `verify-public-creative-factory.mjs` emitir `PASS`.
5. O pack privado, o app e as evidencias proprietarias nunca entram no repositorio publico.

## Waves

### Wave 1 - Direitos e provenance

- 13.W1.1 - Materializar licencas e notices verificaveis das fontes.
- 13.W1.2 - Registrar a decisao de redistribuicao e a licenca do codigo.

Gate: todas as entradas do candidato publico possuem uma base de direitos
verificavel; nenhuma pendencia e convertida silenciosamente em liberacao.

### Wave 2 - Release publico

- 13.W2.1 - Gerar artefato `PASS`, publicar por PR e validar instalacao limpa.

Gate: clone limpo instala a skill, falha fechado sem pack e gera com fixture
sintetica por CLI; o repositorio publico nao contem termos ou ativos privados.

## Stories

| Story | Entrega | Status |
|---|---|---|
| 13.W1.1 | Font licenses, notices e provenance | Done |
| 13.W1.2 | Decisao de licenca e redistribuicao do codigo | Done |
| 13.W2.1 | Publicacao e validacao externa | Done |

## Dependencia externa

A story 13.W1.2 depende de uma declaracao explicita do accountable sobre a
licenca escolhida e a autorizacao para redistribuir os arquivos do motor.

## Estado atual

As fontes estao liberadas sob OFL-1.1 e o codigo publico foi autorizado sob
MIT. O verifier emite `PASS`, liberando a Wave 2 para publicacao externa.

## Resultado final

A release 2.0.0 foi mergeada em `marketingLendario/cohort-de-marketing` pelo
PR #4 e revalidada a partir da `main` remota. Evidencias em
`docs/stories/epic-13/EPIC-13-EVIDENCE.md`.
