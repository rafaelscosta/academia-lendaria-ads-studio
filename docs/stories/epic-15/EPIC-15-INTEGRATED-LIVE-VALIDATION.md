# EPIC-15 - Validacao integrada ao vivo da Creative Factory

## Status

Done

## Objetivo

Fechar a ultima lacuna de go-live em um unico fluxo verificavel: o operador cria
um Brand Pack no painel, usa exatamente esse pack em uma geracao real via Codex
CLI, revisa os criativos e promove a selecao para o projeto.

## Boundary

- O fluxo usa somente dados sinteticos e a sessao local autenticada do Codex.
- Nenhum executor de geracao pode ser substituido por stub.
- A publicacao em plataforma de anuncios permanece fora do escopo.
- O piloto humano externo continua sendo uma validacao de campo posterior, nao
  um requisito para provar a integracao tecnica.

## Acceptance Criteria

1. Um Brand Pack e criado, revisado, salvo e ativado pelo painel.
2. O job real recebe o mesmo `brand_pack.id` e o path confinado do projeto.
3. O runner retorna `codex-cli-image-gen` e ao menos um PNG revisavel.
4. A interface exibe imagem, legenda, CTA e descricao de link.
5. O operador seleciona somente itens aprovados pelo gate e promove o pacote.
6. Manifesto, legendas e PNGs promovidos existem no projeto e conferem por hash.
7. Estado aprovado sobrevive na revisao persistida da campanha.
8. Evidencias nao contem senha, segredo ou path absoluto do checkout.

## Stories

| Story | Titulo | Status |
|---|---|---|
| 15.W1.1 | Fluxo integrado Brand Pack ate promocao real | Done |
