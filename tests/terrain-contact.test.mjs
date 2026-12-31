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
 const secondActor={...actor};
 const hits=[];
 const inspect=()=>updateFieldActorOcclusion({children:{list:[actor,secondActor,panel]}},{
  onActorOccluded:(source,target)=>hits.push([source,target])
 });
 inspect();
 assert.deepEqual(hits,[]);
 panel.y=0;
 inspect();
 assert.deepEqual(hits,[[panel,actor],[panel,secondActor]]);
 assert.equal(panel.alpha,.4);
 assert.equal(render(),.4);
 actor.getData=key=>({fieldActorVisibility:true,fieldOcclusionPolygon:rectangle(0,0,1)})[key];
 assert.equal(render(),1);
});

test('겹친 전경의 합성 알파는 한 겹을 넘지 않고 이동 뒤 원래 값으로 돌아온다',()=>{
 const box=(x,depth,alpha)=>({
  visible:true,depth,y:24,getBounds:()=>({x,y:0,width:24,height:24}),
  getData:key=>({
   fieldActorVisibility:alpha===undefined,fieldOcclusionBaseAlpha:alpha,
   fieldOcclusionPolygon:[{x,y:0},{x:x+24,y:0},{x:x+24,y:24},{x,y:24}],
  })[key],
  setAlpha(value){this.alpha=value;},
 });
 const actor=box(0,1), remote=box(48,1), single=box(48,3,.8);
 const layers=[box(0,2,1),box(0,3,1),box(0,4,1)];
 const scene={children:{list:[actor,remote,single,...layers]}};
 const render=()=>updateFieldActorOcclusion(scene,{limitStackedAlpha:true});
 updateFieldActorOcclusion(scene);
 assert.deepEqual(layers.map(layer=>layer.alpha),[.4,.4,.4]);
 for(let frame=0;frame<2;frame++){
  render();
  assert.ok(Math.abs(layers.reduce((t,layer)=>t*(1-layer.alpha),1)-.6)<1e-6);
  assert.equal(single.alpha,.8*.4);
 }
 layers[0].depth=0;
 render();
 assert.equal(layers[0].alpha,1);
 assert.ok(Math.abs((1-layers[1].alpha)*(1-layers[2].alpha)-.6)<1e-6);
 actor.visible=false;
 render();
 assert.deepEqual(layers.map(layer=>layer.alpha),[1,1,1]);
});
