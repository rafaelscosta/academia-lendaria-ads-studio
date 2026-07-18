# Provisionamento persistente de projeto

## Status

`APPROVED_FOR_IMPLEMENTATION` em 2026-07-15 após decisão `no-go` do piloto
17.W3.2 e revisão independente das perspectivas Architect e QA/PO.

## Overview

Esta arquitetura restaura o fluxo criação -> Jornada sem transformar a leitura
de status em mutação. O projeto só fica visível depois que DB, briefing e raiz
física confinada estiverem reconciliados pelo mesmo contrato idempotente.

## Problema e baseline

O fluxo persistente atual executa três writes no browser: projeto, primeira
revisão do briefing e `activeBriefRevisionId`. Nenhum deles provisiona
`projetos/{slug}`. O `GET /api/local/projects/:projectId/status` é deliberadamente
read-only e rejeita a ausência dessa raiz; por isso um projeto recém-criado
chega à Jornada com `400 invalid-artifact-index`.

O materializador confinado já cria `projetos/` e `projetos/{slug}` em modo de
escrita, com rejeição de traversal, symlink, arquivo no lugar de diretório e
troca de inode. Essa fronteira deve ser reutilizada sem arquivo sentinela.

## Architectural Decisions

| Opção | Desenho | Decisão |
|---|---|---|
| A | `ProjectProvisioningService` mutável no BFF, DB preparado de forma transacional, raiz confinada e ativação por commit marker | escolhida |
| B | outbox/job durável assíncrono para DB e filesystem | reservada se fault injection provar que retry síncrono é insuficiente |
| C | aceitar raiz ausente como ArtifactIndex vazio ou criar a raiz no GET | rejeitada: mascara quebra da fonte física ou viola `readOnly` |

## Architecture

```mermaid
flowchart LR
  UI["UI autenticada"] --> POST["POST provision"]
  POST --> AUTH["JWT e membership"]
  AUTH --> PREP["RPC prepare, pointer nulo"]
  PREP --> FS["Worker confinado cria raiz"]
  FS --> DONE["RPC complete, commit marker"]
  DONE --> CACHE["Cache e navegação"]
  CACHE --> GET["GET status read-only"]
```

### Autoridades

| Estado | Autoridade |
|---|---|
| identidade e membership | Supabase Auth + `workspace_members` |
| projeto, brief e commit marker | RPCs backend-only no Postgres |
| raiz física | worker de filesystem confinado |
| readiness | `ProjectStatusService`, somente leitura |
| cache visual | Zustand, nunca autoridade |

## Components

- **ProjectProvisioningClient**: obtém a sessão atual, envia contrato estrito e
  só atualiza o cache após resposta terminal válida.
- **ProjectProvisioningService**: coordena autenticação, RPC prepare, raiz
  confinada e RPC complete sem expor credenciais backend.
- **Provisioning RPCs**: serializam ownership do slug, preservam idempotência e
  usam o pointer ativo como commit marker observável.
- **ConfinedFilesystemWorker**: cria ou valida a raiz real dentro de
  `projectsRoot`, rejeitando traversal, symlink e troca de identidade.
- **ProjectStatusService**: continua somente leitura e recusa estado físico
  ausente ou incoerente.

## Data Flow

1. A UI gera IDs e chave idempotente opacos e envia o briefing inicial.
2. O BFF valida o token local, a sessão e a associação ao workspace.
3. A RPC prepare cria ou recupera projeto e brief com pointer nulo.
4. O worker cria ou valida a raiz física confinada.
5. A RPC complete grava o pointer somente para o par preparado.
6. A UI recebe o snapshot persistido, atualiza o cache e navega.
7. A Jornada consulta o GET read-only e recebe ArtifactIndex vazio válido.

### Importação de um projeto existente

Quando a UI importa um `ProjectBrief` para um slug novo, ela usa o mesmo
`ProjectProvisioningClient`/saga da criação manual em vez de gravar projeto e
brief separadamente. O documento adaptado é enviado como payload validado; a
resposta terminal do provisionador é o único commit usado para atualizar o
cache e navegar. Isso garante que a raiz física confinada exista antes do
primeiro `GET /status`.

Os artefatos copiados para intake carregam metadados de migração para
rastreabilidade, mas esses metadados não são parte do contrato público do
`ArtifactIndex`. O `ProjectStatusService` ignora apenas fontes internas
(`filesystem`, `skill_run` e `migration`) quando o tipo/path físico ainda não
está disponível; entradas públicas malformadas continuam falhando fechadas.

```mermaid
sequenceDiagram
  participant U as UI
  participant B as BFF
  participant D as Postgres
  participant F as Filesystem worker
  U->>B: POST provision + JWT
  B->>D: prepare
  D-->>B: projeto incompleto
  B->>F: ensure root
  F-->>B: raiz validada
  B->>D: complete
  D-->>B: projeto ativo
  B-->>U: projeto e brief
```

## Integration

A integração é exclusivamente local e une quatro interfaces existentes: proxy
Vite, boundary HTTP Fastify, Supabase Auth/Postgres e worker filho de filesystem.
O cliente fornece somente IDs, slug e documentos validados; o BFF deriva todas
as autoridades e paths. Falhas são devolvidas por códigos tratáveis e nenhuma
integração pode ativar o projeto isoladamente.

### Contrato HTTP

`POST /api/local/projects/provision`

- Headers: token do boundary local injetado pelo proxy, `Authorization: Bearer
  <sessão Supabase>` e `Idempotency-Key` opaca.
- Body estrito: `workspaceId`, `slug`, `name`, `projectId`, `briefId`, `briefData`
  e `fieldSources`.
