import {TERRAIN_DEPTH, BILLBOARD_RENDER_SCALE} from '../core/render-constants.mjs';
import {FIELD_RENDER_METRICS, projectSurfaceCell, rotateSurfacePosition, readSurfaceHeight} from '../surface/field-surface.mjs';
import {resolveFieldSurfaceDepth} from './terrain.mjs';

export const TILE_INTERSECTION = 'tile-intersection';
const TILE_BOTTOM_CENTER = 'tile-bottom-center';

export function usesTileAnchor(record) {
  return record.billboardAnchorMode === TILE_INTERSECTION || record.billboardAnchorMode === TILE_BOTTOM_CENTER;
}

export const FIELD_SCENERY_KIND = Object.freeze({
  tower: 'ward-tower',
  billboard: 'billboard',
  decoration: 'decoration',
});

// 장식도 빌보드와 배치 경계를 공유하지만 레이어 간격은 빌보드에만 적용한다.
function usesBillboardPlacement(record) {
  return record.kind === FIELD_SCENERY_KIND.billboard || record.kind === FIELD_SCENERY_KIND.decoration;
}

function billboardLayerPadding(record) {
  if (record.kind !== FIELD_SCENERY_KIND.billboard) return 0;
  return record.billboardPlacementAnchor ? BILLBOARD_ANCHORED_LAYER_OFFSET : BILLBOARD_FRONT_DEPTH_OFFSET;
}

/** 같은 높이의 겹치는 바닥만 빌보드 뒤로 보낸다. 절벽과 높은 지형은 기존 정렬을 유지한다. */
export function resolveBillboardGroundDepth(currentCellPosition,currentMapSurface,currentRenderOptions,currentRenderDepth,currentBillboardRecords=currentMapSurface.objects??[]){
 const currentCellCenter=projectSurfaceCell(currentCellPosition,currentMapSurface,currentRenderOptions);
 const currentCellHeight=readSurfaceHeight(currentCellPosition,currentMapSurface);
 // 고도 지형은 바닥과 벽면의 정렬을 분리하면 이웃 벽이 윗면을 덮는다.
 if(currentCellHeight>0)return currentRenderDepth;
 let currentGroundDepth=currentRenderDepth;
 for(const currentObjectRecord of currentBillboardRecords){
  // 탑 받침대가 걸치는 앞쪽 세 칸의 바닥만 탑 아래에 둔다.
  if(currentObjectRecord.kind===FIELD_SCENERY_KIND.tower){
   const offset=rotateSurfacePosition({column:currentCellPosition.column-currentObjectRecord.position.column,row:currentCellPosition.row-currentObjectRecord.position.row},currentRenderOptions.rotation??0);
   if(offset.column>=0&&offset.column<=1&&offset.row>=0&&offset.row<=1&&(offset.column||offset.row)
     &&readSurfaceHeight(currentObjectRecord.position,currentMapSurface)===currentCellHeight){
    currentGroundDepth=Math.min(currentGroundDepth,resolveFieldSceneryDepth(currentObjectRecord,currentMapSurface,currentRenderOptions)-1);
   }
   continue;
  }
  if(!usesBillboardPlacement(currentObjectRecord)||readSurfaceHeight(currentObjectRecord.position,currentMapSurface)!==currentCellHeight)continue;
  const currentObjectCenter=projectSurfaceCell(currentObjectRecord.position,currentMapSurface,currentRenderOptions);
  const currentObjectPlacement=resolveFieldSceneryPlacement(currentObjectRecord,currentObjectCenter,currentRenderOptions);
  const currentSpriteSize=currentObjectRecord.displayHeight*(currentRenderOptions.billboardScale??BILLBOARD_RENDER_SCALE);
  const currentSpriteLeft=currentObjectPlacement.screen.x-currentSpriteSize*(usesTileAnchor(currentObjectRecord)?.5:currentObjectRecord.anchorX);
  const currentSpriteTop=currentObjectPlacement.screen.y-currentSpriteSize*(usesTileAnchor(currentObjectRecord)?1:currentObjectRecord.anchorY);
  if(currentSpriteLeft>currentCellCenter.x+currentRenderOptions.tileWidth/2||currentSpriteLeft+currentSpriteSize<currentCellCenter.x-currentRenderOptions.tileWidth/2||currentSpriteTop>currentCellCenter.y+currentRenderOptions.tileHeight/2||currentSpriteTop+currentSpriteSize<currentCellCenter.y-currentRenderOptions.tileHeight/2)continue;
  const currentObjectDepth=resolveFieldSceneryDepth(currentObjectRecord,currentMapSurface,currentRenderOptions);
  currentGroundDepth=Math.min(currentGroundDepth,currentObjectDepth-1);
 }
 return currentGroundDepth;
}

