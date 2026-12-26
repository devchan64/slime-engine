from unittest import TestCase

from slime_engine.field_encounter import (
    count_band, nearest_aggressor, scouting_chance, scouting_range, within_field_range,
)


def cell(x, y=0):
    return dict(column=x, row=y)


class EncounterTests(TestCase):
    def test_inclusive_range_and_same_cell(self):
        self.assertTrue(within_field_range(cell(1), cell(1), 0))
        self.assertTrue(within_field_range(cell(1), cell(3, 1), 3))
        self.assertFalse(within_field_range(cell(1), cell(3, 2), 3))

    def test_individual_radius_precedes_distance_then_id(self):
        close = dict(id="z", position=cell(1))
        first = dict(id="b", position=cell(2))
        second = dict(id="a", position=cell(1, 1))
        candidates = [(close, 0), (first, 2), (second, 3)]
        self.assertIs(nearest_aggressor(cell(0), iter(candidates)), second)
        self.assertIs(nearest_aggressor(cell(0), [*candidates, (close, 1)]), close)
        self.assertIsNone(nearest_aggressor(cell(0), [(close, 0)]))
        self.assertIsNone(nearest_aggressor(cell(0), []))

    def test_longest_unlocked_range_is_independent_of_order(self):
        ranges = [dict(minimumLevel=3, tiles=5), dict(minimumLevel=1, tiles=2)]
        self.assertEqual(scouting_range(3, ranges), 5)
        self.assertEqual(scouting_range(2, ranges), 2)
        with self.assertRaises(ValueError):
            scouting_range(0, ranges)

    def test_repeat_bonus_cannot_turn_into_a_penalty(self):
        odds = dict(basePercent=30, levelBonusPercent=10, distancePenaltyPercent=5,
                    repeatBonusPercent=8, repeatDistancePenaltyPercent=3, maximumPercent=90)
        self.assertEqual(scouting_chance(1, 2, 2, odds), 34)
        self.assertEqual(scouting_chance(1, 3, 100, odds), 25)
        self.assertEqual(scouting_chance(1, 10, 1, odds), 0)
        self.assertEqual(scouting_chance(1, 0, 10, odds), 90)

    def test_count_band_is_inclusive_and_open_at_top(self):
        self.assertEqual(count_band(2, [1, 2, 5]), (2, 4))
        self.assertEqual(count_band(4, [1, 2, 5]), (2, 4))
        self.assertEqual(count_band(5, [1, 2, 5]), (5, None))
        with self.assertRaises(ValueError):
            count_band(0, [1])
