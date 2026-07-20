# Academia Lendaria Ads Studio

Repositorio privado do painel operacional de marketing e da Ads Creative Factory da Academia Lendaria.

O produto unifica briefing, mapa de skills, jornada de campanha, squad de trafego, geracao de criativos e operacao das 31 skills por painel ou Codex CLI local. A publicacao final em plataformas de anuncios continua sendo uma decisao humana.

## Estrutura

- `apps/academia-lendaria-ads-studio/`: interface, BFF, Supabase, testes e evidencias (raiz do produto).
- `.claude/skills/`: fonte canonica das **31 skills** (+ utilitarios).
- `.agents/skills/`: espelho literal para Codex — deve ser byte-idêntico a `.claude/skills` (`npm run skills:mirror-check` quando disponivel, ou `diff -rq`).
- `data/`: catalogo, contratos, regras de desbloqueio e fixtures controladas.
- `scripts/`: launcher local e validadores **internos** (nao sao API de produto; nao usam paths absolutos de autor).
- `docs/stories/epic-8` … `epic-23`: historias e evidencias (Waves por epic).
- `briefing.html` e `mapa-skills.html`: interfaces standalone integradas ao produto.

### Mapa de skills (HTTP)

`mapa-skills.html` deve ser aberto via servidor HTTP (nao `file://`):

```bash
python3 -m http.server 8765 --bind 127.0.0.1
# http://127.0.0.1:8765/mapa-skills.html
```

A contagem exibida e **31 skills** (N12 + Tráfego Aula 3), alinhada ao catalogo em `data/`.

### Catalogo e autoria (CLI-first)

O catalogo publico e pinado/validado por scripts CLI (`npm run catalog:validate`, `catalog:generate`, `catalog:repin`). Nao ha UI de edicao de catalogo — fronteira deliberada (CLI-first). Ver tambem `apps/academia-lendaria-ads-studio/README.md`.

### Hospedagem / Vercel

**Nao ha deploy Vercel de producao neste repositorio.** Qualquer `vercel.json` residual foi removido (23.W6.5). Topologia de hosting fica em ADR separado (Epic 22 W6 / HB-HOSTING-ADR) — fora do escopo de higiene.

## Requisitos

- Node.js 22
- Docker Desktop
- Supabase CLI
- Codex CLI autenticado com a assinatura ChatGPT
- **Python 3.10+** no PATH (`python3` / `python` / `py`) — runtime da Creative Factory
- **pip deps** da Creative Factory: `numpy`, `Pillow`, `PyYAML`
  (`pip install -r .claude/skills/ads-creative-factory/requirements.txt`)
- **ImageMagick** no PATH (`magick` ou `convert`) — finish/composição de criativos

Nao e necessaria uma chave da OpenAI. O preflight da Creative Factory roda o
`doctor` **completo** (sem `--pack-only`) no painel e no runner; se ImageMagick,
Python/modules ou Codex falharem, a geracao de lote fica bloqueada com acao
explicita na UI.

## Primeira execucao

```bash
cd apps/academia-lendaria-ads-studio
npm ci
npm run studio
```

O launcher prepara o Supabase local, inicia o BFF e abre a interface em `http://127.0.0.1:5177`.

Para manter a conta de teste fixa neste checkout, crie um `.env` na raiz:

```bash
MARKETING_STUDIO_FIXED_TEST_LOGIN=true
```

Com essa flag, todo `npm run studio` cria a conta quando ausente ou restaura a
senha quando ela tiver sido alterada. O processo e local-only, nao apaga dados e
nao substitui o fluxo de primeiro acesso em outros checkouts.

Para recriar tambem os dados controlados de demonstracao:

```bash
npm run studio:seed-demo
```

Credenciais locais de demonstracao:

- Email: `demo@academialendaria.local`
- Senha: `adsfactory`

## Verificacao

```bash
npm run studio:status
npm run catalog:validate
npm run typecheck
npm run lint
npm test
npm run build
npm run build:server
npm run test:launcher
uv run --with-requirements ../../.claude/skills/ads-creative-factory/requirements.txt \
  python -m unittest discover -s ../../.claude/skills/ads-creative-factory/scripts/__tests__ -p 'test_*.py'
```

Os testes E2E especializados estao documentados em `apps/academia-lendaria-ads-studio/package.json`.

## Contratos publicos da jornada (pin/lock)

Fonte unica de verdade do pin de release publica:

- Lock: `data/contracts/public-skill-contract.lock.json`
- Catalogo pinado: `data/contracts/public-skill-catalog.1.0.0.json`
- Regras pinadas: `data/contracts/public-skill-unlock-rules.0.1.0.json`

Consumidores (gerador, servidor, cliente) **nao** mantem literais de hash
independentes. O gerador le o lock e emite:

- `apps/academia-lendaria-ads-studio/shared/public-skill-contract.ts`
- `publicSkillContract` em `src/generated/skill-catalog.ts`

```bash
# Valida hashes do catalogo/rules contra o lock e regenera os modulos.
cd apps/academia-lendaria-ads-studio
npm run catalog:generate

# Re-pin atomico apos alterar catalogo/rules publicos (atualiza lock + gera modulos).
npm run contracts:release
# equivalente: node ../../scripts/generate-skill-catalog.mjs --repin
```

Se catalogo ou rules divergirem do lock sem `--repin`, o gerador falha (fail-closed).
Detalhes e evidencia: `docs/stories/epic-23/evidence/23.W1.1-public-contract-lock.md`.

## Propriedade intelectual

Este repositorio e privado. Consulte `.claude/skills/ads-creative-factory/THIRD_PARTY_NOTICES.md` antes de redistribuir codigo, marcas, fontes, imagens de referencia ou fotografias.
