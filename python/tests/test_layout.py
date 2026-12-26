"""지도 배치와 범위 계산의 순서·실패 계약."""

from unittest import TestCase

from slime_engine.geometry import cells_in_range, rectangle_cells
from slime_engine.layout import layout_regions
from slime_engine.terrain import connects_ramp


def region(**links):
    return dict(connections=[dict(target=name, direction=direction) for name, direction in links.items()])


class LayoutTests(TestCase):
    def test_sorted_ties_and_origin(self):
        world = dict(a=region(c="east", b="east", d="north"), b=region(), c=region(), d=region())
        self.assertEqual(layout_regions(world, "a"), dict(a=(0, 0), b=(1, 0), c=(2, 0), d=(0, -1)))

    def test_invalid_maps(self):
        for regions, reason in [
            ({}, "기준 지역"), (dict(a=region(b="east")), "연결 대상"),
            (dict(a=region(), b=region()), "연결되지"),
            (dict(a=region(b="east"), b=region(a="east")), "충돌"),
            (dict(a=region(b="unknown"), b=region()), "겹칩니다"),
        ]:
            with self.subTest(reason=reason), self.assertRaisesRegex(ValueError, reason):
                layout_regions(regions, "a")

    def test_rectangles_and_ranges(self):
        origin = dict(column=1, row=1)
        self.assertEqual(list(rectangle_cells(origin, 2, 1)), [(1, 1), (2, 1)])
        board = dict(columns=2, rows=2)
        self.assertEqual(cells_in_range(origin, board, 1, 1),
                         [dict(column=1, row=0), dict(column=0, row=1)])
        self.assertEqual(cells_in_range(origin, board, 2, 1), [])

    def test_reverse_ramp_with_extra_metadata(self):
        start, end = dict(column=1, row=0), dict(column=2, row=0)
        ramps = [dict(start=end, end=dict(start, extra=True))]
        self.assertTrue(connects_ramp(start, end, ramps, coordinates_only=True))
        self.assertFalse(connects_ramp(start, end, ramps, coordinates_only=False))

    def test_links_require_one_axis_and_the_requested_sign(self):
        from slime_engine.layout import matches_direction

        origin = dict(column=2, row=3)
        for direction, x, y in [("east", 5, 3), ("west", -1, 3), ("north", 2, 0), ("south", 2, 5)]:
            self.assertTrue(matches_direction(origin, dict(column=x, row=y), direction))
        for target in [origin, dict(column=4, row=4), dict(column=1, row=3)]:
            self.assertFalse(matches_direction(origin, target, "east"))
        with self.assertRaises(KeyError):
            matches_direction(origin, origin, "unknown")

    def test_equal_axes_preserve_caller_policy(self):
        from slime_engine.facing import dominant_facing

        self.assertEqual(dominant_facing(2, -2, prefer_columns=True), "column_positive")
        self.assertEqual(dominant_facing(2, -2, prefer_columns=False), "row_negative")
        self.assertIsNone(dominant_facing(0, 0, prefer_columns=False))

    def test_rectangular_edges_and_unknown_directions(self):
        from slime_engine.layout import OPPOSITE_DIRECTION, edge_position, on_edge

        board = dict(columns=6, rows=3)
        expected = dict(west=(0, 1), east=(5, 1), north=(3, 0), south=(3, 2))
        for direction, (x, y) in expected.items():
            self.assertEqual(edge_position(board, direction, "center"), (x, y))
            cell = dict(column=x, row=y)
            self.assertTrue(on_edge(board, cell, direction))
            self.assertFalse(on_edge(board, cell, OPPOSITE_DIRECTION[direction]))
        self.assertEqual(edge_position(board, "east", 3), (5, 3))
        self.assertFalse(on_edge(board, dict(column=5, row=3), "east"))
        self.assertFalse(on_edge(board, dict(column=5, row=1), "other"))
        with self.assertRaises(KeyError):
            edge_position(board, "other", 0)
