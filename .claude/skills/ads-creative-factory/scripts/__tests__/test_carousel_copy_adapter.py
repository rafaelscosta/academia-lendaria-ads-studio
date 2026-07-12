from __future__ import annotations

import sys
import tempfile
import unittest
from pathlib import Path

import yaml


SCRIPTS_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SCRIPTS_DIR))

import carousel_copy_adapter as adapter  # noqa: E402


class CarouselCopyAdapterTest(unittest.TestCase):
    def test_structured_yaml_maps_create_carousel_to_hooks(self):
        source = """
carousel_output:
  formula:
    name: O Professor
  slides:
    - n: 1
      role: cover
      copy: |
        Como transformar aula em sistema
        sem inventar prova
    - n: 2
      role: body
      copy: Conecte cada promessa a um trecho da fonte.
    - n: 3
      role: close
      copy: Salva esse roteiro antes da próxima campanha.
  caption:
    hook_line: "A copy boa começa na fonte."
    body: "Use a aula como teto da verdade."
    cta: "Comenta FONTE."
    hashtags: "#marketing #ia"
  first_comment: "Comenta FONTE para receber o checklist."
  metadata:
    next_action: "Comenta FONTE"
"""
        result = adapter.convert_copy_to_hooks(
            source, source_name="copy.yaml", input_format="yaml", hook_id="will-carousel"
        )

        hook = result["hooks"][0]
        self.assertEqual(hook["id"], "will-carousel")
        self.assertEqual(hook["mode"], "carousel")
        self.assertEqual(hook["headline"], "Como transformar aula em sistema")
        self.assertEqual(hook["link_description"], "Comenta FONTE para receber o checklist.")
        self.assertEqual([slide["role"] for slide in hook["slides"]],
                         ["hook", "body", "cta"])
        self.assertEqual([slide["source_slide"] for slide in hook["slides"]], [1, 2, 3])
        self.assertEqual(hook["slides"][0]["sub"], "sem inventar prova")
        self.assertEqual(hook["slides"][-1]["cta"], "Comenta FONTE")
        self.assertIn("A copy boa começa na fonte.", hook["caption"])

    def test_structured_yaml_preserves_template_fields_bullets_cards_and_footer(self):
        source = """
carousel_output:
  footer: "SEMANA · TESTE"
  slides:
    - n: 1
      role: cover
      template: cover
      copy: Hook principal
      chips: ["9 PASSOS", "AO VIVO"]
    - n: 2
      role: body
      template: steps_bullets
      copy: Corpo rico
      bullets:
        - text: "Use /briefing antes do /copy."
          bold: ["antes"]
          code: ["/briefing", "/copy"]
      callout:
        text: "Menos perda entre ideia e execução."
        emphasis: "Menos perda"
    - n: 3
      role: body
      copy: Comparação
      comparison:
        before: "Prompt solto"
        after: "Sistema rastreável"
    - n: 4
      role: close
      copy: Fechamento
      cta: Quero entrar
"""
        result = adapter.convert_copy_to_hooks(
            source, source_name="copy.yaml", input_format="yaml", hook_id="rich-carousel"
        )

        hook = result["hooks"][0]
        self.assertEqual(hook["footer"], "SEMANA · TESTE")
        self.assertEqual(hook["slides"][0]["template"], "cover")
        self.assertEqual(hook["slides"][0]["chips"], ["9 PASSOS", "AO VIVO"])
        self.assertEqual(hook["slides"][1]["bullets"][0]["code"], ["/briefing", "/copy"])
        self.assertEqual(hook["slides"][1]["callout"]["emphasis"], "Menos perda")
        self.assertEqual([card["title"] for card in hook["slides"][2]["cards"]],
                         ["BEFORE", "AFTER"])

    def test_structured_yaml_preserves_object_metaphor_fields(self):
        source = """
carousel_output:
  material_family: "folded paper / origami, matte texture"
  emphasis_style: box
  type_voice: serif
  footer_style: bracketed_center
  carousel_scene: per_slide
  slides:
    - n: 1
      role: cover
      copy: Hook
      visual_metaphor: "a paper origami butterfly"
    - n: 2
      role: body
      copy: Corpo
      object_position: side
      visual_metaphor: "a paper staircase"
      paragraphs:
        - "Primeiro parágrafo."
        - "Segundo parágrafo."
      emphasis_style: box
    - n: 3
      role: close
      copy: Fechamento
"""
        result = adapter.convert_copy_to_hooks(
            source, source_name="copy.yaml", input_format="yaml", hook_id="object-carousel"
        )

        hook = result["hooks"][0]
        self.assertEqual(hook["material_family"], "folded paper / origami, matte texture")
        self.assertEqual(hook["emphasis_style"], "box")
        self.assertEqual(hook["type_voice"], "serif")
        self.assertEqual(hook["footer_style"], "bracketed_center")
        self.assertEqual(hook["carousel_scene"], "per_slide")
        self.assertEqual(hook["slides"][0]["visual_metaphor"], "a paper origami butterfly")
        self.assertEqual(hook["slides"][1]["object_position"], "side")
        self.assertEqual(hook["slides"][1]["paragraphs"],
                         ["Primeiro parágrafo.", "Segundo parágrafo."])

    def test_numbered_create_carousel_list_maps_to_listicle_items(self):
        source = """
carousel_output:
  carousel_format: listicle
  engagement_cta:
    action: "Comente STACK"
    reward: "eu te mando a lista clicável"
  slides:
    - n: 1
      role: cover
      copy: "Todo mundo usa IA. O ganho está no sistema."
    - n: 2
      role: body
      copy: "Ferramentas do stack"
      items:
        - "1. Briefing vivo — Promessa e restrição em uma fonte única → aiox.local/briefing"
        - "2. Copy auditável — Cada linha carrega origem e critério → aiox.local/copy"
        - "3. Gate visual — Contraste e marca antes da entrega → aiox.local/gate"
        - "4. Manifesto — Decisões e arquivos no mesmo rastro → aiox.local/manifest"
    - n: 3
      role: close
      copy: "Quer montar esse stack?"
"""
        result = adapter.convert_copy_to_hooks(
            source, source_name="copy.yaml", input_format="yaml", hook_id="listicle-carousel"
        )

        hook = result["hooks"][0]
        self.assertEqual(hook["carousel_format"], "listicle")
        self.assertEqual([slide["role"] for slide in hook["slides"]],
                         ["hook", "body", "body", "cta"])
        self.assertEqual([item["number"] for item in hook["slides"][1]["items"]], [1, 2])
        self.assertEqual([item["number"] for item in hook["slides"][2]["items"]], [3, 4])
        self.assertEqual(hook["slides"][1]["items"][0]["link"], "aiox.local/briefing")
        self.assertEqual(hook["slides"][-1]["engagement_cta"]["action"], "Comente STACK")

    def test_numbered_listicle_fails_loud_when_item_is_ambiguous(self):
        source = """
carousel_output:
  slides:
    - {n: 1, role: cover, copy: Hook}
    - n: 2
      role: body
      copy: Lista
      items:
        - "1. Item sem descrição clara"
        - "2. Segundo — descrição"
    - {n: 3, role: close, copy: Fechamento}
"""
        with self.assertRaisesRegex(ValueError, "ambíguo"):
            adapter.convert_copy_to_hooks(
                source, source_name="copy.yaml", input_format="yaml", hook_id="bad-listicle"
            )

    def test_markdown_headings_are_accepted_when_explicit(self):
        source = """
# Carrossel

## Slide 1 — CAPA/HOOK
Pare de tratar IA como aba solta.

## Slide 2 — CORPO
O ganho aparece quando briefing, copy e criativo conversam.

## Slide 3 — FECHAMENTO/CTA
Salva esse fluxo para a próxima campanha.

## Legenda
Uma legenda curta e rastreável.

## Primeiro comentário
Comenta SISTEMA.
"""
        result = adapter.convert_copy_to_hooks(
            source, source_name="copy.md", input_format="md", hook_id="md-carousel"
        )

        hook = result["hooks"][0]
        self.assertEqual(hook["id"], "md-carousel")
        self.assertEqual([slide["role"] for slide in hook["slides"]],
                         ["hook", "body", "cta"])
        self.assertEqual(hook["caption"], "Uma legenda curta e rastreável.")
        self.assertEqual(hook["link_description"], "Comenta SISTEMA.")

    def test_markdown_without_slide_headings_fails_loud(self):
        with self.assertRaisesRegex(ValueError, "carousel_output"):
            adapter.convert_copy_to_hooks(
                "texto solto sem headings reconhecíveis",
                source_name="copy.md",
                input_format="md",
            )

    def test_cli_writes_hooks_yaml(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            src = tmp / "copy.yaml"
            out = tmp / "hooks.yaml"
            src.write_text(
                """
carousel_output:
  slides:
    - {n: 1, role: cover, copy: Hook}
    - {n: 2, role: body, copy: Corpo}
    - {n: 3, role: close, copy: Fechamento}
  caption: Legenda
  link_description: Link
""",
                encoding="utf-8",
            )

            code = adapter.main([str(src), "-o", str(out)])

            self.assertEqual(code, 0)
            data = yaml.safe_load(out.read_text(encoding="utf-8"))
            self.assertEqual(data["hooks"][0]["slides"][2]["cta"], "Fechamento")


if __name__ == "__main__":
    unittest.main()
