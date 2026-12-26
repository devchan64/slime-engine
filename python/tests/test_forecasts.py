"""추첨 계약과 정확한 기대값을 계산식과 독립적으로 검증한다."""

from fractions import Fraction
from itertools import product
from unittest import TestCase
from unittest.mock import Mock

from slime_engine.combat import damage_risk
from slime_engine.costs import forecast_path, roll_extra_cost, scale_amount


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
