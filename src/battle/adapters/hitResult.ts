import {resolveActionHitTimes, type PresentationHitMarker, type PresentationHitResult} from '../playback.js';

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

