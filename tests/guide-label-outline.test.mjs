import test from 'node:test';
import assert from 'node:assert/strict';
import {guideLabelOutline} from '@slime/engine/town';

test('안내판의 크기와 모서리 반지름을 유지하며 꼭짓점 수를 제한한다',()=>{
  const points=guideLabelOutline(84,24,5);
  assert.equal(points.length,28);
  assert.deepEqual(points[0],{x:37,y:-12});
  assert.deepEqual(points[6],{x:42,y:-7});
  for(const {x,y} of points){
    assert.ok(Math.abs(Math.hypot(Math.abs(x)-37,Math.abs(y)-7)-5)<1e-8);
  }
  assert.throws(()=>guideLabelOutline(0,10,5),RangeError);
  assert.ok(guideLabelOutline(20,8,10).every(p=>Math.abs(p.y)<=4));
});
