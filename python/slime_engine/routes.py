"""직사각 격자에서 한 출발점의 최단 경로를 여러 번 조회한다."""

from collections import deque
from heapq import heappop, heappush

from .facing import DOWN, FACING_VECTORS, LEFT, RIGHT, UP
from .geometry import BLOCKED, COLUMN, COLUMNS, ROW, ROWS, grid_distance, point, within_range

NEIGHBORS = tuple(FACING_VECTORS[key] for key in (UP, LEFT, RIGHT, DOWN))


def make_route_finder(start, surface, *, max_steps=None, can_step=None):
    """도달 불가 시 None, 출발점과 같으면 빈 목록을 반환한다. 출발 칸은 경로에서 제외한다."""
    columns, rows = surface[COLUMNS], surface[ROWS]
    if max_steps is not None and (type(max_steps) is not int or max_steps < 0):
        raise ValueError("최대 이동 횟수는 음수가 아닌 정수여야 합니다.")

    def key(point):
        column, row = point[COLUMN], point[ROW]
        if type(column) is not int or type(row) is not int:
            raise ValueError("격자 좌표는 정수여야 합니다.")
        return column, row

    blocked = {key(point) for point in surface.get(BLOCKED, [])}

    def walkable(cell):
        return 0 <= cell[0] < columns and 0 <= cell[1] < rows and cell not in blocked

    start_key = key(start)
    if not walkable(start_key):
        raise ValueError("출발점은 통행 가능한 칸이어야 합니다.")
    queue = deque([(start_key, 0)])
    parents = {start_key: None}

    def route_to(goal):
        goal_key = key(goal)
        if not walkable(goal_key):
            return None
        while goal_key not in parents and queue:
            current, steps = queue.popleft()
            if max_steps is not None and steps >= max_steps:
                continue
            # 한 칸의 이웃을 모두 등록해야 다음 목적지 조회 순서가 경로에 영향을 주지 않는다.
            for dc, dr in NEIGHBORS:
                target = current[0] + dc, current[1] + dr
                if target in parents or not walkable(target):
                    continue
                if can_step is not None and not can_step(
                    dict(column=current[0], row=current[1]), dict(column=target[0], row=target[1])
                ):
                    continue
                parents[target] = current
                queue.append((target, steps + 1))
        if goal_key not in parents:
            return None
        route = []
        cursor = goal_key
        while cursor != start_key:
            route.append(dict(column=cursor[0], row=cursor[1]))
            cursor = parents[cursor]
        route.reverse()
        return route

    return route_to


def weighted_routes(start: dict, step_cost, *, limit=None, budget_cost=None, advance_spent=None, step_surcharge=None):
    """누적 비용·걸음 수·행·열·경로 순으로 후보를 반환한다.

    step_cost는 통행 불가면 None, 가능하면 음수가 아닌 정수 비용을 준다.
    호출자가 유한한 맵 경계를 검사한다. 더 짧은 경로는 비싸더라도 남은
    예산이 다르므로 다시 방문한다. 출발 칸은 빈 경로로 한 번 반환한다.
    advance_spent(사용량, 목적지)는 새 누적 사용량 또는 진입 불가 시 None을 준다.
    step_surcharge는 지금까지의 걸음 수로 계산한 비감소 추가 예산과 가중 비용을 반환한다.
    사용량이 더 작은 경로가 이후에도 불리해지지 않는 단조 규칙만 허용한다.
    """
    if advance_spent is not None and budget_cost is not None:
        raise ValueError("예산 계산 방식은 하나만 지정하세요.")
    x, y = point(start)
    # budget_cost를 주면 걸음 수 대신 별도 예산을 쓰되 동점 순서는 유지한다.
    queue = [(0, 0, y, x, (), 0)]
    least_spent = {}
    while queue:
        total, steps, y, x, path, spent = heappop(queue)
        # 누진 구간에선 같은 칸에 더 적은 걸음으로 도착한 후보도 이후 요금이 다르다.
        key = (x, y)
        if step_surcharge is None:
            if least_spent.get(key, spent + 1) <= spent:
                continue
            least_spent[key] = spent
        else:
            arrivals = least_spent.setdefault(key, [])
            if any(n <= steps and used <= spent for n, used in arrivals):
                continue
            arrivals.append((steps, spent))
        position = dict(column=x, row=y)
        yield total, position, path
        if limit is not None and spent >= limit:
            continue
        for dx, dy in NEIGHBORS:
            col, row = x + dx, y + dy
            destination = dict(column=col, row=row)
            cost = step_cost(position, destination)
            if cost is None:
                continue
            if advance_spent is not None:
                next_spent = advance_spent(spent, destination)
                if next_spent is None:
                    continue
            else:
                next_spent = spent + (budget_cost(destination) if budget_cost else 1)
            if step_surcharge is not None:
                extra_budget, extra_cost = step_surcharge(steps)
                next_spent += extra_budget
                cost += extra_cost
            if limit is None or next_spent <= limit:
                heappush(queue, (total + cost, steps + 1, row, col, path + ((col, row),), next_spent))


def visible_region(origin: tuple[int, int], radius: int, neighbors, opaque) -> set[tuple[int, int]]:
    """인접 경로를 따라 시야를 확장한다. 차폐 칸 자체는 보이지만 통과하지 않는다."""
    visible = {origin}
    frontier = {origin}
    for _ in range(radius):
        adjacent = {cell for current in frontier for cell in neighbors(current)}
        frontier = {cell for cell in adjacent - visible if not opaque(cell)}
        visible.update(adjacent)
        if not frontier:
            break
    return visible


def first_arrivals(routes):
    """비용순 경로에서 출발점을 빼고 목적지별 첫 경로만 노출한다.

    비싸지만 걸음 수가 적은 후속 후보는 다른 목적지 탐색에 필요하므로
    weighted_routes 내부 탐색은 그대로 진행한다.
    """
    seen = set()
    for total, destination, path in routes:
        key = point(destination)
        if path and key not in seen:
            seen.add(key)
            yield total, destination, path


def path_cells(path: tuple[tuple[int, int], ...]) -> list[dict]:
    """탐색용 좌표 쌍을 이동 순서대로 독립적인 셀 사본으로 바꾼다."""
    return [dict(column=x, row=y) for x, y in path]


def best_approach(routes, targets, ranges, *, position, priority):
    """비용순 후보 중 대상과의 거리가 허용 구간에 드는 첫 접근 방법을 고른다.

    ranges에는 고정 거리 구간 목록 또는 경로를 받아 가능한 구간을 반환하는 함수를 준다.
    같은 비용에서는 priority가 작은 대상을 우선하고 순위까지 같으면 탐색 순서를
    유지한다. 이동이 필요 없으면 첫 칸만 None이고 접근할 수 없으면 결과가 None이다.
    """
    best = None
    for total, origin, path in routes:
        if best is not None and total > best[0]:
            break
        available = tuple(ranges(path)) if callable(ranges) else ranges
        if not available:
            continue
        for target in targets:
            steps = grid_distance(origin, position(target))
            if not any(within_range(steps, low, high) for low, high in available):
                continue
            rank = priority(target)
            if best is None or rank < best[1]:
                first = dict(column=path[0][0], row=path[0][1]) if path else None
                best = total, rank, first, target
    return best
