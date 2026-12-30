import {enumerateBridgeCells,findBridgeSurface} from '../surface/terrain-bridges.mjs';
import {BRIDGE_FACE_KIND, buildBridgeCellGeometry} from './bridge-geometry.mjs';
import {readRoadSurfaceVertexHeight, readGroundSurfaceHeight, FIELD_RENDER_METRICS, projectSurfaceCell, projectSurfaceVertex, rotateSurfacePosition, readSurfaceHeight, findSurfaceStair, buildSurfaceCliffs, buildSurfaceStairs} from '../surface/field-surface.mjs';
import {TERRAIN_DEPTH, FIELD_SAFE_AURA_PROFILE, FIELD_CONNECTION_SHAPE} from '../core/render-constants.mjs';

export const FIELD_FACE_KIND = Object.freeze({
  ground: 'ground', tread: 'tread', cliff: 'cliff', bridge: BRIDGE_FACE_KIND,
});

export const FIELD_EDGE_COORDINATE_EPSILON=.000001;

export const FIELD_QUAD_TRIANGLES = [0,1,2,0,2,3];

export const FIELD_CELL_CORNERS = [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]];

export const FIELD_BOUNDARY_NEIGHBORS = [{column:1,row:0,edge:[1,2]},{column:0,row:1,edge:[2,3]},{column:-1,row:0,edge:[3,0]},{column:0,row:-1,edge:[0,1]}];

/** 높이는 투영에만 적용한다. 겹침 순서는 지면 좌표를 사용해 높은 벽이 뒤로 밀리지 않게 한다. */
export function resolveFieldSurfaceDepth(currentCellPosition,currentMapSurface,currentRenderOptions=FIELD_RENDER_METRICS){
 if(!Number.isFinite(currentCellPosition.column)||!Number.isFinite(currentCellPosition.row))throw Error('필드 깊이 계산의 접지 좌표가 유효하지 않습니다.');
 // 교량 내부의 지형·상판·캐릭터는 같은 기준 깊이를 공유한다.
 const currentBridgeRecord=currentMapSurface.bridges?.find(currentBridgeCandidate=>enumerateBridgeCells(currentBridgeCandidate).slice(1,-1).some(currentBridgeCell=>currentBridgeCell.column===currentCellPosition.column&&currentBridgeCell.row===currentCellPosition.row));
 const currentDepthPositions=currentBridgeRecord?enumerateBridgeCells(currentBridgeRecord).slice(1,-1):[currentCellPosition];
 const currentRotatedPosition=currentDepthPositions.map(currentDepthPosition=>rotateSurfacePosition(currentDepthPosition,currentRenderOptions.rotation??0)).reduce((currentFrontPosition,currentNextPosition)=>currentNextPosition.column+currentNextPosition.row>currentFrontPosition.column+currentFrontPosition.row?currentNextPosition:currentFrontPosition);
 const origin=currentRenderOptions.depthOrigin;
 return TERRAIN_DEPTH.base+(currentRotatedPosition.column+currentRotatedPosition.row+(origin?.column??0)+(origin?.row??0))*TERRAIN_DEPTH.stride;
}

