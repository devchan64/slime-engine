import {DOWN_RIGHT} from '../animation/cellAnimation.js';
import {BATTLE_SIDE} from './presentationCodes.js';

type PresentationLayoutActor={side:'ally'|'enemy';minimumOffsetX:number;maximumOffsetX:number;frontOffset?:number};
const PRESENTATION_EDGE_MARGIN_RATIO=0.08;
const PRESENTATION_SIDE_CENTER_RATIO={ally:1/3,enemy:2/3} as const;
/** 몸체의 실제 앵커 상대 경계를 사용하며 같은 진영 지원은 해당 화면 절반에 모은다. */
export function calculatePresentationActorLayout(currentViewportWidth:number,currentActorBounds:PresentationLayoutActor[],currentContactGap:number){
  if(!Number.isFinite(currentViewportWidth)||currentViewportWidth<=0||!Number.isFinite(currentContactGap)||currentContactGap<0||currentActorBounds.length<1||currentActorBounds.length>2)throw Error('전투 연출 배치 입력 오류');
  for(const currentActorBound of currentActorBounds)if(!Object.values(BATTLE_SIDE).includes(currentActorBound.side)||!Number.isFinite(currentActorBound.minimumOffsetX)||!Number.isFinite(currentActorBound.maximumOffsetX)||currentActorBound.maximumOffsetX<=currentActorBound.minimumOffsetX)throw Error('전투 연출 몸체 경계 오류');
  const currentActorWidths=currentActorBounds.map(currentActorBound=>currentActorBound.maximumOffsetX-currentActorBound.minimumOffsetX);
  const currentSameSide=currentActorBounds.every(currentActorBound=>currentActorBound.side===currentActorBounds[0].side);
  const currentCenter=PRESENTATION_SIDE_CENTER_RATIO[currentActorBounds[0].side];
  const currentAvailableHalfWidth=currentViewportWidth*(currentSameSide?2*Math.min(currentCenter-PRESENTATION_EDGE_MARGIN_RATIO,1-PRESENTATION_EDGE_MARGIN_RATIO-currentCenter,Math.abs(0.5-currentCenter)):0.5-PRESENTATION_EDGE_MARGIN_RATIO);
  const currentCommonScale=Math.min(1,currentSameSide?currentAvailableHalfWidth/(currentActorWidths.reduce((currentTotalWidth,currentActorWidth)=>currentTotalWidth+currentActorWidth,0)+currentContactGap*(currentActorBounds.length-1)):
    currentAvailableHalfWidth/(Math.max(...currentActorWidths)+currentContactGap/2));
  const currentScaledGap=currentContactGap*currentCommonScale;
  if(currentSameSide){
    const currentGroupWidth=currentActorWidths.reduce((currentTotalWidth,currentActorWidth)=>currentTotalWidth+currentActorWidth,0)*currentCommonScale+currentScaledGap*(currentActorBounds.length-1);
    let currentBodyLeftEdge=currentViewportWidth*PRESENTATION_SIDE_CENTER_RATIO[currentActorBounds[0].side]-currentGroupWidth/2;
    return {scale:currentCommonScale,positions:currentActorBounds.map((currentActorBound,currentActorIndex)=>{
      const currentAnchorPosition=currentBodyLeftEdge-currentActorBound.minimumOffsetX*currentCommonScale;
      currentBodyLeftEdge+=currentActorWidths[currentActorIndex]*currentCommonScale+currentScaledGap;
      return currentAnchorPosition;
    })};
  }
  // 대치는 신장을 유지하고 준비 자세의 전면선을 화면 중앙 양쪽에 맞춘다.
  const frontOffsets=currentActorBounds.map(actor=>actor.frontOffset ?? (actor.side === BATTLE_SIDE.ally?actor.maximumOffsetX:-actor.minimumOffsetX));
  const positions=currentActorBounds.map((actor,index)=>{
    const facing=actor.side === BATTLE_SIDE.ally?1:-1;
    const front=frontOffsets[index];
    if(!Number.isFinite(front))throw Error('전투 전면선 오류');
    return currentViewportWidth/2-facing*(currentContactGap/2+front);
  });
  return {scale:1,positions,frontOffsets};
}

/** 등록된 신장 비율(%)을 체급 배율보다 우선하며 둘을 중복 적용하지 않는다. */
export function battleBodyHeight(reference:number,percent?:number,fallbackRatio=1){
  const height=percent==null?reference*fallbackRatio:reference*percent/100;
  if(!Number.isFinite(height)||height<=0||reference<=0)throw Error('전투 신장 입력 오류');
  return height;
}

/** 기준선이 있는 시트는 원본 신장(px)을 사용하고, 없을 때만 준비 배율과 동작 보정을 사용한다. */
export function battleSheetScale(height:number,referencePixels:number|undefined,readyScale=1,correction=1){
  const scale=referencePixels==null?readyScale*correction:height/referencePixels;
  if(!Number.isFinite(height)||height<=0||!Number.isFinite(scale)||scale<=0)throw Error('전투 시트 배율 오류');
  return scale;
}

/** 원본 시선과 원하는 화면 시선이 다를 때만 반전한다. */
export function shouldMirrorPresentationActor(currentArtworkDirection:'down_left'|'down_right',currentFacesRight:boolean):boolean {
  return (currentArtworkDirection === DOWN_RIGHT)!==currentFacesRight;
}

/** 전투 화면과 검수 화면이 공유하는 배경 및 몸체 크기. */
export function calculateBattleViewport(width:number,height:number,maximumSize:number,heightRatio:number,groundRatio:number){
  if (![width,height,maximumSize,heightRatio,groundRatio].every(Number.isFinite) || width<=0 || height<=0 || maximumSize<=0) throw Error('전투 화면 크기 오류');
  // 초대형 160px(중형 80px의 2배)을 기준으로 모든 체급에 같은 배율을 적용한다.
  const backgroundHeight=height*0.6;
  const backgroundTop=(height-backgroundHeight)/2;
  return {baseHeight:backgroundHeight*heightRatio/2,ground:backgroundTop+backgroundHeight*groundRatio,backgroundHeight};
}
