import {buildRimStrokes,insetRim,cliffProjection,contour,curvedPanel,edgeMaterial} from '../cliff-rim.mjs';
import {drawFieldContactGradient} from '../../core/contact-shadow.mjs';
import {cachedGroundTile, cacheShadowTiles} from './static-textures.mjs';
import {cacheStaticGraphicBounds} from './static-graphics.mjs';
import {RENDER_DATA, TERRAIN_DEPTH, TERRAIN_MATERIAL_BOUNDARY_ENABLED, resolveMapRenderOptions, BILLBOARD_RENDER_SCALE, FIELD_ELEVATION_EDGE_STYLE, FIELD_GROUND_EDGE_STYLE, FIELD_MESH_BOUNDARY_STYLE, FIELD_SAFE_TOWER_PROFILE, FIELD_SAFE_AURA_PROFILE, resolveFieldActorContactShadow} from '../../core/render-constants.mjs';
import {LEGACY_TOWER_TEXTURE} from './legacy-assets.mjs';
import {readGroundSurfaceHeight, FIELD_RENDER_METRICS, rotateSurfacePosition, readSurfaceHeight, findSurfaceStair} from '../../surface/field-surface.mjs';
import {groundCornerLight, FIELD_FACE_KIND, FIELD_QUAD_TRIANGLES, FIELD_CELL_CORNERS, FIELD_BOUNDARY_NEIGHBORS, resolveFieldSurfaceDepth, buildFieldCellGeometry, buildFieldPanelVertices, buildElevationBorders, buildFieldMaterialEdges, buildFieldRoadEdges, buildFieldCliffEdges, buildContinuousCliffLayers, resolveTerrainAmbientTint, resolveFieldAuraUvs} from '../terrain.mjs';
import {mirrorsColumnDecoration, usesScreenFacingContact, resolveViewAnchorOffset, usesTileAnchor, FIELD_SCENERY_KIND, resolveBillboardGroundDepth, resolveShadowGroundOffset, resolveBillboardAnchorOffset, resolveBillboardDepthOffset, BILLBOARD_FRONT_DEPTH_OFFSET, BILLBOARD_ANCHORED_LAYER_OFFSET, resolveFieldSceneryPlacement} from '../placement.mjs';
import {resolveMonsterFieldShadow, BILLBOARD_SHADOW_PROFILE, buildBillboardShadowPolygon, clipBillboardShadowPolygon, buildBillboardShadowLayers, buildBuildingShadowLayers} from '../shadows.mjs';
import {FIELD_OCCLUSION_ALPHA, shouldFadeFieldOccluder, FIELD_OCCLUSION_SAMPLE_COUNT, FIELD_OCCLUSION_ALPHA_THRESHOLD, containsFieldOcclusionPoint} from '../occlusion.mjs';
import {readFieldFrameAlpha} from './pixels.mjs';

const OCCLUSION_BASE_ALPHA = 'fieldOcclusionBaseAlpha';
const OCCLUSION_BOUNDS = 'fieldOcclusionBounds';
const OCCLUSION_CELL_SOURCES = 'fieldOcclusionCellSources';
const OCCLUSION_EDGE_SOURCES = 'fieldOcclusionEdgeSources';
const OCCLUSION_EDGE_ALPHA = 'fieldOcclusionEdgeBaseAlpha';
const TERRAIN_POLYGON_KEY = 'fieldOcclusionPolygon';
const MIN_TERRAIN_SAMPLES = 3;
const FIELD_OCCLUSION_KEY = 'fieldOcclusionKind';
const OBSTACLE_OCCLUSION_KIND = 'obstacle';
const TOWN_RENDER_KIND = 'town';

/** 체급과 비행 여부를 검증한 뒤 발밑에 그린다. 잘못된 설정은 그리기 전에 거부한다. */
export function drawMonsterFieldShadow(graphics,point,profile,displayHeight){
 const metrics=resolveMonsterFieldShadow(profile,displayHeight);
 drawFieldContactGradient(graphics,point,metrics);
 return metrics;
}

export function drawFieldActorContactShadow(currentShadowGraphics,currentScreenPosition,currentShadowProfileName='contrast'){
 const currentShadowMetrics=resolveFieldActorContactShadow(currentShadowProfileName);
 drawFieldContactGradient(currentShadowGraphics,currentScreenPosition,currentShadowMetrics);
 return currentShadowMetrics;
}

export function drawFieldMeshBoundary(currentGameScene,currentPanelPoints,currentRenderDepth){
 const currentMeshGraphic=currentGameScene.add.graphics().setDepth(currentRenderDepth);
 currentMeshGraphic.lineStyle(FIELD_MESH_BOUNDARY_STYLE.width,FIELD_MESH_BOUNDARY_STYLE.color,FIELD_MESH_BOUNDARY_STYLE.alpha);
 currentMeshGraphic.strokePoints(currentPanelPoints,true);
 currentMeshGraphic.lineBetween(currentPanelPoints[0].x,currentPanelPoints[0].y,currentPanelPoints[2].x,currentPanelPoints[2].y);
 return currentMeshGraphic;
}

const panelWeights=new WeakMap();
export function drawFieldTexturePanel(currentGameScene,currentPanelPoints,currentTextureKey,currentRenderDepth,currentUvCorners=[0,0,1,0,1,1,0,1],shifts,wall=false){
 if(!currentGameScene.textures.exists(currentTextureKey))throw Error('필드 텍스처 누락: '+currentTextureKey);
 const currentPanelGeometry=buildFieldPanelVertices(currentPanelPoints);
 const currentPanelUvs=FIELD_QUAD_TRIANGLES.flatMap(currentPointIndex=>currentUvCorners.slice(currentPointIndex*2,currentPointIndex*2+2));
 const curve=shifts?.some(Boolean)&&curvedPanel(currentPanelPoints,shifts,wall,currentUvCorners,currentPanelGeometry.center);
 const currentPanelMesh=currentGameScene.add.mesh(currentPanelGeometry.center.x,currentPanelGeometry.center.y,currentTextureKey,undefined,curve?curve.vertices:currentPanelGeometry.vertices,curve?curve.uvs:currentPanelUvs);
 if(curve)panelWeights.set(currentPanelMesh,curve.weights);
 currentPanelMesh.hideCCW=false;
 currentPanelMesh.ignoreDirtyCache=true;
 currentPanelMesh.setOrtho(currentPanelMesh.width,currentPanelMesh.height);
 currentPanelMesh.setDepth(currentRenderDepth);
 return currentPanelMesh;
}

