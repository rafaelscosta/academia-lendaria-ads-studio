"""
test_brand_pack.py — marca por projeto na Creative Factory (lado Python).

Prova o contrato que o runner depende:
  - o pack EXPLICITO do batch (ACF_BRAND_PACK) e carregado, nao o academia hardcoded;
  - DUAS marcas distintas produzem paleta/prompt distintos (zero vazamento entre elas);
  - sem pack explicito valido a marca falha FECHADO (nao herda a Academia);
  - nenhum prompt derivado vaza o PATH do brand pack.
"""
from __future__ import annotations

import sys
import tempfile
import types
import unittest
from pathlib import Path
from unittest import mock

import yaml

SCRIPTS_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SCRIPTS_DIR))

import alib  # noqa: E402
import factory  # noqa: E402
import generate as gen  # noqa: E402


def _pack(name: str, surface: str, accent: str, header: str) -> dict:
    """Brand pack minimo porem completo para os scripts tocados."""
    return {
        "id": name.lower().replace(" ", "-"),
        "name": name,
        "palette": {"surface": surface, "gold": accent, "text": "#ffffff", "cream_ink": "#111111"},
        "rules": {"gold_min_coverage_pct": 0, "gold_max_coverage_pct": 100, "min_text_contrast": 4.5},
        "prompt_header": f"{header} {{aspect}} identidade unica",
        "logo_guard": "Reserve safe zone limpa para o logo.",
        "negative": "sem stock, sem watermark",
        "assets": {"source_dir": "assets/brand"},
        "founder": {"name": "", "face_refs_dir": ".creative-factory/faces", "refs_for_gen": 0},
        "formats": {
            "feed": {"aspect": "4:5", "w": 1080, "h": 1350},
            "story": {"aspect": "9:16", "w": 1080, "h": 1920},
            "square": {"aspect": "1:1", "w": 1080, "h": 1080},
            "safe_zone": {"feed": {"top_pct": 6, "bottom_pct": 6}},
        },
    }


def _write_pack(tmp: Path, filename: str, pack: dict) -> Path:
    path = tmp / filename
    path.write_text(yaml.safe_dump(pack, allow_unicode=True), encoding="utf-8")
    return path


