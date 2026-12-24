/** 마지막 프레임 진입을 기본값으로 사용한다. 명시된 복수 마커는 원래 순서 그대로 검증한다. */
export function resolveActionHitTimes(currentFrameDurations:number[],currentHitTimes?:number[]):number[]{
  if(!currentFrameDurations.length||currentFrameDurations.some(currentDurationValue=>!Number.isFinite(currentDurationValue)||currentDurationValue<=0))throw Error('타격 클립의 프레임 길이가 올바르지 않습니다.');
  const currentClipDuration=currentFrameDurations.reduce((currentTotalDuration,currentFrameDuration)=>currentTotalDuration+currentFrameDuration,0);
  if(!currentHitTimes?.length)return [currentClipDuration-currentFrameDurations[currentFrameDurations.length-1]];
  if(currentHitTimes.some((currentHitTime,currentHitIndex)=>!Number.isFinite(currentHitTime)||currentHitTime<0||currentHitTime>=currentClipDuration||(currentHitIndex>0&&currentHitTime<currentHitTimes[currentHitIndex-1])))throw Error('타격 시점의 범위 또는 순서가 올바르지 않습니다.');
  return currentHitTimes.slice();
}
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
  return elapsed>=0&&elapsed<duration&&!['miss','immune','healing'].includes(outcome??'');
}
/** 전투자별 시트 선택과 재생 시각을 게임과 검수 화면에서 동일하게 산출한다. */
export function sampleBattleActorPlayback(options:{isAttacker:boolean;isTarget:boolean;attackActive:boolean;clipElapsed:number;attackElapsed:number;reactionElapsed:number;hurtDuration:number;outcome:string|undefined}){
  const idleTime=options.isAttacker||options.reactionElapsed===Infinity?options.clipElapsed:Math.max(0,options.reactionElapsed);
  return {attackActive:options.isAttacker&&options.attackActive,hurtActive:options.isTarget&&shouldPlayBattleHurt(options.reactionElapsed,options.hurtDuration,options.outcome),idleTime,attackTime:options.attackElapsed,hurtTime:options.reactionElapsed};
}
export type SpriteHitGeometry={anchorX:number;anchorY:number;hitX:number;hitY:number;width:number;height:number;minimumX?:number;maximumX?:number;minimumY?:number};
/** 피격점은 프레임 내부 픽셀에서 앵커를 빼고 대상의 실제 배율·반전·회전을 적용한다. */
export function transformSpriteHitPoint(currentFrameGeometry:SpriteHitGeometry,currentActorTransform:{x:number;y:number;scale:number;rotation:number;flipped:boolean}){
  const currentLocalOffsetX=(currentFrameGeometry.hitX-currentFrameGeometry.anchorX)*currentActorTransform.scale*(currentActorTransform.flipped?-1:1);
  const currentLocalOffsetY=(currentFrameGeometry.hitY-currentFrameGeometry.anchorY)*currentActorTransform.scale;
  const currentRotationCosine=Math.cos(currentActorTransform.rotation),currentRotationSine=Math.sin(currentActorTransform.rotation);
  return {x:currentActorTransform.x+currentLocalOffsetX*currentRotationCosine-currentLocalOffsetY*currentRotationSine,y:currentActorTransform.y+currentLocalOffsetX*currentRotationSine+currentLocalOffsetY*currentRotationCosine};
}