/** 화면 CSS 픽셀 기준 두께를 유지하며 배율 변경 때만 선을 다시 그린다. */
export function drawFieldElevationOutline(currentGameScene,currentEdgeSegments,currentRenderDepth,currentOutlineStyle=FIELD_ELEVATION_EDGE_STYLE){
 return drawContourStrokes(currentGameScene,currentEdgeSegments.map(points=>({points,style:currentOutlineStyle})),currentRenderDepth);
}

function drawContourStrokes(currentGameScene,strokes,currentRenderDepth){
 const currentEdgeGraphic=currentGameScene.add.graphics().setDepth(currentRenderDepth);
 let previousStrokeWidth=null;
 const synchronizeElevationWidth=()=>{
  const currentStrokeWidth=currentGameScene.scale.displayScale.x/currentGameScene.cameras.main.zoom;
  if(currentStrokeWidth===previousStrokeWidth)return;
  previousStrokeWidth=currentStrokeWidth;
  currentEdgeGraphic.clear();
  for(const stroke of strokes){
   const {style}=stroke;
   const points=insetRim(stroke.points,stroke.insetPixels,currentStrokeWidth);
   currentEdgeGraphic.lineStyle(currentStrokeWidth*style.width,style.color,style.alpha);
   for(let index=1;index<points.length;index++){
    const from=points[index-1],to=points[index];
    currentEdgeGraphic.lineBetween(from.x,from.y,to.x,to.y);
   }
  }
 };
 synchronizeElevationWidth();
 currentGameScene.events.on('postupdate',synchronizeElevationWidth);
 currentEdgeGraphic.once('destroy',()=>currentGameScene.events.off('postupdate',synchronizeElevationWidth));
 return cacheStaticGraphicBounds(currentEdgeGraphic,strokes.flatMap(stroke=>stroke.points));
}

export function applyTerrainAmbientTint(currentRenderObject,currentMapSurface){
 const currentAmbientTint=resolveTerrainAmbientTint(currentMapSurface);
 currentRenderObject.setData?.('terrainAmbientTint',currentAmbientTint);
 if(currentAmbientTint===0xffffff)return currentRenderObject;
 if(currentRenderObject.type==='Mesh'){
  for(const currentMeshVertex of currentRenderObject.vertices)currentMeshVertex.color=currentAmbientTint;
 }else if(currentRenderObject.setTint){currentRenderObject.setTint(currentAmbientTint);}
 return currentRenderObject;
}

const STEP_UVS=[.15,.4,.85,.4,.85,.6,.15,.6];
const STEP_TOP_LIGHT=.94;
const STEP_BASE_LIGHT=.66;
const CLIFF_BASE_LIGHT=.78;

// 한 끝이 지면에 닿는 경사 끝도 얇은 턱이다. 절벽 재질을 삼각형 안에 압축하지 않는다.
function usesStepMaterial(points,height){
 const left=points[3].y-points[0].y;
 const right=points[2].y-points[1].y;
 return Math.max(left,right)<=height+1e-6;
}

// 주변광 적용 후 측벽의 높이에 따라 정점의 밝기를 조절한다.
function shadePanel(panel,top,base,corners=[top,top,base,base]){
 const weights=panelWeights.get(panel);
 for(const [index,vertex] of panel.vertices.entries()){
  const light=weights?weights[index](corners):corners[FIELD_QUAD_TRIANGLES[index]];
  const channel=shift=>Math.round(((vertex.color>>shift)&255)*light);
  vertex.color=(channel(16)<<16)|(channel(8)<<8)|channel(0);
 }
}

