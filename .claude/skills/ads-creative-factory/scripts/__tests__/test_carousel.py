from __future__ import annotations

import io
import os
import re
import sys
import tempfile
import types
import unittest
from contextlib import ExitStack
from pathlib import Path
from unittest import mock

from PIL import Image, ImageDraw


SCRIPTS_DIR = Path(__file__).resolve().parents[1]
FIXTURE_PACK = SCRIPTS_DIR.parent / "fixtures/packs/brand-alpha"
sys.path.insert(0, str(SCRIPTS_DIR))

import alib  # noqa: E402
import carousel  # noqa: E402
import factory  # noqa: E402
import gate  # noqa: E402
import typeset  # noqa: E402


def _brand() -> dict:
    return {
        "name": "Synthetic Carousel Test",
        "palette": {
            "primary": "#102030",
            "secondary": "#203040",
            "background": "#0a1018",
            "foreground": "#f4f7fa",
            "accent": "#39d98a",
            "gold": "#39d98a",
            "text": "#f4f7fa",
            "surface": "#0a1018",
        },
        "rules": {
            "gold_min_coverage_pct": 0.0,
            "gold_max_coverage_pct": 100.0,
            "min_text_contrast": 1.0,
        },
        "formats": {
            "feed": {"aspect": "4:5", "w": 1080, "h": 1350},
            "story": {"aspect": "9:16", "w": 1080, "h": 1920},
            "square": {"aspect": "1:1", "w": 1080, "h": 1080},
            "safe_zone": {
                "feed": {"top_pct": 6, "bottom_pct": 6},
                "square": {"top_pct": 6, "bottom_pct": 6},
            },
        },
    }


def _slides(n: int = 3) -> list[dict]:
    slides = [
        {
            "role": "hook",
            "kicker": "SEMANA DE MARKETING",
            "headline": "Pare de tratar IA como ferramenta solta",
            "emphasis_word": "solta",
            "sub": "O ganho aparece quando tudo entra no mesmo fluxo.",
        }
    ]
    for i in range(2, n):
        slides.append({
            "role": "body",
            "kicker": f"{i - 1:02d} · SISTEMA",
            "headline": f"Slide de corpo {i} com uma ideia central",
            "emphasis_word": "ideia",
            "sub": "Uma explicação curta para manter leitura e ritmo visual.",
        })
    slides.append({
        "role": "cta",
        "kicker": "AO VIVO",
        "headline": "Entre para a Semana de Marketing com Claude Code",
        "emphasis_word": "Entre",
        "sub": "Veja a operação funcionando ao vivo.",
        "cta": "Quero participar grátis",
    })
    return slides


def _hook(n: int = 3) -> dict:
    return {
        "id": "carousel",
        "mode": "carousel",
        "mechanism": "system_network",
        "headline": "Semana de Marketing com Claude Code",
        "caption": "Legenda no nível do hook.",
        "link_description": "Descrição do link no nível do hook.",
        "slides": _slides(n),
        "params": {"finish": False},
    }


def _listicle_hook() -> dict:
    hook = _hook(4)
    hook["carousel_format"] = "listicle"
    hook["slides"][1] = {
        "role": "body",
        "items": [
            {
                "number": 1,
                "title": "Briefing vivo",
                "tagline": "Fonte única",
                "desc": "Promessa, público e restrição entram no mesmo insumo.",
                "link": "aiox.local/briefing",
                "visual_metaphor": "a gold source file over a dark desk",
            }
        ],
    }
    hook["slides"][2] = {
        "role": "body",
        "items": [
            {
                "number": 2,
                "title": "Copy auditável",
                "desc": "Cada linha carrega origem e critério de escolha.",
                "link": "aiox.local/copy",
            },
            {
                "number": 3,
                "title": "Gate visual",
                "desc": "A peça passa por contraste e marca antes da entrega.",
                "link": "aiox.local/gate",
            },
        ],
    }
    hook["slides"][-1]["engagement_cta"] = {
        "action": "Comente STACK",
        "reward": "eu te mando a lista clicável",
    }
    hook["slides"][-1].pop("cta", None)
    return hook


def _write_bg(path: str) -> None:
    Image.new("RGB", (1080, 1350), (8, 8, 9)).save(path, "PNG")


def _write_png(path: Path, color=(8, 8, 9), size=(24, 30)) -> None:
    Image.new("RGB", size, color).save(path, "PNG")


def _copy_image(src: str, dst: str, **_kwargs) -> str:
    Image.open(src).save(dst, "PNG")
    return dst


