# Evidência — STORY-17.W1.2

## Escopo e origem

- Branch isolada: `wave/17-w1/story-17.W1.2`
- Baseline: `ec2123a8f6a7e3764f1afa96a24394c83c4293bb`
- Cobertura de PR: nenhuma PR aberta correspondente encontrada antes do dispatch.
- Release pública: `cohort-de-marketing@ff1e014`
- Catálogo público `1.0.0`: `f1c0818e5a858567a9ecf73be8c0ec56211d66fb257b764587d23396c24b38e2`
- Unlock rules `0.1.0`: `c74d592979332212a639385058f52eb8327e3b4495bff352d61ed7845346e75c`

Os dois contratos públicos são snapshots imutáveis e byte-idênticos à release aprovada. O catálogo privado enriquecido permanece separado e inalterado.

## Ciclo RED → GREEN

- RED commit: `89461ca`
- RED observado: 6 falhas esperadas e 3 testes existentes aprovados.
- Implementação commit: `62d540e`
- Focused GREEN: 4 arquivos, 28 testes aprovados.
- Suite completa: 81 arquivos aprovados, 2 ignorados; 699 testes aprovados, 5 ignorados.

## Gates executados

| Gate | Resultado |
|---|---|
| `npm run catalog:generate` | PASS; módulo reproduzido a partir das fontes pinadas |
| `npm run catalog:validate` | PASS; 31 skills, 41 edges, 31 full-parity |
| `npm run typecheck` | PASS |
| `npm run lint` | PASS |
| `npm run build` | PASS |
| Testes focados | PASS; 28/28 |
| Suite completa | PASS; 699 pass, 5 skipped |
| Browser smoke Chromium | PASS |

## Browser smoke sanitizado

- Rota: `/projects/demo-project-academia-lendaria/journey`
- Fixture: IDs e hashes sintéticos; sem dados de cliente.
- Asserções: painel consumiu o snapshot público; requisitos `met`, `missing` e `not_applicable` ficaram visíveis por `data-requirement-role` e `data-requirement-status`.
- Erros de runtime/console: 0.

## Segurança e fronteiras

- Endpoint permanece `GET`, `readOnly: true`, `Cache-Control: no-store`, restrito a loopback autenticado.
- O adapter Supabase usa apenas leituras; nenhuma migration, grant ou política RLS foi alterada.
- O snapshot não inclui slug, valores do ProjectBrief nem paths dos artefatos.
- Versão ou hash público divergente falha fechado antes do cálculo.
- Nenhum push, merge, deploy ou avanço do epic state foi realizado.
