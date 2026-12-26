"""다중 셀 배치와 후보 탐색 순서를 고정한다."""

from unittest import TestCase

from slime_engine.geometry import square_cells
from slime_engine.spawn import blocked_anchors, find_placement


class PlacementTests(TestCase):
    def test_later_item_can_force_an_earlier_choice_to_change(self):
        items = [[1, 2, 3], [1]]
        blocked = {2}
        result = find_placement(items, blocked, iter, lambda item, position: {position})
        self.assertEqual(result, (3, 1))
        self.assertEqual(items, [[1, 2, 3], [1]])
        self.assertEqual(blocked, {2})

    def test_failure_is_distinct_from_empty_formation(self):
        def occupied(item, position):
            return {position, position + 1}

        self.assertIsNone(find_placement([[1], [2]], set(), iter, occupied))
        self.assertEqual(find_placement([], set(), iter, occupied), ())

    def test_blocked_anchors_include_shifted_edges(self):
        board = dict(columns=3, rows=2)
        result = blocked_anchors(board, {(2, 1)}, lambda pos: square_cells(pos, board, 2))
        self.assertEqual(result, [dict(column=x, row=y) for y in (0, 1) for x in (1, 2)])
