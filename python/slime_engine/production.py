"""제작 품질 계산. 재료의 사용 가능 여부와 등급별 점수는 호출자가 결정한다."""

from collections.abc import Iterable, Sequence
from fractions import Fraction
from typing import NamedTuple


class MaterialScore(NamedTuple):
    quantity: int
    quality: int | Fraction


class QualitySlot(NamedTuple):
    weight: int
    materials: Sequence[MaterialScore]


def production_quality(slots: Iterable[QualitySlot]) -> Fraction | None:
    """슬롯 안에서는 수량으로, 슬롯 사이에서는 기여도로 가중한다. 총 기여도가 0이면 품질이 없다."""
    weighted = Fraction(0)
    total_weight = 0
    for slot in slots:
        quantity = sum(item.quantity for item in slot.materials)
        if quantity <= 0:
            raise ValueError("재료 슬롯의 총수량은 양수여야 합니다.")
        score = sum(item.quantity * item.quality for item in slot.materials)
        weighted += Fraction(score, quantity) * slot.weight
        total_weight += slot.weight
    return weighted / total_weight if total_weight else None
