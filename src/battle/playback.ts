import {BATTLE_OUTCOME} from './presentationCodes.js';

const NO_HURT_OUTCOMES: readonly string[] = [BATTLE_OUTCOME.miss, BATTLE_OUTCOME.immune, BATTLE_OUTCOME.healing];

/** 마지막 프레임 진입을 기본값으로 사용한다. 명시된 복수 마커는 원래 순서 그대로 검증한다. */
export function resolveActionHitTimes(currentFrameDurations:number[],currentHitTimes?:number[]):number[]{
  if(!currentFrameDurations.length||currentFrameDurations.some(currentDurationValue=>!Number.isFinite(currentDurationValue)||currentDurationValue<=0))throw Error('타격 클립의 프레임 길이가 올바르지 않습니다.');
  const currentClipDuration=currentFrameDurations.reduce((currentTotalDuration,currentFrameDuration)=>currentTotalDuration+currentFrameDuration,0);
  if(!currentHitTimes?.length)return [currentClipDuration-currentFrameDurations[currentFrameDurations.length-1]];
  if(currentHitTimes.some((currentHitTime,currentHitIndex)=>!Number.isFinite(currentHitTime)||currentHitTime<0||currentHitTime>=currentClipDuration||(currentHitIndex>0&&currentHitTime<currentHitTimes[currentHitIndex-1])))throw Error('타격 시점의 범위 또는 순서가 올바르지 않습니다.');
  return currentHitTimes.slice();
}
/** 이전 시각 초과, 현재 시각 이하에 통과한 타격의 배열 인덱스를 반환한다. */
export function collectCrossedHitIndices(currentHitTimes:number[],previousElapsedTime:number,currentElapsedTime:number){
  return currentHitTimes.flatMap((currentHitTime,currentHitIndex)=>currentHitTime>previousElapsedTime&&currentHitTime<=currentElapsedTime?[currentHitIndex]:[]);
}
/** 프레임 지연 시 반응은 실제로 타격을 표시한 시각부터 유지한다. */
export function advancePresentationHitClock(hitTimes:number[],previousElapsed:number,currentElapsed:number,lastObserved:number|null){
  const crossed=collectCrossedHitIndices(hitTimes,previousElapsed,currentElapsed);
  const observed=crossed.length?currentElapsed:lastObserved;
  return {crossed,lastObserved:observed,reactionElapsed:observed===null?Infinity:currentElapsed-observed};
}
/** 명중·방어에만 선택된 피격 시트의 실제 길이만큼 반응한다. */
export function shouldPlayBattleHurt(elapsed:number,duration:number,outcome:string|undefined){
  return elapsed>=0&&elapsed<duration&&!NO_HURT_OUTCOMES.includes(outcome??'');
}
/** 전투자별 시트 선택과 재생 시각을 게임과 검수 화면에서 동일하게 산출한다. */
export function sampleBattleActorPlayback(options:{isAttacker:boolean;isTarget:boolean;attackActive:boolean;clipElapsed:number;attackElapsed:number;reactionElapsed:number;hurtDuration:number;outcome:string|undefined}){
  // 타격마다 초기화되는 반응 시계는 피격 시트에만 사용한다.
  const idleTime=options.clipElapsed;
  return {attackActive:options.isAttacker&&options.attackActive,hurtActive:options.isTarget&&shouldPlayBattleHurt(options.reactionElapsed,options.hurtDuration,options.outcome),idleTime,attackTime:options.attackElapsed,hurtTime:options.reactionElapsed};
}
/** 프레임 내부 기준점과 타격점 및 표시 경계의 픽셀 좌표. */
export type SpriteHitGeometry={anchorX:number;anchorY:number;hitX:number;hitY:number;width:number;height:number;minimumX?:number;maximumX?:number;minimumY?:number};
/** 피격점은 프레임 내부 픽셀에서 앵커를 빼고 대상의 실제 배율·반전·회전을 적용한다. */
export function transformSpriteHitPoint(currentFrameGeometry:SpriteHitGeometry,currentActorTransform:{x:number;y:number;scale:number;rotation:number;flipped:boolean}){
  const currentLocalOffsetX=(currentFrameGeometry.hitX-currentFrameGeometry.anchorX)*currentActorTransform.scale*(currentActorTransform.flipped?-1:1);
  const currentLocalOffsetY=(currentFrameGeometry.hitY-currentFrameGeometry.anchorY)*currentActorTransform.scale;
  const currentRotationCosine=Math.cos(currentActorTransform.rotation),currentRotationSine=Math.sin(currentActorTransform.rotation);
  return {x:currentActorTransform.x+currentLocalOffsetX*currentRotationCosine-currentLocalOffsetY*currentRotationSine,y:currentActorTransform.y+currentLocalOffsetX*currentRotationSine+currentLocalOffsetY*currentRotationCosine};
}

