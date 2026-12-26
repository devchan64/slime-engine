"""능력치 단위 변환과 장비 중량 경계."""

from unittest import TestCase

from slime_engine.costs import attribute_limit, maximum_ap


class AttributeLimitTests(TestCase):
    def test_multiply_before_flooring(self):
        for units, expected in [(119, 10), (120, 11), (-1, 4)]:
            self.assertEqual(attribute_limit(units, base=5, gain_per_point=5, units_per_point=100), expected)

    def test_attribute_and_weight_round_independently(self):
        for units, grams, expected in [(29, 499, 4), (30, 499, 5), (30, 500, 4), (30, 4000, 0)]:
            result = maximum_ap(units, base_ap=2, units_per_point=10, weight_grams=grams, grams_per_ap=500)
            self.assertEqual(result, expected)

    def test_invalid_conversion_units(self):
        for invalid in (0, -1):
            with self.assertRaises(ValueError):
                attribute_limit(10, base=1, gain_per_point=2, units_per_point=invalid)
            with self.assertRaises(ValueError):
                maximum_ap(10, base_ap=2, units_per_point=10, weight_grams=0, grams_per_ap=invalid)
