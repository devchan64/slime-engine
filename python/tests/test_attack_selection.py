from fractions import Fraction
from unittest import TestCase

from slime_engine.targeting import (
    AttackOption, SkillTarget, preferred_attack, preferred_recovery, preferred_skill_target, preferred_target,
)


class AttackSelectionTests(TestCase):
    def test_damage_equal_to_exact_health_is_not_excess(self):
        strong = AttackOption(5, 3, "a", "strong")
        weak = AttackOption(4, 4, "b", "weak")
        self.assertIs(preferred_attack([weak, strong], 500), strong)
        self.assertIs(preferred_attack([strong, weak], 499), weak)
        self.assertIs(preferred_attack([weak, strong], 399), strong)

    def test_all_excess_ignores_damage_then_breaks_ties_by_id(self):
        costly = AttackOption(2, 4, "a", "costly")
        larger = AttackOption(9, 2, "c", "larger")
        cheaper = AttackOption(3, 2, "b", "cheaper")
        self.assertIs(preferred_attack(iter([costly, larger, cheaper]), 150), cheaper)

    def test_equal_damage_uses_cost_then_id_and_never_compares_actions(self):
        first = AttackOption(2, 1, "a", "attack")
        same = AttackOption(2, 1, "a", ("skill", {}, {}))
        others = [AttackOption(2, 2, "a", "costly"), AttackOption(2, 1, "b", "later")]
        self.assertIs(preferred_attack([*others, first, same], 300), first)
        self.assertIsNone(preferred_attack([], 300))

    def test_skill_priority_precedes_distance_then_id(self):
        near = SkillTarget(dict(id="x"), 1, Fraction(1, 2))
        far = SkillTarget(dict(id="a"), 3, Fraction(49, 100))
        self.assertIs(preferred_skill_target([near, far]), far.unit)
        tied = SkillTarget(dict(id="a"), 1, near.priority)
        self.assertIs(preferred_skill_target([near, tied]), tied.unit)
        self.assertIs(preferred_skill_target([SkillTarget(far.unit, 3), SkillTarget(near.unit, 1)]), near.unit)
        self.assertIsNone(preferred_skill_target([]))

    def test_target_order_can_prefer_distance_over_attack_range(self):
        actor = dict(position=dict(column=0, row=0), range=[2, 3])
        near = dict(position=dict(column=1, row=0))
        far = dict(position=dict(column=2, row=0))
        targets = [far, near]
        selected = preferred_target(actor, targets, order=lambda unit, in_range, steps: (steps,))
        self.assertIs(selected, near)
        self.assertIs(preferred_target(actor, targets), far)
        with self.assertRaises(ValueError):
            preferred_target(actor, [], order=lambda *args: ())

    def test_attack_order_receives_excess_at_exact_health_boundary(self):
        exact = AttackOption(4, 1, "a", "exact")
        larger = AttackOption(5, 3, "b", "larger")
        options = [exact, larger]
        for hp, expected in [(400, larger), (399, exact), (500, exact)]:
            selected = preferred_attack(iter(options), hp, order=lambda option, excess: (not excess,))
            self.assertIs(selected, expected)

    def test_recovery_order_reads_actual_amount_once_without_requiring_cost_or_id(self):
        first = ("a", {}, {})
        second = ("b", {}, {})
        amounts = iter([7, 2])
        selected = preferred_recovery(
            [first, second], restored=lambda skill, target: next(amounts),
            order=lambda choice, amount: (amount,),
        )
        self.assertIs(selected, second)
        self.assertEqual(list(amounts), [])

    def test_skill_order_can_ignore_priority_and_id(self):
        near = SkillTarget(dict(id="a"), 1, 0)
        far = SkillTarget(dict(id="b"), 3, 1)
        same = SkillTarget(dict(id="c"), 3, 0)
        selected = preferred_skill_target([near, far, same], order=lambda candidate: (-candidate.steps,))
        self.assertIs(selected, far.unit)
