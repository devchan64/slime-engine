import type {CellAnimation} from '../animation/cellAnimation.js';

/** 텍스처 키와 검증된 애니메이션, 선택할 클립 ID를 묶은 시트. */
export type ActorSpriteSheet = {key: string; animation: CellAnimation; clipId?: string};
type ActorPlaybackTimes = {
  attack?:number; hurt?:number; 'rest-entry'?:number; 'rest-exit'?:number; walk?:number; idle:number;
};
const actorActionPriority = ['attack','hurt','rest-entry','rest-exit','walk','idle'] as const;

/** 활성 동작 중 등록된 시트만 선택한다. 경과 시간 0도 재생 중인 첫 프레임이다. */
export function selectActorSpriteAction<Sheet, Action extends keyof ActorPlaybackTimes>(
  availableActionSheets: Record<'idle',Sheet> & Partial<Record<Action,Sheet|null>>,
  activeActionTimes: ActorPlaybackTimes,
): {action:Action|'idle';sheet:Sheet;time:number} {
  for(const currentActionName of actorActionPriority){
    const currentActionTime=activeActionTimes[currentActionName];
    if(currentActionTime===undefined)continue;
    const selectedActionSheet=availableActionSheets[currentActionName as Action|'idle'];
    if(selectedActionSheet)return {action:currentActionName as Action|'idle',sheet:selectedActionSheet,time:currentActionTime};
  }
  throw Error('개체 대기 시트가 누락되었습니다.');
}

/** 경과 시간(ms)에 대응하는 셀 프레임을 반환한다. 등록되지 않은 클립이나 잘못된 시간은 예외를 낸다. */
export function sampleActorSpriteFrame(selectedSpriteSheet:ActorSpriteSheet,elapsedTimeMilliseconds:number,
  selectedClipIdentifier=selectedSpriteSheet.clipId??selectedSpriteSheet.animation.data.clips[0].clipId){
  return selectedSpriteSheet.animation.sample(selectedClipIdentifier,elapsedTimeMilliseconds).frame;
}
