import {rotateSurfacePosition} from '../surface/field-surface.mjs';
import {resolveFieldActorContactShadow} from '../core/render-constants.mjs';

const CIRCLE_SHADOW = 'circle';
const RECTANGLE_SHADOW = 'rectangle';
const AIR_SHADOW = 'air';
const GROUND_SHADOW = 'ground';

export const BUILDING_SHADOW_CIRCLE_SEGMENTS=48;

export const BILLBOARD_SHADOW_PROFILE=Object.freeze({color:0x18201b,insetRatio:.5,depthOffset:.5,cornerRatio:.35,cornerSteps:6});

/** 크기 1은 타일 한 칸의 열·행 길이이며 이미지 높이와 점유 수를 다시 곱하지 않는다. */
export function buildBillboardShadowPolygon(currentColumnCount,currentRowCount,currentCenterPoint,currentRenderOptions,currentLayerScale=1){
 if(!Number.isInteger(currentColumnCount)||currentColumnCount<1||!Number.isInteger(currentRowCount)||currentRowCount<1)throw Error('그림자 점유 타일 수는 양의 정수여야 합니다');
 const currentHalfColumn=currentLayerScale*(currentRenderOptions.shadowScaleX??currentColumnCount)/2;
 const currentHalfRow=currentLayerScale*(currentRenderOptions.shadowScaleY??currentRowCount)/2;
 if(currentRenderOptions.shadowShape!=null){
  if(![CIRCLE_SHADOW,RECTANGLE_SHADOW].includes(currentRenderOptions.shadowShape))throw Error('지원하지 않는 그림자 형태');
  const currentShapePoints=currentRenderOptions.shadowShape===CIRCLE_SHADOW?Array.from({length:BUILDING_SHADOW_CIRCLE_SEGMENTS},(_,currentPointIndex)=>({column:Math.cos(currentPointIndex*Math.PI*2/BUILDING_SHADOW_CIRCLE_SEGMENTS)*currentHalfColumn,row:Math.sin(currentPointIndex*Math.PI*2/BUILDING_SHADOW_CIRCLE_SEGMENTS)*currentHalfRow})):[{column:-currentHalfColumn,row:-currentHalfRow},{column:currentHalfColumn,row:-currentHalfRow},{column:currentHalfColumn,row:currentHalfRow},{column:-currentHalfColumn,row:currentHalfRow}];
  return currentShapePoints.map(currentShapePoint=>{const currentRotatedPoint=rotateSurfacePosition(currentShapePoint,currentRenderOptions.rotation??0);return {x:currentCenterPoint.x+(currentRotatedPoint.column-currentRotatedPoint.row)*currentRenderOptions.tileWidth/2,y:currentCenterPoint.y+(currentRotatedPoint.column+currentRotatedPoint.row)*currentRenderOptions.tileHeight/2};});
 }
 const currentCornerRadius=Math.min(currentHalfColumn,currentHalfRow)*BILLBOARD_SHADOW_PROFILE.cornerRatio;
 const currentCornerCenters=[[currentHalfColumn-currentCornerRadius,currentHalfRow-currentCornerRadius],[-currentHalfColumn+currentCornerRadius,currentHalfRow-currentCornerRadius],[-currentHalfColumn+currentCornerRadius,-currentHalfRow+currentCornerRadius],[currentHalfColumn-currentCornerRadius,-currentHalfRow+currentCornerRadius]];
 return currentCornerCenters.flatMap(([currentColumnOffset,currentRowOffset],currentCornerIndex)=>{
  // 이어지는 끝은 농도별로 폭만 줄이고 열 방향 경계는 이웃 단면에 고정한다.
  const joins=currentRenderOptions.columnJoins;
  const edge=currentColumnOffset>0 ? joins?.end : joins?.start;
  if(Number.isFinite(edge)){
   const v=rotateSurfacePosition({column:edge,row:Math.sign(currentRowOffset)*currentHalfRow},currentRenderOptions.rotation??0);
   return [{x:currentCenterPoint.x+(v.column-v.row)*currentRenderOptions.tileWidth/2,
    y:currentCenterPoint.y+(v.column+v.row)*currentRenderOptions.tileHeight/2}];
  }
  return Array.from({length:BILLBOARD_SHADOW_PROFILE.cornerSteps+1},(_,currentStepIndex)=>{
  const currentArcAngle=(currentCornerIndex+currentStepIndex/BILLBOARD_SHADOW_PROFILE.cornerSteps)*Math.PI/2;
  const currentWorldPoint=rotateSurfacePosition({column:currentColumnOffset+Math.cos(currentArcAngle)*currentCornerRadius,row:currentRowOffset+Math.sin(currentArcAngle)*currentCornerRadius},currentRenderOptions.rotation??0);
  return {x:currentCenterPoint.x+(currentWorldPoint.column-currentWorldPoint.row)*currentRenderOptions.tileWidth/2,y:currentCenterPoint.y+(currentWorldPoint.column+currentWorldPoint.row)*currentRenderOptions.tileHeight/2};
  });
 });
}

