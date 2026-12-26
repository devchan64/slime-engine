"""야외 배치물의 점유 칸과 통행 경계, 결계탑 주변의 출발 칸을 판정한다."""

from collections.abc import Iterable, Iterator, Set

from .billboard import FOOTPRINT_COLUMNS, FOOTPRINT_ROWS, POSITION, blocked_cells
from .facing import DOWN, FACING_VECTORS, LEFT, RIGHT, UP
from .geometry import center_row_edge, point

OBJECT_KIND = "kind"
WARD_TOWER = "ward-tower"
TOWER_NEIGHBORS = tuple(FACING_VECTORS[key] for key in (DOWN, RIGHT, UP, LEFT))
OBJECTS = "objects"
CENTER_BARRIER_SIZE = (3, 2)
TEXTURE = "textureKey"


def _attributes(obj: dict, properties: dict) -> dict:
    """텍스처 등록값이 개별 오브젝트의 속성보다 우선한다."""
    return obj | properties.get(obj.get(TEXTURE), {})


def object_obstacles(obj: dict, properties: dict) -> Iterator[tuple[int, int]]:
    yield from blocked_cells(obj, _attributes(obj, properties))


def field_blocked_edges(objects: Iterable[dict], properties: dict | None = None) -> set[frozenset[tuple[int, int]]]:
    """필드의 3×2 오브젝트는 셀 차단 여부와 무관하게 가운데 통로를 양방향 막는다."""
    edges = set()
    for obj in objects:
        attrs = _attributes(obj, properties) if properties is not None else obj
        if (attrs.get(FOOTPRINT_COLUMNS), attrs.get(FOOTPRINT_ROWS)) == CENTER_BARRIER_SIZE:
            edges.add(frozenset(center_row_edge(obj[POSITION], *CENTER_BARRIER_SIZE)))
    return edges


def tower_cells(objects: Iterable[dict]) -> set[tuple[int, int]]:
    """결계탑은 장식의 통행 설정과 무관하게 원점 한 칸을 점유한다."""
    return {point(obj[POSITION]) for obj in objects if obj[OBJECT_KIND] == WARD_TOWER}


def tower_start(tower: tuple[int, int], walkable: Set[tuple[int, int]]) -> tuple[int, int] | None:
    """아래, 오른쪽, 위, 왼쪽 순으로 첫 통행 칸을 찾는다. 모두 막히면 출발할 수 없다."""
    x, y = tower
    for dx, dy in TOWER_NEIGHBORS:
        candidate = x + dx, y + dy
        if candidate in walkable:
            return candidate
    return None
