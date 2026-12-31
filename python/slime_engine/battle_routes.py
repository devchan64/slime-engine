"""전투 경로와 강제 이동이 공유하는 점유 판정 및 목적지 행동력 비용."""

from collections.abc import Callable, Iterable, Iterator, Set

from .battlefield import TILES, permits_battle_step
from .billboard import POSITION
from .costs import BASE_COST, BATTLE_STEP_AP, BASIS_POINTS, CostForecast, StepCharge, charge_step, forecast_path, forecast_step
from .geometry import point
from .routes import weighted_routes
from .terrain import advance_straight
from .units import footprint

AP_COSTS = "apCosts"
Cell = tuple[int, int]
Path = tuple[Cell, ...]


def occupied_cells(board: dict, obstacles: Iterable[dict], units: Iterable[dict]) -> set[Cell]:
    """호출자가 선별한 유닛의 전체 점유 칸과 지형 장애물을 합친다."""
    cells = {point(position) for position in obstacles}
    for unit in units:
        cells.update(footprint(unit, unit[POSITION], board))
    return cells


def permits_unit_step(board: dict, unit: dict, start: dict, end: dict, blocked: Set[Cell]) -> bool:
    """이동 유닛을 제외한 점유 집합을 받는다. 비용은 검사하지 않는다."""
    return permits_battle_step(board, start, end) and not footprint(unit, end, board) & blocked


def advance_unit(
    board: dict, unit: dict, direction: Cell, steps: int, blocked: Set[Cell],
) -> dict:
    """강제 이동 중 막힌 칸 앞에서 멈춘다. 유닛의 현재 위치는 변경하지 않는다."""
    def can_enter(start: dict, end: dict) -> bool:
        return permits_unit_step(board, unit, start, end, blocked)

    return advance_straight(unit[POSITION], direction, steps, board, can_enter)


def _tile_rule(board: dict, cell: Cell) -> dict:
    x, y = cell
    return board[AP_COSTS][board[TILES][y][x]]


def cost_at(board: dict, pos: dict) -> dict:
    """통행이 확인된 목적지의 저장 비용 규칙을 읽는다."""
    return _tile_rule(board, point(pos))


MOVEMENT_POLICY = "movementApPolicy"
PROGRESSIVE = 1
MOVED_STEPS = "movedSteps"
# 구간의 시작 전까지 이미 이동한 칸 수, 다음 한 칸의 추가 AP
SURCHARGES = ((8, 4), (6, 2), (4, 1))


def movement_surcharge(board: dict, moved: int) -> int:
    """기존 전장은 정책이 없으므로 고정 지형 비용만 사용한다."""
    if board.get(MOVEMENT_POLICY) != PROGRESSIVE:
        return 0
    return next((extra for threshold, extra in SURCHARGES if moved >= threshold), 0)


def step_rule(board: dict, cell: Cell, moved: int) -> dict:
    rule = _tile_rule(board, cell)
    extra = movement_surcharge(board, moved)
    return {**rule, BASE_COST: rule[BASE_COST] + extra} if extra else rule


def battle_step_charge(
    board: dict, pos: dict, balance: int, *, draw: Callable[[], int] | None, moved: int = 0,
) -> StepCharge | None:
    """추첨 상태가 없는 이전 전투는 draw=None으로 고정 비용을 적용한다. 잔액이 없으면 칸을 읽지 않는다."""
    if balance < BATTLE_STEP_AP:
        return None
    if draw is None:
        return StepCharge(BATTLE_STEP_AP, balance - BATTLE_STEP_AP, None, 0)
    return charge_step(balance, step_rule(board, point(pos), moved), draw)


def forecast_route(board: dict, path: Path, *, moved: int = 0) -> CostForecast:
    """출발점을 뺀 경로의 최소·최대·기대 비용을 난수 추첨 없이 합산한다."""
    return forecast_path(step_rule(board, cell, index) for index, cell in enumerate(path, moved))


def reachable_steps(board: dict, path: Path, balance: int, *, moved: int = 0) -> int:
    """추첨 없이 가장 멀리 갈 수 있는 걸음 수를 구한다. 마지막 칸의 추가 비용은 빚이 될 수 있다."""
    for index, cell in enumerate(path):
        rule = step_rule(board, cell, moved + index)
        if balance < rule[BASE_COST]:
            return index
        balance -= forecast_step(rule).minimum
    return len(path)


