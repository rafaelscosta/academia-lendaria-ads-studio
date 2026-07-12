from __future__ import annotations

import os
import sys
import tempfile
import types
import unittest
from contextlib import ExitStack
from pathlib import Path
from unittest import mock

import numpy as np
from PIL import Image


SCRIPTS_DIR = Path(__file__).resolve().parents[1]
SKILL_DIR = SCRIPTS_DIR.parent
FIXTURE_PACK = SKILL_DIR / "fixtures/packs/brand-alpha"
sys.path.insert(0, str(SCRIPTS_DIR))

import alib  # noqa: E402
import factory  # noqa: E402
import gate  # noqa: E402
import review  # noqa: E402


def _minimal_brand() -> dict:
    return {
        "name": "Test Brand",
        "palette": {"gold": "#c9b298", "text": "#edebe6"},
        "rules": {
            "gold_min_coverage_pct": 0.0,
            "gold_max_coverage_pct": 100.0,
            "min_text_contrast": 4.5,
        },
        "formats": {"feed": {"w": 1080, "h": 1350}},
    }


class FactoryJobIdTest(unittest.TestCase):
    def test_archetype_jobs_with_duplicate_hook_ids_get_unique_ids_and_paths(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            out_dir = tmp / "out"
            assets = out_dir / "brand_assets"
            assets.mkdir(parents=True)
            (assets / "logo_icon-dark.png").write_bytes(b"png")

            campaign = tmp / "campaign.yaml"
            hooks = []
            for i in range(12):
                hooks.extend([
                    "  - id: H",
                    f"    mechanism: m{i}",
                    f"    headline: Hook {i}",
                ])
            campaign.write_text(
                "\n".join([
                    "campaign: duplicate-hook-ids",
                    "brand_id: academia-lendaria",
                    "params:",
                    "  text_mode: diffusion",
                    "  primary_axis: archetype",
                    "  variants_per_hook: 1",
                    "  concurrency: 1",
                    "hooks:",
                    *hooks,
                    "",
                ]),
                encoding="utf-8",
            )

            archs = [
                {"id": f"A{i}", "mode": "symbolic", "theme": "dark"}
                for i in range(6)
            ]
            fake_anchors = types.SimpleNamespace(promote_from_manifest=lambda path: [])
            fake_collect = types.SimpleNamespace(collect=lambda path: {"ok": True})

            def fake_render_job(hk, brand, params, work):
                return {
                    "id": hk["id"],
                    "status": "OK",
                    "archetype": hk["_archetype"]["id"],
                    "arch_index": hk["_arch_index"],
                    "final": str(work / f"{hk['id']}.png"),
                }

            patches = [
                mock.patch.object(alib, "OUT_DIR", out_dir),
                mock.patch.object(factory.sat_mod, "load_used", return_value=set()),
                mock.patch.object(factory.sat_mod, "save_used"),
                mock.patch.object(factory.var_mod, "load_layouts",
                                  return_value=[{"id": "layout", "reserve": ""}]),
                mock.patch.object(factory.var_mod, "axis_values", return_value=["plain"]),
                mock.patch.object(factory.var_mod, "mechanism_core", return_value="core"),
                mock.patch.object(factory.var_mod, "sample_diverse",
                                  return_value=[{"material": "gold"}]),
                mock.patch.object(factory.var_mod, "compose_recipe",
                                  return_value="recipe"),
                mock.patch.object(factory.arch_mod, "load_archetypes", return_value=archs),
                mock.patch.object(factory, "render_job", side_effect=fake_render_job),
                mock.patch.dict(sys.modules, {"anchors": fake_anchors,
                                              "collect_finals": fake_collect}),
                mock.patch.dict(os.environ, {
                    "ACF_CONCURRENCY": "1",
                    "ACF_BRAND_PACK": str(FIXTURE_PACK),
                }, clear=False),
            ]
            with ExitStack() as stack:
                for patch in patches:
                    stack.enter_context(patch)
                manifest = factory.run_campaign(str(campaign))

            entries = manifest["hooks"]
            ids = [entry["id"] for entry in entries]
            finals = [entry["final"] for entry in entries]

            self.assertEqual(len(entries), 12)
            self.assertEqual(len(set(ids)), 12)
            self.assertEqual(len(set(finals)), 12)
            self.assertEqual(ids[:6],
                             [f"H-A{i}-0" for i in range(6)])
            self.assertEqual(ids[6:],
                             [f"H-A{i}-1" for i in range(6)])

    def test_unique_job_id_suffixes_theoretical_collisions(self):
        used = set()

        self.assertEqual(factory._unique_job_id("H-A-0", used), "H-A-0")
        self.assertEqual(factory._unique_job_id("H-A-0", used), "H-A-0-2")
        self.assertEqual(factory._unique_job_id("H-A-0", used), "H-A-0-3")


class GateDecodeTest(unittest.TestCase):
    def test_evaluate_loads_image_once(self):
        arr = np.zeros((16, 16, 3), dtype=np.float32)
        arr[:, :, :] = [8, 8, 8]

        with mock.patch.object(gate, "_load_rgb", return_value=arr) as load_rgb:
            res = gate.evaluate("image.png", _minimal_brand())

        load_rgb.assert_called_once_with("image.png")
        self.assertEqual(res["img"], "image.png")
        self.assertIn("contrast_proxy", res["checks"])

    def test_contrast_below_minimum_is_blocking(self):
        brand = _minimal_brand()
        brand["palette"]["surface"] = "#777777"
        brand["palette"]["foreground"] = "#ffffff"
        arr = np.zeros((40, 40, 3), dtype=np.float32)
        arr[:, :, :] = [119, 119, 119]

        with mock.patch.object(gate, "_load_rgb", return_value=arr):
            result = gate.evaluate("low-contrast.png", brand)

        self.assertFalse(result["checks"]["contrast_proxy"]["pass"])
        self.assertEqual(result["verdict"], "fail")


class ReviewGateResultTest(unittest.TestCase):
    def test_review_final_uses_precomputed_gate_result(self):
        with tempfile.TemporaryDirectory() as td:
            final = Path(td) / "final.png"
            Image.new("RGB", (24, 24), (0, 0, 0)).save(final)
            gate_result = {"verdict": "pass"}

            with mock.patch.object(review.gate_mod, "evaluate",
                                   side_effect=AssertionError("gate reran")):
                res = review.review_final(str(final), _minimal_brand(),
                                          gate_result=gate_result)

        self.assertEqual(res["gate_final"], "pass")
        self.assertEqual(res["verdict"], "pass")


class FactoryGateWiringTest(unittest.TestCase):
    def test_archetype_and_hybrid_branches_pass_precomputed_gate_to_review(self):
        gate_result = {"verdict": "pass", "brand_adherence_pct": 100.0,
                       "ai_slop_score": 0.0}

        with tempfile.TemporaryDirectory() as td:
            work = Path(td)
            calls = []

            def fake_review(final_path, brand, **kwargs):
                calls.append((final_path, kwargs.get("gate_result")))
                return {"verdict": "pass"}

            with mock.patch.object(factory.gate_mod, "evaluate",
                                   return_value=gate_result) as evaluate, \
                    mock.patch.object(factory.review_mod, "review_final",
                                      side_effect=fake_review), \
                    mock.patch.object(factory.arch_mod, "render_archetype",
                                      return_value={"final": "arch-final.png",
                                                    "formats": {}}):
                entry = factory.render_job(
                    {"id": "H-A-0",
                     "_archetype": {"id": "A", "mode": "symbolic",
                                    "theme": "dark"}},
                    _minimal_brand(), {"formats": ["feed"]}, work)

            self.assertEqual(entry["status"], "OK")
            evaluate.assert_called_once()
            self.assertEqual(calls, [("arch-final.png", gate_result)])

            calls.clear()
            with mock.patch.object(factory.alib, "codex_image",
                                   return_value={"ok": True}), \
                    mock.patch.object(factory.gen, "build_bg_prompt",
                                      return_value="prompt"), \
                    mock.patch.object(factory.fhyb, "make_hybrid_formats",
                                      return_value=[{"target": "feed",
                                                     "path": "hybrid-final.png"}]), \
                    mock.patch.object(factory.gate_mod, "evaluate",
                                      return_value=gate_result) as evaluate, \
                    mock.patch.object(factory.review_mod, "review_final",
                                      side_effect=fake_review):
                entry = factory.render_job(
                    {"id": "H", "headline": "Hook"},
                    _minimal_brand(),
                    {"text_mode": "hybrid", "formats": ["feed"],
                     "base_format": "feed"},
                    work)

            self.assertEqual(entry["status"], "OK")
            evaluate.assert_called_once()
            self.assertEqual(calls, [("hybrid-final.png", gate_result)])


class GateAnchorRegressionTest(unittest.TestCase):
    def test_synthetic_pack_gate_is_deterministic(self):
        with mock.patch.dict(os.environ, {"ACF_BRAND_PACK": str(FIXTURE_PACK)}, clear=False):
            brand = alib.load_brand()
        with tempfile.TemporaryDirectory() as td:
            image_path = Path(td) / "synthetic.png"
            Image.new("RGB", (1080, 1350), alib.hex_to_rgb(brand["palette"]["background"])).save(image_path)
            first = gate.evaluate(str(image_path), brand)
            second = gate.evaluate(str(image_path), brand)

        self.assertEqual(first["verdict"], second["verdict"])
        self.assertEqual(first["ai_slop_score"], second["ai_slop_score"])
        self.assertEqual(first["brand_adherence_pct"], second["brand_adherence_pct"])


if __name__ == "__main__":
    unittest.main()
