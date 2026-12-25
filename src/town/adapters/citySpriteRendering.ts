import {RENDER_DATA} from '@slime/engine/core';
import type Phaser from 'phaser';
import type {SurfacePosition as Position} from '@slime/engine/surface';
import {drawBillboardContactShadow,resolveMapRenderOptions,applyTerrainAmbientTint,markFieldOcclusionObject} from '@slime/engine/field';
import {TERRAIN_DEPTH} from '@slime/engine/core';

import {buildingViewCorners,calculateBuildingDisplaySize} from '../buildingDisplaySize.js';

import {resolveBuildingEntranceMarker} from '../buildingEntranceMarker.js';
import {preserveSceneryDepthOrder} from '../sceneryDepthOrder.js';


/** 마을 건물의 표시 이미지와 배치에 필요한 스프라이트 정보. */
export type BuildingSprite = {
 id: string; origin: Position; width: number; height: number; entrance: Position;
 sprite: {
  textureKey: string; anchorX: number; anchorY: number; contentWidth: number;
  displayWidthAdjustment?: number; displayHeightAdjustment?: number;
  shadowShape?: 'circle' | 'rectangle'; shadowGradientStart?: number; shadowLength?: number;
  shadowOpacity?: number; shadowOffsetColumn?: number; shadowOffsetRow?: number;
  shadowScaleX?: number; shadowScaleY?: number;
 };
};

const BUILDING_FOOTPRINT_MARGIN = 1.04;
type CityScreenPoint = {x:number;y:number};
/** 마을에서 건물을 식별하고 선택할 때 쓰는 화면 영역. */
export type CityBuildingRegion = {appliedTextureIdentifiers:string[];position:Position;depth:number;polygons:Phaser.Geom.Polygon[];entranceMarker?:Phaser.GameObjects.Container;left:number;right:number;top:number;bottom:number};

/** 건물의 깊이는 점유 영역의 셀 최대값이 아니라 실제 전면 접지 앵커를 기준으로 정렬한다. */
export function resolveCityBuildingFrontDepth(currentFrontPosition:Position,calculateTerrainDepth:(currentCellPosition:Position)=>number):number {
 return calculateTerrainDepth(currentFrontPosition)+TERRAIN_DEPTH.overlay;
}

