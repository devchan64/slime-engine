from unittest import TestCase

from slime_engine.costs import cumulative_growth_cost, growth_cost
from slime_engine.field_encounter import exploration_chance, exploration_range, risk_grade


class GrowthRiskTests(TestCase):
    def test_cumulative_matches_individual_rounding_across_periods(self):
        for divisor in (1, 2, 3, 4, 7, 15, 101):
            total = 0
            for steps in range(500):
                self.assertEqual(cumulative_growth_cost(steps, divisor=divisor), total)
                total += growth_cost(steps, divisor=divisor)
        self.assertEqual(cumulative_growth_cost(-1, divisor=4), 0)

    def test_invalid_counts_and_divisors(self):
        for count in (True, -1, 0.5):
            with self.assertRaises(ValueError):
                growth_cost(count, divisor=4)
        for calculate in (growth_cost, cumulative_growth_cost):
            with self.assertRaises(ValueError):
                calculate(1, divisor=0)

    def test_exploration_limits_apply_independently(self):
        policy = dict(maximumRange=3, baseSuccessPercent=40, levelSuccessBonus=15, maximumSuccessPercent=80)
        self.assertEqual([exploration_range(n, policy) for n in (1, 2, 3)], [2, 3, 3])
        self.assertEqual([exploration_chance(n, policy) for n in (1, 3, 4)], [40, 70, 80])

    def test_grade_threshold_and_empty_teams(self):
        def grade(allies, enemies):
            return risk_grade(allies, enemies, denominator=100, boundaries=[75, 125],
                              grades=["low", "even"], highest="high", unknown="unknown")

        self.assertEqual(grade(4, 2), "low")
        self.assertEqual(grade(4, 3), "even")
        self.assertEqual(grade(4, 5), "high")
        self.assertEqual(grade(0, 5), "high")
        self.assertEqual(grade(0, 0), "unknown")
