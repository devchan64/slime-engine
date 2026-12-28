"""행동 후보와 예약 반응을 판정한다. 조회는 상태와 난수를 보존하고 실행은 명시적으로 받은 상태와 콜백만 사용한다."""
from collections.abc import Callable
from enum import Enum
from fractions import Fraction
from typing import TypeVar

from .combat import damage_risk

from .geometry import COLUMN, ROW, cardinal_step, point


def action_power(base: int, levels_since_unlock: int, growth: int, cap: int | None = None) -> int:
    """해금한 액션의 위력을 기준점 단위로 계산한다."""
    if levels_since_unlock < 0:
        raise ValueError("아직 해금하지 않은 액션입니다.")
    power = base + levels_since_unlock * growth
    return power if cap is None else min(power, cap)


def adjacent_cells(origin: dict) -> list[dict]:
    """경계와 점유를 검사하기 전의 후보를 오른쪽부터 시계 방향으로 반환한다."""
    x, y = point(origin)
    return [{COLUMN: x + dx, ROW: y + dy} for dx, dy in ((1, 0), (0, 1), (-1, 0), (0, -1))]


def clear_line(origin: dict, target: dict, reach: int, *,
               occupied: set[tuple[int, int]], permits_step: Callable[[dict, dict], bool]) -> bool:
    """정확히 지정한 거리의 직선상에서 중간 칸 점유와 마지막 간선을 포함한 통행을 확인한다."""
    x, y = point(origin)
    tx, ty = point(target)
    dx, dy = tx - x, ty - y
    if reach < 1 or (dx and dy) or abs(dx) + abs(dy) != reach:
        return False
    previous = origin
    for step in range(1, reach + 1):
        cell = {COLUMN: x + step * (dx // reach), ROW: y + step * (dy // reach)}
        if step < reach and point(cell) in occupied:
            return False
        if not permits_step(previous, cell):
            return False
        previous = cell
    return True


def perpendicular_pair(origin: dict, first: dict, second: dict) -> bool:
    """두 칸 모두 인접하고 서로 다른 축에 있을 때만 참이다."""
    a = cardinal_step(origin, first)
    b = cardinal_step(origin, second)
    return a is not None and b is not None and a[0] * b[0] + a[1] * b[1] == 0


def reacts_to_attack(reserved_id: str | None, attacker_id: str, origin: dict, attacker: dict) -> bool:
    return reserved_id is not None and reserved_id == attacker_id and cardinal_step(origin, attacker) is not None


def reacts_to_entry(watched: dict | None, destination: dict, *, hostile: bool) -> bool:
    """자발적 이동의 각 걸음 직후 호출한다. 밀치기 등 강제 이동은 호출 대상에서 제외한다."""
    return hostile and watched is not None and watched == destination


class ActionBlocker(str, Enum):
    RECOVERY = 'recovery'
    REQUIREMENTS = 'requirements'
    AP = 'ap'
    TARGET = 'target'


def action_blocker(balance: int, cost: int, *, recovery: int = 0,
                   eligible: bool = True, has_target: bool = True) -> ActionBlocker | None:
    """여러 조건이 겹쳐도 미리보기와 자동 선택에 같은 불가 사유를 반환한다."""
    if recovery > 0:
        return ActionBlocker.RECOVERY
    if not eligible:
        return ActionBlocker.REQUIREMENTS
    if balance < cost:
        return ActionBlocker.AP
    if not has_target:
        return ActionBlocker.TARGET
    return None


def spend_ap(balance: int, cost: int) -> int:
    """한 명령의 확정 비용을 한 번만 차감한다. 음수 비용과 초과 지출은 거절한다."""
    if cost < 0 or balance < cost:
        raise ValueError('invalid action cost')
    return balance - cost


def reserve_reaction(state: dict, field: str, trigger: object, *,
                     recovery_field: str | None = None, rest_turns: int = 0) -> None:
    """예약 직후부터 다음 자기 턴 시작까지도 한 구간으로 센다."""
    if rest_turns < 0 or (rest_turns and (not recovery_field or recovery_field == field)):
        raise ValueError('invalid reaction recovery')
    state[field] = trigger
    if rest_turns:
        state[recovery_field] = rest_turns + 1


def expire_reactions(state: dict, fields: tuple[str, ...], recovery_fields: tuple[str, ...]) -> None:
    """자기 턴 시작 시 남은 예약을 취소하고 대기 카운터를 한 번씩 줄인다."""
    for field in fields:
        state.pop(field, None)
    for field in recovery_fields:
        remaining = state.pop(field, 0) - 1
        if remaining > 0:
            state[field] = remaining


Target = TypeVar('Target')


def resolve_hits(primary: Target, secondary: tuple[Target, ...], *, alive: Callable[[Target], bool],
                 hit: Callable[[Target, bool], Target]) -> Target:
    """검증된 첫 대상부터 순차 타격한다. 후속 타격 직전 생존을 다시 확인하고 첫 실제 피격자를 돌려준다."""
    recipient = hit(primary, False)
    for target in secondary:
        if alive(target):
            hit(target, True)
    return recipient


def action_effects(*, followup: bool, damage: int, finish: Callable[[], None],
                   on_hit: Callable[[], None]) -> None:
    """행동 종료 처리는 한 번, 양의 피해에 대한 피격 효과는 매 타격에 적용한다."""
    if not followup:
        finish()
    if damage > 0:
        on_hit()


def hit_value(hp: int, maximum: int, randomized: bool, *, knockout_value: int) -> Fraction:
    """남은 HP까지만 유효 피해로 세고 처치 확률에 호출자가 지정한 가치를 더한다."""
    risk = damage_risk([maximum], hp, randomized)
    if not randomized:
        effective = min(maximum, hp)
    elif maximum <= hp:
        effective = risk.expected
    else:
        effective = hp - Fraction(hp * (hp - 1), 2 * maximum)
    return effective + risk.knockout * knockout_value


def attack_value(primary: Fraction, *, secondary: Fraction = Fraction(),
                 split_penalty: int = 0, guard_penalty: int = 0,
                 follow_up: Fraction = Fraction(), primary_hp: int) -> Fraction:
    """분산 공격·방어 포기 비용을 빼고 같은 대상에 대한 후속 공격의 중복 평가를 제한한다."""
    return primary + secondary - split_penalty - guard_penalty + min(follow_up, max(0, primary_hp - primary))
