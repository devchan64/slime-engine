import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveMonsterFieldShadow as resolve,resolveAirShadowSettings,drawMonsterFieldShadow} from '../src/field/field-renderer.mjs';
const profile={kind:'ground',width:1,height:0.5};
test('체급에 따라 두 타원의 크기만 계산하고 중심은 앵커에 둔다',()=>{
 const a=resolve(profile,40),b=resolve(profile,80);
 assert.deepEqual([a.outer.width,a.outer.height],[40,20]);
 assert.deepEqual([b.core.width,b.outer.height],[2*a.core.width,40]);
 for(const layer of [a.outer,a.core,b.outer,b.core])assert.equal(layer.width,2*layer.height);
 assert.ok(resolve({...profile,kind:'air'},40).outer.alpha<a.outer.alpha);
});
test('잘못된 그림자를 화면에 그리지 않는다',()=>{
 for(const patch of [{width:0},{height:0.25},{offsetX:0.1},{offsetY:-0.05},{kind:'other'}])
   assert.throws(()=>resolve({...profile,...patch},40));
});
test('비행형 필드와 전투의 그라데이션 지름과 중심 농도가 일치한다',()=>{
 const air={kind:'air',width:0.6,height:0.3};
 const battle=resolveAirShadowSettings(air);
 assert.equal(resolveAirShadowSettings(profile),null);
 assert.equal(resolveAirShadowSettings(),null);
 let peak=0;
 const layers=[];
 const graphics={
  fillStyle(color,alpha){peak+=(1-peak)*alpha;return this},
  fillEllipse(x,y,w,h){layers.push([x,y,w,h,peak]);return this}
 };
 drawMonsterFieldShadow(graphics,{x:10,y:20},air,40);
 assert.deepEqual(layers[0].slice(0,4),[10,20,48,24]);
 assert.equal(battle.width*40,48);
 assert.equal(battle.height*40,24);
 assert.ok(layers.length>2 && Math.abs(peak-battle.opacity)<1e-8);
 for(let i=1;i<layers.length;i++){
  assert.ok(layers[i][2]<layers[i-1][2] && layers[i][4]>layers[i-1][4]);
 }
});
