"""현재 인터프리터가 읽는 엔진과 소비자가 보관한 단일 Wheel을 대조한다."""

import argparse
from hashlib import sha256
from importlib.metadata import distribution, PackageNotFoundError
from pathlib import Path
from zipfile import BadZipFile, ZipFile

from . import __version__

PACKAGE = "slime_engine"
DISTRIBUTION = "slime-engine"
WHEEL_NAME = f"{PACKAGE}-{__version__}-py3-none-any.whl"
WHEEL_PATTERN = f"{PACKAGE}-*.whl"
CHECKSUM_FILE = "SHA256SUMS"
SOURCE_PATTERN = "*.py"
VENDOR_ARGUMENT = "vendor"


def verified_wheel(vendor: Path) -> Path:
    """체크섬 파일의 경로를 따라가지 않고 현재 버전의 배포 파일만 읽는다."""
    wheel = vendor / WHEEL_NAME
    if list(vendor.glob(WHEEL_PATTERN)) != [wheel]:
        raise ValueError(f"엔진 {__version__} 설치본과 배포 Wheel 목록이 다릅니다.")
    recorded = (vendor / CHECKSUM_FILE).read_text(encoding="ascii").split()
    if recorded != [sha256(wheel.read_bytes()).hexdigest(), WHEEL_NAME]:
        raise ValueError("배포 Wheel의 파일명 또는 체크섬이 다릅니다.")
    return wheel


def check_sources(directory: Path, wheel: Path) -> None:
    """이전 설치에서 남은 모듈까지 검사한다. 캐시와 설치 도구가 만든 메타데이터는 제외한다."""
    installed = {path.relative_to(directory).as_posix(): path for path in directory.rglob(SOURCE_PATTERN)}
    with ZipFile(wheel) as archive:
        prefix = PACKAGE + "/"
        sources = {name.removeprefix(prefix) for name in archive.namelist()
                   if name.startswith(prefix) and name.endswith(".py")}
        if installed.keys() != sources:
            raise ValueError("엔진 설치본과 배포 Wheel의 Python 파일 목록이 다릅니다.")
        for name, path in installed.items():
            if path.read_bytes() != archive.read(prefix + name):
                raise ValueError(f"배포 Wheel과 다른 엔진 파일입니다. {name}")


def verify_installation(vendor: Path) -> None:
    """소비자 환경을 변경하지 않는다. 다른 소스가 설치 경로를 가리면 검사를 중단한다."""
    wheel = verified_wheel(vendor)
    installed = distribution(DISTRIBUTION)
    directory = Path(__file__).resolve().parent
    if installed.version != __version__ or directory != installed.locate_file(PACKAGE).resolve():
        raise ValueError("가져온 엔진의 버전 또는 경로가 설치 정보와 다릅니다.")
    check_sources(directory, wheel)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(VENDOR_ARGUMENT, type=Path, help="엔진 Wheel과 SHA256SUMS를 보관한 디렉터리")
    args = parser.parse_args()
    try:
        verify_installation(args.vendor)
    except (OSError, ValueError, BadZipFile, PackageNotFoundError) as error:
        parser.exit(1, f"엔진 설치 검사 실패 — {error}\n")


if __name__ == "__main__":
    main()
