/** 기본 점유 크기에 건물별 픽셀 보정을 더한다. */
export function calculateBuildingDisplaySize(currentBaseWidth:number,currentImageWidth:number,currentImageHeight:number,currentWidthAdjustment=0,currentHeightAdjustment=0) {
 if(![currentBaseWidth,currentImageWidth,currentImageHeight,currentWidthAdjustment,currentHeightAdjustment].every(Number.isFinite)||currentBaseWidth<=0||currentImageWidth<=0||currentImageHeight<=0)throw Error('건물 표시 크기 입력 오류');
 const currentAdjustedWidth=currentBaseWidth+currentWidthAdjustment;
 const currentAdjustedHeight=currentBaseWidth*currentImageHeight/currentImageWidth+currentHeightAdjustment;
 if(currentAdjustedWidth<=0||currentAdjustedHeight<=0)throw Error('건물 표시 크기는 양수여야 합니다.');
 return {width:currentAdjustedWidth,height:currentAdjustedHeight};
}

import type {SurfacePosition as Position} from '@slime/engine/surface';

// 화면 전면부터 시계 방향으로 점유 영역의 꼭짓점을 나열한다.
/** 건물 점유 셀의 원점·폭·높이와 90도 회전 횟수에 따라 전후좌우 모서리를 구한다. */
export function buildingViewCorners(origin:Position,width:number,height:number,rotation:number){
 const left=origin.column-.5,top=origin.row-.5,right=left+width,bottom=top+height;
 const corners=[{column:right,row:bottom},{column:left,row:bottom},{column:left,row:top},{column:right,row:top}];
 const front=(4-rotation%4)%4;
 return {front:corners[front],left:corners[(front+1)%4],right:corners[(front+3)%4],back:corners[(front+2)%4]};
}
