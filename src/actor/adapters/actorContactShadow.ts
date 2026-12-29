import type Phaser from 'phaser';
import {ACTOR_CONTACT_SHADOW_COLOR,ACTOR_CONTACT_SHADOW_ALPHA_SCALE,ACTOR_CONTACT_SHADOW_SIZE_SCALE} from '@slime/engine/core';
import {drawFieldContactGradient,resolveFieldActorContactShadow} from '@slime/engine/core';

/** 사람 캐릭터의 게임·검수 접지 그림자를 동일하게 그린다. */
export function drawActorContactShadow(currentShadowGraphic:Phaser.GameObjects.Graphics,currentScreenPosition:{x:number;y:number}){
 const currentShadowMetrics=resolveFieldActorContactShadow('contrast');
 drawFieldContactGradient(currentShadowGraphic,currentScreenPosition,currentShadowMetrics,
   ACTOR_CONTACT_SHADOW_COLOR,ACTOR_CONTACT_SHADOW_SIZE_SCALE,ACTOR_CONTACT_SHADOW_ALPHA_SCALE);
}
