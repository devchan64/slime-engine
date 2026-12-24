import type Phaser from 'phaser';
import {hurtMarkerOffset} from '../animation/cellAnimation.js';
import {playActorSpriteFrame,selectActorSpriteAction, type ActorSpriteSheet} from '../actor/actorSpriteEngine.js';
import {transformSpriteHitPoint,type SpriteHitGeometry} from './actionTimeline.js';
import {calculatePresentationActorLayout} from './actionLayout.js';

export type BattleActorSheet=ActorSpriteSheet;
export type BattleActorAction='idle'|'attack'|'hurt';

/** 시트의 출처와 관계없이 게임과 편집기가 같은 객체와 프레임 처리 경로를 쓴다. */
export function createBattleActorImage(scene:Phaser.Scene,x:number,y:number,key:string,options:{scale:number;mirror?:boolean;depth?:number}){
  const image=scene.add.image(x,y,key).setScale(options.scale).setFlipX(options.mirror??false);
  if(options.depth!==undefined)image.setDepth(options.depth);
  return image;
}

/** 좌우 반전과 앵커를 반영한 실제 불투명 몸체 경계. */
export function calculateBattleActorBounds(geometries:Iterable<SpriteHitGeometry>,mirror:boolean,scale:number,side:'ally'|'enemy'){
  const frames=[...geometries];
  if(!frames.length||frames.some(frame=>frame.minimumX===undefined||frame.maximumX===undefined))throw Error('전투자 몸체 경계가 없습니다.');
  return {side,minimumOffsetX:Math.min(...frames.map(frame=>(mirror?frame.anchorX-frame.maximumX!:frame.minimumX!-frame.anchorX)*scale)),maximumOffsetX:Math.max(...frames.map(frame=>(mirror?frame.anchorX-frame.minimumX!:frame.maximumX!-frame.anchorX)*scale))};
}

/** 몸체 경계, 초기 간격, 접촉 거리와 접근 거리를 한 화면 구성으로 계산한다. */
export function calculateBattleComposition(options:{width:number;baseHeight:number;contactBodyGapRatio:number;initialGapViewportRatio:number;actors:{frontDistance?:number;geometries:Iterable<SpriteHitGeometry>;mirror:boolean;scale:number;side:'ally'|'enemy'}[]}){
  const bounds=options.actors.map(actor=>calculateBattleActorBounds(actor.geometries,actor.mirror,actor.scale,actor.side));
  const contactGap=options.baseHeight*options.contactBodyGapRatio;
  const initialGap=Math.max(contactGap,options.width*options.initialGapViewportRatio);
  const layout=calculatePresentationActorLayout(options.width,bounds,initialGap);
  if(bounds.length!==2)return {...layout,approachDistance:0};
  // 수동 기준이 있는 대치는 준비 시트의 두 전면선을 중앙 간격에 맞춘다.
  if(bounds[0].side!==bounds[1].side && options.actors.some(actor=>actor.frontDistance!=null)){
    const positions=bounds.map((bound,index)=>{
      const actor=options.actors[index], facing=bound.side==='ally'?1:-1;
      const auto=facing>0?bound.maximumOffsetX:-bound.minimumOffsetX;
      const front=actor.frontDistance==null?auto:actor.frontDistance*actor.scale;
      return options.width/2-facing*(initialGap/2+front);
    });
    return {...layout,positions,approachDistance:initialGap-contactGap};
  }
  const direction=Math.sign(layout.positions[1]-layout.positions[0]);
  if(!direction)return {...layout,approachDistance:0};
  const attackerEdge=layout.positions[0]+(direction>0?bounds[0].maximumOffsetX:bounds[0].minimumOffsetX)*layout.scale;
  const targetEdge=layout.positions[1]+(direction>0?bounds[1].minimumOffsetX:bounds[1].maximumOffsetX)*layout.scale;
  return {...layout,approachDistance:Math.max(0,(targetEdge-attackerEdge)*direction-contactGap*layout.scale)};
}

