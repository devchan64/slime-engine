from fractions import Fraction
from unittest import TestCase

from slime_engine.targeting import AttackOption, SkillTarget, preferred_attack, preferred_skill_target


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
