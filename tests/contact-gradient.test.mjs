import {test} from 'node:test';
import assert from 'node:assert/strict';
import {drawContactGradient,CONTACT_SHADOW_STOPS} from '@slime/engine/core';
import {drawActorContactShadow} from '@slime/engine/actor/actorContactShadow';

test('접지점과 지름을 유지하고 외곽부터 중심까지 불투명도가 부드럽게 증가한다',()=>{
  const point={x:4,y:9};
  const layers=[];
  let alpha=0;
  const graphics={
    fillStyle(color,value){alpha+=(1-alpha)*value;},
    fillEllipse(x,y,w,h){assert.deepEqual({x,y},point);layers.push({w,h,alpha});}
  };
  drawContactGradient(graphics,point,0,40,12,0);
  assert.equal(layers.length,0);
  drawActorContactShadow(graphics,point);
  const peak=1-(1-.54*1.2)*(1-.45*1.2);
  assert.equal(layers.length,CONTACT_SHADOW_STOPS.length-1);
  assert.ok(layers[0].alpha<.02);
  assert.ok(Math.abs(layers[0].w-41.6)<1e-6);
  assert.ok(Math.abs(layers.at(-1).alpha-peak)<1e-6);
  for(const [i,layer] of layers.entries()){
    assert.ok(Math.abs(layer.h/layer.w-.4)<1e-6);
    if(i)assert.ok(layer.w<layers[i-1].w && layer.alpha>layers[i-1].alpha);
  }
});

import {drawMonsterFieldShadow} from '@slime/engine/field';

test('지상과 비행 몬스터는 접지점과 체급을 유지하고 비행 그림자는 더 옅다',()=>{
  function sample(kind,height){
    let alpha=0;
    const layers=[];
    const profile={kind,width:1.1,height:.55};
    drawMonsterFieldShadow({
      fillStyle(color,value){alpha+=(1-alpha)*value;},
      fillEllipse(x,y,width,depth){
        assert.deepEqual([x,y],[30,70]);
        assert.equal(width,depth*2);
        layers.push({width,alpha});
      }
    },{x:30,y:70},profile,height);
    return layers;
  }
  const ground=sample('ground',40),air=sample('air',40),large=sample('ground',80);
  assert.ok(ground.length>2 && ground[0].alpha<.02);
  for(const [i,layer] of ground.entries()){
    assert.equal(large[i].width,layer.width*2);
    assert.ok(air[i].alpha<layer.alpha);
    if(i)assert.ok(layer.alpha>ground[i-1].alpha && layer.width<ground[i-1].width);
  }
  assert.throws(()=>sample('unknown',40),/몬스터 그림자/);
});
