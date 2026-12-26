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


class FieldBridgeTests(TestCase):
    def setUp(self):
        self.bridge = dict(id="west", start=dict(column=0, row=0), end=dict(column=2, row=0), elevation=2)
        self.field = dict(columns=3, rows=3, elevations=["202", "000", "202"], bridges=[self.bridge])

    def test_empty_or_reverse_span_and_retry_after_error(self):
        from copy import deepcopy
        from slime_engine.bridges import validate_field_bridges

        validate_field_bridges({})
        before = deepcopy(self.field)
        validate_field_bridges(self.field)
        self.assertEqual(self.field, before)
        reverse = dict(self.bridge, start=self.bridge["end"], end=self.bridge["start"])
        with self.assertRaisesRegex(ValueError, "상판"):
            validate_field_bridges(dict(self.field, elevations=["222", "000", "202"]))
        validate_field_bridges(dict(self.field, bridges=[reverse]))

    def test_identity_bounds_and_overlap(self):
        from slime_engine.bridges import validate_field_bridges

        for change, message in (
            (dict(id=""), "ID"), (dict(elevation=True), "상판 높이"),
            (dict(end=dict(column=10**9, row=0)), "범위"), (dict(end=dict(column=True, row=0)), "범위"),
            (dict(start=None), "좌표 형식"), (dict(end=dict(column=2, row=2)), "직선"),
            (dict(end=dict(column=1, row=0)), "중간 상판"),
        ):
            with self.subTest(change=change), self.assertRaisesRegex(ValueError, message):
                validate_field_bridges(dict(self.field, bridges=[dict(self.bridge, **change)]))
        other = dict(self.bridge, id="south", end=dict(column=0, row=2))
        for second, message in ((self.bridge, "중복"), (other, "겹칩니다")):
            with self.subTest(second=second), self.assertRaisesRegex(ValueError, message):
                validate_field_bridges(dict(self.field, bridges=[self.bridge, second]))

    def test_reject_invalid_container_or_ground(self):
        from slime_engine.bridges import validate_field_bridges

        for change in (dict(bridges=None), dict(bridges=[None]), dict(elevations=[]),
                       dict(elevations=["002", "000", "202"]), dict(elevations=["2x2", "000", "202"])):
            with self.subTest(change=change), self.assertRaises(ValueError):
                validate_field_bridges(dict(self.field, **change))
