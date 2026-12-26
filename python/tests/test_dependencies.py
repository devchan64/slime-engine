"""설치한 엔진의 지연 import까지 검사해 서버와 외부 패키지 의존을 막는다."""

import ast
import sys
from pathlib import Path
from unittest import TestCase

import slime_engine

PACKAGE = Path(slime_engine.__file__).resolve().parent
SOURCE = Path(__file__).resolve().parents[1] / "slime_engine"
ALLOWED = (sys.stdlib_module_names - {"sqlite3"}) | {slime_engine.__name__}


class DependencyTests(TestCase):
    def test_installed_modules_match_source(self):
        """테스트에서 직접 import하지 않는 하위 모듈도 배포본에 포함해야 한다."""
        sources = {path.relative_to(SOURCE) for path in SOURCE.rglob("*.py")}
        installed = {path.relative_to(PACKAGE) for path in PACKAGE.rglob("*.py")}
        self.assertEqual(installed, sources)
        for path in sources:
            self.assertEqual((PACKAGE / path).read_bytes(), (SOURCE / path).read_bytes(), path)

    def test_runtime_imports(self):
        for source in PACKAGE.rglob("*.py"):
            tree = ast.parse(source.read_text(encoding="utf-8"))
            for node in ast.walk(tree):
                if isinstance(node, ast.Import):
                    modules = [alias.name for alias in node.names]
                elif isinstance(node, ast.ImportFrom) and not node.level:
                    modules = [node.module]
                else:
                    continue
                for module in modules:
                    self.assertIn(module.partition(".")[0], ALLOWED, (source.name, node.lineno, module))
