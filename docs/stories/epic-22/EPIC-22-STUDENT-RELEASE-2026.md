---
epic_id: 22
title: "Marketing Studio — Student Release 2026 (Master Plan)"
state_file: "docs/stories/epic-22/epic-22-state.json"
status: "In Progress"
owner: cohort-marketing
accountable: "Pedro Valério"
created: 2026-07-17
source: "docs/MASTER-PLAN-2026-STUDENT-RELEASE.md"
baseline_main: "364f13c039f16e2e509da6525d4c12ca9042f6ed"
baseline_branch: "fd38a9972e9eba24c0d678b8ce4eb99551e6fa42"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
execution_readiness: "READY_FOR_SUPERVISED_STORY_BY_STORY"
sinkra_executable: true
wave_1_status: READY_FOR_SUPERVISED_STORY_BY_STORY
wave_1_stories_status: Ready
wave_1_story_validation: PASS
wave_1_dry_run: PASS
wave_1_real_dispatch: NOT_STARTED
unattended_grok_wave: PROHIBITED_BY_ADR
hb_mux_adapter_portability: RESOLVED
hb_mux_adapter_resolved_by: "hub Story 225.W1.2 smoke PASS (evidence W1.2-SMOKE-2026-07-17)"
implementation_authorized: true
architect_gate: "docs/stories/epic-22/evidence/W1-READINESS-ARCHITECT-REVIEW-2026-07-17.md"
portability_smoke: "docs/stories/epic-22/evidence/W1.2-HUB-PORTABILITY-SMOKE-PASS-2026-07-17.md"
---

# EPIC-22 — Marketing Studio Student Release 2026

## Objetivo

Materializar o master plan de conclusão do Marketing Studio em waves e stories
story-driven para implementação por agentes, com planos de wave determinísticos.

**Stories W1 (22.W1.1 / 22.W1.2) permanecem Ready** (ATM-WE-002 PASS 9.7/9.5) —
**não** InProgress / **não** Done.
**Wave W1** está **READY_FOR_SUPERVISED_STORY_BY_STORY** após
`HB-MUX-ADAPTER-PORTABILITY` **RESOLVED** por evidência hub **225.W1.2**
(smoke dry-run exit 0 completo: preflight0 + dag0 + launch grok+spawn-external).
`wave_1_real_dispatch = NOT_STARTED`. `unattended_grok_wave = PROHIBITED_BY_ADR`.
**Zero** claim de piloto UI humano. Outros blockers humanos (CI, npm, pilotos,
license, topologia, rights, Epic19, devops PR) **preservados**. Planos manuais em
`.aiox/waves/epic-22/` continuam fallback de planejamento.

Objetivo de produto: levar o Marketing Studio do estado de teste local
integrado a uma versão canária usável por alunos e, depois, a uma release
estável — sem contornar CI, direitos, credenciais ou pilotos humanos.

## Resultado esperado (definição de conclusão)

- `main` contém Jornada, gate de campanhas e pacote npm.
- Qualidade remota executa em runner real e fica verde em PR e `main`.
- Projeto vazio instala o pacote (registry) com Node 22 e opera init/doctor/start.
- Operador sem assistência completa a Jornada e só cria campanha com requisitos.
- Canário npm usado por alunos sem regressão P0/P1 e com rollback documentado.
- Auth/tenancy/hospedagem escolhidos documentados e testados (demo ≠ auth).
- Direitos aprovados para o canal de distribuição.
- Epic 19 entregue ou retirada explicitamente pelo PO.

## Reconciliação com o estado real (2026-07-17)

| Superfície | Estado real | Implicação neste epic |
|---|---|---|
| origin/main `364f13c` | Gate 0 + Jornada + Epic 20 mergeados | Baseline de integração |
| Epic 20 | **Done** / PASS | Não reimplementar; só revalidar (22.W3.5) |
| Epic 17 | **in_progress**; W3.2 NO_GO; W4.1/2/3/5 ReadyForHumanPilot; W4.4 InReview FAIL | Waves P2 (W3) fecham com piloto humano |
| Epic 21 | W1–W4 Done no branch; W5.1 Blocked humano; **ausente de main**; `private: true` | P0 sync + P3 integração + P4 canário |
| Epic 19 | **Draft**, `implementation_authorized: false` | P7 só após decisão PO |
| Epic 10 | ImplementedLocalReleaseBlocked | P6 |
| Epic 12 | HOLD_RIGHTS | P6 |
| CI quality | Jobs falham em ~4s com steps vazios (ex. run 29610120499) | P1 runners |
| npm registry | `marketing-studio` 404 | P3/P4 publish humano |
| Demo mode | Local only | Nunca prova de auth de turma |

## Waves e stories

### Wave 1 — P0 — Reconciliação do baseline

