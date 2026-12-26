"""생산 배치의 분수 품질과 슬롯별 기여도."""

from fractions import Fraction
from unittest import TestCase

from slime_engine.production import MaterialScore, QualitySlot, production_quality


class ProductionTests(TestCase):
    def test_quantity_applies_only_within_each_slot(self):
        first = QualitySlot(2, [MaterialScore(3, 1), MaterialScore(1, 3)])
        second = QualitySlot(1, [MaterialScore(10, Fraction(7, 4))])
        self.assertEqual(production_quality([first, second]), Fraction(19, 12))
        self.assertEqual(production_quality(iter([second, first])), Fraction(19, 12))

    def test_zero_weight_does_not_change_the_average(self):
        ignored = QualitySlot(0, [MaterialScore(5, 3)])
        self.assertIsNone(production_quality([]))
        self.assertIsNone(production_quality([ignored]))
        self.assertEqual(production_quality([ignored, QualitySlot(1, [MaterialScore(1, 1)])]), 1)

    def test_empty_slot_cannot_produce_a_score(self):
        with self.assertRaises(ValueError):
            production_quality([QualitySlot(1, [])])
