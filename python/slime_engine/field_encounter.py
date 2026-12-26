"""필드 조우와 정찰 계산. 참가 자격, 난수 추첨과 결과 저장은 호출자가 담당한다."""

from collections.abc import Iterable, Sequence
from typing import NamedTuple

from .billboard import POSITION
from .geometry import grid_distance
from .targeting import UNIT_ID

BASE_RANGE = "baseRange"
RANGE_PER_LEVEL = "rangePerLevel"
MAXIMUM_RANGE = "maximumRange"
EXPLORATION_BASE = "baseSuccessPercent"
EXPLORATION_BONUS = "levelSuccessBonus"
EXPLORATION_LIMIT = "maximumSuccessPercent"
MINIMUM_LEVEL = "minimumLevel"
TILES = "tiles"
BASE_PERCENT = "basePercent"
LEVEL_BONUS = "levelBonusPercent"
DISTANCE_PENALTY = "distancePenaltyPercent"
REPEAT_BONUS = "repeatBonusPercent"
REPEAT_DISTANCE_PENALTY = "repeatDistancePenaltyPercent"
MAXIMUM_PERCENT = "maximumPercent"


def within_field_range(origin: dict, target: dict, radius: int) -> bool:
    """기준 칸 사이의 맨해튼 거리로 판정한다. 같은 칸과 반경 경계를 포함한다."""
    return grid_distance(origin, target) <= radius


def nearest_aggressor(origin: dict, candidates: Iterable[tuple[dict, int]]) -> dict | None:
    """(몬스터, 선공 반경) 중 반경에 들어온 가장 가까운 개체를 고른다. 동률이면 ID 순이다."""
    selected = None
    best = None
    for monster, radius in candidates:
        distance = grid_distance(origin, monster[POSITION])
        if distance > radius:
            continue
        rank = distance, monster[UNIT_ID]
        if best is None or rank < best:
            selected, best = monster, rank
    return selected


def scouting_range(level: int, ranges: Iterable[dict]) -> int:
    """현재 레벨에서 열린 가장 긴 사거리를 반환한다. 사용 가능한 구간이 없으면 ValueError다."""
    return max(entry[TILES] for entry in ranges if level >= entry[MINIMUM_LEVEL])


def scouting_chance(level: int, tiles: int, attempts: int, odds: dict) -> int:
    """거리 감점 후 반복 보너스는 0 이상으로 제한하고 최종 백분율에 상한을 적용한다."""
    base = odds[BASE_PERCENT] + level * odds[LEVEL_BONUS] - tiles * odds[DISTANCE_PENALTY]
    bonus = max(0, odds[REPEAT_BONUS] - tiles * odds[REPEAT_DISTANCE_PENALTY])
    return min(odds[MAXIMUM_PERCENT], max(0, base + attempts * bonus))


class CountBand(NamedTuple):
    minimum: int
    maximum: int | None


def count_band(count: int, minimums: Sequence[int]) -> CountBand:
    """오름차순 하한표에서 양 끝을 포함하는 구간을 구한다. 마지막 구간은 상한이 없다."""
    lower = max(n for n in minimums if n <= count)
    upper = next((n - 1 for n in minimums if n > count), None)
    return CountBand(lower, upper)


def exploration_range(level: int, policy: dict) -> int:
    """0레벨 기준 거리와 레벨당 증가량을 적용한 뒤 상한에서 멈춘다."""
    base = policy.get(BASE_RANGE, 1)
    gain = policy.get(RANGE_PER_LEVEL, 1)
    if any(type(value) is not int or value < 0 for value in (base, gain)):
        raise ValueError("탐색 기본 거리와 증가량은 0 이상의 정수여야 합니다.")
    return min(policy[MAXIMUM_RANGE], base + level * gain)


def exploration_chance(level: int, policy: dict) -> int:
    """1레벨 기본 성공률에 추가 레벨 보너스를 적용한 정수 백분율을 반환한다."""
    return min(policy[EXPLORATION_LIMIT], policy[EXPLORATION_BASE] + (level - 1) * policy[EXPLORATION_BONUS])


def risk_grade(
    allies: int, enemies: int, *, denominator: int, boundaries: Sequence[int],
    grades: Sequence[str], highest: str, unknown: str,
) -> str:
    """적 전력 비율을 반올림 없이 비교한다. 경계와 같으면 상위 구간으로 넘어간다.

    아군 전력이 0일 때 적 전력이 있으면 최고 위험, 양쪽 모두 0이면 미상이다.
    """
    if not allies:
        return highest if enemies else unknown
    for name, bound in zip(grades, boundaries, strict=True):
        if enemies * denominator < allies * bound:
            return name
    return highest
