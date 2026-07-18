# Reconciliação Master Plan × estado real

**Data:** 2026-07-18 (atualizado W1.1 @po formal close Done; prior: @architect QG PASS + supervised sync @devops 2026-07-17 + P2 constraints @po pós 225.W1.2)
**Accountable:** Pedro Valério
**main / origin/main (pós-fetch W1.1):** `364f13c039f16e2e509da6525d4c12ca9042f6ed`
**branch baseline (bootstrap):** `fd38a9972e9eba24c0d678b8ce4eb99551e6fa42`
**consumer HEAD pre-sync (W1.1 START_HEAD):** `5659c710f0322ca19faf2723c716d5dfffd0d1ca`
**consumer merge-commit local (W1.1):** `37aa302cbae485b198911e1c978b800bf7c28435`
**consumer tip docs pós-sync (W1.1 executor tip):** `f9b08497cdb5200d594034f40cfffe98d59dc4c2`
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
| Branch Epic 21 fora de main / commits locais (sync local Done @po; PR/merge remoto pendente) | 22.W1.1 Done (local), 22.W4.1 + HB-DEVOPS-PR-MERGE |
| Inventário documental pós-sync (W4.5 agora no tree; fechar estados 17/20/21) | 22.W1.2 |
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
- Push/PR remoto de 22.W1.1 e qualquer execução de 22.W1.2 (W1.1 Done local only; AUTH-1 / HB-DEVOPS-PR-MERGE)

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
- Wave W1 = **IN_PROGRESS_SUPERVISED** (22.W1.1 Done; 22.W1.2 open — **nunca** Wave complete ainda)
- Story 22.W1.1 = **Done** (@po formal close 2026-07-18; merge `37aa302` + tip `f9b0849` + @architect QG PASS 9.2/10)
- Story 22.W1.2 = **Ready** / `real_dispatch=NOT_STARTED` (próximo gate sequencial; **não** iniciada neste close)
- `wave_1_real_dispatch = PARTIAL / WAITING_W1.2 — 22.W1.1 Done local; 22.W1.2 NOT_STARTED`
- `unattended_grok_wave = PROHIBITED_BY_ADR`
- Zero human UI pilot claim
- Outros blockers humanos preservados (piloto Epic17, CI billing, npm, license, topologia, rights, Epic19, devops PR)
- Evidência PO readiness: `docs/stories/epic-22/evidence/W1-READINESS-VALIDATION-2026-07-17.md`
- Evidência architect (histórico readiness): `docs/stories/epic-22/evidence/W1-READINESS-ARCHITECT-REVIEW-2026-07-17.md`
- Evidência portabilidade PASS: `docs/stories/epic-22/evidence/W1.2-HUB-PORTABILITY-SMOKE-PASS-2026-07-17.md`
- Evidência sync W1.1: `docs/stories/epic-22/evidence/W1.1-SYNC-ORIGIN-MAIN-2026-07-17.md`
- Evidência QG W1.1: `docs/stories/epic-22/evidence/W1.1-ARCHITECT-QG-2026-07-18.md`
- Evidência PO close W1.1: `docs/stories/epic-22/evidence/W1.1-PO-CLOSE-2026-07-18.md`

Contrato de comandos atualizado: `HANDOFF-SINKRA-HUB-WAVE-EXECUTE.md`.
Planos manuais em `.aiox/waves/epic-22/` permanecem fallback de planejamento.

### Explicitamente não inventado (pós-smoke + pós W1.1 local)

- Push/PR/merge remoto de 22.W1.1 (local Done only; AUTH-1 / HB-DEVOPS-PR-MERGE)
- Real dispatch de 22.W1.2 (permanece NOT_STARTED / WAITING_W1.2)
- Unattended Grok / `--conduct` + grok
- Cópia de `services/mux-adapter` para o ads-studio
- Wave W1 Done / Epic 22 Done (W1.1 Done **não** fecha a wave)
- Piloto UI humano PASS
- Commit/push/PR automático remoto

### Timeline W1.1 (auditável; notas prior não apagadas)

| Época | Status 22.W1.1 | Nota |
|-------|----------------|------|
| 2026-07-17 executor | InReview | merge local `37aa302`; evidence SYNC |
| 2026-07-18 @architect QG | Ready for Commit / Ready for PO Close | PASS 9.2; **não** Done pelo QG |
| 2026-07-18 @po formal close | **Done** | evidence `W1.1-PO-CLOSE-2026-07-18.md`; remote still NOT_DONE |
