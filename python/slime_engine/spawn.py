"""진영별 시작 칸을 중복 없이 추첨한다."""

from copy import deepcopy
from functools import lru_cache
from random import SystemRandom

from .billboard import POSITION
from .geometry import BLOCKED, COLUMNS, ROWS, point
from .units import battle_unit_size, footprint, footprint_width, size_rank

SIDE = "side"
SPAWN_SUFFIX = "Spawns"

BATTLE_POSITION_RANDOMIZER = SystemRandom()
SPAWNS = {"ally": "allySpawns", "enemy": "enemySpawns"}


def select_battle_positions(current_field_definition, current_ally_count, current_enemy_count):
    """아군부터 추첨하며 후보 목록을 변경하지 않는다. 진영 간 중복도 오류다."""
    selected = {}
    occupied = set()
    for (side, key), count in zip(SPAWNS.items(), (current_ally_count, current_enemy_count)):
        candidates = current_field_definition[key]
        if type(count) is not int or count < 1:
            raise ValueError(f"전투 참가 수는 양의 정수여야 합니다: {side}")
        if count > len(candidates):
            raise ValueError(f"전투 참가 수가 시작 가능 타일 수를 초과합니다: {side}")
        cells = {point(candidate) for candidate in candidates}
        if len(cells) != len(candidates):
            raise ValueError(f"시작 가능 타일에 중복이 있습니다: {side}")
        selected[side] = deepcopy(BATTLE_POSITION_RANDOMIZER.sample(candidates, count))
        if cells & occupied:
            raise ValueError("양 진영의 시작 가능 타일이 겹칩니다.")
        occupied.update(cells)
    return selected


def find_placement(items: list, blocked: set, candidates, footprint) -> tuple | None:
    """입력 순서대로 첫 완전 배치를 찾는다. 실패하면 None, 빈 편성이면 빈 튜플을 반환한다.

    candidates(item)은 선호 순서대로 후보를 제공하고 footprint(item, position)은
    점유 좌표 집합을 반환한다. 같은 상태를 재사용하므로 두 함수는 입력을 변경하지 않는다.
    """
    @lru_cache(maxsize=None)
    def place(index, taken):
        if index == len(items):
            return ()
        item = items[index]
        for position in candidates(item):
            cells = footprint(item, position)
            if cells & taken:
                continue
            rest = place(index + 1, taken | cells)
            if rest is not None:
                return (position, *rest)
        return None

    return place(0, frozenset(blocked))


def blocked_anchors(board: dict, blocked: set, footprint) -> list[dict]:
    """점유 영역이 차단 셀과 하나라도 겹치는 기준점을 행 우선으로 반환한다."""
    result = []
    for row in range(board[ROWS]):
        for column in range(board[COLUMNS]):
            position = dict(column=column, row=row)
            if footprint(position) & blocked:
                result.append(position)
    return result


def spawn_positions(source: dict) -> dict[str, list[dict]]:
    """원본의 진영별 좌표 순서를 유지해 전투용 위치 사본을 만든다."""
    return {key: [dict(column=x, row=y) for x, y in source[key]] for key in SPAWNS.values()}


def _formation_candidates(board: dict, unit: dict):
    """현재 위치를 우선한다. 체급보다 작은 전장에는 유효한 기준점이 없다."""
    width = footprint_width(battle_unit_size(unit))
    columns, rows = board[COLUMNS], board[ROWS]
    if width > min(columns, rows):
        return
    side = unit[SIDE]
    # 과거 저장본의 별도 진영은 기존 접미사로 후보 목록을 찾는다.
    key = SPAWNS[side] if side in SPAWNS else side + SPAWN_SUFFIX
    for position in (unit[POSITION], *board[key]):
        x, y = point(position)
        if 0 <= x < columns and 0 <= y < rows:
            yield position


def plan_formation(board: dict, units: list[dict]) -> list[tuple[dict, dict]] | None:
    """큰 체급부터 완전 배치를 찾는다. 입력은 변경하지 않으며 실패하면 None을 반환한다."""
    ordered = sorted(units, key=size_rank, reverse=True)
    blocked = {point(cell) for cell in board[BLOCKED]}
    positions = find_placement(
        ordered, blocked,
        lambda unit: _formation_candidates(board, unit),
        lambda unit, position: footprint(unit, position, board),
    )
    return None if positions is None else list(zip(ordered, positions))
