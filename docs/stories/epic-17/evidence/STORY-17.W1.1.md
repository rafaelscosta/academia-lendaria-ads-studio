# Evidência - Story 17.W1.1

## Escopo e proveniência

- Baseline local: `3ac1dc3`.
- Ref pública consumida: `cohort-de-marketing@f989ce6`.
- ProjectBrief v1: `1.0.0`.
- SHA-256 do schema v1:
  `9d03852e9ad79272b1fcfa2a495e2fb285e0d224beaac15fc5be5d7c8939b231`.
- SHA-256 do schema 0.1.0:
  `0a8a632e7e958bd2ac129dad51ea1d8d6e860213e432967ebe0468f48d3a3b01`.
- Busca de PRs abertos: somente PR `#6`, sem cobertura de ProjectBrief ou
  `17.W1.1`; nenhum trabalho concorrente foi duplicado.

Nenhum payload real, PII, segredo ou path absoluto foi registrado nesta
evidência.

## Test-first

O commit `05f004e` congelou os casos de pin, geração reproduzível, v1 válido,
versão desconhecida, downgrade, proveniência, idempotência e reidratação.
Antes da implementação, o recorte executou 37 testes: 31 passaram e 6 falharam
pelas APIs ainda ausentes ou pela rejeição do envelope v1.

## Verificações finais

| Verificação | Resultado |
|---|---|
| Schemas privados vs artefatos públicos congelados | PASS, byte a byte |
| Fixtures públicas vendorizadas vs `cohort-de-marketing@f989ce6` | PASS, byte a byte |
| Testes focados de domínio/adapter/controller/store/UI | PASS, 86/86 |
| Corpus de caminhos canônicos | PASS, 120 positivos e 120 negativos |
| Full Vitest | PASS, 666 pass / 5 skip; 79 files pass / 2 skip |
| `catalog:generate` + `catalog:validate` | PASS, 31 skills / 41 edges / 31 parity |
| Duas regenerações consecutivas do módulo | PASS, SHA-256 `d9077f540940422d0c3f04e75de130d6ac9e991f4bd4571abdc1e3a705ce3de1` |
| Lint | PASS |
| Typecheck | PASS |
| Build cliente | PASS |
| Build servidor | PASS |
| `git diff --check` | PASS |
| Browser contract desktop 1280x900 | PASS, import v1, reload, A -> B -> A, logout/login, zero erros |
| Browser contract mobile 390x844 | PASS, import v1, reload, A -> B -> A, logout/login, zero erros |

O ambiente local executou Node `25.9.0`, enquanto o projeto declara Node
`22.x`; o `npm ci` registrou apenas `EBADENGINE`, sem falha ou vulnerabilidade.

## ACs exercitados

1. Pin de versão/ref/hash e reprodução byte a byte pelo generator.
2. Validação v1 antes de consulta/escrita e persistência de uma revisão.
3. Migração 0.1.0 determinística, origem por campo e estados de confirmação.
4. Retry de transporte sem duplicação de projeto, revisão ou artefato.
5. Conflito tipado e reconciliação pela revisão autoritativa.
6. Reidratação por nova sessão, troca de store e cache não autoritativo.

O self-review adicionou negativos para path absoluto, backslash, espaço,
traversal, RFC 3339 estrito e os tokens sensíveis da release; todos falham
antes de persistir. A fronteira canônica usa AJV 2020 + `ajv-formats` nas
versões pinadas, com exatamente os três formatos customizados publicados.

O QG Round 1 identificou extensão privada misturada ao contrato público e
prova insuficiente de retomada. A remediação criou o adapter one-way
`studio-legacy-extension/1.0.0`, executado antes da validação canônica. Somente
ele entende `artifacts`, `fact:` e `gap:`; entradas canônicas 0.1.0/v1 continuam
fail-closed. As origens `user`, `artifact`, `inferred` e `migration` são
preservadas sem remapeamento no envelope v1.

O smoke usa um **mock persistent workspace** em `localStorage`, explicitamente
rotulado na UI. Ele importa os módulos reais de validação, adapter e
materialização, mas não representa autenticação Supabase. A prova de integração
do componente confirma separadamente que um v1 válido chega à action do
workspace persistente e que um envelope inválido é bloqueado antes da action.

## Handoff

- Status do executor: `InReview`.
- Quality Gate: `@architect`, Round 2 solicitado após remediação do Round 1.
- Deploy: não aplicável (`deploy_type: none`).
- Epic state: não alterado nesta lane; reservado ao fan-in da wave.
