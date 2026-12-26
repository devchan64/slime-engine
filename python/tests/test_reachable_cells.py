"""통행 영역은 경로 조회로 도달할 수 있는 모든 칸과 일치해야 한다."""

from unittest import TestCase

from slime_engine.routes import make_route_finder
from slime_engine.terrain import reachable_cells


class ReachableCellsTests(TestCase):
    def test_all_barrier_patterns_on_a_small_board(self):
        cells = [(x, y) for y in range(2) for x in range(3)]
        for mask in range(1 << len(cells)):
            blocked = {cell for index, cell in enumerate(cells) if mask & (1 << index)}
            board = dict(columns=3, rows=2, blocked=[dict(column=x, row=y) for x, y in blocked])
            for start in set(cells) - blocked:
                find = make_route_finder(dict(column=start[0], row=start[1]), board)
                expected = {(x, y) for x, y in cells if find(dict(column=x, row=y)) is not None}
                self.assertEqual(reachable_cells(start, 3, 2, blocked), expected)

    def test_cliff_can_be_approached_from_another_side(self):
        heights = [[0, 2, 4], [0, 1, 4]]
        expected = {(0, 0), (0, 1), (1, 1), (1, 0)}
        for start in expected:
            self.assertEqual(reachable_cells(start, 3, 2, set(), elevations=heights), expected)
        self.assertEqual(reachable_cells((0, 0), 3, 2, {(0, 1)}, elevations=heights), {(0, 0)})

    def test_invalid_start_is_rejected(self):
        for start in ((-1, 0), (0, 1), (1, 0)):
            with self.assertRaises(ValueError):
                reachable_cells(start, 2, 1, {(1, 0)})


class FieldBridgeTests(TestCase):
    def test_open_only_deck_and_reject_side_entry(self):
        from slime_engine.terrain import field_blocked_cells

        bridge = dict(start=dict(column=0, row=0), end=dict(column=2, row=0), elevation=3)
        terrain = dict(columns=3, rows=2, blocked=[[1, 0]], bridges=[bridge])
        blocked = field_blocked_cells(terrain, ["gwg", "wgw"], dict(g="grass", w="water"))
        self.assertEqual(blocked, {(0, 1), (2, 1)})
        self.assertEqual(terrain["blocked"], [[1, 0]])
        heights = [[3, 0, 3], [0, 3, 0]]
        reached = reachable_cells((0, 0), 3, 2, blocked, elevations=heights, bridges=[bridge])
        self.assertEqual(reached, {(0, 0), (1, 0), (2, 0)})
        heights[0][0] = 1
        self.assertEqual(reachable_cells((0, 0), 3, 2, blocked, elevations=heights, bridges=[bridge]), {(0, 0)})

    def test_source_and_tile_blocks_survive_at_bridge_ends(self):
        from slime_engine.terrain import field_blocked_cells

        bridge = dict(start=dict(column=2, row=0), end=dict(column=0, row=0))
        terrain = dict(columns=3, rows=1, blocked=[[0, 0]], bridges=[bridge])
        self.assertEqual(field_blocked_cells(terrain, ["gww"], dict(g="grass", w="water")), {(0, 0), (2, 0)})
        with self.assertRaises(ValueError):
            field_blocked_cells(terrain, ["g"], dict(g="grass"))
