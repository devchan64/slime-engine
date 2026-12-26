"""연결 방향을 보존해 각 지역을 겹치지 않는 정수 격자에 배치한다."""

from .facing import DOWN, FACING_VECTORS, LEFT, RIGHT, UP
from .geometry import COLUMNS, ROWS, point

CONNECTIONS = "connections"
TARGET = "target"
DIRECTION = "direction"
WEST, EAST = "west", "east"
NORTH, SOUTH = "north", "south"
AXES = ((WEST, EAST), (NORTH, SOUTH))
COMPASS = {WEST: LEFT, EAST: RIGHT, NORTH: UP, SOUTH: DOWN}
OPPOSITE_DIRECTION = {WEST: EAST, EAST: WEST, NORTH: SOUTH, SOUTH: NORTH}
CENTER = "center"


def matches_direction(origin: dict, target: dict, direction: str) -> bool:
    """지역 간 거리는 달라도 한 축으로만 연결한다. 미등록 방향은 KeyError로 거부한다."""
    x, y = point(origin)
    col, row = point(target)
    dx, dy = col - x, row - y
    offset = (dx > 0) - (dx < 0), (dy > 0) - (dy < 0)
    return offset == FACING_VECTORS[COMPASS[direction]]


def _check_reachability(regions: dict, origin: str) -> None:
    if origin not in regions:
        raise ValueError("월드맵 기준 지역이 없습니다.")
    reached = {origin}
    pending = [origin]
    for region in pending:
        for edge in regions[region][CONNECTIONS]:
            target = edge[TARGET]
            if target not in regions:
                raise ValueError("월드맵 연결 대상이 없습니다.")
            if target not in reached:
                reached.add(target)
                pending.append(target)
    if len(reached) != len(regions):
        raise ValueError("월드맵에 연결되지 않은 맵이 있습니다.")


def _axis_groups(regions: dict, axis: tuple[str, str]) -> dict[str, str]:
    """다른 축으로 연결된 지역은 같은 좌표를 쓴다. 연결 순서가 동률 정렬의 대표 이름을 결정한다."""
    parents = {name: name for name in regions}

    def root(name):
        while parents[name] != name:
            name = parents[name]
        return name

    for name, region in regions.items():
        for edge in region[CONNECTIONS]:
            if edge[DIRECTION] not in axis:
                parents[root(edge[TARGET])] = root(name)
    return {name: root(name) for name in regions}


def _axis_positions(regions: dict, origin: str, axis: tuple[str, str]) -> dict[str, int]:
    groups = _axis_groups(regions, axis)
    negative, positive = axis
    predecessors = {group: set() for group in groups.values()}
    for name, region in regions.items():
        for edge in region[CONNECTIONS]:
            source, target = groups[name], groups[edge[TARGET]]
            if edge[DIRECTION] == positive:
                predecessors[target].add(source)
            elif edge[DIRECTION] == negative:
                predecessors[source].add(target)

    # 같은 단계에 놓일 수 있는 그룹을 모두 배치한 뒤 다음 단계로 넘어간다.
    remaining = set(predecessors)
    order = {}
    while remaining:
        ready = sorted(group for group in remaining if not predecessors[group] & remaining)
        if not ready:
            raise ValueError("월드맵의 연결 방향과 상대 배치가 충돌합니다.")
        for group in ready:
            order[group] = len(order)
        remaining.difference_update(ready)
    offset = order[groups[origin]]
    return {name: order[group] - offset for name, group in groups.items()}


def layout_regions(regions: dict, origin: str) -> dict[str, tuple[int, int]]:
    """기준 지역을 (0, 0)에 둔다. 도달 불가·방향 충돌·중복 좌표는 부분 결과 없이 거부한다."""
    _check_reachability(regions, origin)
    columns, rows = (_axis_positions(regions, origin, axis) for axis in AXES)
    positions = {name: (columns[name], rows[name]) for name in regions}
    if len(set(positions.values())) != len(positions):
        raise ValueError("월드맵의 서로 다른 맵 배치가 겹칩니다.")
    return positions


def edge_position(board: dict, direction: str, offset: int | str) -> tuple[int, int]:
    """변의 시작점에서 잰 좌표를 반환한다. 중앙은 짝수 길이에서 큰 쪽이며 명시한 값은 보정하지 않는다."""
    width, height = board[COLUMNS], board[ROWS]
    if offset == CENTER:
        offset = (width if direction in (NORTH, SOUTH) else height) // 2
    return {
        WEST: (0, offset),
        EAST: (width - 1, offset),
        NORTH: (offset, 0),
        SOUTH: (offset, height - 1),
    }[direction]


def on_edge(board: dict, cell: dict, direction: str) -> bool:
    """모서리는 양쪽 변에 속한다. 범위를 벗어난 좌표나 모르는 방향은 거부한다."""
    x, y = point(cell)
    width, height = board[COLUMNS], board[ROWS]
    if not (0 <= x < width and 0 <= y < height) or direction not in COMPASS:
        return False
    offset = x if direction in (NORTH, SOUTH) else y
    return (x, y) == edge_position(board, direction, offset)


def adjacent_to_side(origin: dict, width: int, height: int, cell: dict, direction: str) -> bool:
    """직사각형의 지정한 변 바로 바깥 한 칸만 허용한다. 모서리 대각선은 제외한다."""
    if direction not in COMPASS or width <= 0 or height <= 0:
        return False
    left, top = point(origin)
    x, y = point(cell)
    dx, dy = FACING_VECTORS[COMPASS[direction]]
    # 바깥 후보를 한 칸 안으로 옮기면 해당 변 위에 있어야 한다.
    inward = dict(column=x - left - dx, row=y - top - dy)
    return on_edge(dict(columns=width, rows=height), inward, direction)
