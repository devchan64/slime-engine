"""호위 시 위협을 평가하고 보호 또는 저지에 필요한 첫 이동 칸을 선택한다."""

from collections.abc import Callable, Iterable, Iterator, Sequence
from fractions import Fraction
from typing import NamedTuple

from .battle_routes import Path
from .billboard import POSITION
from .combat import Risk, damage_risk
from .costs import BASIS_POINTS
from .geometry import COLUMN, ROW, grid_distance, within_range
from .health import battle_health
from .targeting import PROTECTED_BY_ID, UNIT_ID, guard_adjacent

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


class GuardRoute(NamedTuple):
    destination: dict
    path: Path
    threats: int
    cost: int


def _guard_order(route: GuardRoute) -> tuple:
    return route.threats, route.cost, len(route.path)


def guard_step(
    routes: Iterable[tuple[int, dict, Path]], ward: dict, battlefield: dict, *,
    budget_ap: int, threats: Callable[[dict], int],
    order: Callable[[GuardRoute], tuple] = _guard_order,
) -> dict | None:
    """최대 비용 오름차순 경로에서 예산 안에 보호 대상과 인접할 수 있는 첫 걸음을 고른다.

    이동 비용은 AP의 1만 배 단위다. order의 기본값은 위협 수·비용·걸음 수 순이다.
    비교 결과가 같은 후보는 도착 행·열과 첫 칸 순으로 결정한다.
    이동하지 않는 경로는 건너뛰며 가능한 경로가 없으면 None이다.
    """
    best = None
    for cost, destination, path in routes:
        if cost > budget_ap * BASIS_POINTS:
            break
        if not path or not guard_adjacent({POSITION: destination}, ward, battlefield):
            continue
        route = GuardRoute(destination, path, threats(destination), cost)
        rank = (order(route), destination[ROW], destination[COLUMN], path[0])
        if best is None or rank < best:
            best = rank
    if best is None:
        return None
    column, row = best[-1]
    return dict(column=column, row=row)


class Interception(NamedTuple):
    enemy: dict
    early: bool
    cost: int
    priority: str
    step: dict


def _interception_order(candidate: Interception) -> tuple:
    return candidate.early, candidate.cost, candidate.priority


def interception_step(
    actor: dict, allies: Sequence[dict], enemies: Iterable[dict], *,
    formation_distance: int, movement: Callable[[dict], int], approach: Callable[[dict], Approach | None],
    can_enter: Callable[[dict, int], bool] | None = None,
    order: Callable[[Interception], tuple] = _interception_order,
) -> dict | None:
    """대형 밖의 적은 이동 상한으로 대형에 닿을 때만 can_enter(적, 상한)로 추가 검사한다.

    선제 이동은 적과 가까워지면서 아군 대형을 지켜야 한다. order는 기본적으로
    대형 안의 적, 낮은 접근 비용, 대상 순위 순으로 비교한다. 후보가 없으면 None이다.
    """
    if not allies:
        return None
    best_rank = None
    best_step = None
    for enemy in enemies:
        target = enemy[POSITION]
        distance = min(grid_distance(unit[POSITION], target) for unit in allies)
        early = distance > formation_distance
        if early:
            limit = movement(enemy)
            if distance > formation_distance + limit:
                continue
            if can_enter is not None and not can_enter(enemy, limit):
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
        rank = order(Interception(enemy, early, cost, priority, step))
        if best_rank is None or rank < best_rank:
            best_rank, best_step = rank, step
    return best_step


class DamageCaps(NamedTuple):
    direct: int
    intercepted: int = 0


class GuardRisks(NamedTuple):
    direct: Risk
    protecting: Risk


def guard_risks(
    attacks: Iterable[DamageCaps], hp_hundredths: int, randomized: bool,
) -> GuardRisks:
    """적마다 한 번의 공격을 가정해 호위자의 보호 전후 기대 피해와 전투 불능 확률을 구한다.

    한 적이 직접 공격과 보호 대상 공격을 모두 할 수 있으면 큰 상한 하나만 사용한다.
    상한은 정수 피해이며 0은 공격 불가다. 체력은 0.01 HP 단위다.
    """
    direct_caps = []
    protecting_caps = []
    for attack in attacks:
        if attack.direct:
            direct_caps.append(attack.direct)
        maximum = max(attack.direct, attack.intercepted)
        if maximum:
            protecting_caps.append(maximum)

    hp = battle_health(hp_hundredths).displayed
    direct = damage_risk(direct_caps, hp, randomized)
    if direct_caps == protecting_caps:
        return GuardRisks(direct, direct)
    return GuardRisks(direct, damage_risk(protecting_caps, hp, randomized))


class ThreatenedAlly(NamedTuple):
    unit: dict
    health_ratio: Fraction
    threats: int


def _default_priority(entry: ThreatenedAlly) -> tuple:
    return entry.health_ratio, -entry.threats


def threatened_allies(
    allies: Iterable[dict], *, threats: Callable[[dict], int], health_ratio: Callable[[dict], Fraction],
    priority: Callable[[ThreatenedAlly], tuple] = _default_priority,
) -> list[ThreatenedAlly]:
    """이미 보호받는 아군과 위협이 없는 아군을 제외하고 호출자의 우선순위가 같으면 ID로 정렬한다."""
    candidates = []
    for ally in allies:
        if ally.get(PROTECTED_BY_ID):
            continue
        count = threats(ally[POSITION])
        if count:
            candidates.append(ThreatenedAlly(ally, health_ratio(ally), count))
    return sorted(candidates, key=lambda entry: (priority(entry), entry.unit[UNIT_ID]))
