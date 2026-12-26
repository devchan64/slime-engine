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
