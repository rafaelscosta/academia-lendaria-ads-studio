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

### Remediação após QG1

- QG1: **FAIL (46/100)**. Bloqueios: fallback local na UI, parser cliente permissivo, drift do decider privado e validação parcial do ArtifactIndex.
- RED de remediação: `5171a04`; 11 falhas esperadas cobrindo os quatro bloqueios.
- Implementação de remediação: `138e978`.
- O decider público de `16.W2.3` foi incorporado sem alterações, com SHA-256 `c39571a4b7081288cf892c647ba2ce15ff7f5ef375cd757720ee5daa19c65883`.
- Focused GREEN: 4 arquivos, 39 testes aprovados.
- Suite completa após remediação: 81 arquivos aprovados, 2 ignorados; 710 testes aprovados, 5 ignorados.

### Remediação após QG2

- QG2: **FAIL (84/100)**. Único bloqueio: o parser cliente validava a forma de `contractRefs`, mas ainda aceitava skills e referências escolhidas pelo payload.
- RED de remediação: `0fc5f7a`; 4 falhas esperadas para skill `evil`, artifact type `arbitrary`, referência `arbitrary` e omissão de skill pública.
- Implementação de remediação: `0beac0c`.
- O cliente compara `contractRefs` em profundidade com o manifesto congelado gerado da release pública e valida a ordem exata das 31 skills e seus comandos confiáveis.
- Focused GREEN: 4 arquivos, 43 testes aprovados.
- Suite completa após remediação: 81 arquivos aprovados, 2 ignorados; 714 testes aprovados, 5 ignorados.

## Quality Gates independentes

| Round | Veredito | Score | Findings bloqueantes | Fechamento |
|---|---:|---:|---:|---|
| QG1 | FAIL | 46/100 | 4 | Fechados em `138e978` |
| QG2 | FAIL | 84/100 | 1 | Fechado em `0beac0c` |
| QG3 | PASS | 97/100 | 0 | Confiança 0,96; story aprovada |

O QG3 aprovou ACs, tasks, File List real e o pacote de evidência. Uma
tentativa extra de Chromium no ambiente do revisor encontrou limitação
ambiental não bloqueante. A prova Chromium do executor permaneceu verde, assim
como os testes focados de cliente/componente e a suíte completa.

## Gates executados

| Gate | Resultado |
|---|---|
| `npm run catalog:generate` | PASS; módulo reproduzido a partir das fontes pinadas |
| `npm run catalog:validate` | PASS; 31 skills, 41 edges, 31 full-parity |
| `npm run typecheck` | PASS |
| `npm run lint` | PASS |
| `npm run build` | PASS |
| Testes focados | PASS; 43/43 |
| Suite completa | PASS; 714 pass, 5 skipped |
| Browser smoke Chromium | PASS |

## Browser smoke sanitizado

- Rota: `/projects/demo-project-academia-lendaria/journey`
- Fixture: IDs e hashes sintéticos; sem dados de cliente.
- Asserções: contrato público válido renderizou `Mapa do trabalho`; HTTP 503, decisão com `nextSkill: null` e payload com skill `evil` renderizaram `Jornada indisponível`, declararam que nenhuma regra local foi usada e mantiveram o mapa ausente.
- Erros de runtime/console: 0.

## Segurança e fronteiras

- Endpoint permanece `GET`, `readOnly: true`, `Cache-Control: no-store`, restrito a loopback autenticado.
- O adapter Supabase usa apenas leituras; nenhuma migration, grant ou política RLS foi alterada.
- O snapshot não inclui slug, valores do ProjectBrief nem paths dos artefatos.
- Versão ou hash público divergente falha fechado antes do cálculo.
- O cliente aceita apenas as chaves, versões, hashes, schemas e `contractRefs` exatos da release pinada; extras e contratos mutáveis são rejeitados.
- Skills, artifact types, refs, ordem e comandos são comparados ao manifesto confiável gerado, sem usar as skills do próprio snapshot como fonte de verdade.
- O serviço valida slug, schema, regras, glob público, confinamento por `realpath`, hash, tamanho, origem, confirmação e proveniência de cada item do ArtifactIndex; paths arbitrários falham fechado.
- Fixtures adversariais são rejeitadas tanto pelo wrapper privado quanto pelo decider público incorporado, com o mesmo código de contrato.
- Nenhum push, merge, deploy ou avanço do epic state foi realizado.

## Encerramento SDC

- Status final da story: `Done`; `hill_phase: done`.
- ACK `@dev`: implementação, gates e evidência concluídos.
- ACK `@qa`: QG3 PASS, 97/100, confiança 0,96, zero bloqueios.
- Fan-in e atualização de `epic-17-state.json`: reservados a `@devops`.
