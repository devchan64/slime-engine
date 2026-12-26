"""정수 비율 계산과 확률에 따라 추가되는 이동 비용. 잔액과 난수 상태는 호출자가 소유한다."""

from collections.abc import Callable, Iterable
from enum import Enum, auto
from typing import NamedTuple

BASIS_POINTS = 10_000
BATTLE_STEP_AP = 1
CARRY_OVER_POLICY = 2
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


class FollowUp(Enum):
    GUARANTEED = auto()
    CONDITIONAL = auto()
    UNAVAILABLE = auto()


def follow_up_availability(balance: int, minimum: int, maximum: int, action_cost: int) -> FollowUp:
    """이동 비용 범위로 후속 행동 가능성을 분류한다. 추첨이나 잔액 변경은 하지 않는다."""
    if balance >= maximum + action_cost:
        return FollowUp.GUARANTEED
    if balance >= minimum + action_cost:
        return FollowUp.CONDITIONAL
    return FollowUp.UNAVAILABLE


class StepCharge(NamedTuple):
    cost: int
    balance_after: int
    roll: int | None
    extra: int


def charge_step(balance: int, rule: dict, draw: Callable[[], int]) -> StepCharge | None:
    """기본 비용이 부족하면 추첨 없이 None을 반환한다. 추가 비용은 잔액을 음수로 만들 수 있다."""
    base = rule[BASE_COST]
    if balance < base:
        return None
    roll, extra = roll_extra_cost(rule, draw)
    total = base + extra
    return StepCharge(total, balance - total, roll, extra)


def recovered_ap(balance: int, maximum: int, penalty: int, *, policy: int | None) -> int:
    """정책 2는 음수 잔액도 이월한다. 이전 저장본과 미등록 정책은 최대치에서 페널티를 뺀다."""
    if policy != CARRY_OVER_POLICY:
        return max(0, maximum - penalty)
    gain = max(0, maximum // 2 - penalty)
    return min(maximum, balance + gain)


def scale_amount(amount: int, basis_points: int, *, units_per_point: int = 1) -> int:
    """배율을 적용한 후 결과 단위로 한 번만 내린다. 원본이 0.01점이고 결과가 정수 점수라면 100을 지정한다."""
    if units_per_point <= 0:
        raise ValueError("결과 한 단위에 해당하는 원본 단위 수는 양수여야 합니다.")
    return amount * basis_points // (BASIS_POINTS * units_per_point)


def scale_amount_nearest(amount: int, basis_points: int) -> int:
    """원본 단위에서 가장 가까운 정수로 반올림한다. 정확한 중간값은 큰 정수를 선택한다."""
    return (amount * basis_points + BASIS_POINTS // 2) // BASIS_POINTS
