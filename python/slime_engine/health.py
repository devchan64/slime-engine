"""실제 체력을 0.01 HP 단위로 비교하고 저장용 내림값과 전투용 올림값으로 변환한다."""

from fractions import Fraction
from typing import NamedTuple

HP_SCALE = 100


class HealthState(NamedTuple):
    """현재 체력은 0.01 HP 단위, 최대 체력은 정수 HP 단위다. 표시용 올림값은 판정에 쓰지 않는다."""

    current_hundredths: int
    maximum_hp: int

    @property
    def depleted(self) -> bool:
        return self.current_hundredths <= 0

    @property
    def full(self) -> bool:
        return self.current_hundredths >= self.maximum_hp * HP_SCALE


class StoredHealth(NamedTuple):
    whole: int
    remainder: int


def stored_health(hundredths: int, maximum_hp: int) -> StoredHealth:
    """초과 회복을 버리고 정수 HP와 0~99의 잔여분으로 나눈다."""
    if type(hundredths) is not int or hundredths < 0:
        raise ValueError("내부 HP는 0 이상의 0.01 단위 정수여야 합니다.")
    if type(maximum_hp) is not int or maximum_hp <= 0:
        raise ValueError("최대 HP는 양의 정수여야 합니다.")
    bounded = min(hundredths, maximum_hp * HP_SCALE)
    return StoredHealth(*divmod(bounded, HP_SCALE))


class BattleHealth(NamedTuple):
    displayed: int
    offset: int


def battle_health(hundredths: int) -> BattleHealth:
    """0 이상의 실제 체력을 올림한 HP와 올림으로 늘어난 0.01 HP 단위 차이로 나눈다."""
    displayed = (hundredths + HP_SCALE - 1) // HP_SCALE
    return BattleHealth(displayed, displayed * HP_SCALE - hundredths)


def exact_health(displayed: int, offset: int = 0) -> int:
    """오프셋 없는 이전 전투는 정수 HP로 읽고, 쓰러진 뒤 남은 오프셋은 무시한다."""
    return max(0, displayed * HP_SCALE - offset)


def damage_loss(current_hundredths: int, damage: int) -> int:
    """정수 피해 중 실제로 잃는 체력만 0.01 HP 단위로 돌려준다. 초과 피해는 흡수 대상에서 제외한다."""
    return min(current_hundredths, damage * HP_SCALE)


def effective_recovery(current_hundredths: int, maximum_hp: int, amount_hundredths: int) -> int:
    """현재 체력이 정수 최대 HP 이내일 때 실제로 회복 가능한 양을 0.01 HP 단위로 계산한다."""
    return min(maximum_hp * HP_SCALE - current_hundredths, amount_hundredths)


def health_ratio(current_hundredths: int, maximum_hp: int) -> Fraction:
    """0.01 HP 단위 현재 체력을 양의 정수 최대 HP와 비교한다. 표시값으로 올리지 않는다."""
    return Fraction(current_hundredths, maximum_hp * HP_SCALE)
