"""전투 사거리, 공격 대상, 호위자와 회복 행동을 판정한다."""

from collections.abc import Callable, Iterable
from fractions import Fraction
from typing import NamedTuple

from .billboard import POSITION
from .geometry import grid_distance, within_range
from .health import HP_SCALE
from .spawn import SIDE
from .terrain import ELEVATIONS, adjacent_height_step

UNIT_ID = "id"
HP = "hp"
PROTECTED_BY_ID = "protectedById"
PROTECTING_ID = "protectingId"
AP_COST = "apCost"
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


RecoveryChoice = tuple[str, dict, dict]


def preferred_recovery(
    choices: Iterable[RecoveryChoice], *, restored: Callable[[dict, dict], int],
) -> RecoveryChoice | None:
    """실행 가능한 (스킬 ID, 스킬, 대상) 중 실제 회복량이 가장 큰 행동을 고른다.

    restored는 스킬과 대상을 받아 초과 회복을 제외한 양을 같은 단위로 반환한다.
    동률이면 AP 비용, 대상 ID, 스킬 ID가 작은 순서로 선택한다. 후보가 없으면 None이다.
    """
    def rank(choice: RecoveryChoice) -> tuple[int, int, str, str]:
        action_id, skill, target = choice
        return -restored(skill, target), skill[AP_COST], target[UNIT_ID], action_id

    return min(choices, key=rank, default=None)


class AttackOption(NamedTuple):
    damage: int
    ap_cost: int
    action_id: str
    action: str | tuple[str, dict, dict]


def preferred_attack(options: Iterable[AttackOption], recipient_hundredths: int) -> AttackOption | None:
    """실제 피격자의 체력을 넘지 않는 최대 정수 피해를 고른다.

    모두 초과하면 피해량을 무시한다. 동률은 AP 비용, 행동 ID, 입력 순서로 풀고
    후보가 없으면 None을 반환한다. 공격을 실행하거나 피해를 추첨하지 않는다.
    """
    def rank(option: AttackOption) -> tuple[bool, int, int, str]:
        exceeds_hp = option.damage * HP_SCALE > recipient_hundredths
        return exceeds_hp, 0 if exceeds_hp else -option.damage, option.ap_cost, option.action_id

    return min(options, key=rank, default=None)


class SkillTarget(NamedTuple):
    unit: dict
    steps: int
    priority: Fraction | int = 0


def preferred_skill_target(candidates: Iterable[SkillTarget]) -> dict | None:
    """사용 가능한 대상 중 우선순위 값, 거리, ID가 작은 순서로 고른다. 빈 입력은 None이다."""
    def rank(candidate: SkillTarget) -> tuple[Fraction | int, int, str]:
        return candidate.priority, candidate.steps, candidate.unit[UNIT_ID]

    selected = min(candidates, key=rank, default=None)
    return selected.unit if selected is not None else None
