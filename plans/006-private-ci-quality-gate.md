# Plano 006: Instalar quality gate continuo no repositorio privado

> **Instrucoes ao executor**: execute apos os planos privados 001, 002, 003 e 005. Este plano cria CI, nao altera comportamento do produto. Atualize a linha 006 ao concluir.
>
> **Drift check**: `git diff --stat f5622a4..HEAD -- .github/workflows apps/academia-lendaria-ads-studio/package.json apps/academia-lendaria-ads-studio/package-lock.json README.md`

## Status

- **Prioridade**: P1
- **Esforco**: M
- **Risco**: LOW
- **Depende de**: planos 001, 002, 003 e 005
- **Categoria**: tests/dx
- **Planejado em**: commit `f5622a4`, 2026-07-12

## Por que isso importa

O repositorio possui typecheck, lint, mais de 500 testes JS/TS, builds, launcher tests e 98 testes Python, mas nao possui workflow em `.github/workflows`. Assim, um PR pode ser integrado sem reproduzir nenhum gate. O baseline deve automatizar apenas checks deterministas e sem credenciais; Codex ao vivo, Supabase local e E2E de operador permanecem gates manuais.

## Estado atual

- `README.md:47-60` lista a sequencia de verificacao local.
- `apps/academia-lendaria-ads-studio/package.json:19-44` contem catalog, typecheck, lint, unit, builds e launcher.
- `.claude/skills/ads-creative-factory/requirements.txt` fixa numpy, Pillow e PyYAML.
- Nao existe `.github/workflows` no commit planejado.
- Node suportado: `22.x`; lockfile npm v3 em `apps/academia-lendaria-ads-studio/package-lock.json`.

## Comandos

| Objetivo | Comando | Esperado |
|---|---|---|
| Install | `npm ci --prefix apps/academia-lendaria-ads-studio` | exit 0 |
| Catalog | `npm --prefix apps/academia-lendaria-ads-studio run catalog:validate` | exit 0 |
| TS quality | `npm --prefix apps/academia-lendaria-ads-studio run typecheck && npm --prefix apps/academia-lendaria-ads-studio run lint` | exit 0 |
| Tests | `npm --prefix apps/academia-lendaria-ads-studio test` | todos passam |
| Builds | `npm --prefix apps/academia-lendaria-ads-studio run build && npm --prefix apps/academia-lendaria-ads-studio run build:server` | exit 0 |
| Launcher | `npm --prefix apps/academia-lendaria-ads-studio run test:launcher` | exit 0 |
| Python | `python -m unittest discover -s .claude/skills/ads-creative-factory/scripts/__tests__ -p 'test_*.py'` | todos passam |

## Escopo

**Pode criar/alterar somente**:

- `.github/workflows/quality.yml`
- `plans/README.md` para status

**Fora de escopo**: mudar package manifests/locks, instalar novas dependencias, colocar secrets, rodar Codex em CI, subir Supabase/Docker, E2E Playwright live, publicar artefatos, configurar branch protection via `gh`.

## Git

- Branch: `advisor/006-private-ci-quality-gate`
- Commit: `ci: enforce private quality gate [Plan 006]`
- Nao fazer push/PR sem instrucao.

## Etapas

### 1. Criar workflow minimo e restritivo

Crie `.github/workflows/quality.yml` com:

- triggers `pull_request`, push em `main` e `workflow_dispatch`;
- `permissions: contents: read`;
- concurrency por ref com cancelamento de run anterior;
- timeouts explicitos;
- runner `ubuntu-latest`;
- actions oficiais fixadas em majors estaveis (`checkout@v4`, `setup-node@v4`, `setup-python@v5`);
- cache npm apontando para o lockfile da app;
- nenhum secret ou permissao de escrita.

Separe em dois jobs paralelos: `app-quality` e `creative-factory-python`.

**Verifique**: `git diff --check` sai 0 e o YAML contem apenas os dois jobs definidos.

### 2. Reproduzir gates JS/TS

No job `app-quality`, use Node 22, `npm ci --prefix ...` e execute na ordem: catalog validate, typecheck, lint, unit tests, frontend build, server build e launcher tests. Ao final, rode `git diff --exit-code` para detectar geracao tracked desatualizada.

Nao inclua E2E que exige browser, Supabase, Docker, login ou Codex. Nao esconda falha com `continue-on-error`.

**Verifique**: execute localmente os comandos da tabela; todos saem 0.

### 3. Reproduzir gate Python

No job Python, use Python 3.12, instale estritamente `-r .claude/skills/ads-creative-factory/requirements.txt` e rode unittest discovery. Nao gere imagens de producao nem use API externa.

**Verifique**: comando Python da tabela passa com a env ja preparada; no GitHub, o job deve reportar a contagem completa sem skip silencioso por dependencia ausente.

### 4. Validar o primeiro run

Depois que o operador autorizar push/PR, acompanhe o workflow e registre no PR os nomes exatos dos dois checks. Branch protection e uma acao separada do operador/devops; nao tente configura-la sem ordem explicita.

**Verifique**: ambos os jobs verdes em um PR real. Se o executor nao tem permissao para push, marque esta etapa como `BLOCKED: aguardando run remoto`, sem declarar o plano DONE.

## Plano de testes

- Validacao local de todos os comandos do workflow.
- PR com alteracao documental dispara ambos os jobs.
- Falha intencional temporaria em branch descartavel comprova que o job bloqueia; reverta antes do PR final.
- Workflow nao recebe secrets e nao executa lanes live.

## Criterios de pronto

- [ ] `quality.yml` existe com permissao read-only e dois jobs.
- [ ] Todos os gates locais passam.
- [ ] Nenhum manifest/lock/source foi alterado.
- [ ] Primeiro run remoto verde, ou status BLOCKED explicito aguardando autorizacao.
- [ ] Sem `continue-on-error`, secrets ou publicacao.
- [ ] Linha 006 atualizada.

## STOP conditions

- Qualquer teste determinista exigir secret, Docker, Supabase ou Codex autenticado.
- `npm ci` modificar lockfile ou exigir instalar fora da app.
- Python depender de pacote nao declarado no requirements.
- O workflow precisar de permissao de escrita.

## Manutencao

Branch protection deve exigir `app-quality` e `creative-factory-python` depois do primeiro run estavel. E2E live deve continuar em workflow manual separado, nunca diluido neste baseline.

