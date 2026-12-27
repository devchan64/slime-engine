/** 칸 경계에서도 같은 속도를 유지한다. 경로 끝을 지나거나 뒤로 튀지 않는다. */
export function calculateTileMovementProgress(linearMovementProgress: number): number {
  return Math.max(0, Math.min(1, linearMovementProgress));
}

/** 정지 시간만 제외한다. 이전 호출 형식의 주기 인자는 무시하고 반복은 시트에 맡긴다. */
export function resumeWalkingPhase(currentRenderTime: number, previousTrackStart: number,
  previousAnimationStart: number, previousSegmentCount: number, segmentDuration: number, _legacyCycleDuration?: number): number {
  const walked = previousTrackStart - previousAnimationStart + previousSegmentCount * segmentDuration;
  return currentRenderTime - walked;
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

// 구간의 양 끝에서만 속도를 조정한다. 범위를 넘으면 원래 위치와 속도에 합류한다.
const WALK_RAMP_FRACTION = 0.2;
const CONTACT_SPEED_REDUCTION = 0.32;
const FULL_PHASE = Math.PI * 2;

/** 앞 구간을 잘라낼 때 이미 결정한 회전과 감속을 보존한다.
 * 종점 감속에 들어간 뒤 연장되면 그 칸에서 감속을 마치고 다시 출발한다. */
export function walkingStops(points: GroundPoint[], retained: boolean[], segmentProgress: number, framesPerTile = 0) {
  const stops = retained.slice();
  const join = Math.max(0, stops.length - 1);
  for (let index = join; index < points.length; index++) {
    const before = points[index - 1], here = points[index], after = points[index + 1];
    if (!before || !after) {
      stops[index] = true;
      continue;
    }
    const incomingX = here.x - before.x, incomingY = here.y - before.y;
    const outgoingX = after.x - here.x, outgoingY = after.y - here.y;
    const dot = incomingX * outgoingX + incomingY * outgoingY;
    const cross = incomingX * outgoingY - incomingY * outgoingX;
    // 마지막 셀을 이미 표시했다면 경로 연장으로 그 자세를 중간에 바꾸지 않는다.
    const finalFrame = Number.isSafeInteger(framesPerTile) && framesPerTile > 1 ? 1 / framesPerTile : 0;
    const braking = index === join && index === 1 && segmentProgress >= 1 - Math.max(finalFrame, WALK_RAMP_FRACTION);
    stops[index] = braking || dot <= 0 || Math.abs(cross) > dot * 1e-6;
  }
  return stops;
}

/** 시작 속도 0에서 선형 구간으로 연결한다. 끝점에서도 같은 곡선을 반대로 사용한다. */
function easeFromRest(progress: number) {
  if (progress >= WALK_RAMP_FRACTION) return progress;
  const remaining = 1 - progress / WALK_RAMP_FRACTION;
  return progress * (1 - remaining * remaining);
}

/** 프레임 교체 전후에 변위를 분산해 같은 자세를 유지하는 동안의 미끄러짐을 줄인다.
 * 한 칸에 정수 프레임이 들어갈 때만 적용해 칸 경계와 서버 확정 시각을 보존한다. */
export function walkingProgress(progress: number, stops: boolean[], index: number, framesPerTile: number) {
  const linear = calculateTileMovementProgress(progress);
  if (linear === 0 || linear === 1) return linear;
  let position = linear;
  if (stops[index] && linear < WALK_RAMP_FRACTION) position = easeFromRest(linear);
  if (stops[index + 1] && linear > 1 - WALK_RAMP_FRACTION) position = 1 - easeFromRest(1 - linear);
  if (Number.isSafeInteger(framesPerTile) && framesPerTile > 0) {
    const frequency = FULL_PHASE * framesPerTile;
    position += CONTACT_SPEED_REDUCTION * Math.sin(frequency * position) / frequency;
  }
  return position;
}

/** 이동 중인 한 칸에서 발을 고정할 때 필요한 투영 좌표와 경계 정보. */
export type WalkingContact = {
  leavingStop: boolean;
  approachingStop: boolean;
  turningOut: boolean;
  /** 방향을 바꾸는 경계에서 1, 한 셀 밖에서는 0이다. */
  turnWeight: number;
  shiftX: number;
  shiftY: number;
};

// 양끝 30%에서만 접지를 풀고 중앙 40%에서는 지면 변위를 모두 반영한다.
const CONTACT_RELEASE_FRACTION = 0.3;

function smoothContactWeight(progress: number) {
  const fraction = Math.max(0, Math.min(1, progress));
  return fraction * fraction * (3 - 2 * fraction);
}

/** 셀 중앙 시각의 지면을 기준으로 현재 투영 변위를 상쇄한다.
 * 교체 직전에 보정을 풀어 다음 셀로 넘어갈 때 위치가 튀지 않게 한다.
 * 정지 중이거나 한 칸과 프레임 경계가 맞지 않으면 보정하지 않는다. */
export function sampleWalkingContact(points: GroundPoint[], stops: boolean[], elapsedSegments: number,
  framesPerTile: number, startsAtTurn: boolean): WalkingContact | undefined {
  const index = Math.floor(elapsedSegments);
  if (!Number.isSafeInteger(framesPerTile) || framesPerTile < 1 || !points[index] || !points[index+1]) return;
  const progress = elapsedSegments - index;
  const frameTime = progress * framesPerTile;
  const frameIndex = Math.floor(frameTime);
  const phase = frameTime - frameIndex;
  const middle = (frameIndex + 0.5) / framesPerTile;
  const difference = walkingProgress(middle, stops, index, framesPerTile)
    - walkingProgress(progress, stops, index, framesPerTile);
  const weight = smoothContactWeight(Math.min(phase, 1 - phase) / CONTACT_RELEASE_FRACTION);
  const leavingStop = stops[index] && frameIndex === 0;
  const approachingStop = stops[index+1] && frameIndex === framesPerTile - 1;
  const turningOut = leavingStop && (index > 0 || startsAtTurn);
  const turningIn = approachingStop && index + 2 < points.length;
  const turnWeight = turningOut ? smoothContactWeight(1 - phase) : turningIn ? smoothContactWeight(phase) : 0;
  return {
    leavingStop, approachingStop, turningOut, turnWeight,
    shiftX: (points[index+1].x - points[index].x) * difference * weight,
    shiftY: (points[index+1].y - points[index].y) * difference * weight,
  };
}