/** 빌보드 이미지 아랫변 중앙의 위치를 타일 좌표로 변환한다. */
export function resolveBillboardIntersectionOffset(currentObjectRecord){
 const currentColumnCount=currentObjectRecord.groundFootprintColumns??1,currentRowCount=currentObjectRecord.groundFootprintRows??1;
 return {column:currentColumnCount===1?.5:currentColumnCount-1,row:currentRowCount===1?.5:currentRowCount-1};
}

export function resolveBillboardAnchorOffset(currentObjectRecord){
 if(currentObjectRecord.billboardAnchorMode===TILE_INTERSECTION){
  const currentIntersectionOffset=resolveBillboardIntersectionOffset(currentObjectRecord);
  return {column:currentIntersectionOffset.column+currentObjectRecord.anchorX+currentObjectRecord.anchorY,row:currentIntersectionOffset.row+currentObjectRecord.anchorY-currentObjectRecord.anchorX};
 }

 if(usesTileAnchor(currentObjectRecord)){
  const currentHorizontalOffset=currentObjectRecord.anchorX-.5,currentVerticalOffset=currentObjectRecord.anchorY-.5;
  return {column:currentHorizontalOffset+currentVerticalOffset,row:currentVerticalOffset-currentHorizontalOffset};
 }
 const currentAnchorName=currentObjectRecord.billboardPlacementAnchor??currentObjectRecord.tileAnchor??'center';
 if(!Object.hasOwn(FIELD_SCENERY_TILE_ANCHORS,currentAnchorName))throw Error('지원하지 않는 타일 앵커: '+currentAnchorName);
 return FIELD_SCENERY_TILE_ANCHORS[currentAnchorName];
}

/** 이미지 여백 보정은 제외하고 실제 점유 기준점으로 정렬한다. */
export function resolveBillboardDepthOffset(currentObjectRecord,currentRenderOptions){
 const currentDepthPosition=currentObjectRecord.billboardAnchorMode===TILE_INTERSECTION?resolveBillboardIntersectionOffset(currentObjectRecord):currentObjectRecord.billboardAnchorMode===TILE_BOTTOM_CENTER?{column:0,row:0}:resolveBillboardAnchorOffset(currentObjectRecord);
 return rotateSurfacePosition(currentDepthPosition,currentRenderOptions.rotation??0);
}

/** 접지 앵커는 맵 기준 앞·중앙·뒤이며 카메라 회전에도 월드 위치를 유지한다. */
export const FIELD_SCENERY_TILE_ANCHORS = Object.freeze({
 top:Object.freeze({column:-.5,row:-.5}),
 bottom:Object.freeze({column:.5,row:.5}),
 back:Object.freeze({column:-.25,row:-.25}),
 center:Object.freeze({column:0,row:0}),
 front:Object.freeze({column:.25,row:.25}),
});

/** 두 프레임은 같은 캔버스 좌표를 공유하며 중앙 캐릭터 앞뒤로 정렬한다. */
export const BILLBOARD_FRONT_DEPTH_OFFSET = 20;

export const BILLBOARD_ANCHORED_LAYER_OFFSET = 1;

