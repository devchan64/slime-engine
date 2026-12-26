"""필드 조우와 정찰 계산. 참가 자격, 난수 추첨과 결과 저장은 호출자가 담당한다."""

from collections.abc import Iterable, Sequence
from typing import NamedTuple

from .billboard import POSITION
from .geometry import grid_distance
from .targeting import UNIT_ID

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
