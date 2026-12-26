"""공개 서버에 복사할 Python 소스와 버전 잠금을 새 디렉터리에 만든다."""

import argparse
import json
from hashlib import sha256
from pathlib import Path
from shutil import copyfile

from slime_engine import __version__

ROOT = Path(__file__).resolve().parent
PACKAGE = "slime_engine"
LICENSE = "LICENSE"
LOCK = "slime-engine.lock.json"


def export_snapshot(destination: Path) -> None:
    """검토 중인 이전 결과를 덮어쓰지 않도록 목적지 생성부터 시도한다."""
    destination.mkdir()
    package = destination / PACKAGE
    package.mkdir()
    sources = sorted((ROOT / PACKAGE).glob("*.py"))
    hashes = {}
    for source in [ROOT / LICENSE, *sources]:
        target = copyfile(source, package / source.name)
        hashes[source.name] = sha256(target.read_bytes()).hexdigest()
    manifest = dict(version=__version__, files=hashes)
    (destination / LOCK).write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    export_snapshot(parser.parse_args().destination)
