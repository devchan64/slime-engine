from unittest import TestCase
from unittest.mock import Mock

from slime_engine.battle_routes import battle_step_charge, forecast_route
from slime_engine.costs import charge_step, recover_action_points, recovered_ap


class StepChargeTests(TestCase):
    def test_recovery_rate_and_carry_are_independent(self):
        for carry, expected in [(True, 1), (False, 3)]:
            result = recover_action_points(-2, 7, 1, recovery_basis_points=6000, carry_over=carry)
            self.assertEqual(result, expected)
        self.assertEqual(recover_action_points(-2, 7, 1, recovery_basis_points=0, carry_over=True), -2)
        self.assertEqual(recover_action_points(4, 7, 0, recovery_basis_points=10000, carry_over=True), 7)
        for invalid in (-1, 10001, 0.5, True):
            with self.assertRaises(ValueError):
                recover_action_points(0, 7, 0, recovery_basis_points=invalid, carry_over=True)
        with self.assertRaises(ValueError):
            recover_action_points(0, 7, 0, recovery_basis_points=5000, carry_over=1)

    def test_no_draw_below_base_and_no_clamp_after_extra(self):
        rule = dict(baseCost=2, extraCost=3, extraChanceBasisPoints=10000)
        draw = Mock(return_value=9999)
        self.assertIsNone(charge_step(1, rule, draw))
        draw.assert_not_called()
        self.assertEqual(charge_step(2, rule, draw), (5, -3, 9999, 3))
        draw.assert_called_once_with()

    def test_legacy_and_exhausted_turns_do_not_read_destination_cost(self):
        pos = dict(column=0, row=0)
        draw = Mock()
        self.assertIsNone(battle_step_charge({}, pos, 0, draw=draw))
        self.assertEqual(battle_step_charge({}, pos, 1, draw=None), (1, 0, None, 0))
        draw.assert_not_called()

    def test_preview_extremes_and_charge_agree_at_probability_boundary(self):
        rule = dict(baseCost=1, extraCost=2, extraChanceBasisPoints=2500)
        board = dict(tiles=["g"], apCosts=dict(g=rule))
        forecast = forecast_route(board, ((0, 0),))
        for roll, cost in [(2499, forecast.maximum), (2500, forecast.minimum)]:
            draw = Mock(return_value=roll)
            result = battle_step_charge(board, dict(column=0, row=0), 1, draw=draw)
            self.assertEqual(result.cost, cost)
            self.assertEqual(result.balance_after, 1 - cost)
            draw.assert_called_once_with()
        rule["extraChanceBasisPoints"] = 0
        self.assertEqual(charge_step(1, rule, self.fail), (1, 0, None, 0))

    def test_debt_recovery_penalty_and_legacy_policy(self):
        self.assertEqual(recovered_ap(-2, 5, 1, policy=2), -1)
        self.assertEqual(recovered_ap(-2, 5, 9, policy=2), -2)
        self.assertEqual(recovered_ap(4, 5, 0, policy=2), 5)
        for policy in (None, 1, 99):
            self.assertEqual(recovered_ap(-2, 5, 1, policy=policy), 4)
            self.assertEqual(recovered_ap(4, 5, 6, policy=policy), 0)
