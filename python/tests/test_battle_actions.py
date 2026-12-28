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

    def test_reaction_rest_and_blocker_priority(self):
        state = {}
        actions.reserve_reaction(state, 'watch', 7, recovery_field='rest', rest_turns=1)
        self.assertEqual(state, {'watch': 7, 'rest': 2})
        actions.expire_reactions(state, ('watch',), ('rest',))
        self.assertEqual(state, {'rest': 1})
        self.assertEqual(actions.action_blocker(0, 3, recovery=state['rest']), 'recovery')
        actions.expire_reactions(state, ('watch',), ('rest',))
        self.assertFalse(state)
        self.assertEqual(actions.action_blocker(1, 3, eligible=False), 'requirements')
        self.assertEqual(actions.action_blocker(1, 3), 'ap')
        self.assertEqual(actions.action_blocker(3, 3, has_target=False), 'target')
        self.assertIsNone(actions.action_blocker(3, 3))
        self.assertEqual(actions.spend_ap(4, 4), 0)
        for cost in (-1, 5):
            with self.assertRaises(ValueError):
                actions.spend_ap(4, cost)

    def test_hit_order_and_effects(self):
        events = []
        def hit(target, extra):
            actions.action_effects(followup=extra, damage=1, finish=lambda: events.append('finish'),
                                   on_hit=lambda: events.append(target))
            return target
        self.assertEqual(actions.resolve_hits(1, (0, 2), alive=bool, hit=hit), 1)
        self.assertEqual(events, ['finish', 1, 2])
        actions.action_effects(followup=True, damage=0, finish=lambda: self.fail(), on_hit=lambda: self.fail())

    def test_scores_cap_followup(self):
        primary = actions.hit_value(2, 4, True, knockout_value=1)
        self.assertEqual(primary, 2.5)
        self.assertEqual(actions.attack_value(primary, primary_hp=3, secondary=primary,
                                             split_penalty=1, follow_up=primary), 4.5)