export type PresentationHitResult = {id?:string;targetId?:string;outcome?:'hit'|'guarded'|'miss'|'immune'|'healing';targetHealthDepleted?:boolean;damage?:number; healing?:number;visualOnly?:boolean};
export type PresentationHitMarker = {time:number; result:PresentationHitResult};
/** 확정 타격과 시점을 일대일 연결한다. 합산 피해를 여러 타격에 복제하지 않는다. */
export function resolvePresentationHitMarkers(currentFrameDurations:number[],currentResultRecord:{
  presentationVersion?:number;targetId?:string;presentationHitTimesMs?:number[];presentationHits?:PresentationHitResult[];damage?:number;healing?:number;
}):PresentationHitMarker[]{
  if(currentResultRecord.presentationVersion!==undefined&&currentResultRecord.presentationVersion!==1)throw Error('지원하지 않는 전투 연출 결과 버전입니다.');
  const currentHitResults=currentResultRecord.presentationHits;
  if(currentResultRecord.presentationVersion===1&&!currentHitResults)throw Error('전투 연출 확정 타격 결과가 없습니다.');
  if(currentHitResults!==undefined&&!currentHitResults.length)throw Error('확정 타격 결과 배열이 비어 있습니다.');
  const currentResolvedResults=currentHitResults??[{damage:currentResultRecord.damage,healing:currentResultRecord.healing}];
  const currentHitIdentifiers=new Set<string>();
  for(const currentHitResult of currentResolvedResults){
    if(currentResultRecord.presentationVersion===1&&(!currentHitResult.id||!currentHitResult.targetId||!currentHitResult.outcome))throw Error('확정 타격 ID·대상·결과가 없습니다.');
    if(currentHitResult.targetId!==undefined&&currentHitResult.targetId!==currentResultRecord.targetId)throw Error('복수 대상 전투 연출은 아직 지원하지 않습니다.');
    if(currentHitResult.id!==undefined){
      if(!currentHitResult.id||currentHitIdentifiers.has(currentHitResult.id))throw Error('타격 ID가 비어 있거나 중복되었습니다.');
      currentHitIdentifiers.add(currentHitResult.id);
    }
    if(currentHitResult.outcome!==undefined&&!['hit','guarded','miss','immune','healing'].includes(currentHitResult.outcome))throw Error('지원하지 않는 타격 결과입니다.');
    if(['miss','immune'].includes(currentHitResult.outcome??'')&&(currentHitResult.damage??0)>0)throw Error('회피·무효 결과에 피해가 포함되어 있습니다.');
    for(const currentResultValue of [currentHitResult.damage,currentHitResult.healing])
      if(currentResultValue!==undefined&&(!Number.isFinite(currentResultValue)||currentResultValue<0))throw Error('타격 결과 수치는 유한한 음이 아닌 값이어야 합니다.');
  }
  const currentResolvedTimes=resolveActionHitTimes(currentFrameDurations,currentResultRecord.presentationHitTimesMs);
  if(currentResultRecord.presentationHitTimesMs?.length&&currentResolvedTimes.length!==currentResolvedResults.length)
    throw Error('타격 시점과 확정 타격 결과의 개수가 다릅니다.');
  return currentResolvedResults.map((currentHitResult,currentHitIndex)=>({time:currentResultRecord.presentationHitTimesMs?.length?currentResolvedTimes[currentHitIndex]:currentResolvedTimes[0],result:{...currentHitResult}}));
}

/** 연속 피격은 이전 반동 위치에서 이어서 움직이며 누적 변위는 증가시키지 않는다. */
export function calculatePresentationReactionOffset(currentReactionElapsed:number,currentInitialOffset:number,currentPeakOffset:number,currentRiseDuration:number,currentRecoveryDuration:number):number {
  if(currentReactionElapsed<0||currentReactionElapsed>=currentRecoveryDuration)return 0;
  if(currentReactionElapsed<currentRiseDuration)return currentInitialOffset+(currentPeakOffset-currentInitialOffset)*(currentReactionElapsed/currentRiseDuration);
  return currentPeakOffset*(1-(currentReactionElapsed-currentRiseDuration)/(currentRecoveryDuration-currentRiseDuration));
}

/** 같은 시점 반응은 서버 사망·명중·방어·회피 순으로 선택하고 수치는 모두 보존한다. */
export function selectPresentationReactionResult(currentHitResults:PresentationHitResult[]):PresentationHitResult {
  if(!currentHitResults.length)throw Error('반응에 연결할 타격 결과가 없습니다.');
  const currentReactionPriority=(currentHitResult:PresentationHitResult)=>currentHitResult.targetHealthDepleted?5:currentHitResult.outcome==='hit'||currentHitResult.outcome===undefined?4:currentHitResult.outcome==='guarded'?3:currentHitResult.outcome==='miss'?2:1;
  return currentHitResults.reduce((currentSelectedResult,currentCandidateResult)=>currentReactionPriority(currentCandidateResult)>currentReactionPriority(currentSelectedResult)?currentCandidateResult:currentSelectedResult);
}

