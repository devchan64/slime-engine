"""렌더러와 공유하는 접지 사례와 반정수 경계의 오차 허용 범위를 확인한다."""

import json
from pathlib import Path
from unittest import TestCase

from slime_engine.billboard import blocked_cells, contact_cells, contact_offsets, display_record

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


class BillboardDisplayTests(TestCase):
    def test_manual_anchor_uses_shared_height_without_mutating_inputs(self):
        obj = dict(billboardPlacementAnchor="top", billboardBlocksMovement=True)
        for mode in ("tile-intersection", "tile-bottom-center"):
            for height, expected in ((-1, "top"), (0.49, "top"), (0.5, "bottom"), (2, "bottom")):
                shared = dict(billboardAnchorMode=mode, anchorY=height)
                record = display_record(obj, shared)
                self.assertEqual(record["billboardPlacementAnchor"], expected)
                self.assertTrue(record["billboardBlocksMovement"])
                self.assertEqual(obj["billboardPlacementAnchor"], "top")
                self.assertNotIn("billboardPlacementAnchor", shared)

    def test_legacy_anchor_and_explicit_blocking_override(self):
        obj = dict(billboardAnchorMode="tile-intersection", billboardPlacementAnchor="bottom")
        self.assertEqual(display_record(obj, {}), dict(obj, billboardBlocksMovement=False))
        shared = dict(billboardAnchorMode="other", billboardBlocksMovement=False)
        self.assertEqual(display_record(dict(obj, billboardBlocksMovement=True), shared), obj | shared)
        with self.assertRaises(KeyError):
            display_record(dict(anchorY=1), dict(billboardAnchorMode="tile-intersection"))

    def test_movement_uses_original_position_and_ignores_contact_offsets(self):
        self.assertEqual(list(blocked_cells({}, {})), [])
        obj = dict(position=dict(column=3, row=2))
        props = dict(position=dict(column=0, row=0), groundFootprintColumns=2, groundFootprintRows=2,
                     billboardBlocksMovement=True, billboardAnchorMode="tile-intersection", anchorX=2, anchorY=3)
        self.assertEqual(list(blocked_cells(obj, props)), [(3, 2), (3, 3), (4, 2), (4, 3)])
        self.assertEqual(list(blocked_cells(props | obj)), list(blocked_cells(obj, props)))
