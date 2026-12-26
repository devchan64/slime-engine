"""전투에서 기준 칸의 맨해튼 거리로 기본 공격과 스킬의 사거리를 판정한다."""

from collections.abc import Callable, Iterable

from .billboard import POSITION
from .geometry import grid_distance, within_range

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
