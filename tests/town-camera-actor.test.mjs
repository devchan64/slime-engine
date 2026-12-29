import assert from 'node:assert/strict';
import test from 'node:test';
import {drawCityBuildingSprite} from '@slime/engine/town';
import {constrainBackdropCamera, toView, fromView} from '@slime/engine/camera';
import {FieldMotion, applyActorSpriteAnchor} from '@slime/engine/actor';

test('출입구 마커는 호출자가 제공할 때만 논리 출입구에 그린다', () => {
  const image = {
    width:100, height:100,
    setOrigin(){return this;}, setDepth(){return this;}, setScale(){return this;},
    getBounds(){return {left:0,right:100,top:0,bottom:100,width:100,height:100};}
  };
  const runtime = {Geom:{Polygon:class {constructor(points){this.points=points;}}}};
  const scene = {textures:{exists:()=>true},add:{image:()=>image},children:{list:[]}};
  const building = {
    id:'house',origin:{column:1,row:1},width:2,height:2,entrance:{column:3,row:2},
    sprite:{textureKey:'house',anchorX:0.5,anchorY:1,contentWidth:1}
  };
  const draw = marker => drawCityBuildingSprite(runtime, scene, building,
    cell => ({x:cell.column*20,y:cell.row*10}), () => 100, undefined, 0, marker);
  assert.equal(draw().entranceMarker, undefined);
  assert.deepEqual(draw(point=>point).entranceMarker, {x:60,y:20});
});

test('회전은 직사각형 지도의 논리 위치를 보존한다', () => {
  const cell={column:1,row:4}, map={columns:3,rows:7};
  for (const rotation of [0,1,2,3])
    assert.deepEqual(fromView(toView(cell,map,rotation),map,rotation),cell);
});

test('배경 바깥의 주인공도 확대된 화면 중앙에 놓을 수 있다', () => {
  let bounds;
  constrainBackdropCamera({x:0,y:0,displayWidth:100,displayHeight:80},
    {width:100,height:80,zoom:2,setBounds(...values){bounds=values;}}, {x:60,y:0});
  assert.deepEqual(bounds,[-50,-40,135,80]);
});

test('한 칸의 이동 시간은 소비자가 선택하며 정지 시간은 제외한다', () => {
  assert.throws(()=>new FieldMotion(0,500));
  const motion=new FieldMotion(120,360);
  const actor=column=>({id:'hero',cell:{column,row:0},point:{x:column*60,y:0,depth:1}});
  motion.sync('town',[actor(0)],0);
  motion.sync('town',[actor(1)],10);
  assert.equal(motion.isMovementActive('hero',129),true);
  assert.equal(motion.isMovementActive('hero',130),false);
  motion.sync('town',[actor(2)],500);
  assert.equal(motion.movementElapsedMilliseconds('hero',500),120);
});

test('캐릭터 좌우 반전은 접지점의 세로 좌표를 유지한다', () => {
  let origin;
  applyActorSpriteAnchor({setOrigin(...values){origin=values;}},
    {anchor:{x:10,y:36},rect:{width:40,height:40}},true);
  assert.deepEqual(origin,[0.75,0.9]);
});

test('필드 명패는 서로 겹쳐도 머리 중심을 따라가며 화면과 조작 영역을 벗어나지 않는다',async()=>{
  const {placeActorNameplate} = await import('@slime/engine/actor');
  const view={left:0,top:0,right:400,bottom:300};
  const place=(x,y)=>placeActorNameplate({x,y,width:106,height:24},view,3,52);
  assert.deepEqual(place(200,150),{x:200,halfWidth:53,top:123,bottom:147});
  assert.equal(place(205,150).x,205);
  assert.equal(place(1,280).bottom,245);
  assert.equal(place(399,1).x,347);
  assert.equal(place(-1,100),null);
  assert.equal(place(100,NaN),null);
});
