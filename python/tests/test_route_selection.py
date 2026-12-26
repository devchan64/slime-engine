"""경로 비용 동률과 걸음 수 한도의 상호작용을 확인한다."""

from operator import itemgetter
from unittest import TestCase

from slime_engine.geometry import point
from slime_engine.routes import best_approach, first_arrivals, path_cells, weighted_routes


def cell(x, y=0):
    return dict(column=x, row=y)


class RouteSelectionTests(TestCase):
    def test_more_expensive_shortcut_still_reaches_later_destination(self):
        edges = {
            ((0, 0), (1, 0)): 5, ((0, 0), (0, 1)): 1, ((0, 1), (1, 1)): 1,
            ((1, 1), (1, 0)): 1, ((1, 0), (2, 0)): 1,
        }

        def cost(start, end):
            return edges.get((point(start), point(end)))

        results = list(first_arrivals(weighted_routes(cell(0), cost, limit=3)))
        self.assertEqual([total for total, _, _ in results], [1, 2, 3, 6])
        self.assertEqual(path_cells(results[-1][2]), [cell(1), cell(2)])

    def test_rank_breaks_cost_tie_and_keeps_first_matching_path(self):
        targets = [(cell(3), 1), (cell(0, 3), 2)]
        routes = [(1, cell(0, 1), ((0, 1),)), (1, cell(1), ((1, 0),)), (2, cell(2), ((1, 0), (2, 0)))]
        result = best_approach(routes, targets, [(1, 2)], position=itemgetter(0), priority=itemgetter(1))
        self.assertEqual(result, (1, 1, cell(1), targets[0]))

    def test_already_in_range_and_unreachable_are_distinct(self):
        def plan(distance):
            return best_approach([(0, cell(0), ())], [cell(distance)], [(1, 1)],
                                 position=lambda target: target, priority=lambda target: 0)

        self.assertEqual(plan(1), (0, 0, None, cell(1)))
        self.assertIsNone(plan(2))