- `201`: primeira conclusão; `200`: replay idempotente do mesmo contrato.
- `401/403`: sessão ou membership inválidos.
- `409`: slug, idempotency key ou payload conflitante.
- `422`: raiz ocupada por arquivo, symlink ou estado parcial incompatível.
- `503`: falha tratável antes da ativação; o projeto permanece invisível.

O header `authorization` deve ser redigido nos logs do Fastify. O BFF valida o
JWT antes de usar o cliente backend; o browser nunca recebe `service_role`.

Integrações internas: Supabase Auth, `workspace_members`, RPCs backend-only,
worker de filesystem e repository/cache do frontend. Não há serviço externo,
novo pacote ou chamada de rede fora do runtime local.

## Configuration

Nenhuma configuração mutável nova é introduzida. O serviço reutiliza as fontes
já compostas pelo launcher:

```yaml
projectProvisioning:
  projectsRoot: "derived from COHORT_REPO_ROOT/projetos"
  supabaseUrl: "SUPABASE_URL"
  serviceRole: "SUPABASE_SERVICE_ROLE_KEY"
  localBoundaryToken: "LOCAL_SKILL_RUNNER_TOKEN"
```

Paths, tokens e endpoints não entram no bundle do browser. O único valor vindo
da UI é o slug validado; o path físico é sempre derivado no servidor.

Configuration parameters e opções reutilizadas:

| Parâmetro | Fonte | Obrigatório | Exposição |
|---|---|---|---|
| `projectsRoot` | `COHORT_REPO_ROOT/projetos` | sim | backend |
| `supabaseUrl` | `SUPABASE_URL` | sim | backend |
| `serviceRole` | `SUPABASE_SERVICE_ROLE_KEY` | sim | segredo backend |
| `localBoundaryToken` | `LOCAL_SKILL_RUNNER_TOKEN` | sim | proxy/BFF |

### Saga e idempotência

1. A RPC `prepare` serializa por slug, valida membership e cria ou recupera o
   mesmo projeto/brief incompleto com pointer nulo.
2. O worker confinado garante que a raiz seja um diretório real sob
   `projectsRoot`; repetir é no-op.
3. A RPC `complete` só aponta o brief preparado para o mesmo projeto/workspace.
4. Overview já filtra pointer nulo; falhas intermediárias não aparecem como
   projeto utilizável.
5. Retry com a mesma chave e payload retoma a fase faltante. Payload divergente
   recebe `409`; nunca usa last-write-wins.

Supabase e filesystem não compartilham uma transação. A atomicidade observável
é o commit marker: somente o estado completo fica visível. Raiz preexistente
nunca é removida automaticamente. Órfão vazio permanece recuperável e não pode
ser interpretado como projeto ativo.

### Ownership do slug

`projetos/{slug}` é global ao repositório, enquanto a restrição atual do banco é
por workspace. A preparação deve serializar e rejeitar ownership divergente do
mesmo slug. Esta story não muda o layout público para `workspace/slug`.

## Capacidade preservada

- Demo continua local e sem BFF.
- Autosave, recovery, revisão humana e materialização mantêm seus contratos.
- `GET /status` continua fail-closed e sem side effects.
- O worker confinado permanece a única autoridade para criar a raiz.
- Nenhum deploy, publicação de campanha ou abertura da APP-19.

## Testing

1. Unitários do worker: raiz nova, replay, symlink, traversal e arquivo ocupante.
2. Serviço: auth, membership, prepare, root, complete, replay e conflito.
3. Fault injection em cada fase prova pointer nulo até a conclusão.
4. Concorrência do mesmo slug não duplica projeto, brief ou raiz.
5. Status: raiz real + zero artefatos retorna snapshot; raiz ausente continua
   erro explícito e GET não cria diretório.
6. E2E runtime real: UI cria projeto, Jornada responde 200 e mostra próxima
   skill em desktop e mobile.
7. Regressões W3.1/W2, Vitest, typecheck, lint e builds.

## Security

- JWT real e membership são obrigatórios além do token do boundary local.
- `authorization` e token local são redigidos nos logs.
- O worker é a única fronteira autorizada a criar diretório de projeto.
- RPCs de provisionamento são executáveis apenas pelo backend e revalidam o
  ator recebido contra `workspace_members`.

## Performance

O provisionamento ocorre uma vez por projeto. Meta local: p95 abaixo de 500 ms
sem instalação ou migration; nenhum polling é adicionado. Locks abrangem apenas
o slug em preparação e são liberados ao fim da transação.

## Monitoring

Emitir eventos sanitizados `project-provisioning-prepare`, `root`, `complete` e
`failed`, com fase, outcome e correlação opaca. Nunca registrar JWT, nome do
operador, payload do briefing ou path absoluto.

## Deployment

`deploy_type: none`. A migration roda somente no Supabase local desta story. O
launcher existente aplica migrations antes de iniciar BFF/UI. Rollback de código
mantém projetos preparados com pointer nulo e não remove roots preexistentes.

## Risks and Mitigation

| Risco | Mitigação |
|---|---|
| bypass de tenant por service role | validar JWT e membership dentro da RPC |
| slug concorrente entre workspaces | lock/ownership global e `409` |
| TOCTOU/symlink | reutilizar worker confinado, sem `mkdir` direto na rota |
| resposta perdida | contrato idempotente e retomável |
| projeto parcial visível | pointer nulo como commit marker |
| GET virar mutante | teste de ausência e snapshot de filesystem |

## Fora de escopo

- Remediar imports legados com declarações sem path físico; será avaliado após o
  core flow de criação voltar a ficar verde.
- Apagar roots órfãos automaticamente.
- Reabrir piloto humano antes dos gates automáticos e novo consentimento.
