"""기본 비용에 확률적으로 추가 비용이 붙는 이동 규칙. 잔액과 난수 상태는 호출자가 소유한다."""

from collections.abc import Callable, Iterable
from typing import NamedTuple

BASIS_POINTS = 10_000
BASE_COST = "baseCost"
EXTRA_COST = "extraCost"
CHANCE = "extraChanceBasisPoints"


class CostForecast(NamedTuple):
    minimum: int
    maximum: int
    weighted: int


def forecast_step(rule: dict) -> CostForecast:
    """경로 비교에서 반올림하지 않도록 기대 비용은 1만 배 정수로 유지한다."""
    base, extra, chance = rule[BASE_COST], rule[EXTRA_COST], rule[CHANCE]
    return CostForecast(
        base + (extra if chance == BASIS_POINTS else 0),
        base + (extra if chance else 0),
        base * BASIS_POINTS + extra * chance,
    )


def forecast_path(rules: Iterable[dict]) -> CostForecast:
    minimum = maximum = weighted = 0
    for rule in rules:
        step = forecast_step(rule)
        minimum += step.minimum
        maximum += step.maximum
        weighted += step.weighted
    return CostForecast(minimum, maximum, weighted)


def roll_extra_cost(rule: dict, draw: Callable[[], int]) -> tuple[int | None, int]:
    """추첨값과 적용할 추가 비용을 반환한다. 확률이 0이면 생략하고 100%여도 한 번 추첨한다."""
    chance = rule[CHANCE]
    if not chance:
        return None, 0
    roll = draw()
    return roll, rule[EXTRA_COST] if roll < chance else 0


def scale_amount(amount: int, basis_points: int) -> int:
    """원본 단위를 유지하고 비율을 적용한 뒤 한 번만 내림한다."""
    return amount * basis_points // BASIS_POINTS
