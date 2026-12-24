import type Phaser from 'phaser';
import {bindCellTexture} from '../animation/cellActor.js';
import type {CellAnimation, CellFrame} from '../animation/cellAnimation.js';

export type ActorSpriteSheet = {key: string; animation: CellAnimation; clipId?: string};
const preparedSpriteTextures = new WeakMap<Phaser.Textures.Texture, WeakSet<CellAnimation>>();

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

export function sampleActorSpriteFrame(selectedSpriteSheet:ActorSpriteSheet,elapsedTimeMilliseconds:number,
  selectedClipIdentifier=selectedSpriteSheet.clipId??selectedSpriteSheet.animation.data.clips[0].clipId){
  return selectedSpriteSheet.animation.sample(selectedClipIdentifier,elapsedTimeMilliseconds).frame;
}

/** 필드와 전투에서 같은 시간·시트·반전 값은 같은 프레임과 발 기준점을 만든다. */
export function playActorSpriteFrame(actorRenderImage: Phaser.GameObjects.Image, selectedSpriteSheet: ActorSpriteSheet,
  elapsedTimeMilliseconds: number, mirrorSpriteHorizontally = actorRenderImage.flipX,
  selectedClipIdentifier?:string) {
  const {key: spriteTextureKey, animation: spriteCellAnimation} = selectedSpriteSheet;
  const selectedSpriteFrame = sampleActorSpriteFrame(selectedSpriteSheet,elapsedTimeMilliseconds,selectedClipIdentifier);
  const selectedFrameName = `cell:${spriteCellAnimation.data.animationId}@${spriteCellAnimation.data.version}:${selectedSpriteFrame.frameId}`;
  const selectedSpriteTexture = actorRenderImage.scene.textures.get(spriteTextureKey);
  let preparedTextureAnimations = preparedSpriteTextures.get(selectedSpriteTexture);
  if (!preparedTextureAnimations?.has(spriteCellAnimation)) {
    bindCellTexture(actorRenderImage.scene, spriteTextureKey, spriteCellAnimation);
    preparedTextureAnimations ??= new WeakSet();
    preparedTextureAnimations.add(spriteCellAnimation);
    preparedSpriteTextures.set(selectedSpriteTexture, preparedTextureAnimations);
  }
  if (actorRenderImage.texture?.key !== spriteTextureKey || actorRenderImage.frame.name !== selectedFrameName)
    actorRenderImage.setTexture(spriteTextureKey, selectedFrameName);
  applyActorSpriteAnchor(actorRenderImage, selectedSpriteFrame, mirrorSpriteHorizontally);
  return selectedSpriteFrame;
}

/** 스토리 시트도 셀 시트와 동일하게 원본 좌표에서 반전된 접지점을 계산한다. */
export function applyActorSpriteAnchor(actorRenderImage: Phaser.GameObjects.Image,
  selectedSpriteFrame: Pick<CellFrame, 'anchor' | 'rect'>, mirrorSpriteHorizontally: boolean) {
  const normalizedAnchorPosition = selectedSpriteFrame.anchor.x / selectedSpriteFrame.rect.width;
  const selectedOriginPositionX = mirrorSpriteHorizontally ? 1 - normalizedAnchorPosition : normalizedAnchorPosition;
  const selectedOriginPositionY = selectedSpriteFrame.anchor.y / selectedSpriteFrame.rect.height;
  if (actorRenderImage.originX !== selectedOriginPositionX || actorRenderImage.originY !== selectedOriginPositionY)
    actorRenderImage.setOrigin(selectedOriginPositionX, selectedOriginPositionY);
}
