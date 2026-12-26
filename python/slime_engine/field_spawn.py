"""필드의 안전지대와 몬스터 배치·배회 후보를 계산한다. 추첨과 시각 갱신은 호출자가 맡는다."""

from collections.abc import Callable, Iterable, Set

from .facing import DOWN, FACING_VECTORS, LEFT, RIGHT, UP
from .geometry import distance, grid_distance, point, square_cells
from .units import footprint_width

START_POINT = "startPoint"
SAFE_RADIUS = "safeRadius"
CENTER = "center"
RADIUS = "radius"
ORIGIN = "origin"
TURN = "turn"
ROAM_ORDER = (UP, RIGHT, DOWN, LEFT)
Cell = tuple[int, int]


def in_safe_zone(position: dict, spawn: dict) -> bool:
    """출발점과의 맨해튼 거리가 안전 반경과 같아도 안전지대에 포함한다."""
    return grid_distance(position, spawn[START_POINT]) <= spawn[SAFE_RADIUS]


def overlaps_safe_zone(position: dict, size: str, terrain: dict, spawn: dict) -> bool:
    """경계에서 보정한 점유 칸 중 하나라도 안전 반경에 닿는지 확인한다."""
    cells = square_cells(position, terrain, footprint_width(size))
    center = point(spawn[START_POINT])
    return any(distance(cell, center) <= spawn[SAFE_RADIUS] for cell in cells)


def spawn_candidates(
    free: Iterable[Cell], placement: dict, size: str, terrain: dict, spawn: dict,
) -> list[Cell]:
    """배치 반경은 기준 칸, 안전 반경은 전체 점유 칸으로 검사한다. 추첨 전 입력 순서를 유지한다."""
    center = point(placement[CENTER])
    return [
        (x, y) for x, y in free
        if distance((x, y), center) <= placement[RADIUS]
        and not overlaps_safe_zone(dict(column=x, row=y), size, terrain, spawn)
    ]


def roam_destination(
    position: dict, movement: dict, size: str, terrain: dict, spawn: dict, *,
    allowed: Set[Cell], occupied: Set[Cell], can_step: Callable[[dict, dict], bool],
) -> dict | None:
    """회차에 따라 상·우·하·좌의 시작 방향을 돌려 첫 이동 가능 칸을 찾는다.

    배회 원점 반경과 점유·통행·안전 조건을 모두 적용한다. 모든 방향이 막히면
    None을 반환하며 회차와 점유 집합은 성공 여부와 무관하게 변경하지 않는다.
    """
    x, y = point(position)
    for offset in range(len(ROAM_ORDER)):
        direction = ROAM_ORDER[(movement[TURN] + offset) % len(ROAM_ORDER)]
        dx, dy = FACING_VECTORS[direction]
        cell = x + dx, y + dy
        if cell not in allowed or cell in occupied:
            continue
        candidate = dict(column=cell[0], row=cell[1])
        if not can_step(position, candidate):
            continue
        if grid_distance(candidate, movement[ORIGIN]) > movement[RADIUS]:
            continue
        if not overlaps_safe_zone(candidate, size, terrain, spawn):
            return candidate
    return None
