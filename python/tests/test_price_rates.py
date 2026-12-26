"""견적 배율과 집계 비율에서 정수 정밀도와 반올림 시점을 확인한다."""

from unittest import TestCase

from slime_engine.costs import relative_rates, scale_amount_up


class PriceRateTests(TestCase):
    def test_ceiling_preserves_exact_multiples_and_large_remainders(self):
        for amount, expected in [(0, 0), (4, 3), (5, 4), (10**30 + 1, 75 * 10**28 + 1)]:
            self.assertEqual(scale_amount_up(amount, numerator=3, denominator=4), expected)

    def test_invalid_denominator(self):
        for denominator in (0, -1):
            with self.assertRaises(ValueError):
                scale_amount_up(1, numerator=1, denominator=denominator)

    def test_empty_and_zero_totals(self):
        for counts in ({}, dict(a=0, b=0)):
            self.assertEqual(relative_rates(counts, base=5, minimum=1, maximum=9),
                             dict.fromkeys(counts, 5))

    def test_half_up_then_clamp_without_changing_counts(self):
        counts = dict(a=1, b=3)
        self.assertEqual(relative_rates(counts, base=5, minimum=1, maximum=9), dict(a=3, b=8))
        self.assertEqual(relative_rates(counts, base=5, minimum=4, maximum=7), dict(a=4, b=7))
        self.assertEqual(counts, dict(a=1, b=3))
