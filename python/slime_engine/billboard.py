"""렌더러의 빌보드 기준점과 아랫변 중심을 논리 격자로 변환한다."""

from collections.abc import Iterator
from math import ceil, floor

from .geometry import rectangle_cells

ANCHOR_MODE = "billboardAnchorMode"
ANCHOR_X = "anchorX"
ANCHOR_Y = "anchorY"
FOOTPRINT_COLUMNS = "groundFootprintColumns"
FOOTPRINT_ROWS = "groundFootprintRows"
POSITION = "position"
BLOCKS_MOVEMENT = "billboardBlocksMovement"
MOVEMENT_FIELDS = (FOOTPRINT_COLUMNS, FOOTPRINT_ROWS, BLOCKS_MOVEMENT)
PLACEMENT_ANCHOR = "billboardPlacementAnchor"
TOP = "top"
BOTTOM = "bottom"
PLACEMENT_ANCHORS = (TOP, BOTTOM)
INTERSECTION = "tile-intersection"
BOTTOM_CENTER = "tile-bottom-center"
CONTACT_MODES = (INTERSECTION, BOTTOM_CENTER)
EDGE_TOLERANCE = 1e-8


def display_record(obj: dict, shared: dict) -> dict:
    """공용 속성을 우선한 표시 사본을 만든다. 수동 앵커는 공용 값만으로 표시 방향을 정한다."""
    record = obj | shared
    record.setdefault(BLOCKS_MOVEMENT, False)
    if shared.get(ANCHOR_MODE) in CONTACT_MODES:
        record[PLACEMENT_ANCHOR] = TOP if shared[ANCHOR_Y] < 0.5 else BOTTOM
    return record


def blocked_cells(obj: dict, properties: dict | None = None) -> Iterator[tuple[int, int]]:
    """차단하는 경우에만 원본 위치부터 열 우선으로 점유 칸을 반환한다. 접지 보정은 제외한다."""
    if properties is None:
        properties = obj
    if properties.get(BLOCKS_MOVEMENT):
        yield from rectangle_cells(obj[POSITION], properties[FOOTPRINT_COLUMNS], properties[FOOTPRINT_ROWS])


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
