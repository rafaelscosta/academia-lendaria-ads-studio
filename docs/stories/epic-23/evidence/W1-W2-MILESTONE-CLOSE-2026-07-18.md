# Epic 23 — Marco W1+W2 (close documental local)

**Data:** 2026-07-18
**Agentes:** @po / @devops (Grok supervised)
**AUTH-1:** sem push / PR / merge remoto / deploy

## Decisão de schema (wave.status)

Padrão observado no repo:

- `docs/stories/epic-20/epic-20-state.json`: `waves[].status = "done"` quando todas as stories da wave estão `Done`.
- `docs/stories/epic-22/evidence/W1.2-PO-CLOSE-*.md`: `waves.W1.status = Done` com `completion_scope=LOCAL_WAVE_DEFINITION_ONLY`.
- Epic 23 usa capitalização de wave alinhada a Ready/Draft → **`Done`**.

**Conclusão:** válido e aplicado — W1 e W2 `status: Done` somente após 5/5 stories Done em cada wave.

## Progresso

- Stories: **10/33** Done
- Waves Done: **W1, W2** (local)
- Waves restantes: **W3–W7** Draft/planejadas
- Epic-level: **In Progress** (não Done do epic; PASS mínimo P0.5 ainda exige W3–W7 + gates humanos)

## SHA integrado

`379f2317833061fff152fabeab08e8ae9acdf5e5`
Produto local: branch `codex/epic-20-campaign-readiness` (fast-forward local).

## Gates independentes (registrados)

| Gate | Resultado |
|---|---|
| Launcher unit (`scripts/marketing-studio.test.mjs`) | **16 pass** |
| Server unit foco W2.4 (local-skill-runner + runtime-composition + resolve-python) | **63 pass** |
| Typecheck (`tsc -b` pós-`npm ci`) | **pass** |

## Human blockers (NÃO resolvidos)

| ID | Status |
|---|---|
| HB-APIFY-TOKEN-ROTATION | **OPEN** |
| HB-WINDOWS-PILOT-PEDRO | **OPEN** |
| HB-META-ADS-ADR | **OPEN** |
| HB-REENTRY-EPIC22 | **BLOCKED_UNTIL_W7_2_GO** |