/** 구도 계산 결과를 전투자 이미지와 이름표에 동일하게 적용한다. */
export function placeBattleActors(options:{width:number;originX:number;ground:number;baseHeight:number;contactBodyGapRatio:number;initialGapViewportRatio:number;actors:{frontDistance?:number;image:Phaser.GameObjects.Image;label:Phaser.GameObjects.Text|null;geometries:Iterable<SpriteHitGeometry>;side:'ally'|'enemy';height:number}[]}){
  const composition=calculateBattleComposition({...options,actors:options.actors.map(actor=>({frontDistance:actor.frontDistance,geometries:actor.geometries,mirror:actor.image.flipX,scale:actor.image.scaleX,side:actor.side}))});
  const actors=options.actors.map((actor,index)=>{
    const x=options.originX+composition.positions[index],height=actor.height*composition.scale,scale=actor.image.scaleX*composition.scale;
    actor.image.setPosition(x,options.ground).setScale(scale).setData('actorDisplayHeight',height).setData('battleBaseScale',scale);
    actor.label?.setX(x).setScale(composition.scale);
    return {x,height,scale};
  });
  return {actors,approachDistance:composition.approachDistance};
}

export function createBattleActorLabel(scene:Phaser.Scene,options:{x:number;ground:number;baseHeight:number;text:string;side:'ally'|'enemy';zoom:number;depth:number}){
  return scene.add.text(options.x,options.ground+options.baseHeight*0.12,options.text,{fontFamily:'"Pretendard Variable", system-ui, sans-serif',fontSize:`${Math.max(10/options.zoom,options.baseHeight*0.11)}px`,color:options.side==='ally'?'#9eeaff':'#ffbfad',stroke:'#10251b',strokeThickness:3/options.zoom}).setResolution(Math.max(1,options.zoom)).setOrigin(0.5,0).setDepth(options.depth);
}

/** 명시한 동작이 없으면 대기 시트를 사용한다. 미등록 후보도 같은 계약을 따른다. */
export function selectBattleActorSheet(sheets:{idle:BattleActorSheet;attack?:BattleActorSheet|null;hurt?:BattleActorSheet|null}, options:{attackActive:boolean;hurtActive:boolean;idleTime:number;attackTime:number;hurtTime:number}){
  return selectActorSpriteAction<BattleActorSheet,BattleActorAction>(sheets,{
    attack:options.attackActive?options.attackTime:undefined,
    hurt:options.hurtActive?options.hurtTime:undefined,
    idle:options.idleTime,
  });
}

export function renderBattleActorFrame(image:Phaser.GameObjects.Image,sheet:BattleActorSheet,elapsed:number,options:{x:number;y:number;scale:number;mirror:boolean}){
  if(!image.scene.textures.exists(sheet.key))throw Error('전투 시트가 로드되지 않았습니다: '+sheet.key);
  const frame=playActorSpriteFrame(image,sheet,elapsed,options.mirror);
  image.setPosition(options.x,options.y).setFlipX(options.mirror).setScale(options.scale);
  return frame;
}

/** 명중·회복 효과의 표시 시간과 크기는 양쪽 화면에서 동일하게 적용한다. */
export function renderBattleHitEffect(image:Phaser.GameObjects.Image,options:{visible:boolean;x:number;y:number;bodyHeight:number;referenceHeight:number;elapsed:number;duration:number;healing:boolean}){
  image.setVisible(options.visible);
  if(!options.visible)return;
  const {y,height,alpha}=battleEffectFrame(options);
  image.setPosition(options.x,y).setDisplaySize(height,height).setAlpha(alpha);
}

export function battleEffectFrame(options:{y:number;bodyHeight:number;referenceHeight:number;elapsed:number;duration:number;healing:boolean}){
  const progress=Math.max(0,Math.min(1,options.elapsed/options.duration));
  const height=(options.healing?options.bodyHeight:options.referenceHeight)*(options.healing?1.2:2)*(options.healing?0.85+0.15*progress:0.8+0.2*progress);
  return {height,y:options.y-(options.healing?options.bodyHeight*0.12*progress:0),alpha:options.healing?Math.sin(Math.PI*progress):1-progress};
}

