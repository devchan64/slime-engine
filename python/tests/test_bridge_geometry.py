"""교량의 양 끝과 중간 상판이 따르는 기하 조건."""

from unittest import TestCase

from slime_engine.terrain import is_bridge_span, validate_bridge_clearance


class BridgeGeometryTests(TestCase):
    def test_both_directions_and_minimum_length(self):
        origin = (2, 2)
        for target in ((0, 2), (4, 2), (2, 0), (2, 4)):
            self.assertTrue(is_bridge_span(origin, target, require_deck=True))
        for target in ((1, 2), (2, 3)):
            self.assertTrue(is_bridge_span(origin, target, require_deck=False))
            self.assertFalse(is_bridge_span(origin, target, require_deck=True))
        for target in (origin, (1, 1), (3, 4)):
            for require_deck in (True, False):
                self.assertFalse(is_bridge_span(origin, target, require_deck=require_deck))

    def test_height_limits_depend_on_cell_role(self):
        for ground in (1, 2, 3):
            self.assertIsNone(validate_bridge_clearance(ground, 2, endpoint=True))
        for ground in (0, 4):
            with self.assertRaisesRegex(ValueError, "진입점"):
                validate_bridge_clearance(ground, 2, endpoint=True)
        self.assertIsNone(validate_bridge_clearance(0, 2, endpoint=False))
        for ground in (2, 3):
            with self.assertRaisesRegex(ValueError, "아래 지면"):
                validate_bridge_clearance(ground, 2, endpoint=False)
