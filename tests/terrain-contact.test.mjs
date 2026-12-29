import test from 'node:test';
import assert from 'node:assert/strict';
import {updateFieldActorOcclusion} from '../src/field/adapters/phaser.mjs';

test('발끝과 미세한 겹침은 무시하고 몸을 가리는 면만 흐린다',()=>{
 const rectangle=(x,y,size)=>[{x,y},{x:x+size,y},{x:x+size,y:y+size},{x,y:y+size}];
 const actor={visible:true,depth:1,y:20,getBounds:()=>({x:0,y:0,width:24,height:24}),
  getData:key=>({fieldActorVisibility:true,fieldOcclusionPolygon:rectangle(0,0,24)})[key]};
 const panel={visible:true,depth:2,y:20,getBounds:()=>({x:0,y:panel.y,width:24,height:24}),
  getData:key=>({fieldOcclusionBaseAlpha:1,fieldOcclusionPolygon:rectangle(0,panel.y,24)})[key],
  setAlpha(value){this.alpha=value;}};
 const render=()=>{updateFieldActorOcclusion({children:{list:[actor,panel]}});return panel.alpha;};
 assert.equal(render(),1);
 panel.y=0;
 assert.equal(render(),.4);
 actor.getData=key=>({fieldActorVisibility:true,fieldOcclusionPolygon:rectangle(0,0,1)})[key];
 assert.equal(render(),1);
});
