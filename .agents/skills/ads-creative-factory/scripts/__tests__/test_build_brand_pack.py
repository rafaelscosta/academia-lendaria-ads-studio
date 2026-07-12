import json
import os
import sys
import tempfile
import unittest
from pathlib import Path


SCRIPTS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SCRIPTS))

from build_brand_pack import BrandPackBuildError, build_brand_pack  # noqa: E402
from pack_loader import load_brand_pack  # noqa: E402


DESIGN = """---
name: Marca Piloto
description: Marca direta, confiável e clara para educação de negócios.
colors:
  primary: '#E24A3B'
  secondary: '#276B66'
  background: '#FAFAF7'
  text: '#171719'
  accent: '#F3B33D'
typography:
  display:
    fontFamily: 'Instrument Serif'
  body:
    fontFamily: 'Inter Tight'
---

## Overview

Sistema visual aprovado pelo operador.
"""


class BrandPackBuilderTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.design = self.root / "DESIGN.md"
        self.design.write_text(DESIGN, encoding="utf-8")

    def tearDown(self):
        self.temp.cleanup()

    def test_builds_valid_pack_preview_and_report(self):
        logo = self.root / "logo.svg"
        logo.write_text("<svg xmlns='http://www.w3.org/2000/svg'></svg>", encoding="utf-8")
        output = self.root / "brand-pack"
        summary = build_brand_pack(
            self.design,
            output,
            "Operador declarou direito de uso no projeto.",
            pack_id="marca-piloto",
            assets=[f"logo:{logo}"],
        )

        self.assertEqual(summary["status"], "valid")
        self.assertEqual(summary["assetCount"], 2)
        self.assertFalse(summary["redistributable"])
        pack = load_brand_pack(output).to_dict()
        self.assertEqual(pack["palette"]["background"], "#FAFAF7")
        self.assertEqual(pack["typography"]["heading"], "Instrument Serif")
        self.assertTrue((output / "preview.html").is_file())
        report = json.loads((output / "build-report.json").read_text(encoding="utf-8"))
        self.assertEqual(report["id"], "marca-piloto")
        self.assertTrue(all(not Path(asset["path"]).is_absolute() for asset in pack["assets"]["files"]))

    def test_requires_rights_notice(self):
        with self.assertRaisesRegex(BrandPackBuildError, "direitos"):
            build_brand_pack(self.design, self.root / "out", "")

    def test_rejects_design_without_two_colors(self):
        self.design.write_text(DESIGN.replace("  secondary: '#276B66'\n  background: '#FAFAF7'\n  text: '#171719'\n  accent: '#F3B33D'\n", ""), encoding="utf-8")
        with self.assertRaisesRegex(BrandPackBuildError, "duas cores"):
            build_brand_pack(self.design, self.root / "out", "Uso autorizado.")

    @unittest.skipIf(os.name == "nt", "symlink behavior differs on Windows")
    def test_rejects_symlink_asset(self):
        source = self.root / "logo.png"
        source.write_bytes(b"png")
        link = self.root / "logo-link.png"
        link.symlink_to(source)
        with self.assertRaisesRegex(BrandPackBuildError, "symlink"):
            build_brand_pack(self.design, self.root / "out", "Uso autorizado.", assets=[f"logo:{link}"])

    def test_refuses_non_empty_output_without_force(self):
        output = self.root / "brand-pack"
        output.mkdir()
        (output / "keep.txt").write_text("preserve", encoding="utf-8")
        with self.assertRaisesRegex(BrandPackBuildError, "não está vazio"):
            build_brand_pack(self.design, output, "Uso autorizado.")
        self.assertEqual((output / "keep.txt").read_text(encoding="utf-8"), "preserve")


if __name__ == "__main__":
    unittest.main()

