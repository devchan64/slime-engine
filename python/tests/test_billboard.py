"""렌더러와 공유하는 접지 사례와 반정수 경계의 오차 허용 범위를 확인한다."""

import json
from pathlib import Path
from unittest import TestCase

from slime_engine.billboard import contact_cells, contact_offsets

CASES = json.loads((Path(__file__).resolve().parents[2] / "contracts/grid.json").read_text())


class BillboardTests(TestCase):
    def test_render_offsets_and_contacts(self):
        for case in CASES["billboards"]:
            properties = case["properties"]
            with self.subTest(properties=properties):
                self.assertEqual(contact_offsets(properties), tuple(map(tuple, case["offsets"])))
                self.assertEqual(contact_cells((0, 0), properties), set(map(tuple, case["contacts"])))

    def test_translated_edge_and_tolerance(self):
        properties = dict(billboardAnchorMode="tile-bottom-center", anchorX=0.75, anchorY=0.75)
        for delta in (-1e-9, 0, 1e-9):
            properties["anchorX"] = 0.75 + delta
            self.assertEqual(contact_cells((2, 3), properties), {(2, 3), (3, 3)})
        properties["anchorX"] = 0.750001
        self.assertEqual(contact_cells((2, 3), properties), {(3, 3)})

    def test_legacy_modes_do_not_require_manual_anchors(self):
        for properties in ({}, dict(billboardAnchorMode="other")):
            self.assertEqual(contact_cells((1, 2), properties), set())
