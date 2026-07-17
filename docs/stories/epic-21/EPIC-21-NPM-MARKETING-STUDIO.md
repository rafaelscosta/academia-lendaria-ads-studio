---
epic_id: 21
title: "Marketing Studio distribuível por npm"
status: In progress
owner: cohort-marketing
accountable: "Pedro Valério"
created: 2026-07-17
---

# EPIC-21 — Marketing Studio distribuível por npm

## Objetivo

Permitir que um aluno instale e opere o Marketing Studio no próprio projeto
com um comando npm previsível, sem clonar o monorepo, copiar arquivos
manualmente ou depender de paths internos do repositório de desenvolvimento.

## Resultado esperado

```bash
npm install --save-dev marketing-studio
npx marketing-studio init
npx marketing-studio doctor
npx marketing-studio start
```

## Waves e stories

### W1 — Fronteira do pacote e CLI

- `21.W1.1` — Manifesto npm, CLI, `init`, `doctor`, `status` e contrato de configuração.

### W2 — Runtime portátil

- `21.W2.1` — Bundle do frontend/BFF e resolução independente de `repoRoot`.
- `21.W2.2` — `start`/`stop` seguros, portas e persistência de estado.

### W3 — Instalação do aluno

- `21.W3.1` — Bootstrap de projeto, migrations e `.env.example` sem sobrescrita.
- `21.W3.2` — Diagnóstico de Node, Docker, Supabase e Codex com recuperação guiada.

### W4 — Release npm

- `21.W4.1` — Pipeline de pack, scan de segredos, provenance e canary.

### W5 — Piloto e operação

- `21.W5.1` — E2E de instalação limpa e piloto com Pedro.

## Fora de escopo inicial

- iniciar serviços automaticamente durante `npm install`;
- incluir tokens, `.env`, dados reais ou artefatos de alunos;
- publicar materiais privados sem decisão de licença e canal de distribuição;
- suportar Node diferente da versão homologada sem uma story própria.

## Gates do epic

1. Um projeto vazio instala o pacote e recebe uma configuração mínima idempotente.
2. O CLI nunca sobrescreve `.env`, `projetos/` ou configuração existente sem confirmação explícita.
3. O runtime não depende de `../../apps`, de um checkout do monorepo ou de paths absolutos.
4. Falhas de dependências exibem causa, impacto e próximo comando de recuperação.
5. Pack, instalação limpa, testes e scan de conteúdo passam antes de publicar.
6. Pedro valida o fluxo completo em um projeto real antes da versão estável.
