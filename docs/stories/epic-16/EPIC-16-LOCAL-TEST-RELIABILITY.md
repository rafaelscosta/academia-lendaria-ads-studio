# EPIC-16 - Confiabilidade do acesso local de teste

## Status

Done

## Objetivo

Manter uma credencial conhecida para testes locais sem destruir dados, expor
segredos ou remover o onboarding de primeiro operador das demais instalacoes.

## Boundary

- A garantia da conta exige opt-in persistente no `.env` local.
- O destino precisa ser um Supabase em loopback.
- O launcher nao pode apagar usuarios, workspaces, projetos ou campanhas.
- A senha nao aparece no readiness, logs ou respostas do launcher.

## Stories

| Story | Titulo | Status |
|---|---|---|
| 16.W1.1 | Credencial fixa e autorreparavel no launcher local | Done |
