from unittest import TestCase

from slime_engine.battle_routes import battle_routes, battle_step_charge
from slime_engine.costs import GrowthCurve, cumulative_growth_cost, growth_cost
from slime_engine.escort import threatened_allies
from slime_engine.field_encounter import exploration_range
from slime_engine.terrain_costs import read_terrain_costs


class PolicyInputTests(TestCase):
    def test_curve_applies_to_each_step_and_total(self):
        for curve in GrowthCurve:
            costs = [growth_cost(i, divisor=3, curve=curve) for i in range(30)]
            self.assertEqual(sum(costs), cumulative_growth_cost(30, divisor=3, curve=curve))
        self.assertEqual(growth_cost(8, divisor=3, curve=GrowthCurve.LINEAR), 9)
        with self.assertRaises(ValueError):
            cumulative_growth_cost(0, divisor=3, curve=None)

    def test_range_uses_level_zero_and_cap(self):
        policy = dict(baseRange=2, rangePerLevel=3, maximumRange=7)
        self.assertEqual([exploration_range(i, policy) for i in range(3)], [2, 5, 7])
        with self.assertRaises(ValueError):
            exploration_range(1, dict(policy, rangePerLevel=True))

    def test_priority_keeps_stable_id_tie_break(self):
        allies = [dict(id=i, position=count) for i, count in [(3, 4), (1, 1), (2, 4)]]
        ordered = threatened_allies(allies, threats=int, health_ratio=lambda unit: unit["id"],
                                   priority=lambda entry: (-entry.threats,))
        self.assertEqual([entry.unit["id"] for entry in ordered], [2, 3, 1])

    def test_variable_base_excludes_expensive_step_without_drawing(self):
        rule = dict(baseCost=3, extraCost=1, extraChanceBasisPoints=5000)
        row = dict(tileId="hill", walkable=True, fp=rule, ap=rule)
        data = dict(version=1, rollTarget="destination_tile", rows=[row])
        table = read_terrain_costs(data, battle_tiles=["hill"], required_base_ap=None)
        board = dict(columns=3, rows=1, elevations=[[0]*3], tiles=[["hill"]*3], apCosts=table.ap)
        actor = dict(position=dict(column=0, row=0))
        dest = dict(column=1, row=0)
        self.assertIsNone(battle_step_charge(board, dest, 2, draw=self.fail))
        self.assertEqual(len(list(battle_routes(board, actor, set(), first_step_ap=2))), 1)
        self.assertEqual(len(list(battle_routes(board, actor, set(), base_ap_budget=5))), 2)
        self.assertEqual(len(list(battle_routes(board, actor, set(), limit=2))), 3)
        rule.update(baseCost=0)
        with self.assertRaises(ValueError):
            read_terrain_costs(data, battle_tiles=["hill"], required_base_ap=None)