export function drawFieldCellObjects(currentGameScene,currentCellPosition,currentMapSurface,currentRenderOptions,currentTextureKeys,currentRenderDepth,currentShowMesh=false,currentBillboardRecords=currentMapSurface.objects??[]){
 const currentGroundDepth=currentRenderOptions.groundDepth??resolveBillboardGroundDepth(currentCellPosition,currentMapSurface,currentRenderOptions,currentRenderDepth,currentBillboardRecords);
 const currentCellFaces=buildFieldCellGeometry(currentCellPosition,currentMapSurface,currentRenderOptions);
 const currentHasElevation=readSurfaceHeight(currentCellPosition,currentMapSurface)>0;
 const currentTreadCount=currentCellFaces.filter(currentFaceRecord=>currentFaceRecord.kind===FIELD_FACE_KIND.tread).length;
 const currentRenderObjects=[];
 const groundLight=groundCornerLight(currentCellPosition,currentMapSurface,currentRenderOptions);
 const shadedGround=[];
 const stepPanels=[];
 const cliffPanels=[];
 const ground=currentCellFaces.find(face=>face.kind===FIELD_FACE_KIND.ground);
 const projection=ground&&cliffProjection(currentCellPosition,currentMapSurface,currentRenderOptions,ground.points);
 const style=ground&&edgeMaterial(currentCellPosition,currentMapSurface);
 const projectEdges=edges=>projection?edges.map(edge=>contour(edge.map(projection.edge),edge.map(projection.edgeShift))):edges;
 for(const [currentFaceIndex,face] of currentCellFaces.entries()){
  const wallShifts=projection?.shifts&&face.kind===FIELD_FACE_KIND.cliff?face.points.map(projection.wallShift):undefined;
  let currentFaceRecord=face;
  if(projection&&face.kind===FIELD_FACE_KIND.cliff)currentFaceRecord={...face,points:face.points.map(projection.wall)};
  if(projection&&face===ground)currentFaceRecord={...face,points:face.points.map(projection.move)};
  const currentFaceDepth=(currentFaceRecord.kind===FIELD_FACE_KIND.ground?currentGroundDepth:currentRenderDepth)+currentFaceIndex/(currentCellFaces.length+1);
  if(currentFaceRecord.kind===FIELD_FACE_KIND.bridge){
   if(!currentGameScene.textures.exists(currentFaceRecord.textureKey))throw Error('교량 스프라이트 누락: '+currentFaceRecord.textureKey);
   const currentBridgeDepth=currentFaceRecord.depthAnchor
    ?Math.max(currentRenderDepth,resolveFieldSurfaceDepth(currentFaceRecord.depthAnchor,currentMapSurface,currentRenderOptions))+currentFaceRecord.structureLayer
    :currentFaceDepth+currentFaceRecord.depthOffset;
   const currentBridgePanel=drawFieldTexturePanel(currentGameScene,currentFaceRecord.points,currentFaceRecord.textureKey,currentBridgeDepth,currentFaceRecord.uvCorners);
   markFieldOcclusionObject(currentBridgePanel,currentFaceRecord.points);
   currentRenderObjects.push(currentBridgePanel);
   if(currentShowMesh)currentRenderObjects.push(drawFieldMeshBoundary(currentGameScene,currentFaceRecord.points,currentBridgeDepth+.002));
   continue;
  }
  const currentTextureKey=currentTextureKeys[currentFaceRecord.kind];
  if(!currentGameScene.textures.exists(currentTextureKey))throw Error('필드 텍스처 누락: '+currentTextureKey);
  if(currentFaceRecord.kind===FIELD_FACE_KIND.cliff){
   if(ground&&usesStepMaterial(face.points,currentRenderOptions.elevationHeight)){
    const material=currentTextureKeys.underlay??currentTextureKeys.ground;
    const panel=drawFieldTexturePanel(currentGameScene,currentFaceRecord.points,material,currentFaceDepth,STEP_UVS,wallShifts,true);
    markFieldOcclusionObject(panel,currentFaceRecord.points);
    stepPanels.push(panel);
    currentRenderObjects.push(panel);
   }else{
    const currentSourceImage=currentGameScene.textures.get(currentTextureKey).getSourceImage();
    const currentWallLayers=buildContinuousCliffLayers(currentFaceRecord.points,currentSourceImage,currentCellPosition,currentRenderOptions);
    for(const currentWallLayer of currentWallLayers){
     const currentWallPanel=drawFieldTexturePanel(currentGameScene,currentWallLayer.points,currentTextureKey,currentFaceDepth,currentWallLayer.uvCorners,wallShifts,true);
     markFieldOcclusionObject(currentWallPanel,currentWallLayer.points);
     const top=currentFaceRecord.points[0].y;
     const height=currentFaceRecord.points[3].y-top;
     if(height>0&&Math.abs(currentFaceRecord.points[2].y-currentFaceRecord.points[1].y-height)<1e-6){
      const lightAt=point=>1-(1-CLIFF_BASE_LIGHT)*(point.y-top)/height;
      cliffPanels.push([currentWallPanel,lightAt(currentWallLayer.points[0]),lightAt(currentWallLayer.points[3])]);
     }
     currentRenderObjects.push(currentWallPanel);
    }
    // 윗면의 재질을 짧게 내려 측벽으로 사라지게 한다. 양 끝의 실제 높이를 넘지 않는다.
    if(style?.cover){
     const [a,b,c,d]=currentFaceRecord.points;
     const limit=style.cover*currentRenderOptions.elevationHeight;
     const lower=(top,bottom)=>({...top,y:Math.min(bottom.y,top.y+limit)});
     const strip=[a,b,lower(b,c),lower(a,d)];
     const key=currentTextureKeys.underlay??currentTextureKeys.ground;
     const cap=drawFieldTexturePanel(currentGameScene,strip,key,currentFaceDepth+.001,STEP_UVS,wallShifts,true);
     const weights=panelWeights.get(cap);
     const opacity=[.86,.86,0,0];
     for(const [i,vertex] of cap.vertices.entries())vertex.alpha=weights?weights[i](opacity):opacity[FIELD_QUAD_TRIANGLES[i]];
     markFieldOcclusionObject(cap,strip);
     currentRenderObjects.push(cap);
    }
   }
  }else{
   const currentUvCorners=currentFaceRecord.kind===FIELD_FACE_KIND.tread?[0,0,1/currentTreadCount,0,1/currentTreadCount,1,0,1]:undefined;
   const drawPanel=(key,depth)=>{
    if(currentFaceRecord.kind===FIELD_FACE_KIND.ground){
     // 캐시 이미지는 정점별 색을 가질 수 없으므로 그림자가 닿는 지면만 메시로 유지한다.
     if(groundLight||projection?.shifts){
      const panel=drawFieldTexturePanel(currentGameScene,currentFaceRecord.points,key,depth,undefined,projection?.shifts);
      if(groundLight)shadedGround.push(panel);
      return panel;
     }
     const image=cachedGroundTile(currentGameScene,currentFaceRecord.points,key,depth,currentRenderOptions,drawFieldTexturePanel);
     if(image)return image;
    }
    return drawFieldTexturePanel(currentGameScene,currentFaceRecord.points,key,depth,currentUvCorners);
   };
   if(currentFaceRecord.kind===FIELD_FACE_KIND.ground&&currentTextureKeys.underlay){
    const currentUnderlayPanel=drawPanel(currentTextureKeys.underlay,currentFaceDepth);
    if(currentHasElevation)markFieldOcclusionObject(currentUnderlayPanel,currentFaceRecord.points);
    currentRenderObjects.push(currentUnderlayPanel);
   }
   const currentTerrainPanel=drawPanel(currentTextureKey,currentFaceDepth+.001);
   if(currentHasElevation)markFieldOcclusionObject(currentTerrainPanel,currentFaceRecord.points);
   currentRenderObjects.push(currentTerrainPanel);
  }
  if(!style&&(currentFaceRecord.kind===FIELD_FACE_KIND.tread||currentFaceRecord.kind===FIELD_FACE_KIND.cliff)){
   // 측벽과 디딤면의 경계는 각 면의 깊이를 따라 앞쪽 지형에 가려진다.
   const currentFaceSegments=currentFaceRecord.kind===FIELD_FACE_KIND.cliff?buildFieldCliffEdges(currentCellPosition,currentMapSurface,face.points,currentRenderOptions):currentFaceRecord.points.map((currentStartPoint,currentPointIndex)=>[currentStartPoint,currentFaceRecord.points[(currentPointIndex+1)%currentFaceRecord.points.length]]);
   // 재질을 입힌 턱은 음영으로 구분한다. 기존 직선 외곽선을 덧그리지 않는다.
   const segments=projection?currentFaceSegments.map(segment=>contour(segment.map(projection.wall),segment.map(projection.wallShift))):currentFaceSegments;
   currentRenderObjects.push(drawFieldElevationOutline(currentGameScene,segments,currentFaceDepth+.002));
  }
  if(currentShowMesh)currentRenderObjects.push(drawFieldMeshBoundary(currentGameScene,currentFaceRecord.points,currentFaceDepth+.002));
 }
 if(currentTextureKeys.roadConnectionMask!==undefined&&!findSurfaceStair(currentCellPosition,currentMapSurface)){
  const currentRoadEdges=buildFieldRoadEdges(currentCellPosition,currentMapSurface,currentTextureKeys.roadConnectionMask,currentRenderOptions,currentTextureKeys.fullTileRoad);
  if(currentRoadEdges.length)currentRenderObjects.push(drawFieldElevationOutline(currentGameScene,projectEdges(currentRoadEdges),currentGroundDepth+.98,FIELD_GROUND_EDGE_STYLE));
 }
 if(TERRAIN_MATERIAL_BOUNDARY_ENABLED&&currentTextureKeys.resolveGroundMaterial){
  const currentMaterialEdges=buildFieldMaterialEdges(currentCellPosition,currentMapSurface,currentTextureKeys.resolveGroundMaterial,currentRenderOptions,currentTextureKeys.blends);
  if(currentMaterialEdges.length)currentRenderObjects.push(drawFieldElevationOutline(currentGameScene,projectEdges(currentMaterialEdges),currentGroundDepth+.99,FIELD_GROUND_EDGE_STYLE));
 }
 const currentElevationEdges=buildElevationBorders(currentCellPosition,currentMapSurface,currentRenderOptions);
 if(projection)for(const border of currentElevationEdges){
  border.shifts=border.points.map(projection.edgeShift);
  border.points=border.points.map(projection.edge);
 }
 if(currentElevationEdges.length)currentRenderObjects.push(drawContourStrokes(currentGameScene,buildRimStrokes(currentElevationEdges,currentCellPosition,currentRenderOptions),currentGroundDepth+0.99));
 if(currentHasElevation){
  const currentOcclusionSources=currentRenderObjects.filter(currentRenderObject=>currentRenderObject.getData?.(OCCLUSION_BASE_ALPHA)!==undefined);
  for(const currentSourceObject of currentOcclusionSources)currentSourceObject.setData(OCCLUSION_CELL_SOURCES,currentOcclusionSources);
  for(const currentRenderObject of currentRenderObjects){
   if(currentRenderObject.getData?.(OCCLUSION_BASE_ALPHA)!==undefined)continue;
   currentRenderObject.setData?.(OCCLUSION_EDGE_SOURCES,currentOcclusionSources);
   currentRenderObject.setData?.(OCCLUSION_EDGE_ALPHA,currentRenderObject.alpha??1);
  }
 }
 for(const currentRenderObject of currentRenderObjects)applyTerrainAmbientTint(currentRenderObject,currentMapSurface);
 for(const panel of shadedGround)shadePanel(panel,1,1,groundLight);
 for(const panel of stepPanels)shadePanel(panel,STEP_TOP_LIGHT,style?1-style.shade:STEP_BASE_LIGHT);
 for(const [panel,top,base] of cliffPanels)shadePanel(panel,top,base);
 return currentRenderObjects;
}

