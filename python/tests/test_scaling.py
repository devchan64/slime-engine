"""원본 정밀도를 유지한 비율 계산의 경계값."""

from unittest import TestCase

from slime_engine.costs import scale_amount, scale_amount_nearest


class ScalingTests(TestCase):
    def test_fraction_survives_until_final_conversion(self):
        self.assertEqual(scale_amount(1398, 15000), 2097)
        self.assertEqual(scale_amount(1398, 15000, units_per_point=100), 20)
        for units in (0, -1):
            with self.assertRaises(ValueError):
                scale_amount(1398, 15000, units_per_point=units)

    def test_nearest_uses_larger_integer_at_ties(self):
        for rate, expected in [(14999, 1), (15000, 2), (15001, 2), (-15000, -1), (-15001, -2)]:
            self.assertEqual(scale_amount_nearest(1, rate), expected)
        self.assertEqual(scale_amount_nearest(2**60 + 1, 5000), 2**59 + 1)
