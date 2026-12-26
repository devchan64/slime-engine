"""설치본이 바뀌어도 버전 문자열만으로 통과하지 않도록 검사한다."""

from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from zipfile import ZipFile

from slime_engine.verify_install import WHEEL_NAME, check_sources, verified_wheel


class InstallationTests(TestCase):
    def setUp(self):
        temporary = TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.vendor = Path(temporary.name)
        self.directory = self.vendor / "slime_engine"
        self.directory.mkdir()
        self.module = self.directory / "terrain.py"
        self.module.write_bytes(b"original")
        self.wheel = self.vendor / WHEEL_NAME
        with ZipFile(self.wheel, "w") as archive:
            archive.write(self.module, "slime_engine/terrain.py")
        digest = sha256(self.wheel.read_bytes()).hexdigest()
        self.checksum = self.vendor / "SHA256SUMS"
        self.checksum.write_text(f"{digest}  {WHEEL_NAME}\n")

    def test_rejects_wrong_checksum_and_multiple_wheels(self):
        self.assertEqual(verified_wheel(self.vendor), self.wheel)
        extra = self.vendor / "slime_engine-old.whl"
        extra.touch()
        with self.assertRaises(ValueError):
            verified_wheel(self.vendor)
        extra.unlink()
        self.wheel.write_bytes(b"changed")
        with self.assertRaises(ValueError):
            verified_wheel(self.vendor)

    def test_rejects_changed_missing_and_obsolete_modules(self):
        check_sources(self.directory, self.wheel)
        self.module.write_bytes(b"changed")
        with self.assertRaises(ValueError):
            check_sources(self.directory, self.wheel)
        self.module.unlink()
        with self.assertRaises(ValueError):
            check_sources(self.directory, self.wheel)
        self.module.write_bytes(b"original")
        (self.directory / "old.py").touch()
        with self.assertRaises(ValueError):
            check_sources(self.directory, self.wheel)