/** 건물 이미지는 단일 스프라이트, 점유·출입구는 서버의 논리 영역을 따른다. */
export function drawCityBuildingSprite(runtime: typeof Phaser, currentMapScene:Phaser.Scene,currentCityBuilding:BuildingSprite,
 projectTerrainPosition:(currentCellPosition:Position)=>CityScreenPoint,
 calculateTerrainDepth:(currentCellPosition:Position)=>number,currentAmbientSurface?:import('../../camera/elevation.js').Surface,currentMapRotation=0,
 createEntranceMarker?:(point:CityScreenPoint)=>Phaser.GameObjects.Container):CityBuildingRegion {
 const currentSpriteRecord=currentCityBuilding.sprite;
 if(!currentSpriteRecord || !currentMapScene.textures.exists(currentSpriteRecord.textureKey))throw Error('도시 건물 스프라이트 누락: '+currentCityBuilding.id);
 const currentOriginPosition=currentCityBuilding.origin;
 const corners=buildingViewCorners(currentOriginPosition,currentCityBuilding.width,currentCityBuilding.height,currentMapRotation);
 const currentFrontPosition=corners.front;
 const currentFrontPoint=projectTerrainPosition(currentFrontPosition);
 const currentLeftPoint=projectTerrainPosition(corners.left);
 const currentRightPoint=projectTerrainPosition(corners.right);
 const currentBuildingDepth=resolveCityBuildingFrontDepth(currentFrontPosition,calculateTerrainDepth);
 if(currentSpriteRecord.shadowShape){
  drawBillboardContactShadow(currentMapScene,{id:currentCityBuilding.id,kind:'ward-tower',position:currentOriginPosition,tileAnchor:'center',groundFootprintColumns:currentCityBuilding.width,groundFootprintRows:currentCityBuilding.height,shadowCoordinateVersion:2,shadowSizeVersion:2,shadowGradientStart:currentSpriteRecord.shadowGradientStart,shadowLength:currentSpriteRecord.shadowLength,shadowOpacity:currentSpriteRecord.shadowOpacity,shadowShape:currentSpriteRecord.shadowShape,shadowOffsetColumn:currentSpriteRecord.shadowOffsetColumn,shadowOffsetRow:currentSpriteRecord.shadowOffsetRow,shadowScaleX:currentSpriteRecord.shadowScaleX,shadowScaleY:currentSpriteRecord.shadowScaleY},projectTerrainPosition(currentOriginPosition),calculateTerrainDepth(currentOriginPosition),{...resolveMapRenderOptions(currentAmbientSurface),rotation:currentMapRotation,shadowSurface:currentAmbientSurface});
 }

 const currentBuildingImage=currentMapScene.add.image(currentFrontPoint.x,currentFrontPoint.y,currentSpriteRecord.textureKey)
  .setOrigin(currentSpriteRecord.anchorX,currentSpriteRecord.anchorY).setDepth(currentBuildingDepth);
 const currentDisplayWidth=Math.abs(currentRightPoint.x-currentLeftPoint.x)*BUILDING_FOOTPRINT_MARGIN/currentSpriteRecord.contentWidth;
 const currentAdjustedSize=calculateBuildingDisplaySize(currentDisplayWidth,currentBuildingImage.width,currentBuildingImage.height,currentSpriteRecord.displayWidthAdjustment,currentSpriteRecord.displayHeightAdjustment);
 currentBuildingImage.setScale(currentAdjustedSize.width/currentBuildingImage.width,currentAdjustedSize.height/currentBuildingImage.height);
 markFieldOcclusionObject(currentBuildingImage);
 applyTerrainAmbientTint(currentBuildingImage,currentAmbientSurface);
 const currentImageBounds=currentBuildingImage.getBounds();
 // 건물 전면 양쪽 가장자리의 소품은 건물의 최전면 모서리 깊이보다 앞에 둔다.
 let currentSceneryPromoted=false;
 for(const currentSceneObject of currentMapScene.children.list){
  const currentSceneryPosition=currentSceneObject.getData(RENDER_DATA.ground) as Position|undefined;
  if(!currentSceneryPosition)continue;
  const columnDirection=Math.sign(corners.front.column-corners.back.column);
  const rowDirection=Math.sign(corners.front.row-corners.back.row);
  if((currentSceneryPosition.column-corners.back.column)*columnDirection<0||
     (currentSceneryPosition.row-corners.back.row)*rowDirection<0)continue;
  if((currentSceneryPosition.column-corners.front.column)*columnDirection<=0&&
     (currentSceneryPosition.row-corners.front.row)*rowDirection<=0)continue;
  const currentScenerySprite=currentSceneObject as Phaser.GameObjects.Image;
  const currentSceneryBounds=currentScenerySprite.getBounds();
  if(currentSceneryBounds.right<=currentImageBounds.left||currentSceneryBounds.left>=currentImageBounds.right||currentSceneryBounds.bottom<=currentImageBounds.top||currentSceneryBounds.top>=currentImageBounds.bottom)continue;
  if(currentScenerySprite.depth<currentBuildingDepth+1){currentScenerySprite.setDepth(currentBuildingDepth+1);currentSceneryPromoted=true;}
 }
 if(currentSceneryPromoted)preserveSceneryDepthOrder(currentMapScene.children.list.filter((currentSceneObject):currentSceneObject is Phaser.GameObjects.Image=>currentSceneObject instanceof runtime.GameObjects.Image));

 const currentImagePolygon=new runtime.Geom.Polygon([
  {x:currentImageBounds.left,y:currentImageBounds.top},{x:currentImageBounds.right,y:currentImageBounds.top},
  {x:currentImageBounds.right,y:currentImageBounds.bottom},{x:currentImageBounds.left,y:currentImageBounds.bottom}]);
 if(!createEntranceMarker) {
 return {appliedTextureIdentifiers:[currentSpriteRecord.textureKey],position:currentOriginPosition,depth:currentBuildingDepth,polygons:[currentImagePolygon],left:currentImageBounds.left,right:currentImageBounds.right,top:currentImageBounds.top,bottom:currentImageBounds.bottom};
 }
 const currentEntrancePoint=resolveBuildingEntranceMarker(currentSpriteRecord.textureKey,currentImageBounds,projectTerrainPosition(currentCityBuilding.entrance));
 const currentEntranceMarker=createEntranceMarker(currentEntrancePoint);
 return {appliedTextureIdentifiers:[currentSpriteRecord.textureKey],position:currentOriginPosition,depth:currentBuildingDepth,polygons:[currentImagePolygon],entranceMarker:currentEntranceMarker,left:currentImageBounds.left,right:currentImageBounds.right,top:currentImageBounds.top,bottom:currentImageBounds.bottom};
}
