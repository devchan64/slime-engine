"""야외 필드의 교량 전체를 지면과 대조한다. 재질과 등록 형식은 발행자가 검사한다."""

from .geometry import COLUMN, COLUMNS, END, ROW, ROWS, START, point
from .terrain import (
    BRIDGES, ELEVATION, ELEVATIONS, MAX_MAP_ELEVATION, elevation_value, enumerate_bridge_cells,
    is_bridge_span, validate_bridge_clearance, validate_elevation_shape,
)

BRIDGE_ID = "id"


def validate_bridge_bounds(start: dict, end: dict, columns: int, rows: int) -> None:
    """상판을 열거하기 전에 양 끝 좌표부터 검사한다."""
    if any(type(size) is not int or size <= 0 for size in (columns, rows)):
        raise ValueError("교량 맵 크기 오류")
    for cell in (start, end):
        if not isinstance(cell, dict) or set(cell) != {COLUMN, ROW}:
            raise ValueError("교량 좌표 형식 오류")
        x, y = point(cell)
        if type(x) is not int or type(y) is not int or not (0 <= x < columns and 0 <= y < rows):
            raise ValueError("교량 좌표가 맵 범위를 벗어났습니다.")


def validate_bridge_height_grid(heights: list, columns: int, rows: int) -> None:
    try:
        validate_elevation_shape(heights, columns, rows)
    except ValueError as error:
        raise ValueError("교량 지면 높이 격자와 맵 크기가 다릅니다.") from error


def _validate_span(bridge: dict, columns: int, rows: int) -> None:
    start, end = bridge.get(START), bridge.get(END)
    validate_bridge_bounds(start, end, columns, rows)
    if not is_bridge_span(point(start), point(end), require_deck=True):
        raise ValueError("교량은 중간 상판이 있는 직선 구간이어야 합니다.")
    elevation = bridge.get(ELEVATION)
    if type(elevation) is not int or not 1 <= elevation <= MAX_MAP_ELEVATION:
        raise ValueError("교량 상판 높이는 1~20 정수여야 합니다.")


def validate_field_bridges(surface: dict) -> None:
    """야외 원본의 진입점과 상판은 한 교량만 소유한다. 지면과 입력 목록은 수정하지 않는다."""
    bridges = surface.get(BRIDGES, [])
    if not isinstance(bridges, list):
        raise ValueError("교량은 목록이어야 합니다.")
    if not bridges:
        return
    columns, rows = surface.get(COLUMNS), surface.get(ROWS)
    heights = surface.get(ELEVATIONS)
    validate_bridge_height_grid(heights, columns, rows)
    identifiers = set()
    occupied = set()
    for bridge in bridges:
        if not isinstance(bridge, dict) or not isinstance(bridge.get(BRIDGE_ID), str) or not bridge[BRIDGE_ID]:
            raise ValueError("교량 ID 오류")
        if bridge[BRIDGE_ID] in identifiers:
            raise ValueError("교량 ID가 중복되었습니다.")
        identifiers.add(bridge[BRIDGE_ID])
        _validate_span(bridge, columns, rows)
        cells = enumerate_bridge_cells(bridge)
        for index, cell in enumerate(cells):
            x, y = point(cell)
            if (x, y) in occupied:
                raise ValueError("교량 구간이나 진입점이 겹칩니다.")
            occupied.add((x, y))
            try:
                ground = elevation_value(heights[y][x])
            except ValueError as error:
                raise ValueError("교량 지면 높이는 정수여야 합니다.") from error
            validate_bridge_clearance(ground, bridge[ELEVATION], endpoint=index in (0, len(cells) - 1))
