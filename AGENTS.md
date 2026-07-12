# Ads Studio - instrucoes para agentes

Este repositorio privado contem o produto Academia Lendaria Ads Studio e as skills que ele opera.

## Fonte canonica

- As skills canonicas vivem em `.claude/skills/{nome}/SKILL.md`.
- `.agents/skills/` e um espelho literal para o Codex. Nunca mantenha alteracoes divergentes entre as duas arvores.
- O estado de cada cliente vive em `projetos/{slug}/` e nao deve ser versionado.

## Desenvolvimento

- Trabalhe a partir das stories em `docs/stories/`.
- Preserve o uso do Codex CLI local com autenticacao ChatGPT; nao introduza dependencia de chave da OpenAI.
- Rode catalogo, typecheck, lint, testes e builds antes de publicar mudancas.
- Mantenha a publicacao em plataformas de anuncios como acao humana explicita.
- Nao redistribua os assets da Creative Factory sem cumprir `THIRD_PARTY_NOTICES.md`.

## Aplicacao

O pacote executavel vive em `apps/academia-lendaria-ads-studio/`. Os scripts de launcher e catalogo assumem essa estrutura relativa e resolvem skills e dados a partir da raiz do repositorio.
