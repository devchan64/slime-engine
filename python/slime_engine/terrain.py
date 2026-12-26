"""격자와 교량의 이동 경계. 맵별 비용·점유·버전 선택은 호출자가 담당한다."""

from collections import deque
from collections.abc import Callable, Iterable, Iterator, Mapping, Sequence, Set

from .facing import FACING_VECTORS
from .geometry import bounded_neighbors, BLOCKED, COLUMN, COLUMNS, END, ROW, ROWS, START, distance, grid_distance, point

FIELD_BLOCKED_TILES = frozenset({"cactus", "boulder", "wall", "water", "shallow-water", "deep-water"})
BRIDGES = "bridges"
ELEVATION = "elevation"
ELEVATIONS = "elevations"
RAMPS = "ramps"
MOVEMENT_VERSION = "terrainMovementVersion"
HEIGHT_MOVEMENT = 2
RAMP_MOVEMENT = 1
ELEVATION_TILES = "elevationTiles"
MAX_MAP_ELEVATION = 20


class ElevationGridError(ValueError):
    """고도표 크기나 셀 값이 잘못되어 이동 지형을 만들 수 없다."""


def _validate_grid_size(columns: int, rows: int) -> None:
    if type(columns) is not int or type(rows) is not int or columns <= 0 or rows <= 0:
        raise ElevationGridError("지면 높이 격자와 맵 크기가 다릅니다.")


def validate_elevation_shape(heights: object, columns: int, rows: int) -> None:
    """교량처럼 일부 칸만 읽는 호출자도 행과 열의 범위를 먼저 확인한다."""
    _validate_grid_size(columns, rows)
    if (not isinstance(heights, list) or len(heights) != rows
            or any(not isinstance(row, (list, str)) or len(row) != columns for row in heights)):
        raise ElevationGridError("지면 높이 격자와 맵 크기가 다릅니다.")


def elevation_value(value: object) -> int:
    """정수와 정수 문자열만 읽는다. 불리언과 실수의 암묵적 정수 변환은 금지한다."""
    if type(value) is int:
        return value
    if isinstance(value, str):
        try:
            return int(value)
        except ValueError as error:
            raise ElevationGridError("지면 높이는 정수여야 합니다.") from error
    raise ElevationGridError("지면 높이는 정수여야 합니다.")


def elevation_grid(data: dict, columns: int, rows: int) -> list[list[int]]:
    """원본을 건드리지 않고 정수 행을 만든다. 고도표 키를 생략한 평지만 0으로 채운다."""
    if ELEVATIONS not in data:
        _validate_grid_size(columns, rows)
        return [[0] * columns for _ in range(rows)]
    heights = data[ELEVATIONS]
    validate_elevation_shape(heights, columns, rows)
    return _integer_rows(heights)


def _integer_rows(heights: list) -> list[list[int]]:
    return [[elevation_value(value) for value in row] for row in heights]


def is_map_elevation(value: object) -> bool:
    """편집 셀과 숫자 행의 원본 고도는 문자열 변환 없이 판정한다."""
    return type(value) is int and 0 <= value <= MAX_MAP_ELEVATION


def field_elevations(data: dict) -> list[list[int]]:
    """이동 버전 2 야외 원본만 읽는다. 모두 검사한 뒤 독립된 정수 행을 반환한다."""
    heights = data.get(ELEVATIONS)
    columns, rows = data.get(COLUMNS), data.get(ROWS)
    validate_elevation_shape(heights, columns, rows)
    if all(isinstance(row, str) for row in heights):
        if any(not row.isascii() or not row.isdecimal() for row in heights):
            raise ElevationGridError("기존 고도 문자열은 0~9만 허용합니다. 10~20은 정수 배열을 사용하세요.")
    elif all(isinstance(row, list) for row in heights):
        if any(not is_map_elevation(value) for row in heights for value in row):
            raise ElevationGridError("필드 고도는 0~20 정수여야 합니다.")
    else:
        raise ElevationGridError("고도 행은 문자열 또는 정수 배열로 통일해야 합니다.")

    if data.get(MOVEMENT_VERSION) != HEIGHT_MOVEMENT:
        raise ElevationGridError("맵 검수 원본은 지형 이동 버전 2여야 합니다.")
    if data.get(ELEVATION_TILES) or data.get(RAMPS):
        raise ElevationGridError("맵 검수 원본은 폐기된 계단·경사로 연결을 허용하지 않습니다.")
    return _integer_rows(heights)


def contains(surface: dict, cell: dict) -> bool:
    return 0 <= cell[COLUMN] < surface[COLUMNS] and 0 <= cell[ROW] < surface[ROWS]


def permits_adjacent_step(start: dict, end: dict, surface: dict) -> bool:
    return (
        grid_distance(start, end) == 1
        and contains(surface, start)
        and contains(surface, end)
        and end not in surface.get(BLOCKED, [])
    )


def is_bridge_span(start: tuple[int, int], end: tuple[int, int], *, require_deck: bool) -> bool:
    """양 끝이 서로 다른 수평·수직 구간인지 검사한다. 상판이 필요하면 중간 칸이 하나 이상 있어야 한다."""
    if start[0] != end[0] and start[1] != end[1]:
        return False
    minimum_steps = 2 if require_deck else 1
    return distance(start, end) >= minimum_steps


