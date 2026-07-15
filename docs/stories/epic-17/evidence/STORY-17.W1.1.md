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
| Testes focados de domínio/controller/UI | PASS, 38/38 |
| Full Vitest | PASS, 640 pass / 5 skip; 78 files pass / 2 skip |
| `catalog:generate` + `catalog:validate` | PASS, 31 skills / 41 edges / 31 parity |
| Lint | PASS |
| Typecheck | PASS |
| Build cliente | PASS |
| Build servidor | PASS |
| `git diff --check` | PASS |
| Chromium desktop 1440x900 | PASS, HTTP 200, zero page errors |
| Chromium mobile 390x844 | PASS, HTTP 200, zero page errors |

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
traversal e tokens sensíveis; todos falham antes de persistir. IDs legados
`fact:` e `gap:` são aceitos somente na entrada 0.1.0 e materializados uma vez
como referências POSIX válidas.

## Handoff

- Status do executor: `InReview`.
- Quality Gate: `@architect`.
- Deploy: não aplicável (`deploy_type: none`).
- Epic state: não alterado nesta lane; reservado ao fan-in da wave.
