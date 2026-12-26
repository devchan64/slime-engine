"""회복 정산은 마지막 1분 미만의 시간과 부분 초를 보존한다."""

from unittest import TestCase

from slime_engine.recovery import recovery_window


class RecoveryWindowTests(TestCase):
    def test_early_or_reversed_time_does_not_move_start(self):
        for now in (0, 100, 159.99):
            self.assertEqual(recovery_window(100, now), (0, 100))
        self.assertEqual(recovery_window(100, 200, deadline=0), (0, 100))

    def test_cutoff_includes_exact_minute(self):
        self.assertEqual(recovery_window(10, 200, deadline=129.99), (1, 70))
        self.assertEqual(recovery_window(10, 200, deadline=130), (2, 130))
        self.assertEqual(recovery_window(10, 70, deadline=130), (1, 70))

    def test_retries_keep_fractional_start_and_unspent_seconds(self):
        first = recovery_window(0.25, 119)
        self.assertEqual(first, (1, 60.25))
        self.assertEqual(recovery_window(first.settled_at, 119), (0, 60.25))
        self.assertEqual(recovery_window(first.settled_at, 120.25), (1, 120.25))
