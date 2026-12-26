from unittest import TestCase

from slime_engine.health import battle_health, damage_loss, effective_recovery, exact_health, health_ratio


class HealthTests(TestCase):
    def test_display_rounds_up_and_round_trips(self):
        for value in range(1001):
            displayed, offset = battle_health(value)
            self.assertEqual(displayed, -(-value // 100))
            self.assertIn(offset, range(100))
            self.assertEqual(exact_health(displayed, offset), value)

    def test_old_integer_and_depleted_health(self):
        self.assertEqual(exact_health(5), 500)
        self.assertEqual(exact_health(0, 99), 0)
        self.assertEqual(battle_health(1), (1, 99))

    def test_overkill_is_excluded_before_drain(self):
        self.assertEqual(damage_loss(140, 1), 100)
        self.assertEqual(damage_loss(140, 3), 140)
        self.assertEqual(damage_loss(0, 1), 0)

    def test_recovery_stops_at_maximum(self):
        self.assertEqual(effective_recovery(950, 10, 19), 19)
        self.assertEqual(effective_recovery(950, 10, 75), 50)
        self.assertEqual(effective_recovery(1000, 10, 1), 0)

    def test_half_health_includes_exact_boundary_without_rounding(self):
        self.assertLess(health_ratio(449, 9), 0.5)
        self.assertEqual(health_ratio(450, 9), 0.5)
        self.assertGreater(health_ratio(451, 9), 0.5)
        with self.assertRaises(ZeroDivisionError):
            health_ratio(1, 0)
