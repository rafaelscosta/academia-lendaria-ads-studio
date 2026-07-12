from __future__ import annotations

import copy
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPTS_DIR = Path(__file__).resolve().parents[1]
SKILL_DIR = SCRIPTS_DIR.parent
FIXTURES_DIR = SKILL_DIR / "fixtures" / "packs"
sys.path.insert(0, str(SCRIPTS_DIR))

from pack_loader import (  # noqa: E402
    PackLoadError,
    load_brand_pack,
    load_pack,
    load_packs,
    load_persona_pack,
    resolve_asset,
)


def _fixture(name: str) -> Path:
    return FIXTURES_DIR / name


def _read_fixture(name: str) -> dict:
    return json.loads((_fixture(name) / "pack.json").read_text(encoding="utf-8"))


def _write_temp_pack(tmp: Path, pack: dict, asset_name: str = "asset.txt") -> Path:
    root = tmp / "pack"
    (root / "assets").mkdir(parents=True)
    (root / "assets" / asset_name).write_text("synthetic asset", encoding="utf-8")
    (root / "pack.json").write_text(json.dumps(pack), encoding="utf-8")
    return root


class PackContractTest(unittest.TestCase):
    def test_brand_and_persona_contracts_load_with_required_sections(self):
        brand = load_brand_pack(_fixture("brand-alpha"))
        persona = load_persona_pack(_fixture("persona-alpha"))

        self.assertEqual(brand["pack_type"], "brand")
        self.assertIn("palette", brand)
        self.assertIn("typography", brand)
        self.assertIn("formats", brand)
        self.assertIn("rights", brand)
        self.assertEqual(persona["pack_type"], "persona")
        self.assertIn("identity", persona)
        self.assertIn("voice", persona)
        self.assertIn("assets", persona)
        self.assertIn("rights", persona)
        self.assertEqual(resolve_asset(brand, "alpha-reference").read_text(), "synthetic alpha reference\n")

    def test_loader_returns_immutable_data_and_detached_copies(self):
        pack = load_brand_pack(_fixture("brand-alpha"))

        with self.assertRaises(TypeError):
            pack["identity"]["display_name"] = "changed"  # type: ignore[index]
        with self.assertRaises(AttributeError):
            pack["voice"]["principles"].append("changed")

        detached = pack.to_dict()
        detached["identity"]["display_name"] = "changed"
        self.assertEqual(pack["identity"]["display_name"], "Synthetic Alpha")

    def test_additional_properties_are_rejected_at_nested_levels(self):
        pack = _read_fixture("brand-alpha")
        pack["palette"]["unexpected"] = "#ffffff"
        with tempfile.TemporaryDirectory() as td:
            with self.assertRaisesRegex(PackLoadError, "unknown field.*unexpected"):
                load_pack(_write_temp_pack(Path(td), pack))

    def test_unknown_incomplete_and_incompatible_packs_fail_actionably(self):
        cases = [
            ({"pack_type": "unknown", "schema_version": "1.0.0"}, "unknown pack type"),
            ({"pack_type": "brand", "schema_version": "1.0.0"}, "required field is missing"),
            ({"pack_type": "brand", "schema_version": "9.9.9"}, "unsupported schema version"),
        ]
        for payload, expected in cases:
            with self.subTest(expected=expected), tempfile.TemporaryDirectory() as td:
                with self.assertRaisesRegex(PackLoadError, expected):
                    load_pack(_write_temp_pack(Path(td), payload))

    def test_missing_rights_and_unknown_asset_rights_fail_closed(self):
        pack = _read_fixture("brand-alpha")
        del pack["rights"]
        with tempfile.TemporaryDirectory() as td:
            with self.assertRaisesRegex(PackLoadError, "rights.*required field is missing"):
                load_pack(_write_temp_pack(Path(td), pack))

        pack = _read_fixture("brand-alpha")
        pack["assets"]["files"][0]["rights_id"] = "not-declared"
        with tempfile.TemporaryDirectory() as td:
            with self.assertRaisesRegex(PackLoadError, "unknown rights id"):
                load_pack(_write_temp_pack(Path(td), pack))

    def test_relative_paths_traversal_absolute_missing_and_symlink_escape_fail(self):
        base = _read_fixture("brand-alpha")
        cases = [
            ("../outside.txt", "traversal"),
            ("/tmp/outside.txt", "relative to the pack root"),
            ("assets/missing.txt", "cannot be resolved"),
        ]
        for asset_path, expected in cases:
            with self.subTest(asset_path=asset_path), tempfile.TemporaryDirectory() as td:
                pack = copy.deepcopy(base)
                pack["assets"]["files"][0]["path"] = asset_path
                with self.assertRaisesRegex(PackLoadError, expected):
                    load_pack(_write_temp_pack(Path(td), pack))

        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            outside = root / "outside.txt"
            outside.write_text("outside", encoding="utf-8")
            pack = copy.deepcopy(base)
            pack_root = _write_temp_pack(root, pack)
            link = pack_root / "assets" / "escape.txt"
            try:
                os.symlink(outside, link)
            except (OSError, NotImplementedError) as exc:
                self.skipTest(f"symlinks unavailable: {exc}")
            pack["assets"]["files"][0]["path"] = "assets/escape.txt"
            (pack_root / "pack.json").write_text(json.dumps(pack), encoding="utf-8")
            with self.assertRaisesRegex(PackLoadError, "escapes the pack root"):
                load_pack(pack_root)


class PackIsolationTest(unittest.TestCase):
    def test_two_brands_are_isolated_in_sequence_and_parallel(self):
        sequential = load_packs([_fixture("brand-alpha"), _fixture("brand-beta")])
        parallel = load_packs([_fixture("brand-alpha"), _fixture("brand-beta")], max_workers=2)

        for loaded in (sequential, parallel):
            self.assertEqual([pack["id"] for pack in loaded], ["brand-alpha", "brand-beta"])
            self.assertEqual(loaded[0]["palette"]["accent"], "#39D98A")
            self.assertEqual(loaded[1]["palette"]["accent"], "#FFB14A")
            self.assertNotEqual(loaded[0].root, loaded[1].root)
            self.assertNotEqual(resolve_asset(loaded[0], "alpha-reference"), resolve_asset(loaded[1], "beta-reference"))

    def test_persona_loaders_are_isolated_and_type_checked(self):
        personas = load_packs([_fixture("persona-alpha"), _fixture("persona-beta")], max_workers=2)
        self.assertEqual([persona["id"] for persona in personas], ["persona-alpha", "persona-beta"])
        self.assertNotEqual(personas[0]["voice"]["tone"], personas[1]["voice"]["tone"])

        with self.assertRaisesRegex(PackLoadError, "expected 'brand'"):
            load_brand_pack(_fixture("persona-alpha"))

    def test_loader_source_has_no_private_identity_or_person_defaults(self):
        source = (SCRIPTS_DIR / "pack_loader.py").read_text(encoding="utf-8").lower()
        for forbidden in ("academia lendaria", "academia-lendaria", "alan-nicolas", "fran-martins", "rafael-costa"):
            self.assertNotIn(forbidden, source)


if __name__ == "__main__":
    unittest.main()
