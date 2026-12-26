"""정수 비율, 성장 비용과 확률 이동 비용. 잔액과 난수 상태는 호출자가 소유한다."""

from collections.abc import Callable, Iterable
from enum import Enum, auto
from operator import index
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


def attribute_limit(
    attribute_units: int, *, base: int, gain_per_point: int, units_per_point: int,
) -> int:
    """기준 능력치 대비 증감량에 점당 증가분을 곱한 뒤 한 번만 내리고 기본 한도에 더한다."""
    if units_per_point <= 0:
        raise ValueError("능력치 1점의 단위 수는 양수여야 합니다.")
    return base + attribute_units * gain_per_point // units_per_point


def maximum_ap(
    attribute_units: int, *, base_ap: int, units_per_point: int, weight_grams: int, grams_per_ap: int,
    gain_per_point: int = 1, minimum_ap: int = 0,
) -> int:
    """능력치 증가분과 장비 감점을 따로 내린 뒤 최종 행동력 하한을 적용한다."""
    if type(gain_per_point) is not int or gain_per_point < 0 or type(minimum_ap) is not int or minimum_ap < 0:
        raise ValueError("점당 증가분과 최소 행동력은 0 이상의 정수여야 합니다.")
    if type(grams_per_ap) is not int or grams_per_ap <= 0:
        raise ValueError("AP 1당 장비 무게는 양수여야 합니다.")
    limit = attribute_limit(attribute_units, base=base_ap, gain_per_point=gain_per_point, units_per_point=units_per_point)
    return max(minimum_ap, limit - weight_grams // grams_per_ap)


def recover_action_points(
    balance: int, maximum: int, penalty: int, *, recovery_basis_points: int, carry_over: bool,
) -> int:
    """회복량만 내림해 페널티를 빼고, 이월할 때는 음수 잔액도 유지한다."""
    if type(carry_over) is not bool:
        raise ValueError("잔액 이월 여부는 불리언이어야 합니다.")
    if type(recovery_basis_points) is not int or not 0 <= recovery_basis_points <= BASIS_POINTS:
        raise ValueError("회복률은 0~10000 사이의 정수여야 합니다.")
    gain = max(0, maximum * recovery_basis_points // BASIS_POINTS - penalty)
    starting_balance = balance if carry_over else 0
    return min(maximum, starting_balance + gain)


def recovered_ap(balance: int, maximum: int, penalty: int, *, policy: int | None) -> int:
    """구버전 호출 호환용이다. 새 호출은 recover_action_points에 비율과 이월 여부를 넘긴다."""
    if policy != CARRY_OVER_POLICY:
        return max(0, maximum - penalty)
    return recover_action_points(balance, maximum, penalty, recovery_basis_points=BASIS_POINTS // 2, carry_over=True)


def scale_amount(amount: int, basis_points: int, *, units_per_point: int = 1) -> int:
    """배율을 적용한 후 결과 단위로 한 번만 내린다. 원본이 0.01점이고 결과가 정수 점수라면 100을 지정한다."""
    if units_per_point <= 0:
        raise ValueError("결과 한 단위에 해당하는 원본 단위 수는 양수여야 합니다.")
    return amount * basis_points // (BASIS_POINTS * units_per_point)


def scale_amount_nearest(amount: int, basis_points: int) -> int:
    """원본 단위에서 가장 가까운 정수로 반올림한다. 정확한 중간값은 큰 정수를 선택한다."""
    return (amount * basis_points + BASIS_POINTS // 2) // BASIS_POINTS


def scale_amount_up(amount: int, *, numerator: int, denominator: int) -> int:
    """정수 금액에 분수 배율을 곱한 뒤 한 번만 올린다. 분모는 양수여야 한다."""
    if denominator <= 0:
        raise ValueError("비용 배율의 분모는 양수여야 합니다.")
    return -(-amount * numerator // denominator)


def relative_rates(
    counts: dict[str, int], *, base: int, minimum: int, maximum: int,
) -> dict[str, int]:
    """평균 대비 집계량에 기준 배율을 적용한다. 총합이 0이면 모든 항목에 기준값을 쓴다."""
    total = sum(counts.values())
    if not total:
        return dict.fromkeys(counts, base)

    rates = {}
    for key, count in counts.items():
        # 평균을 먼저 반올림하면 작은 집계에서 배율이 달라진다. 정확히 절반이면 올린다.
        numerator = base * count * len(counts)
        rounded = (2 * numerator + total) // (2 * total)
        rates[key] = max(minimum, min(maximum, rounded))
    return rates


class GrowthCurve(Enum):
    LINEAR = "linear"
    QUADRATIC = "quadratic"


def _validate_growth_policy(divisor: int, curve: GrowthCurve) -> None:
    if not isinstance(curve, GrowthCurve):
        raise ValueError("지원하지 않는 성장 비용 곡선입니다.")
    if type(divisor) is not int or divisor <= 0:
        raise ValueError("성장 비용의 제수는 양의 정수여야 합니다.")


def growth_cost(count: int, *, divisor: int, curve: GrowthCurve = GrowthCurve.QUADRATIC) -> int:
    """이미 성장한 횟수에서 다음 한 단계의 비용을 구한다. 단계보다 낮은 비용은 허용하지 않는다."""
    if type(count) is not int or count < 0:
        raise ValueError("성장 횟수는 0 이상의 정수여야 합니다.")
    _validate_growth_policy(divisor, curve)
    step = count + 1
    if curve is GrowthCurve.LINEAR:
        return step
    return max(step, step * step // divisor)


def cumulative_growth_cost(steps: int, *, divisor: int, curve: GrowthCurve = GrowthCurve.QUADRATIC) -> int:
    """기준치보다 낮은 성장은 0으로 본다. 각 단계에서 내린 비용의 합을 제수 한 주기만으로 구한다."""
    steps = index(steps)
    _validate_growth_policy(divisor, curve)
    if steps <= 0:
        return 0
    if curve is GrowthCurve.LINEAR:
        return steps * (steps + 1) // 2
    linear = min(steps, divisor)
    total = linear * (linear + 1) // 2
    if steps <= divisor:
        return total

    # 제수 다음 단계부터는 제곱식이 우세하다. 단계별 내림으로 버리는 나머지는 제수마다 반복된다.
    def square_sum(n: int) -> int:
        return n * (n + 1) * (2 * n + 1) // 6

    cycles, tail = divmod(steps - divisor, divisor)
    period = divisor if cycles else tail
    remainders = [step * step % divisor for step in range(1, period + 1)]
    discarded = cycles * sum(remainders) + sum(remainders[:tail])
    return total + (square_sum(steps) - square_sum(divisor) - discarded) // divisor
