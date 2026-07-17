# Handoff — correção do executor Sinkra Wave Execute (Hub)

**Tipo:** blocker externo de infraestrutura (Sinkra Hub), **não** story de produto
no repositório `academia-lendaria-ads-studio`.

**Data:** 2026-07-17
**Accountable produto (notify):** Pedro Valério
**Executor esperado:** maintainer Sinkra Hub / `@infra` / donos de
`sinkra-hub/.agents/skills/wave-execute`
**Repo alvo da correção:** `AIOX/sinkra-hub` (ou fork canônico da skill)
**Repo consumidor bloqueado:** `rafaelscosta/academia-lendaria-ads-studio`
**Epic bloqueado:** Epic 22 Wave 1 (`BLOCKED_BY_EXECUTOR`)
**Protocolo:** `/Users/rafaelcosta/Projects/AIOX/sinkra-hub/.agents/skills/wave-execute/SKILL.md`
(v3.2) — ATM-WE-001: *On Failure: Cannot parse epic/stories → HALT*

## Status obrigatório no consumidor

- Epic 22 **não** é declarado executável via Sinkra enquanto este handoff estiver
  aberto.
- Planos manuais em `.aiox/waves/epic-22/wave-W*/plan.json` são **fallback de
  planejamento**, não evidência de compatibilidade do builder.
- Wave 1 permanece `BLOCKED_BY_EXECUTOR` até os critérios de aceite abaixo.

## Script canônico com falha

```text
/Users/rafaelcosta/Projects/AIOX/sinkra-hub/.agents/skills/wave-execute/scripts/build-wave-dag.js
```

Preflight observado (dry-run / parse):

```text
SyntaxError: Identifier 'aiox' has already been declared
  at detectStateDir (build-wave-dag.js:~48)
```

`ROOT` derivado de `__dirname` resolve para o Hub (`.../sinkra-hub`), não para o
checkout do consumidor.

## Três bugs obrigatórios (contrato de correção)

### BUG-1 — `const aiox` duplicado em `detectStateDir`

**Sintoma:** `SyntaxError: Identifier 'aiox' has already been declared` ao
carregar o script (falha antes de qualquer parse de epic).

**Causa observada:** na função `detectStateDir`, duas declarações
`const aiox = path.join(ROOT, '.aiox')` (provável merge corrompido; a segunda
deveria ser outro diretório de estado, ex. legado, com nome distinto).

**Correção aceita:**

- Uma única declaração por binding; se dual-detect for necessário, usar nomes
  distintos (ex. `aioxDir` / `legacyDir`) e lógica de preferência documentada.
- Script carrega sem SyntaxError em Node 22.

**Teste objetivo:**

```bash
node -c .agents/skills/wave-execute/scripts/build-wave-dag.js
# exit 0
```

### BUG-2 — `ROOT` preso ao Hub

**Sintoma:** mesmo com o script sintaticamente válido, a leitura de
`docs/stories/` e a escrita de `.aiox/waves/` apontam para o repositório Hub,
não para o repo onde o agente está operando.

**Causa observada:**

```js
const ROOT = path.resolve(__dirname, '..', '..', '..', '..')
// sob sinkra-hub/.agents/skills/wave-execute/scripts → sinkra-hub/
```

**Correção aceita (qualquer uma, com docs):**

1. Preferir `process.cwd()` como ROOT do consumidor quando o script é invocado
   de um checkout externo; ou
2. Aceitar flag explícita `--repo-root <path>` / `SINKRA_REPO_ROOT`; ou
3. Resolver ROOT a partir de um marker do consumidor (ex. presença de
   `docs/stories/` + `package` do ads-studio) subindo a partir de `cwd`.

Hub-only defaults só quando o cwd **é** o Hub.

**Teste objetivo (a partir do consumidor):**

```bash
cd /path/to/academia-lendaria-ads-studio
node /path/to/sinkra-hub/.agents/skills/wave-execute/scripts/build-wave-dag.js \
  epic-22 1 --dry-run --json
# deve ler docs/stories/epic-22 no consumidor, não no Hub
# deve planejar stories 22.W1.1 e 22.W1.2
```

### BUG-3 — Regex de story ID incompatível com `N.Wn.M`

**Sintoma:** even after ROOT fix, epics deste monorepo (padrão Epic 17–22) usam
IDs `22.W1.1`, arquivos `STORY-22.W1.1-*.md`. O builder canônico extrai

```js
/STORY-(\d+\.\d+)/   // casa 68.14; NÃO casa 22.W1.1
```

e no epic procura `(${epicNum}\\.\\d+)` — também sem o segmento `W\\d+`.

**Correção aceita:**

- Suportar **ambos** os esquemas:
  - legado Hub: `68.14`
  - monorepo ads-studio: `22.W1.1` (`{epic}.W{wave}.{n}`)
- Filename: `STORY-(\d+\.W\d+\.\d+|\d+\.\d+)`
- Wave headers já no formato `### Wave N` (Epic 22 usa isso).
- `depends_on` com IDs `22.W1.1` preservados no DAG.

**Teste objetivo:**

```bash
# no consumidor, após BUG-1 e BUG-2
node .../build-wave-dag.js epic-22 1 --dry-run --json
# exit 0
# stdout/plan contém id 22.W1.1 e 22.W1.2
# batches respeitam depends_on: 22.W1.2 → 22.W1.1
```

## Critérios de aceite (desbloqueio Wave 1)

Todos obrigatórios; evidência versionada no Hub **e** colada no consumidor em
`docs/stories/epic-22/evidence/` (sanitizada):

1. `node -c build-wave-dag.js` → exit 0 (BUG-1).
2. Dry-run `epic-22 1` a partir do cwd do consumidor → exit 0 (BUG-2 + BUG-3).
3. Plano gerado lista exatamente as stories W1 do
   `docs/stories/epic-22/epic-22-state.json` com `executor`, `quality_gate`
   (≠ executor), `depends_on`, `effort`.
4. Nenhuma alteração no repositório de produto é necessária além de re-rodar o
   builder e atualizar status Wave 1 de `BLOCKED_BY_EXECUTOR` → `planned|Ready`.
5. Protocolo AUTH-1 intacto: builder **nunca** faz push/tag/PR/merge.

## Fora de escopo deste handoff

- Implementar features do Marketing Studio / Epic 22 stories de produto.
- “Workaround” que reescreve IDs do consumidor para `22.1` só para agradar o
  regex sem suporte real a `N.Wn.M`.
- Declarar PASS de dispatch Sinkra sem os testes objetivos acima.

## Referências no consumidor

| Artefato | Path |
|---|---|
| Epic | `docs/stories/epic-22/EPIC-22-STUDENT-RELEASE-2026.md` |
| State | `docs/stories/epic-22/epic-22-state.json` |
| Planos fallback | `.aiox/waves/epic-22/wave-W*/plan.json` |
| Validação | `.aiox/waves/epic-22/dag-validation.json` |
| Master plan | `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md` |

## Contato / autoridade

- Decisões de produto e aceite de desbloqueio Wave 1: **Pedro Valério**
- Merge da correção no Hub: donos Sinkra Hub / `@devops` do Hub (não o pipeline
  do ads-studio)