class BrandPackLoadTest(unittest.TestCase):
    def test_explicit_pack_beats_bundled_default(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            neon = _write_pack(tmp, "neon.yaml", _pack("Marca Neon", "#101820", "#39ff14", "Cabecalho Neon"))
            with mock.patch.dict("os.environ", {"ACF_BRAND_PACK": str(neon)}, clear=False):
                # brand_id 'academia-lendaria' e IGNORADO — o pack explicito ganha.
                brand = alib.load_brand("academia-lendaria")
            self.assertEqual(brand["name"], "Marca Neon")
            self.assertEqual(brand["palette"]["surface"], "#101820")

    def test_two_distinct_brands_do_not_bleed(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            neon = _write_pack(tmp, "neon.yaml", _pack("Marca Neon", "#101820", "#39ff14", "Cabecalho Neon"))
            sepia = _write_pack(tmp, "sepia.yaml", _pack("Marca Sepia", "#2b1d12", "#c08a4a", "Cabecalho Sepia"))

            with mock.patch.dict("os.environ", {"ACF_BRAND_PACK": str(neon)}, clear=False):
                brand_a = alib.load_brand()
            with mock.patch.dict("os.environ", {"ACF_BRAND_PACK": str(sepia)}, clear=False):
                brand_b = alib.load_brand()

            self.assertNotEqual(brand_a["name"], brand_b["name"])

            bg_a = gen.build_bg_prompt(brand_a, "hero", {}, "", "", "editorial_top", "feed")
            bg_b = gen.build_bg_prompt(brand_b, "hero", {}, "", "", "editorial_top", "feed")
            # Cada background carrega SO as cores da sua marca — nenhuma vaza para a outra.
            self.assertIn("#101820", bg_a)
            self.assertIn("#39ff14", bg_a)
            self.assertNotIn("#2b1d12", bg_a)
            self.assertIn("#2b1d12", bg_b)
            self.assertNotIn("#101820", bg_b)

            prompt_a = gen.build_prompt(brand_a, {"mechanism": "m", "headline": "Ola", "visual_recipe": "x"})
            self.assertIn("Cabecalho Neon", prompt_a)
            self.assertNotIn("Cabecalho Sepia", prompt_a)

    def test_prompt_never_leaks_pack_path(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            neon = _write_pack(tmp, "neon.yaml", _pack("Marca Neon", "#101820", "#39ff14", "Cabecalho Neon"))
            with mock.patch.dict("os.environ", {"ACF_BRAND_PACK": str(neon)}, clear=False):
                brand = alib.load_brand()
            prompt = gen.build_prompt(brand, {"mechanism": "m", "headline": "Ola", "visual_recipe": "x"})
            bg = gen.build_bg_prompt(brand, "hero", {}, "", "", "editorial_top", "feed")
            self.assertNotIn(str(neon), prompt)
            self.assertNotIn(str(neon), bg)
            self.assertNotIn(str(tmp), prompt)
            self.assertNotIn(str(tmp), bg)

    def test_brand_without_logo_is_an_explicit_supported_state(self):
        brand = _pack("Marca Sem Logo", "#101820", "#39ff14", "Cabecalho")
        self.assertFalse(alib.has_logo_assets(brand))
        brand["assets"].update({"logo_icon_src": "logo.png"})
        self.assertTrue(alib.has_logo_assets(brand))


class BrandPackPaletteTest(unittest.TestCase):
    def test_light_origin_pack_derives_accessible_text_for_both_themes(self):
        brand = {
            "palette": {
                "primary": "#d84c3f",
                "secondary": "#2d6d68",
                "background": "#fafaf7",
                "foreground": "#171719",
                "accent": "#e9b33f",
            },
        }

        dark = alib.style_palette(brand, "dark")
        light = alib.style_palette(brand, "light")

        self.assertEqual(dark["ink"], alib.hex_to_rgb("#fafaf7"))
        self.assertEqual(light["ink"], alib.hex_to_rgb("#171719"))
        for theme, colors in (("dark", dark), ("light", light)):
            for role in ("ink", "dim", "gold", "mono", "cta"):
                with self.subTest(theme=theme, role=role):
                    self.assertGreaterEqual(
                        alib.contrast_ratio(colors[role], colors["surface"]),
                        4.5,
                    )


class BrandPackFailClosedTest(unittest.TestCase):
    def test_missing_pack_path_raises(self):
        with mock.patch.dict("os.environ", {"ACF_BRAND_PACK": "/nao/existe/pack.yaml"}, clear=False):
            with self.assertRaises(RuntimeError):
                alib.load_brand()

    def test_non_mapping_pack_raises(self):
        with tempfile.TemporaryDirectory() as td:
            bad = Path(td) / "bad.yaml"
            bad.write_text("- apenas\n- uma\n- lista\n", encoding="utf-8")
            with mock.patch.dict("os.environ", {"ACF_BRAND_PACK": str(bad)}, clear=False):
                with self.assertRaises(ValueError):
                    alib.load_brand()

    def test_incomplete_pack_raises(self):
        with tempfile.TemporaryDirectory() as td:
            partial = Path(td) / "partial.yaml"
            partial.write_text("name: So Nome\n", encoding="utf-8")  # falta 'formats'
            with mock.patch.dict("os.environ", {"ACF_BRAND_PACK": str(partial)}, clear=False):
                with self.assertRaises(ValueError):
                    alib.load_brand()

    def test_unknown_brand_without_pack_fails_closed(self):
        import os
        env = dict(os.environ)
        env.pop("ACF_BRAND_PACK", None)
        with mock.patch.dict("os.environ", env, clear=True):
            # Nenhuma marca possui fallback empacotado: a ausência do pack falha fechado.
            with self.assertRaises(RuntimeError):
                alib.load_brand("cliente-desconhecido")

    def test_public_runtime_has_no_private_identity_defaults(self):
        forbidden = ("academia-lendaria", "alan-nicolas", "rafael-costa", "/users/rafael")
        runtime_sources = [
            path for path in SCRIPTS_DIR.glob("*.py")
            if path.name not in {"test_brand_pack.py"}
        ]
        combined = "\n".join(path.read_text(encoding="utf-8").lower() for path in runtime_sources)
        for term in forbidden:
            with self.subTest(term=term):
                self.assertNotIn(term, combined)


class RunCampaignExplicitPackTest(unittest.TestCase):
    def test_run_campaign_uses_explicit_pack_without_academia_guard(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            out_dir = tmp / "out"
            out_dir.mkdir(parents=True)
            pack = _write_pack(tmp, "neon.yaml", _pack("Marca Neon", "#101820", "#39ff14", "Cabecalho Neon"))

            campaign = tmp / "campaign.yaml"
            campaign.write_text(
                "\n".join([
                    "campaign: cliente-neon",
                    "brand_id: cliente-neon",  # NAO e academia — antes isso era rejeitado
                    "params:",
                    "  text_mode: diffusion",
                    "  variants_per_hook: 1",
                    "  concurrency: 1",
                    "hooks:",
                    "  - id: H1",
                    "    mechanism: m1",
                    "    headline: Hook",
                    "    visual_recipe: manual",
                    "",
                ]),
                encoding="utf-8",
            )

            fake_anchors = types.SimpleNamespace(promote_from_manifest=lambda p: 0)
            fake_collect = types.SimpleNamespace(collect=lambda p: {"ok": True})

            with mock.patch.dict("os.environ", {"ACF_BRAND_PACK": str(pack)}, clear=False), \
                    mock.patch.object(alib, "OUT_DIR", out_dir), \
                    mock.patch.object(factory.sat_mod, "load_used", return_value=set()), \
                    mock.patch.object(factory.sat_mod, "save_used"), \
                    mock.patch.object(factory, "render_job",
                                      return_value={"id": "H1", "status": "OK"}), \
                    mock.patch.dict(sys.modules,
                                    {"anchors": fake_anchors, "collect_finals": fake_collect}):
                manifest = factory.run_campaign(str(campaign))

            # A identidade veio do pack explicito, nao do hardcode academia-lendaria.
            self.assertEqual(manifest["brand"], "Marca Neon")


if __name__ == "__main__":
    unittest.main()
