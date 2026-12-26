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


def battle_step_charge(
    board: dict, pos: dict, balance: int, *, draw: Callable[[], int] | None,
) -> StepCharge | None:
    """추첨 상태가 없는 이전 전투는 draw=None으로 고정 비용을 적용한다. 잔액이 없으면 칸을 읽지 않는다."""
    if balance < BATTLE_STEP_AP:
        return None
    if draw is None:
        return StepCharge(BATTLE_STEP_AP, balance - BATTLE_STEP_AP, None, 0)
    return charge_step(balance, cost_at(board, pos), draw)


def forecast_route(board: dict, path: Path) -> CostForecast:
    """출발점을 뺀 경로의 최소·최대·기대 비용을 난수 추첨 없이 합산한다."""
    return forecast_path(_tile_rule(board, cell) for cell in path)


def battle_routes(
    board: dict, actor: dict, blocked: Set[Cell], *, limit: int | None = None, conservative: bool = False,
    base_ap_budget: int | None = None, first_step_ap: int | None = None,
) -> Iterator[tuple[int, dict, Path]]:
    """걸음 수를 제한하고 비용순으로 탐색한다. 비용표가 없는 과거 전투는 한 칸당 1 AP다."""
    if limit is not None and base_ap_budget is not None:
        raise ValueError("걸음 수와 기본 AP 예산 중 하나만 지정하세요.")

    def required_ap(destination: dict) -> int:
        if AP_COSTS not in board:
            return BATTLE_STEP_AP
        return cost_at(board, destination)[BASE_COST]

    def step_cost(origin: dict, destination: dict) -> int | None:
        if not permits_unit_step(board, actor, origin, destination, blocked):
            return None
        if first_step_ap is not None and point(origin) == point(actor[POSITION]) and required_ap(destination) > first_step_ap:
            return None
        if AP_COSTS not in board:
            return BATTLE_STEP_AP * BASIS_POINTS
        forecast = forecast_step(cost_at(board, destination))
        return forecast.maximum * BASIS_POINTS if conservative else forecast.weighted

    if base_ap_budget is None:
        yield from weighted_routes(actor[POSITION], step_cost, limit=limit)
    else:
        yield from weighted_routes(actor[POSITION], step_cost, limit=base_ap_budget, budget_cost=required_ap)