/** 볼록한 지면 경계로 그림자를 자른다. 타일마다 깊이를 부여해 앞 타일의 덮임을 방지한다. */
export function clipBillboardShadowPolygon(currentShadowPoints,currentGroundPoints){
 let currentClippedPoints=currentShadowPoints;
 for(let currentEdgeIndex=0;currentEdgeIndex<currentGroundPoints.length;currentEdgeIndex++){
  const currentEdgeStart=currentGroundPoints[currentEdgeIndex],currentEdgeEnd=currentGroundPoints[(currentEdgeIndex+1)%currentGroundPoints.length];
  const readSignedDistance=currentPointValue=>(currentEdgeEnd.x-currentEdgeStart.x)*(currentPointValue.y-currentEdgeStart.y)-(currentEdgeEnd.y-currentEdgeStart.y)*(currentPointValue.x-currentEdgeStart.x);
  const currentInputPoints=currentClippedPoints;currentClippedPoints=[];
  for(let currentPointIndex=0;currentPointIndex<currentInputPoints.length;currentPointIndex++){
   const currentStartPoint=currentInputPoints[currentPointIndex],currentEndPoint=currentInputPoints[(currentPointIndex+1)%currentInputPoints.length];
   const currentStartDistance=readSignedDistance(currentStartPoint),currentEndDistance=readSignedDistance(currentEndPoint);
   if(currentStartDistance>=0)currentClippedPoints.push(currentStartPoint);
   if((currentStartDistance>=0)!==(currentEndDistance>=0)){
    const currentEdgeRatio=currentStartDistance/(currentStartDistance-currentEndDistance);
    currentClippedPoints.push({x:currentStartPoint.x+(currentEndPoint.x-currentStartPoint.x)*currentEdgeRatio,y:currentStartPoint.y+(currentEndPoint.y-currentStartPoint.y)*currentEdgeRatio});
   }
  }
 }
 return currentClippedPoints;
}

export const BUILDING_GRADIENT_DEFAULTS=Object.freeze({
 shadowGradientStart:0.88,shadowLength:22,shadowOpacity:0.30
});

export const BILLBOARD_GRADIENT_DEFAULTS=Object.freeze({
 shadowGradientStart:0.55,shadowLengthRatio:0.45,shadowOpacity:0.40
});

// 빌보드의 길이는 각 축 반경에 대한 비율이다. 줌과 무관하게 원래 타일 크기로 단계 수를 정한다.
export function buildBillboardShadowLayers(points,center,settings,tileHeight=40,outlineAtScale){
 const start=settings.shadowGradientStart??BILLBOARD_GRADIENT_DEFAULTS.shadowGradientStart;
 const length=settings.shadowLengthRatio??BILLBOARD_GRADIENT_DEFAULTS.shadowLengthRatio;
 const opacity=settings.shadowOpacity??BILLBOARD_GRADIENT_DEFAULTS.shadowOpacity;
 if(!opacity || !(start+length))return [];
 const radius=Math.max(...points.map(point=>Math.abs(point.y-center.y)))*40/tileHeight;
 const steps=!length?1:radius<12?6:radius<30?8:12;
 return buildContactGradientLayers(points,center,start,length,length,opacity,steps,true,outlineAtScale);
}

