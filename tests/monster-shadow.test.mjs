import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveMonsterFieldShadow as resolve} from '../src/field/field-renderer.mjs';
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
