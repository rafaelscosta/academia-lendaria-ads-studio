# Reconciliação Master Plan × estado real

**Data:** 2026-07-17 (atualizado W1 architect gate @architect Grok)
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

## Executor Sinkra (externo) — reconciliação 2026-07-17

| Época | Estado |
|-------|--------|
| Bootstrap Epic 22 | Wave 1 `BLOCKED_BY_EXECUTOR` (v3.2 BUG-1/2/3 hub-only) |
| Epic 224 Done | ROOT portável (stories/DAG) + IDs `N.Wn.M` + `--engine grok` comprovados; smoke PARTIAL (Draft) |
| W1 readiness @po | Stories **Ready**; preflight/DAG exit 0; jobs listados; launch full path exit 1 (ainda classificado otimista) |
| W1 architect gate | Stories **Ready** mantidas; Wave **BLOCKED_BY_ADAPTER_PORTABILITY**; `wave_1_real_dispatch=BLOCKED` |

- Executor legado v3.2/hub-only: **SUPERSEDED** por `sinkra-wave-execute` v8.7 no worktree
  `epic-224-grok-wave-bootstrap` (HEAD `2eb085a`).
- `HB-SINKRA-HUB-EXECUTOR`: **RESOLVED_SUPERSEDED** (BUG-1/2/3) — histórico preservado.
- `HB-MUX-ADAPTER-PORTABILITY`: **OPEN** — capability import usa
  `path.join(ROOT, 'services/mux-adapter/...')` com `ROOT` = consumer; factory
  carrega do executor; sem flag adapter-root. **Não** é story de produto.
- `executor_compatibility = PARTIAL_ROOT_OK_ADAPTER_BLOCKED`
- `wave_1_dry_run = PARTIAL` (jobs + engine; full path exit ≠ 0)
- `wave_1_real_dispatch = BLOCKED`
- `unattended_grok_wave = PROHIBITED_BY_ADR`
- Evidência PO: `docs/stories/epic-22/evidence/W1-READINESS-VALIDATION-2026-07-17.md`
- Evidência architect: `docs/stories/epic-22/evidence/W1-READINESS-ARCHITECT-REVIEW-2026-07-17.md`

Contrato de comandos + correção mínima do executor:
`HANDOFF-SINKRA-HUB-WAVE-EXECUTE.md` (v8.7). Planos manuais em
`.aiox/waves/epic-22/` permanecem fallback de planejamento.

### Explicitamente não inventado (gate architect)

- Flag/env de adapter root que não existe no help/source
- Autorização de dispatch real sem dry-run completo exit 0
- Cópia de `services/mux-adapter` para o ads-studio
- Story de produto falsa para o blocker do hub