/** 앵커는 그림의 표시 위치다. 높은 지형의 가림은 실제 점유 범위와 카메라 방향으로 판정한다. */
export function constrainBillboardTerrainDepth(currentObjectRecord,currentMapSurface,currentRenderOptions,currentBaseDepth){
 if(!usesBillboardPlacement(currentObjectRecord)||!Number.isFinite(currentObjectRecord.displayHeight))return currentBaseDepth;
 const currentOwnerPosition=currentObjectRecord.position;
 const currentOwnerHeight=readSurfaceHeight(currentOwnerPosition,currentMapSurface);
 const currentFootprintColumns=currentObjectRecord.groundFootprintColumns??1;
 const currentFootprintRows=currentObjectRecord.groundFootprintRows??1;
 const currentFootprintCorners=[[0,0],[currentFootprintColumns-1,0],[0,currentFootprintRows-1],[currentFootprintColumns-1,currentFootprintRows-1]].map(([currentColumnOffset,currentRowOffset])=>rotateSurfacePosition({column:currentOwnerPosition.column+currentColumnOffset,row:currentOwnerPosition.row+currentRowOffset},currentRenderOptions.rotation??0));
 const currentMinimumColumn=Math.min(...currentFootprintCorners.map(currentCornerPosition=>currentCornerPosition.column));
 const currentMaximumColumn=Math.max(...currentFootprintCorners.map(currentCornerPosition=>currentCornerPosition.column));
 const currentMinimumRow=Math.min(...currentFootprintCorners.map(currentCornerPosition=>currentCornerPosition.row));
 const currentMaximumRow=Math.max(...currentFootprintCorners.map(currentCornerPosition=>currentCornerPosition.row));
 const currentSpriteSize=currentObjectRecord.displayHeight*(currentRenderOptions.billboardScale??BILLBOARD_RENDER_SCALE);
 const currentSpritePosition=resolveFieldSceneryPlacement(currentObjectRecord,projectSurfaceCell(currentOwnerPosition,currentMapSurface,currentRenderOptions),currentRenderOptions).screen;
 const currentCenteredAnchor=usesTileAnchor(currentObjectRecord);
 const currentSpriteLeft=currentSpritePosition.x-currentSpriteSize*(currentCenteredAnchor?.5:currentObjectRecord.anchorX);
 const currentSpriteTop=currentSpritePosition.y-currentSpriteSize*(currentCenteredAnchor?1:currentObjectRecord.anchorY);
 let currentConstrainedDepth=currentBaseDepth;
 for(let currentCellRow=0;currentCellRow<currentMapSurface.rows;currentCellRow++)for(let currentCellColumn=0;currentCellColumn<currentMapSurface.columns;currentCellColumn++){
  const currentCellPosition={column:currentCellColumn,row:currentCellRow};
  if(readSurfaceHeight(currentCellPosition,currentMapSurface)<=currentOwnerHeight)continue;
  const currentViewPosition=rotateSurfacePosition(currentCellPosition,currentRenderOptions.rotation??0);
  // 두 축 중 하나라도 뒤에 있는 대각선 이웃은 앞쪽 장애물로 간주하지 않는다.
  if(currentViewPosition.column<currentMinimumColumn||currentViewPosition.row<currentMinimumRow)continue;
  if(currentViewPosition.column<=currentMaximumColumn&&currentViewPosition.row<=currentMaximumRow)continue;
  const currentCellCenter=projectSurfaceCell(currentCellPosition,currentMapSurface,currentRenderOptions);
  if(currentCellCenter.x+currentRenderOptions.tileWidth/2<=currentSpriteLeft||currentCellCenter.x-currentRenderOptions.tileWidth/2>=currentSpriteLeft+currentSpriteSize||currentCellCenter.y+currentRenderOptions.tileHeight/2<=currentSpriteTop||currentCellCenter.y-currentRenderOptions.tileHeight/2>=currentSpriteTop+currentSpriteSize)continue;
  const currentTerrainDepth=resolveFieldSurfaceDepth(currentCellPosition,currentMapSurface,currentRenderOptions);
  const currentLayerPadding = billboardLayerPadding(currentObjectRecord);
  currentConstrainedDepth=Math.min(currentConstrainedDepth,currentTerrainDepth-currentLayerPadding-1);
 }
 return currentConstrainedDepth;
}

/** 높은 지면에서는 실제 접지점 주변의 같은 높이 윗면보다 앞에 그린다.
 * 바닥·측벽의 순서는 유지하고 더 높은 지형의 가림은 이후 제약에서 처리한다. */
