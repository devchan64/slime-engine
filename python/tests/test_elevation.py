"""고도표와 교량의 표현 방식에 따른 이동 판정."""

from unittest import TestCase

from slime_engine.terrain import grid_height, permits_elevation_change, surface_height


class ElevationTests(TestCase):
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