/** 한 타격에 확정된 대상과 결과를 연출에 전달하는 값. */
export type PresentationHitResult = {id?:string;targetId?:string;outcome?:'hit'|'guarded'|'miss'|'immune'|'healing';targetHealthDepleted?:boolean;damage?:number; healing?:number;visualOnly?:boolean};
/** 재생 시간축의 타격 시각(ms)과 그때 표시할 결과. */
export type PresentationHitMarker = {time:number; result:PresentationHitResult};
/** 연속 피격은 이전 반동 위치에서 이어서 움직이며 누적 변위는 증가시키지 않는다. */
export function calculatePresentationReactionOffset(currentReactionElapsed:number,currentInitialOffset:number,currentPeakOffset:number,currentRiseDuration:number,currentRecoveryDuration:number):number {
  if(currentReactionElapsed<0||currentReactionElapsed>=currentRecoveryDuration)return 0;
  if(currentReactionElapsed<currentRiseDuration)return currentInitialOffset+(currentPeakOffset-currentInitialOffset)*(currentReactionElapsed/currentRiseDuration);
  return currentPeakOffset*(1-(currentReactionElapsed-currentRiseDuration)/(currentRecoveryDuration-currentRiseDuration));
}

// 결과가 없는 기존 기록은 일반 명중과 같은 우선순위를 갖는다.
function reactionPriority(result: PresentationHitResult): number {
  if (result.targetHealthDepleted) return 5;
  switch (result.outcome) {
    case undefined:
    case BATTLE_OUTCOME.hit: return 4;
    case BATTLE_OUTCOME.guarded: return 3;
    case BATTLE_OUTCOME.miss: return 2;
    default: return 1;
  }
}

/** 같은 시점의 동순위 결과는 먼저 받은 것을 유지한다. */
export function selectPresentationReactionResult(currentHitResults: PresentationHitResult[]): PresentationHitResult {
  if (!currentHitResults.length) throw Error('반응에 연결할 타격 결과가 없습니다.');
  return currentHitResults.reduce((selected, candidate) =>
    reactionPriority(candidate) > reactionPriority(selected) ? candidate : selected);
}

function reactionPeak(result: PresentationHitResult, ratios: {hitRatio:number; guardRatio:number; missRatio:number}) {
  switch (result.outcome) {
    case BATTLE_OUTCOME.healing:
    case BATTLE_OUTCOME.immune: return 0;
    case BATTLE_OUTCOME.guarded: return ratios.guardRatio;
    case BATTLE_OUTCOME.miss: return -ratios.missRatio;
    default: return ratios.hitRatio;
  }
}

/** 관찰된 타격을 순서대로 반영해 연속 타격의 반동과 결과를 계산한다. */
export function advanceBattleReaction(options:{markers:PresentationHitMarker[];crossed:number[];clipElapsed:number;lastHitTime:number|null;lastObserved:number|null;initial:number;peak:number;riseMs:number;recoveryMs:number;hitRatio:number;guardRatio:number;missRatio:number}) {
  let {lastHitTime,lastObserved,initial,peak}=options;
  for(const index of options.crossed){
    const time=options.markers[index].time;
    if(lastHitTime!==time){
      initial=lastObserved===null?0:calculatePresentationReactionOffset(options.clipElapsed-lastObserved,initial,peak,options.riseMs,options.recoveryMs);
      const result=selectPresentationReactionResult(options.markers.filter(marker=>marker.time===time).map(marker=>marker.result));
      peak = reactionPeak(result, options);
    }
    lastHitTime=time;lastObserved=options.clipElapsed;
  }
  const result=lastHitTime===null?undefined:selectPresentationReactionResult(options.markers.filter(marker=>marker.time===lastHitTime).map(marker=>marker.result));
  return {lastHitTime,lastObserved,initial,peak,result,reactionElapsed:lastObserved===null?Infinity:options.clipElapsed-lastObserved};
}

