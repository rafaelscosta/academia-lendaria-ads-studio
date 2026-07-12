from __future__ import annotations

import os
import subprocess
import sys
import tempfile
import threading
import time
import types
import unittest
from pathlib import Path
from unittest import mock


SCRIPTS_DIR = Path(__file__).resolve().parents[1]
FIXTURE_PACK = SCRIPTS_DIR.parent / "fixtures/packs/brand-alpha"
sys.path.insert(0, str(SCRIPTS_DIR))

import alib  # noqa: E402
import factory  # noqa: E402


class CodexImageRetryTest(unittest.TestCase):
    def test_retry_em_falha_transitoria(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "out.png"
            calls = []
            sleeps = []

            def fake_run(cmd, input, capture_output, text, timeout, env):
                calls.append(cmd)
                self.assertNotIn("OPENAI_API_KEY", env)
                if len(calls) == 1:
                    return subprocess.CompletedProcess(cmd, 1, stdout="", stderr="falha")
                out.write_bytes(b"png")
                return subprocess.CompletedProcess(cmd, 0, stdout=str(out), stderr="")

            with mock.patch.object(alib.subprocess, "run", side_effect=fake_run), \
                    mock.patch.object(alib.time, "sleep", side_effect=lambda s: sleeps.append(s)), \
                    mock.patch.dict(os.environ, {"ACF_CODEX_RETRIES": "2", "OPENAI_API_KEY": "must-not-leak"}, clear=False):
                res = alib.codex_image("prompt", out)

            self.assertTrue(res["ok"])
            self.assertEqual(res["attempts"], 2)
            self.assertEqual(len(calls), 2)
            self.assertEqual(sleeps, [5])

    def test_sucesso_nao_reexecuta(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "out.png"
            calls = []

            def fake_run(cmd, input, capture_output, text, timeout, env):
                calls.append(cmd)
                self.assertNotIn("CODEX_API_KEY", env)
                out.write_bytes(b"png")
                return subprocess.CompletedProcess(cmd, 0, stdout=str(out), stderr="")

            with mock.patch.object(alib.subprocess, "run", side_effect=fake_run), \
                    mock.patch.object(alib.time, "sleep") as sleep_mock, \
                    mock.patch.dict(os.environ, {"ACF_CODEX_RETRIES": "5", "CODEX_API_KEY": "must-not-leak"}, clear=False):
                res = alib.codex_image("prompt", out)

            self.assertTrue(res["ok"])
            self.assertEqual(res["attempts"], 1)
            self.assertEqual(len(calls), 1)
            sleep_mock.assert_not_called()


class FactoryParallelTest(unittest.TestCase):
    def _write_campaign(self, tmp: Path, concurrency: int) -> Path:
        campaign = tmp / "campaign.yaml"
        campaign.write_text(
            "\n".join([
                "campaign: unittest-campaign",
                "brand_id: academia-lendaria",
                "params:",
                "  text_mode: diffusion",
                "  variants_per_hook: 1",
                f"  concurrency: {concurrency}",
                "hooks:",
                "  - id: first",
                "    mechanism: m1",
                "    headline: Primeiro",
                "    visual_recipe: manual",
                "  - id: second",
                "    mechanism: m2",
                "    headline: Segundo",
                "    visual_recipe: manual",
                "  - id: third",
                "    mechanism: m3",
                "    headline: Terceiro",
                "    visual_recipe: manual",
                "",
            ]),
            encoding="utf-8",
        )
        return campaign

    def _campaign_patches(self, tmp: Path, render_job, concurrency: str):
        out_dir = tmp / "out"
        assets = out_dir / "brand_assets"
        assets.mkdir(parents=True)
        (assets / "logo_icon-dark.png").write_bytes(b"png")
        fake_anchors = types.SimpleNamespace(promote_from_manifest=lambda path: [])
        fake_collect = types.SimpleNamespace(collect=lambda path: {"ok": True})
        return [
            mock.patch.object(alib, "OUT_DIR", out_dir),
            mock.patch.object(factory.sat_mod, "load_used", return_value=set()),
            mock.patch.object(factory.sat_mod, "save_used"),
            mock.patch.object(factory.var_mod, "load_layouts", return_value=[{"id": "l", "reserve": ""}]),
            mock.patch.object(factory.var_mod, "axis_values", return_value=["plain"]),
            mock.patch.object(factory.arch_mod, "load_archetypes", return_value=[]),
            mock.patch.object(factory, "render_job", side_effect=render_job),
            mock.patch.dict(sys.modules, {"anchors": fake_anchors, "collect_finals": fake_collect}),
            mock.patch.dict(os.environ, {
                "ACF_CONCURRENCY": concurrency,
                "ACF_BRAND_PACK": str(FIXTURE_PACK),
            }, clear=False),
        ]

    def test_pool_concurrency_3_preserva_ordem_do_manifest(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            campaign = self._write_campaign(tmp, 3)
            lock = threading.Lock()
            barrier = threading.Barrier(3, timeout=1)
            state = {"active": 0, "max_active": 0}

            def fake_render_job(hk, brand, params, work):
                with lock:
                    state["active"] += 1
                    state["max_active"] = max(state["max_active"], state["active"])
                barrier.wait()
                time.sleep({"first": 0.03, "second": 0.01, "third": 0.0}[hk["id"]])
                with lock:
                    state["active"] -= 1
                return {"id": hk["id"], "status": "OK"}

            patches = self._campaign_patches(tmp, fake_render_job, "3")
            with patches[0], patches[1], patches[2], patches[3], patches[4], \
                    patches[5], patches[6], patches[7], patches[8]:
                manifest = factory.run_campaign(str(campaign))

            self.assertEqual([h["id"] for h in manifest["hooks"]],
                             ["first", "second", "third"])
            self.assertEqual(state["max_active"], 3)

    def test_concurrency_1_equivale_a_serial(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            campaign = self._write_campaign(tmp, 1)
            calls = []

            def fake_render_job(hk, brand, params, work):
                calls.append(hk["id"])
                return {"id": hk["id"], "status": "OK"}

            patches = self._campaign_patches(tmp, fake_render_job, "1")
            with patches[0], patches[1], patches[2], patches[3], patches[4], \
                    patches[5], patches[6], patches[7], patches[8], \
                    mock.patch.object(factory, "ThreadPoolExecutor") as pool_mock:
                manifest = factory.run_campaign(str(campaign))

            self.assertEqual(calls, ["first", "second", "third"])
            self.assertEqual([h["id"] for h in manifest["hooks"]], calls)
            pool_mock.assert_not_called()

    def test_job_com_excecao_vira_failed_generation_sem_quebrar_manifest(self):
        jobs = [{"id": "first"}, {"id": "second"}, {"id": "third"}]

        def fake_render_job(hk, brand, params, work):
            if hk["id"] == "second":
                raise RuntimeError("boom")
            return {"id": hk["id"], "status": "OK", "marker": hk["id"]}

        with tempfile.TemporaryDirectory() as td:
            work = Path(td)
            for concurrency in (1, 3):
                with self.subTest(concurrency=concurrency), \
                        mock.patch.object(factory, "render_job", side_effect=fake_render_job):
                    entries = factory._render_jobs_ordered(
                        jobs, {}, {}, work, concurrency)

                self.assertEqual([entry["id"] for entry in entries],
                                 ["first", "second", "third"])
                self.assertEqual(entries[0], {"id": "first", "status": "OK", "marker": "first"})
                self.assertEqual(entries[1]["id"], "second")
                self.assertEqual(entries[1]["status"], "FAILED_GENERATION")
                self.assertEqual(entries[1]["error"], "RuntimeError: boom")
                self.assertEqual(entries[2], {"id": "third", "status": "OK", "marker": "third"})


if __name__ == "__main__":
    unittest.main()
