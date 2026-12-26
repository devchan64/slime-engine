from unittest import TestCase

from slime_engine.field_spawn import in_safe_zone, overlaps_safe_zone, roam_destination, spawn_candidates


def cell(x, y):
    return dict(column=x, row=y)


class FieldSpawnTests(TestCase):
    def setUp(self):
        self.board = dict(columns=5, rows=5)
        self.spawn = dict(startPoint=cell(2, 2), safeRadius=2)

    def test_safe_boundary_and_shifted_footprint(self):
        self.assertTrue(in_safe_zone(cell(3, 3), self.spawn))
        self.assertFalse(in_safe_zone(cell(4, 4), self.spawn))
        self.assertTrue(overlaps_safe_zone(cell(4, 4), "large", self.board, self.spawn))
        self.assertFalse(overlaps_safe_zone(cell(4, 4), "unknown", self.board, self.spawn))

    def test_candidates_keep_input_order_and_both_boundaries(self):
        placement = dict(center=cell(4, 4), radius=2)
        free = [(4, 4), (3, 4), (2, 4), (0, 0), (4, 3)]
        self.assertEqual(spawn_candidates(iter(free), placement, "small", self.board, self.spawn),
                         [(4, 4), (3, 4), (4, 3)])
        self.assertEqual(spawn_candidates(free, placement, "large", self.board, self.spawn), [])

    def test_roam_rotates_and_skips_occupied_blocked_and_outside_radius(self):
        movement = dict(turn=5, origin=cell(1, 2), radius=1)
        occupied = {(2, 1)}
        allowed = {(1, 2), (2, 1), (3, 2), (2, 3)}
        spawn = dict(startPoint=cell(4, 4), safeRadius=0)

        def choose():
            return roam_destination(cell(2, 2), movement, "medium", self.board, spawn,
                                    allowed=allowed, occupied=occupied,
                                    can_step=lambda start, end: end != cell(2, 3))

        self.assertEqual(choose(), cell(1, 2))
        self.assertEqual(movement["turn"], 5)
        self.assertEqual(occupied, {(2, 1)})
        allowed.remove((1, 2))
        self.assertIsNone(choose())
        movement.update(origin=cell(2, 2))
        self.assertEqual(choose(), cell(3, 2))
        spawn.update(startPoint=cell(3, 2))
        self.assertIsNone(choose())
