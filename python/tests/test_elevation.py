"""고도표와 교량의 표현 방식에 따른 이동 판정."""

from unittest import TestCase

from slime_engine.terrain import (
    ElevationGridError, elevation_grid, grid_height, permits_elevation_change, surface_height,
)


class ElevationTests(TestCase):
    def test_normalized_rows_are_independent_of_the_source_and_each_other(self):
        data = dict(elevations=["01", [-2, "12"]])
        heights = elevation_grid(data, 2, 2)
        self.assertEqual(heights, [[0, 1], [-2, 12]])
        heights[1][0] = 7
        self.assertEqual(data["elevations"][1][0], -2)
        flat = elevation_grid({}, 2, 2)
        flat[0][0] = 1
        self.assertEqual(flat[1], [0, 0])

    def test_invalid_height_never_becomes_flat_or_truncated(self):
        for rows in (None, "01", [], ["0"], ["00", "00"], [None], ["0x"], [[1, False]], [[0, 1.5]]):
            with self.subTest(rows=rows), self.assertRaises(ElevationGridError):
                elevation_grid(dict(elevations=rows), 2, 1)
        with self.assertRaises(ElevationGridError):
            elevation_grid({}, True, 1)

    def test_height_limit_is_symmetric_and_ignores_ramps(self):
        start, end = dict(column=0, row=0), dict(column=1, row=0)
        for heights, allowed in [([2, 0], False), ([0, 2], False), ([1, 0], True), ([0, 1], True)]:
            board = dict(elevations=[heights], ramps=[dict(start=start, end=end)])
            self.assertEqual(permits_elevation_change(
                board, start, end, height_at=grid_height, use_ramps=False, coordinates_only=False,
            ), allowed)

    def test_ramp_matching_uses_selected_height_source(self):
        start, end = dict(column=0, row=0), dict(column=1, row=0)
        board = dict(ramps=[dict(start=end, end=dict(start, tag=True))], elevations=[[0, 1]])
        for coordinates_only in (True, False):
            self.assertEqual(permits_elevation_change(
                board, start, end, height_at=surface_height, use_ramps=True, coordinates_only=coordinates_only,
            ), coordinates_only)
        self.assertTrue(permits_elevation_change(
            {}, start, end, height_at=surface_height, use_ramps=True, coordinates_only=False,
        ))
        with self.assertRaises(KeyError):
            grid_height({}, start)
