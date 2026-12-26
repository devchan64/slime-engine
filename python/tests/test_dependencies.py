"""설치한 엔진의 지연 import까지 검사해 서버와 외부 패키지 의존을 막는다."""

import ast
import sys
from pathlib import Path
from unittest import TestCase

import slime_engine

PACKAGE = Path(slime_engine.__file__).resolve().parent
ALLOWED = (sys.stdlib_module_names - {"sqlite3"}) | {slime_engine.__name__}


class DependencyTests(TestCase):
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
