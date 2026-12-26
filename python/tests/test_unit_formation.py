from copy import deepcopy
from unittest import TestCase

from slime_engine.spawn import plan_formation, spawn_positions
from slime_engine.units import battle_unit_cells, footprint, size_rank


class UnitFormationTests(TestCase):
    def test_size_override_and_legacy_display(self):
        board = dict(columns=3, rows=2)
        end = dict(column=2, row=1)
        self.assertEqual(footprint(dict(appearance="giant"), end, board), {(1, 0), (2, 0), (1, 1), (2, 1)})
        for rank, size in enumerate(("small", "medium", "large", "huge")):
            unit = dict(appearance="giant", sizeClass=size)
            self.assertEqual(size_rank(unit), rank)
            self.assertEqual(len(footprint(unit, end, board)), 1 if rank < 2 else 4)
        with self.assertRaises(KeyError):
            footprint(dict(sizeClass="unknown"), end, board)
        self.assertEqual(battle_unit_cells(dict(sizeClass=["unknown"]), end, board), {(2, 1)})

    def test_larger_unit_has_priority_without_mutating_input(self):
        raw = dict(allySpawns=[[0, 0], [2, 0]], enemySpawns=[[0, 1]])
        board = dict(columns=3, rows=2, blocked=[], **spawn_positions(raw))
        first, second = board["allySpawns"]
        hero = dict(side="ally", position=first)
        giant = dict(side="enemy", position=first, appearance="giant")
        before = deepcopy((board, hero, giant))
        self.assertEqual(plan_formation(board, [hero, giant]), [(giant, first), (hero, second)])
        self.assertEqual((board, hero, giant), before)
        board["blocked"].append(second)
        self.assertIsNone(plan_formation(board, [hero, giant]))

    def test_invalid_anchor_is_skipped_and_narrow_board_cannot_fit_giant(self):
        start = dict(column=0, row=1)
        board = dict(columns=1, rows=2, blocked=[], guestSpawns=[start])
        unit = dict(side="guest", position=dict(column=-1, row=1))
        self.assertEqual(plan_formation(board, [unit]), [(unit, start)])
        self.assertIsNone(plan_formation(board, [dict(unit, sizeClass="huge")]))
        self.assertEqual(plan_formation(board, []), [])
