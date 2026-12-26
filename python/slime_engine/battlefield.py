"""전투 격자의 명시적 장애물 점유와 양 진영의 시작 위치를 대조한다."""

from collections.abc import Iterable, Iterator, Set
from enum import Enum, auto

from .billboard import POSITION
from .geometry import COLUMN, COLUMNS, ROW, ROWS, point
from .spawn import SPAWNS
from .terrain import BRIDGES

GROUND_OVERRIDES = "groundOverrides"
TEXTURE_KEY = "textureKey"
ROLE = "role"
SCENERY = "scenery"
OBSTACLE = "obstacle"
BLOCKED_CELLS = "blockedCells"
TERRAIN = "terrain"
OBSTACLE_LAYOUT = "obstacleLayout"
MIN_SPAWN_CANDIDATES = 4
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
    _validate_dimensions(terrain, columns, rows)
    return _blocked_from_codes(terrain)


def _validate_dimensions(terrain: list[str], columns: int, rows: int) -> None:
    if type(columns) is not int or type(rows) is not int or columns <= 0 or rows <= 0:
        raise ValueError("전투필드 크기 오류")
    if not isinstance(terrain, list) or len(terrain) != rows or any(
        not isinstance(row, str) or len(row) != columns for row in terrain
    ):
        raise ValueError("전투필드 지형과 필드 크기 불일치")


def _blocked_from_codes(terrain: list[str]) -> set[Cell]:
    if any(set(row) - EXPLICIT_TERRAIN_CODES for row in terrain):
        raise ValueError("전투필드에 물 또는 미등록 지형이 있습니다.")
    return {(x, y) for x, y, code in terrain_cells(terrain) if code in EXPLICIT_BLOCKED_CODES}


def explicit_grid(data: dict) -> tuple[int, int, set[Cell]]:
    """크기, 배치 형식, 지형 코드 순으로 검사하고 열 수, 행 수, 차단 칸을 반환한다."""
    columns, rows = data.get(COLUMNS), data.get(ROWS)
    terrain = data.get(TERRAIN)
    _validate_dimensions(terrain, columns, rows)
    if data.get(OBSTACLE_LAYOUT) != EXPLICIT_LAYOUT or data.get(BRIDGES):
        raise ValueError("전투필드에는 명시적 장애물 배치가 필요하며 교량은 사용할 수 없습니다.")
    return columns, rows, _blocked_from_codes(terrain)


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


def _spawn_cells(data: dict, key: str, columns: int, rows: int) -> set[Cell]:
    candidates = data.get(key)
    if not isinstance(candidates, list) or len(candidates) < MIN_SPAWN_CANDIDATES:
        raise ValueError(f"전투필드 스폰 후보 오류: {key}")
    cells = set()
    for cell in candidates:
        if (not isinstance(cell, list) or len(cell) != 2
                or any(type(axis) is not int for axis in cell)
                or not (0 <= cell[0] < columns and 0 <= cell[1] < rows)):
            raise ValueError(f"전투필드 스폰 후보 오류: {key}")
        cells.add(tuple(cell))
    if len(cells) != len(candidates):
        raise ValueError("전투필드 스폰 후보 중복")
    return cells


def validate_spawns(data: dict, columns: int, rows: int, blocked: Set[Cell]) -> None:
    """명시적 전장의 원본 좌표 목록을 추첨 전에 검증한다. 후보 순서와 입력은 변경하지 않는다."""
    allies, enemies = (_spawn_cells(data, key, columns, rows) for key in SPAWNS.values())
    if not opposing_spawns(allies, enemies, columns, rows):
        raise ValueError("전투필드 스폰 후보는 180도 회전 대칭이어야 합니다.")
    if blocked & (allies | enemies):
        raise ValueError("전투필드 스폰 후보가 차단 칸과 겹칩니다.")


def validate_ground_overrides(
    data: dict, columns: int, rows: int, *, allowed_textures: Set[str] | None = None,
) -> None:
    """원본 지면 외형의 형식과 좌표를 검사한다. 발행자가 목록을 제공하면 등록 여부도 확인한다."""
    overrides = data.get(GROUND_OVERRIDES, [])
    if not isinstance(overrides, list):
        raise ValueError("전투필드 지면 외형은 목록이어야 합니다.")
    positions = set()
    for item in overrides:
        if not isinstance(item, dict) or set(item) != {POSITION, TEXTURE_KEY}:
            raise ValueError("전투필드에 허용되지 않은 지면 외형입니다.")
        texture = item[TEXTURE_KEY]
        if (not isinstance(texture, str) or not texture
                or (allowed_textures is not None and texture not in allowed_textures)):
            raise ValueError("전투필드에 허용되지 않은 지면 외형입니다.")
        position = item[POSITION]
        if not isinstance(position, dict) or set(position) != {COLUMN, ROW}:
            raise ValueError("전투필드 지면 외형 좌표 오류")
        x, y = point(position)
        if (type(x) is not int or type(y) is not int
                or not (0 <= x < columns and 0 <= y < rows) or (x, y) in positions):
            raise ValueError("전투필드 지면 외형 좌표 범위 오류 또는 중복")
        positions.add((x, y))


def validate_explicit_field(
    data: dict, *, allowed_textures: Set[str] | None = None,
) -> tuple[int, int, set[Cell]]:
    """원본 명시적 전장을 발행 검사 순서로 검증한다. 배치물 점유 검사는 호출자가 이어서 수행한다."""
    columns, rows, blocked = explicit_grid(data)
    validate_ground_overrides(data, columns, rows, allowed_textures=allowed_textures)
    validate_spawns(data, columns, rows, blocked)
    return columns, rows, blocked
