"""호위 시 위협을 평가하고 보호 또는 저지에 필요한 첫 이동 칸을 선택한다."""

from collections.abc import Callable, Iterable, Iterator, Sequence

from .battle_routes import Path
from .billboard import POSITION
from .costs import BASIS_POINTS
from .geometry import COLUMN, ROW, grid_distance, within_range
from .targeting import guard_adjacent

AttackRange = tuple[int, int, dict | None]
Forecast = tuple[dict, Sequence[AttackRange]]
Approach = tuple[int, str, dict | None, dict]


def attacks_in_range(enemy: dict, options: Iterable[AttackRange], position: dict) -> Iterator[AttackRange]:
    """기본 공격(None)과 스킬의 최소·최대 사거리를 모두 포함한다."""
    distance = grid_distance(enemy[POSITION], position)
    for option in options:
        low, high, _ = option
        if within_range(distance, low, high):
            yield option


def threat_count(forecasts: Iterable[Forecast], position: dict) -> int:
    """적마다 한 번씩 제공된 공격 목록에서 해당 칸을 공격할 수 있는 적의 수를 센다."""
    return sum(any(attacks_in_range(enemy, options, position)) for enemy, options in forecasts)


def guard_step(
    routes: Iterable[tuple[int, dict, Path]], ward: dict, battlefield: dict, *,
    budget_ap: int, threats: Callable[[dict], int],
) -> dict | None:
    """최대 비용 오름차순 경로에서 예산 안에 보호 대상과 인접할 수 있는 첫 걸음을 고른다.

    이동 비용은 AP의 1만 배 단위다. 위협 수, 비용, 걸음 수, 행, 열, 첫 칸 순으로 비교한다.
    이동하지 않는 경로는 건너뛰며 가능한 경로가 없으면 None이다.
    """
    best = None
    for cost, destination, path in routes:
        if cost > budget_ap * BASIS_POINTS:
            break
        if not path or not guard_adjacent({POSITION: destination}, ward, battlefield):
            continue
        rank = (threats(destination), cost, len(path), destination[ROW], destination[COLUMN], path[0])
        if best is None or rank < best:
            best = rank
    if best is None:
        return None
    column, row = best[-1]
    return dict(column=column, row=row)


def interception_step(
    actor: dict, allies: Sequence[dict], enemies: Iterable[dict], *,
    formation_distance: int, movement: Callable[[dict], int], approach: Callable[[dict], Approach | None],
) -> dict | None:
    """대형 안의 적을 먼저 저지한다. 대형 밖의 적은 이동 범위 안에서 대형에 진입할 수 있을 때만 고려한다.

    선제 이동은 적과 가까워지면서 아군 대형을 지켜야 한다. 같은 우선순위에서는
    접근 비용과 대상 순위를 비교한다. 이동할 후보가 없으면 None이다.
    """
    if not allies:
        return None
    best_rank = None
    best_step = None
    for enemy in enemies:
        target = enemy[POSITION]
        distance = min(grid_distance(unit[POSITION], target) for unit in allies)
        early = distance > formation_distance
        if early and distance > formation_distance + movement(enemy):
            continue
        plan = approach(enemy)
        if not plan:
            continue
        cost, priority, step, _ = plan
        if not step:
            continue
        if early:
            if grid_distance(step, target) >= grid_distance(actor[POSITION], target):
                continue
            if all(grid_distance(step, unit[POSITION]) > formation_distance for unit in allies):
                continue
        rank = early, cost, priority
        if best_rank is None or rank < best_rank:
            best_rank, best_step = rank, step
    return best_step
