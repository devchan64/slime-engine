/** 한 포인터의 드래그를 추적하는 입력 상태. */
export type MapPointerGesture = {
  currentPointerIdentifier:number;
  currentStartPositionX:number;
  currentStartPositionY:number;
  currentDragOccurred:boolean;
};
/** 같은 포인터의 이동만 상태에 반영한다. 다른 포인터이면 false를 반환한다. */
export function updateMapPointerGesture(currentGestureState:MapPointerGesture,currentPointerIdentifier:number,currentPointerPositionX:number,currentPointerPositionY:number,currentDragThreshold:number):boolean {
  if(currentGestureState.currentPointerIdentifier!==currentPointerIdentifier)return false;
  if(Math.hypot(currentPointerPositionX-currentGestureState.currentStartPositionX,currentPointerPositionY-currentGestureState.currentStartPositionY)>=currentDragThreshold)
    currentGestureState.currentDragOccurred=true;
  return true;
}
