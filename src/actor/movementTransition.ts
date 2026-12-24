/** 최대 약 3.7%만 목표를 넘는 약한 ease-out-back 탄성이다. */
const TILE_MOVEMENT_OVERSHOOT_STRENGTH = 1;

/** 목표를 살짝 지난 뒤 복귀하며 종료 시 논리 셀에 정확히 맞춘다. */
export function calculateTileMovementProgress(linearMovementProgress: number): number {
  const clampedMovementProgress = Math.max(0, Math.min(1, linearMovementProgress));
  if (clampedMovementProgress === 0 || clampedMovementProgress === 1) return clampedMovementProgress;
  const shiftedMovementProgress = clampedMovementProgress - 1;
  return 1 + (TILE_MOVEMENT_OVERSHOOT_STRENGTH + 1) * shiftedMovementProgress ** 3
    + TILE_MOVEMENT_OVERSHOOT_STRENGTH * shiftedMovementProgress ** 2;
}

/** 정지 시간은 제외하고 세 칸 걷기 루프의 완료 지점부터 다시 시작한다. */
export function resumeWalkingPhase(currentRenderTime: number, previousTrackStart: number,
  previousAnimationStart: number, previousSegmentCount: number, segmentDuration: number, cycleDuration: number): number {
  const completedWalkingDuration = previousTrackStart - previousAnimationStart
    + previousSegmentCount * segmentDuration;
  const completedWalkingPhase = completedWalkingDuration % cycleDuration;
  return currentRenderTime - (Math.abs(completedWalkingPhase - cycleDuration) < 1e-7 ? 0 : completedWalkingPhase);
}

type GroundPoint = {x:number;y:number;depth:number};

/** 위치만 보간하고 발과 그림자는 이동 구간의 두 바닥보다 앞에 그린다. */
export function sampleGroundSegment(from:GroundPoint,to:GroundPoint,progress:number):GroundPoint {
  return {
    x:from.x+(to.x-from.x)*progress,
    y:from.y+(to.y-from.y)*progress,
    depth:Math.max(from.depth,to.depth),
  };
}
