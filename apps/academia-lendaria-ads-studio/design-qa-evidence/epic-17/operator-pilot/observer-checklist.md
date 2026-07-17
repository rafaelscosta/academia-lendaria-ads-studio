# Checklist do observador

## Antes da sessão

- [ ] Operador-alvo escolhido por responsável humano; nenhuma PII no Git.
- [ ] Projeto de exercício autorizado, sanitizado e sem segredo.
- [ ] Script de consentimento lido integralmente.
- [ ] Consentimento explícito obtido e referenciado por ID opaco fora do Git.
- [ ] Pessoa informada de que pode interromper ou retirar consentimento.
- [ ] Gravação desabilitada; somente notas sanitizadas serão versionadas.
- [ ] Desktop e mobile disponíveis; publicação Meta desabilitada.
- [ ] `operator-pilot.json` ainda está `pending`.
- [ ] `po-decision.json` ainda está `pending`.

## Durante a sessão

- [ ] Não orientar, apontar, corrigir ou executar ações.
- [ ] Registrar início e fim somente após a sessão existir.
- [ ] Registrar duração por etapa sem estimar lacunas.
- [ ] Registrar bloqueios, hesitações e pedidos de ajuda literalmente.
- [ ] Encerrar a validade independente se qualquer assistência for fornecida.
- [ ] Não converter erro, abandono ou assistência em conclusão bem-sucedida.
- [ ] Não capturar identidade, contato, tela privada, segredo ou gravação bruta.

## Depois da sessão

- [ ] Oferecer retirada do consentimento antes de persistir notas sanitizadas.
- [ ] Substituir referências pessoais por IDs opacos.
- [ ] Classificar findings em `blocker`, `pre-go-live` ou `backlog`.
- [ ] Conferir as sete etapas, desktop/mobile, reload e assistência.
- [ ] Rodar o validador e privacy gate.
- [ ] Entregar o registro ao PO sem sugerir decisão.
- [ ] PO humano preencher decisão, racional e follow-ups quando aplicável.
- [ ] Manter epic state intocado até fan-in autorizado.
