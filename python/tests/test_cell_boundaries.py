"""회전 사각형의 경계 접촉과 격자 사각형의 변 인접 조건."""

from math import inf, nan, nextafter
from unittest import TestCase

from slime_engine.geometry import rotated_square_fits_cell
from slime_engine.layout import adjacent_to_side


class PlacementTests(TestCase):
    def test_touching_and_crossing(self):
        self.assertTrue(rotated_square_fits_cell(0.25, 0.75, 0.5, 0))
        self.assertFalse(rotated_square_fits_cell(nextafter(0.25, 0), 0.75, 0.5, 0))
        self.assertFalse(rotated_square_fits_cell(0.25, 0.75, 0.5, 45))
        self.assertTrue(rotated_square_fits_cell(0.5, 0.5, 0.7, -45))

    def test_invalid_size_or_nonfinite_input(self):
        for values in [(0, 0, 0, 0), (0, 0, -1, 0), (nan, 0, 1, 0), (0, 0, 1, inf)]:
            with self.subTest(values=values):
                self.assertFalse(rotated_square_fits_cell(*values))

    def test_only_immediate_neighbors_on_the_requested_side(self):
        origin = dict(column=-1, row=2)
        sides = {
            "north": {(-1, 1), (0, 1), (1, 1)}, "south": {(-1, 4), (0, 4), (1, 4)},
            "east": {(2, 2), (2, 3)}, "west": {(-2, 2), (-2, 3)}, "unknown": set(),
        }
        for side, expected in sides.items():
            with self.subTest(side=side):
                actual = {(x, y) for x in range(-3, 4) for y in range(6)
                          if adjacent_to_side(origin, 3, 2, dict(column=x, row=y), side)}
                self.assertEqual(actual, expected)
        self.assertFalse(adjacent_to_side(origin, 3, 0, dict(column=0, row=1), "north"))