/** 도로·수면 연결 마스크도 양쪽 클라이언트가 동일하게 합성한다. */
export function buildFieldCellGeometry(currentCellPosition,currentMapSurface,currentRenderOptions=FIELD_RENDER_METRICS){
 const currentStairRecord=findSurfaceStair(currentCellPosition,currentMapSurface);
 if(currentStairRecord)return buildSurfaceStairs(currentStairRecord,currentMapSurface,currentRenderOptions).map(currentFaceRecord=>({...currentFaceRecord,kind:currentFaceRecord.top?FIELD_FACE_KIND.tread:FIELD_FACE_KIND.cliff}));
 const currentScreenCenter=projectSurfaceVertex({...currentCellPosition,height:readGroundSurfaceHeight(currentCellPosition,currentMapSurface)*currentRenderOptions.elevationHeight},currentRenderOptions);
 const currentGroundPoints=FIELD_CELL_CORNERS.map(([currentColumnOffset,currentRowOffset])=>{
  const currentWorldOffset=rotateSurfacePosition({column:currentColumnOffset,row:currentRowOffset},-(currentRenderOptions.rotation??0));
  const currentHeightOffset=readRoadSurfaceVertexHeight(currentCellPosition,currentWorldOffset.column,currentWorldOffset.row,currentMapSurface)-readGroundSurfaceHeight(currentCellPosition,currentMapSurface);
  return {x:currentScreenCenter.x+(currentColumnOffset-currentRowOffset)*currentRenderOptions.tileWidth/2,y:currentScreenCenter.y+(currentColumnOffset+currentRowOffset)*currentRenderOptions.tileHeight/2-currentHeightOffset*currentRenderOptions.elevationHeight};
 });
 return [...buildSurfaceCliffs(currentCellPosition,currentMapSurface,currentRenderOptions).map(currentFacePoints=>({points:currentFacePoints,top:false,kind:FIELD_FACE_KIND.cliff})),{points:currentGroundPoints,top:true,kind:FIELD_FACE_KIND.ground},...buildBridgeCellGeometry(currentCellPosition,currentMapSurface,currentRenderOptions)];
}

/** 렌더링 메시의 Y축은 위쪽이다. 화면 좌표를 이 경계에서 한 번만 반전한다. */
export function buildFieldPanelVertices(currentPanelPoints){
 if(currentPanelPoints.length!==4||currentPanelPoints.some(currentPointValue=>!Number.isFinite(currentPointValue.x)||!Number.isFinite(currentPointValue.y)))throw Error('필드 패널은 유효한 꼭짓점 4개여야 합니다.');
 const currentPanelCenter={x:currentPanelPoints.reduce((currentPointSum,currentPointValue)=>currentPointSum+currentPointValue.x,0)/4,y:currentPanelPoints.reduce((currentPointSum,currentPointValue)=>currentPointSum+currentPointValue.y,0)/4};
 return {center:currentPanelCenter,vertices:FIELD_QUAD_TRIANGLES.flatMap(currentPointIndex=>[currentPanelPoints[currentPointIndex].x-currentPanelCenter.x,currentPanelCenter.y-currentPanelPoints[currentPointIndex].y])};
}

/** 절벽 아래 지면의 공유 정점에만 음영을 준다. 여러 벽이 만날 때 가장 높은 벽만 사용해 중복 암화를 피한다. */
export function groundCornerLight(cell,surface,options){
 const strength = surface.terrainRelief?.cliffShadow;
 if (!Number.isFinite(strength) || strength <= 0 || (!surface.elevations && !surface.heightSource)) return;
 const base = readGroundSurfaceHeight(cell,surface);
 const lights = FIELD_CELL_CORNERS.map(([column,row])=>{
  const offset = rotateSurfacePosition({column,row},-(options.rotation??0));
  const dx = Math.sign(offset.column), dy = Math.sign(offset.row);
  const rise = Math.max(
   readGroundSurfaceHeight({column:cell.column+dx,row:cell.row},surface),
   readGroundSurfaceHeight({column:cell.column,row:cell.row+dy},surface),
   readGroundSurfaceHeight({column:cell.column+dx,row:cell.row+dy},surface)
  ) - base;
  return rise < 2 ? 1 : 1 - Math.min(1,strength) * Math.min(1,rise/4);
 });
 return lights.some(light=>light<1) ? lights : undefined;
}

function surfaceCorners(cell,surface,options,height){
 return FIELD_CELL_CORNERS.map(([dx,dy])=>{
  const level=surface.terrainRelief?.smoothSteps ? readRoadSurfaceVertexHeight(cell,dx,dy,surface) : height;
  return projectSurfaceVertex({column:cell.column+dx,row:cell.row+dy,height:level*options.elevationHeight},options);
 });
}

/** 높은 평면의 단차 모서리만 반환한다. 같은 높이의 평면 이음새는 제외하고 계단 접합부는 포함한다. 계단 자체는 각 디딤면에서 그린다. */
export function buildFieldElevationEdges(cell,surface,options){
 return buildElevationBorders(cell,surface,options).map(border=>border.points);
}

