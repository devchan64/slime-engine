import type Phaser from 'phaser';
import {ACTOR_CONTACT_SHADOW_COLOR,ACTOR_CONTACT_SHADOW_ALPHA_SCALE,ACTOR_CONTACT_SHADOW_SIZE_SCALE} from '@slime/engine/core';
import {resolveFieldActorContactShadow} from '@slime/engine/field';

/** 사람 캐릭터의 게임·검수 접지 그림자를 동일하게 그린다. */
export function drawActorContactShadow(currentShadowGraphic:Phaser.GameObjects.Graphics,currentScreenPosition:{x:number;y:number}){
 const currentShadowMetrics=resolveFieldActorContactShadow('contrast');
 for(const currentShadowLayer of [currentShadowMetrics.outer,currentShadowMetrics.core]){
  currentShadowGraphic.fillStyle(ACTOR_CONTACT_SHADOW_COLOR,Math.min(1,currentShadowLayer.alpha*ACTOR_CONTACT_SHADOW_ALPHA_SCALE));
  currentShadowGraphic.fillEllipse(currentScreenPosition.x,currentScreenPosition.y,currentShadowLayer.width*ACTOR_CONTACT_SHADOW_SIZE_SCALE,currentShadowLayer.height*ACTOR_CONTACT_SHADOW_SIZE_SCALE);
 }
}
