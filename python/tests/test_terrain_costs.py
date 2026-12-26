from copy import deepcopy
from unittest import TestCase

from slime_engine.battlefield import MOVEMENT_TILES
from slime_engine.terrain_costs import battle_cost_surface, field_tile_at, read_terrain_costs


class TerrainCostsTests(TestCase):
    def setUp(self):
        blocked = {"wall", "boulder", "cactus", "water", "shallow-water", "deep-water"}
        self.rows = []
        for tile in sorted(set(MOVEMENT_TILES.values())):
            rule = None if tile in blocked else dict(baseCost=1, extraCost=1, extraChanceBasisPoints=500)
            self.rows.append(dict(tileId=tile, walkable=tile not in blocked, fp=deepcopy(rule), ap=rule))
        self.source = dict(version=4, rollTarget="destination_tile", rows=self.rows)

    def test_duplicate_missing_and_unknown_target_fail_before_use(self):
        with self.assertRaisesRegex(ValueError, "중복"):
            read_terrain_costs(dict(self.source, rows=self.rows + self.rows[:1]))
        with self.assertRaisesRegex(ValueError, "누락"):
            read_terrain_costs(dict(self.source, rows=self.rows[1:]))
        with self.assertRaisesRegex(ValueError, "누락"):
            read_terrain_costs(self.source, field_tiles=["missing"])
        with self.assertRaises(ValueError):
            read_terrain_costs(dict(self.source, rollTarget="origin"))

    def test_invalid_costs_and_blocking_do_not_poison_retry(self):
        grass = next(row for row in self.rows if row["tileId"] == "grass")
        for change in (dict(walkable=False), dict(fp=None), dict(ap=dict(grass["ap"], baseCost=2)),
                       dict(fp=dict(grass["fp"], extraCost=-1)), dict(ap=dict(grass["ap"], baseCost=True)),
                       dict(fp=dict(grass["fp"], extraChanceBasisPoints=10001))):
            rows = [dict(grass, **change) if row is grass else row for row in self.rows]
            with self.subTest(change=change), self.assertRaises(ValueError):
                read_terrain_costs(dict(self.source, rows=rows))
        costs = read_terrain_costs(self.source)
        self.assertIsNone(costs.fp["water"])
        self.assertEqual(list(costs.fp), [row["tileId"] for row in self.rows])
        costs.fp["grass"]["baseCost"] = 3
        self.assertEqual(grass["fp"]["baseCost"], 1)

    def test_blocked_tile_must_explicitly_omit_both_costs(self):
        water = next(row for row in self.rows if row["tileId"] == "water")
        water["fp"] = dict(baseCost=1, extraChanceBasisPoints=0, extraCost=0)
        with self.assertRaisesRegex(ValueError, "차단 타일"):
            read_terrain_costs(self.source)

    def test_bridge_and_battle_snapshot_isolation(self):
        left, right = dict(column=0, row=0), dict(column=2, row=0)
        raw = dict(terrain=["gwg", "www"], bridges=[dict(start=right, end=left, elevation=1)])
        codes = dict(g="grass", w="water")
        self.assertEqual(field_tile_at(raw, raw["terrain"], codes, left), "grass")
        self.assertEqual(field_tile_at(raw, raw["terrain"], codes, dict(column=1, row=0, label="deck")), "road")
        costs = read_terrain_costs(self.source)
        first = battle_cost_surface(raw, costs.version, costs.ap)
        second = battle_cost_surface(raw, costs.version, costs.ap)
        self.assertEqual(first["blocked"], [dict(column=x, row=1) for x in range(3)])
        self.assertEqual(set(first["apCosts"]), {"road", "grass", "water"})
        first["apCosts"]["road"]["baseCost"] = 9
        self.assertEqual(second["apCosts"]["road"]["baseCost"], 1)
        self.assertEqual(costs.ap["road"]["baseCost"], 1)


class TerrainPolicyTests(TestCase):
    def test_policy_can_override_legacy_blocking_and_palette(self):
        rule = dict(baseCost=1, extraCost=0, extraChanceBasisPoints=0)
        source = dict(version=1, rollTarget="destination_tile", rows=[
            dict(tileId="water", walkable=True, fp=rule, ap=rule),
        ])
        codes = {"Q": "water"}
        with self.assertRaises(ValueError):
            read_terrain_costs(source, battle_tiles=codes.values())
        costs = read_terrain_costs(source, battle_tiles=codes.values(), blocked_tiles=set())
        self.assertEqual(costs.blocked_tiles, set())
        raw = dict(terrain=["Q"])
        self.assertEqual(battle_cost_surface(raw, 1, costs.ap, codes=codes)["blocked"], [])
        source["rows"][0].update(walkable=False, fp=None, ap=None)
        costs = read_terrain_costs(source, battle_tiles=codes.values(), blocked_tiles=None)
        self.assertEqual(costs.blocked_tiles, {"water"})
        self.assertEqual(battle_cost_surface(raw, 1, costs.ap, codes=codes)["blocked"], [dict(column=0, row=0)])
        with self.assertRaises(ValueError):
            read_terrain_costs(source, battle_tiles=codes.values(), blocked_tiles=set())

    def test_ledger_policy_rejects_invalid_flags_and_costs(self):
        for flag, cost in [(0, None), (None, None), (False, {}), (True, None)]:
            source = dict(version=1, rollTarget="destination_tile", rows=[
                dict(tileId="tile", walkable=flag, fp=cost, ap=cost),
            ])
            with self.assertRaises(ValueError):
                read_terrain_costs(source, blocked_tiles=None, battle_tiles=())

    def test_deck_clears_only_ground_and_keeps_the_edge(self):
        from slime_engine.terrain import field_blocked_cells, permits_field_step

        start, end = dict(column=0, row=0), dict(column=2, row=0)
        terrain = dict(columns=3, rows=1, blocked=[[1, 0]], bridges=[dict(start=start, end=end, elevation=0)])
        args = terrain, ["gQg"], {"g": "grass", "Q": "river"}
        self.assertEqual(field_blocked_cells(*args, blocked_tiles={"river"}), set())
        self.assertEqual(field_blocked_cells(*args, blocked_tiles={"river"}, occupied={(1, 0)}), {(1, 0)})
        edge = frozenset({(0, 0), (1, 0)})
        self.assertFalse(permits_field_step(terrain, start, dict(column=1, row=0),
                                            walkable={(1, 0)}, blocked_edges={edge}))
        self.assertEqual(terrain["blocked"], [[1, 0]])