export function resolveRaisedContactDepth(currentObjectRecord,currentMapSurface,currentRenderOptions,currentBaseDepth){
 const currentOwnerHeight=readSurfaceHeight(currentObjectRecord.position,currentMapSurface);
 if(currentOwnerHeight<=0||!usesBillboardPlacement(currentObjectRecord)||!usesTileAnchor(currentObjectRecord))return currentBaseDepth;
 const currentContactOffset=resolveBillboardAnchorOffset(currentObjectRecord);
 const currentContactColumn=currentObjectRecord.position.column+currentContactOffset.column;
 const currentContactRow=currentObjectRecord.position.row+currentContactOffset.row;
 let currentContactDepth=currentBaseDepth;
 for(const currentCellColumn of new Set([Math.floor(currentContactColumn),Math.ceil(currentContactColumn)]))for(const currentCellRow of new Set([Math.floor(currentContactRow),Math.ceil(currentContactRow)])){
  if(currentCellColumn<0||currentCellRow<0||currentCellColumn>=currentMapSurface.columns||currentCellRow>=currentMapSurface.rows)continue;
  const currentContactPosition={column:currentCellColumn,row:currentCellRow};
  if(readSurfaceHeight(currentContactPosition,currentMapSurface)!==currentOwnerHeight)continue;
  currentContactDepth=Math.max(currentContactDepth,resolveFieldSurfaceDepth(currentContactPosition,currentMapSurface,currentRenderOptions)+TERRAIN_DEPTH.overlay+TERRAIN_DEPTH.actor);
 }
 return currentContactDepth;
}

/** 접지 윗면을 보정한 뒤 높은 지형의 가림 한계를 적용한다. */
export function resolveSceneryBaseDepth(currentObjectRecord,currentMapSurface,currentRenderOptions=FIELD_RENDER_METRICS){
 const currentAnchorOffset=resolveBillboardDepthOffset(currentObjectRecord,currentRenderOptions);
 const currentActorSideOffset=currentAnchorOffset.column+currentAnchorOffset.row>0?TERRAIN_DEPTH.actor:0;
 const currentAnchorDepthOffset=usesTileAnchor(currentObjectRecord)?(currentAnchorOffset.column+currentAnchorOffset.row)*TERRAIN_DEPTH.stride:0;
 const currentBaseDepth=resolveFieldSurfaceDepth(currentObjectRecord.position,currentMapSurface,currentRenderOptions)+currentAnchorDepthOffset+TERRAIN_DEPTH.overlay+currentActorSideOffset;
 return constrainBillboardTerrainDepth(currentObjectRecord,currentMapSurface,currentRenderOptions,resolveRaisedContactDepth(currentObjectRecord,currentMapSurface,currentRenderOptions,currentBaseDepth));
}

export const BILLBOARD_ORDER_DEPTH_GAP = 0.01;

/** 점유 사각형과 화면 범위를 함께 사용해 서로 가릴 수 있는 빌보드만 비교한다. */
export function measureSceneryOrderBounds(currentObjectRecord,currentMapSurface,currentRenderOptions){
 const currentColumnCount=currentObjectRecord.groundFootprintColumns??1,currentRowCount=currentObjectRecord.groundFootprintRows??1;
 const currentCornerPositions=[[0,0],[currentColumnCount-1,0],[0,currentRowCount-1],[currentColumnCount-1,currentRowCount-1]].map(([currentColumnOffset,currentRowOffset])=>rotateSurfacePosition({column:currentObjectRecord.position.column+currentColumnOffset,row:currentObjectRecord.position.row+currentRowOffset},currentRenderOptions.rotation??0));
 const currentSpritePoint=resolveFieldSceneryPlacement(currentObjectRecord,projectSurfaceCell(currentObjectRecord.position,currentMapSurface,currentRenderOptions),currentRenderOptions).screen;
 const currentSpriteSize=currentObjectRecord.displayHeight*(currentRenderOptions.billboardScale??BILLBOARD_RENDER_SCALE);
 const currentCenteredAnchor=usesTileAnchor(currentObjectRecord);
 const currentSpriteLeft=currentSpritePoint.x-currentSpriteSize*(currentCenteredAnchor?.5:currentObjectRecord.anchorX);
 const currentSpriteTop=currentSpritePoint.y-currentSpriteSize*(currentCenteredAnchor?1:currentObjectRecord.anchorY);
 return {minColumn:Math.min(...currentCornerPositions.map(currentCornerPosition=>currentCornerPosition.column)),maxColumn:Math.max(...currentCornerPositions.map(currentCornerPosition=>currentCornerPosition.column)),minRow:Math.min(...currentCornerPositions.map(currentCornerPosition=>currentCornerPosition.row)),maxRow:Math.max(...currentCornerPositions.map(currentCornerPosition=>currentCornerPosition.row)),left:currentSpriteLeft,right:currentSpriteLeft+currentSpriteSize,top:currentSpriteTop,bottom:currentSpriteTop+currentSpriteSize,height:readSurfaceHeight(currentObjectRecord.position,currentMapSurface)};
}

