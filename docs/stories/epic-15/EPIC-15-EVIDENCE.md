# Epic 15 - Evidencia da validacao integrada ao vivo

Data: 2026-07-12

## Veredito

PASS. Um Brand Pack criado e ativado no painel alimentou uma geracao real pelo
Codex CLI; os dois criativos foram revisados, selecionados e promovidos na mesma
sessao. O estado final, os PNGs e as legendas foram materializados e conferidos.

## Cadeia comprovada

1. Playwright autenticou o operador sintetico e persistiu dois finalistas.
2. O painel criou e ativou `marca-integrada-epic-15` a partir do `DESIGN.md`.
3. O job `b2295c21-16db-4c81-8acd-033855ddd8e9` recebeu esse mesmo pack pelo
   path `projetos/story-8-w3-1-traffic-pilot/brand-pack`.
4. O runner normal executou `factory.py` e `codex exec --ephemeral`, retornando
   o modelo publico `codex-cli-image-gen`.
5. Dois itens feed 1080x1350 passaram pelo gate e apareceram no painel com
   imagem, legenda, CTA e descricao de link.
6. O operador sintetico selecionou os dois itens e promoveu o pacote.
7. A revisao 5 persistiu `approved`; manifesto, legendas e PNGs conferiram por
   hash antes da limpeza da fixture.

## Defeito encontrado e resolvido

A primeira inspecao visual detectou headline e CTA escuros sobre o arquetipo
`dark_editorial`. O pack tinha origem clara e seu `foreground` escuro era usado
literalmente no tema escuro. Alem disso, contraste insuficiente produzia apenas
`warn`, ainda aprovavel pela revisao final.

Correcao aplicada na versao 2.1.1:

- o motor deriva `surface` e cores de texto acessiveis por tema;
- cores declaradas pelo pack que atingem AA continuam prioritarias;
- preto/branco neutros aparecem somente se nenhuma cor declarada atingir 4.5;
- contraste abaixo do minimo passou a emitir `fail` bloqueante;
- testes cobrem pack de origem clara em tema claro/escuro e gate insuficiente.

Na execucao final, os contrastes foram 18.204 e 16.391.

## Artefatos finais

| Artefato | SHA-256 |
|---|---|
| Brand Pack | `979deb54a46c9ce344cab9265bd3a31769c01b4038bfa8d2c2d2176ea95afbe6` |
| Manifesto aprovado | `f39f2cd2d468c774f69c4890fcad33ffe13d125d25edb819777926225771addc` |
| Legendas | `9ac60b48820dbab977b760881b6a00c01f77ccd17e1e505004ae685d8de97a29` |
| Criativo 1 | `d9f1ade958665d2705a79f7fc198c46a3606a9087af65fa9ac7b620eab154228` |
| Criativo 2 | `8b15592886332c0b488d656f8fbe2002e04d4e76ec3ef3abc07ad38e8010a03d` |

Evidencias reproduziveis:

- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-15/run.json`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-15/integrated-review.png`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-15/integrated-approved.png`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-15/generated/*.png`

## Gates

| Gate | Resultado |
|---|---|
| Fluxo Playwright integrado | PASS |
| Codex CLI real | PASS |
| Contraste minimo 4.5 | PASS, 18.204 e 16.391 |
| Persistencia aprovada | PASS, revisao 5 |
| Assets 1080x1350 + hashes | PASS, 2/2 |
| Suite Python | PASS, 98/98 |
| Suite JS/TS | PASS, 550; 5 skipped preexistentes |
| Catalogo | PASS, 31 skills full-parity |
| Typecheck e ESLint | PASS |
| Build web e server | PASS |
| Privacy gate | PASS |
| Mirror `.claude` / `.agents` | PASS |

## Limites preservados

- Nenhum anuncio foi publicado automaticamente.
- Nenhuma chave de API foi introduzida ou exigida.
- O fluxo usou dados sinteticos; um piloto humano externo permanece opcional
  para pesquisa de usabilidade, nao como lacuna tecnica desta integracao.
