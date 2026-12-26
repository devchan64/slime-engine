"""전투 격자의 명시적 장애물 점유와 양 진영의 시작 위치를 대조한다."""

from collections.abc import Iterable, Iterator, Mapping, Set
from enum import Enum, auto
from types import MappingProxyType

from .billboard import POSITION
from .bridges import validate_bridge_bounds
from .geometry import COLUMN, COLUMNS, END, ROW, ROWS, START, cardinal_step, point
from .spawn import SPAWNS
from .terrain import (
    BRIDGES, ELEVATION, ELEVATIONS, HEIGHT_MOVEMENT, MOVEMENT_VERSION, contains, elevation_grid,
    enumerate_bridge_cells, grid_height, is_bridge_span, permits_bridge_edge, permits_elevation_change,
)

OBJECTS = "objects"
GROUND_OVERRIDES = "groundOverrides"
TEXTURE_KEY = "textureKey"
ROLE = "role"
SCENERY = "scenery"
OBSTACLE = "obstacle"
BLOCKED_CELLS = "blockedCells"
TERRAIN = "terrain"
TILES = "tiles"
ROAD = "road"
OBSTACLE_LAYOUT = "obstacleLayout"
MIN_SPAWN_CANDIDATES = 4
EXPLICIT_LAYOUT = "explicit"
# 이동 비용 원장의 타일 ID다. 과거 저장 전투의 수면 코드도 유지한다.
MOVEMENT_TILES = MappingProxyType({
    "g": "grass", "d": "dew", "f": "flowers", "p": ROAD, "r": "boulder", "t": "wall",
    "w": "water", "a": "ash", "b": "boulder", "v": "gravel", "l": "leaf-litter", "m": "moss",
    "u": "mud", "c": "paving", "e": "reed-bed", "s": "stone", "y": "wall", "x": "wall",
    "h": "shallow-water", "q": "deep-water", "k": "cactus", "R": "dry-soil-branches",
    "A": "wind-swept-grass", "B": "upland-grass-earth", "C": "upland-rock-grass",
    "D": "golden-grain-field", "E": "tilled-furrows", "F": "farm-embankment",
    "G": "fallen-orchard-fruit", "H": "dirt-road", "I": "stone-road",
    "J": "fractured-bedrock", "K": "angular-quarry-scree",
})
# 전투 팔레트는 야외 범례를 상속하되 장애물 외형을 이동 비용보다 세분한다.
TREE_BASE = "tree-base"
PALETTE_OBSTACLES = MappingProxyType({"r": "rock", "t": "thicket", "y": TREE_BASE})
PALETTE_OVERRIDES = MappingProxyType({
    **PALETTE_OBSTACLES, "e": MOVEMENT_TILES["e"], "R": MOVEMENT_TILES["R"],
})
EXPLICIT_TERRAIN_CODES = frozenset(MOVEMENT_TILES) - frozenset("whq")
EXPLICIT_BLOCKED_CODES = frozenset("brtxyk")
Cell = tuple[int, int]


def terrain_cells(rows: Iterable[Iterable[str]]) -> Iterator[tuple[int, int, str]]:
    """원본 문자 행 또는 이미 해석한 타일 행을 행 우선으로 순회한다. 지형을 변환하지 않는다."""
    for y, row in enumerate(rows):
        for x, tile in enumerate(row):
            yield x, y, tile


def movement_surface(data: dict, *, codes: Mapping[str, str] = MOVEMENT_TILES) -> dict:
    """저장 전투용 타일·고도 사본을 만든다. 과거 교량의 양 끝은 원래 지형을 유지한다."""
    terrain = data[TERRAIN]
    rows = data.get(ROWS, len(terrain))
    columns = data.get(COLUMNS, len(terrain[0]) if terrain else 0)
    _validate_dimensions(terrain, columns, rows)
    tiles = [[codes[code] for code in line] for line in terrain]
    heights = elevation_grid(data, columns, rows)
    bridges = []
    for bridge in data.get(BRIDGES, []):
        start, end = bridge[START], bridge[END]
        validate_bridge_bounds(start, end, columns, rows)
        if not is_bridge_span(point(start), point(end), require_deck=False):
            raise ValueError("교량의 시작점과 끝점을 확인하세요.")
        cells = enumerate_bridge_cells(bridge)
        bridges.append(cells)
        for cell in cells[1:-1]:
            x, y = point(cell)
            tiles[y][x] = ROAD
            heights[y][x] = bridge[ELEVATION]
    return {TILES: tiles, BRIDGES: bridges, ELEVATIONS: heights}