/** 긴 점유의 먼 끝이 앞 행·열의 작은 개체를 덮지 않도록 선후 관계를 적용한다. */
export function resolveFieldSceneryDepth(currentObjectRecord,currentMapSurface,currentRenderOptions=FIELD_RENDER_METRICS){
 const currentBaseDepth=resolveSceneryBaseDepth(currentObjectRecord,currentMapSurface,currentRenderOptions);
 if(!Number.isFinite(currentObjectRecord.displayHeight)||!usesBillboardPlacement(currentObjectRecord))return currentBaseDepth;
 const currentCandidateObjects=(currentMapSurface.objects??[]).filter(currentCandidateRecord=>usesBillboardPlacement(currentCandidateRecord)&&Number.isFinite(currentCandidateRecord.displayHeight)&&currentCandidateRecord!==currentObjectRecord&&(!currentObjectRecord.id||currentCandidateRecord.id!==currentObjectRecord.id));
 currentCandidateObjects.push(currentObjectRecord);
 const currentBoundsRecords=currentCandidateObjects.map(currentCandidateRecord=>measureSceneryOrderBounds(currentCandidateRecord,currentMapSurface,currentRenderOptions));
 const currentResolvedDepths=new Map(),currentVisitingIndices=new Set();
 const resolveOrderedObjectDepth=currentTargetIndex=>{
  if(currentResolvedDepths.has(currentTargetIndex))return currentResolvedDepths.get(currentTargetIndex);
  if(currentVisitingIndices.has(currentTargetIndex))throw Error('빌보드 점유 정렬에 순환 관계가 있습니다.');
  currentVisitingIndices.add(currentTargetIndex);
  const currentTargetRecord=currentCandidateObjects[currentTargetIndex],currentTargetBounds=currentBoundsRecords[currentTargetIndex];
  let currentTargetDepth=resolveSceneryBaseDepth(currentTargetRecord,currentMapSurface,currentRenderOptions);
  for(let currentOtherIndex=0;currentOtherIndex<currentCandidateObjects.length;currentOtherIndex++){
   if(currentOtherIndex===currentTargetIndex)continue;
   const currentOtherBounds=currentBoundsRecords[currentOtherIndex];
   if(currentTargetBounds.height!==currentOtherBounds.height||currentTargetBounds.left>=currentOtherBounds.right||currentOtherBounds.left>=currentTargetBounds.right||currentTargetBounds.top>=currentOtherBounds.bottom||currentOtherBounds.top>=currentTargetBounds.bottom)continue;
   const currentColumnOverlap=currentTargetBounds.minColumn<=currentOtherBounds.maxColumn&&currentOtherBounds.minColumn<=currentTargetBounds.maxColumn;
   const currentRowOverlap=currentTargetBounds.minRow<=currentOtherBounds.maxRow&&currentOtherBounds.minRow<=currentTargetBounds.maxRow;
   if((currentColumnOverlap&&currentTargetBounds.minRow>currentOtherBounds.maxRow)||(currentRowOverlap&&currentTargetBounds.minColumn>currentOtherBounds.maxColumn)){
    const currentOtherRecord=currentCandidateObjects[currentOtherIndex];
    const currentLayerPadding = billboardLayerPadding(currentOtherRecord);
    currentTargetDepth=Math.max(currentTargetDepth,resolveOrderedObjectDepth(currentOtherIndex)+currentLayerPadding+BILLBOARD_ORDER_DEPTH_GAP);
   }
  }
  currentVisitingIndices.delete(currentTargetIndex);
  currentTargetDepth=constrainBillboardTerrainDepth(currentTargetRecord,currentMapSurface,currentRenderOptions,currentTargetDepth);
  // 같은 평지에서 탑 받침대와 겹치는 낮은 지면 장식만 받침대 뒤에 둔다.
  if(currentTargetRecord.kind===FIELD_SCENERY_KIND.decoration && currentTargetRecord.billboardBlocksMovement===false &&
     currentTargetBounds.height===0 && currentTargetBounds.bottom-currentTargetBounds.top<=currentRenderOptions.tileHeight){
   for(const tower of currentMapSurface.objects??[]){
    if(tower.kind!==FIELD_SCENERY_KIND.tower||readSurfaceHeight(tower.position,currentMapSurface)!==0)continue;
    const center=projectSurfaceCell(tower.position,currentMapSurface,currentRenderOptions);
    const halfWidth=currentRenderOptions.tileWidth/2,halfHeight=currentRenderOptions.tileHeight/2;
    if(currentTargetBounds.left>=center.x+halfWidth||currentTargetBounds.right<=center.x-halfWidth||
       currentTargetBounds.top>=center.y+halfHeight||currentTargetBounds.bottom<=center.y-halfHeight)continue;
    currentTargetDepth=Math.min(currentTargetDepth,resolveSceneryBaseDepth(tower,currentMapSurface,currentRenderOptions)-BILLBOARD_ORDER_DEPTH_GAP);
   }
  }
  currentResolvedDepths.set(currentTargetIndex,currentTargetDepth);
  return currentTargetDepth;
 };
 return resolveOrderedObjectDepth(currentCandidateObjects.length-1);
}

