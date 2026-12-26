import unittest

from slime_engine.field import field_blocked_edges, object_obstacles, tower_cells, tower_start
from slime_engine.terrain import permits_field_step, reachable_cells


class FieldTests(unittest.TestCase):
    def test_tower_occupies_origin_and_selects_first_available_neighbor(self):
        tower = dict(kind="ward-tower", position=dict(column=1, row=1), billboardBlocksMovement=False)
        self.assertEqual(tower_cells([tower]), {(1, 1)})
        priority = [(1, 2), (2, 1), (1, 0), (0, 1)]
        cells = set(priority)
        for expected in priority:
            self.assertEqual(tower_start((1, 1), cells), expected)
            cells.remove(expected)
        self.assertIsNone(tower_start((1, 1), {(1, 1), (0, 0)}))

    def test_shared_size_blocks_both_directions_but_allows_detour(self):
        obj = dict(textureKey="wall", position=dict(column=0, row=0), billboardBlocksMovement=True)
        attrs = dict(groundFootprintColumns=3, groundFootprintRows=2, billboardBlocksMovement=False)
        properties = {"wall": attrs}
        self.assertEqual(list(object_obstacles(obj, properties)), [])
        edges = field_blocked_edges([obj], properties)
        self.assertEqual(edges, field_blocked_edges([obj | attrs]))
        sides = {(0, 0), (0, 1), (2, 0), (2, 1)}
        for start in [(1, 0), (1, 1)]:
            self.assertEqual(reachable_cells(start, 3, 2, sides, blocked_edges=edges), {start})
            self.assertEqual(len(reachable_cells(start, 3, 2, set(), blocked_edges=edges)), 6)

    def test_field_versions_and_invalid_grid(self):
        start, end = dict(column=0, row=0), dict(column=1, row=0)
        terrain = dict(columns=2, rows=1, elevations=[[0, 1]])

        def allowed():
            return permits_field_step(terrain, start, end, walkable={(1, 0)})

        self.assertFalse(allowed())
        terrain["ramps"] = [dict(start=end, end=dict(start, extra=True))]
        self.assertTrue(allowed())
        terrain.update(terrainMovementVersion=2, ramps=[])
        self.assertTrue(allowed())
        terrain.update(terrainMovementVersion=99)
        self.assertFalse(allowed())
        terrain.update(elevations=[[0]])
        with self.assertRaises(IndexError):
            allowed()

    def test_bridge_crossing_matches_reachability_with_position_metadata(self):
        left, right = dict(column=0, row=0), dict(column=2, row=0)
        bridge = dict(start=left, end=right, elevation=2)
        terrain = dict(columns=3, rows=2, elevations=[[2, 0, 2], [0, 0, 0]],
                       bridges=[bridge], terrainMovementVersion=2)
        middle = dict(column=1, row=0, label="deck")
        side = dict(column=1, row=1)
        cells = {(0, 0), (1, 0), (2, 0), (1, 1)}
        self.assertTrue(permits_field_step(terrain, left, middle, walkable=cells))
        self.assertFalse(permits_field_step(terrain, side, middle, walkable=cells))
        self.assertFalse(permits_field_step(terrain, middle, side, walkable=cells))
        barrier = {frozenset([(0, 0), (1, 0)])}
        self.assertFalse(permits_field_step(terrain, middle, left, walkable=cells, blocked_edges=barrier))
        reached = reachable_cells((1, 0), 3, 2, {(0, 1), (2, 1)}, blocked_edges=barrier,
                                  bridges=[bridge], elevations=terrain["elevations"])
        self.assertEqual(reached, {(1, 0), (2, 0)})
