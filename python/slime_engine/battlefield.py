"""전투 격자의 명시적 장애물 점유와 양 진영의 시작 위치를 대조한다."""

from collections.abc import Iterable, Iterator, Set
from enum import Enum, auto

from .billboard import POSITION
from .geometry import point

ROLE = "role"
SCENERY = "scenery"
OBSTACLE = "obstacle"
BLOCKED_CELLS = "blockedCells"
TERRAIN = "terrain"
EXPLICIT_LAYOUT = "explicit"
# 명시적 장애물 전투필드의 문자 형식이다. 야외 지도와 과거 저장 전투에는 적용하지 않는다.
EXPLICIT_TERRAIN_CODES = frozenset("gdfprtabvlmucesyxkRABCDEFGHIJK")
EXPLICIT_BLOCKED_CODES = frozenset("brtxyk")
Cell = tuple[int, int]


def terrain_cells(rows: Iterable[Iterable[str]]) -> Iterator[tuple[int, int, str]]:
    """원본 문자 행 또는 이미 해석한 타일 행을 행 우선으로 순회한다. 지형을 변환하지 않는다."""
    for y, row in enumerate(rows):
        for x, tile in enumerate(row):
            yield x, y, tile


def explicit_blocked_cells(terrain: list[str], columns: int, rows: int) -> set[Cell]:
    """장애물 선언과 독립적으로 전투필드 지형에서 차단 칸을 읽는다. 잘못된 행은 거부한다."""
    if type(columns) is not int or type(rows) is not int or columns <= 0 or rows <= 0:
        raise ValueError("전투필드 크기 오류")
    if not isinstance(terrain, list) or len(terrain) != rows or any(
        not isinstance(row, str) or len(row) != columns for row in terrain
    ):
        raise ValueError("전투필드 지형과 필드 크기 불일치")
    if any(set(row) - EXPLICIT_TERRAIN_CODES for row in terrain):
        raise ValueError("전투필드에 물 또는 미등록 지형이 있습니다.")
    return {(x, y) for x, y, code in terrain_cells(terrain) if code in EXPLICIT_BLOCKED_CODES}


class PlacementIssue(Enum):
    UNKNOWN_ROLE = auto()
    SCENERY_BLOCKS = auto()
    SCENERY_OVERLAP = auto()
    INVALID_LINKS = auto()
    OUTSIDE_FOOTPRINT = auto()
    NOT_BLOCKED = auto()


def placement_issue(
    obj: dict, footprint: Set[Cell], blocked: Set[Cell], *, blocks_movement: bool
) -> PlacementIssue | None:
    """한 배치의 첫 위반을 반환한다. 격자 범위와 배치 간 차단 칸 소유권은 호출자가 검사한다."""
    role = obj.get(ROLE, SCENERY)
    coordinates = obj.get(BLOCKED_CELLS, [])
    if role == SCENERY:
        if blocks_movement or coordinates:
            return PlacementIssue.SCENERY_BLOCKS
        if footprint & blocked:
            return PlacementIssue.SCENERY_OVERLAP
        return None
    if role != OBSTACLE:
        return PlacementIssue.UNKNOWN_ROLE

    if not isinstance(coordinates, list) or not coordinates:
        return PlacementIssue.INVALID_LINKS
    cells = set()
    for cell in coordinates:
        if not isinstance(cell, list) or len(cell) != 2 or any(type(axis) is not int or axis < 0 for axis in cell):
            return PlacementIssue.INVALID_LINKS
        cells.add(tuple(cell))
    if len(cells) != len(coordinates) or point(obj[POSITION]) not in cells:
        return PlacementIssue.INVALID_LINKS
    if not cells <= footprint:
        return PlacementIssue.OUTSIDE_FOOTPRINT
    if not cells <= blocked:
        return PlacementIssue.NOT_BLOCKED
    return None


def opposing_spawns(allies: Set[Cell], enemies: Set[Cell], columns: int, rows: int) -> bool:
    """경계와 중복을 확인한 두 후보 집합이 서로 겹치지 않고 180도 회전 대칭인지 확인한다."""
    return allies.isdisjoint(enemies) and {(columns - 1 - x, rows - 1 - y) for x, y in allies} == enemies
