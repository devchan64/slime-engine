"""방어력 및 방어 태세를 적용해 한 번의 명중 피해를 계산한다."""

from fractions import Fraction
from itertools import accumulate
from math import prod
from typing import NamedTuple

def resolve_hit_damage(attack, defense, guarding, *, minimum_damage, guard_divisor):
    damage = max(minimum_damage, attack - defense)
    return max(minimum_damage, damage // guard_divisor) if guarding else damage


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