/** 저FPS로 늦게 표시된 마지막 반응도 끝까지 유지한다. 서버 결과 시각은 바꾸지 않는다. */
export function hasPresentationPlaybackCompleted(currentElapsedTime:number,currentPlannedDuration:number,currentReactionElapsed:number,currentRecoveryDuration:number,currentEffectDuration:number,currentHurtDuration:number):boolean {
  return currentElapsedTime>=currentPlannedDuration&&currentReactionElapsed>=Math.max(currentRecoveryDuration,currentEffectDuration,currentHurtDuration);
}


/** 결과 문구의 등장·유지·소멸 시간(ms). */
export const RESULT_TEXT_TIMING = {appearMs:80, holdMs:400, fadeMs:220} as const;

/** 경과 시간과 추가 유지 시간(ms)으로 문구의 불투명도와 상승 진행률을 구한다. */
export function samplePresentationResultTransition(elapsed:number, extraHoldMs=0){
  const {appearMs, holdMs, fadeMs} = RESULT_TEXT_TIMING;
  const riseProgress = Math.max(0, Math.min(1, (elapsed - appearMs - holdMs - extraHoldMs) / fadeMs));
  const alpha = Math.max(0, Math.min(1, elapsed / appearMs)) * (1 - riseProgress);
  return {alpha, riseProgress};
}

/** 공격 포즈가 접촉하는 시점. */
export function presentationContactTime(durations:number[],humanSlash:boolean,contactFrameIndex?:number):number {
  if(contactFrameIndex!==undefined&&(!Number.isInteger(contactFrameIndex)||contactFrameIndex<0||contactFrameIndex>=durations.length))throw Error('명중 프레임이 클립 범위를 벗어났습니다.');
  return durations.slice(0,contactFrameIndex??(humanSlash?16:4)).reduce((sum,duration)=>sum+duration,0);
}

/** 확정 타격을 접촉 프레임에 맞춰 시각과 공격 시작점을 계산한다. 결과가 비거나 다중 접촉 수가 맞지 않으면 실패한다. */
export function alignHitMarkers(options:{
  frameDurations:number[]; hasAttackClip:boolean; humanSlash:boolean;
  contactFrameIndex?:number; contactFrameIndices?:number[];
}, markers:readonly PresentationHitMarker[], hasExplicitTimes:boolean){
  if(!markers.length) throw Error("확정 타격 결과 배열이 비어 있습니다.");
  const hitMarkers=markers.map(marker=>({...marker}));
  let attackStart:number|null=null;
  if(options.hasAttackClip){
    const contactIndices=options.contactFrameIndices??[];
    if(contactIndices.length>0 && hitMarkers.length>1 && contactIndices.length!==hitMarkers.length)throw Error('명중 마커와 확정 타격 수가 일치하지 않습니다.');
    const contactTime=presentationContactTime(options.frameDurations,options.humanSlash,contactIndices[0]??options.contactFrameIndex);
    const firstResultTime=hasExplicitTimes?hitMarkers[0].time:contactTime;
    attackStart=Math.max(0,firstResultTime-contactTime);
    const visualDelay=attackStart+contactTime-hitMarkers[0].time;
    for(const [index,marker] of hitMarkers.entries())marker.time=contactIndices.length>0 && hitMarkers.length>1 && !hasExplicitTimes ? attackStart+presentationContactTime(options.frameDurations,options.humanSlash,contactIndices[index]) : marker.time+visualDelay;
    if(contactIndices.length>1&&hitMarkers.length===1){
      const source=hitMarkers[0].result;
      for(const index of contactIndices.slice(1))hitMarkers.push({time:attackStart+presentationContactTime(options.frameDurations,options.humanSlash,index),result:{outcome:source.outcome,targetId:source.targetId,targetHealthDepleted:source.targetHealthDepleted,visualOnly:true}});
    }
  }
  return {hitMarkers,hitTimes:hitMarkers.map(marker=>marker.time),attackStart,clipDuration:options.frameDurations.reduce((sum,duration)=>sum+duration,0)};
}

/** 단일 타격에서 공격자의 접근과 복귀 거리를 계산한다. */
export function calculateBattleApproach(elapsed:number,hitTime:number,recoveryDuration:number,approachDistance:number,bodyHeight:number,preparationRatio:number,attackRatio:number,lastHitTime:number=hitTime):number {
  const progress=Math.min(1,Math.max(0,elapsed)/Math.max(1,hitTime));
  const smooth=progress*progress*(3-2*progress);
  const recovery=Math.max(0,1-(elapsed-lastHitTime)/recoveryDuration);
  return elapsed<=lastHitTime ? approachDistance*smooth+(-preparationRatio*(1-progress)+attackRatio*progress*(1-progress))*bodyHeight : approachDistance*recovery;
}

