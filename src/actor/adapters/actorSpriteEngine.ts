import {sampleActorSpriteFrame, type ActorSpriteSheet} from '../spritePlayback.js';
import type Phaser from 'phaser';
import {bindCellTexture} from '../../animation/cellActor.js';
import type {CellAnimation, CellFrame} from '../../animation/cellAnimation.js';

const preparedSpriteTextures = new WeakMap<Phaser.Textures.Texture, WeakSet<CellAnimation>>();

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
