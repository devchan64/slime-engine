"""현재 소스만 패키징하고 격리된 설치본의 테스트가 통과하면 배포 파일을 만든다."""

import os
import subprocess
import sys
from hashlib import sha256
from pathlib import Path
from shutil import copyfile
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from slime_engine import __version__

ROOT = Path(__file__).resolve().parent
VERIFY_INSTALL = "slime_engine.verify_install"
PACKAGE = "slime_engine"
LICENSE = "LICENSE"
PROJECT = "pyproject.toml"
WHEEL = f"{PACKAGE}-{__version__}-py3-none-any.whl"
OUTPUT = ROOT / "dist"
CHECKSUMS = "SHA256SUMS"
INSTALL_TOOL = "engine_distribution.py"
TESTS = ROOT / "tests"
ENVIRONMENT = "venv"
# ZIP이 지원하는 최초 시각으로 빌드 시각에 따른 해시 차이를 막는다.
BUILD_ENV = dict(os.environ, SOURCE_DATE_EPOCH="315532800", PIP_DISABLE_PIP_VERSION_CHECK="1")


def build(directory: Path) -> Path:
    """이전 빌드의 잔여 모듈이 섞이지 않도록 새 디렉터리에서 빌드한다."""
    copyfile(ROOT / PROJECT, directory / PROJECT)
    copyfile(ROOT.parent / LICENSE, directory / LICENSE)
    for source in (ROOT / PACKAGE).rglob("*.py"):
        target = directory / source.relative_to(ROOT)
        target.parent.mkdir(parents=True, exist_ok=True)
        copyfile(source, target)
    subprocess.run(
        [sys.executable, "-m", "pip", "wheel", "--no-index", "--no-deps", "--no-build-isolation", "."],
        cwd=directory, env=BUILD_ENV, check=True,
    )
    return directory / WHEEL


def verify(wheel: Path) -> None:
    """저장소 경로를 제외해 누락된 모듈을 원본에서 가져올 수 없게 한다."""
    with ZipFile(wheel) as archive:
        licenses = [name for name in archive.namelist() if Path(name).name == LICENSE]
        if len(licenses) != 1 or archive.read(licenses[0]) != (ROOT.parent / LICENSE).read_bytes():
            raise ValueError("엔진 라이선스를 확인하세요.")
    environment = wheel.parent / ENVIRONMENT
    subprocess.run([sys.executable, "-m", "venv", environment], check=True)
    python = environment / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    digest = sha256(wheel.read_bytes()).hexdigest()
    (wheel.parent / CHECKSUMS).write_text(f"{digest}  {wheel.name}\n", encoding="ascii")
    for args in (
        ["pip", "install", "--no-index", "--no-deps", wheel],
        [VERIFY_INSTALL, wheel.parent],
        ["unittest", "discover", "-s", TESTS],
    ):
        subprocess.run([python, "-I", "-m", *args], cwd=environment, env=BUILD_ENV, check=True)


def main() -> None:
    with TemporaryDirectory() as directory:
        wheel = build(Path(directory))
        verify(wheel)
        OUTPUT.mkdir(exist_ok=True)
        target = OUTPUT / WHEEL
        if target.exists() and target.read_bytes() != wheel.read_bytes():
            raise ValueError("같은 버전의 다른 Wheel이 있습니다. 버전을 확인하세요.")
        copyfile(wheel, target)
        copyfile(wheel.parent / CHECKSUMS, OUTPUT / CHECKSUMS)
        copyfile(ROOT / INSTALL_TOOL, OUTPUT / INSTALL_TOOL)
        print(target)


if __name__ == "__main__":
    main()
