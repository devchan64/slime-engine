"""도시 지형 원본의 통행과 고도만 해석한다. 건물과 장식 점유는 호출자가 추가한다."""

from types import MappingProxyType

from .geometry import COLUMNS, ROWS
from .terrain import ELEVATIONS, ElevationGridError, elevation_grid, is_map_elevation, validate_elevation_shape

CITY_ID = "cityId"
TERRAIN_ROWS = "terrainRows"
PAVING = "p"
BLOCKED_CODES = frozenset("whqb")
TERRAIN_CODES = MappingProxyType({
    "d": "dry-soil-branches",
    "s": "stone",
    "g": "grass",
    PAVING: "paving",
    "w": "water",
    "h": "shallow-water",
    "q": "deep-water",
    "r": "reed-bed",
    "v": "gravel",
    "b": "boulder",
})


def city_elevations(data: dict) -> list[list[int]]:
    """도시 고도표는 0~20 정수 배열만 받는다. 생략과 이전 문서의 null은 평지로 읽는다."""
    columns, rows = data.get(COLUMNS), data.get(ROWS)
    heights = data.get(ELEVATIONS)
    if heights is None:
        return elevation_grid({}, columns, rows)
    validate_elevation_shape(heights, columns, rows)
    for row in heights:
        if not isinstance(row, list) or not all(map(is_map_elevation, row)):
            raise ElevationGridError("도시 고도 오류")
    return [row.copy() for row in heights]


def city_grid(data: dict) -> tuple[set[tuple[int, int]], list[list[int]]]:
    """크기와 등록 지형을 확인한 뒤 지형 차단 칸과 고도 사본을 반환한다."""
    columns, rows = data.get(COLUMNS), data.get(ROWS)
    if type(columns) is not int or type(rows) is not int or columns <= 0 or rows <= 0:
        raise ValueError("도시 크기 오류")
    terrain = data.get(TERRAIN_ROWS)
    if not isinstance(terrain, list) or len(terrain) != rows:
        raise ValueError("도시 지형 행 오류")
    blocked = set()
    for y, row in enumerate(terrain):
        if not isinstance(row, str) or len(row) != columns or not set(row) <= TERRAIN_CODES.keys():
            raise ValueError("도시 지형 행 오류")
        blocked.update((x, y) for x, code in enumerate(row) if code in BLOCKED_CODES)
    return blocked, city_elevations(data)
