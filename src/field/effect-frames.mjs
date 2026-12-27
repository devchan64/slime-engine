import {BILLBOARD_RENDER_SCALE as TERRAIN_EFFECT_RENDER_SCALE, EFFECT_ANIMATION_FRAME_RATE} from '../core/render-constants.mjs';

export const TERRAIN_EFFECT_KIND = Object.freeze({fog: 'fog', glow: 'glow', moths: 'moths'});

/** 발광 효과 한 주기를 구성하는 프레임 수. */
export const TERRAIN_GLOW_FRAME_COUNT = 8;
const TERRAIN_MOTH_DRIFT_RATIO = .065;
const TERRAIN_MOTH_BOB_RATIO = .035;
const TERRAIN_EFFECT_FULL_CIRCLE = Math.PI * 2;

/** 모든 발광 시트는 초당 6프레임으로 재생한다. 비행·맥동 주기는 별도다. */
export function sampleEffectAnimationFrame(currentElapsedMilliseconds,currentSeedValue=0){
 return Math.floor(currentElapsedMilliseconds*EFFECT_ANIMATION_FRAME_RATE/1000+currentSeedValue*.61803398875*TERRAIN_GLOW_FRAME_COUNT)%TERRAIN_GLOW_FRAME_COUNT;
}

/** 안개 시트는 초당 여섯 프레임을 유지하면서 이웃 프레임을 연속 혼합한다. */
export function sampleFogAnimationFrame(currentElapsedMilliseconds,currentSeedValue=0){
 const currentFramePosition=currentElapsedMilliseconds*EFFECT_ANIMATION_FRAME_RATE/1000+currentSeedValue*.61803398875*TERRAIN_GLOW_FRAME_COUNT;
 const currentFrameWhole=Math.floor(currentFramePosition);
 return {frame:currentFrameWhole%TERRAIN_GLOW_FRAME_COUNT,nextFrame:(currentFrameWhole+1)%TERRAIN_GLOW_FRAME_COUNT,mix:currentFramePosition-currentFrameWhole};
}

/** 좌표 검수와 맵에서 같은 날갯짓·정규화 비행 궤적을 사용한다. */
export function sampleMothAnimationFrame(currentElapsedMilliseconds,currentFlightPeriod=4000,currentSeedValue=0){
 const currentFlightPhase=currentElapsedMilliseconds/currentFlightPeriod*Math.PI*2+currentSeedValue;
 return {frame:sampleEffectAnimationFrame(currentElapsedMilliseconds,currentSeedValue),
  offsetX:Math.sin(currentFlightPhase)*TERRAIN_MOTH_DRIFT_RATIO,offsetY:Math.sin(currentFlightPhase*2)*TERRAIN_MOTH_BOB_RATIO};
}


/** 경과 시간(ms)에 따른 광원 또는 나방의 상대 위치와 표시 정보를 반환한다. 다른 종류는 예외를 낸다. */
export function sampleTerrainEffectFrame(currentEffectRecord, currentElapsedMilliseconds) {
 const currentTimePhase = currentElapsedMilliseconds / currentEffectRecord.periodMs * TERRAIN_EFFECT_FULL_CIRCLE;
 const currentSeedPhase = currentEffectRecord.seed * 2.399963229728653;
 const currentEffectRadius = currentEffectRecord.radius;
 if(currentEffectRecord.kind === TERRAIN_EFFECT_KIND.glow) return [{column:0,row:0,height:currentEffectRecord.height*TERRAIN_EFFECT_RENDER_SCALE,alpha:currentEffectRecord.intensity*(.78+.22*Math.sin(currentTimePhase+currentSeedPhase)),wing:0}];
 if(currentEffectRecord.kind !== TERRAIN_EFFECT_KIND.moths)throw Error('지원하지 않는 지형 이펙트: '+currentEffectRecord.kind);
 return Array.from({length:currentEffectRecord.count},(_,currentMothIndex)=>{
  const currentMothPhase=currentTimePhase+currentSeedPhase+currentMothIndex*2.399963229728653;
  const currentOrbitRadius=currentEffectRadius*(.35+.65*(currentMothIndex+1)/currentEffectRecord.count);
  return {column:Math.cos(currentMothPhase)*currentOrbitRadius,row:Math.sin(currentMothPhase*.83)*currentOrbitRadius,
   height:currentEffectRecord.height*TERRAIN_EFFECT_RENDER_SCALE*(.75+.25*Math.sin(currentMothPhase*1.7)),alpha:currentEffectRecord.intensity,
   wing:.25+.75*Math.abs(Math.sin(currentElapsedMilliseconds/70+currentMothPhase))};
 });
}


/** 대상 경계와 프레임 내부 경계를 맞추도록 이미지 좌상단 위치와 크기를 계산한다. */
export function calculateEffectFramePlacement(currentTargetBounds,currentFrameBounds){
 const currentFrameWidth=(currentTargetBounds[2]-currentTargetBounds[0])/(currentFrameBounds[2]-currentFrameBounds[0]);
 const currentFrameHeight=(currentTargetBounds[3]-currentTargetBounds[1])/(currentFrameBounds[3]-currentFrameBounds[1]);
 return {left:currentTargetBounds[0]-currentFrameBounds[0]*currentFrameWidth,top:currentTargetBounds[1]-currentFrameBounds[1]*currentFrameHeight,width:currentFrameWidth,height:currentFrameHeight};
}