**Fase master plan:** P0
**Status da wave:** **READY_FOR_SUPERVISED_STORY_BY_STORY** (2026-07-17/18 — pós hub 225.W1.2 smoke PASS; stories Ready)
**Story validation:** PASS (22.W1.1=9.7, 22.W1.2=9.5 — ATM-WE-002 @po; confirmado @architect)
**Dispatch real:** **NOT_STARTED** — dry-run portabilidade PASS; autorização humana de execução story-by-story ainda necessária
**Gate da wave:** git diff revisado sem artefatos gerados indevidos; plano único de integração aprovado por @architect/@po; estados de Epic 17/20/21 alinhados a HEAD/evidência.
**Depende de waves:** nenhuma

- `22.W1.1` (MP-01) — Sincronizar branch da Epic 21 com origin/main — executor @devops / QG @architect — **Ready** (score 9.7; real dispatch NOT_STARTED)
- `22.W1.2` (MP-02) — Fechar inventário Epic 17, 20 e 21 com HEAD e bloqueios — executor @po / QG @architect — **Ready** (score 9.5; real dispatch NOT_STARTED)


### Wave 2 — P1 — Recuperar o gate de qualidade

**Fase master plan:** P1
**Gate da wave:** app-quality e creative-factory-python executam steps reais e ficam verdes em PR e em push de main; nenhuma aprovação manual contorna o gate.
**Depende de waves:** W1

- `22.W2.1` (MP-03) — Habilitar execução remota do workflow quality — executor @devops / QG @qa — **human gate**
- `22.W2.2` (MP-04) — Corrigir gate de privacidade do diff de CI — executor @dev / QG @architect
- `22.W2.3` (MP-05) — Alinhar reprodutibilidade CI e local — executor @dev / QG @qa


### Wave 3 — P2 — Encerrar a Jornada operacional

**Fase master plan:** P2
**Gate da wave:** Jornada ponta a ponta concluída por operador real (Pedro), sem erro de snapshot público, sem salto confuso, recovery verificável e campanha bloqueada quando requisitos faltam.
**Depende de waves:** W1

- `22.W3.1` (MP-06) — Reexecutar piloto humano W3.2 sem assistência — executor @qa / QG @po — **human gate**
- `22.W3.2` (MP-07) — Validar W4.1/W4.2/W4.3/W4.5 com checklist visual humano — executor @qa / QG @po — **human gate**
- `22.W3.3` (MP-08) — Fechar 17.W4.4 com PASS independente de @qa — executor @dev / QG @qa
- `22.W3.4` (MP-09) — Atualizar estado da Epic 17 após sessão humana PASS — executor @po / QG @architect — **human gate**
- `22.W3.5` (MP-09A) — Revalidar gate de campanhas (Epic 20) pós-jornada — executor @qa / QG @architect


### Wave 4 — P3 — Integrar e tornar publicável o npm

**Fase master plan:** P3
**Gate da wave:** npm pack --dry-run, scan de conteúdo, instalação limpa e smoke do runtime PASS em Node 22; manifesto pronto para canário sem material privado.
**Depende de waves:** W2, W3

- `22.W4.1` (MP-10) — Integrar Epic 21 ao main via PR — executor @devops / QG @architect — **human gate**
- `22.W4.2` (MP-11) — Ajustar manifesto público e política de distribuição — executor @dev / QG @po — **human gate**
- `22.W4.3` (MP-12) — Fechar contrato de instalação em projeto vazio — executor @qa / QG @dev
- `22.W4.4` (MP-13) — Configurar pipeline de publicação com credencial externa — executor @devops / QG @qa — **human gate**


### Wave 5 — P4 — Canário para alunos

**Fase master plan:** P4
**Gate da wave:** Pelo menos dois ambientes limpos e um projeto existente passam o fluxo; nenhum segredo ou dado de aluno no pacote/log; tag next (nunca latest na primeira publicação).
**Depende de waves:** W4

- `22.W5.1` (MP-14) — Publicar canário npm com tag next — executor @devops / QG @po — **human gate**
- `22.W5.2` (MP-15) — Piloto de instalação com Pedro e grupo reduzido — executor @qa / QG @po — **human gate**
- `22.W5.3` (MP-16) — Triagem P0/P1 e correção do canário — executor @dev / QG @qa


### Wave 6 — P5 — Ambiente de alunos e autenticação

**Fase master plan:** P5
**Gate da wave:** Aluno novo sai de projeto vazio até o dashboard sem intervenção manual do desenvolvedor; topologia documentada e testada; demo mode não substitui auth real.
**Depende de waves:** W5

- `22.W6.1` (MP-17) — Decisão formal de topologia de hospedagem/auth — executor @architect / QG @po — **human gate**
- `22.W6.2` (MP-18) — Provisionamento e tenancy no modelo escolhido — executor @dev / QG @architect
- `22.W6.3` (MP-19) — Onboarding e suporte do aluno — executor @dev / QG @qa