class CarouselRenderTest(unittest.TestCase):
    def test_steps_ghost_number_bleeds_outside_text_column(self):
        img = Image.new("RGB", (1080, 1350), (8, 8, 9))
        d = ImageDraw.Draw(img)

        bbox = typeset._ghost_number(
            img, d, 1080, 1350, "02", typeset.THEMES["dark"], top=180
        )

        glyph_w = bbox[2] - bbox[0]
        self.assertEqual(typeset.GHOST_NUMBER_ALPHA, 12)
        self.assertGreaterEqual(
            bbox[0],
            int(1080 * typeset.GHOST_NUMBER_TEXT_CLEAR_RATIO),
        )
        self.assertGreaterEqual(bbox[2] - 1080, glyph_w * 0.5)

    def test_code_pill_punctuation_stays_attached_when_wrapping(self):
        img = Image.new("RGB", (520, 220), (8, 8, 9))
        d = ImageDraw.Draw(img)
        units = typeset._rich_units("Use /copy.", code=["/copy"])
        f_code = typeset._font("JetBrainsMono.ttf", 22, 500)
        f_body = typeset._font("InterTight.ttf", 29, 420)
        maxw = int(typeset._w(d, "/copy", f_code) + 28 + typeset._w(d, ".", f_body) + 1)

        self.assertIn(("/copy", "code", "."), units)
        self.assertNotIn((".", "body"), units)
        with mock.patch.object(typeset.ImageDraw.ImageDraw, "text",
                               autospec=True) as draw_text:
            typeset._draw_rich_units(
                d, img, units, 86, 100, maxw, typeset.THEMES["dark"], line_h=42
            )

        copy_call = next(call for call in draw_text.call_args_list
                         if len(call.args) >= 3 and call.args[2] == "/copy")
        punct_call = next(call for call in draw_text.call_args_list
                          if len(call.args) >= 3 and call.args[2] == ".")
        self.assertGreater(punct_call.args[1][0], copy_call.args[1][0])
        self.assertEqual(punct_call.args[1][1], copy_call.args[1][1] - 9)

    def test_rich_punctuation_stays_attached_after_emphasis_and_bold(self):
        emphasis_units = typeset._rich_units(
            "Use etapas rastreáveis , não prompts soltos.",
            emphasis=["etapas rastreáveis"],
        )
        bold_units = typeset._rich_units(
            "A campanha ganha memória , arquivo e entrega.",
            bold=["memória"],
        )

        self.assertIn(("rastreáveis", "emphasis", ","), emphasis_units)
        self.assertNotIn((",", "body"), emphasis_units)
        self.assertIn(("memória", "bold", ","), bold_units)
        self.assertNotIn((",", "body"), bold_units)

    def test_quote_mixed_line_advance_uses_largest_font_and_centers_block(self):
        img = Image.new("RGB", (1080, 1350), (8, 8, 9))
        d = ImageDraw.Draw(img)
        captured = {}

        def capture_draw(_d, lines, x, y, line_h):
            captured.update({"lines": lines, "x": x, "y": y, "line_h": line_h})
            return y + typeset._mixed_block_height(lines, line_h)

        with mock.patch.object(typeset, "_draw_mixed_lines", side_effect=capture_draw):
            typeset._draw_quote_callout(
                d,
                img,
                {
                    "headline": "A campanha lembra o que decidiu.",
                    "emphasis_word": "lembra",
                },
                typeset.THEMES["dark"],
                typeset.THEMES["dark"]["gold"],
                top_pad=81,
                bottom_pad=81,
                slide_index=2,
            )

        first_line = captured["lines"][0]
        largest_metric = max(sum(fnt.getmetrics()) for _text, fnt, _color in first_line)
        self.assertGreaterEqual(
            typeset._mixed_line_advance(first_line, captured["line_h"]),
            largest_metric,
        )
        rect = [86, 81 + 146, 1080 - 86, 1350 - 81 - 116]
        block_h = typeset._mixed_block_height(captured["lines"], captured["line_h"])
        self.assertEqual(captured["y"], int(rect[1] + (rect[3] - rect[1] - block_h) / 2))

    def test_body_slide_footer_replaces_old_afford(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            bg = tmp / "body-bg.png"
            out = tmp / "body-typeset.png"
            _write_bg(str(bg))

            with mock.patch.object(typeset.ImageDraw.ImageDraw, "text",
                                   autospec=True) as draw_text:
                typeset._render_slide_creative(
                    str(bg),
                    {
                        "role": "body",
                        "headline": "Slide de corpo com chamada central",
                        "emphasis_word": "central",
                        "sub": "Texto de apoio curto.",
                        "footer": "SEMANA · TESTE",
                    },
                    str(out),
                    slide_role="body",
                    slide_index=2,
                    slide_total=3,
                    H=1350,
                    safe_zone={"top_pct": 6, "bottom_pct": 6},
                )

            old_afford_calls = [
                call for call in draw_text.call_args_list
                if len(call.args) >= 3 and call.args[2] == "ARRASTE ->"
            ]
            footer_calls = [
                call for call in draw_text.call_args_list
                if len(call.args) >= 3 and call.args[2] == "ARRASTE →"
            ]
            self.assertEqual(old_afford_calls, [])
            self.assertEqual(len(footer_calls), 1)
            footer_x, footer_y = footer_calls[0].args[1]
            self.assertGreater(footer_x, 1080 / 2)
            bottom_pad = max(78, int(1350 * 6 / 100))
            self.assertEqual(footer_y, 1350 - max(44, int(bottom_pad * 0.56)))

    def test_bracketed_center_footer_draws_centered_swipe_label(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            bg = tmp / "body-bg.png"
            out = tmp / "body-typeset.png"
            _write_bg(str(bg))

            with mock.patch.object(typeset.ImageDraw.ImageDraw, "text",
                                   autospec=True) as draw_text:
                typeset._render_slide_creative(
                    str(bg),
                    {
                        "role": "body",
                        "headline": "Slide de corpo com chamada central",
                        "emphasis_word": "central",
                        "sub": "Texto de apoio curto.",
                        "footer": "SEMANA · TESTE",
                        "footer_style": "bracketed_center",
                    },
                    str(out),
                    slide_role="body",
                    slide_index=2,
                    slide_total=3,
                    H=1350,
                    safe_zone={"top_pct": 6, "bottom_pct": 6},
                )

            footer_calls = [
                call for call in draw_text.call_args_list
                if len(call.args) >= 3 and call.args[2] == "[ ARRASTE → ]"
            ]
            self.assertEqual(len(footer_calls), 1)
            footer_x, _footer_y = footer_calls[0].args[1]
            self.assertGreater(footer_x, 430)
            self.assertLess(footer_x, 540)

    def test_bracketed_center_footer_omits_swipe_label_on_last_slide(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            bg = tmp / "cta-bg.png"
            out = tmp / "cta-typeset.png"
            _write_bg(str(bg))

            with mock.patch.object(typeset.ImageDraw.ImageDraw, "text",
                                   autospec=True) as draw_text:
                typeset._render_slide_creative(
                    str(bg),
                    {
                        "role": "cta",
                        "headline": "Feche a sequência sem chamada de arraste",
                        "emphasis_word": "sequência",
                        "sub": "O último slide não deve pedir swipe.",
                        "cta": "Quero participar",
                        "footer_style": "bracketed_center",
                    },
                    str(out),
                    slide_role="cta",
                    slide_index=5,
                    slide_total=5,
                    H=1350,
                    safe_zone={"top_pct": 6, "bottom_pct": 6},
                )

            footer_calls = [
                call for call in draw_text.call_args_list
                if len(call.args) >= 3 and call.args[2] == "[ ARRASTE → ]"
            ]
            self.assertEqual(footer_calls, [])

    def test_cover_visual_metaphor_top_starts_text_below_object_zone(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            bg = tmp / "cover-bg.png"
            out = tmp / "cover-typeset.png"
            _write_bg(str(bg))

            with mock.patch.object(typeset, "_draw_tracked",
                                   wraps=typeset._draw_tracked) as draw_tracked, \
                    mock.patch.object(typeset, "_draw_mixed_lines",
                                      wraps=typeset._draw_mixed_lines) as mixed_lines:
                typeset._render_slide_creative(
                    str(bg),
                    {
                        "role": "hook",
                        "template": "cover",
                        "kicker": "SEMANA DE MARKETING",
                        "headline": "A metáfora abre espaço para a mensagem",
                        "emphasis_word": "metáfora",
                        "chips": ["5 DOBRAS", "AO VIVO"],
                        "visual_metaphor": "a paper origami butterfly",
                        "object_position": "top",
                    },
                    str(out),
                    slide_role="hook",
                    slide_index=1,
                    slide_total=5,
                    H=1350,
                    safe_zone={"top_pct": 6, "bottom_pct": 6},
                )

            floor_y = int(1350 * 0.48)
            first_tracked_y = draw_tracked.call_args_list[0].args[1][1]
            headline_y = mixed_lines.call_args_list[0].args[3]
            self.assertGreaterEqual(first_tracked_y, floor_y)
            self.assertGreaterEqual(headline_y, floor_y)

    def test_cta_visual_metaphor_top_reflows_text_and_pill_above_footer(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            bg = tmp / "cta-bg.png"
            out = tmp / "cta-typeset.png"
            _write_bg(str(bg))

            with mock.patch.object(typeset, "_draw_tracked",
                                   wraps=typeset._draw_tracked) as draw_tracked, \
                    mock.patch.object(typeset, "_draw_mixed_lines",
                                      wraps=typeset._draw_mixed_lines) as mixed_lines, \
                    mock.patch.object(typeset.ImageDraw.ImageDraw, "rounded_rectangle",
                                      autospec=True) as rounded_rect:
                typeset._render_slide_creative(
                    str(bg),
                    {
                        "role": "cta",
                        "template": "cta",
                        "kicker": "PRÓXIMO PASSO",
                        "headline": "Entre na Semana de Marketing com uma operação clara",
                        "emphasis_word": "Marketing",
                        "sub": "Veja o fluxo funcionando com briefing, copy, criativo e revisão no mesmo sistema.",
                        "cta": "Quero participar grátis",
                        "visual_metaphor": "a paper plane landing on a clean target",
                        "object_position": "top",
                    },
                    str(out),
                    slide_role="cta",
                    slide_index=5,
                    slide_total=5,
                    H=1350,
                    safe_zone={"top_pct": 6, "bottom_pct": 6},
                )

            floor_y = int(1350 * 0.48)
            bottom_pad = max(78, int(1350 * 6 / 100))
            footer_y = 1350 - max(44, int(bottom_pad * 0.56))
            cta_rects = [
                call.args[1] for call in rounded_rect.call_args_list
                if call.kwargs.get("fill") == typeset.THEMES["dark"]["gold"]
                and call.kwargs.get("outline") == typeset.THEMES["dark"]["gold"]
                and call.kwargs.get("width") == 2
            ]

            self.assertGreaterEqual(draw_tracked.call_args_list[0].args[1][1], floor_y)
            self.assertGreaterEqual(mixed_lines.call_args_list[0].args[3], floor_y)
            self.assertEqual(len(cta_rects), 1)
            self.assertLess(cta_rects[0][3], footer_y - 20)

    def test_highlight_box_renders_gold_pixels_in_headline_region(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            bg = tmp / "object-bg.png"
            out = tmp / "object-typeset.png"
            _write_bg(str(bg))

            typeset._render_slide_creative(
                str(bg),
                {
                    "role": "body",
                    "template": "object_hero",
                    "kicker": "01 · BRIEFING",
                    "headline": "O briefing vira uma dobradura rastreável",
                    "emphasis_word": "dobradura",
                    "paragraphs": [
                        "A promessa e a restrição entram no mesmo plano.",
                        "O criativo passa a seguir uma sequência legível.",
                    ],
                    "emphasis_style": "box",
                    "type_voice": "serif",
                },
                str(out),
                slide_role="body",
                slide_index=2,
                slide_total=5,
                H=1350,
                safe_zone={"top_pct": 6, "bottom_pct": 6},
            )

            img = Image.open(out).convert("RGB")
            gold = typeset.THEMES["dark"]["gold"]
            region = img.crop((70, 720, 1030, 900))
            raw = region.tobytes()
            gold_pixels = sum(
                1 for idx in range(0, len(raw), 3)
                if all(abs(raw[idx + channel] - gold[channel]) <= 2 for channel in range(3))
            )
            self.assertGreater(gold_pixels, 1000)

    def test_all_slide_templates_render_vector_only(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            bg = tmp / "bg.png"
            _write_bg(str(bg))
            base = {
                "eyebrow": "SEMANA DE MARKETING",
                "kicker": "01 · TESTE",
                "headline": "Uma campanha que lembra o que decidiu",
                "emphasis_word": "lembra",
                "sub": "Texto de apoio curto para validar composição.",
                "cta": "Quero participar grátis",
                "footer": "SEMANA · TESTE",
                "chips": ["9 PASSOS", "AO VIVO"],
                "bullets": [
                    {"text": "Use /briefing antes do /copy.",
                     "code": ["/briefing", "/copy"], "bold": ["antes"]},
                    {"text": "A decisão fica rastreável.", "emphasis": ["rastreável"]},
                ],
                "paragraphs": [
                    "O briefing vira a primeira dobra do sistema.",
                    "A campanha ganha uma sequência que todos conseguem seguir.",
                ],
                "cards": [
                    {"kicker": "01", "title": "Briefing", "description": "Fonte viva."},
                    {"kicker": "02", "title": "Copy", "description": "Critério claro.",
                     "highlight": True},
                    {"kicker": "03", "title": "Criativo", "description": "Sistema visual."},
                    {"kicker": "04", "title": "Leitura", "description": "Ciclo fechado."},
                ],
                "callout": {"text": "Menos perda entre estratégia e execução.",
                            "emphasis": "Menos perda"},
            }
            roles = {
                "cover": "hook",
                "steps_bullets": "body",
                "cards_grid": "body",
                "statement": "body",
                "quote_callout": "body",
                "object_hero": "body",
                "object_side": "body",
                "cta": "cta",
            }
            for index, (template, role) in enumerate(roles.items(), start=1):
                with self.subTest(template=template):
                    out = tmp / f"{template}.png"
                    copy = {**base, "template": template}
                    typeset._render_slide_creative(
                        str(bg), copy, str(out), slide_role=role,
                        slide_index=index, slide_total=len(roles),
                        H=1080, safe_zone={"top_pct": 6, "bottom_pct": 6},
                    )
                    self.assertTrue(out.exists())

    def test_all_slide_templates_render_light_and_dark_with_wcag_text_tokens(self):
        templates = {
            "cover": "hook",
            "person_collage": "hook",
            "steps_bullets": "body",
            "cards_grid": "body",
            "framework_cards": "body",
            "statement": "body",
            "quote_callout": "body",
            "annotated_mockup": "body",
            "object_hero": "body",
            "object_side": "body",
            "item_banner": "body",
            "item_card": "body",
            "item_duo": "body",
            "cta": "cta",
            "save_close": "cta",
        }
        base = {
            "eyebrow": "ACADEMIA LENDÁR[IA]",
            "kicker": "01 · TESTE",
            "headline": "Uma campanha que mostra o sistema funcionando",
            "emphasis_word": "sistema",
            "sub": "Texto de apoio curto para validar composição.",
            "cta": "Quero participar grátis",
            "footer": "ACADEMIA · TESTE",
            "brand_carousel": {
                "handle": "@academialendaria",
                "site": "academialendaria.com",
                "tagline": "Marketing com IA",
            },
            "floating_cards": [
                {"type": "testimonial", "quote": "Ficou claro.", "author": "Aluno"},
                {"type": "stat", "value": "4x", "label": "mais clareza"},
                {"type": "chip", "label": "Aula ao vivo"},
            ],
            "persona": "alan-nicolas",
            "annotation": {"region": [55, 20, 24, 18], "label": "ponto-chave", "arrow": True},
            "bullets": [{"text": "Use /briefing antes do /copy.", "code": ["/briefing", "/copy"]}],
            "paragraphs": ["O briefing vira a primeira dobra do sistema."],
            "cards": [
                {"icon": "check", "kicker": "01", "title": "Promessa", "description": "Clareza."},
                {"icon": "alvo", "kicker": "02", "title": "Foco", "description": "Prioridade.", "highlight": True},
                {"icon": "raio", "kicker": "03", "title": "Tensão", "description": "Contraste."},
                {"icon": "grafico", "kicker": "04", "title": "Leitura", "description": "Ciclo."},
            ],
            "callout": {"text": "Menos perda entre estratégia e execução.", "emphasis": "Menos perda"},
            "items": [
                {"number": 1, "title": "Briefing vivo", "desc": "Fonte única.", "link": "aiox.local/briefing"},
                {"number": 2, "title": "Gate visual", "desc": "Contraste antes da entrega.", "link": "aiox.local/gate"},
            ],
            "engagement_cta": {
                "action": "Salve este post",
                "reward": "revise o checklist antes da campanha",
            },
        }
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            fake_person = Image.new("RGBA", (320, 620), (0, 0, 0, 0))
            pd = ImageDraw.Draw(fake_person)
            pd.ellipse([68, 18, 252, 202], fill=(70, 58, 48, 255))
            pd.rounded_rectangle([84, 190, 236, 610], radius=60, fill=(42, 34, 28, 255))

            with mock.patch.object(typeset, "_person_cutout_for_copy", return_value=fake_person):
                for theme, bg_color in {
                    "dark": (8, 8, 9),
                    "light": typeset.THEMES["light"]["surface"],
                }.items():
                    P = typeset.THEMES[theme]
                    for color_key in ("ink", "dim", "gold", "mono", "cta"):
                        self.assertGreaterEqual(
                            alib.contrast_ratio(P[color_key], P["surface"]),
                            4.5,
                            f"{theme} {color_key} sobre surface",
                        )
                    self.assertGreaterEqual(
                        alib.contrast_ratio(_highlight_text := typeset._highlight_box_text_color(P["gold"]), P["gold"]),
                        4.5,
                        f"{theme} texto sobre gold {_highlight_text}",
                    )
                    bg = tmp / f"bg-{theme}.png"
                    Image.new("RGB", (1080, 1350), bg_color).save(bg, "PNG")
                    for index, (template, role) in enumerate(templates.items(), start=1):
                        with self.subTest(theme=theme, template=template):
                            out = tmp / f"{theme}-{template}.png"
                            copy = {**base, "template": template}
                            if template in {"item_banner", "item_card"}:
                                copy["items"] = [base["items"][0]]
                            typeset._render_slide_creative(
                                str(bg), copy, str(out), theme=theme,
                                slide_role=role, slide_index=index,
                                slide_total=len(templates), H=1080,
                                safe_zone={"top_pct": 6, "bottom_pct": 6},
                            )
                            self.assertTrue(out.exists())

    def test_gate_contrast_proxy_uses_theme_aware_text_color(self):
        brand = _brand()
        brand["palette"]["cream_ink"] = "#1a1712"
        brand["rules"]["min_text_contrast"] = 4.5

        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            light_img = tmp / "light.png"
            dark_img = tmp / "dark.png"
            _write_png(light_img, typeset.THEMES["light"]["surface"], size=(320, 400))
            _write_png(dark_img, typeset.THEMES["dark"]["surface"], size=(320, 400))

            light_result = gate.evaluate(str(light_img), brand, theme="light")
            dark_result = gate.evaluate(str(dark_img), brand, theme="dark")

        self.assertTrue(light_result["checks"]["contrast_proxy"]["pass"])
        self.assertGreaterEqual(light_result["checks"]["contrast_proxy"]["value"], 4.5)
        self.assertEqual(light_result["brand_adherence_pct"], 100.0)
        self.assertTrue(dark_result["checks"]["contrast_proxy"]["pass"])
        self.assertGreaterEqual(dark_result["checks"]["contrast_proxy"]["value"], 4.5)

    def test_person_photo_resolver_skips_corrupt_candidate_and_uses_next(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            local = tmp / "personas" / "alan-nicolas"
            local.mkdir(parents=True)
            corrupt = local / "foto-01.png"
            selected = local / "foto-02.png"
            fallback = tmp / "fallback.png"
            corrupt.write_bytes(b"not an image")
            Image.new("RGB", (12, 12), (26, 23, 18)).save(selected, "PNG")
            Image.new("RGB", (12, 12), (237, 235, 230)).save(fallback, "PNG")

            fake_person_mod = types.SimpleNamespace(
                get=lambda persona_id: {"preferred_photo": fallback.name},
                _photos=lambda persona: [fallback],
            )
            stderr = io.StringIO()
            with mock.patch.object(typeset.alib, "ROOT", tmp), \
                    mock.patch("sys.stderr", new=stderr):
                photo = typeset._resolve_person_photo(
                    {"persona": "alan-nicolas"},
                    fake_person_mod,
                )

        self.assertEqual(Path(photo), selected)
        self.assertIn("foto ilegível ignorada", stderr.getvalue())

    def test_person_collage_explicit_photo_wins_before_resolver_fallbacks(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            local = tmp / "personas" / "alan-nicolas"
            local.mkdir(parents=True)
            explicit = tmp / "explicit-bw.jpg"
            fallback = local / "foto-01.png"
            Image.new("RGB", (12, 12), (26, 23, 18)).save(explicit, "JPEG")
            Image.new("RGB", (12, 12), (237, 235, 230)).save(fallback, "PNG")

            fake_person_mod = types.SimpleNamespace(
                get=lambda persona_id: {"preferred_photo": fallback.name},
                _photos=lambda persona: [fallback],
            )
            with mock.patch.object(typeset.alib, "ROOT", tmp):
                photo = typeset._resolve_person_photo(
                    {"persona": "alan-nicolas", "photo": str(explicit)},
                    fake_person_mod,
                )

        self.assertEqual(Path(photo), explicit)

    def test_slide_photo_maps_to_person_collage_copy_with_fallback_alias(self):
        hook = _hook(3)
        hook["theme"] = "light"
        slide = hook["slides"][0]
        slide["template"] = "person_collage"
        slide["persona"] = "alan-nicolas"
        slide["photo"] = "assets/brand/team/alan-nicolas/46_midiakit_editorial-bw-profile-avatar.jpg"

        copy = carousel._slide_copy(hook, slide, _brand(), theme=hook["theme"])

        self.assertEqual(copy["photo"], slide["photo"])
        self.assertEqual(copy["persona_photo"], slide["photo"])

    def test_person_collage_layout_keeps_cutout_clear_of_headline(self):
        line_h = 90
        headline_bottom = 382
        bottom_pad = 81
        _px, py, _pw, ph = typeset._person_collage_layout(
            1080, 1350,
            headline_bottom=headline_bottom,
            line_h=line_h,
            bottom_pad=bottom_pad,
            source_w=620,
            source_h=1120,
        )
        max_overlap = typeset._person_collage_headline_overlap_limit(line_h)
        footer_floor = 1350 - bottom_pad - 18

        self.assertGreaterEqual(py, headline_bottom - max_overlap)
        self.assertLessEqual(py + ph, footer_floor)

    def test_person_cutout_alpha_is_feathered_and_has_top_headroom(self):
        cutout = Image.new("RGBA", (32, 40), (0, 0, 0, 0))
        cd = ImageDraw.Draw(cutout)
        cd.rectangle([8, 4, 24, 36], fill=(42, 34, 28, 255))

        prepared = typeset._prepare_person_cutout(cutout, top_padding=6, feather_px=2.0)
        alpha = prepared.getchannel("A")
        top_edge_alpha = alpha.getpixel((16, 10))
        center_alpha = alpha.getpixel((16, 22))

        self.assertEqual(prepared.height, cutout.height + 6)
        self.assertGreater(top_edge_alpha, 0)
        self.assertLess(top_edge_alpha, 255)
        self.assertGreater(center_alpha, top_edge_alpha)

    def test_brand_scene_prompt_drives_bg_prompt_without_script_hex(self):
        brand = _brand()
        brand["carousel"] = {
            "default_theme": "light",
            "scene_prompt": {
                "dark": "DARK BRAND SCENE {aspect}. NO-TEXT.",
                "light": "LIGHT BRAND SCENE {aspect}. NO-TEXT.",
            },
        }
        hook = _hook(3)
        hook["theme"] = "light"
        hook["material_family"] = "matte cream paper"

        prompt = carousel._build_bg_prompt(brand=brand, hook=hook, fmt="feed")

        self.assertIn("LIGHT BRAND SCENE 4:5", prompt)
        self.assertIn("SUBJECT: system_network.", prompt)
        self.assertIn("MATERIAL FAMILY: matte cream paper.", prompt)
        self.assertIn("overscan", prompt)
        script = Path(carousel.__file__).read_text(encoding="utf-8")
        self.assertIsNone(re.search(r"#[0-9a-fA-F]{6}", script))

    def test_person_collage_prompt_forbids_generated_people_and_template_auto_assigns(self):
        brand = _brand()
        brand["carousel"] = {
            "scene_prompt": {"dark": "DARK BRAND SCENE {aspect}. NO-TEXT."}
        }
        hook = _hook(3)
        hook["slides"][0]["persona"] = "alan-nicolas"
        hook["slides"][0]["floating_cards"] = [
            {"type": "testimonial", "quote": "Clareou.", "author": "Aluno"},
            {"type": "stat", "value": "3x", "label": "mais foco"},
        ]

        assigned = carousel._assign_slide_templates(hook["slides"])
        prompt = carousel._build_bg_prompt(brand=brand, hook=hook, fmt="feed", slide=assigned[0])

        self.assertEqual(assigned[0]["template"], "person_collage")
        self.assertIn("Do not include any person", prompt)

    def test_annotated_mockup_rejects_region_outside_percent_bounds(self):
        hook = _hook(3)
        hook["slides"][1]["template"] = "annotated_mockup"
        hook["slides"][1]["annotation"] = {
            "region": [88, 20, 20, 12],
            "label": "fora",
            "arrow": True,
        }

        with self.assertRaisesRegex(ValueError, "fora de \\[0,100\\]"):
            carousel.validate_carousel_hook(hook)

    def test_item_duo_keeps_number_b_clear_of_right_text_block(self):
        img = typeset._listicle_surface(1080, 1080, typeset.THEMES["dark"])
        d = ImageDraw.Draw(img)
        copy = {
            "template": "item_duo",
            "items": [
                {"number": 1, "title": "Primeiro item", "desc": "Texto A."},
                {"number": 2, "title": "Segundo item", "tagline": "Kicker B", "desc": "Texto B."},
            ],
        }
        starts = []
        number_bottom = 700

        def fake_number(_d, item, _P, **_kwargs):
            if item.get("number") == 2:
                return [780, 620, 930, number_bottom]
            return [0, 0, 100, 120]

        def fake_body(_d, item, x, y, maxw, _P, **_kwargs):
            if item.get("number") == 2:
                starts.append(y)
            return y + 40

        with mock.patch.object(typeset, "_draw_item_number_at", side_effect=fake_number), \
                mock.patch.object(typeset, "_draw_item_body", side_effect=fake_body):
            typeset._draw_item_duo(
                d, img, copy, typeset.THEMES["dark"], typeset.THEMES["dark"]["gold"],
                top_pad=72, bottom_pad=78, slide_index=2,
            )

        self.assertTrue(starts)
        self.assertGreaterEqual(starts[-1] - number_bottom, typeset.ITEM_DUO_NUMBER_CLEARANCE)

    def test_listicle_templates_render_vector_surface_scene_and_links(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            bg = tmp / "bg.png"
            _write_bg(str(bg))
            base = {
                "role": "body",
                "footer": "STACK · TESTE",
                "emphasis_style": "box",
                "type_voice": "serif",
                "items": [
                    {
                        "number": 1,
                        "title": "Briefing vivo",
                        "desc": "Uma fonte única para promessa e restrição.",
                        "link": "aiox.local/briefing",
                    },
                    {
                        "number": 2,
                        "title": "Gate visual",
                        "desc": "Contraste e marca antes da entrega.",
                        "link": "aiox.local/gate",
                    },
                ],
            }
            cases = {
                "item_card": [base["items"][0]],
                "item_banner": [base["items"][0]],
                "item_duo": base["items"],
            }
            for index, (template, items) in enumerate(cases.items(), start=1):
                with self.subTest(template=template):
                    out = tmp / f"{template}.png"
                    typeset._render_slide_creative(
                        str(bg),
                        {**base, "template": template, "items": items},
                        str(out),
                        slide_role="body",
                        slide_index=index,
                        slide_total=3,
                        H=1080,
                        safe_zone={"top_pct": 6, "bottom_pct": 6},
                    )
                    self.assertTrue(out.exists())
                    rendered = Image.open(out).convert("RGB")
                    self.assertEqual(rendered.getpixel((20, 20)), typeset.THEMES["dark"]["surface"])

    def test_listicle_salience_prefers_textured_half_of_master(self):
        master = Image.new("RGB", (600, 400), (4, 4, 5))
        d = ImageDraw.Draw(master)
        d.rectangle([300, 0, 599, 399], fill=(18, 16, 14))
        for x in range(320, 590, 24):
            d.line([x, 20, x - 120, 380], fill=(201, 178, 152), width=4)
        for y in range(40, 380, 34):
            d.rectangle([360, y, 560, y + 8], fill=(88, 70, 48))

        windows = carousel._select_salient_windows(master, 200, 200, 1)

        self.assertTrue(windows)
        selected = windows[0]
        center_x = selected["left"] + selected["crop_w"] / 2
        self.assertGreater(center_x, master.width / 2)
        self.assertGreater(selected["score"], 0)

    def test_item_duo_places_item_b_number_on_right_block_side(self):
        img = typeset._listicle_surface(1080, 1080, typeset.THEMES["dark"])
        d = ImageDraw.Draw(img)
        copy = {
            "template": "item_duo",
            "items": [
                {"number": 1, "title": "Primeiro item", "desc": "Texto A."},
                {"number": 2, "title": "Segundo item", "desc": "Texto B."},
            ],
        }

        with mock.patch.object(typeset, "_draw_item_number_at",
                               wraps=typeset._draw_item_number_at) as draw_number:
            typeset._draw_item_duo(
                d, img, copy, typeset.THEMES["dark"], typeset.THEMES["dark"]["gold"],
                top_pad=72, bottom_pad=78, slide_index=2,
            )

        item_b_calls = [
            call for call in draw_number.call_args_list
            if len(call.args) > 1 and call.args[1].get("number") == 2
        ]
        self.assertTrue(item_b_calls)
        kwargs = item_b_calls[-1].kwargs
        self.assertEqual(kwargs["align"], "right")
        self.assertGreater(kwargs["x"], 1080 * 0.7)
        self.assertGreater(kwargs["y"], 1080 * 0.58)

    def test_single_bg_renders_ordered_pngs_per_format(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            calls = []

            def fake_codex(prompt, out_path, refs=None, timeout=None):
                calls.append({"prompt": prompt, "out": str(out_path), "refs": refs or []})
                _write_bg(str(out_path))
                return {"ok": True, "path": str(out_path)}

            with mock.patch.object(carousel.alib, "codex_image", side_effect=fake_codex), \
                    mock.patch.object(carousel.compose_mod, "compose_logo", side_effect=_copy_image), \
                    mock.patch.object(carousel.finish_mod, "finish", side_effect=_copy_image):
                res = carousel.render_carousel(
                    _hook(4), _brand(), str(tmp / "carousel"), ["square", "feed"]
                )

            self.assertEqual(len(calls), 1)
            self.assertEqual([s["index"] for s in res["slides"]], [1, 2, 3, 4])
            self.assertEqual([s["role"] for s in res["slides"]], ["hook", "body", "body", "cta"])
            self.assertEqual(len(set(res["bgs"])), 4)
            self.assertIn("bg_master_hash", res)
            self.assertEqual(
                len({carousel._sha256_file(path) for path in res["bgs"]}),
                4,
            )
            self.assertEqual([s["template"] for s in res["slides"]],
                             ["cover", "statement", "statement", "cta"])
            self.assertEqual(len({tuple(s["pan"].items()) for s in res["slides"]}), 4)
            for slide in res["slides"]:
                for target in ("square", "feed"):
                    fmt = slide["formats"][target]
                    self.assertTrue(Path(fmt["path"]).exists())
                    self.assertIn(f"__slide{slide['index']:02d}__{target}.png", fmt["path"])
                    self.assertTrue(Path(fmt["bg"]).exists())
                self.assertEqual(slide["path"], slide["formats"]["feed"]["path"])
                self.assertEqual(slide["headline"], _hook(4)["slides"][slide["index"] - 1]["headline"])

    def test_listicle_single_bg_renders_manifest_items_and_engagement_cta(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            calls = []

            def fake_codex(prompt, out_path, refs=None, timeout=None):
                calls.append({"prompt": prompt, "out": str(out_path), "refs": refs or []})
                _write_bg(str(out_path))
                return {"ok": True, "path": str(out_path)}

            with mock.patch.object(carousel.alib, "codex_image", side_effect=fake_codex), \
                    mock.patch.object(carousel.compose_mod, "compose_logo", side_effect=_copy_image), \
                    mock.patch.object(carousel.finish_mod, "finish", side_effect=_copy_image):
                res = carousel.render_carousel(
                    _listicle_hook(), _brand(), str(tmp / "listicle"), ["feed"]
                )

            self.assertEqual(len(calls), 1)
            self.assertEqual(res["carousel_format"], "listicle")
            self.assertEqual([s["template"] for s in res["slides"]],
                             ["cover", "item_card", "item_duo", "cta"])
            self.assertEqual(res["slides"][1]["items"][0]["number"], 1)
            self.assertEqual([item["number"] for item in res["slides"][2]["items"]], [2, 3])
            self.assertEqual(
                res["slides"][-1]["engagement_cta"],
                {"action": "Comente STACK", "reward": "eu te mando a lista clicável"},
            )

    def test_auto_assign_avoids_adjacent_body_repeat_when_viable(self):
        slides = _slides(5)
        slides[1]["bullets"] = [{"text": "Primeiro corpo rico."}]
        slides[2]["bullets"] = [{"text": "Segundo corpo rico."}]
        slides[3]["cards"] = [{"title": "Card", "description": "Conteúdo"}]

        assigned = carousel._assign_slide_templates(slides)

        self.assertEqual([slide["template"] for slide in assigned],
                         ["cover", "steps_bullets", "statement", "cards_grid", "cta"])

    def test_auto_assign_per_slide_visual_metaphor_prefers_object_templates(self):
        slides = _slides(5)
        slides[1]["visual_metaphor"] = "a folded paper compass"
        slides[2]["visual_metaphor"] = "a paper staircase"
        slides[2]["object_position"] = "side"
        slides[3]["bullets"] = [{"text": "Sem metáfora segue o ciclo W5.1."}]

        assigned = carousel._assign_slide_templates(slides, scene="per_slide")

        self.assertEqual([slide["template"] for slide in assigned],
                         ["cover", "object_hero", "object_side", "steps_bullets", "cta"])

    def test_auto_assign_listicle_alternates_single_items_and_uses_duo(self):
        slides = _listicle_hook()["slides"]
        slides.insert(2, {
            "role": "body",
            "items": [
                {
                    "number": 2,
                    "title": "Criativo modular",
                    "desc": "O layout recebe direção antes da renderização.",
                }
            ],
        })
        slides[3]["items"][0]["number"] = 3
        slides[3]["items"][1]["number"] = 4

        assigned = carousel._assign_slide_templates(slides, carousel_format="listicle")

        self.assertEqual([slide["template"] for slide in assigned],
                         ["cover", "item_card", "item_banner", "item_duo", "cta"])

    def test_per_slide_visual_metaphor_prompt_uses_subject_material_zone_and_anchor(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            hook = _hook(3)
            hook["carousel_scene"] = "per_slide"
            hook["material_family"] = "folded paper / origami, matte texture"
            hook["slides"][0]["visual_metaphor"] = "a paper origami butterfly"
            hook["slides"][1]["visual_metaphor"] = "a minimal paper staircase ascending"
            hook["slides"][1]["object_position"] = "side"
            hook["slides"][2]["visual_metaphor"] = "a paper plane crossing a clean grid"
            calls = []

            def fake_codex(prompt, out_path, refs=None, timeout=None):
                calls.append({"prompt": prompt, "out": str(out_path), "refs": refs or []})
                _write_bg(str(out_path))
                return {"ok": True, "path": str(out_path)}

            with mock.patch.object(carousel.alib, "codex_image", side_effect=fake_codex), \
                    mock.patch.object(carousel.compose_mod, "compose_logo", side_effect=_copy_image), \
                    mock.patch.object(carousel.finish_mod, "finish", side_effect=_copy_image):
                res = carousel.render_carousel(hook, _brand(), str(tmp / "carousel"), ["feed"])

            self.assertEqual(len(calls), 3)
            self.assertIn("SUBJECT: a paper origami butterfly.", calls[0]["prompt"])
            self.assertIn("MATERIAL FAMILY: folded paper / origami, matte texture.", calls[0]["prompt"])
            self.assertIn("upper 45%", calls[0]["prompt"])
            self.assertEqual(calls[1]["refs"], [res["bg"]])
            self.assertIn("SUBJECT: a minimal paper staircase ascending.", calls[1]["prompt"])
            self.assertIn("right 40%", calls[1]["prompt"])
            self.assertIn("Use the referenced first background as a visual anchor", calls[1]["prompt"])

    def test_per_slide_uses_first_bg_as_reference_anchor(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            hook = _hook(3)
            hook["params"]["carousel_scene"] = "per_slide"
            calls = []

            def fake_codex(prompt, out_path, refs=None, timeout=None):
                calls.append({"out": str(out_path), "refs": refs or []})
                _write_bg(str(out_path))
                return {"ok": True, "path": str(out_path)}

            with mock.patch.object(carousel.alib, "codex_image", side_effect=fake_codex), \
                    mock.patch.object(carousel.compose_mod, "compose_logo", side_effect=_copy_image), \
                    mock.patch.object(carousel.finish_mod, "finish", side_effect=_copy_image):
                res = carousel.render_carousel(hook, _brand(), str(tmp / "carousel"), ["feed"])

            self.assertEqual(len(calls), 3)
            self.assertEqual(calls[0]["refs"], [])
            self.assertEqual(calls[1]["refs"], [res["bg"]])
            self.assertEqual(calls[2]["refs"], [res["bg"]])
            self.assertEqual(len(set(res["bgs"])), 3)


class CarouselSequenceGateTest(unittest.TestCase):
    def _rendered(self, tmp: Path, *, scene: str = "single_bg",
                  bg_colors: list[tuple[int, int, int]] | None = None,
                  sizes: list[tuple[int, int]] | None = None) -> dict:
        bg_colors = bg_colors or [(8, 8, 9)]
        sizes = sizes or [(24, 30), (24, 30), (24, 30)]
        bg_paths = []
        if scene == "single_bg":
            bg = tmp / "job__carousel_bg.png"
            _write_png(bg, bg_colors[0])
            bg_paths = [str(bg)] * 3
        else:
            for i, color in enumerate(bg_colors, start=1):
                bg = tmp / f"job__slide{i:02d}__carousel_bg.png"
                _write_png(bg, color)
                bg_paths.append(str(bg))

        slides = []
        for i in range(1, 4):
            path = tmp / f"job__slide{i:02d}__feed.png"
            _write_png(path, (8, 8, 9), sizes[i - 1])
            slides.append({
                "index": i,
                "role": "hook" if i == 1 else "cta" if i == 3 else "body",
                "headline": f"Slide {i}",
                "path": str(path),
                "formats": {
                    "feed": {
                        "path": str(path),
                        "w": sizes[i - 1][0],
                        "h": sizes[i - 1][1],
                    }
                },
                "bg": bg_paths[i - 1],
            })
        return {"slides": slides, "bgs": bg_paths, "scene": scene, "theme": "dark"}

    def test_sequence_gate_aggregates_pass_warn_and_fail(self):
        cases = [
            (["pass", "pass", "pass"], "pass"),
            (["pass", "warn", "pass"], "warn"),
            (["pass", "fail", "pass"], "fail"),
        ]
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            for verdicts, expected in cases:
                with self.subTest(verdicts=verdicts):
                    rendered = self._rendered(tmp)
                    gates = [
                        {"verdict": verdict, "brand_adherence_pct": 100.0,
                         "ai_slop_score": 0.0, "checks": {}, "reasons": []}
                        for verdict in verdicts
                    ]
                    with mock.patch.object(carousel.gate_mod, "evaluate",
                                           side_effect=gates) as evaluate:
                        result = carousel.evaluate_sequence(rendered, _brand())

                    self.assertEqual(result["verdict"], expected)
                    self.assertEqual(evaluate.call_count, 3)
                    self.assertEqual([s["gate"]["verdict"] for s in rendered["slides"]],
                                     verdicts)

    def test_sequence_gate_fails_on_structural_inconsistency(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            rendered = self._rendered(
                tmp,
                scene="single_bg",
                bg_colors=[(8, 8, 9), (40, 40, 40), (8, 8, 9)],
            )
            # Simula um bug de render: scene single_bg, mas os bytes dos bgs divergem.
            for i, bg in enumerate(rendered["bgs"], start=1):
                real_bg = tmp / f"job__bug_bg_{i}.png"
                _write_png(real_bg, [(8, 8, 9), (40, 40, 40), (8, 8, 9)][i - 1])
                rendered["bgs"][i - 1] = str(real_bg)
                rendered["slides"][i - 1]["bg"] = str(real_bg)

            with mock.patch.object(carousel.gate_mod, "evaluate",
                                   return_value={"verdict": "pass", "checks": {},
                                                 "reasons": []}):
                result = carousel.evaluate_sequence(rendered, _brand())

            self.assertEqual(result["verdict"], "fail")
            self.assertFalse(result["checks"]["backgrounds"]["pass"])
            self.assertIn("single_bg", "\n".join(result["reasons"]))

    def test_sequence_gate_accepts_single_bg_pan_contract(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            rendered = self._rendered(tmp, scene="single_bg")
            master = tmp / "job__carousel_bg.png"
            _write_png(master, (8, 8, 9))
            rendered["bg"] = str(master)
            rendered["bg_master_hash"] = carousel._sha256_file(str(master))
            for i, slide in enumerate(rendered["slides"], start=1):
                bg = tmp / f"job__slide{i:02d}__feed__bg.png"
                _write_png(bg, (8 + i, 8, 9))
                rendered["bgs"][i - 1] = str(bg)
                slide["bg"] = str(bg)
                slide["pan"] = {"x": round((i - 1) / 2, 4), "y": 0.5, "zoom": 1 + i / 100}

            with mock.patch.object(carousel.gate_mod, "evaluate",
                                   return_value={"verdict": "pass", "checks": {},
                                                 "reasons": []}):
                result = carousel.evaluate_sequence(rendered, _brand())

            self.assertEqual(result["verdict"], "pass")
            self.assertTrue(result["checks"]["backgrounds"]["pass"])
            self.assertEqual(result["checks"]["backgrounds"]["master_hash"],
                             rendered["bg_master_hash"])

    def test_sequence_gate_checks_per_slide_palette_threshold_and_dimensions(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            rendered = self._rendered(
                tmp,
                scene="per_slide",
                bg_colors=[(8, 8, 9), (240, 40, 40), (8, 8, 9)],
                sizes=[(24, 30), (30, 30), (24, 30)],
            )
            with mock.patch.object(carousel.gate_mod, "evaluate",
                                   return_value={"verdict": "pass", "checks": {},
                                                 "reasons": []}):
                result = carousel.evaluate_sequence(rendered, _brand())

            self.assertEqual(result["verdict"], "fail")
            self.assertFalse(result["checks"]["backgrounds"]["pass"])
            self.assertFalse(result["checks"]["dimensions"]["pass"])
            self.assertEqual(
                result["checks"]["backgrounds"]["threshold"],
                carousel.PALETTE_MEDIAN_DISTANCE_THRESHOLD,
            )

    def test_sequence_gate_fails_listicle_item_numbers_out_of_order(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            rendered = self._rendered(tmp)
            rendered["carousel_format"] = "listicle"
            rendered["slides"][1]["items"] = [
                {"number": 2, "title": "Dois", "desc": "Segundo item."}
            ]
            rendered["slides"][2]["items"] = [
                {"number": 1, "title": "Um", "desc": "Primeiro item."}
            ]

            with mock.patch.object(carousel.gate_mod, "evaluate",
                                   return_value={"verdict": "pass", "checks": {},
                                                 "reasons": []}):
                result = carousel.evaluate_sequence(rendered, _brand())

            self.assertEqual(result["verdict"], "fail")
            self.assertFalse(result["checks"]["listicle_items"]["pass"])
            self.assertIn("numbers devem crescer", "\n".join(result["reasons"]))


class CarouselValidationTest(unittest.TestCase):
    def test_schema_validation_rejects_invalid_slide_sequences(self):
        cases = []
        too_few = _hook(2)
        cases.append(too_few)

        too_many = _hook(10)
        too_many["slides"].insert(1, {
            "role": "body",
            "headline": "Slide extra que passa do limite",
        })
        cases.append(too_many)

        first_not_hook = _hook(3)
        first_not_hook["slides"][0]["role"] = "body"
        cases.append(first_not_hook)

        last_without_cta = _hook(3)
        last_without_cta["slides"][-1].pop("cta")
        cases.append(last_without_cta)

        for hook in cases:
            with self.subTest(slides=len(hook["slides"])):
                with self.assertRaises(ValueError):
                    carousel.validate_carousel_hook(hook)

    def test_story_target_is_warning_and_skipped(self):
        targets, warnings = carousel.filter_carousel_targets(["story", "feed", "square"])

        self.assertEqual(targets, ["feed", "square"])
        self.assertEqual(len(warnings), 1)
        self.assertIn("story", warnings[0])

    def test_listicle_schema_validation_rejects_ambiguous_numbers_and_item_count(self):
        duplicate = _listicle_hook()
        duplicate["slides"][2]["items"][0]["number"] = 1
        too_many = _listicle_hook()
        too_many["slides"][1]["items"].append({
            "number": 2,
            "title": "Copy",
            "desc": "Texto curto.",
        })
        too_many["slides"][1]["items"].append({
            "number": 3,
            "title": "Criativo",
            "desc": "Texto curto.",
        })

        for hook in (duplicate, too_many):
            with self.subTest(case=hook["slides"][1]["items"]):
                with self.assertRaises(ValueError):
                    carousel.validate_carousel_hook(hook)


class FactoryCarouselTest(unittest.TestCase):
    def test_render_job_entry_has_ordered_slides_caption_and_gate(self):
        hook = _hook(3)
        fake_slides = [
            {"index": 1, "role": "hook", "path": "slide-01.png", "formats": {"feed": {}}},
            {"index": 2, "role": "body", "path": "slide-02.png", "formats": {"feed": {}}},
            {"index": 3, "role": "cta", "path": "slide-03.png", "formats": {"feed": {}}},
        ]
        gate_res = {"verdict": "pass", "brand_adherence_pct": 100.0, "ai_slop_score": 0.0}

        with tempfile.TemporaryDirectory() as td:
            work = Path(td)
            with mock.patch.object(factory.carousel_mod, "render_carousel",
                                   return_value={"slides": fake_slides, "bg": "bg.png",
                                                 "scene": "single_bg", "warnings": []}) as render, \
                    mock.patch.object(factory.carousel_mod, "evaluate_sequence",
                                      return_value={"verdict": "pass",
                                                    "slide_gates": [{"gate": gate_res}],
                                                    "checks": {}, "reasons": []}) as evaluate:
                entry = factory.render_job(
                    hook, _brand(), {"formats": ["story", "feed"], "finish": False}, work
                )

        render.assert_called_once()
        self.assertEqual(render.call_args.args[3], ["feed"])
        evaluate.assert_called_once()
        self.assertEqual(entry["status"], "OK")
        self.assertEqual(entry["carousel_gate"], "pass")
        self.assertEqual(entry["gate"], gate_res)
        self.assertEqual(entry["caption"], "Legenda no nível do hook.")
        self.assertEqual(entry["link_description"], "Descrição do link no nível do hook.")
        self.assertEqual([s["index"] for s in entry["slides"]], [1, 2, 3])
        self.assertIn("story", entry["warnings"][0])

    def test_run_campaign_coexists_single_frame_and_carousel_without_expanding_carousel(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            out_dir = tmp / "out"
            assets = out_dir / "brand_assets"
            assets.mkdir(parents=True)
            (assets / "logo_icon-dark.png").write_bytes(b"png")

            campaign = tmp / "campaign.yaml"
            campaign.write_text(
                "\n".join([
                    "campaign: mixed-carousel",
                    "brand_id: academia-lendaria",
                    "params:",
                    "  variants_per_hook: 3",
                    "  text_mode: hybrid",
                    "  concurrency: 1",
                    "  formats: [feed]",
                    "hooks:",
                    "  - id: car",
                    "    mode: carousel",
                    "    headline: Carrossel",
                    "    slides:",
                    "      - role: hook",
                    "        headline: Hook",
                    "      - role: body",
                    "        headline: Corpo",
                    "      - role: cta",
                    "        headline: Fechamento",
                    "        cta: Quero entrar",
                    "  - id: single",
                    "    mechanism: m1",
                    "    headline: Single",
                    "",
                ]),
                encoding="utf-8",
            )

            render_calls = []

            def fake_render_job(hk, brand, params, work):
                render_calls.append(hk)
                if hk.get("slides"):
                    return {"id": hk["id"], "status": "OK",
                            "slides": [{"index": 1, "path": "slide-01.png"}]}
                return {"id": hk["id"], "status": "OK", "final": f"{hk['id']}.png"}

            fake_collect = types.SimpleNamespace(collect=lambda path: {"ok": True})
            patches = [
                mock.patch.object(alib, "OUT_DIR", out_dir),
                mock.patch.object(factory.sat_mod, "load_used", return_value=set()),
                mock.patch.object(factory.sat_mod, "save_used"),
                mock.patch.object(factory.var_mod, "load_layouts",
                                  return_value=[{"id": "layout", "reserve": ""}]),
                mock.patch.object(factory.var_mod, "axis_values", return_value=["plain"]),
                mock.patch.object(factory.var_mod, "mechanism_core", return_value="core"),
                mock.patch.object(factory.var_mod, "sample_diverse",
                                  return_value=[
                                      {"material": "gold"},
                                      {"material": "glass"},
                                      {"material": "stone"},
                                  ]),
                mock.patch.object(factory.var_mod, "compose_recipe", return_value="recipe"),
                mock.patch.object(factory.arch_mod, "load_archetypes", return_value=[]),
                mock.patch.object(factory, "render_job", side_effect=fake_render_job),
                mock.patch.dict(sys.modules, {"collect_finals": fake_collect}),
                mock.patch.dict(os.environ, {
                    "ACF_CONCURRENCY": "1",
                    "ACF_BRAND_PACK": str(FIXTURE_PACK),
                }, clear=False),
            ]

            with ExitStack() as stack:
                for patch in patches:
                    stack.enter_context(patch)
                manifest = factory.run_campaign(str(campaign))

        self.assertEqual([hk["id"] for hk in render_calls],
                         ["car", "single-gold", "single-glass", "single-stone"])
        self.assertEqual([h["id"] for h in manifest["hooks"]],
                         ["car", "single-gold", "single-glass", "single-stone"])
        self.assertIn("slides", manifest["hooks"][0])
        self.assertNotIn("slides", manifest["hooks"][1])


if __name__ == "__main__":
    unittest.main()
