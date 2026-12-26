"""장애물은 직사각형 일부만 차단할 수 있지만 원점은 반드시 소유한다."""

from unittest import TestCase

from slime_engine.battlefield import (
    explicit_movement_grid, movement_surface, permits_battle_step,
    ObstacleCoverage, PlacementIssue, explicit_blocked_cells, explicit_grid, opposing_spawns, placement_issue, terrain_cells,
    validate_explicit_field, validate_ground_overrides, validate_obstacle_links, validate_spawns,
)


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


class ExplicitFieldTests(TestCase):
    def setUp(self):
        self.field = dict(
            columns=4, rows=3, terrain=["ggbg", "gggg", "gggg"], obstacleLayout="explicit",
            allySpawns=[[0, 0], [1, 0], [0, 1], [1, 1]],
            enemySpawns=[[3, 2], [2, 2], [3, 1], [2, 1]],
        )

    def test_explicit_grid_normalizes_independent_height_rows(self):
        data = dict(self.field, elevations=["0123"] * 3)
        columns, rows, blocked, heights = explicit_movement_grid(data)
        self.assertEqual((columns, rows, blocked), explicit_grid(data))
        heights[0][0] = 9
        self.assertEqual(heights[1], [0, 1, 2, 3])
        self.assertEqual(data["elevations"][0], "0123")
        with self.assertRaises(ValueError):
            explicit_movement_grid(dict(data, elevations=["0"]))

    def test_layout_checks_follow_dimensions_and_precede_codes(self):
        self.assertEqual(explicit_grid(self.field), (4, 3, {(2, 0)}))
        with self.assertRaisesRegex(ValueError, "크기 불일치"):
            explicit_grid(dict(self.field, terrain=[], obstacleLayout="automatic"))
        for change in (dict(bridges=[{}]), dict(obstacleLayout="automatic")):
            with self.assertRaisesRegex(ValueError, "명시적 장애물"):
                explicit_grid(dict(self.field, **change, terrain=["????"] * 3))

    def test_validation_preserves_draw_order(self):
        from copy import deepcopy

        original = deepcopy(self.field)
        validate_spawns(self.field, *explicit_grid(self.field))
        self.assertEqual(self.field, original)

    def test_invalid_candidates_fail_before_sampling(self):
        allies = self.field["allySpawns"]
        for change, message in (
            (dict(enemySpawns=None), "enemySpawns"),
            (dict(allySpawns=allies[:3]), "allySpawns"),
            (dict(allySpawns=[[False, 0], *allies[1:]]), "allySpawns"),
            (dict(allySpawns=[[4, 0], *allies[1:]]), "allySpawns"),
            (dict(allySpawns=allies + allies), "중복"),
            (dict(enemySpawns=allies), "대칭"),
            (dict(terrain=["bggg", "gggg", "gggg"]), "차단 칸"),
        ):
            data = self.field | change
            with self.subTest(change=change), self.assertRaisesRegex(ValueError, message):
                validate_spawns(data, *explicit_grid(data))

    def test_ground_texture_catalog_is_optional_and_empty_catalog_is_strict(self):
        item = dict(position=dict(column=2, row=1), textureKey="soil")
        field = dict(groundOverrides=[item])
        validate_ground_overrides({}, 3, 2)
        validate_ground_overrides(field, 3, 2)
        validate_ground_overrides(field, 3, 2, allowed_textures={"soil"})
        with self.assertRaisesRegex(ValueError, "허용되지 않은"):
            validate_ground_overrides(field, 3, 2, allowed_textures=set())

    def test_invalid_ground_precedes_missing_spawn(self):
        field = dict(columns=3, rows=2, terrain=["ggg", "ggg"], obstacleLayout="explicit")
        item = dict(position=dict(column=2, row=1), textureKey="soil")
        for overrides in (
            None, {}, [None], [item, item], [dict(item, extra=True)], [dict(item, textureKey=[])],
            [dict(item, textureKey="")], [dict(item, position={})], [dict(item, position=dict(column=True, row=0))],
            [dict(item, position=dict(column=3, row=0))], [dict(item, position=dict(column=0, row=-1))],
        ):
            with self.subTest(overrides=overrides), self.assertRaisesRegex(ValueError, "지면 외형"):
                validate_explicit_field(dict(field, groundOverrides=overrides))
        with self.assertRaisesRegex(ValueError, "스폰 후보"):
            validate_explicit_field(dict(field, groundOverrides=[item]))

    def test_coverage_keeps_new_cells_after_overlap_for_preview(self):
        coverage = ObstacleCoverage()
        self.assertEqual(coverage.add({(0, 0)}), set())
        self.assertEqual(coverage.add({(0, 0), (1, 0)}), {(0, 0)})
        self.assertEqual(coverage.missing({(0, 0), (1, 0), (2, 0)}), {(2, 0)})

    def test_obstacle_links_without_display_catalog(self):
        rock = dict(role="obstacle", position=dict(column=0, row=0), blockedCells=[[0, 0]])
        blocked = {(0, 0)}
        for objects in (
            None, {}, [None], [], [rock, rock], [dict(rock, role="other")], [dict(rock, role="scenery")],
            [dict(rock, position=None)], [dict(rock, position=dict(column=False, row=0))],
            [dict(rock, blockedCells=[[0, 0], [1, 0]])], [dict(rock, blockedCells=[[0, 0], [0, 0]])],
        ):
            with self.subTest(objects=objects), self.assertRaises(ValueError):
                validate_obstacle_links(dict(objects=objects), blocked)
        validate_obstacle_links(dict(objects=[rock, dict(role="scenery")]), blocked)
        validate_obstacle_links({}, set())