### Wave 7 — P6 — Direitos e distribuição Creative Factory

**Fase master plan:** P6
**Gate da wave:** Notices completos, manifest determinístico e nenhum asset pendente no pacote público; HOLD_RIGHTS só liberado com evidência.
**Depende de waves:** W4

- `22.W7.1` (MP-20) — Inventário de direitos de código e assets — executor @architect / QG @po
- `22.W7.2` (MP-21) — Decisão de canal público vs privado para CF — executor @po / QG @architect — **human gate**
- `22.W7.3` (MP-22) — Liberar Epic 10/12 somente com evidência — executor @architect / QG @po — **human gate**


### Wave 8 — P7 — Cockpit de dados (Epic 19)

**Fase master plan:** P7
**Gate da wave:** Métrica, decisão, experimento e resultado rastreáveis sem expor dados privados; @architect PASS; ou Epic 19 explicitamente retirada com decisão PO.
**Depende de waves:** W2, W3

- `22.W8.1` (MP-23) — Autorizar ou retirar Epic 19 com decisão do PO — executor @po / QG @architect — **human gate**
- `22.W8.2` (MP-24) — Despachar Epic 19 Wave W1 (ledger e séries) — executor @po / QG @architect
- `22.W8.3` (MP-25) — Despachar Epic 19 Wave W2 (experimentos e alavanca) — executor @po / QG @architect
- `22.W8.4` (MP-26) — Despachar Epic 19 Wave W3 (cockpit e gate E2E) — executor @po / QG @architect


### Wave 9 — P8 — Estabilização e versão estável

**Fase master plan:** P8
**Gate da wave:** Release estável aprovada pelo PO, com evidência e plano de rollback acessíveis; latest só após P1–P7 aplicáveis.
**Depende de waves:** W5, W6, W7, W8

- `22.W9.1` (MP-27) — Hardening final pré-stable — executor @qa / QG @architect
- `22.W9.2` (MP-28) — Promover canário next para latest — executor @devops / QG @po — **human gate**
- `22.W9.3` (MP-29) — Operação pós-release e revisão da primeira turma — executor @devops / QG @po — **human gate**



## Dependências entre waves (caminho crítico)

```text
W1 (P0)
 ├─> W2 (P1 CI)
 └─> W3 (P2 Jornada humana)
       └─> W4 (P3 npm)  [também exige W2]
             ├─> W5 (P4 canário)
             │     └─> W6 (P5 topologia/auth)
             └─> W7 (P6 direitos)  [paralelo a W5 quando possível]

W2 + W3 ──> W8 (P7 Epic 19)
W5 + W6 + W7 + W8 ──> W9 (P8 stable)
```

## Critérios de decisão (herdados do master plan)

1. Não publicar `latest` enquanto P1, P2 e P3 não estiverem verdes.
2. Não distribuir Creative Factory enquanto P6 estiver em HOLD.
3. Não usar modo demo como prova de autenticação/tenancy/segurança de turma.
4. Não contornar CI vermelho com merge administrativo.
5. Não iniciar Epic 19 com dados reais antes de P2 + decisão formal de escopo.
6. Pipeline **nunca** faz push, tag, PR ou merge — somente @devops humano.

## Sinkra Wave Execute — estado reconcilado (2026-07-17)

### Legado bootstrap (SUPERSEDED — histórico)

O script v3.2 hub-only:

`/Users/rafaelcosta/Projects/AIOX/sinkra-hub/.agents/skills/wave-execute/scripts/build-wave-dag.js`

foi **incompatível** no bootstrap (BUG-1 SyntaxError `aiox`; BUG-2 ROOT hub-only;
BUG-3 regex `N.M` vs `N.Wn.M`). Isso gerou `BLOCKED_BY_EXECUTOR` e o handoff
original. **Não apagar esse histórico** — ver seção correspondente em
`HANDOFF-SINKRA-HUB-WAVE-EXECUTE.md`.

### Executor atual (Epic 224 + 225 portability)

| Campo | Valor |
|-------|-------|
| Skill | `sinkra-wave-execute` **v8.7.0** |
| Worktree | `…/sinkra-hub/.claude/worktrees/epic-224-grok-wave-bootstrap` |
| HEAD (smoke 225.W1.2) | `358e81c640dc918032459e73c6aa5317c9440209` |
| Functional baseline | `2eb085a…` (Epic 224 Done) + `4b40322420…` (225.W1.1 MUX_ROOT) |
| ROOT portável | `--repo-root` / `--root` — comprovado |
| MUX portável | `--mux-root` / MUX_ROOT — comprovado (225.W1.1 + 225.W1.2) |
| IDs `22.W1.*` | parse + DAG — comprovado |
| `--engine grok` | EngineCommandBuilder; modelo `grok-4.5`; CLI `0.2.103` |
| Epic 224 | Done 3/3; `operational_graduation` constraint permanece |
| Epic 225 W1 | 1/2 InProgress; W1.2 **Ready for Commit** (não Done) |

