from __future__ import annotations

import sys
import unittest
from pathlib import Path
from unittest import mock


SCRIPTS_DIR = Path(__file__).resolve().parents[1]
FIXTURE_PACK = SCRIPTS_DIR.parent / "fixtures/packs/brand-alpha"
sys.path.insert(0, str(SCRIPTS_DIR))

import doctor  # noqa: E402


class DoctorTest(unittest.TestCase):
    def test_pack_only_blocks_without_explicit_pack(self):
        result = doctor.diagnose(pack_only=True)

        self.assertEqual(result["status"], "blocked")
        self.assertEqual(result["required_blockers"], 1)
        pack = next(check for check in result["checks"] if check["id"] == "pack")
        self.assertIn("Nenhum pack explícito", pack["detail"])
        self.assertIn("--pack", pack["action"])

    def test_pack_only_validates_contract_without_machine_preflight(self):
        result = doctor.diagnose(str(FIXTURE_PACK), "brand", pack_only=True)

        self.assertEqual(result["status"], "ready")
        self.assertEqual([check["id"] for check in result["checks"]], ["python", "pack"])
        self.assertFalse(result["api_key_required"])

    def test_full_preflight_blocks_when_codex_is_missing(self):
        def command(command: str, args=None):
            if command == "codex":
                return False, "codex não encontrado no PATH"
            return True, "ok"

        with mock.patch.object(doctor, "_command_version", side_effect=command):
            result = doctor.diagnose()

        codex = next(check for check in result["checks"] if check["id"] == "codex")
        self.assertTrue(codex["required"])
        self.assertEqual(codex["status"], "blocked")
        self.assertEqual(result["status"], "blocked")
        self.assertIn("codex login", codex["action"])


if __name__ == "__main__":
    unittest.main()
