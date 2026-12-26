"""초 단위 시각을 사용하는 분당 회복 규칙. 실제 회복량과 저장은 호출자가 결정한다."""

from typing import NamedTuple

SECONDS_PER_MINUTE = 60


class RecoveryWindow(NamedTuple):
    minutes: int
    settled_at: float


def recovery_window(start: float, now: float, *, deadline: float | None = None) -> RecoveryWindow:
    """기한까지 온전히 지난 분만 정산한다. 시각이 역행해도 시작점을 앞당기지 않는다."""
    end = now if deadline is None else min(now, deadline)
    minutes = max(0, int((end - start) // SECONDS_PER_MINUTE))
    return RecoveryWindow(minutes, start + minutes * SECONDS_PER_MINUTE)
