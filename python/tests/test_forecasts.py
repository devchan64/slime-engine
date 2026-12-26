"""추첨 계약과 정확한 기대값을 계산식과 독립적으로 검증한다."""

from fractions import Fraction
from itertools import product
from unittest import TestCase
from unittest.mock import Mock

from slime_engine.combat import damage_risk
from slime_engine.costs import BASIS_POINTS, forecast_path, roll_extra_cost, scale_amount


class ForecastTests(TestCase):
    def test_knockout_matches_enumeration(self):
        for caps in ([], [1], [2, 3, 4], [5, 5]):
            outcomes = [sum(values) for values in product(*(range(1, cap + 1) for cap in caps))]
            for hp in range(1, sum(caps) + 2):
                expected = Fraction(sum(outcomes), len(outcomes))
                knockout = Fraction(sum(value >= hp for value in outcomes), len(outcomes))
                self.assertEqual(damage_risk(caps, hp, True), (expected, knockout))
                self.assertEqual(damage_risk(caps, hp, False), (sum(caps), int(sum(caps) >= hp)))

    def test_path_uses_scaled_integer_until_projection(self):
        rules = [dict(baseCost=1, extraCost=3, extraChanceBasisPoints=p) for p in (0, 1, 10000)]
        self.assertEqual(forecast_path(iter(rules)), (6, 9, 60003))
        self.assertEqual(forecast_path([]), (0, 0, 0))
        self.assertEqual(scale_amount(199, 5000), 99)

    def test_only_zero_probability_skips_draw(self):
        draw = Mock(side_effect=[9999, 4999, 5000])
        for chance, expected in [(0, (None, 0)), (10000, (9999, 2)), (5000, (4999, 2)), (5000, (5000, 0))]:
            rule = dict(extraCost=2, extraChanceBasisPoints=chance)
            self.assertEqual(roll_extra_cost(rule, draw), expected)
        self.assertEqual(draw.call_count, 3)

    def test_path_bounds_and_expectation_match_all_possible_draws(self):
        for chance in (0, 1, 3333, 9999, 10000):
            with self.subTest(chance=chance):
                rule = dict(baseCost=2, extraCost=3 if chance else 0, extraChanceBasisPoints=chance)
                fixed = dict(baseCost=1, extraCost=0, extraChanceBasisPoints=0)
                forecast = forecast_path([fixed, rule])
                totals = []
                for roll in range(BASIS_POINTS):
                    _, extra = roll_extra_cost(rule, lambda: roll)
                    totals.append(3 + extra)
                self.assertEqual(forecast.minimum, min(totals))
                self.assertEqual(forecast.maximum, max(totals))
                self.assertEqual(forecast.weighted, sum(totals))