// 투영된 중심을 유지하고 각 화면 축의 양 끝을 월드 픽셀 단위로 확장한다.
export function buildBuildingShadowLayers(points,center,settings,tileWidth=80,tileHeight=40){
 const read=key=>Number(settings[key]??BUILDING_GRADIENT_DEFAULTS[key]);
 const start=read('shadowGradientStart'),opacity=read('shadowOpacity');
 const length=read('shadowLength');
 const dx=length*tileWidth/80,dy=length*tileHeight/40;
 const rx=Math.max(...points.map(p=>Math.abs(p.x-center.x)));
 const ry=Math.max(...points.map(p=>Math.abs(p.y-center.y)));
 return buildContactGradientLayers(points,center,start,dx/rx,dy/ry,opacity,dx||dy?24:1);
}

export function buildContactGradientLayers(points,center,start,lengthX,lengthY,opacity,steps,includeOutline=false,outlineAtScale){
 const layers=[];
 let previous=0;
 for(let i=steps-1;i>=0;i--){
  const t=i/steps;
  const target=opacity*(1-t*t*(3-2*t));
  // 겹쳐 그린 뒤의 합성 불투명도가 목표 농도가 되도록 보정한다.
  const alpha=previous===1?0:(target-previous)/(1-previous);
  const distance=includeOutline && steps>1 ? (start===0 ? (i+1)/steps : i/(steps-1)) : t;
  const sx=start+lengthX*distance,sy=start+lengthY*distance;
  layers.push({alpha,points:outlineAtScale ? outlineAtScale(sx) : sx===1 && sy===1 ? points : points.map(p=>({
   x:center.x+(p.x-center.x)*sx,y:center.y+(p.y-center.y)*sy
  }))});
  previous=target;
 }
 return layers;
}

// 비행형은 공중에서 퍼진 그림자의 바깥 지름을 등록 폭의 두 배로 잡는다.
const AIR_PENUMBRA_SCALE=2;

/** 비행형 전투 연출도 필드와 같은 체급 비율과 합성 농도를 사용한다. */
export function resolveAirShadowSettings(profile) {
 if (profile?.kind!==AIR_SHADOW) return null;
 const {outer,core}=resolveMonsterFieldShadow(profile,1);
 return {width:outer.width,height:outer.height,opacity:outer.alpha+(1-outer.alpha)*core.alpha};
}

/** 몬스터 그림자는 프레임 크기와 무관하게 체급 높이를 한 단위로 고정한다. */
export function resolveMonsterFieldShadow(profile, displayHeight) {
 const base=resolveFieldActorContactShadow('contrast');
 const valid=(v,min,max)=>Number.isFinite(v) && v>=min && v<=max;
 if(!profile || ![GROUND_SHADOW,AIR_SHADOW].includes(profile.kind) || !Number.isFinite(displayHeight) || displayHeight<=0 ||
    "offsetX" in profile || "offsetY" in profile ||
    !valid(profile.width,0.05,3) || profile.height!==profile.width/2)
   throw new Error('몬스터 그림자 설정을 확인하세요.');
 const spread=profile.kind===AIR_SHADOW ? AIR_PENUMBRA_SCALE : 1;
 const width=displayHeight*profile.width*spread, height=width/2;
 const opacity=profile.kind===AIR_SHADOW ? 0.55 : 1;
 const coreScale=base.core.width/base.outer.width;
 return {
   color:base.color,
   outer:{width,height,alpha:base.outer.alpha*opacity},
   core:{width:width*coreScale,height:height*coreScale,alpha:base.core.alpha*opacity}
 };
}
