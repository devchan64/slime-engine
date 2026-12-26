"""렌더러의 빌보드 기준점과 아랫변 중심을 논리 격자로 변환한다."""

from math import ceil, floor

ANCHOR_MODE = "billboardAnchorMode"
ANCHOR_X = "anchorX"
ANCHOR_Y = "anchorY"
FOOTPRINT_COLUMNS = "groundFootprintColumns"
FOOTPRINT_ROWS = "groundFootprintRows"
INTERSECTION = "tile-intersection"
BOTTOM_CENTER = "tile-bottom-center"
CONTACT_MODES = (INTERSECTION, BOTTOM_CENTER)
EDGE_TOLERANCE = 1e-8


def contact_offsets(properties: dict) -> tuple[tuple[float, float], ...]:
    """점유 원점에 대한 오프셋이다. 교차점 방식은 수동 이동 전 기준점도 검사한다."""
    mode = properties.get(ANCHOR_MODE)
    if mode not in CONTACT_MODES:
        return ()

    x, y = properties[ANCHOR_X], properties[ANCHOR_Y]
    if mode == BOTTOM_CENTER:
        return ((x + y - 1, y - x),)

    columns = properties.get(FOOTPRINT_COLUMNS, 1)
    rows = properties.get(FOOTPRINT_ROWS, 1)
    column = 0.5 if columns == 1 else columns - 1
    row = 0.5 if rows == 1 else rows - 1
    return (column, row), (column + x + y, row + y - x)


def _touching_indices(coordinate: float) -> range:
    """정수는 셀 중심이다. 반정수 경계에서는 부동소수점 오차를 허용해 양쪽을 포함한다."""
    first = ceil(coordinate - 0.5 - EDGE_TOLERANCE)
    last = floor(coordinate + 0.5 + EDGE_TOLERANCE)
    return range(first, last + 1)


def contact_cells(origin: tuple[int, int], properties: dict) -> set[tuple[int, int]]:
    """추가 접지 칸만 반환한다. 경계 침범을 판정할 수 있도록 음수 좌표도 보존한다."""
    column, row = origin
    return {
        (x, y)
        for dx, dy in contact_offsets(properties)
        for x in _touching_indices(column + dx)
        for y in _touching_indices(row + dy)
    }
