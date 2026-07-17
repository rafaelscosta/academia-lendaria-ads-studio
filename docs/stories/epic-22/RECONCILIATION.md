# Reconciliação Master Plan × estado real

**Data:** 2026-07-17
**Accountable:** Pedro Valério
**main:** `364f13c039f16e2e509da6525d4c12ca9042f6ed`
**branch:** `fd38a9972e9eba24c0d678b8ce4eb99551e6fa42`

## Done — não duplicar

| Item | Evidência | Tratamento no Epic 22 |
|---|---|---|
| Gate 0 + Jornada base em main | merge 364f13c | Pré-requisito; não reimplementar |
| Epic 18 | PASS no master plan | Fora; runtime trust já em main |
| Epic 20 campanhas | epic-20-state Done/PASS | Só revalidação 22.W3.5 |
| Epic 21 W1–W4 implementação local | stories Done no branch | Integrar (W4), não reescrever CLI |
| Smoke técnico 21.W5.1 Node 22 | tarball install PASS | Residual humano + registry em W5 |
| Privacy gate source-aware | commit 82d1d85 em main | 22.W2.2 verifica residual |

## Pendências → stories

| Pendência real | Story |
|---|---|
| Branch Epic 21 fora de main / 13 commits locais | 22.W1.1, 22.W4.1 |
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

## Executor Sinkra (externo)

Wave 1 do Epic 22 está `BLOCKED_BY_EXECUTOR`. Correção no Sinkra Hub apenas;
contrato em `HANDOFF-SINKRA-HUB-WAVE-EXECUTE.md`. Não há story de produto que
substitua o preflight canônico.
