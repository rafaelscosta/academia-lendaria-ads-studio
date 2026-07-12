from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

from PIL import Image


SCRIPTS_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SCRIPTS_DIR))

import collect_finals  # noqa: E402


def _write_png(path: Path, color: tuple[int, int, int]) -> None:
    Image.new("RGB", (12, 16), color).save(path, "PNG")


class CollectFinalsTest(unittest.TestCase):
    def test_single_frame_delivery_keeps_existing_paths_and_bytes(self):
        with tempfile.TemporaryDirectory() as td:
            work = Path(td)
            src = work / "H__feed.png"
            _write_png(src, (8, 8, 9))
            expected_bytes = src.read_bytes()
            (work / "manifest.json").write_text(
                json.dumps({
                    "campaign": "single-only",
                    "hooks": [{
                        "id": "H",
                        "status": "OK",
                        "headline": "Headline",
                        "caption": "Legenda",
                        "link_description": "Link",
                        "formats": {"feed": {}},
                    }],
                }, ensure_ascii=False),
                encoding="utf-8",
            )

            result = collect_finals.collect(work)

            dst = work / "final" / "feed" / "H.png"
            self.assertTrue(result["ok"])
            self.assertEqual(result["copied"], 1)
            self.assertEqual(dst.read_bytes(), expected_bytes)
            self.assertFalse((work / "final" / "carousel").exists())

    def test_carousel_delivery_copies_ordered_slides_and_legendas(self):
        with tempfile.TemporaryDirectory() as td:
            work = Path(td)
            slide_paths = {}
            for index, color in [(1, (10, 10, 10)), (2, (20, 20, 20)), (3, (30, 30, 30))]:
                path = work / f"car__slide{index:02d}__feed.png"
                _write_png(path, color)
                slide_paths[index] = path

            slides = [
                {"index": 2, "role": "body", "headline": "Corpo",
                 "formats": {"feed": {"path": str(slide_paths[2])}}},
                {"index": 1, "role": "hook", "headline": "Hook",
                 "formats": {"feed": {"path": str(slide_paths[1])}}},
                {"index": 3, "role": "cta", "headline": "Fechamento",
                 "formats": {"feed": {"path": str(slide_paths[3])}}},
            ]
            (work / "manifest.json").write_text(
                json.dumps({
                    "campaign": "carousel",
                    "hooks": [{
                        "id": "car",
                        "status": "OK",
                        "mode": "carousel",
                        "caption": "Legenda do carrossel",
                        "link_description": "Descrição do link",
                        "slides": slides,
                    }],
                }, ensure_ascii=False),
                encoding="utf-8",
            )

            result = collect_finals.collect(work)

            final_dir = work / "final" / "carousel" / "car" / "feed"
            self.assertTrue(result["ok"])
            self.assertEqual(result["copied"], 3)
            self.assertEqual((final_dir / "01.png").read_bytes(), slide_paths[1].read_bytes())
            self.assertEqual((final_dir / "02.png").read_bytes(), slide_paths[2].read_bytes())
            self.assertEqual((final_dir / "03.png").read_bytes(), slide_paths[3].read_bytes())

            legendas = (work / "final" / "legendas.md").read_text(encoding="utf-8")
            self.assertIn("## car — Carrossel", legendas)
            self.assertIn("**Legenda (primary text):**", legendas)
            self.assertIn("**Link description:** Descrição do link", legendas)
            self.assertIn("01. hook — Hook", legendas)
            self.assertIn("02. body — Corpo", legendas)
            self.assertIn("03. cta — Fechamento", legendas)


if __name__ == "__main__":
    unittest.main()
