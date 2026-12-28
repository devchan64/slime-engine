"""방어력 및 방어 태세를 적용해 한 번의 명중 피해를 계산한다."""

from fractions import Fraction
from itertools import accumulate
from math import prod
from typing import NamedTuple

from .costs import BASIS_POINTS, scale_amount


def resolve_hit_damage(
    attack: int, defense: int, guarding: bool, *,
    minimum_damage: int, guard_divisor: int,
    attack_units_per_point: int = 1, attack_basis_points: int = BASIS_POINTS,
    defense_multiplier: int = 1, defense_basis_points: int = BASIS_POINTS,
    guard_reduction_basis_points: int | None = None,
) -> int:
    """공격 원본과 정수 방어력에 각각 배율을 적용하고 따로 내린 뒤 차감한다.

    공격 원본이 0.01점 단위이면 attack_units_per_point에 100을 준다.
    호위 배수는 방어 비율을 내리기 전에, 방어 태세는 차감 후에 적용한다.
    """
    attack = scale_amount(attack, attack_basis_points, units_per_point=attack_units_per_point)
    defense = scale_amount(defense * defense_multiplier, defense_basis_points)
    damage = max(minimum_damage, attack - defense)
    if guard_reduction_basis_points is not None:
        if guarding or not 0 <= guard_reduction_basis_points <= BASIS_POINTS:
            raise ValueError("방어 감소율은 0~10000이며 나눗셈 방어와 함께 적용할 수 없습니다.")
        return max(minimum_damage, damage * (BASIS_POINTS - guard_reduction_basis_points) // BASIS_POINTS)
    return max(minimum_damage, damage // guard_divisor) if guarding else damage


class DamageBounds(NamedTuple):
    minimum: int
    maximum: int


def damage_bounds(maximum: int, randomized: bool) -> DamageBounds:
    """양의 피해 상한에서 추첨 없이 양 끝을 포함한 범위를 반환한다."""
    return DamageBounds(1 if randomized else maximum, maximum)


class Risk(NamedTuple):
    expected: Fraction
    knockout: Fraction


def damage_risk(caps: list[int], hp: int, randomized: bool) -> Risk:
    """독립 공격의 기대 피해와 쓰러질 확률을 계산한다. 각 공격은 1부터 상한까지 균등하거나 상한 고정이다."""
    maximum = sum(caps)
    if not randomized:
        return Risk(Fraction(maximum), Fraction(maximum >= hp))

    minimum = len(caps)
    expected = Fraction(maximum + minimum, 2)
    if maximum < hp or minimum >= hp:
        return Risk(expected, Fraction(minimum >= hp))

    # counts[i]는 누적 피해가 i인 생존 경우의 수다. 이미 쓰러진 경우는 다음 공격에서 제외한다.
    counts = [1]
    for cap in caps:
        prefix = list(accumulate(counts, initial=0))
        counts = [
            prefix[min(total, len(counts))] - prefix[max(0, total - cap)]
            for total in range(min(hp, len(counts) + cap))
        ]
    return Risk(expected, 1 - Fraction(sum(counts), prod(caps)))