/** 관찰된 타격을 순서대로 반영해 연속 타격의 반동과 결과를 계산한다. */
export function advanceBattleReaction(options:{markers:PresentationHitMarker[];crossed:number[];clipElapsed:number;lastHitTime:number|null;lastObserved:number|null;initial:number;peak:number;riseMs:number;recoveryMs:number;hitRatio:number;guardRatio:number;missRatio:number}) {
  let {lastHitTime,lastObserved,initial,peak}=options;
  for(const index of options.crossed){
    const time=options.markers[index].time;
    if(lastHitTime!==time){
      initial=lastObserved===null?0:calculatePresentationReactionOffset(options.clipElapsed-lastObserved,initial,peak,options.riseMs,options.recoveryMs);
      const result=selectPresentationReactionResult(options.markers.filter(marker=>marker.time===time).map(marker=>marker.result));
      peak=result.outcome==='healing'||result.outcome==='immune'?0:result.outcome==='guarded'?options.guardRatio:result.outcome==='miss'?-options.missRatio:options.hitRatio;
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


export const RESULT_TEXT_TIMING = {appearMs:80, holdMs:400, fadeMs:220} as const;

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

/** 등록 시트와 확정 결과를 하나의 공격 재생 계획으로 결합한다. */
export function planBattleActionPlayback(options:{frameDurations:number[];hasAttackClip:boolean;humanSlash:boolean;supportWithoutAttack?:boolean;contactFrameIndex?:number;contactFrameIndices?:number[];result:Parameters<typeof resolvePresentationHitMarkers>[1]}){
  const result=options.supportWithoutAttack&&!options.hasAttackClip&&!options.result.presentationHitTimesMs?.length
    ? {...options.result,presentationHitTimesMs:(options.result.presentationHits??[null]).map(()=>0)} : options.result;
  const hitMarkers=resolvePresentationHitMarkers(options.frameDurations,result);
  let attackStart:number|null=null;
  if(options.hasAttackClip){
    const contactIndices=options.contactFrameIndices??[];
    if(contactIndices.length>0 && hitMarkers.length>1 && contactIndices.length!==hitMarkers.length)throw Error('명중 마커와 확정 타격 수가 일치하지 않습니다.');
    const contactTime=presentationContactTime(options.frameDurations,options.humanSlash,contactIndices[0]??options.contactFrameIndex);
    const firstResultTime=options.result.presentationHitTimesMs?.length?hitMarkers[0].time:contactTime;
    attackStart=Math.max(0,firstResultTime-contactTime);
    const visualDelay=attackStart+contactTime-hitMarkers[0].time;
    for(const [index,marker] of hitMarkers.entries())marker.time=contactIndices.length>0 && hitMarkers.length>1 && !options.result.presentationHitTimesMs?.length ? attackStart+presentationContactTime(options.frameDurations,options.humanSlash,contactIndices[index]) : marker.time+visualDelay;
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

/** 같은 공격 계획과 마지막 타격 기준 종료 시각을 게임과 편집기에 제공한다. */
export function prepareBattlePlayback(options:Parameters<typeof planBattleActionPlayback>[0]&{layoutDuration:number;recoveryDuration:number;effectDuration:number;hurtDuration:number}){
  const plan=planBattleActionPlayback(options);
  const lastHitTime=plan.hitTimes[plan.hitTimes.length-1];
  const totalDuration=calculateBattlePresentationDuration({...options,attackStart:plan.attackStart,clipDuration:plan.clipDuration,lastHitTime});
  return {...plan,lastHitTime,totalDuration};
}
