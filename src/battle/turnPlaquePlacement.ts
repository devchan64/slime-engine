type PlaqueBounds = {x:number; y:number; halfWidth:number};
type MarkPosition = {x:number; y:number};
export type TurnPlaqueBody = {key:string; x:number; halfWidth:number; top:number; bottom:number};

/** 같은 투영 좌표계에서 표식 하단 높이를 유지하고 충돌하지 않는 가장 가까운 중심 X를 반환한다.
 * pixel은 화면 1px에 해당하는 거리다. 소유자의 머리 높이는 호출자가 이미 반영한다.
 */
export function resolveTurnPlaquePosition(anchor:number, bottom:number, halfWidth:number, plaqueHeight:number,
  pixel:number, placed:readonly PlaqueBounds[], marks:readonly MarkPosition[], markHalfWidth:number, markHalfHeight:number,
  bodies:readonly TurnPlaqueBody[] = [], ownerKey?:string):number {
  const top = bottom - plaqueHeight;
  const exclusions: {x:number; radius:number}[] = [];
  for (const other of placed) {
    if (Math.abs(other.y - bottom) < plaqueHeight + pixel)
      exclusions.push({x:other.x, radius:other.halfWidth + halfWidth + pixel});
  }
  for (const mark of marks) {
    if (mark.y + markHalfHeight >= top && mark.y - markHalfHeight <= bottom)
      exclusions.push({x:mark.x, radius:halfWidth + markHalfWidth});
  }
  for (const body of bodies) {
    if (body.key === ownerKey || body.bottom + pixel < top || body.top - pixel > bottom) continue;
    exclusions.push({x:body.x, radius:halfWidth + body.halfWidth + pixel});
  }
  const free = (x:number) => exclusions.every(zone => Math.abs(x-zone.x) + 0.001 >= zone.radius);
  if (free(anchor)) return anchor;
  // 겹치는 금지 구간의 가장 바깥쪽 경계도 후보에 넣어 연쇄 충돌을 피한다.
  const edges = exclusions.flatMap(zone => [zone.x - zone.radius, zone.x + zone.radius]);
  return edges.sort((a,b) => Math.abs(a-anchor)-Math.abs(b-anchor)).find(free) ?? anchor;
}
