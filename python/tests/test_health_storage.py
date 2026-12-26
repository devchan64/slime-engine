"""저장용 내림과 전투용 올림이 실제 체력 판정을 바꾸지 않는다."""

from unittest import TestCase

from slime_engine.health import HealthState, battle_health, stored_health


class HealthStorageTests(TestCase):
    def test_display_rounding_does_not_fill_health(self):
        self.assertEqual(battle_health(199).displayed, 2)
        self.assertFalse(HealthState(199, 2).full)
        self.assertTrue(HealthState(200, 2).full)
        self.assertTrue(HealthState(201, 2).full)
        self.assertTrue(HealthState(0, 2).depleted)
        self.assertFalse(HealthState(1, 2).depleted)

    def test_storage_caps_before_splitting(self):
        for current in range(302):
            stored = stored_health(current, 2)
            self.assertEqual((stored.whole, stored.remainder), divmod(min(current, 200), 100))

    def test_invalid_storage_units(self):
        for current, maximum in [(-1, 2), (False, 2), (1.0, 2), (1, 0), (1, True), (1, 2.0)]:
            with self.assertRaises(ValueError):
                stored_health(current, maximum)