def enumerate_bridge_cells(current_bridge_record: dict) -> list[dict]:
    """검증된 직선 교량의 양 끝을 포함해 시작점 순서대로 나열한다."""
    x, y = point(current_bridge_record[START])
    end_x, end_y = point(current_bridge_record[END])
    dx = (end_x > x) - (end_x < x)
    dy = (end_y > y) - (end_y < y)
    length = abs(end_x - x) + abs(end_y - y)
    return [dict(column=x + i * dx, row=y + i * dy) for i in range(length + 1)]


def bridge_deck_positions(bridge: dict) -> Iterator[tuple[int, int]]:
    """검증된 직선 교량에서 양쪽 지면 진입점을 뺀 상판만 시작점 순서로 읽는다."""
    for cell in enumerate_bridge_cells(bridge)[1:-1]:
        yield point(cell)


def resolve_field_obstacles(
    ground: Iterable[tuple[int, int]], deck: Iterable[tuple[int, int]], *,
    occupied: Iterable[tuple[int, int]] = (),
) -> set[tuple[int, int]]:
    """교량 상판은 지면 차단만 해제한다. 배치물 점유는 마지막에 더하고 간선은 이동 시 검사한다."""
    blocked = set(ground)
    blocked.difference_update(deck)
    blocked.update(occupied)
    return blocked


def field_blocked_cells(
    terrain: dict, tile_rows: Sequence[str], codes: Mapping[str, str], *,
    blocked_tiles: Set[str] = FIELD_BLOCKED_TILES,
    occupied: Iterable[tuple[int, int]] = (),
) -> set[tuple[int, int]]:
    """지면 차단을 합친 뒤 교량 상판만 연다. 장식과 건물 점유는 상판에도 남긴다."""
    if len(tile_rows) != terrain[ROWS] or any(len(row) != terrain[COLUMNS] for row in tile_rows):
        raise ValueError("필드와 지형 크기 불일치")
    blocked = {tuple(cell) for cell in terrain[BLOCKED]}
    for y, row in enumerate(tile_rows):
        for x, code in enumerate(row):
            if codes[code] in blocked_tiles:
                blocked.add((x, y))
    deck = (cell for bridge in terrain.get(BRIDGES, []) for cell in bridge_deck_positions(bridge))
    return resolve_field_obstacles(blocked, deck, occupied=occupied)


def find_bridge_surface(current_cell_position: dict, current_map_definition: dict):
    for bridge in current_map_definition.get(BRIDGES, []):
        if current_cell_position in enumerate_bridge_cells(bridge)[1:-1]:
            return bridge
    return None


def permits_bridge_edge(start: dict, end: dict, cells: list[dict]) -> bool:
    """상판 내부를 지나는 간선은 양쪽 모두 같은 교량에 있어야 한다."""
    if start in cells[1:-1] or end in cells[1:-1]:
        return start in cells and end in cells
    return True


def resolve_bridge_step(current_start_cell, current_end_cell, current_map_definition):
    for pos in (current_start_cell, current_end_cell):
        bridge = find_bridge_surface(pos, current_map_definition)
        if bridge and not permits_bridge_edge(
            current_start_cell, current_end_cell, enumerate_bridge_cells(bridge)
        ):
            return False
    return True


def grid_height(terrain: dict, pos: dict) -> int:
    """교량 높이까지 반영한 고도표를 읽는다. 고도표가 없으면 KeyError를 유지한다."""
    return terrain[ELEVATIONS][pos[ROW]][pos[COLUMN]]


def surface_height(terrain: dict, pos: dict) -> int:
    bridge = find_bridge_surface(pos, terrain)
    if bridge:
        return bridge[ELEVATION]
    return grid_height(terrain, pos) if ELEVATIONS in terrain else 0


def _within_one_level(first: int, second: int) -> bool:
    return abs(first - second) <= 1


def _permits_field_crossing(
    terrain: dict,
    origin: tuple[int, int],
    target: tuple[int, int],
    blocked_edges: Set[frozenset[tuple[int, int]]],
    *,
    deck: Set[tuple[int, int]] | None = None,
) -> bool:
    """인접한 두 칸의 경계와 높이를 검사한다. 탐색 중에는 상판 목록으로 교량 검색을 줄인다."""
    if blocked_edges and frozenset((origin, target)) in blocked_edges:
        return False
    version = terrain.get(MOVEMENT_VERSION, RAMP_MOVEMENT)
    if deck is not None and origin not in deck and target not in deck and version == HEIGHT_MOVEMENT:
        heights = terrain.get(ELEVATIONS)
        return heights is None or _within_one_level(heights[origin[1]][origin[0]], heights[target[1]][target[0]])

    start = {COLUMN: origin[0], ROW: origin[1]}
    end = {COLUMN: target[0], ROW: target[1]}
    if not resolve_bridge_step(start, end, terrain):
        return False
    # 미등록 버전에서도 손상된 고도표의 읽기 오류는 숨기지 않는다.
    allowed = permits_elevation_change(
        terrain, start, end, height_at=surface_height,
        use_ramps=version == RAMP_MOVEMENT, coordinates_only=True,
    )
    return version in (HEIGHT_MOVEMENT, RAMP_MOVEMENT) and allowed