export function drawFieldAuraPanel(currentGameScene,currentPanelPoints,currentTextureKey,currentRenderDepth){
 const currentSourceImage=currentGameScene.textures.get(currentTextureKey).getSourceImage();
 const currentAuraMesh=drawFieldTexturePanel(currentGameScene,currentPanelPoints,currentTextureKey,currentRenderDepth,resolveFieldAuraUvs(0,currentSourceImage.width,currentSourceImage.height));
 currentAuraMesh.setAlpha(FIELD_SAFE_AURA_PROFILE.alpha);
 const synchronizeFieldAura=(currentTimeMilliseconds)=>{
  const currentFrameIndex=Math.floor(currentTimeMilliseconds/FIELD_SAFE_AURA_PROFILE.frameDuration)%FIELD_SAFE_AURA_PROFILE.frames;
  const currentUvCorners=resolveFieldAuraUvs(currentFrameIndex,currentSourceImage.width,currentSourceImage.height);
  for(const [currentVertexIndex,currentCornerIndex] of FIELD_QUAD_TRIANGLES.entries()){
   const currentMeshVertex=currentAuraMesh.vertices[currentVertexIndex];
   currentMeshVertex.u=currentMeshVertex.tu=currentUvCorners[currentCornerIndex*2];
   currentMeshVertex.v=currentMeshVertex.tv=currentUvCorners[currentCornerIndex*2+1];
  }
 };
 currentGameScene.events.on('update',synchronizeFieldAura);
 currentAuraMesh.once('destroy',()=>currentGameScene.events.off('update',synchronizeFieldAura));
 return currentAuraMesh;
}

export function drawFieldTowerObject(currentGameScene,currentScreenPosition,currentTextureKey,currentRenderDepth=0,currentTowerProperties={}){
 if(!currentGameScene.textures.exists(currentTextureKey))throw Error('결계탑 텍스처 누락');
 const currentTowerImage=currentGameScene.add.image(currentScreenPosition.x,currentScreenPosition.y,currentTextureKey);
 const currentBaseScale=FIELD_SAFE_TOWER_PROFILE.displayHeight/FIELD_SAFE_TOWER_PROFILE.bodyReferenceHeight;
 const currentDisplayWidth=currentTowerImage.width*currentBaseScale+(currentTowerProperties.displayWidthAdjustment??0);
 const currentDisplayHeight=currentTowerImage.height*currentBaseScale+(currentTowerProperties.displayHeightAdjustment??0);
 if(!Number.isFinite(currentDisplayWidth)||!Number.isFinite(currentDisplayHeight)||currentDisplayWidth<=0||currentDisplayHeight<=0)throw Error('결계탑 표시 크기는 양수여야 합니다.');
 currentTowerImage.setData?.(FIELD_OCCLUSION_KEY,FIELD_SCENERY_KIND.tower);
 return markFieldOcclusionObject(currentTowerImage).setOrigin(currentTowerProperties.anchorX??FIELD_SAFE_TOWER_PROFILE.anchorX/currentTowerImage.width,currentTowerProperties.anchorY??FIELD_SAFE_TOWER_PROFILE.anchorY/currentTowerImage.height).setScale(currentDisplayWidth/currentTowerImage.width,currentDisplayHeight/currentTowerImage.height).setDepth(currentRenderDepth);
}

/** 마을의 재질 경계를 한 번만 그리고 양쪽 타일보다 앞에 배치한다. */
export function drawTownMaterialEdges(currentGameScene,currentCellPosition,resolveGroundMaterial,projectGroundPosition,resolveGroundDepth,currentSurfaceDepth){
 if(!TERRAIN_MATERIAL_BOUNDARY_ENABLED)return [];
 const currentMaterialName=resolveGroundMaterial(currentCellPosition);
 return FIELD_BOUNDARY_NEIGHBORS.filter(currentNeighborOffset=>currentNeighborOffset.column<0||currentNeighborOffset.row<0).flatMap(currentNeighborOffset=>{
  const currentNeighborCell={column:currentCellPosition.column+currentNeighborOffset.column,row:currentCellPosition.row+currentNeighborOffset.row};
  if(currentNeighborCell.column<0||currentNeighborCell.row<0||resolveGroundMaterial(currentNeighborCell)===currentMaterialName)return [];
  const currentEdgePoints=currentNeighborOffset.edge.map(currentCornerIndex=>{const [currentColumnOffset,currentRowOffset]=FIELD_CELL_CORNERS[currentCornerIndex];return projectGroundPosition({column:currentCellPosition.column+currentColumnOffset,row:currentCellPosition.row+currentRowOffset});});
  const edge = drawFieldElevationOutline(currentGameScene,[currentEdgePoints],Math.max(resolveGroundDepth(currentCellPosition),resolveGroundDepth(currentNeighborCell))+currentSurfaceDepth+.01,FIELD_GROUND_EDGE_STYLE);
  return [edge];
 });
}

