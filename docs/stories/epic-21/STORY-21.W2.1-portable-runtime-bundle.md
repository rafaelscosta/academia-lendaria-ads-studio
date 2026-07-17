---
status: Done
story_id: "21.W2.1"
title: "Bundle portátil do frontend e BFF"
epic: 21
wave: "W2"
executor: "@dev"
quality_gate: "@architect"
depends_on: ["21.W1.1"]
---

# STORY-21.W2.1 — Bundle portátil do frontend e BFF

Separar a raiz do pacote, a raiz do projeto do aluno e a raiz de dados do
runtime. O bundle deve iniciar sem `../../apps` e sem checkout do monorepo.

Acceptance criteria:

- [x] `prepack` gera bundle reprodutível e versionado.
- [x] frontend e BFF resolvem assets/contracts a partir do runtime instalado.
- [x] configuração de Supabase do aluno é injetada sem secrets no bundle.
- [x] pack scan comprova ausência de dados privados.

## Tasks

- [x] Criar `prepack` determinístico para construir o frontend, transpilar o BFF e copiar somente contratos/runtime autorizados.
- [x] Gerar `runtime/manifest.json` com versão, arquivos e hashes SHA-256.
- [x] Introduzir contrato público de configuração com URL/chave anon, mantendo secrets fora do bundle.
- [x] Adicionar scanner de conteúdo/caminho privado e testes do contrato de configuração.
- [x] Validar teste unitário, prepack, pack scan e `npm pack --dry-run`.

## File list

| Arquivo | Operação |
|---|---|
| `packages/marketing-studio/package.json` | MODIFY — versão alpha.2, scripts prepack/scan e dependências BFF |
| `packages/marketing-studio/scripts/prepack.mjs` | ADD — build/cópia/hash do runtime |
| `packages/marketing-studio/scripts/pack-scan.mjs` | ADD — gate de privacidade do bundle |
| `packages/marketing-studio/src/public-runtime-config.mjs` | ADD — normalização/materialização da config pública |
| `packages/marketing-studio/src/public-runtime-config.schema.json` | ADD — schema público |
| `packages/marketing-studio/src/public-runtime-config.test.mjs` | ADD — testes de segurança/configuração |
| `packages/marketing-studio/runtime/*` | GENERATED — frontend/BFF/contratos empacotáveis |
| `packages/marketing-studio/src/cli.mjs` | MODIFY — descoberta do manifesto/runtime |
| `apps/academia-lendaria-ads-studio/index.html` | MODIFY — carrega configuração pública externa |
| `apps/academia-lendaria-ads-studio/src/lib/supabase.ts` | MODIFY — resolve somente valores públicos em runtime |
| `apps/academia-lendaria-ads-studio/public/marketing-studio-config.js` | ADD — placeholder data-only do app |

## Dev Agent Record

- O bundle foi construído a partir do app local e materializado em `packages/marketing-studio/runtime` sem referência operacional a `../../apps` no runtime instalado.
- O prepack produz 166 arquivos de runtime, incluindo frontend, BFF transpilado, módulos `.mjs` auxiliares, contratos e manifest com hashes.
- O scanner encontra os arquivos de runtime e nenhum caminho/valor privado; secrets de servidor não são copiados.
- A configuração pública é limitada a `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` e `VITE_BFF_URL`; chaves de serviço e tokens não entram no bundle.

## QG Report

**Veredito:** PASS para W2.1.

| Comando | Resultado |
|---|---|
| `npm test --prefix packages/marketing-studio` | PASS — 9 testes |
| `npm run prepack --prefix packages/marketing-studio` | PASS — runtime com 166 arquivos |
| `npm run pack:scan --prefix packages/marketing-studio` | PASS — sem caminhos/valores privados |
| `cd packages/marketing-studio && npm pack --dry-run` | PASS — tarball alpha.2, 178 arquivos, aproximadamente 1.7 MB |

O ciclo `start/stop` continua explicitamente reservado à W2.2; este gate valida apenas a materialização e a segurança do artefato.

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-17 | Codex — executor do gate W2.1 | Implementado e validado bundle portátil, contratos públicos, manifest/hash e pack scan; story promovida para Done. |