/** 소속 타일 중심에서 그림자 중심까지의 월드 변위(칸). v1은 교차점, v2는 점유 중심을 기준으로 한다. */
export function resolveShadowGroundOffset(record){
 const version=record.shadowCoordinateVersion??1;
 if(version!==1&&version!==2)throw new Error('지원하지 않는 그림자 좌표 버전');
 const origin=version===1&&record.billboardAnchorMode===TILE_INTERSECTION
  ?resolveBillboardIntersectionOffset(record)
  :{column:((record.groundFootprintColumns??1)-1)/2,row:((record.groundFootprintRows??1)-1)/2};
 return {column:origin.column+(record.shadowOffsetColumn??0),row:origin.row+(record.shadowOffsetRow??0)};
}

/** 정면 고정 장식의 접지점과 외곽 방향에 같은 좌표 규칙을 적용한다. */
export function usesScreenFacingContact(record) {
  return record.kind === FIELD_SCENERY_KIND.decoration &&
    record.billboardAnchorMode === TILE_INTERSECTION && record.shadowCoordinateVersion === 2;
}

/** 열 방향으로 이어지는 장식은 투영 대각선이 달라진 시점에서만 좌우를 바꾼다. */
export function mirrorsColumnDecoration(record, rotation) {
 return record.alignToColumn === true && usesScreenFacingContact(record) && rotation % 2 !== 0;
}

/** 정면을 유지하는 장식은 접지점만 지면과 함께 돌린다. 그림 안의 접지점부터 이미지 하단까지는 화면 방향을 유지한다. */
export function resolveViewAnchorOffset(record,rotation,anchor){
 if(!rotation || !usesScreenFacingContact(record)){
  return rotateSurfacePosition(anchor,rotation);
 }
 const contact=resolveShadowGroundOffset(record);
 const rotated=rotateSurfacePosition(contact,rotation);
 // 접지 중심 상대 열·행을 맞바꾸면 화면의 높이는 유지되고 가로 거리만 반전된다.
 const mirror=mirrorsColumnDecoration(record,rotation);
 const column=anchor.column-contact.column, row=anchor.row-contact.row;
 return {
  column:rotated.column+(mirror ? row : column),
  row:rotated.row+(mirror ? column : row),
 };
}

/** 논리 앵커는 월드 좌표로 유지하고 이미지의 표시 위치만 시점에 맞춰 투영한다. */
export function resolveFieldSceneryPlacement(currentObjectRecord,currentTileCenter,currentRenderOptions=FIELD_RENDER_METRICS){
 const currentAnchorOffset=resolveBillboardAnchorOffset(currentObjectRecord);
 const currentViewOffset=resolveViewAnchorOffset(currentObjectRecord,currentRenderOptions.rotation??0,currentAnchorOffset);
 return {position:{column:currentObjectRecord.position.column+currentAnchorOffset.column,row:currentObjectRecord.position.row+currentAnchorOffset.row},
  screen:{x:currentTileCenter.x+(currentViewOffset.column-currentViewOffset.row)*currentRenderOptions.tileWidth/2,
   y:currentTileCenter.y+(currentViewOffset.column+currentViewOffset.row)*currentRenderOptions.tileHeight/2}};
}
