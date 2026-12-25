import {resolvePresentationHitMarkers} from './adapters/hitResult.js';
import {alignHitMarkers, calculateBattlePresentationDuration} from './playback.js';
export {resolvePresentationHitMarkers} from './adapters/hitResult.js';
export * from "./playback.js";

/** 등록 시트와 확정 결과를 하나의 공격 재생 계획으로 결합한다. */
export function planBattleActionPlayback(options:{frameDurations:number[];hasAttackClip:boolean;humanSlash:boolean;supportWithoutAttack?:boolean;contactFrameIndex?:number;contactFrameIndices?:number[];result:Parameters<typeof resolvePresentationHitMarkers>[1]}){
  const result=options.supportWithoutAttack&&!options.hasAttackClip&&!options.result.presentationHitTimesMs?.length
    ? {...options.result,presentationHitTimesMs:(options.result.presentationHits??[null]).map(()=>0)} : options.result;
  const hitMarkers=resolvePresentationHitMarkers(options.frameDurations,result);
  return alignHitMarkers(options, hitMarkers, Boolean(options.result.presentationHitTimesMs?.length));
}

/** 같은 공격 계획과 마지막 타격 기준 종료 시각을 게임과 편집기에 제공한다. */
export function prepareBattlePlayback(options:Parameters<typeof planBattleActionPlayback>[0]&{layoutDuration:number;recoveryDuration:number;effectDuration:number;hurtDuration:number}){
  const plan=planBattleActionPlayback(options);
  const lastHitTime=plan.hitTimes[plan.hitTimes.length-1];
  const totalDuration=calculateBattlePresentationDuration({...options,attackStart:plan.attackStart,clipDuration:plan.clipDuration,lastHitTime});
  return {...plan,lastHitTime,totalDuration};
}