def _validate_route_limits(
    *, limit: int | None, base_ap_budget: int | None, first_step_ap: int | None, future_step_ap: int | None,
) -> None:
    if limit is not None and base_ap_budget is not None:
        raise ValueError("걸음 수와 기본 AP 예산 중 하나만 지정하세요.")

    if future_step_ap is not None:
        if type(future_step_ap) is not int or future_step_ap < 0 or type(first_step_ap) is not int:
            raise ValueError("장기 탐색에는 현재 AP와 0 이상의 정수인 이후 진입 한도가 필요합니다.")
        if limit is not None or base_ap_budget is not None:
            raise ValueError("장기 탐색과 단일 이동 한도는 함께 지정할 수 없습니다.")


def battle_routes(
    board: dict, actor: dict, blocked: Set[Cell], *, limit: int | None = None, conservative: bool = False,
    base_ap_budget: int | None = None, first_step_ap: int | None = None, future_step_ap: int | None = None,
) -> Iterator[tuple[int, dict, Path]]:
    """첫 순회에서 한도를 검증하고 출발 칸부터 비용순으로 반환한다.

    걸음 수, 기본 AP 합계, 여러 턴의 진입 한도 중 하나를 사용한다.
    첫걸음 한도는 단독으로도 적용된다. 비용표가 없는 전투는 한 칸당 1 AP다.
    """
    _validate_route_limits(
        limit=limit, base_ap_budget=base_ap_budget, first_step_ap=first_step_ap, future_step_ap=future_step_ap,
    )

    moved = actor.get(MOVED_STEPS, 0)
    progressive = board.get(MOVEMENT_POLICY) == PROGRESSIVE and AP_COSTS in board

    def surcharge(steps: int) -> tuple[int, int]:
        extra = movement_surcharge(board, moved + steps)
        return extra, extra * BASIS_POINTS

    def required_entry_ap(destination: dict) -> int:
        """진입 가능 여부는 추가 비용 추첨 전의 기본 AP로 판단한다."""
        if AP_COSTS not in board:
            return BATTLE_STEP_AP
        return cost_at(board, destination)[BASE_COST]

    def step_cost(origin: dict, destination: dict) -> int | None:
        if not permits_unit_step(board, actor, origin, destination, blocked):
            return None
        if first_step_ap is not None and point(origin) == point(actor[POSITION]):
            # 장기 접근은 이번에 실행할 첫걸음만 현재 누진 구간으로 검사한다.
            if required_entry_ap(destination) + movement_surcharge(board, moved) > first_step_ap:
                return None
        if AP_COSTS not in board:
            return BATTLE_STEP_AP * BASIS_POINTS
        forecast = forecast_step(cost_at(board, destination))
        return forecast.maximum * BASIS_POINTS if conservative else forecast.weighted

    if base_ap_budget is not None:
        yield from weighted_routes(
            actor[POSITION], step_cost, limit=base_ap_budget, budget_cost=required_entry_ap,
            step_surcharge=surcharge if progressive else None,
        )
        return
    if future_step_ap is None:
        yield from weighted_routes(actor[POSITION], step_cost, limit=limit)
        return

    def advance_spent(spent: int, destination: dict) -> int | None:
        # 이후 턴에 다시 확보할 수 있는 금액보다 비싼 칸은 초기 잔액으로만 통과할 수 있다.
        if required_entry_ap(destination) > max(first_step_ap - spent, future_step_ap):
            return None
        minimum = forecast_step(cost_at(board, destination)).minimum if AP_COSTS in board else BATTLE_STEP_AP
        return min(first_step_ap, spent + minimum)

    yield from weighted_routes(actor[POSITION], step_cost, advance_spent=advance_spent)


class MovementReserve:
    """이동 후 기본 공격·방어에 쓸 수 있는 AP 구간. 사거리와 대상 유무는 별도 판정한다."""

    BOTH = "both"
    ATTACK = "attack"
    CONDITIONAL = "conditional"
    LOW = "low"


def movement_reserve(balance: int, minimum: int, maximum: int, attack: int, guard: int | None) -> str:
    """추가 비용이 최대여도 확보되는 행동을 우선하고, 공격이 불확실한 구간을 분리한다."""
    remaining = balance - maximum
    if guard is not None and remaining >= attack + guard:
        return MovementReserve.BOTH
    if remaining >= attack:
        return MovementReserve.ATTACK
    if balance - minimum >= attack:
        return MovementReserve.CONDITIONAL
    return MovementReserve.LOW
