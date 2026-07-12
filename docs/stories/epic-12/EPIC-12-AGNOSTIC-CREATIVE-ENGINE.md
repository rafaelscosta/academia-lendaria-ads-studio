# EPIC-12 - Motor agnostico da Ads Creative Factory

## Status

Done (implementation) / HOLD_RIGHTS (public release)

## Objetivo

Separar o motor reutilizavel de criativos dos dados, identidade, pessoas e
ativos privados da Academia Lendaria. O resultado deve operar pelo mesmo
contrato no CLI e no painel, aceitar packs externos fail-closed e gerar um
pacote publicavel sem marcas, fotos ou defaults proprietarios.

## Decisoes de arquitetura

1. `.claude/skills/ads-creative-factory/` e o pacote publico e agnostico.
2. `brand-packs/academia-lendaria/` e privado e injetado explicitamente.
3. Nenhuma marca, pessoa, cor, fonte, copy ou caminho privado e default do motor.
4. Brand e persona packs possuem schema versionado, validacao fail-closed e paths confinados.
5. CLI e painel usam o mesmo request, runner, manifest e outputs em `projetos/{slug}/`.
6. Publicacao so recebe PASS com inventario de licencas, leak scan e E2E de duas marcas sinteticas.

## Fora de escopo

- Publicar no repositorio publico antes do gate de direitos e redistribuicao.
- Automatizar publicacao ou gasto em Meta Ads.
- Preservar compatibilidade silenciosa com configuracoes sem `brand_pack`.

## Waves

### Wave 1 - Boundary e contratos

- 12.W1.1 - Extrair o pack privado e criar manifest de publicacao.
- 12.W1.2 - Criar schemas e loader fail-closed de brand/persona packs.

Gate: o motor nao contem ativos privados e dois packs sinteticos passam pelo
mesmo loader sem estado compartilhado.

### Wave 2 - Runtime e superficies

- 12.W2.1 - Remover hardcodes de marca, pessoa e estilo do runtime.
- 12.W2.2 - Unificar CLI, painel e diagnostico de dependencias.

Gate: CLI e painel executam o mesmo contrato agnostico e o pack Academia e
selecionado somente por configuracao explicita.

### Wave 3 - Prova de publicacao

- 12.W3.1 - Executar E2E multibrand, leak scan, licencas e build publicavel.

Gate: pacote limpo, testes completos e evidencia reproduzivel; qualquer
pendencia juridica produz HOLD, nunca um falso PASS.

## Stories

| Story | Entrega | Status |
|---|---|---|
| 12.W1.1 | Boundary publico/privado e manifest | Done |
| 12.W1.2 | Schemas e loader de packs | Done |
| 12.W2.1 | Runtime sem hardcodes | Done |
| 12.W2.2 | Paridade CLI/painel e doctor | Done |
| 12.W3.1 | E2E multibrand e release gate | Done |

## Gate final

1. Nenhum arquivo publicavel contem `Academia Lendaria`, nomes de professores,
   fotos, logos ou referencias privadas.
2. Dois packs sinteticos produzem outputs distintos sem bleed de configuracao.
3. O pack privado preserva a operacao existente no app sem ser empacotado.
4. Testes Python, Node, typecheck, lint, build e E2E aplicaveis passam.
5. O artefato de release lista arquivos, hashes, licencas e verdict objetivo.

## Resultado final

Os cinco gates tecnicos foram atendidos. O motor aceita packs externos,
mantem o pack privado fora do candidato publico e opera pelo mesmo contrato no
CLI e no painel. O release publico permanece bloqueado por direitos de
redistribuicao e notices de fontes, com verdict `HOLD_RIGHTS` fail-closed.

Evidencias: `docs/stories/epic-12/EPIC-12-EVIDENCE.md`.
