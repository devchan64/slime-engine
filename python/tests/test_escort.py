from fractions import Fraction
from unittest import TestCase

from slime_engine.escort import DamageCaps, guard_risks, threatened_allies
from slime_engine.escort import attacks_in_range, guard_step, interception_step, threat_count


def cell(x, y=0):
    return dict(column=x, row=y)


def unit(x):
    return dict(position=cell(x))


class EscortTests(TestCase):
    def test_each_enemy_counts_once_even_with_overlapping_ranges(self):
        attacks = [(1, 2, None), (2, 3, dict())]
        forecasts = [(unit(0), attacks), (unit(4), [(2, 2, None)]), (unit(1), [])]
        self.assertEqual(list(attacks_in_range(unit(0), attacks, cell(2))), attacks)
        self.assertEqual([threat_count(forecasts, cell(x)) for x in range(5)], [0, 1, 2, 1, 0])

    def test_guard_prefers_safe_route_within_budget_and_respects_height(self):
        field = dict(elevations=[[0, 0, 0], [0, 0, 2]])
        ward = dict(position=cell(1, 1))
        routes = [
            (0, cell(1, 0), ()),
            (10000, cell(2, 1), ((2, 1),)),
            (10000, cell(1), ((1, 0),)),
            (20000, cell(0, 1), ((0, 0), (0, 1))),
        ]
        def choose(budget):
            return guard_step(routes, ward, field, budget_ap=budget, threats=lambda pos: int(pos == cell(1)))

        self.assertIsNone(choose(0))
        self.assertEqual(choose(1), cell(1))
        self.assertEqual(choose(2), cell(0))

    def test_interception_preserves_formation_and_prioritizes_near_enemies(self):
        near, far = unit(2), unit(5)
        def choose(enemies, step, movement=3):
            def plan(enemy):
                return (2, "b", cell(0), near) if enemy is near else (1, "a", step, far)

            return interception_step(unit(1), [unit(0)], enemies, formation_distance=2,
                                     movement=lambda enemy: movement, approach=plan)

        self.assertEqual(choose([far, near], cell(2)), cell(0))
        self.assertEqual(choose([far], cell(2)), cell(2))
        self.assertIsNone(choose([far], cell(2), movement=2))
        self.assertIsNone(choose([far], cell(3)))
        self.assertIsNone(choose([far], cell(0)))


class GuardRiskTests(TestCase):
    def test_compare_each_enemy_before_summing(self):
        attacks = [DamageCaps(8, 3), DamageCaps(2, 6), DamageCaps(0, 4), DamageCaps(0)]
        risks = guard_risks(iter(attacks), 1001, False)
        self.assertEqual(risks.direct, (10, 0))
        self.assertEqual(risks.protecting, (18, 1))

    def test_zero_caps_do_not_add_random_hits(self):
        risks = guard_risks([DamageCaps(0), DamageCaps(0, 4)], 201, True)
        self.assertEqual(risks.direct, (0, 0))
        self.assertEqual(risks.protecting, (Fraction(5, 2), Fraction(1, 2)))
        self.assertEqual(guard_risks([], 100, True), ((0, 0), (0, 0)))

    def test_allies_are_ranked_once_by_health_threats_and_id(self):
        allies = [dict(unit(x), id=name) for x, name in enumerate("cdbaz")]
        allies.append(dict(id="protected", protectedById="guard"))
        inspected = []

        def threats(position):
            inspected.append(position)
            return [1, 1, 2, 2, 0][position["column"]]

        def ratio(ally):
            return Fraction(1, 4) if ally["id"] == "c" else Fraction(1, 2)

        result = threatened_allies(allies, threats=threats, health_ratio=ratio)
        self.assertEqual([entry.unit["id"] for entry in result], list("cabd"))
        self.assertEqual([entry.threats for entry in result], [1, 2, 2, 1])
        self.assertEqual(inspected, [cell(x) for x in range(5)])