export function buildElevationBorders(currentCellPosition,currentMapSurface,currentRenderOptions=FIELD_RENDER_METRICS){
 if(findSurfaceStair(currentCellPosition,currentMapSurface))return [];
 const currentCellHeight=readSurfaceHeight(currentCellPosition,currentMapSurface);
 const currentCornerPoints=surfaceCorners(currentCellPosition,currentMapSurface,currentRenderOptions,currentCellHeight);
 return FIELD_BOUNDARY_NEIGHBORS.flatMap(currentNeighborOffset=>{
  const currentNeighborCell={column:currentCellPosition.column+currentNeighborOffset.column,row:currentCellPosition.row+currentNeighborOffset.row};
  if(currentNeighborCell.column<0||currentNeighborCell.row<0||currentNeighborCell.column>=currentMapSurface.columns||currentNeighborCell.row>=currentMapSurface.rows)return [];
  const drop=currentCellHeight-readSurfaceHeight(currentNeighborCell,currentMapSurface);
  const stair=findSurfaceStair(currentNeighborCell,currentMapSurface);
  if(drop<0||(drop===0&&!stair))return [];
  if(drop===1 && currentMapSurface.terrainRelief?.smoothSteps && currentNeighborOffset.edge.every(index=>{
   const [dx,dy]=FIELD_CELL_CORNERS[index];
   // 양 끝 모두 같은 높이로 이어진 경사만 생략한다. 보간 후 남은 턱은 윗면에 표시한다.
   return readRoadSurfaceVertexHeight(currentCellPosition,dx,dy,currentMapSurface)-
    readRoadSurfaceVertexHeight(currentNeighborCell,dx-currentNeighborOffset.column,dy-currentNeighborOffset.row,currentMapSurface) <= FIELD_EDGE_COORDINATE_EPSILON;
  }))return [];
  const points=currentNeighborOffset.edge.map(index=>currentCornerPoints[index]);
  return [{points,drop:stair?0:drop,side:currentNeighborOffset.edge[0]}];
 });
}

/** 같은 높이에서 바닥 재질이 바뀌는 이음새를 뒤쪽 셀당 한 번만 반환한다. 도로·단차는 전용 경계를 유지한다. */
export function resolveFieldGroundMaterial(currentCellPosition,currentGroundOverrides,resolveDefaultMaterial){
 const currentOverrideRecord=currentGroundOverrides.find(currentGroundRecord=>currentGroundRecord.position.column===currentCellPosition.column&&currentGroundRecord.position.row===currentCellPosition.row);
 return currentOverrideRecord?.textureKey??resolveDefaultMaterial(currentCellPosition);
}

export function buildFieldMaterialEdges(currentCellPosition,currentMapSurface,resolveGroundMaterial,currentRenderOptions=FIELD_RENDER_METRICS,blends){
 if(findSurfaceStair(currentCellPosition,currentMapSurface))return [];
 const currentMaterialName=resolveGroundMaterial(currentCellPosition);
 const currentCellHeight=readSurfaceHeight(currentCellPosition,currentMapSurface);
 const currentCornerPoints=surfaceCorners(currentCellPosition,currentMapSurface,currentRenderOptions,currentCellHeight);
 return FIELD_BOUNDARY_NEIGHBORS.filter(currentNeighborOffset=>currentNeighborOffset.column<0||currentNeighborOffset.row<0).flatMap(currentNeighborOffset=>{
  const currentNeighborCell={column:currentCellPosition.column+currentNeighborOffset.column,row:currentCellPosition.row+currentNeighborOffset.row};
  if(currentNeighborCell.column<0||currentNeighborCell.row<0||findSurfaceStair(currentNeighborCell,currentMapSurface)||readSurfaceHeight(currentNeighborCell,currentMapSurface)!==currentCellHeight)return [];
  if(blends?.(currentNeighborOffset.column,currentNeighborOffset.row))return [];
  const currentNeighborMaterial=resolveGroundMaterial(currentNeighborCell);
  if(currentNeighborMaterial===currentMaterialName)return [];
  return [currentNeighborOffset.edge.map(currentCornerIndex=>currentCornerPoints[currentCornerIndex])];
 });
}

