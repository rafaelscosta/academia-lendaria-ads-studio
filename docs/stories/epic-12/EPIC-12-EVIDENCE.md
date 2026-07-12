# Epic 12 - Evidencias do motor agnostico

## Resultado

- Implementacao tecnica: `Done`.
- Veredito de publicacao: `HOLD_RIGHTS`.
- Publicacao automatica: nao executada.
- Autenticacao de geracao: sessao local do Codex via ChatGPT, sem chaves de API.

## Gates executados

| Gate | Resultado |
|---|---|
| Python Ads Creative Factory | 90 testes passaram |
| Node/Vitest | 544 passaram, 5 ignorados |
| TypeScript | `npm run typecheck` passou |
| ESLint | `npm run lint` passou |
| Build web | `npm run build` passou |
| Build servidor | `npm run build:server` passou |
| Catalogo de skills | 31 skills, 41 edges, 31 full-parity; espelho verificado |
| E2E CLI + painel | 2 marcas x 2 viewports passaram |
| Verificador publico | `HOLD_RIGHTS`, sem falhas tecnicas |

## Prova multibrand

O E2E executou o motor Python com `brand-alpha` e `brand-beta`, produziu PNG e
legenda distintos, persistiu cada manifest no banco local e abriu a tela real
de criativos com Playwright em desktop e mobile. As quatro execucoes confirmam:

- imagem carregada em 1080x1350;
- pack selecionado visivel na revisao;
- catalogo dinamico com 3 brand packs e 3 persona packs, sem paths expostos;
- ausencia de overflow horizontal;
- zero erro de console e zero request failure;
- revisao humana presente e publicacao automatica ausente.

O inventario publico possui 37 arquivos (36 fontes allow-listed mais o manifest
gerado) e hash deterministico
`ed8895b687b6c65b2749ec36ed00b3bb005b482c3dd0e0b32a63b921695cb6ae`.
Leak, secret, path absoluto e EXIF scans retornaram zero achados.

## Geracao real por Codex

Duas chamadas reais de `codex exec --ephemeral` com `image_gen` produziram
candidatos visualmente distintos. `OPENAI_API_KEY`, `CODEX_API_KEY` e
`ANTHROPIC_API_KEY` foram removidas do ambiente filho. As copias de evidencia
tiveram metadados removidos e seus hashes estao em
`docs/qa/evidence/epic-12/real-codex-evidence.json`.

## Arquivos de evidencia

- `docs/qa/evidence/epic-12/release-verdict.json`
- `docs/qa/evidence/epic-12/e2e.json`
- `docs/qa/evidence/epic-12/brand-alpha-desktop.png`
- `docs/qa/evidence/epic-12/brand-alpha-mobile.png`
- `docs/qa/evidence/epic-12/brand-beta-desktop.png`
- `docs/qa/evidence/epic-12/brand-beta-mobile.png`
- `docs/qa/evidence/epic-12/brand-alpha-ai.png`
- `docs/qa/evidence/epic-12/brand-beta-ai.png`

## Bloqueio remanescente

O motor nao pode ser publicado no repositorio publico enquanto os 36 arquivos
do candidato nao tiverem permissao de redistribuicao registrada. As quatro
fontes estao identificadas como OFL-1.1, mas ainda exigem os notices e textos
upstream exatos. O gate falha fechado e nunca converte essa pendencia em PASS.
