# Reconciliação Master Plan × estado real

**Data:** 2026-07-17 (atualizado W1 architect gate @architect Grok; + P2 constraints reconciliation @po 2026-07-18 pós 225.W1.2)
**Accountable:** Pedro Valério
**main:** `364f13c039f16e2e509da6525d4c12ca9042f6ed`
**branch baseline (bootstrap):** `fd38a9972e9eba24c0d678b8ce4eb99551e6fa42`
**consumer HEAD (readiness/architect gate):** `42dcc1b4568888904cb63a45d19778b9a7ad1a7f`
**branch:** `codex/epic-20-campaign-readiness`

## Done — não duplicar

| Item | Evidência | Tratamento no Epic 22 |
|---|---|---|
| Gate 0 + Jornada base em main | merge 364f13c | Pré-requisito; não reimplementar |
| Epic 18 | PASS no master plan | Fora; runtime trust já em main |
| Epic 20 campanhas | epic-20-state Done/PASS | Só revalidação 22.W3.5 |
| Epic 21 W1–W4 implementação local | stories Done no branch | Integrar (W4), não reescrever CLI |
| Smoke técnico 21.W5.1 Node 22 | tarball install PASS | Residual humano + registry em W5 |
| Privacy gate source-aware | commit 82d1d85 em main | 22.W2.2 verifica residual |
| Epic 224 executor bootstrap | Done 3/3 HEAD `2eb085a` | Desbloqueia trilho Sinkra v8.7 supervisionado |

## Pendências → stories

| Pendência real | Story |
|---|---|
| Branch Epic 21 fora de main / commits locais | 22.W1.1, 22.W4.1 |
| Inventário documental desalinhado (W4.5 missing no branch) | 22.W1.2 |
| CI quality steps vazios / failure pré-runner | 22.W2.1 |
| Paridade CI/local | 22.W2.3 |
| Epic 17 piloto NO_GO + W4 human | 22.W3.1–22.W3.4 |
| 17.W4.4 InReview FAIL | 22.W3.3 |
| npm private + 404 registry | 22.W4.2, 22.W5.1 |
| Piloto Pedro install | 22.W5.2 |
| Topologia alunos | 22.W6.1 |
| HOLD_RIGHTS CF | 22.W7.* |
| Epic 19 não autorizada | 22.W8.1 (+ despacho 19.W*) |
| Stable latest | 22.W9.* |

## Explicitamente não inventado

- Autorização jurídica / license final
- Credencial npm / resultado de publish
- Billing GitHub / runner org fix
- Resultado de piloto Pedro
- Topologia de hospedagem da turma
- Liberação HOLD_RIGHTS sem verificador
- Execução real de 22.W1.* (somente readiness + dry-run)

## Executor Sinkra (externo) — reconciliação 2026-07-17 (+ portability smoke)

| Época | Estado |
|-------|--------|
| Bootstrap Epic 22 | Wave 1 `BLOCKED_BY_EXECUTOR` (v3.2 BUG-1/2/3 hub-only) |
| Epic 224 Done | ROOT portável (stories/DAG) + IDs `N.Wn.M` + `--engine grok` comprovados; smoke PARTIAL (Draft) |
| W1 readiness @po | Stories **Ready**; preflight/DAG exit 0; jobs listados; launch full path exit 1 (ainda classificado otimista) |
| W1 architect gate (histórico 2026-07-17) | Stories **Ready** mantidas; Wave **BLOCKED_BY_ADAPTER_PORTABILITY** (época); `wave_1_real_dispatch=BLOCKED` — **SUPERSEDED** por 225.W1.2 |
| Hub Epic 225 W1.1 | CONSUMER_ROOT vs MUX_ROOT split (commit `4b40322420`, RE-QG PASS 9.5) |
| Hub Epic 225 W1.2 smoke | **PASS** dry-run exit 0 completo (executor HEAD `358e81c6…`, consumer `b498523…`) |

- Executor legado v3.2/hub-only: **SUPERSEDED** por `sinkra-wave-execute` v8.7 no worktree
  `epic-224-grok-wave-bootstrap` (smoke HEAD `358e81c6…`).
- `HB-SINKRA-HUB-EXECUTOR`: **RESOLVED_SUPERSEDED** (BUG-1/2/3) — histórico preservado.
- `HB-MUX-ADAPTER-PORTABILITY`: **RESOLVED** por evidence hub **225.W1.2**
  (`docs/stories/epic-225/evidence/W1.2-SMOKE-2026-07-17.md` + consumer pointer
  `docs/stories/epic-22/evidence/W1.2-HUB-PORTABILITY-SMOKE-PASS-2026-07-17.md`).
  **Não** é story de produto; **não** copia mux-adapter.
- `executor_compatibility = ROOT_AND_ADAPTER_OK`
- `wave_1_dry_run = PASS` (preflight0 + dag0 + launch0 com grok + spawn-external auto)
- Wave W1 = **READY_FOR_SUPERVISED_STORY_BY_STORY**
- Stories 22.W1.1 / 22.W1.2 = **Ready** (não InProgress/Done)
- `wave_1_real_dispatch = NOT_STARTED`
- `unattended_grok_wave = PROHIBITED_BY_ADR`
- Zero human UI pilot claim
- Outros blockers humanos preservados (piloto Epic17, CI billing, npm, license, topologia, rights, Epic19, devops PR)
- Evidência PO: `docs/stories/epic-22/evidence/W1-READINESS-VALIDATION-2026-07-17.md`
- Evidência architect (histórico): `docs/stories/epic-22/evidence/W1-READINESS-ARCHITECT-REVIEW-2026-07-17.md`
- Evidência portabilidade PASS: `docs/stories/epic-22/evidence/W1.2-HUB-PORTABILITY-SMOKE-PASS-2026-07-17.md`

Contrato de comandos atualizado: `HANDOFF-SINKRA-HUB-WAVE-EXECUTE.md`.
Planos manuais em `.aiox/waves/epic-22/` permanecem fallback de planejamento.

### Explicitamente não inventado (pós-smoke)

- Real dispatch de 22.W1.* (permanece NOT_STARTED)
- Unattended Grok / `--conduct` + grok
- Cópia de `services/mux-adapter` para o ads-studio
- Product stories marcadas Done/InProgress
- Piloto UI humano PASS
- Commit/push/PR automático
