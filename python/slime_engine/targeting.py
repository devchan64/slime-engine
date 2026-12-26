"""전투에서 기준 칸의 맨해튼 거리로 기본 공격과 스킬의 사거리를 판정한다."""

from collections.abc import Callable, Iterable

from .billboard import POSITION
from .geometry import grid_distance, within_range
from .spawn import SIDE
from .terrain import ELEVATIONS, adjacent_height_step

UNIT_ID = "id"
HP = "hp"
PROTECTED_BY_ID = "protectedById"
PROTECTING_ID = "protectingId"
ATTACK_RANGE = "range"
MINIMUM_RANGE = "minimumRange"
MAXIMUM_RANGE = "maximumRange"


def skill_range(skill: dict) -> tuple[int, int]:
    return skill[MINIMUM_RANGE], skill[MAXIMUM_RANGE]


def in_attack_range(unit: dict, origin: dict, target: dict) -> bool:
    """이동 전이나 예상 도착 칸에서 대상의 위치만 검사한다. 생존·진영은 호출자가 확인한다."""
    return within_range(grid_distance(origin, target[POSITION]), *unit[ATTACK_RANGE])


def preferred_target(
    actor: dict, targets: Iterable[dict], *, priority: Callable[[dict], str] | None = None,
) -> dict:
    """비어 있지 않은 후보에서 사거리 안의 가장 가까운 대상을 고른다.

    모두 사거리 밖이면 가장 가까운 대상을 반환한다. 동률이면 priority가 작은 순서,
    지정하지 않으면 입력 순서를 유지한다.
    """
    origin = actor[POSITION]
    minimum, maximum = actor[ATTACK_RANGE]

    def rank(target: dict) -> tuple[bool, int, str]:
        steps = grid_distance(origin, target[POSITION])
        return not within_range(steps, minimum, maximum), steps, priority(target) if priority else ""

    return min(targets, key=rank)


def guard_adjacent(guard: dict, ward: dict, battlefield: dict) -> bool:
    """체급과 무관하게 두 기준 칸의 상하좌우 인접과 한 단계 이내의 고도 차를 확인한다."""
    return adjacent_height_step(guard[POSITION], ward[POSITION], battlefield[ELEVATIONS])


def intercepting_guard(units: Iterable[dict], target: dict, battlefield: dict) -> dict | None:
    """공격 가능한 대상과 서로 연결된 생존 아군 중 대신 맞을 호위자를 찾는다. 연결은 수정하지 않는다."""
    guard_id = target.get(PROTECTED_BY_ID)
    if not guard_id:
        return None
    for guard in units:
        if (
            guard[UNIT_ID] == guard_id
            and guard.get(PROTECTING_ID) == target[UNIT_ID]
            and guard[HP]
            and guard[SIDE] == target[SIDE]
            and guard_adjacent(guard, target, battlefield)
        ):
            return guard
    return None