def permits_battle_step(board: dict, start: dict, end: dict) -> bool:
    """상판을 반영한 전장에서 한 칸의 지형만 검사한다. 유닛 점유와 비용은 호출자가 판정한다."""
    if cardinal_step(start, end) is None or not contains(board, start) or not contains(board, end):
        return False
    for cells in board.get(BRIDGES, []):
        if not permits_bridge_edge(start, end, cells):
            return False
    # 저장 전투는 버전이 없으면 높이차, 명시된 다른 버전은 경사로를 사용한다.
    version = board.get(MOVEMENT_VERSION, HEIGHT_MOVEMENT)
    return permits_elevation_change(
        board, start, end, height_at=grid_height,
        use_ramps=version != HEIGHT_MOVEMENT, coordinates_only=False,
    )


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


def is_blocked_cell(cell: object) -> bool:
    """원본 차단 좌표는 음수가 아닌 정수 두 개를 담은 목록이다. 불리언은 허용하지 않는다."""
    return isinstance(cell, list) and len(cell) == 2 and all(type(axis) is int and axis >= 0 for axis in cell)


def _obstacle_links(obj: dict) -> set[Cell] | None:
    """원점을 포함한 유일한 좌표 집합을 반환한다. 잘못된 선언을 빈 집합과 구분한다."""
    origin = obj.get(POSITION)
    if not isinstance(origin, dict) or type(origin.get(COLUMN)) is not int or type(origin.get(ROW)) is not int:
        return None
    coordinates = obj.get(BLOCKED_CELLS)
    if not isinstance(coordinates, list) or not coordinates or not all(map(is_blocked_cell, coordinates)):
        return None
    cells = {(x, y) for x, y in coordinates}
    if len(cells) != len(coordinates) or point(origin) not in cells:
        return None
    return cells


class ObstacleCoverage:
    """전장 한 개의 유효한 배치만 누적한다. 중복 경고 후에도 새 좌표는 누락으로 세지 않는다."""

    def __init__(self) -> None:
        self._claimed: set[Cell] = set()

    def add(self, cells: Set[Cell]) -> set[Cell]:
        """주어진 칸을 모두 기록하고 이전 배치와 중복된 칸을 반환한다."""
        duplicates = self._claimed.intersection(cells)
        self._claimed.update(cells)
        return duplicates

    def missing(self, blocked: Set[Cell]) -> set[Cell]:
        return set(blocked) - self._claimed


def validate_obstacle_links(data: dict, blocked: Set[Cell]) -> None:
    """등록 속성이 없는 실행 환경에서 원본 배치와 차단 칸을 대조한다. 외형 점유 크기는 검사하지 않는다."""
    objects = data.get(OBJECTS, [])
    if not isinstance(objects, list):
        raise ValueError("전투필드 배치는 목록이어야 합니다.")
    coverage = ObstacleCoverage()
    for obj in objects:
        if not isinstance(obj, dict):
            raise ValueError("전투필드 배치 형식 오류")
        role = obj.get(ROLE, SCENERY)
        if role == SCENERY:
            if obj.get(BLOCKED_CELLS, []) != []:
                raise ValueError("통행 장식에 차단 좌표를 지정할 수 없습니다.")
            continue
        if role != OBSTACLE:
            raise ValueError("전투필드 배치 역할 오류")
        cells = _obstacle_links(obj)
        if cells is None or not cells <= blocked:
            raise ValueError("전투필드 장애물의 차단 좌표 오류")
        if coverage.add(cells):
            raise ValueError("전투필드 장애물의 차단 좌표가 중복됩니다.")
    if coverage.missing(blocked):
        raise ValueError("장애물 표시가 없는 전투필드 차단 칸이 있습니다.")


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

    cells = _obstacle_links(obj)
    if cells is None:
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


def explicit_movement_grid(
    data: dict, *, allowed_textures: Set[str] | None = None, check_links: bool = False,
) -> tuple[int, int, set[Cell], list[list[int]]]:
    """발행·편집용 격자와 정수 고도표를 반환한다. 연결을 직접 검사할 때만 고도보다 먼저 확인한다."""
    columns, rows, blocked = validate_explicit_field(data, allowed_textures=allowed_textures)
    if check_links:
        validate_obstacle_links(data, blocked)
    return columns, rows, blocked, elevation_grid(data, columns, rows)