### Readiness W1 (consumidor) — gate @architect 2026-07-17 + portability smoke 225.W1.2

| Dimensão | Veredito |
|----------|----------|
| ATM-WE-002 stories | **PASS** → 22.W1.1 / 22.W1.2 permanecem **Ready** |
| Preflight / DAG | exit **0** / **0** |
| Jobs listados + engine grok | **sim** |
| Full dry-run Grok + spawn-external | exit **0** (hub 225.W1.2; MUX_ROOT=executor) |
| `HB-MUX-ADAPTER-PORTABILITY` | **RESOLVED** (evidence 225.W1.2) |
| Wave dispatch | **READY_FOR_SUPERVISED_STORY_BY_STORY** |
| `wave_1_real_dispatch` | **NOT_STARTED** |
| Unattended Grok | **PROHIBITED_BY_ADR** |
| Human UI pilot claim | **none** |

Evidência PO: `docs/stories/epic-22/evidence/W1-READINESS-VALIDATION-2026-07-17.md`
Evidência architect (histórico P0): `docs/stories/epic-22/evidence/W1-READINESS-ARCHITECT-REVIEW-2026-07-17.md`
Evidência portabilidade PASS: `docs/stories/epic-22/evidence/W1.2-HUB-PORTABILITY-SMOKE-PASS-2026-07-17.md`

Planos manuais em `.aiox/waves/epic-22/` permanecem fallback de planejamento.

## Final gate do epic

- [ ] Gates P0–P8 do master plan atendidos ou explicitamente waived pelo PO com evidência
- [ ] Nenhum bloqueio humano crítico sem owner
- [ ] `npm view marketing-studio` reflete a política de tags acordada
- [ ] Epic 17 e 21 estados honestos; Epic 19 Done ou OUT_OF_SCOPE
- [ ] Accountable **Pedro Valério** registrou aceite operacional

## Execução

### Sinkra Wave Execute — W1 ready for supervised story-by-story (portability PASS)

Stories W1 estão **`Ready`** (validação de conteúdo PASS) — **não** iniciadas.
Wave está **`READY_FOR_SUPERVISED_STORY_BY_STORY`** após hub Epic 225
(`225.W1.1` MUX_ROOT split + `225.W1.2` external smoke dry-run exit **0**).
**Dispatch real = NOT_STARTED**. Unattended Grok **PROHIBITED**.
Zero claim de piloto UI humano. Outros blockers humanos preservados.

Comandos canônicos (cwd = consumidor; scripts do executor; MUX_ROOT = executor):

```bash
export EXEC_ROOT="/Users/rafaelcosta/Projects/AIOX/sinkra-hub/.claude/worktrees/epic-224-grok-wave-bootstrap"
export TARGET_ROOT="$(pwd)"  # academia-lendaria-ads-studio checkout
export SCRIPTS="$EXEC_ROOT/.claude/skills/sinkra-wave-execute/scripts"

node "$SCRIPTS/wave-preflight.js" epic-22 W1 --json --root "$TARGET_ROOT" --out /tmp/wave-plan-22-W1.json
node "$SCRIPTS/build-wave-dag.js" epic-22 1 --dry-run --json --repo-root "$TARGET_ROOT"
# portability smoke PASS (225.W1.2) — still NOT real product dispatch:
# node "$SCRIPTS/wave-launch.js" epic-22 W1 --repo-root "$TARGET_ROOT" \
#   --mux-root "$EXEC_ROOT" \
#   --engine grok --prompt-file <safe> --spawn-external auto \
#   --dry-run --no-worktree --viewer none
# NUNCA --conduct com grok; NUNCA copiar services/mux-adapter para o produto
```

Contrato completo + histórico BUG-1/2/3:

- `docs/stories/epic-22/HANDOFF-SINKRA-HUB-WAVE-EXECUTE.md`
- `docs/stories/epic-22/evidence/W1-READINESS-VALIDATION-2026-07-17.md`

### Fallback manual (planejamento apenas)

Batches em `.aiox/waves/epic-22/wave-W1/plan.json` e plan gerado no dry-run
(`outputs/verification/epic-22/w1-readiness/captured-plan/`). Mapa de
dependências/QG para trabalho humano. AUTH-1: pipeline nunca faz push/PR/merge.

## Fora de escopo

- Alterar código de produção neste bootstrap de planejamento
- Inventar resultados de piloto, licença, billing ou topologia
- Publicação Meta Ads
- Redistribuir assets CF sem notices/direitos
