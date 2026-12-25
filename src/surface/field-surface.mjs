import {TERRAIN_STAIR_COUNT} from '../core/render-constants.mjs';
export {TERRAIN_STAIR_COUNT} from '../core/render-constants.mjs';
/** 게임과 검수가 함께 사용하는 고도·투영 계약. 엔진과 DOM에 의존하지 않는다. */
export {ENGINE_VERSION as FIELD_SURFACE_VERSION} from '../version.mjs';
import {FIELD_RENDER_METRICS} from '../core/render-constants.mjs';
export {FIELD_RENDER_METRICS} from '../core/render-constants.mjs';
export {findBridgeSurface,canTraverseBridgeEdge,validateBridgeSurfaces} from './terrain-bridges.mjs';
import {findBridgeSurface} from './terrain-bridges.mjs';
const SMOOTH_CITY_ROAD_MAPS=new Set(['saltford']);
export function readSurfaceHeight(currentCellPosition,currentMapSurface){
 if(currentMapSurface.heightSource)return readSurfaceHeight(currentMapSurface.heightSource.position(currentCellPosition),currentMapSurface.heightSource.surface);
 return findBridgeSurface(currentCellPosition,currentMapSurface)?.elevation??readGroundSurfaceHeight(currentCellPosition,currentMapSurface);
}
export function readGroundSurfaceHeight(currentCellPosition,currentMapSurface){
 if(currentCellPosition.column<0||currentCellPosition.row<0||currentCellPosition.column>=currentMapSurface.columns||currentCellPosition.row>=currentMapSurface.rows)return 0;
 if(currentMapSurface.heightSource)return readGroundSurfaceHeight(currentMapSurface.heightSource.position(currentCellPosition),currentMapSurface.heightSource.surface);
 return currentMapSurface.elevations?.[currentCellPosition.row]?.[currentCellPosition.column]??0;
}
export function rotateSurfacePosition(currentCellPosition,currentQuarterTurns=0){
 let currentColumnValue=currentCellPosition.column,currentRowValue=currentCellPosition.row;
 for(let currentTurnIndex=0;currentTurnIndex<((currentQuarterTurns%4)+4)%4;currentTurnIndex++)[currentColumnValue,currentRowValue]=[-currentRowValue,currentColumnValue];
 return {column:currentColumnValue,row:currentRowValue};
}
export function projectSurfaceVertex(currentVertexPosition,currentRenderOptions){
 const currentRotatedPosition=rotateSurfacePosition(currentVertexPosition,currentRenderOptions.rotation??0);
 return {x:(currentRenderOptions.originX??0)+(currentRotatedPosition.column-currentRotatedPosition.row)*currentRenderOptions.tileWidth/2,y:(currentRenderOptions.originY??0)+(currentRotatedPosition.column+currentRotatedPosition.row)*currentRenderOptions.tileHeight/2-(currentVertexPosition.height??0)};
}
export function findSurfaceStair(currentCellPosition,currentMapSurface){
 // 폐기된 경사·계단 메타데이터는 평면 고도를 변경하지 않는다.
 return undefined;
}
export function projectSurfaceCell(currentCellPosition,currentMapSurface,currentRenderOptions){
 return projectSurfaceVertex({...currentCellPosition,height:(readSurfaceHeight(currentCellPosition,currentMapSurface)-(findSurfaceStair(currentCellPosition,currentMapSurface)?0.5:0))*currentRenderOptions.elevationHeight},currentRenderOptions);
}
// 소금여울 운송로는 기존 정수 고도·통행을 유지하고 포장면만 연속 경사로 연결한다.
export function readRoadSurfaceVertexHeight(currentCellPosition,currentColumnOffset,currentRowOffset,currentMapSurface){
 if(currentMapSurface.heightSource){
  const currentSourceCell=currentMapSurface.heightSource.position(currentCellPosition);
  const currentSourceVertex=currentMapSurface.heightSource.position({column:currentCellPosition.column+currentColumnOffset,row:currentCellPosition.row+currentRowOffset});
  return readRoadSurfaceVertexHeight(currentSourceCell,currentSourceVertex.column-currentSourceCell.column,currentSourceVertex.row-currentSourceCell.row,currentMapSurface.heightSource.surface);
 }
 const currentBaseHeight=readGroundSurfaceHeight(currentCellPosition,currentMapSurface);
 const isPavedRoadCell=currentRoadCell=>currentMapSurface.terrainCodes?.[currentMapSurface.terrainRows?.[currentRoadCell.row]?.[currentRoadCell.column]]==='paving';
 if(!SMOOTH_CITY_ROAD_MAPS.has(currentMapSurface.id)||!isPavedRoadCell(currentCellPosition))return currentBaseHeight;
 const currentVertexHeights=[];
 for(const currentColumnStep of [0,Math.sign(currentColumnOffset)])for(const currentRowStep of [0,Math.sign(currentRowOffset)]){
  const currentNeighborCell={column:currentCellPosition.column+currentColumnStep,row:currentCellPosition.row+currentRowStep};
  if(!isPavedRoadCell(currentNeighborCell))continue;
  const currentNeighborHeight=readGroundSurfaceHeight(currentNeighborCell,currentMapSurface);
  if(Math.abs(currentNeighborHeight-currentBaseHeight)<=1)currentVertexHeights.push(currentNeighborHeight);
 }
 return currentVertexHeights.reduce((currentHeightSum,currentHeightValue)=>currentHeightSum+currentHeightValue,0)/currentVertexHeights.length;
}