def permits_field_step(
    terrain: dict,
    start: dict,
    end: dict,
    *,
    walkable: Set[tuple[int, int]],
    blocked_edges: Set[frozenset[tuple[int, int]]] = frozenset(),
) -> bool:
    """현재 칸에서 이동 가능한 목적지인지 확인한다. 출발 칸은 점유 중이어도 이탈할 수 있다."""
    origin, target = point(start), point(end)
    if distance(origin, target) != 1 or target not in walkable:
        return False
    if not contains(terrain, start) or not contains(terrain, end):
        return False
    return _permits_field_crossing(terrain, origin, target, blocked_edges)


def reachable_cells(
    start: tuple[int, int],
    columns: int,
    rows: int,
    blocked: Set[tuple[int, int]],
    *,
    elevations: Sequence[Sequence[int]] | None = None,
    bridges: Sequence[dict] = (),
    blocked_edges: Set[frozenset[tuple[int, int]]] = frozenset(),
) -> set[tuple[int, int]]:
    """시작점을 포함해 상하좌우로 연결된 칸을 반환한다. 고도표가 없으면 평지로 본다.

    교량이 있으면 지면 대신 상판 높이를 사용하고 옆면 진입을 막는다.
    시작점은 경계 안의 통행 가능한 칸이어야 한다. 고도표의 크기와 값은 호출자가 검증한다.
    """
    column, row = start
    if not (0 <= column < columns and 0 <= row < rows) or start in blocked:
        raise ValueError("출발점은 통행 가능한 칸이어야 합니다.")

    surface = {BRIDGES: bridges, MOVEMENT_VERSION: HEIGHT_MOVEMENT}
    deck = {cell for bridge in bridges for cell in bridge_deck_positions(bridge)}
    if elevations is not None:
        surface[ELEVATIONS] = elevations
    reached = {start}
    pending = deque([start])
    while pending:
        current = pending.popleft()
        for _, neighbor in bounded_neighbors(current, columns, rows, FACING_VECTORS):
            if neighbor in blocked or neighbor in reached:
                continue
            if not _permits_field_crossing(surface, current, neighbor, blocked_edges, deck=deck):
                continue
            reached.add(neighbor)
            pending.append(neighbor)
    return reached


def validate_bridge_clearance(ground_height: int, deck_height: int, *, endpoint: bool) -> None:
    """진입점에서는 한 단계 차이를 허용하고 중간 칸에서는 상판 아래의 지면만 허용한다."""
    if endpoint:
        if not _within_one_level(ground_height, deck_height):
            raise ValueError("교량 진입점과 상판의 높이 차이는 1 이하여야 합니다.")
    elif ground_height >= deck_height:
        raise ValueError("교량 상판은 아래 지면보다 높아야 합니다.")


def adjacent_height_step(start: dict, end: dict, heights: list) -> bool:
    """고도표에서 상하좌우 한 칸이고 높이 차가 한 단계 이내인지 판정한다."""
    return (
        grid_distance(start, end) == 1
        and _within_one_level(heights[start[ROW]][start[COLUMN]], heights[end[ROW]][end[COLUMN]])
    )


def advance_straight(origin: dict, direction: tuple[int, int], steps: int, board: dict, can_enter) -> dict:
    """한 칸씩 진행해 마지막 허용 위치를 반환한다. 경계 밖에서는 통행 판정을 호출하지 않는다."""
    dx, dy = direction
    if abs(dx) + abs(dy) != 1:
        raise ValueError("상하좌우 한 칸의 방향이 필요합니다.")
    position = origin
    for _ in range(steps):
        x, y = point(position)
        target = dict(column=x + dx, row=y + dy)
        if not contains(board, target) or not can_enter(position, target):
            break
        position = target
    return position


def connects_ramp(start: dict, end: dict, ramps: list[dict], *, coordinates_only: bool) -> bool:
    """양방향 경사로를 찾는다. 좌표만 비교할지 셀의 추가 속성까지 비교할지는 호출자가 정한다."""
    if coordinates_only:
        endpoints = {point(start), point(end)}
        return any({point(edge[START]), point(edge[END])} == endpoints for edge in ramps)
    return any((edge[START], edge[END]) in ((start, end), (end, start)) for edge in ramps)


def permits_elevation_change(
    terrain: dict,
    start: dict,
    end: dict,
    *,
    height_at: Callable[[dict, dict], int],
    use_ramps: bool,
    coordinates_only: bool,
) -> bool:
    """경계와 인접성을 확인한 두 칸의 고도를 판정한다. 같은 높이에서는 경사로를 읽지 않는다."""
    first = height_at(terrain, start)
    second = height_at(terrain, end)
    if not use_ramps:
        return _within_one_level(first, second)
    return first == second or connects_ramp(start, end, terrain.get(RAMPS, []), coordinates_only=coordinates_only)
