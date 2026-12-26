"""도시 원본의 지형 코드, 차단 규칙과 고도 형식 호환성."""

from unittest import TestCase

from slime_engine.city import TERRAIN_CODES, city_grid
from slime_engine.terrain import ElevationGridError


class CityGridTests(TestCase):
    def test_all_codes_and_blocked_cells(self):
        data = dict(columns=5, rows=2, terrainRows=["dsgpw", "hqrvb"])
        blocked, heights = city_grid(data)
        self.assertEqual(blocked, {(4, 0), (0, 1), (1, 1), (4, 1)})
        self.assertEqual(heights, [[0] * 5] * 2)
        self.assertEqual([TERRAIN_CODES[code] for code in "dsgpwhqrvb"], [
            "dry-soil-branches", "stone", "grass", "paving", "water",
            "shallow-water", "deep-water", "reed-bed", "gravel", "boulder",
        ])

    def test_unknown_or_ragged_terrain_is_not_walkable(self):
        for rows in (None, "gg", [], ["g"], ["gx"], [["g", "g"]], ["gg", "gg"]):
            with self.subTest(rows=rows), self.assertRaisesRegex(ValueError, "도시 지형"):
                city_grid(dict(columns=2, rows=1, terrainRows=rows))
        with self.assertRaisesRegex(ValueError, "도시 크기"):
            city_grid(dict(columns=True, rows=1, terrainRows=["g"]))

    def test_flat_legacy_and_numeric_rows_do_not_alias_source(self):
        data = dict(columns=2, rows=1, terrainRows=["gp"], elevations=None)
        self.assertEqual(city_grid(data)[1], [[0, 0]])
        data["elevations"] = [[0, 20]]
        _, heights = city_grid(data)
        heights[0][0] = 1
        self.assertEqual(data["elevations"], [[0, 20]])

    def test_city_source_requires_integer_rows(self):
        for heights in (["01"], [[0]], [[0, 21]], [[-1, 0]], [[0, "1"]], [[0, True]], [[0, 1.0]]):
            with self.subTest(heights=heights), self.assertRaises(ElevationGridError):
                city_grid(dict(columns=2, rows=1, terrainRows=["gg"], elevations=heights))