export function drawBillboardContactShadow(currentGameScene,currentObjectRecord,currentScreenPosition,currentRenderDepth,currentRenderOptions={}){
 if(currentRenderOptions.billboardShadows===false)return null;
 const currentBillboardScale=currentRenderOptions.billboardScale??BILLBOARD_RENDER_SCALE;
 const currentTileWidth=currentRenderOptions.tileWidth??FIELD_RENDER_METRICS.tileWidth;
 const currentTileHeight=currentRenderOptions.tileHeight??FIELD_RENDER_METRICS.tileHeight;
 const currentAnchorOffset=resolveViewAnchorOffset(currentObjectRecord,currentRenderOptions.rotation??0,resolveBillboardAnchorOffset(currentObjectRecord));
 const currentColumnCount=currentObjectRecord.groundFootprintColumns??1,currentRowCount=currentObjectRecord.groundFootprintRows??1;
 const currentShadowSizeVersion=currentObjectRecord.shadowSizeVersion??1;
 if(![1,2].includes(currentShadowSizeVersion))throw new Error('지원하지 않는 그림자 크기 버전');
 const currentShadowColumnLength=currentShadowSizeVersion===2?(currentObjectRecord.shadowScaleX??1)*currentColumnCount:(currentObjectRecord.shadowScaleX??currentColumnCount);
 const currentShadowRowLength=currentShadowSizeVersion===2?(currentObjectRecord.shadowScaleY??1)*currentRowCount:(currentObjectRecord.shadowScaleY??currentRowCount);
 const currentShadowOffset=rotateSurfacePosition(resolveShadowGroundOffset(currentObjectRecord),currentRenderOptions.rotation??0);
 const currentShadowX=currentScreenPosition.x+(currentShadowOffset.column-currentShadowOffset.row)*currentTileWidth/2-(currentAnchorOffset.column-currentAnchorOffset.row)*currentTileWidth*BILLBOARD_SHADOW_PROFILE.insetRatio;
 const currentShadowY=currentScreenPosition.y+(currentShadowOffset.column+currentShadowOffset.row)*currentTileHeight/2-(currentAnchorOffset.column+currentAnchorOffset.row)*currentTileHeight*BILLBOARD_SHADOW_PROFILE.insetRatio;
 const currentDepthAnchorOffset=resolveBillboardDepthOffset(currentObjectRecord,currentRenderOptions);
 const currentAnchorDepthOffset=usesTileAnchor(currentObjectRecord)?(currentDepthAnchorOffset.column+currentDepthAnchorOffset.row)*TERRAIN_DEPTH.stride:0;
 const currentShadowDepth=currentRenderDepth-currentAnchorDepthOffset-(currentDepthAnchorOffset.column+currentDepthAnchorOffset.row>0?TERRAIN_DEPTH.actor:0)-TERRAIN_DEPTH.overlay+TERRAIN_DEPTH.surface+BILLBOARD_SHADOW_PROFILE.depthOffset;
 const center={x:currentShadowX,y:currentShadowY};
 const joins=currentObjectRecord.columnJoins;
 const outlineAtScale=scale=>buildBillboardShadowPolygon(currentColumnCount,currentRowCount,center,{
  columnJoins:joins,
  tileWidth:currentTileWidth,tileHeight:currentTileHeight,
  // 이미지와 같은 방향을 유지하되 접지 중심과 지형 클리핑은 월드 회전을 따른다.
  rotation:!joins && usesScreenFacingContact(currentObjectRecord)
   ? Number(mirrorsColumnDecoration(currentObjectRecord,currentRenderOptions.rotation ?? 0))
   : (currentRenderOptions.rotation ?? 0),
  shadowScaleX:currentShadowColumnLength,shadowScaleY:currentShadowRowLength,shadowShape:currentObjectRecord.shadowShape
 },scale);
 const outline=outlineAtScale(1);
 const currentLayerPolygons=currentObjectRecord.kind===FIELD_SCENERY_KIND.tower && currentObjectRecord.shadowShape
  ?buildBuildingShadowLayers(outline,center,currentObjectRecord,currentTileWidth,currentTileHeight)
  :buildBillboardShadowLayers(outline,center,currentObjectRecord,currentTileHeight,joins ? outlineAtScale : undefined);
 if(!currentLayerPolygons.length)return null;
 const currentMapSurface=currentRenderOptions.shadowSurface;
 if(currentMapSurface){
  const tileCenter={
   x:currentShadowX-(currentShadowOffset.column-currentShadowOffset.row)*currentTileWidth/2,
   y:currentShadowY-(currentShadowOffset.column+currentShadowOffset.row)*currentTileHeight/2,
  };
  const tower=currentObjectRecord.kind===FIELD_SCENERY_KIND.tower&&currentMapSurface.renderKind!==TOWN_RENDER_KIND&&!currentMapSurface.safeTown;
  const limit=tower||currentObjectRecord.alignToColumn ? currentRenderDepth-BILLBOARD_SHADOW_PROFILE.depthOffset : Infinity;
  return drawClippedLayers(currentGameScene,currentObjectRecord.position,tileCenter,currentLayerPolygons,
   currentLayerPolygons[0].points,limit,currentRenderOptions);
 }
 const currentShadowGraphic=currentGameScene.add.graphics().setDepth(currentShadowDepth);
 for(const layer of currentLayerPolygons){
  currentShadowGraphic.fillStyle(BILLBOARD_SHADOW_PROFILE.color,layer.alpha);
  currentShadowGraphic.fillPoints(layer.points,true);
 }
 return currentShadowGraphic;
}