/** 연결 마스크의 둥근 도로 외곽만 투영한다. 연결된 타일 끝에는 선을 만들지 않는다. */
export function buildFieldRoadEdges(currentCellPosition,currentMapSurface,currentConnectionMask,currentRenderOptions=FIELD_RENDER_METRICS,currentFullTileRoad=false){
 const currentCellCenter=projectSurfaceCell(currentCellPosition,currentMapSurface,currentRenderOptions);
 const currentInsetValue=currentFullTileRoad?0:FIELD_CONNECTION_SHAPE.inset,currentCornerRadius=currentFullTileRoad?0:FIELD_CONNECTION_SHAPE.radius;
 const currentCurveSteps=8;
 // 도로 외곽도 바닥 메시의 두 삼각형 위에 놓아 경사에서 선이 뜨지 않게 한다.
 const offsets = currentMapSurface.terrainRelief?.smoothSteps && !findBridgeSurface(currentCellPosition,currentMapSurface)
  ? FIELD_CELL_CORNERS.map(([column,row])=>{
    const delta=rotateSurfacePosition({column,row},-(currentRenderOptions.rotation??0));
    return (readRoadSurfaceVertexHeight(currentCellPosition,delta.column,delta.row,currentMapSurface)
     -readGroundSurfaceHeight(currentCellPosition,currentMapSurface))*currentRenderOptions.elevationHeight;
   }) : undefined;
 const currentRoadSegments=[];
 for(let currentCornerIndex=0;currentCornerIndex<4;currentCornerIndex++){
  const currentFirstConnected=Boolean(currentConnectionMask&(1<<currentCornerIndex));
  const currentSecondConnected=Boolean(currentConnectionMask&(1<<((currentCornerIndex+1)%4)));
  if(currentFirstConnected&&currentSecondConnected)continue;
  let currentCornerPoints;
  if(currentFirstConnected)currentCornerPoints=[[1-currentInsetValue,0],[1-currentInsetValue,.5]];
  else if(currentSecondConnected)currentCornerPoints=[[.5,currentInsetValue],[1,currentInsetValue]];
  else{
   currentCornerPoints=[[.5,currentInsetValue]];
   for(let currentCurveIndex=0;currentCurveIndex<=currentCurveSteps;currentCurveIndex++){
    const currentCurveAngle=-Math.PI/2+Math.PI/2*currentCurveIndex/currentCurveSteps;
    currentCornerPoints.push([1-currentInsetValue-currentCornerRadius+Math.cos(currentCurveAngle)*currentCornerRadius,currentInsetValue+currentCornerRadius+Math.sin(currentCurveAngle)*currentCornerRadius]);
   }
   currentCornerPoints.push([1-currentInsetValue,.5]);
  }
  const currentProjectedPoints=currentCornerPoints.map(currentCornerPoint=>{
   let [currentTextureColumn,currentTextureRow]=currentCornerPoint;
   for(let currentRotationIndex=0;currentRotationIndex<currentCornerIndex;currentRotationIndex++)[currentTextureColumn,currentTextureRow]=[1-currentTextureRow,currentTextureColumn];
   const u=currentTextureColumn, v=currentTextureRow;
   const lift=offsets ? offsets[0]*(1-Math.max(u,v))+offsets[2]*Math.min(u,v)
    +offsets[1]*Math.max(0,u-v)+offsets[3]*Math.max(0,v-u) : 0;
   return {x:currentCellCenter.x+(currentTextureColumn-currentTextureRow)*currentRenderOptions.tileWidth/2,y:currentCellCenter.y+(currentTextureColumn+currentTextureRow-1)*currentRenderOptions.tileHeight/2-lift};
  });
  for(let currentPointIndex=1;currentPointIndex<currentProjectedPoints.length;currentPointIndex++)currentRoadSegments.push([currentProjectedPoints[currentPointIndex-1],currentProjectedPoints[currentPointIndex]]);
 }
 return currentRoadSegments;
}

