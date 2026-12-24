import {type CellClip, CellAnimation, validateCellAnimation} from '../animation/cellAnimation.js';

/** 누적 시각을 반올림해 3fps·6fps처럼 프레임 시간이 정수가 아닌 경우에도 오차를 제한한다. */
export function retimeActorClip(currentAnimationClip:CellClip,playbackFrameRate:number):CellClip {
  if(!Number.isSafeInteger(playbackFrameRate)||playbackFrameRate<1||playbackFrameRate>1000)
    throw Error('시트 재생 속도가 올바르지 않습니다.');
  const selectedFrameDuration=1000/playbackFrameRate;
  return {...currentAnimationClip,frames:currentAnimationClip.frames.map((currentFrameRecord,currentFrameIndex)=>({
    ...currentFrameRecord,durationMs:Math.round((currentFrameIndex+1)*selectedFrameDuration)-Math.round(currentFrameIndex*selectedFrameDuration),
  }))};
}

export function createBoardActorAnimation(sourceAnimationMetadata:unknown,playbackFrameRate:number):CellAnimation {
  const validatedAnimationData=validateCellAnimation(sourceAnimationMetadata);
  return new CellAnimation({...validatedAnimationData,
    clips:validatedAnimationData.clips.map(currentAnimationClip=>retimeActorClip(currentAnimationClip,playbackFrameRate)),
  });
}