/** 지형지물은 타일 중심의 투영 좌표에 접지하며 통행 데이터를 변경하지 않는다. */
export function drawFieldSceneryObject(currentGameScene,currentObjectRecord,currentScreenPosition,currentRenderDepth,currentTowerTextureKey=LEGACY_TOWER_TEXTURE,currentRenderOptions=resolveMapRenderOptions()){
 const currentBillboardScale=currentRenderOptions.billboardScale??BILLBOARD_RENDER_SCALE;
 if(!Number.isFinite(currentBillboardScale)||currentBillboardScale<=0)throw Error('빌보드 렌더 배율은 양수여야 합니다.');
 if(currentObjectRecord.kind===FIELD_SCENERY_KIND.tower){
  if(currentObjectRecord.shadowShape)drawBillboardContactShadow(currentGameScene,{...currentObjectRecord,shadowCoordinateVersion:2,shadowSizeVersion:2},currentScreenPosition,currentRenderDepth,currentRenderOptions);
  return applyTerrainAmbientTint(drawFieldTowerObject(currentGameScene,currentScreenPosition,currentTowerTextureKey,currentRenderDepth,currentObjectRecord),currentRenderOptions.shadowSurface);
 }
 if(currentObjectRecord.kind===FIELD_SCENERY_KIND.billboard){
  const currentLayerImages=drawLayeredFieldBillboard(currentGameScene,currentObjectRecord,currentScreenPosition,currentRenderDepth,currentBillboardScale);
  const currentContactShadow=drawBillboardContactShadow(currentGameScene,currentObjectRecord,currentScreenPosition,currentRenderDepth,currentRenderOptions);
  if(currentContactShadow)currentLayerImages[0].once('destroy',()=>currentContactShadow.destroy());
  for(const currentLayerImage of currentLayerImages){currentLayerImage.setData('terrainEffectObjectId',currentObjectRecord.id);applyTerrainAmbientTint(currentLayerImage,currentRenderOptions.shadowSurface);}
  return currentLayerImages;
 }
 if(currentObjectRecord.kind!==FIELD_SCENERY_KIND.decoration)throw Error('지원하지 않는 지형지물 종류');
 if(!currentGameScene.textures.exists(currentObjectRecord.textureKey))throw Error('지형지물 텍스처 누락: '+currentObjectRecord.textureKey);
 const currentSceneryImage=currentGameScene.add.image(currentScreenPosition.x,currentScreenPosition.y,currentObjectRecord.textureKey);
 if(mirrorsColumnDecoration(currentObjectRecord,currentRenderOptions.rotation ?? 0))currentSceneryImage.setFlipX(true);
 currentSceneryImage.setData('terrainEffectObjectId',currentObjectRecord.id);
 currentSceneryImage.setData(RENDER_DATA.depth,currentRenderDepth);
 applyTerrainAmbientTint(currentSceneryImage,currentRenderOptions.shadowSurface);
 markFieldOcclusionObject(currentSceneryImage);
 if(currentObjectRecord.billboardBlocksMovement)currentSceneryImage.setData(FIELD_OCCLUSION_KEY,OBSTACLE_OCCLUSION_KIND);
 currentSceneryImage.setData(RENDER_DATA.ground,resolveFieldSceneryPlacement(currentObjectRecord,currentScreenPosition).position);
 const currentContactShadow=drawBillboardContactShadow(currentGameScene,currentObjectRecord,currentScreenPosition,currentRenderDepth,currentRenderOptions);
 if(currentContactShadow)currentSceneryImage.once('destroy',()=>currentContactShadow.destroy());
 return currentSceneryImage.setOrigin(usesTileAnchor(currentObjectRecord)?.5:currentObjectRecord.anchorX,usesTileAnchor(currentObjectRecord)?1:currentObjectRecord.anchorY).setScale(currentObjectRecord.displayHeight*currentBillboardScale/currentSceneryImage.height).setDepth(currentRenderDepth);
}

export function drawLayeredFieldBillboard(currentGameScene,currentObjectRecord,currentScreenPosition,currentRenderDepth,currentBillboardScale=1){
 if(!currentGameScene.textures.exists(currentObjectRecord.textureKey))throw Error('빌보드 텍스처 누락: '+currentObjectRecord.textureKey);
 const currentSpriteTexture=currentGameScene.textures.get(currentObjectRecord.textureKey);
 const currentSourceImage=currentSpriteTexture.getSourceImage();
 const currentFrameSize=currentObjectRecord.frameSize;
 if(!Number.isInteger(currentFrameSize)||currentFrameSize<=0||currentSourceImage.width!==currentFrameSize*2||currentSourceImage.height!==currentFrameSize)throw Error('빌보드는 같은 크기의 정사각형 뒤·앞 2프레임 시트여야 합니다.');
 return ['back','front'].map((currentLayerName,currentLayerIndex)=>{
  const currentFrameName='billboard-'+currentLayerName;
  if(!currentSpriteTexture.has(currentFrameName))currentSpriteTexture.add(currentFrameName,0,currentLayerIndex*currentFrameSize,0,currentFrameSize,currentFrameSize);
  return markFieldOcclusionObject(currentGameScene.add.image(currentScreenPosition.x,currentScreenPosition.y,currentObjectRecord.textureKey,currentFrameName))
   .setOrigin(usesTileAnchor(currentObjectRecord)?.5:currentObjectRecord.anchorX,usesTileAnchor(currentObjectRecord)?1:currentObjectRecord.anchorY).setScale(currentObjectRecord.displayHeight*currentBillboardScale/currentFrameSize)
   .setDepth(currentRenderDepth+currentLayerIndex*(currentObjectRecord.billboardPlacementAnchor?BILLBOARD_ANCHORED_LAYER_OFFSET:BILLBOARD_FRONT_DEPTH_OFFSET))
   .setData(RENDER_DATA.ground,resolveFieldSceneryPlacement(currentObjectRecord,currentScreenPosition).position)
   .setData(RENDER_DATA.depth,currentRenderDepth+currentLayerIndex*(currentObjectRecord.billboardPlacementAnchor?BILLBOARD_ANCHORED_LAYER_OFFSET:BILLBOARD_FRONT_DEPTH_OFFSET));
 });
}

export function markFieldOcclusionObject(currentRenderObject,currentPanelPoints){
 currentRenderObject.setData?.(OCCLUSION_BASE_ALPHA,currentRenderObject.alpha??1);
 if(currentPanelPoints)currentRenderObject.setData?.(TERRAIN_POLYGON_KEY,currentPanelPoints);
 if(currentPanelPoints)currentRenderObject.setData?.(OCCLUSION_BOUNDS,{x:Math.min(...currentPanelPoints.map(currentPanelPoint=>currentPanelPoint.x)),y:Math.min(...currentPanelPoints.map(currentPanelPoint=>currentPanelPoint.y)),width:Math.max(...currentPanelPoints.map(currentPanelPoint=>currentPanelPoint.x))-Math.min(...currentPanelPoints.map(currentPanelPoint=>currentPanelPoint.x)),height:Math.max(...currentPanelPoints.map(currentPanelPoint=>currentPanelPoint.y))-Math.min(...currentPanelPoints.map(currentPanelPoint=>currentPanelPoint.y))});
 return currentRenderObject;
}