/** 이어지는 측벽의 세로 이음선은 제외하고 계단 접합부와 끝 모서리는 유지한다. */
export function buildFieldCliffEdges(currentCellPosition,currentMapSurface,currentFacePoints,currentRenderOptions=FIELD_RENDER_METRICS){
 const currentEdgeSegments=currentFacePoints.map((currentStartPoint,currentPointIndex)=>[currentStartPoint,currentFacePoints[(currentPointIndex+1)%4]]);
 if(findSurfaceStair(currentCellPosition,currentMapSurface))return currentEdgeSegments;
 const currentTopVector={x:currentFacePoints[1].x-currentFacePoints[0].x,y:currentFacePoints[1].y-currentFacePoints[0].y};
 const currentNeighborFaces=FIELD_BOUNDARY_NEIGHBORS.flatMap(currentNeighborOffset=>{
  const currentNeighborCell={column:currentCellPosition.column+currentNeighborOffset.column,row:currentCellPosition.row+currentNeighborOffset.row};
  if(currentNeighborCell.column<0||currentNeighborCell.row<0||currentNeighborCell.column>=currentMapSurface.columns||currentNeighborCell.row>=currentMapSurface.rows||findSurfaceStair(currentNeighborCell,currentMapSurface))return [];
  return buildSurfaceCliffs(currentNeighborCell,currentMapSurface,currentRenderOptions);
 });
 return currentEdgeSegments.flatMap(([currentStartPoint,currentEndPoint],currentEdgeIndex)=>{
  if(currentEdgeIndex%2===0)return [[currentStartPoint,currentEndPoint]];
  let currentVisibleRanges=[[Math.min(currentStartPoint.y,currentEndPoint.y),Math.max(currentStartPoint.y,currentEndPoint.y)]];
  for(const currentNeighborPoints of currentNeighborFaces){
   const currentNeighborVector={x:currentNeighborPoints[1].x-currentNeighborPoints[0].x,y:currentNeighborPoints[1].y-currentNeighborPoints[0].y};
   if(Math.abs(currentTopVector.x*currentNeighborVector.y-currentTopVector.y*currentNeighborVector.x)>FIELD_EDGE_COORDINATE_EPSILON)continue;
   for(const currentNeighborIndex of [1,3]){
    const currentNeighborStart=currentNeighborPoints[currentNeighborIndex],currentNeighborEnd=currentNeighborPoints[(currentNeighborIndex+1)%4];
    if(Math.abs(currentNeighborStart.x-currentStartPoint.x)>FIELD_EDGE_COORDINATE_EPSILON)continue;
    const currentRangeLower=Math.min(currentNeighborStart.y,currentNeighborEnd.y),currentRangeUpper=Math.max(currentNeighborStart.y,currentNeighborEnd.y);
    currentVisibleRanges=currentVisibleRanges.flatMap(([currentLowerValue,currentUpperValue])=>{
     if(currentRangeUpper<=currentLowerValue||currentRangeLower>=currentUpperValue)return [[currentLowerValue,currentUpperValue]];
     return [[currentLowerValue,Math.min(currentUpperValue,currentRangeLower)],[Math.max(currentLowerValue,currentRangeUpper),currentUpperValue]].filter(([currentFromValue,currentToValue])=>currentToValue-currentFromValue>FIELD_EDGE_COORDINATE_EPSILON);
    });
   }
  }
  return currentVisibleRanges.map(([currentLowerValue,currentUpperValue])=>[{x:currentStartPoint.x,y:currentLowerValue},{x:currentStartPoint.x,y:currentUpperValue}]);
 });
}

/** 측벽 폭과 원본 종횡비로 무늬 크기를 고정하고, 남는 높이는 압축 대신 잘라 표시한다. */
const CLIFF_TEXTURE_SPAN=3;

