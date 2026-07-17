# Evidência — Story 18.W2.2

## Resultado

Política central `central-evidence-redaction.v1` implementada em TDD e aprovada
no QG3 com `99/100`, confiança `0,99` e zero blockers. Intake, execução local,
journal em memória, adapter Supabase e materialização aplicam a mesma API antes
de persistência ou export. A story está `Done`; nenhum push, merge, PR ou deploy
foi realizado.

## Veredito final — QG3

- Veredito: `PASS`.
- Score: `99/100`.
- Confiança: `0,99`.
- Blockers: `0`.
- HEAD avaliado: `3528989a4f56916f15970627725b26efeac0ee91`.
- ACs: `6/6` satisfeitos.
- Tasks: `5/5` concluídas.
- File List real: reconciliada com os 22 paths alterados desde o baseline.
- Epic state: deliberadamente não alterado; o fan-in pertence ao owner do epic.

## Remediação QG1 — Round 2

O QG1 retornou `FAIL` (`38/100`) com seis blockers. O commit `6f3ea58` congelou nove
falhas reproduzíveis antes das correções:

1. Buffer textual em bundle agora é redigido antes do worker persistir; bytes
   binários permanecem intactos.
2. Policy e scanner independente cobrem `/root`, Windows genérico,
   `access_token`, `accessToken`, chave privada criptografada, JSON
   double-encoded e grafos circulares com 20 mil nós sem `RangeError`.
3. Store genérico, `SkillRunStep.label` e `attempt.reason` de cancelamento são
   sanitizados antes de mutar o registro.
4. `hydrateJournal` aplica read defense a entries legadas do Supabase.
5. O executor removeu `--output-last-message`: captura stdout em memória e
   nunca provisiona `proposal.json`; erro/cancelamento deixam apenas o schema
   não sensível, removido no `finally`.
6. O materializador mantém o path real somente dentro do worker confinado e
   exporta `[REDACTED:absolute-path]`.

## Remediação QG2 — Round 3

O QG2 retornou `FAIL` (`82/100`) por um único blocker: o store redigia o erro,
mas `skill-run-worker` publicava o objeto bruto diretamente no bus/SSE.

- `2aed531` congelou o subscriber RED: persistência sem o token sintético e
  export SSE ainda contendo o token.
- `e487964` cria um único failure envelope sanitizado antes dos dois boundaries,
  preserva `code` e `capabilityUnavailable` e publica exatamente `failed.error`
  devolvido pelo store.
- O probe GREEN compara o envelope persistido com o exportado e confirma zero
  divergência/valor bruto.

## Preflight

- Baseline: `ec2123a8f6a7e3764f1afa96a24394c83c4293bb`.
- Dependência `18.W2.1`: `Done`.
- PR aberto: `#6`; sobreposição de arquivos, mas escopo de linearização/CI, sem
  cobertura da redação central.
- Supabase CLI `2.84.2`; comandos verificados por `--help`.
- Nenhuma migration necessária: schema, RLS, policies e grants não mudaram.
- Corpus: exclusivamente sintético, com TP, TN, falso positivo aceito e
  regressão de falso negativo explícitos.

## Prova dos critérios

| AC | Evidência |
|---|---|
| 1 | `redactEvidence` cobre secrets conhecidos, pares de credencial, URL com credencial, email/telefone configurados, paths absolutos, chave privada e campos privados; corpus prova determinismo e idempotência. |
| 2 | Runner/prompt, intake, in-memory store, Supabase INSERT/journal/terminal/read e materializer usam a API central antes de qualquer boundary durável ou export. |
| 3 | Testes preservam SHA-256, `origin` relativo e `correlationId`; valores removidos nunca entram no resultado. |
| 4 | `central-redaction.v1.json` declara corpus 100% sintético e as quatro classes de regressão exigidas. |
| 5 | `formatEvidencePrivacyLog` registra versão, categoria e contagens agregadas; o próprio log passa no privacy scan. |
| 6 | Integração HTTP prova `intake -> job -> evidence`; materializer prova export JSON sanitizado; retention v1, pgTAP e db lint permanecem verdes. |

## Validações

- RED: 19 falhas esperadas e 127 testes existentes verdes, commit `43f8991`.
- Targeted GREEN final: 89/89 PASS nos boundaries de policy/runner/Supabase.
- Integração ampliada policy/intake/job/materializer/retention: 157/157 PASS.
- Round 2 RED: 9 falhas esperadas e 152 testes existentes PASS.
- Round 2 targeted GREEN: 162/162 PASS.
- Round 3 worker + privacy GREEN: 38/38 PASS.
- Full Vitest: 81 arquivos PASS, 2 skipped; 727 testes PASS, 5 skipped.
- `npm run typecheck`: PASS.
- `npm run lint`: PASS.
- `npm run build`: PASS; 31 skills, 41 edges e mirror canônico validados.
- `npm run build:server`: PASS.
- `supabase test db`: 10 arquivos, 195 testes PASS.
- `npm run lint:db`: zero erros em `public,private`.
- Query real local: RLS ativa em `public.skill_run_jobs`; policy exposta somente
  para leitura de membros autenticados. Nenhuma policy ou grant foi relaxada.
- `npm run evidence:privacy -- design-qa-evidence/privacy-fixtures/sanitized-flow-output.json`: PASS.

## Compatibilidade e segurança Supabase

- `service_role` continua restrita ao cliente backend existente; nenhum segredo
  foi movido a frontend ou resposta pública.
- O adapter sanitiza antes de `INSERT`, RPC append e RPC terminal e sanitiza
  novamente no read como defesa para linhas legadas.
- A configuração de redação é um default opcional no schema v1; o YAML omite o
  campo para compatibilidade rolling com o parser de retenção já publicado.
- RLS/grants permanecem sob as migrations existentes; 195 pgTAP confirmam o
  contrato local após a mudança de adapter.

## Commits e handoff

- `43f8991` — corpus e boundaries RED.
- `6a554fb` — policy central e integrações.
- `2332470` — log agregado scan-safe e output sanitizado.
- `52b03f6`, `37796e6` — allow-list ampliada antes dos novos probes.
- `6f3ea58` — nove probes RED dos seis blockers do QG1.
- `cfd1e23` — policy/scanner adversarial, iterativo e independente.
- `d41cb0f` — Buffer, stores, read defense e export sem path bruto.
- `2db1871` — proposta capturada em memória, sem resíduo bruto em disco.
- `41ea5c4`, `0d93287`, `4e6134b` — compatibilidade, tipos e lint final.
- `ca1a464`, `d33ade6` — allow-list de worker e failure envelope.
- `2aed531` — subscriber RED para o leak SSE residual.
- `e487964` — sanitização única antes de store/bus e envelope compartilhado.
- Executor: `@dev`.
- Quality gate: `@qa`, QG3 `PASS`.
- Deploy: skipped (`deploy_type: none`).

## ACKs e handoff

- `@dev`: implementação e evidência completas; worktree validado e pronto para
  integração.
- `@qa`: `PASS`, confiança `0,99`, zero blockers.
- `@devops`: próximo owner para operação git exclusiva; nenhum push, merge ou
  deploy foi executado nesta story.