export function containsFieldOpaquePixel(currentSceneObject,currentWorldPoint){
 const currentOcclusionChildren=currentSceneObject.getData?.('fieldOcclusionChildren');
 if(currentOcclusionChildren)return currentOcclusionChildren.some(currentChildObject=>containsFieldOpaquePixel(currentChildObject,currentWorldPoint));
 const currentPolygonPoints=currentSceneObject.getData?.(TERRAIN_POLYGON_KEY);
 if(currentPolygonPoints)return containsFieldOcclusionPoint(currentPolygonPoints,currentWorldPoint);
 const currentLocalPoint=currentSceneObject.getWorldTransformMatrix().applyInverse(currentWorldPoint.x,currentWorldPoint.y);
 const currentPixelColumn=Math.floor(currentLocalPoint.x+currentSceneObject.displayOriginX);
 const currentPixelRow=Math.floor(currentLocalPoint.y+currentSceneObject.displayOriginY);
 const currentPixelAlpha=readFieldFrameAlpha(currentSceneObject,currentSceneObject.flipX?currentSceneObject.width-1-currentPixelColumn:currentPixelColumn,currentSceneObject.flipY?currentSceneObject.height-1-currentPixelRow:currentPixelRow);
 return currentPixelAlpha!==null&&currentPixelAlpha>=FIELD_OCCLUSION_ALPHA_THRESHOLD;
}

// 이미 배우와 불투명 픽셀이 겹친 전경만 비교한다. 같은 픽셀에 n겹이
// 쌓여도 남는 투과율이 한 겹 이상이 되도록 각 면의 상한을 구한다.
function limitStackedOcclusion(fadedObjects){
 if(fadedObjects.size<2)return;
 const layers=Array.from(fadedObjects,object=>({
  object, bounds:object.getData(OCCLUSION_BOUNDS)??object.getBounds(), count:1,
 }));
 for(let index=0;index<layers.length;index++){
  const layer=layers[index], a=layer.bounds;
  for(let next=index+1;next<layers.length;next++){
   const other=layers[next];
   const b=other.bounds;
   if(a.x>=b.x+b.width||b.x>=a.x+a.width||a.y>=b.y+b.height||b.y>=a.y+a.height)continue;
   layer.count++;
   other.count++;
  }
 }
 for(const {object,count} of layers){
  if(count===1)continue;
  const ratio=1-(1-FIELD_OCCLUSION_ALPHA)**(1/count);
  object.setAlpha(Math.min(object.alpha,object.getData(OCCLUSION_BASE_ALPHA)*ratio));
 }
}

export function updateFieldActorOcclusion(currentGameScene,{limitStackedAlpha=false,onActorOccluded}={}){
 const fadedObjects=limitStackedAlpha?new Set():null;
 const fadedTowers=[],fadedObstacles=[];
 const currentActorRecords=currentGameScene.children.list.filter(currentSceneObject=>currentSceneObject.visible&&currentSceneObject.getBounds&&(currentSceneObject.getData?.(RENDER_DATA.selection)||currentSceneObject.getData?.(RENDER_DATA.actorVisible))).map(currentActorObject=>({object:currentActorObject,bounds:currentActorObject.getBounds(),depth:currentActorObject.depth}));
 for(const currentSceneObject of currentGameScene.children.list){
  const currentBaseAlpha=currentSceneObject.getData?.(OCCLUSION_BASE_ALPHA);
  if(currentBaseAlpha===undefined||!currentSceneObject.visible)continue;
  const currentObjectBounds=currentSceneObject.getData(OCCLUSION_BOUNDS)??currentSceneObject.getBounds();
  const coversActor=currentActorRecord=>{
   if(!shouldFadeFieldOccluder(currentObjectBounds,currentSceneObject.depth,currentActorRecord.bounds,currentActorRecord.depth))return false;
   // 발 기준점 아래에서 시작하는 면은 같은 높이의 앞 칸에 발끝만 닿아도 깜박일 수 있다.
   const terrainPanel = currentSceneObject.getData(TERRAIN_POLYGON_KEY);
   if(terrainPanel && currentObjectBounds.y >= currentActorRecord.object.y) return false;
   const requiredSamples = terrainPanel ? MIN_TERRAIN_SAMPLES : 1;
   let coveredSamples = 0;
   const currentOverlapLeft=Math.max(currentObjectBounds.x,currentActorRecord.bounds.x),currentOverlapTop=Math.max(currentObjectBounds.y,currentActorRecord.bounds.y);
   const currentOverlapWidth=Math.min(currentObjectBounds.x+currentObjectBounds.width,currentActorRecord.bounds.x+currentActorRecord.bounds.width)-currentOverlapLeft;
   const currentOverlapHeight=Math.min(currentObjectBounds.y+currentObjectBounds.height,currentActorRecord.bounds.y+currentActorRecord.bounds.height)-currentOverlapTop;
   for(let currentSampleRow=0;currentSampleRow<FIELD_OCCLUSION_SAMPLE_COUNT;currentSampleRow++)for(let currentSampleColumn=0;currentSampleColumn<FIELD_OCCLUSION_SAMPLE_COUNT;currentSampleColumn++){
    const currentWorldPoint={x:currentOverlapLeft+(currentSampleColumn+.5)*currentOverlapWidth/FIELD_OCCLUSION_SAMPLE_COUNT,y:currentOverlapTop+(currentSampleRow+.5)*currentOverlapHeight/FIELD_OCCLUSION_SAMPLE_COUNT};
    if(containsFieldOpaquePixel(currentActorRecord.object,currentWorldPoint)&&containsFieldOpaquePixel(currentSceneObject,currentWorldPoint)){
     coveredSamples++;
     if(coveredSamples >= requiredSamples) return true;
    }
   }
   return false;
  };
  // 평소에는 첫 충돌에서 멈춘다. 검수 시에도 감쇠 순서는 첫 충돌 기준으로 유지한다.
  const hiddenActor=currentActorRecords.find(coversActor);
  if(onActorOccluded && hiddenActor && currentBaseAlpha>0){
   onActorOccluded(currentSceneObject,hiddenActor.object);
   for(let index=currentActorRecords.indexOf(hiddenActor)+1;index<currentActorRecords.length;index++){
    const actor=currentActorRecords[index];
    if(coversActor(actor))onActorOccluded(currentSceneObject,actor.object);
   }
  }
  currentSceneObject.setAlpha(currentBaseAlpha*(hiddenActor?FIELD_OCCLUSION_ALPHA:1));
  if(!hiddenActor)continue;
  if(currentBaseAlpha>0)fadedObjects?.add(currentSceneObject);
  const kind=currentSceneObject.getData(FIELD_OCCLUSION_KEY);
  if(kind===FIELD_SCENERY_KIND.tower)fadedTowers.push({hiddenActor,depth:currentSceneObject.depth});
  if(kind===OBSTACLE_OCCLUSION_KIND)fadedObstacles.push({hiddenActor,object:currentSceneObject});
 }
 // 같은 캐릭터를 두 겹으로 가리면 앞쪽 장애물만 한 단계 더 흐리게 한다.
 for(const {hiddenActor,object} of fadedObstacles){
  if(fadedTowers.some(tower=>tower.hiddenActor===hiddenActor&&tower.depth<object.depth))
   object.setAlpha(object.alpha*FIELD_OCCLUSION_ALPHA);
 }
 // 윗면·측벽 중 실제로 가리는 면이 있으면 같은 타일 전체를 함께 감쇠한다.
 const currentFadedCellSources=new Set();
 for(const currentSceneObject of currentGameScene.children.list){
  const currentCellSources=currentSceneObject.getData?.(OCCLUSION_CELL_SOURCES);
  if(currentCellSources&&currentSceneObject.alpha<currentSceneObject.getData(OCCLUSION_BASE_ALPHA))currentFadedCellSources.add(currentCellSources);
 }
 for(const currentCellSources of currentFadedCellSources)for(const currentSourceObject of currentCellSources){
  const baseAlpha=currentSourceObject.getData(OCCLUSION_BASE_ALPHA);
  currentSourceObject.setAlpha(baseAlpha*FIELD_OCCLUSION_ALPHA);
  if(currentSourceObject.visible&&baseAlpha>0)fadedObjects?.add(currentSourceObject);
 }
 if(fadedObjects)limitStackedOcclusion(fadedObjects);
 // 경계선은 별도 겹침 판정 없이 같은 타일 면의 감쇠율을 따른다.
 for(const currentSceneObject of currentGameScene.children.list){
  const currentEdgeSources=currentSceneObject.getData?.(OCCLUSION_EDGE_SOURCES);
  if(!currentEdgeSources||!currentSceneObject.visible)continue;
  const currentFadeRatio=Math.min(1,...currentEdgeSources.map(currentSourceObject=>{
   const currentSourceAlpha=currentSourceObject.getData(OCCLUSION_BASE_ALPHA);
   return currentSourceAlpha>0?currentSourceObject.alpha/currentSourceAlpha:1;
  }));
  currentSceneObject.setAlpha(currentSceneObject.getData(OCCLUSION_EDGE_ALPHA)*currentFadeRatio);
 }
}