/** 화면 오른쪽으로 진행하는 두 측벽 모두 회전 후 열과 행의 차가 한 칸씩 증가한다.
 * 모서리 변위와 관계없이 같은 높이의 인접 면에서 세로 배율을 고정한다. */
export function buildContinuousCliffLayers(points,source,cell,metrics){
 const {column,row}=rotateSurfacePosition(cell,metrics.rotation??0);
 const section=((column-row)%CLIFF_TEXTURE_SPAN+CLIFF_TEXTURE_SPAN)%CLIFF_TEXTURE_SPAN;
 const width=metrics.tileWidth*CLIFF_TEXTURE_SPAN/2;
 const layers=buildFieldCliffTextureLayers(points,source.width,source.height,width);
 for(const {uvCorners} of layers){
  for(let i=0;i<uvCorners.length;i+=2)uvCorners[i]=(section+uvCorners[i])/CLIFF_TEXTURE_SPAN;
 }
 return layers;
}

export function buildFieldCliffTextureLayers(currentFacePoints,currentSourceWidth,currentSourceHeight,textureWidth){
 const [currentFirstPoint,currentSecondPoint,currentBottomPoint]=currentFacePoints;
 const currentLeftHeight=currentFacePoints[3].y-currentFacePoints[0].y;
 const currentRightHeight=currentFacePoints[2].y-currentFacePoints[1].y;
 const currentWallWidth=textureWidth??Math.abs(currentSecondPoint.x-currentFirstPoint.x);
 const currentWallHeight=currentBottomPoint.y-currentSecondPoint.y;
 const currentRepeatHeight=currentWallWidth*currentSourceHeight/currentSourceWidth;
 // 기울어진 측벽은 양 끝의 실제 높이만큼 같은 배율로 샘플링한다.
 // 한 장보다 높은 경우에도 양 끝을 같은 비율로 축소해 UV 범위를 지킨다.
 if(Math.abs(currentLeftHeight-currentRightHeight)>.000001){
  const span=Math.max(currentRepeatHeight,currentLeftHeight,currentRightHeight);
  if(!Number.isFinite(span)||span<=0)throw Error('측벽 텍스처 크기 또는 면 높이가 올바르지 않습니다.');
  const bottomV=height=>Math.max(0,height)/span;
  return [{points:currentFacePoints,uvCorners:[0,0,1,0,1,bottomV(currentRightHeight),0,bottomV(currentLeftHeight)]}];
 }
 if(!Number.isFinite(currentRepeatHeight)||currentRepeatHeight<=0||!Number.isFinite(currentWallHeight)||currentWallHeight<=0)throw Error('측벽 텍스처 크기 또는 면 높이가 올바르지 않습니다.');
 const currentWallLayers=[];
 for(let currentLayerOffset=0;currentLayerOffset<currentWallHeight;currentLayerOffset+=currentRepeatHeight){
  const currentLayerHeight=Math.min(currentRepeatHeight,currentWallHeight-currentLayerOffset);
  const currentLayerRatio=currentLayerHeight/currentRepeatHeight;
  currentWallLayers.push({points:[
   {x:currentFirstPoint.x,y:currentFirstPoint.y+currentLayerOffset},
   {x:currentSecondPoint.x,y:currentSecondPoint.y+currentLayerOffset},
   {x:currentSecondPoint.x,y:currentSecondPoint.y+currentLayerOffset+currentLayerHeight},
   {x:currentFirstPoint.x,y:currentFirstPoint.y+currentLayerOffset+currentLayerHeight}
  ],uvCorners:[0,0,1,0,1,currentLayerRatio,0,currentLayerRatio]});
 }
 return currentWallLayers;
}

