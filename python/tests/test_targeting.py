from operator import itemgetter
from unittest import TestCase

from slime_engine.costs import FollowUp, follow_up_availability
from slime_engine.geometry import cells_in_range, point
from slime_engine.targeting import in_attack_range, preferred_target, skill_range


class TargetingTests(TestCase):
    def test_range_agrees_with_preview_including_extra_position_fields(self):
        origin = dict(column=1, row=1)
        board = dict(columns=5, rows=3)
        bounds = skill_range(dict(minimumRange=2, maximumRange=3))
        actor = dict(position=origin, range=bounds)
        cells = set(map(point, cells_in_range(origin, board, *bounds)))
        for x in range(5):
            for y in range(3):
                target = dict(position=dict(column=x, row=y, label="target"))
                self.assertEqual(in_attack_range(actor, origin, target), (x, y) in cells)

    def test_target_priority_with_dead_zone_and_no_reachable_enemy(self):
        actor = dict(position=dict(column=0, row=0), range=[2, 3])
        close = dict(id="close", position=dict(column=1, row=0))
        east = dict(id="b", position=dict(column=2, row=0))
        south = dict(id="a", position=dict(column=0, row=2))
        far = dict(id="far", position=dict(column=4, row=0))
        targets = [close, east, south, far]
        self.assertIs(preferred_target(actor, targets), east)
        self.assertIs(preferred_target(actor, targets, priority=itemgetter("id")), south)
        self.assertIs(preferred_target(actor, [close, far]), close)

    def test_follow_up_includes_exact_cost_at_both_thresholds(self):
        for balance, expected in [(6, FollowUp.GUARANTEED), (5, FollowUp.CONDITIONAL),
                                  (4, FollowUp.CONDITIONAL), (3, FollowUp.UNAVAILABLE)]:
            self.assertIs(follow_up_availability(balance, 1, 3, 3), expected)
        self.assertIs(follow_up_availability(4, 1, 1, 3), FollowUp.GUARANTEED)