class TerrainCodeTests(TestCase):
    def test_editor_and_cost_names_stay_distinct(self):
        from slime_engine.battlefield import EXPLICIT_TERRAIN_CODES, MOVEMENT_TILES, PALETTE_OVERRIDES

        self.assertEqual(EXPLICIT_TERRAIN_CODES, frozenset("gdfprtabvlmucesyxkRABCDEFGHIJK"))
        self.assertEqual(dict(PALETTE_OVERRIDES), dict(r="rock", t="thicket", y="tree-base",
                                                       e="reed-bed", R="dry-soil-branches"))
        self.assertEqual([MOVEMENT_TILES[c] for c in "rtyeRwhq"], [
            "boulder", "wall", "wall", "reed-bed", "dry-soil-branches", "water", "shallow-water", "deep-water",
        ])


class BattleMovementTests(TestCase):
    def test_deck_is_walkable_only_along_bridge(self):
        left, right = dict(column=0, row=0), dict(column=2, row=0)
        middle, side = dict(column=1, row=0), dict(column=1, row=1)
        source = dict(terrain=["gwg", "ggg"], elevations=["103", "222"],
                      bridges=[dict(start=right, end=left, elevation=2)])
        board = dict(movement_surface(source), columns=3, rows=2)
        self.assertEqual(board["tiles"][0], ["grass", "road", "grass"])
        self.assertEqual(board["elevations"][0], [1, 2, 3])
        self.assertEqual(source["elevations"][0], "103")
        self.assertTrue(permits_battle_step(board, left, middle))
        self.assertFalse(permits_battle_step(board, side, middle))
        self.assertFalse(permits_battle_step(board, middle, side))
        self.assertFalse(permits_battle_step(board, dict(column=-1, row=0), left))
        board["terrainMovementVersion"] = 1
        self.assertFalse(permits_battle_step(board, left, middle))

    def test_invalid_dimensions_and_negative_bridge_rejected_before_indexing(self):
        with self.assertRaises(ValueError):
            movement_surface(dict(terrain=["gg", "g"]))
        bridge = dict(start=dict(column=-2, row=0), end=dict(column=0, row=0), elevation=2)
        with self.assertRaisesRegex(ValueError, "범위"):
            movement_surface(dict(terrain=["gg"], bridges=[bridge]))
