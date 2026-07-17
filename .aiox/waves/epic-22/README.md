# Wave execution state — Epic 22

Planos determinísticos (fallback) para o master plan Student Release 2026.

## Status Sinkra

**Wave 1: `BLOCKED_BY_EXECUTOR`**

O builder canônico do Sinkra Hub falha no preflight (HALT por parse failure).
Este diretório **não** autoriza `/wave-execute epic-22 1` como PASS.

Contrato de correção externa:

`docs/stories/epic-22/HANDOFF-SINKRA-HUB-WAVE-EXECUTE.md`

## Por que planos manuais?

O script canônico `build-wave-dag.js` do sinkra-hub está **incompatível** com
este checkout:

1. `const aiox` duplicado (`SyntaxError`)
2. `ROOT` preso ao Hub
3. Regex de story ID sem suporte a `N.Wn.M`

Detalhes em `dag-validation.json` e no EPIC-22.

## Ordem das waves

W1 → (W2 ∥ W3) → W4 → (W5 → W6) ∥ W7 → W8 (após W2+W3) → W9

Respeitar `depends_on` nas stories e `depends_on_waves` nos planos.

## Wave 1 (fallback mapa — não é preflight Sinkra)

Arquivo: `wave-W1/plan.json` (`status: BLOCKED_BY_EXECUTOR`)

- Batch 0: `22.W1.1` (@devops / QG @architect)
- Batch 1: `22.W1.2` (@po / QG @architect)

**Nunca** push/tag/PR/merge/publish sem @devops humano.

## Validação

- DAG manual estrutural: ver `dag-validation.json` → `verdict_manual_planning`
- Prontidão Sinkra: `verdict_sinkra_ready` / `verdict` devem permanecer FAIL
  até evidência do Hub
