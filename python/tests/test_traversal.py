"""전투와 탐색에서 사용하는 격자 경계 판정."""

from unittest import TestCase

from slime_engine.geometry import bounded_neighbors, cardinal_step
from slime_engine.routes import visible_region
from slime_engine.terrain import advance_straight


class TraversalTests(TestCase):
    def test_straight_path_stops_before_wall_or_boundary(self):
        origin = dict(column=0, row=0)
        right = dict(column=1, row=0)
        board = dict(columns=3, rows=1)
        step = cardinal_step(origin, right)
        self.assertIsNone(cardinal_step(origin, dict(column=1, row=1)))
        self.assertEqual(advance_straight(origin, step, 5, board, lambda a, b: b == right), right)
        self.assertIs(advance_straight(origin, (-1, 0), 1, board, self.fail), origin)
        with self.assertRaises(ValueError):
            advance_straight(origin, (1, 1), 1, board, self.fail)

    def test_visible_wall_blocks_next_cell(self):
        directions = dict(left=(-1, 0), right=(1, 0))

        def neighbors(cell):
            return (pos for _, pos in bounded_neighbors(cell, 5, 1, directions))

        origin = (1, 0)
        self.assertEqual(list(neighbors(origin)), [(0, 0), (2, 0)])
        self.assertEqual(visible_region(origin, 3, neighbors, {(2, 0)}.__contains__), {(0, 0), origin, (2, 0)})
        self.assertEqual(visible_region(origin, 0, neighbors, self.fail), {origin})
