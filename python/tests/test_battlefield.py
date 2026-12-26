"""장애물은 직사각형 일부만 차단할 수 있지만 원점은 반드시 소유한다."""

from unittest import TestCase

from slime_engine.battlefield import PlacementIssue, explicit_blocked_cells, opposing_spawns, placement_issue, terrain_cells


class BattlefieldTests(TestCase):
    def test_explicit_obstacle_uses_linked_subset(self):
        obj = dict(role="obstacle", position=dict(column=1, row=0))
        footprint = {(1, 0), (2, 0)}
        blocked = {(1, 0), (3, 0)}
        for cells, expected in (
            ([[1, 0]], None),
            ([], PlacementIssue.INVALID_LINKS),
            ([[1, 0], [1, 0]], PlacementIssue.INVALID_LINKS),
            ([[2, 0]], PlacementIssue.INVALID_LINKS),
            ([[True, 0]], PlacementIssue.INVALID_LINKS),
            ([[1, 0], [3, 0]], PlacementIssue.OUTSIDE_FOOTPRINT),
            ([[1, 0], [2, 0]], PlacementIssue.NOT_BLOCKED),
        ):
            with self.subTest(cells=cells):
                result = placement_issue(dict(obj, blockedCells=cells), footprint, blocked, blocks_movement=False)
                self.assertIs(result, expected)

    def test_walkable_scenery_cannot_claim_or_cover_blocked_cells(self):
        footprint = {(0, 0)}
        self.assertIsNone(placement_issue({}, footprint, set(), blocks_movement=False))
        self.assertIs(placement_issue({}, footprint, footprint, blocks_movement=False), PlacementIssue.SCENERY_OVERLAP)
        self.assertIs(placement_issue({}, footprint, set(), blocks_movement=True), PlacementIssue.SCENERY_BLOCKS)
        self.assertIs(placement_issue(dict(blockedCells=[[0, 0]]), footprint, set(), blocks_movement=False),
                      PlacementIssue.SCENERY_BLOCKS)
        self.assertIs(placement_issue(dict(role="unknown"), footprint, set(), blocks_movement=False),
                      PlacementIssue.UNKNOWN_ROLE)

    def test_rotated_spawns_must_be_disjoint(self):
        self.assertTrue(opposing_spawns({(0, 0), (1, 0)}, {(3, 2), (2, 2)}, 4, 3))
        self.assertFalse(opposing_spawns({(0, 0)}, {(3, 0)}, 4, 3))
        self.assertFalse(opposing_spawns({(1, 1)}, {(1, 1)}, 3, 3))

    def test_terrain_iteration_preserves_resolved_tile_names_and_order(self):
        tiles = [["grass", "wall"], ["road", "water"]]
        self.assertEqual(list(terrain_cells(tiles)), [
            (0, 0, "grass"), (1, 0, "wall"), (0, 1, "road"), (1, 1, "water"),
        ])

    def test_explicit_terrain_does_not_infer_blocking_from_declared_links(self):
        blocked = explicit_blocked_cells(["brtxyk", "gReABC"], 6, 2)
        self.assertEqual(blocked, {(x, 0) for x in range(6)})
        obj = dict(position=dict(column=1, row=1), role="obstacle", blockedCells=[[1, 1]])
        self.assertIs(placement_issue(obj, {(1, 1)}, blocked, blocks_movement=True), PlacementIssue.NOT_BLOCKED)
        self.assertEqual(explicit_blocked_cells(["gg"], 2, 1), set())

    def test_explicit_terrain_rejects_invalid_codes_and_shape(self):
        for terrain in (None, [], ["gg"], [["g"]], ["w"], ["h"], ["q"], ["?"]):
            with self.subTest(terrain=terrain), self.assertRaises(ValueError):
                explicit_blocked_cells(terrain, 1, 1)
        with self.assertRaises(ValueError):
            explicit_blocked_cells(["g"], True, 1)