export function buildSurfaceCliffs(currentCellPosition,currentMapSurface,currentRenderOptions){
 if(!currentMapSurface.elevations&&!currentMapSurface.heightSource)return [];
 const currentVisibleEdges=[{direction:{column:1,row:0},corners:[[.5,.5],[.5,-.5]]},{direction:{column:0,row:1},corners:[[-.5,.5],[.5,.5]]}];
 return currentVisibleEdges.flatMap(currentEdgeRecord=>{
  const currentNeighborOffset=rotateSurfacePosition(currentEdgeRecord.direction,-(currentRenderOptions.rotation??0));
  const currentNeighborCell={column:currentCellPosition.column+currentNeighborOffset.column,row:currentCellPosition.row+currentNeighborOffset.row};
  const currentNeighborInside=currentNeighborCell.column>=0&&currentNeighborCell.row>=0&&currentNeighborCell.column<currentMapSurface.columns&&currentNeighborCell.row<currentMapSurface.rows;
  const currentTopPoints=[],currentBottomPoints=[];
  for(const [currentColumnOffset,currentRowOffset] of currentEdgeRecord.corners){
   const currentWorldOffset=rotateSurfacePosition({column:currentColumnOffset,row:currentRowOffset},-(currentRenderOptions.rotation??0));
   const currentTopHeight=readRoadSurfaceVertexHeight(currentCellPosition,currentWorldOffset.column,currentWorldOffset.row,currentMapSurface);
   const currentBottomHeight=readRoadSurfaceVertexHeight(currentNeighborCell,currentWorldOffset.column-currentNeighborOffset.column,currentWorldOffset.row-currentNeighborOffset.row,currentMapSurface);
   const currentVertexPosition={column:currentCellPosition.column+currentWorldOffset.column,row:currentCellPosition.row+currentWorldOffset.row};
   currentTopPoints.push(projectSurfaceVertex({...currentVertexPosition,height:currentTopHeight*currentRenderOptions.elevationHeight},currentRenderOptions));
   currentBottomPoints.push(projectSurfaceVertex({...currentVertexPosition,height:Math.min(currentTopHeight,currentBottomHeight)*currentRenderOptions.elevationHeight-(currentNeighborInside?0:currentRenderOptions.baseThickness)},currentRenderOptions));
  }
  if(currentTopPoints.every((currentTopPoint,currentPointIndex)=>Math.abs(currentTopPoint.y-currentBottomPoints[currentPointIndex].y)<.000001))return [];
  return [Object.assign([currentTopPoints[0],currentTopPoints[1],currentBottomPoints[1],currentBottomPoints[0]],{rampWall:false})];
 });
}
export function buildSurfaceStairs(currentStairRecord,currentMapSurface,currentRenderOptions){
 const currentColumnDelta=currentStairRecord.cell.column-currentStairRecord.lower.column,currentRowDelta=currentStairRecord.cell.row-currentStairRecord.lower.row;
 const currentLowerHeight=readSurfaceHeight(currentStairRecord.cell,currentMapSurface)-1;
 const currentViewDirection=rotateSurfacePosition({column:currentColumnDelta,row:currentRowDelta},currentRenderOptions.rotation??0);
 const projectStairVertex=(currentAlongOffset,currentAcrossOffset,currentHeightValue)=>projectSurfaceVertex({column:currentStairRecord.cell.column+currentColumnDelta*currentAlongOffset-currentRowDelta*currentAcrossOffset,row:currentStairRecord.cell.row+currentRowDelta*currentAlongOffset+currentColumnDelta*currentAcrossOffset,height:currentHeightValue*currentRenderOptions.elevationHeight},currentRenderOptions);
 return Array.from({length:TERRAIN_STAIR_COUNT},(_,currentStepIndex)=>{
  const currentNearOffset=currentStepIndex/TERRAIN_STAIR_COUNT-.5,currentFarOffset=(currentStepIndex+1)/TERRAIN_STAIR_COUNT-.5,currentTopHeight=currentLowerHeight+(currentStepIndex+1)/TERRAIN_STAIR_COUNT;
  const currentTopPoints=[projectStairVertex(currentNearOffset,-.5,currentTopHeight),projectStairVertex(currentFarOffset,-.5,currentTopHeight),projectStairVertex(currentFarOffset,.5,currentTopHeight),projectStairVertex(currentNearOffset,.5,currentTopHeight)];
  const currentSideFaces=currentTopPoints.map((currentFirstPoint,currentPointIndex)=>{const currentSecondPoint=currentTopPoints[(currentPointIndex+1)%4],currentFaceDrop=(currentTopHeight-currentLowerHeight)*currentRenderOptions.elevationHeight+currentRenderOptions.baseThickness;return {points:[currentFirstPoint,currentSecondPoint,{x:currentSecondPoint.x,y:currentSecondPoint.y+currentFaceDrop},{x:currentFirstPoint.x,y:currentFirstPoint.y+currentFaceDrop}],top:false};});
  return {order:(currentViewDirection.column+currentViewDirection.row)*(currentNearOffset+currentFarOffset)/2,faces:[...currentSideFaces,{points:currentTopPoints,top:true}]};
 }).sort((currentFirstBlock,currentSecondBlock)=>currentFirstBlock.order-currentSecondBlock.order).flatMap(currentStepBlock=>currentStepBlock.faces);
}
export function containsSurfacePoint(currentScreenPoint,currentPolygonPoints){
 let currentInsideValue=false;
 for(let currentPointIndex=0,previousPointIndex=currentPolygonPoints.length-1;currentPointIndex<currentPolygonPoints.length;previousPointIndex=currentPointIndex++){
  const currentVertexPoint=currentPolygonPoints[currentPointIndex],previousVertexPoint=currentPolygonPoints[previousPointIndex];
  if((currentVertexPoint.y>currentScreenPoint.y)!==(previousVertexPoint.y>currentScreenPoint.y)&&currentScreenPoint.x<(previousVertexPoint.x-currentVertexPoint.x)*(currentScreenPoint.y-currentVertexPoint.y)/(previousVertexPoint.y-currentVertexPoint.y)+currentVertexPoint.x)currentInsideValue=!currentInsideValue;
 }
 return currentInsideValue;
}

/** 벽 한 칸의 투영 너비와 한 단계 층고에 원본 텍스처 한 장을 맞춘다. */
export function resolveCliffTextureScale(currentRenderOptions,currentTextureWidth,currentTextureHeight){
 if(!Number.isFinite(currentTextureWidth)||!Number.isFinite(currentTextureHeight)||currentTextureWidth<=0||currentTextureHeight<=0)throw new Error('암벽 텍스처 크기는 양수여야 합니다.');
 return {scaleX:currentRenderOptions.tileWidth/(2*currentTextureWidth),scaleY:currentRenderOptions.elevationHeight/currentTextureHeight};
}

/** 맵 캐릭터 외곽 강조의 공용 색상·두께. */
