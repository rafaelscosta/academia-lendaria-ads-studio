---
name: ads-creative-factory
description: "Fábrica de criativos de performance da Academia Lendár[IA]. De 1 briefing → N criativos de ad em ARQUÉTIPOS distintos (espécies de peça diferentes — dark, light, pessoa, mockup, UGC, didático), brand-locked, multi-formato, com gate anti-AI-slop. Use para produzir criativos de captação/lead-gen em escala. Triggers: criativo de ad, anúncio Meta, lote de criativos, semana de lives, captação de leads, peças por arquétipo."
version: "1.1.0"
user-invocable: true
argument-hint: "[campaign.yaml]"
---

## Invocação (slash command)

`/ads-creative-factory [campaign.yaml]`

Na interface, o adapter converte os finalistas curados pelo `briefista` em um
`campaign.yaml` fechado. No terminal, a skill recebe esse arquivo diretamente.
Formatos, variações, arquétipos e personas são campos de `params:` no YAML:

| Argumento | Default | O que faz |
|---|---|---|
| `campaign.yaml` (posicional) | — | Campanha estruturada com hooks já curados |
| `--formats` | `feed` | Formatos: `feed` (4:5) · `story` (9:16) · `square` (1:1) |
| `--variants N` | `1` | Variantes (instâncias) por mensagem — N×hooks = total de criativos |
| `--archetypes` | todos os 6 | Subconjunto de espécies a usar |
| `--personas` | Alan + 4 professores | Personas (fotos reais) para o arquétipo Pessoa/UGC |
| `brand_id` | `academia-lendaria` | Brand pack allowlisted |

O adapter preenche a copy de imagem e a copy de anúncio (`caption` +
`link_description`) por hook; ambas viajam no manifesto sanitizado.

# ads-creative-factory

Fábrica de criativos de **performance** (lead-gen) para a Academia Lendár[IA]. A
diversidade é de **ARQUÉTIPO** (a *espécie* da peça) — é isso que faz o stop-scroll,
não trocar objeto+copy dentro do mesmo molde.

**Motor:** OpenAI GPT Image via Codex CLI (`image_gen`). Texto-a-imagem para
fundos; **image-to-image EDIT** para preservar identidade de pessoas reais.

## Localização da implementação

Esta skill é autocontida em `.claude/skills/ads-creative-factory/`. Scripts,
fontes, brand pack, referências, logos e fotos permitidas viajam juntos. O
espelho `.agents/skills/ads-creative-factory/` deve ser byte a byte idêntico.

```bash
SKILL_DIR="$(git rev-parse --show-toplevel)/.claude/skills/ads-creative-factory"
python3 "$SKILL_DIR/scripts/prepare_assets.py" # 1x: variantes de logo/símbolos
ACF_OUT_DIR="$(mktemp -d)" python3 "$SKILL_DIR/scripts/factory.py" "$SKILL_DIR/campaign-archetypes-final.yaml"
```

> **Segredos:** a geração usa exclusivamente a sessão autenticada do Codex CLI.
> `OPENAI_API_KEY` e `CODEX_API_KEY` não são exigidas nem herdadas pelo runtime.
> Outputs ficam fora da skill, sob a raiz indicada por `ACF_OUT_DIR`.

## Os 6 arquétipos (eixo primário) — `data/archetypes.yaml`

| Arquétipo | Modo | Linguagem |
|---|---|---|
| dark_editorial | hybrid (dark) | fundo preto + objeto dourado |
| light_clean | hybrid (light) | fundo cream + texto escuro |
| person_authority | person (EDIT) | rosto REAL do expert + cena temática |
| mockup_product | mockup | tela/dashboard (devices variados) |
| ugc_native | ugc | story nativo do Instagram (9:16) |
| didactic_compare | didactic | comparação ✕/✓ (3 estilos) |

O factory sorteia arquétipos **distintos** por job (eixo primário) + variação
interna por instância (estilo/device/foto) → diversidade entre E dentro das espécies.

## campaign.yaml

```yaml
campaign: "semana"
brand_id: "academia-lendaria"
params:
  primary_axis: "archetype"
  variants_per_hook: 3
  formats: ["feed","story","square"]
  personas: ["alan-nicolas","fran-martins","erica-souza","rafael-costa","bruno-gentil"]
hooks:
  - { id: H, mechanism: ..., eyebrow: "...", headline: "...", emphasis_word: "...",
      sub: "...", cta: "...", native_text: "...(ugc)", compare: {...(didactic)} }
```

## Modo carrossel

Use quando a peça precisa de sequência narrativa (capa/hook → corpo → CTA), não
como 7º arquétipo. A invocação continua CLI-first:

```bash
python3 "$SKILL_DIR/scripts/carousel_copy_adapter.py" copy.yaml -o hooks.yaml
python3 "$SKILL_DIR/scripts/factory.py" campaign-carousel.yaml
```

Schema mínimo do hook:

```yaml
hooks:
  - id: "aula-carousel"
    mode: "carousel"
    caption: "Legenda do anúncio..."
    link_description: "Descrição do link..."
    slides:
      - { role: "hook", headline: "Capa forte", source_slide: 1 }
      - { role: "body", headline: "Ideia do corpo", sub: "1-3 linhas", source_slide: 2 }
      - { role: "cta", headline: "Fechamento", cta: "Quero participar", source_slide: 3 }
```

`slides[]` aceita 3-10 itens; primeiro `role: hook`, último `role: cta`. O
adapter aceita YAML `carousel_output` do `create-carousel` como formato primário
e Markdown com headings explícitos de slide como fallback. Custo esperado:
`single_bg` usa ~1 chamada de imagem por carrossel e re-typeset vetorial por slide;
`per_slide` usa 1 chamada por slide e passa por gate de paleta inter-slides.

Exemplo representativo versionado: `campaign-archetypes-final.yaml`.

## Pipeline

copy (will-binder) → **arquétipo** (eixo primário) → variação secundária → geração
por modo → **gate archetype-aware** (dark/light/native) → logo discreto + finish →
**revisão final** → **multi-formato** (mesma cena reenquadrada). Anti-saturação +
acervo auto-curado. Pessoa = foto REAL via EDIT (nunca likeness gerada do zero).

## Princípios inegociáveis

- Diversidade = arquétipo (espécie), não elemento dentro do molde.
- Logo NUNCA difundido (asset fixo, composto discreto).
- Pessoa = EDIT da foto real ("mantenha a pessoa, troque o fundo"); nunca gerar rosto (FR20).
- Revisar o entregável FINAL com olho crítico, não confiar na cadeia.

## Estrutura da skill

```
.claude/skills/ads-creative-factory/
  SKILL.md                       — este arquivo (entry point)
  scripts/                       — pipeline Python (factory, gate, person, archetype_render, ...)
  data/                          — archetypes.yaml, hooks-library.yaml, personas.yaml, variation-axes.yaml, anchor-library.json
  fonts/                         — InstrumentSerif, InterTight, JetBrainsMono
  brand/                         — academia-lendaria.yaml (brand-pack, paths repo-relativos)
  personas/                      — fotos reais autorizadas para Pessoa/UGC
  assets/brand/                  — logos, símbolos e foto real do founder
  refs/                          — âncoras visuais auto-curadas (anchors/)
  campaign-archetypes-final.yaml — exemplo de campanha
```

Nunca versionar `out/`, `tmp/`, `__pycache__/`, `.last`, manifests de execução
ou imagens geradas para projetos reais dentro da pasta da skill.
