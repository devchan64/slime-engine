from unittest import TestCase

from slime_engine import battle_actions as actions
from slime_engine.combat import resolve_hit_damage


class BattleActionsTests(TestCase):
    def test_line(self):
        origin = dict(column=0, row=0)
        target = dict(column=2, row=0)
        def allows(end, occupied=(), blocked=None):
            return actions.clear_line(origin, end, 2, occupied=set(occupied),
                                      permits_step=lambda start, cell: cell != blocked)
        self.assertTrue(allows(target, [(2, 0)]))
        self.assertFalse(allows(target, [(1, 0)]))
        self.assertFalse(allows(target, blocked=target))
        self.assertFalse(allows(dict(column=1, row=1)))
        self.assertFalse(allows(dict(column=1, row=0)))

    def test_pair_and_reactions(self):
        origin = dict(column=1, row=1)
        east, south, west, north = actions.adjacent_cells(origin)
        self.assertTrue(actions.perpendicular_pair(origin, east, north))
        self.assertFalse(actions.perpendicular_pair(origin, north, south))
        self.assertFalse(actions.perpendicular_pair(origin, origin, east))
        self.assertTrue(actions.reacts_to_attack('a', 'a', origin, west))
        self.assertFalse(actions.reacts_to_attack('a', 'b', origin, west))
        self.assertTrue(actions.reacts_to_entry(east, east, hostile=True))
        self.assertFalse(actions.reacts_to_entry(east, east, hostile=False))

    def test_power_and_mitigation(self):
        self.assertEqual(actions.action_power(3000, 40, 50, 4500), 4500)
        with self.assertRaises(ValueError):
            actions.action_power(3000, -1, 50)
        def hit(rate, guarding=False):
            return resolve_hit_damage(21, 2, guarding, minimum_damage=1, guard_divisor=2,
                                      guard_reduction_basis_points=rate)
        self.assertEqual(hit(3000), 13)
        self.assertEqual(hit(10000), 1)
        self.assertEqual(hit(None, True), 9)
        with self.assertRaises(ValueError):
            hit(5000, True)
