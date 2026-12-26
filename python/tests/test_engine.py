"""Python과 ESM이 같은 좌표와 방향 계약을 읽는다."""

import json
from pathlib import Path
from unittest import TestCase

from slime_engine.facing import facing_toward, movement_facings
from slime_engine.geometry import point, square_cells
from slime_engine.routes import make_route_finder, weighted_routes
from slime_engine.terrain import enumerate_bridge_cells, resolve_bridge_step
from slime_engine.simulation import damage_roll, movement_roll
from slime_engine.spawn import select_battle_positions
from slime_engine.combat import resolve_hit_damage

CASES = json.loads((Path(__file__).resolve().parents[2] / "contracts/grid.json").read_text())


def cell(x, y):
    return dict(column=x, row=y)


class GridTests(TestCase):
    def test_directions(self):
        for case in CASES["directions"]:
            self.assertEqual(facing_toward(cell(0, 0), cell(case["column"], case["row"])), case["facing"])
        with self.assertRaises(ValueError):
            movement_facings(cell(0, 0), [cell(1, 1)])

    def test_bridge_edges(self):
        for bridge in CASES["bridges"]:
            start, end, middle, side = (bridge[key] for key in ("start", "end", "middle", "side"))
            terrain = dict(bridges=[bridge])
            self.assertEqual(enumerate_bridge_cells(bridge), [start, middle, end])
            self.assertTrue(resolve_bridge_step(start, middle, terrain))
            self.assertFalse(resolve_bridge_step(side, middle, terrain))
            self.assertFalse(resolve_bridge_step(middle, side, terrain))

    def test_square_boundary(self):
        self.assertEqual(
            square_cells(cell(3, 2), dict(columns=4, rows=3), 2), {(2, 1), (3, 1), (2, 2), (3, 2)}
        )

    def test_route_cost_and_tie_break(self):
        start = cell(0, 0)
        board = dict(columns=2, rows=2)
        find = make_route_finder(start, board)
        self.assertEqual(find(cell(1, 1)), [cell(1, 0), cell(1, 1)])
        self.assertEqual(find(start), [])
        self.assertIsNone(find(cell(2, 1)))
        cells = {(0, 0), (0, 1), (1, 0), (1, 1)}

        def cost(origin, destination):
            if point(destination) in cells:
                return 1

        self.assertEqual(list(weighted_routes(start, cost))[-1], (2, cell(1, 1), ((0, 1), (1, 1))))
        self.assertEqual(list(weighted_routes(start, cost, limit=0)), [(0, start, ())])

    def test_spawn_isolation(self):
        board = dict(allySpawns=[cell(0, 0)], enemySpawns=[cell(1, 0)])
        selected = select_battle_positions(board, 1, 1)
        selected["ally"][0]["row"] += 1
        self.assertEqual(board["allySpawns"], [cell(0, 0)])
        board["enemySpawns"] = board["allySpawns"]
        with self.assertRaises(ValueError):
            select_battle_positions(board, 1, 1)

    def test_combat_replay(self):
        self.assertEqual(resolve_hit_damage(8, 2, True, minimum_damage=1, guard_divisor=2), 3)
        self.assertEqual([damage_roll("sample", index, 8) for index in range(5)], [2, 5, 4, 3, 5])
        self.assertEqual(movement_roll("sample", 0, 10000), (2675, 1))
