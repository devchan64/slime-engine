type PlaqueBounds = {x:number; y:number; halfWidth:number};
type MarkPosition = {x:number; y:number};

/** 같은 높이의 순번과 차단 표시를 모두 피하는 가장 가까운 수평 위치를 고른다. */
export function resolveTurnPlaquePosition(anchor:number, bottom:number, halfWidth:number, plaqueHeight:number,
  pixel:number, placed:readonly PlaqueBounds[], marks:readonly MarkPosition[], markHalfWidth:number, markHalfHeight:number):number {
  const adjacent = placed.filter(other => Math.abs(other.y - bottom) < plaqueHeight + pixel);
  const clearance = (other:PlaqueBounds) => other.halfWidth + halfWidth + pixel;
  const overlappingMarks = marks.filter(mark => mark.y + markHalfHeight >= bottom - plaqueHeight && mark.y - markHalfHeight <= bottom);
  const markClearance = halfWidth + markHalfWidth;
  const candidates = [anchor, ...adjacent.flatMap(other => [other.x - clearance(other), other.x + clearance(other)]),
    ...overlappingMarks.flatMap(mark => [mark.x - markClearance, mark.x + markClearance])];
  return candidates.sort((a,b) => Math.abs(a-anchor)-Math.abs(b-anchor))
    .find(candidate => adjacent.every(other => Math.abs(candidate-other.x)+0.001 >= clearance(other)) &&
      overlappingMarks.every(mark => Math.abs(candidate-mark.x)+0.001 >= markClearance)) ?? anchor;
}
