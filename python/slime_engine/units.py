"""전투와 표시에서 공유하는 체급과 격자 점유 규칙."""

from .geometry import square_cells

SIZE = "sizeClass"
APPEARANCE = "appearance"
GIANT = "giant"
SMALL = "small"
MEDIUM = "medium"
LARGE = "large"
HUGE = "huge"
SIZE_RANK = {SMALL: 0, MEDIUM: 1, LARGE: 2, HUGE: 3}


def resolve_size(size: str | None, appearance: str | None) -> str:
    """체급을 생략한 이전 기록에서는 거인을 대형으로, 나머지를 중형으로 읽는다."""
    return size or (LARGE if appearance == GIANT else MEDIUM)


def battle_unit_size(unit: dict) -> str:
    return resolve_size(unit.get(SIZE), unit.get(APPEARANCE))


def size_rank(unit: dict) -> int:
    """실제 전투에서는 미등록 체급을 거부한다."""
    return SIZE_RANK[battle_unit_size(unit)]


def footprint_width(size: str) -> int:
    """야외와 이전 표시 API에서는 미등록 체급도 한 칸으로 취급한다."""
    return 2 if size in (LARGE, HUGE) else 1


def footprint(unit: dict, position: dict, board: dict) -> set[tuple[int, int]]:
    """전투 체급을 확인한 뒤 오른쪽·아래 경계를 보정한 점유 칸을 반환한다."""
    size = battle_unit_size(unit)
    if size not in SIZE_RANK:
        raise KeyError(size)
    return square_cells(position, board, footprint_width(size))


def battle_unit_cells(unit: dict, position: dict, definition: dict) -> set[tuple[int, int]]:
    """이전 표시 API의 체급 호환 규칙을 적용한다."""
    return square_cells(position, definition, footprint_width(battle_unit_size(unit)))
