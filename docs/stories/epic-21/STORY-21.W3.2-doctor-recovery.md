---
status: Done
story_id: "21.W3.2"
title: "Doctor e recuperação de dependências"
epic: 21
wave: "W3"
executor: "@dev"
quality_gate: "@qa"
depends_on: ["21.W1.1"]
---

# STORY-21.W3.2 — Doctor e recuperação de dependências

Diagnosticar Node 22, npm, Docker, Supabase CLI, Codex CLI, portas, permissões
e configuração, distinguindo bloqueios obrigatórios de capacidades opcionais.

Acceptance criteria:

- [x] saída humana e JSON têm o mesmo contrato.
- [x] cada bloqueio possui causa e próximo comando seguro.
- [x] secrets são redigidos.
- [x] o diagnóstico não inicia serviços nem altera arquivos.

## Tasks

- [x] Adicionar check obrigatório de npm e checks opcionais de Supabase, Codex e Docker.
- [x] Verificar disponibilidade das portas web/BFF configuradas sem iniciar processos.
- [x] Verificar permissões de leitura/escrita sem criar arquivos de teste.
- [x] Emitir `blocked`, `degraded` e `ready` com causa e recuperação segura.
- [x] Preservar saída JSON/humana derivada do mesmo objeto de diagnóstico.
- [x] Validar que nenhum valor secreto é lido ou serializado, inclusive em falhas de probes.
- [x] Cobrir portas ocupadas, redação, equivalência de saída e ausência de mutações.

## File list

| Arquivo | Operação |
|---|---|
| `packages/marketing-studio/src/cli.mjs` | MODIFY — checks de npm, portas, permissões, Docker, Supabase, Codex e recuperação |
| `packages/marketing-studio/src/cli.test.mjs` | MODIFY — testes de portas, segredos, contrato humano/JSON e somente leitura |
| `docs/stories/epic-21/STORY-21.W3.2-doctor-recovery.md` | MODIFY — fechamento e evidências |

## Dev Agent Record

- `doctor` continua read-only: apenas testa PATH, permissões e sockets locais.
- Portas ocupadas são bloqueios acionáveis com causa e comando seguro de recuperação; não encerra processos desconhecidos.
- Dependências opcionais ausentes não impedem o diagnóstico completo.
- O contrato humano/JSON é o mesmo conjunto de checks; bloqueios carregam `cause`,
  `recovery` e `nextCommand`, e nenhum segredo é incluído na resposta.

## QG Report

**Veredito:** PASS.

| Comando | Resultado |
|---|---|
| `npm test --prefix packages/marketing-studio` | PASS — 11 testes |
| `npx marketing-studio doctor --json` em projeto temporário | PASS — diagnóstico estruturado e código não-zero somente por bloqueios reais |
| Teste de porta ocupada com probe injetado | PASS — causa, recuperação e próximo comando seguro |
| Teste de segredo em versão/erro de comando | PASS — stdout/stderr não são serializados |
| Comparação JSON/humano e snapshot de configuração | PASS — contrato equivalente e sem mutação |

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-17 | Codex — executor do gate W3.2 | Ampliado doctor com npm/portas/permissões/Docker/Supabase/Codex, recuperação acionável, redação de secrets, testes e contrato seguro; story promovida para Done. |
