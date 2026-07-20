# E2E — isolamento do banco da UI (STORY-23.W4.2 / finding 4.1)

## Problema

Fixtures com `service_role` (notavelmente `traffic-pilot`, campanha
**"Validação A3 · fixture isolada"**) escreviam no **mesmo Supabase local**
usado pela UI de desenvolvimento. Abortar a suite no meio deixava campanha
fantasma visível no painel do aluno/operador.

## Estratégia de isolamento

Não exigimos um segundo cluster Supabase. O isolamento é **fail-closed +
teardown garantido**:

| Camada | Comportamento |
|--------|----------------|
| **Opt-in** | `E2E_ISOLATED_DB=1` (ou `true`) é **obrigatório** para qualquer fixture/`service_role` seed |
| **Loopback only** | URL do Supabase deve ser `127.0.0.1` / `localhost` / `::1` — remoto/aluno é recusado |
| **Teardown** | `registerFixtureTeardown` + hooks `SIGINT`/`SIGTERM`/`beforeExit` — limpeza idempotente mesmo em interrupt |
| **webServer** | Playwright **não** sobe `webServer` global com o `.env` do aluno; cada suite usa portas/fixture próprias |
| **Inventário** | `e2e/fixtures/isolation.mjs` → `SERVICE_ROLE_FIXTURE_INVENTORY` |

## Como rodar e2e **sem** apontar ao DB do aluno

### UI de desenvolvimento (dia a dia)

Use **modo demo** — não toca no Supabase de turma:

```bash
# .env.local
VITE_DEMO_AUTH=true
```

Login: `demo@academialendaria.local` / `adsfactory` (ver README da app).

### Suites e2e que **seedam** Supabase

1. Suba **apenas** o Supabase **local** do app (`supabase start` em
   `apps/academia-lendaria-ads-studio`).
2. **Nunca** aponte `VITE_SUPABASE_URL` / service role para o projeto remoto
   do aluno.
3. Exporte o flag de isolamento:

```bash
export E2E_ISOLATED_DB=1
cd apps/academia-lendaria-ads-studio
npm run test:e2e:isolation          # unit + smoke (gate + abort proof)
npm run test:e2e:traffic            # requer flag + supabase local
npm run test:e2e:campaign-readiness-pilot
```

Sem `E2E_ISOLATED_DB=1`, qualquer fixture `service_role` **falha de propósito**.
O `globalSetup` do Playwright também **recusa** `VITE_SUPABASE_URL`/`SUPABASE_URL`
remoto (não-loopback). Specs **demo-only** (sem seed service_role) podem rodar
sem o flag; suites que seedam falham no assert da fixture.

### Suites sintéticas / demo (sem service_role seed)

Algumas suites (ex.: `epic-17-*` com Vite fixture, partes de `story-8-w3-2`
sem `E2E_BASE_URL`, `campaign-readiness-gate` em modo demo) não seedam via
service_role. Elas **não** precisam do flag enquanto não importarem fixtures isoladas.

## Checklist manual — abort mid-run

1. `export E2E_ISOLATED_DB=1` e `supabase start`.
2. Inicie uma suite que seeda (ex. `npm run test:e2e:traffic`).
3. No meio da execução, envie **Ctrl+C** (SIGINT).
4. Confirme no log: `[e2e-isolation] SIGINT: running registered fixture teardowns…`.
5. Na UI de dev (mesmo Supabase local, login real): a campanha
   **"Validação A3 · fixture isolada"** **não** deve permanecer.
6. Alternativa automatizada: `E2E_ISOLATED_DB=1 node e2e/isolation-smoke.mjs`
   (simula abort via `runAllFixtureTeardowns`).

## Arquivos-chave

- `e2e/fixtures/isolation.mjs` — gate, registry, inventário
- `e2e/fixtures/isolation.test.mjs` — testes unitários do gate/registry
- `e2e/isolation-smoke.mjs` — prova live com traffic-pilot
- `playwright.config.ts` — `globalSetup` fail-closed + sem webServer global
- Fixtures service_role: `traffic-pilot`, `campaign-readiness`, `document-pack`,
  `document-pack-v2` (+ scripts inline no inventário)

## Proibições

- Não rodar e2e com service_role contra Supabase remoto/turma.
- Não remover o gate “para facilitar” o CI local — use o flag explicitamente.
- Meta Ads permanece manual/fail-closed (Epic 20 / W4.5); e2e não publica.