export const guardDuration=420;
export function guardFrame(x:number,y:number,height:number,progress:number){
  const radius = height * 0.29;
  const opacity = 1 - progress ** 4;
  const edge = Math.max(1, radius * 0.085);
  const outline = [{x, y:y-radius}, {x:x+radius*.84,y:y-radius*.68},
    {x:x+radius*.72,y:y+radius*.38}, {x,y:y+radius},
    {x:x-radius*.72,y:y+radius*.38}, {x:x-radius*.84,y:y-radius*.68}];
  return {outline,edge,opacity};
}

export function drawBattleActorShadow(graphics:Phaser.GameObjects.Graphics,options:{x:number;y:number;bodyHeight:number;width:number;height:number;opacity:number}){
  graphics.fillStyle(0x000000,options.opacity).fillEllipse(options.x,options.y,options.bodyHeight*options.width,options.bodyHeight*options.height);
}

/** 시트 선택부터 이미지·이름표·그림자 갱신까지 한 전투자의 한 프레임을 그린다. */
export function renderBattleActor(options:{image:Phaser.GameObjects.Image;label:Phaser.GameObjects.Text|null;shadows:Phaser.GameObjects.Graphics;sheets:{idle:BattleActorSheet;attack?:BattleActorSheet|null;hurt?:BattleActorSheet|null};playback:{attackActive:boolean;hurtActive:boolean;idleTime:number;attackTime:number;hurtTime:number};x:number;y:number;bodyHeight:number;mirror:boolean;style:(selection:ReturnType<typeof selectBattleActorSheet>)=>{scale:number;shadow:{width:number;height:number;opacity:number}}}){
  const selection=selectBattleActorSheet(options.sheets,options.playback);
  const {scale,shadow}=options.style(selection);
  const clipId=selection.sheet.clipId??selection.sheet.animation.data.clips[0].clipId;
  const offset=selection.action==='hurt'?hurtMarkerOffset(selection.sheet.animation.data,clipId):0;
  const frame=renderBattleActorFrame(options.image,selection.sheet,selection.time+offset,{x:options.x,y:options.y,scale,mirror:options.mirror});
  options.label?.setX(options.x);
  // 그림자 레이어는 공유하므로 개별 캐릭터의 불투명도만 곱한다.
  const currentActorOpacity = options.image.alpha;
  if (options.label) options.label.setAlpha(currentActorOpacity);
  drawBattleActorShadow(options.shadows,{x:options.x,y:options.y,bodyHeight:options.bodyHeight,...shadow,opacity:shadow.opacity*currentActorOpacity});
  return {...selection,frame};
}

/** 준비 프레임 외의 시트는 현재 프레임 앵커와 중앙을 사용한다. */
export function resolveBattleActorHitPoint(image:Phaser.GameObjects.Image,geometries:Map<string,SpriteHitGeometry>){
  const frame=image.frame;
  const geometry=geometries.get(frame.name)??{anchorX:(image.flipX?1-image.originX:image.originX)*frame.width,anchorY:image.originY*frame.height,hitX:frame.width/2,hitY:frame.height/2,minimumY:20,width:frame.width,height:frame.height};
  return {geometry,point:transformSpriteHitPoint(geometry,{x:image.x,y:image.y,scale:image.scaleX,rotation:image.rotation,flipped:image.flipX})};
}

/** 한 장면의 전투자와 피격 효과를 같은 순서로 갱신한다. */
export function renderBattleSceneFrame(options:{actors:Parameters<typeof renderBattleActor>[0][];targetGeometry:Map<string,SpriteHitGeometry>;effect:Phaser.GameObjects.Image;effectState:{visible:boolean;elapsed:number;duration:number;healing:boolean;referenceHeight:number}}){
  if(!options.actors.length)throw Error('전투 장면에 전투자가 없습니다.');
  const shadows=options.actors[0].shadows;
  if(options.actors.some(actor=>actor.shadows!==shadows))throw Error('전투 장면의 그림자 레이어가 일치하지 않습니다.');
  shadows.clear();
  const actors=options.actors.map(renderBattleActor);
  const target=options.actors[options.actors.length-1];
  const hit=resolveBattleActorHitPoint(target.image,options.targetGeometry);
  renderBattleHitEffect(options.effect,{...options.effectState,x:hit.point.x,y:hit.point.y,bodyHeight:target.bodyHeight});
  return {actors,hit};
}
