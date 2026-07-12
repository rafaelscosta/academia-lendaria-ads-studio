from __future__ import annotations

import os
import subprocess
import sys
import tempfile
import types
import unittest
from pathlib import Path
from unittest import mock

SCRIPTS_DIR = Path(__file__).resolve().parents[1]
FIXTURE_PACK = SCRIPTS_DIR.parent / "fixtures/packs/brand-alpha"
sys.path.insert(0, str(SCRIPTS_DIR))

import alib  # noqa: E402
import factory  # noqa: E402
import variation as var_mod  # noqa: E402


class PersonImportTest(unittest.TestCase):
    def test_import_person_does_not_load_rembg(self):
        env = {**os.environ, "PYTHONPATH": str(SCRIPTS_DIR)}
        scripts = str(SCRIPTS_DIR)
        code = (
            "import sys; "
            f"sys.path.insert(0, {scripts!r}); "
            "import person; "
            "assert 'rembg' not in sys.modules"
        )
        proc = subprocess.run(
            [sys.executable, "-c", code],
            capture_output=True,
            text=True,
            env=env,
        )
        self.assertEqual(proc.returncode, 0, proc.stderr or proc.stdout)


class SampleDiverseTest(unittest.TestCase):
    def test_n12_quintuples_are_unique(self):
        sels = var_mod.sample_diverse(12)
        self.assertEqual(len(sels), 12)
        keys = [
            (s["material"], s["lighting"], s["composition"], s["density"], s["finish"])
            for s in sels
        ]
        self.assertEqual(len(keys), len(set(keys)))


class OutDirTest(unittest.TestCase):
    def test_default_out_dir_under_outputs(self):
        env = dict(os.environ)
        env.pop("ACF_OUT_DIR", None)
        with mock.patch.dict(os.environ, env, clear=True):
            out = alib._resolve_out_dir()
        expected_suffix = Path("outputs") / "design-ops" / "ads-creative-factory"
        self.assertTrue(str(out).endswith(str(expected_suffix)))

    def test_acf_out_dir_override(self):
        with tempfile.TemporaryDirectory() as td:
            with mock.patch.dict(os.environ, {"ACF_OUT_DIR": td}, clear=False):
                out = alib._resolve_out_dir()
            self.assertEqual(out, Path(td).resolve())


class PromoteAnchorsOptInTest(unittest.TestCase):
    def test_promote_skipped_by_default(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            out_dir = tmp / "out"
            assets = out_dir / "brand_assets"
            assets.mkdir(parents=True)
            (assets / "logo_icon-dark.png").write_bytes(b"png")

            campaign = tmp / "campaign.yaml"
            campaign.write_text(
                "\n".join([
                    "campaign: no-promote",
                    "brand_id: academia-lendaria",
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

            promote_calls: list[str] = []

            def fake_promote(path):
                promote_calls.append(path)
                return 0

            fake_anchors = types.SimpleNamespace(promote_from_manifest=fake_promote)
            fake_collect = types.SimpleNamespace(collect=lambda path: {"ok": True})

            with mock.patch.dict(os.environ, {"ACF_BRAND_PACK": str(FIXTURE_PACK)}, clear=False), \
                    mock.patch.object(alib, "OUT_DIR", out_dir), \
                    mock.patch.object(factory.sat_mod, "load_used", return_value=set()), \
                    mock.patch.object(factory.sat_mod, "save_used"), \
                    mock.patch.object(factory, "render_job",
                                      return_value={"id": "H1", "status": "OK"}), \
                    mock.patch.dict(sys.modules,
                                    {"anchors": fake_anchors,
                                     "collect_finals": fake_collect}):
                manifest = factory.run_campaign(str(campaign))

            self.assertEqual(promote_calls, [])
            self.assertNotIn("anchors_promoted", manifest)

    def test_promote_runs_when_flag_true(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            out_dir = tmp / "out"
            assets = out_dir / "brand_assets"
            assets.mkdir(parents=True)
            (assets / "logo_icon-dark.png").write_bytes(b"png")

            campaign = tmp / "campaign.yaml"
            campaign.write_text(
                "\n".join([
                    "campaign: with-promote",
                    "brand_id: academia-lendaria",
                    "params:",
                    "  promote_anchors: true",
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

            fake_anchors = types.SimpleNamespace(promote_from_manifest=lambda path: 2)
            fake_collect = types.SimpleNamespace(collect=lambda path: {"ok": True})

            with mock.patch.dict(os.environ, {"ACF_BRAND_PACK": str(FIXTURE_PACK)}, clear=False), \
                    mock.patch.object(alib, "OUT_DIR", out_dir), \
                    mock.patch.object(factory.sat_mod, "load_used", return_value=set()), \
                    mock.patch.object(factory.sat_mod, "save_used"), \
                    mock.patch.object(factory, "render_job",
                                      return_value={"id": "H1", "status": "OK"}), \
                    mock.patch.dict(sys.modules,
                                    {"anchors": fake_anchors,
                                     "collect_finals": fake_collect}):
                manifest = factory.run_campaign(str(campaign))

            self.assertEqual(manifest.get("anchors_promoted"), 2)


if __name__ == "__main__":
    unittest.main()
