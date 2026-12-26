"""고도표와 교량의 표현 방식에 따른 이동 판정."""

from unittest import TestCase

from slime_engine.terrain import (
    ElevationGridError, elevation_grid, field_elevations, grid_height, permits_elevation_change, surface_height,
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

    def test_field_source_accepts_uniform_digit_rows_or_integer_rows(self):
        field = dict(columns=2, rows=2, terrainMovementVersion=2)
        for heights, expected in [(["01", "29"], [[0, 1], [2, 9]]), ([[0, 10], [19, 20]], [[0, 10], [19, 20]])]:
            result = field_elevations(dict(field, elevations=heights))
            self.assertEqual(result, expected)
            self.assertIsNot(result[0], heights[0])

    def test_field_source_rejects_lossy_conversion_and_retired_links(self):
        field = dict(columns=1, rows=2, terrainMovementVersion=2, elevations=["0", "1"])
        for heights in (None, ["0", [1]], ["0", "１"], ["0"], [[0], [21]], [[-1], [0]],
                        [[True], [0]], [[0], ["1"]], [[0], [1.0]]):
            with self.subTest(heights=heights), self.assertRaises(ElevationGridError):
                field_elevations(dict(field, elevations=heights))
        for change in (dict(terrainMovementVersion=1), dict(ramps=[{}]), dict(elevationTiles=[{}])):
            with self.subTest(change=change), self.assertRaises(ElevationGridError):
                field_elevations(dict(field, **change))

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
