# Arquitetura de distribuição npm do Marketing Studio

Status: Em implementação (Epic 21)

## Decisão

O Marketing Studio será distribuído como um pacote npm com um executável
`marketing-studio`. O pacote é uma ferramenta de projeto/CLI, não uma
biblioteca React para ser importada pela aplicação do aluno.

Uso alvo:

```bash
npm install --save-dev marketing-studio
npx marketing-studio init
npx marketing-studio doctor
npx marketing-studio start
```

O `postinstall` não inicia processos, não grava `.env` e não sobrescreve
arquivos do aluno.

## Fronteiras

| Área | Responsabilidade |
|---|---|
| `packages/marketing-studio` | Manifesto npm, binário CLI, configuração e ciclo de vida |
| runtime distribuível | Frontend/BFF compilados, contratos públicos, migrations e assets autorizados |
| projeto do aluno | `.marketing-studio/`, `projetos/`, `.env` e dados do próprio aluno |
| dependências de máquina | Node 22 LTS, Docker/Supabase CLI e Codex CLI quando a capacidade exigir |

O launcher legado ainda resolve `repoRoot` e `appRoot` como caminhos do
monorepo. A portabilidade será concluída em uma story própria; nenhum pacote
publicado deve depender de `../../apps` ou de paths absolutos.

## Contrato do CLI

- `init`: cria configuração idempotente e diretórios mínimos.
- `doctor`: verifica Node, projeto, runtime e dependências opcionais sem
  revelar segredos.
- `start`: inicia o runtime empacotado, com portas configuráveis e estado
  persistente.
- `status`: mostra o estado sem iniciar processos.
- `stop`: encerra somente processos pertencentes ao projeto corrente.
- `update`: aplica migrações de configuração sem apagar dados.

## Segurança e publicação

O pacote não pode incluir `.env`, tokens, logs, dados reais ou snapshots de
alunos. Skills e materiais licenciados só entram em um canal de distribuição
autorizado; a publicação pública exige um gate de direitos separado.

Cada release deve ter `engines.node` compatível com Node 22, changelog,
proveniência npm e um teste de instalação limpa em diretório temporário.

## Gates de saída

1. `npm pack --dry-run` não contém segredos, `node_modules` ou dados reais.
2. `npm install` em projeto vazio termina sem `postinstall` destrutivo.
3. `init`, `doctor`, `status` e `stop` são idempotentes.
4. O runtime inicia em uma instalação limpa com Node 22 e configuração válida.
5. Uma versão canária é validada por um aluno antes da publicação estável.
