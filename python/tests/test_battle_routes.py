from copy import deepcopy
from unittest import TestCase

from slime_engine.battle_routes import advance_unit, battle_routes, cost_at, forecast_route, occupied_cells
from slime_engine.routes import first_arrivals


class BattleRoutesTests(TestCase):
    def setUp(self):
        self.board = dict(columns=4, rows=2, elevations=[[0] * 4 for _ in range(2)])
        self.actor = dict(position=dict(column=0, row=0))

    def test_footprint_blocks_both_walk_and_push_before_cost_lookup(self):
        self.actor.update(sizeClass="large")
        obstacle = dict(column=3, row=1)
        blocked = occupied_cells(self.board, [obstacle], [])
        end = dict(column=1, row=0)
        self.assertEqual(advance_unit(self.board, self.actor, (1, 0), 3, blocked), end)
        routes = list(first_arrivals(battle_routes(self.board, self.actor, blocked)))
        self.assertEqual(routes[0], (10000, end, ((1, 0),)))
        self.assertTrue(all(pos["column"] < 2 for _, pos, _ in routes))
        self.assertEqual(self.actor["position"], dict(column=0, row=0))

    def test_unit_occupancy_and_cliffs_leave_no_exit(self):
        other = dict(position=dict(column=3, row=1), sizeClass="huge")
        blocked = occupied_cells(self.board, [dict(column=0, row=1)], [other])
        self.assertEqual(blocked, {(0, 1), (2, 0), (2, 1), (3, 0), (3, 1)})
        self.board["elevations"][0][1] = 2
        self.assertEqual(list(first_arrivals(battle_routes(self.board, self.actor, blocked))), [])
        self.assertEqual(advance_unit(self.board, self.actor, (1, 0), 2, blocked), self.actor["position"])

    def test_destination_cost_changes_conservative_route_without_mutation(self):
        cheap = dict(baseCost=1, extraCost=0, extraChanceBasisPoints=0)
        risky = dict(baseCost=1, extraCost=3, extraChanceBasisPoints=5000)
        self.board.update(tiles=["abaa", "aaaa"], apCosts=dict(a=cheap, b=risky))
        original = deepcopy(self.board)

        def arrival(conservative):
            routes = battle_routes(self.board, self.actor, set(), limit=4, conservative=conservative)
            return next((total, path) for total, pos, path in routes if pos == dict(column=2, row=0))

        total, path = arrival(False)
        self.assertEqual((total, path), (35000, ((1, 0), (2, 0))))
        self.assertEqual(forecast_route(self.board, path), (2, 5, 35000))
        self.assertEqual(cost_at(self.board, dict(column=1, row=0)), risky)
        self.assertEqual(arrival(True), (40000, ((0, 1), (1, 1), (2, 1), (2, 0))))
        self.assertEqual(self.board, original)
