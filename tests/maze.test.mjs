import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleMazeStage,playMazeStage} from '../dist/maze/index.js';
const stage={camera:[0,0],anchors:{door:[2,1]},paths:{road:[[3,1],[4,1]]},
  history:[{op:'appear',actor:'a',anchor:'door'}],current:{op:'moveVisual',actor:'a',path:'road',durationMs:800}};
test('미로 이동과 대사 재접속',()=>{
  assert.deepEqual(sampleMazeStage(stage,200).actors[0].position,[2.5,1]);
  const history=[...stage.history,stage.current,{op:'face',actor:'a',direction:'left'}];
  const resumed={...stage,history,current:null};
  assert.deepEqual(sampleMazeStage(resumed,0).actors[0],{name:'a',position:[4,1],direction:'left',clip:'idle',opacity:1});
  assert.deepEqual(sampleMazeStage({...resumed,current:{op:'camera',focus:'door'}},250).camera,[1,.5]);
  assert.deepEqual(sampleMazeStage({...resumed,current:{op:'disappear',actor:'a'}},500).actors,[]);
  assert.throws(()=>sampleMazeStage({...stage,history:[]},1));
});
test('대사와 취소는 진행하지 않고 연출만 한 번 완료',()=>{
  let tick, count=0;
  globalThis.requestAnimationFrame=f=>{tick=f;return 1};
  globalThis.cancelAnimationFrame=()=>{tick=null};
  const play=current=>playMazeStage({...stage,current},()=>{},()=>count++);
  play(null); tick(0);
  play(stage.current)();
  assert.equal(tick,null);
  assert.equal(count,0);
  play(stage.current); tick(10); tick(810);
  assert.equal(count,1);
});
