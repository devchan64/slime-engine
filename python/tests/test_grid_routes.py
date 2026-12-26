"""동일한 지형을 여러 번 조회할 때도 한 칸씩 이동하는 최단 경로를 보존한다."""

from unittest import TestCase

from slime_engine.routes import make_route_finder


def cell(x, y):
    return dict(column=x, row=y)


class GridRouteTests(TestCase):
    def test_first_query_does_not_change_the_next_tie_break(self):
        board = dict(columns=4, rows=3, blocked=[cell(1, 1)])
        expected = [cell(0, 0), cell(1, 0), cell(2, 0), cell(2, 1)]
        for first in (cell(0, 0), cell(0, 2), cell(3, 1), cell(1, 1)):
            with self.subTest(first=first):
                find = make_route_finder(cell(0, 1), board)
                find(first)
                route = find(cell(2, 1))
                self.assertEqual(route, expected)
                route.clear()
                self.assertEqual(find(cell(2, 1)), expected)

    def test_directed_edge_and_inclusive_step_limit(self):
        board = dict(columns=3, rows=2)

        def permits(origin, target):
            return (origin, target) != (cell(0, 0), cell(1, 0))

        for limit in (0, 1, 2, 3):
            find = make_route_finder(cell(0, 0), board, max_steps=limit, can_step=permits)
            self.assertIsNone(find(cell(2, 0)))
            self.assertEqual(find(cell(0, 0)), [])
        find = make_route_finder(cell(0, 0), board, max_steps=4, can_step=permits)
        self.assertEqual(find(cell(2, 0)), [cell(0, 1), cell(1, 1), cell(1, 0), cell(2, 0)])

    def test_invalid_start_or_limit_raises_before_search(self):
        board = dict(columns=2, rows=1, blocked=[cell(1, 0)])
        for start in (cell(1, 0), cell(0, 1), cell(False, 0)):
            with self.assertRaises(ValueError):
                make_route_finder(start, board)
        for limit in (True, -1, 1.5):
            with self.assertRaises(ValueError):
                make_route_finder(cell(0, 0), board, max_steps=limit)
