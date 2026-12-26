"""설치 전 검사와 같은 버전 재설치의 경계. 실제 Python 환경을 변경하지 않는다."""

from hashlib import sha256
from pathlib import Path
import runpy
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import Mock
from zipfile import ZipFile

TOOL = Path(__file__).resolve().parents[1] / "engine_distribution.py"
api = runpy.run_path(str(TOOL))


class DistributionToolTests(TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        vendor = self.root / "vendor"
        vendor.mkdir()
        self.wheel = vendor / "slime_engine-1.0.0-py3-none-any.whl"
        with ZipFile(self.wheel, "w") as archive:
            archive.writestr("slime_engine/__init__.py", "raise AssertionError")
            archive.writestr("slime_engine-1.0.0.dist-info/METADATA", "Version: 1.0.0")
        digest = sha256(self.wheel.read_bytes()).hexdigest()
        (vendor / "SHA256SUMS").write_text(f"{digest}  {self.wheel.name}")
        self.pin = f"./vendor/{self.wheel.name}\n"
        self.requirements = self.root / "requirements.txt"
        self.requirements.write_text(self.pin)
        self.python = self.root / "bin/python"
        self.site = self.root / "lib/python3/site-packages"
        (self.root / "pyvenv.cfg").touch()

    def install(self, command):
        self.assertEqual(command[-4:], ["--no-index", "--no-deps", "--force-reinstall", str(self.wheel)])
        with ZipFile(self.wheel) as archive:
            archive.extractall(self.site)

    def test_pin_must_be_unique_and_match_verified_bytes(self):
        verify = api["pinned_engine_wheel"]
        self.assertEqual(verify(self.root), self.wheel)
        for value in ("", self.pin * 2, self.pin.replace("1.0.0", "0.9.0")):
            self.requirements.write_text(value)
            with self.assertRaises(ValueError):
                verify(self.root)
        self.requirements.write_text(self.pin)
        self.wheel.write_bytes(b"changed")
        with self.assertRaisesRegex(ValueError, "체크섬"):
            verify(self.root)

    def test_single_repair_and_no_cleanup_of_extra_files(self):
        repair = api["repair_engine_sources"]
        run = Mock(side_effect=self.install)
        with self.assertRaises(ValueError):
            repair(self.python, self.wheel, run)
        run.assert_not_called()
        with ZipFile(self.wheel) as archive:
            archive.extractall(self.site)
        (self.site / "slime_engine/__init__.py").unlink()
        repair(self.python, self.wheel, run)
        repair(self.python, self.wheel, run)
        extra = self.site / "slime_engine/extra.py"
        extra.touch()
        with self.assertRaises(ValueError):
            repair(self.python, self.wheel, run)
        self.assertTrue(extra.exists())
        run.assert_called_once()
