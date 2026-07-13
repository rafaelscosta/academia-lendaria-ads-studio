# EPIC-16 - Evidencias

## Veredito

PASS

## Comportamento real

1. `studio:ensure-demo` encontrou o usuario existente e criou somente o workspace
   dedicado `de000000-0000-4000-8000-000000000001` com membership owner.
2. A senha foi alterada de forma controlada; `adsfactory` deixou de autenticar.
3. `start` foi reexecutado com o runtime ja ativo e retornou
   `Conta local de teste verificada`.
4. Playwright autenticou com a senha restaurada e chegou a `/projects`.
5. Uma inicializacao completa adicionou `demo-auth: ready` ao readiness.
6. A serializacao do readiness nao continha e-mail nem senha.

## Preservacao

| Entidade | Antes | Depois |
|---|---:|---:|
| Usuarios | 1 | 1 |
| Workspaces | 0 | 1 |
| Projetos | 0 | 0 |
| Campanhas | 0 | 0 |
| Memberships no workspace demo | 0 | 1 |

O unico registro novo foi o workspace dedicado e sua membership. O garantidor
nao possui operacoes de delete e nao usa a fixture destrutiva do projeto piloto.

## Gates

| Gate | Resultado |
|---|---|
| Launcher e garantidor | 13 passed |
| Vitest | 550 passed, 5 skipped |
| Catalogo | 31 skills, 41 edges, full parity |
| Lint | PASS |
| Typecheck | PASS |
| Build web | PASS |
| Build server | PASS |
