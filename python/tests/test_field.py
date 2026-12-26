import unittest

from slime_engine.field import field_blocked_edges, object_obstacles, tower_cells, tower_start
from slime_engine.terrain import reachable_cells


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
