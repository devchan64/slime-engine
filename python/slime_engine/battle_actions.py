"""행동 후보와 예약 반응을 판정한다. 상태 변경과 난수 소비는 호출자가 담당한다."""
from collections.abc import Callable

from .geometry import COLUMN, ROW, cardinal_step, point


def action_power(base: int, levels_since_unlock: int, growth: int, cap: int | None = None) -> int:
    """해금한 액션의 위력을 기준점 단위로 계산한다."""
    if levels_since_unlock < 0:
        raise ValueError("아직 해금하지 않은 액션입니다.")
    power = base + levels_since_unlock * growth
    return power if cap is None else min(power, cap)


def adjacent_cells(origin: dict) -> list[dict]:
    """경계와 점유를 검사하기 전의 후보를 오른쪽부터 시계 방향으로 반환한다."""
    x, y = point(origin)
    return [{COLUMN: x + dx, ROW: y + dy} for dx, dy in ((1, 0), (0, 1), (-1, 0), (0, -1))]


def clear_line(origin: dict, target: dict, reach: int, *,
               occupied: set[tuple[int, int]], permits_step: Callable[[dict, dict], bool]) -> bool:
    """정확히 지정한 거리의 직선상에서 중간 칸 점유와 마지막 간선을 포함한 통행을 확인한다."""
    x, y = point(origin)
    tx, ty = point(target)
    dx, dy = tx - x, ty - y
    if reach < 1 or (dx and dy) or abs(dx) + abs(dy) != reach:
        return False
    previous = origin
    for step in range(1, reach + 1):
        cell = {COLUMN: x + step * (dx // reach), ROW: y + step * (dy // reach)}
        if step < reach and point(cell) in occupied:
            return False
        if not permits_step(previous, cell):
            return False
        previous = cell
    return True


def perpendicular_pair(origin: dict, first: dict, second: dict) -> bool:
    """두 칸 모두 인접하고 서로 다른 축에 있을 때만 참이다."""
    a = cardinal_step(origin, first)
    b = cardinal_step(origin, second)
    return a is not None and b is not None and a[0] * b[0] + a[1] * b[1] == 0


def reacts_to_attack(reserved_id: str | None, attacker_id: str, origin: dict, attacker: dict) -> bool:
    return reserved_id is not None and reserved_id == attacker_id and cardinal_step(origin, attacker) is not None


def reacts_to_entry(watched: dict | None, destination: dict, *, hostile: bool) -> bool:
    """자발적 이동의 각 걸음 직후 호출한다. 밀치기 등 강제 이동은 호출 대상에서 제외한다."""
    return hostile and watched is not None and watched == destination