/** 지형·정적 식생에 생성 시 적용한다. 광원·추가 패스·프레임 이벤트는 생성하지 않는다. */
export function resolveTerrainAmbientTint(currentMapSurface){
 const currentAmbientColor=currentMapSurface?.ambientTint;
 if(currentAmbientColor===undefined)return 0xffffff;
 if(typeof currentAmbientColor!=='string'||!/^#[0-9a-fA-F]{6}$/.test(currentAmbientColor))throw Error('ambientTint는 #RRGGBB 색상이어야 합니다.');
 return Number.parseInt(currentAmbientColor.slice(1),16);
}

export function buildFieldBoundaryPanels(currentCellPosition,currentSafeCenter,currentSafeRadius,currentScreenCenter,currentRenderOptions=FIELD_RENDER_METRICS){
 if(!Number.isInteger(currentSafeRadius)||currentSafeRadius<0)throw Error('결계 반경은 0 이상의 정수여야 합니다.');
 const currentCenterDistance=Math.abs(currentCellPosition.column-currentSafeCenter.column)+Math.abs(currentCellPosition.row-currentSafeCenter.row);
 if(currentCenterDistance>currentSafeRadius)return [];
 const currentCellPoints=[{x:currentScreenCenter.x,y:currentScreenCenter.y-currentRenderOptions.tileHeight/2},{x:currentScreenCenter.x+currentRenderOptions.tileWidth/2,y:currentScreenCenter.y},{x:currentScreenCenter.x,y:currentScreenCenter.y+currentRenderOptions.tileHeight/2},{x:currentScreenCenter.x-currentRenderOptions.tileWidth/2,y:currentScreenCenter.y}];
 return FIELD_BOUNDARY_NEIGHBORS.filter(currentNeighborRecord=>Math.abs(currentCellPosition.column+currentNeighborRecord.column-currentSafeCenter.column)+Math.abs(currentCellPosition.row+currentNeighborRecord.row-currentSafeCenter.row)>currentSafeRadius).map(currentNeighborRecord=>{
  const [currentFirstPoint,currentSecondPoint]=currentNeighborRecord.edge.map(currentPointIndex=>currentCellPoints[currentPointIndex]);
  return [{x:currentFirstPoint.x,y:currentFirstPoint.y-FIELD_SAFE_AURA_PROFILE.height},{x:currentSecondPoint.x,y:currentSecondPoint.y-FIELD_SAFE_AURA_PROFILE.height},currentSecondPoint,currentFirstPoint];
 });
}

export function resolveFieldAuraUvs(currentFrameIndex,currentImageWidth,currentImageHeight){
 if(!Number.isInteger(currentFrameIndex)||currentFrameIndex<0||currentFrameIndex>=FIELD_SAFE_AURA_PROFILE.frames)throw Error('결계 프레임 범위 오류');
 const currentColumnIndex=currentFrameIndex%FIELD_SAFE_AURA_PROFILE.columns,currentRowIndex=Math.floor(currentFrameIndex/FIELD_SAFE_AURA_PROFILE.columns);
 const currentLeftPixel=Math.round(currentColumnIndex*currentImageWidth/FIELD_SAFE_AURA_PROFILE.columns),currentRightPixel=Math.round((currentColumnIndex+1)*currentImageWidth/FIELD_SAFE_AURA_PROFILE.columns);
 const currentTopPixel=Math.round(currentRowIndex*currentImageHeight/FIELD_SAFE_AURA_PROFILE.rows),currentBottomPixel=Math.round((currentRowIndex+1)*currentImageHeight/FIELD_SAFE_AURA_PROFILE.rows);
 const currentCropPixels=(currentRightPixel-currentLeftPixel)*FIELD_SAFE_AURA_PROFILE.horizontalCrop;
 const currentLeftUv=(currentLeftPixel+currentCropPixels)/currentImageWidth,currentRightUv=(currentRightPixel-currentCropPixels)/currentImageWidth,currentTopUv=(currentTopPixel+(currentBottomPixel-currentTopPixel)*FIELD_SAFE_AURA_PROFILE.topCrop)/currentImageHeight,currentBottomUv=(currentBottomPixel-(currentBottomPixel-currentTopPixel)*FIELD_SAFE_AURA_PROFILE.bottomCrop)/currentImageHeight;
 return [currentLeftUv,currentTopUv,currentRightUv,currentTopUv,currentRightUv,currentBottomUv,currentLeftUv,currentBottomUv];
}
