import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveTurnPlaquePosition} from '../dist/battle/turnPlaquePlacement.js';

const back = {key:'rear',x:100,top:50,bottom:140,halfWidth:18};
const front = {key:'front',x:100,top:99,bottom:189,halfWidth:18};
const place = (bodies,placed=[],marks=[],pixel=1) =>
  resolveTurnPlaquePosition(100,100,8*pixel,16*pixel,pixel,placed,marks,4,4,bodies,'front');

test('같은 투영 열의 뒷사람 몸통에서 순번을 옆으로 옮긴다',()=>{
  assert.equal(place([front,back]),73);
  assert.equal(place([back,front],[],[],2),64);
});
test('다른 순번과 차단 표시까지 겹치면 가장 가까운 빈 경계를 고른다',()=>{
  assert.equal(place([back],[{x:73,y:100,halfWidth:8}],[{x:127,y:95}]),139);
});
test('소유자와 떨어진 몸체는 순번을 밀지 않는다',()=>{
  assert.equal(place([front,{...back,bottom:80}]),100);
  assert.equal(place([{...back,x:140}]),100);
});