/** 게임과 검수기의 공격자·대상 위치를 동일한 타임라인에서 계산한다. */
export function calculateBattleActorPosition(options:{baseX:number;direction:number;actorIndex:number;elapsed:number;firstHitTime:number;lastHitTime:number;reactionElapsed:number;reactionInitial:number;reactionPeak:number;bodyHeight:number;approachDistance:number;preparationRatio:number;attackRatio:number;reactionRiseMs:number;recoveryMs:number;melee:boolean}):number {
  const o=options;
  const offset=o.actorIndex===0
    ? (o.melee?calculateBattleApproach(o.elapsed,o.firstHitTime,o.recoveryMs,o.approachDistance,o.bodyHeight,o.preparationRatio,o.attackRatio,o.lastHitTime):0)
    : calculatePresentationReactionOffset(o.reactionElapsed,o.reactionInitial,o.reactionPeak,o.reactionRiseMs,o.recoveryMs)*o.bodyHeight;
  return o.baseX+o.direction*offset;
}

/** 전투자 배치와 시트 재생 상태를 같은 액션 시점에서 함께 계산한다. */
export function sampleBattleCombatant(options:{active:boolean;position:Parameters<typeof calculateBattleActorPosition>[0];playback:Parameters<typeof sampleBattleActorPlayback>[0]}) {
  return {
    x:options.active?calculateBattleActorPosition(options.position):options.position.baseX,
    playback:sampleBattleActorPlayback(options.playback),
  };
}

/** 액션 시작과 클립 시작은 다르다. 배치 대기 중에는 공격 시트를 표시하지 않는다. */
export function sampleBattleActionClock(options:{elapsed:number;layoutDuration:number;attackStart:number|null;clipDuration:number}){
  const clipElapsed=Math.max(0,options.elapsed-options.layoutDuration);
  const attackActive=options.attackStart!==null&&options.elapsed>=options.layoutDuration+options.attackStart&&clipElapsed<options.attackStart+options.clipDuration;
  return {clipElapsed,attackActive,attackElapsed:clipElapsed-(options.attackStart??0)};
}

/** 배치 대기 이후에만 타격을 소비하며 첫 프레임의 0ms 타격도 놓치지 않는다. */
export function sampleBattleHitPlayback(options:{elapsed:number;layoutDuration:number;attackStart:number|null;clipDuration:number;hitTimes:number[];previousClip:number;lastObserved:number|null}){
  const clock=sampleBattleActionClock(options);
  const started=options.elapsed>=options.layoutDuration;
  const hits=advancePresentationHitClock(started?options.hitTimes:[],options.previousClip,clock.clipElapsed,options.lastObserved);
  return {...clock,...hits,previousClip:started?clock.clipElapsed:options.previousClip};
}

/** 재생 시계와 관찰된 타격 반응을 한 프레임에서 함께 진행한다. */
export function advanceBattlePlayback(options:{active:boolean;elapsed:number;layoutDuration:number;attackStart:number|null;clipDuration:number;markers:PresentationHitMarker[];previousClip:number;reaction:{lastHitTime:number|null;lastObserved:number|null;initial:number;peak:number};riseMs:number;recoveryMs:number;hitRatio:number;guardRatio:number;missRatio:number}){
  const clock=sampleBattleHitPlayback({elapsed:options.elapsed,layoutDuration:options.layoutDuration,attackStart:options.attackStart,clipDuration:options.clipDuration,hitTimes:options.active?options.markers.map(marker=>marker.time):[],previousClip:options.previousClip,lastObserved:options.reaction.lastObserved});
  const reaction=advanceBattleReaction({markers:options.markers,crossed:clock.crossed,clipElapsed:clock.clipElapsed,...options.reaction,riseMs:options.riseMs,recoveryMs:options.recoveryMs,hitRatio:options.hitRatio,guardRatio:options.guardRatio,missRatio:options.missRatio});
  return {clock,reaction};
}

/** 공격 클립과 마지막 타격의 반응·효과가 모두 끝난 뒤 장면을 닫는다. */
export function calculateBattlePresentationDuration(options:{layoutDuration:number;attackStart:number|null;clipDuration:number;lastHitTime:number;recoveryDuration:number;effectDuration:number;hurtDuration:number}){
  return options.layoutDuration+Math.max((options.attackStart??0)+options.clipDuration,options.lastHitTime+Math.max(options.recoveryDuration,options.effectDuration,options.hurtDuration))+options.layoutDuration;
}

