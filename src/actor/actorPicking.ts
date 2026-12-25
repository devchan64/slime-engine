import type {SurfacePosition as Position} from '@slime/engine/surface';

/** 월드 픽셀 경계와 표시 깊이를 논리 셀에 연결하는 선택 영역. */
export type ActorPickRegion = {
  position: Position; depth: number; left: number; right: number; top: number; bottom: number;
};

/** 포인터를 포함하는 개체를 앞에서부터 순환 선택한다. 이동 가능한 바닥은 마지막 후보이며 개체가 없으면 null이다. */
export function pickActorPosition(pointerWorldPoint: {x: number; y: number}, visibleActorRegions: ActorPickRegion[],
  previousSelectedPosition: Position | null, reachableSurfacePosition: Position | null = null): Position | null {
  const matchedActorRegions = visibleActorRegions.filter(currentActorRegion =>
    pointerWorldPoint.x >= currentActorRegion.left && pointerWorldPoint.x <= currentActorRegion.right
    && pointerWorldPoint.y >= currentActorRegion.top && pointerWorldPoint.y <= currentActorRegion.bottom)
    .sort((firstActorRegion, secondActorRegion) => secondActorRegion.depth - firstActorRegion.depth
      || firstActorRegion.position.row - secondActorRegion.position.row
      || firstActorRegion.position.column - secondActorRegion.position.column);
  const uniqueActorPositions = matchedActorRegions.map(currentActorRegion => currentActorRegion.position)
    .filter((currentActorPosition, currentActorIndex, allActorPositions) => allActorPositions.findIndex(
      otherActorPosition => otherActorPosition.column === currentActorPosition.column
        && otherActorPosition.row === currentActorPosition.row) === currentActorIndex);
  if (!uniqueActorPositions.length) return null;
  // 이동 가능한 바닥이 유닛 이미지에 가려져도 같은 위치를 다시 눌러 선택할 수 있다.
  if (reachableSurfacePosition && !uniqueActorPositions.some(currentActorPosition =>
    currentActorPosition.column === reachableSurfacePosition.column && currentActorPosition.row === reachableSurfacePosition.row))
    uniqueActorPositions.push(reachableSurfacePosition);
  const previousActorIndex = uniqueActorPositions.findIndex(currentActorPosition =>
    currentActorPosition.column === previousSelectedPosition?.column && currentActorPosition.row === previousSelectedPosition.row);
  return {...uniqueActorPositions[(previousActorIndex + 1) % uniqueActorPositions.length]};
}

// 유효 대상이 아닌 유닛을 누른 경우 기존 선택을 유지하고 빈 바닥은 선택을 해제한다.
/** 대상 셀을 반환한다. 대상이 아닌 개체는 undefined로 기존 선택을 유지하고 빈 곳은 null로 해제한다. */
export function pickBattleTarget(point: {x:number; y:number}, regions: ActorPickRegion[],
  previous: Position | null, surface: Position | null, targets: ReadonlySet<string>): Position | null | undefined {
  const eligible = (p: Position) => targets.has(`${p.column},${p.row}`);
  const actor = pickActorPosition(point, regions.filter(r => eligible(r.position)), previous);
  if (actor) return actor;
  if (pickActorPosition(point, regions, null)) return undefined;
  return surface && eligible(surface) ? surface : null;
}
