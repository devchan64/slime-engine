

/** 겹친 앞쪽 지형만 흐리게 하며 대상이 이동하거나 사라지면 원래 불투명도로 복원한다. */
export const FIELD_OCCLUSION_ALPHA = 0.4;

export function shouldFadeFieldOccluder(currentOccluderBounds,currentOccluderDepth,currentActorBounds,currentActorDepth){
 return currentOccluderDepth>currentActorDepth&&currentOccluderBounds.x<currentActorBounds.x+currentActorBounds.width&&currentOccluderBounds.x+currentOccluderBounds.width>currentActorBounds.x&&currentOccluderBounds.y<currentActorBounds.y+currentActorBounds.height&&currentOccluderBounds.y+currentOccluderBounds.height>currentActorBounds.y;
}

export const FIELD_OCCLUSION_SAMPLE_COUNT = 24;

export const FIELD_OCCLUSION_ALPHA_THRESHOLD = 32;

/** 투명 여백과 지형 면 밖을 제외한 실제 겹침을 검사한다. */
export function containsFieldOcclusionPoint(currentPolygonPoints,currentPointValue){
 let currentInsideValue=false;
 for(let currentPointIndex=0,currentPreviousIndex=currentPolygonPoints.length-1;currentPointIndex<currentPolygonPoints.length;currentPreviousIndex=currentPointIndex++){
  const currentStartPoint=currentPolygonPoints[currentPointIndex],currentEndPoint=currentPolygonPoints[currentPreviousIndex];
  if((currentStartPoint.y>currentPointValue.y)!==(currentEndPoint.y>currentPointValue.y)&&currentPointValue.x<(currentEndPoint.x-currentStartPoint.x)*(currentPointValue.y-currentStartPoint.y)/(currentEndPoint.y-currentStartPoint.y)+currentStartPoint.x)currentInsideValue=!currentInsideValue;
 }
 return currentInsideValue;
}
