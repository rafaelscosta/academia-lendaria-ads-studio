# EPIC-14 - Onboarding de Brand Pack para operadores nao tecnicos

## Status

Done

## Objetivo

Eliminar a edicao manual de JSON e paths na ativacao da Ads Creative Factory.
O operador parte de um `DESIGN.md` confirmado, revisa uma previa da identidade,
declara os direitos dos ativos e salva um Brand Pack v1 em
`projetos/{slug}/brand-pack/`. O mesmo pack deve funcionar pelo CLI e pelo
painel, sem default silencioso de cliente.

## Decisoes

1. O builder canonico e CLI-first e vive dentro da skill publica.
2. O painel chama o mesmo builder; nao reimplementa a conversao de identidade.
3. O `DESIGN.md` e sempre preservado como fonte de provenance dentro do pack.
4. Direitos nunca sao presumidos: packs de projeto nascem como nao
   redistribuiveis e exigem declaracao explicita do operador.
5. O pack vive no projeto e o runner recebe uma referencia explicita e
   confinada; nenhuma identidade global e inferida.
6. Preview e validacao acontecem antes da persistencia.

## Waves

### Wave 1 - Contrato e builder CLI

- 14.W1.1 - Converter `DESIGN.md` e ativos opcionais em Brand Pack v1 validado.

Gate: o comando gera `pack.json`, source, preview e relatorio deterministico;
entradas invalidas ou direitos ausentes falham fechado.

### Wave 2 - Ponte local e interface

- 14.W2.1 - Persistir e descobrir o pack por projeto no BFF local.
- 14.W2.2 - Conduzir preview, declaracao de direitos e ativacao no painel.

Gate: nenhuma edicao de JSON ou path absoluto e necessaria; o pack salvo aparece
selecionado e pode ser consumido pelo runner existente.

### Wave 3 - Paridade e campo

- 14.W3.1 - Provar CLI/painel, recuperacao e layout desktop/mobile.

Gate: pack criado pelo painel passa no doctor, e usado pelo mesmo contrato no
CLI e no runner, e possui evidencias reproduziveis sem segredo ou path absoluto.

## Stories

| Story | Entrega | Status |
|---|---|---|
| 14.W1.1 | Builder CLI deterministico | Done |
| 14.W2.1 | Service e API de packs por projeto | Done |
| 14.W2.2 | Onboarding visual no painel | Done |
| 14.W3.1 | Gate de paridade e evidencia de campo | Done |

## Resultado final

O fluxo foi implementado e validado ponta a ponta. Evidencias, hashes e gates
estao consolidados em `EPIC-14-EVIDENCE.md`.

## Fora de escopo

- Publicar anuncios automaticamente.
- Presumir licenca redistribuivel de logos, fotos ou fontes do operador.
- Criar likeness de pessoa sem persona pack e autorizacao separada.
- Alterar o contrato v1 de geracao dos criativos.