/** 분할한 볼록 조각을 지형에 잘라 본체 뒤에 그린다. 중심은 소속 타일의 화면 중심이다. */
export function drawTerrainShadowLayers(scene,position,tileCenter,layers,depth,options){
 if(options.billboardShadows===false||!layers.length)return null;
 const points=layers.flatMap(layer=>layer.points);
 return drawClippedLayers(scene,position,tileCenter,layers,points,depth-BILLBOARD_SHADOW_PROFILE.depthOffset,options);
}

function drawClippedLayers(currentGameScene,position,tileCenter,currentLayerPolygons,outerPoints,depthLimit,currentRenderOptions){
 const currentMapSurface=currentRenderOptions.shadowSurface;
 const currentTileWidth=currentRenderOptions.tileWidth??FIELD_RENDER_METRICS.tileWidth;
 const currentTileHeight=currentRenderOptions.tileHeight??FIELD_RENDER_METRICS.tileHeight;

 const currentShadowGraphics=[];
 const shadowCenters=[];
 const currentOriginHeight=readGroundSurfaceHeight(position,currentMapSurface);
 const currentOuterPoints=outerPoints;
 const currentShadowBounds={left:Math.min(...currentOuterPoints.map(currentPointValue=>currentPointValue.x)),right:Math.max(...currentOuterPoints.map(currentPointValue=>currentPointValue.x)),top:Math.min(...currentOuterPoints.map(currentPointValue=>currentPointValue.y)),bottom:Math.max(...currentOuterPoints.map(currentPointValue=>currentPointValue.y))};
 for(let currentRowIndex=0;currentRowIndex<currentMapSurface.rows;currentRowIndex++)for(let currentColumnIndex=0;currentColumnIndex<currentMapSurface.columns;currentColumnIndex++){
  const currentCellPosition={column:currentColumnIndex,row:currentRowIndex};
  if(readGroundSurfaceHeight(currentCellPosition,currentMapSurface)!==currentOriginHeight||findSurfaceStair(currentCellPosition,currentMapSurface))continue;
  const currentCellOffset=rotateSurfacePosition({column:currentColumnIndex-position.column,row:currentRowIndex-position.row},currentRenderOptions.rotation??0);
  const currentCenterPoint={x:tileCenter.x+(currentCellOffset.column-currentCellOffset.row)*currentTileWidth/2,y:tileCenter.y+(currentCellOffset.column+currentCellOffset.row)*currentTileHeight/2};
  if(currentCenterPoint.x+currentTileWidth/2<currentShadowBounds.left||currentCenterPoint.x-currentTileWidth/2>currentShadowBounds.right||currentCenterPoint.y+currentTileHeight/2<currentShadowBounds.top||currentCenterPoint.y-currentTileHeight/2>currentShadowBounds.bottom)continue;
  const currentGroundPoints=[{x:currentCenterPoint.x,y:currentCenterPoint.y-currentTileHeight/2},{x:currentCenterPoint.x+currentTileWidth/2,y:currentCenterPoint.y},{x:currentCenterPoint.x,y:currentCenterPoint.y+currentTileHeight/2},{x:currentCenterPoint.x-currentTileWidth/2,y:currentCenterPoint.y}];
  let currentTileGraphic=null;
  for(const currentLayerPolygon of currentLayerPolygons){
   const currentClippedPoints=clipBillboardShadowPolygon(currentLayerPolygon.points,currentGroundPoints);
   if(currentClippedPoints.length<3)continue;
   if(!currentTileGraphic){
    const tileDepth=resolveFieldSurfaceDepth(currentCellPosition,currentMapSurface,currentRenderOptions)+TERRAIN_DEPTH.surface+BILLBOARD_SHADOW_PROFILE.depthOffset;
    currentTileGraphic=currentGameScene.add.graphics().setDepth(Math.min(tileDepth,depthLimit));
   }
   currentTileGraphic.fillStyle(BILLBOARD_SHADOW_PROFILE.color,currentLayerPolygon.alpha);currentTileGraphic.fillPoints(currentClippedPoints,true);
  }
  if(currentTileGraphic){
   shadowCenters.push(currentCenterPoint);
   cacheStaticGraphicBounds(currentTileGraphic, currentGroundPoints);
   currentShadowGraphics.push(currentTileGraphic);
  }
 }
 const tiles=cacheShadowTiles(currentGameScene,currentShadowGraphics,shadowCenters,currentTileWidth,currentTileHeight);
 return {destroy(){for(const currentTileGraphic of tiles)currentTileGraphic.destroy();}};
}
