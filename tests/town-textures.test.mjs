import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {cachedGroundTile, cacheShadowTiles, drawBattleGridTile} from '../src/field/adapters/static-textures.mjs';
import {drawFieldCellObjects,drawBillboardContactShadow,resolveMapRenderOptions} from '../src/field/field-renderer.mjs';

function fixture() {
  const renderer = Object.assign(new EventEmitter(), {gl:{}});
  const source = {};
  const draws = [];
  const frames = [];
  let released = 0;
  const scene = {
    events:new EventEmitter(),game:{renderer}, textures:{get:()=>source},
    make:{renderTexture:()=>({
      texture:{has:name=>frames.some(frame=>frame[0]===name),add:(...frame)=>frames.push(frame)},
      draw:(...args)=>draws.push(args),batchDraw:(...args)=>draws.push(args),
      beginDraw(){},endDraw(){},clear(){},destroy(){released++;}
    })},
    add:{image:(x,y,texture,frame)=>Object.assign(new EventEmitter(),{
      x,y,texture,frame,setDepth(depth){this.depth=depth;return this;},
      setScale(scale){this.scale=scale;return this;}
    })}
  };
  return {scene,renderer,draws,frames,released:()=>released};
}

test('같은 지면은 텍스처를 공유하고 마지막 타일을 제거하면 복원 구독도 해제한다',()=>{
  const {scene,renderer,draws,released}=fixture();
  const panel=()=>({preUpdate(){},setScale(){return this;},destroy(){}});
  const tile=(x,y=0)=>cachedGroundTile(scene,[{x,y:y-20},{x:x+40,y:0},{x,y:20},{x:x-40,y:0}],
    'soil',x,{tileWidth:80,tileHeight:40},panel);
  const first=tile(0), second=tile(80);
  assert.equal(tile(160,5),null);
  assert.equal(first.texture,second.texture);
  assert.equal(second.depth,80);
  scene.events.emit('prerender');
  assert.equal(draws.length,1);
  first.emit('destroy');
  renderer.emit('restorewebgl');
  scene.events.emit('prerender');
  assert.equal(draws.length,2);
  second.emit('destroy');
  assert.equal(released(),1);
  assert.equal(renderer.listenerCount('restorewebgl'),0);
  assert.notEqual(tile(0).texture,first.texture);
});

test('소수 좌표의 지면은 캐시 가장자리를 한 픽셀씩 겹쳐도 중심과 원본 프레임을 유지한다',()=>{
  const panel=()=>({preUpdate(){},setScale(){return this;},destroy(){}});
  for(const height of [24,40,64]){
    const {scene,frames}=fixture();
    const x=305.25,y=70.5;
    const points=[{x,y:y-height/2},{x:x+height,y},{x,y:y+height/2},{x:x-height,y}];
    const tile=cachedGroundTile(scene,points,'soil',1,{tileWidth:2*height,tileHeight:height},panel);
    assert.deepEqual([tile.x,tile.y],[x,y]);
    assert.deepEqual(frames.at(-1).slice(-2),[4*height,2*height]);
    assert.equal(tile.scale*2*height,height+1);
  }
});

test('그림자 조각의 좌표와 깊이를 유지하며 미지원 환경은 원본을 사용한다',()=>{
  const {scene,renderer,draws,frames,released}=fixture();
  const graphics=[1,3].map(depth=>({depth,setScale(){},removeFromDisplayList(){this.hidden=true;},destroy(){this.done=true;}}));
  const centers=[{x:40,y:20},{x:80,y:40}];
  assert.equal(cacheShadowTiles({},graphics,centers,80,40),graphics);
  assert.equal(cacheShadowTiles(scene,graphics,centers,4096,40),graphics);
  const tiles=cacheShadowTiles(scene,graphics,centers,80,40);
  assert.deepEqual(tiles.map(t=>[t.x,t.y,t.depth]),[[40,20,1],[80,40,3]]);
  scene.events.emit('prerender');
  assert.equal(frames.length,2);
  assert.ok(graphics.every(g=>g.hidden));
  renderer.emit('restorewebgl');
  scene.events.emit('prerender');
  assert.equal(draws.length,4);
  tiles.forEach(tile=>tile.emit('destroy'));
  assert.ok(graphics.every(g=>g.done));
  assert.equal(released(),1);
});

test('지면과 여러 건물의 그림자가 한 페이지를 사용하고 빈 칸만 재사용한다',()=>{
  const {scene,frames,draws,released}=fixture();
  const panel=()=>({preUpdate(){},setScale(){return this;},destroy(){}});
  const ground=cachedGroundTile(scene,[{x:0,y:-20},{x:40,y:0},{x:0,y:20},{x:-40,y:0}],
    'soil',1,{tileWidth:80,tileHeight:40},panel);
  const shadow=depth=>cacheShadowTiles(scene,[{depth,setScale(){},removeFromDisplayList(){},destroy(){}}],
    [{x:80,y:40}],80,40)[0];
  const first=shadow(2),second=shadow(3);
  assert.equal(first.scale,0.5);
  assert.ok(ground.scale>first.scale);
  assert.equal(first.texture,ground.texture);
  assert.equal(first.texture,second.texture);
  assert.notEqual(first.frame,second.frame);
  assert.equal(scene.events.listenerCount('prerender'),1);
  scene.events.emit('prerender');
  scene.events.emit('prerender');
  assert.equal(draws.length,3);
  first.emit('destroy');
  const third=shadow(4);
  assert.equal(first.frame,third.frame);
  assert.equal(frames.length,3);
  for(const tile of [ground,second,third])tile.emit('destroy');
  assert.equal(released(),1);
  assert.equal(scene.events.listenerCount('prerender'),0);
});

test('페이지가 가득 차면 다음 장을 쓰고 남은 장만 복원한다',()=>{
  const {scene,renderer,draws,released}=fixture();
  const graphics=Array.from({length:3},()=>({setScale(){},removeFromDisplayList(){},destroy(){}}));
  const tiles=cacheShadowTiles(scene,graphics,graphics.map(()=>({x:0,y:0})),800,400);
  assert.equal(tiles[0].texture,tiles[1].texture);
  assert.notEqual(tiles[1].texture,tiles[2].texture);
  scene.events.emit('prerender');
  tiles[0].emit('destroy');
  tiles[1].emit('destroy');
  assert.equal(released(),1);
  renderer.emit('restorewebgl');
  scene.events.emit('prerender');
  assert.equal(draws.length,4);
  tiles[2].emit('destroy');
  assert.equal(renderer.listenerCount('restorewebgl'),0);
});

test('고정 타일은 카메라 밖에서만 제외하고 이동 후 재사용한다',()=>{
  const {scene,draws}=fixture();
  const addImage=scene.add.image;
  scene.add.image=(...args)=>Object.assign(addImage(...args),{visible:true,willRender(){return this.visible;}});
  const shadow={depth:1,setScale(){},removeFromDisplayList(){},destroy(){}};
  const [tile]=cacheShadowTiles(scene,[shadow],[{x:100,y:50}],80,40);
  scene.events.emit('prerender');
  const camera={zoom:1,worldView:{left:0,top:0,right:55,bottom:60}};
  assert.equal(tile.willRender(camera),false);
  camera.worldView.right=61;
  assert.equal(tile.willRender(camera),true);
  tile.visible=false;
  assert.equal(tile.willRender(camera),false);
  assert.equal(draws.length,1);
  tile.emit('destroy');
});

test('전투 격자는 칸별 위치와 깊이를 유지하고 같은 색과 크기는 한 번만 그린다',()=>{
  const {scene,draws,released,renderer}=fixture();
  const strokes=[];
  scene.make.graphics=()=>({
    lineStyle(){},strokePoints(points){strokes.push(points);},setScale(){return this;},destroy(){}
  });
  const grid=(x,color)=>drawBattleGridTile(scene,{x,y:20},{width:80,height:40},color,x+1);
  const left=grid(0,1), right=grid(80,1), other=grid(160,2);
  assert.equal(left.texture,right.texture);
  assert.notEqual(left.texture,other.texture);
  assert.deepEqual([right.x,right.y,right.depth],[80,20,81]);
  scene.events.emit('prerender');
  assert.equal(draws.length,2);
  assert.deepEqual(strokes[0],[{x:0,y:-20},{x:40,y:0},{x:0,y:20},{x:-40,y:0}]);
  left.emit('destroy');
  assert.equal(released(),0);
  renderer.emit('restorewebgl');
  scene.events.emit('prerender');
  assert.equal(draws.length,4);
  right.emit('destroy');
  other.emit('destroy');
  assert.equal(released(),2);
});

for (const renderKind of ['field','battle']) {
  test(renderKind+' 평지와 소품 그림자가 한 장을 쓰고 제거 뒤에 자원을 반납한다',()=>{
    const {scene,draws,released}=fixture();
    const surface={renderKind,columns:5,rows:5};
    const position={column:2,row:2};
    const options={...resolveMapRenderOptions(surface),shadowSurface:surface,groundDepth:100};
    scene.textures.exists=()=>true;
    scene.add.mesh=()=>({setOrtho(){},setDepth(){},preUpdate(){},setScale(){return this;},destroy(){}});
    scene.add.graphics=()=>({
      setDepth(depth){this.depth=depth;return this;},fillStyle(){},fillPoints(){},setScale(){},removeFromDisplayList(){},destroy(){}
    });
    const images=[];
    const addImage=scene.add.image;
    scene.add.image=(...args)=>{
      const image=addImage(...args);
      image.destroy=()=>image.emit('destroy');
      images.push(image);
      return image;
    };
    const [ground]=drawFieldCellObjects(scene,position,surface,options,{ground:'soil'},100,false);
    const shadow=drawBillboardContactShadow(scene,{kind:'billboard',position,tileAnchor:'center'},ground,150,options);
    assert.ok(images.length>1);
    assert.ok(images.every(image=>image.texture===ground.texture));
    scene.events.emit('prerender');
    assert.equal(draws.length,images.length);
    shadow.destroy();
    assert.equal(released(),0);
    ground.destroy();
    assert.equal(released(),1);
  });
}

function reliefScene(){
 const {scene}=fixture();
 scene.scale={displayScale:{x:1}};
 scene.cameras={main:{zoom:1}};
 scene.textures={exists:()=>true,get:()=>({getSourceImage:()=>({width:64,height:64})})};
 scene.add.graphics=()=>Object.assign(new EventEmitter(),{
  setDepth(){return this;},clear(){},lineStyle(){},lineBetween(){}
 });
 scene.add.mesh=(x,y,key,frame,points)=>({
  type:'Mesh',key,points,vertices:Array.from({length:points.length/2},()=>({color:0xffffff})),
  data:new Map(),setData(k,v){this.data.set(k,v);},getData(k){return this.data.get(k);},
  setDepth(){},setOrtho(){}
 });
 return scene;
}

test('한 단 측면은 지면과 주변광을 공유하고 두 단 절벽과 가림 영역을 유지한다',()=>{
 const scene=reliefScene();
 const surface={columns:3,rows:3,elevations:[[2,2,2],[2,2,1],[2,0,2]],ambientTint:'#80c0ff'};
 const metrics={tileWidth:80,tileHeight:40,elevationHeight:10,baseThickness:8,groundDepth:5};
 const panels=drawFieldCellObjects(scene,{column:1,row:1},surface,metrics,{ground:'grass',cliff:'rock'},5)
  .filter(p=>p.type==='Mesh');
 assert.deepEqual(panels.map(p=>p.key),['grass','rock','grass']);
 const [step,wall,ground]=panels;
 assert.equal(step.vertices[0].color,0x78b4f0);
 assert.equal(step.vertices[2].color,0x547fa8);
 assert.equal(wall.vertices[0].color,0x80c0ff);
 assert.equal(wall.vertices[2].color,0x6496c7);
 assert.equal(ground.vertices[0].color,0x80c0ff);
 assert.equal(step.getData('fieldOcclusionBaseAlpha'),1);
 assert.equal(step.getData('fieldOcclusionCellSources').length,3);
});

test('경사 끝 삼각면은 지면 재질로 이어지고 아래쪽 그늘은 바닥과 덧씌운 재질 양쪽에 적용된다',()=>{
 const scene=reliefScene();
 const surface={columns:3,rows:3,elevations:[[2,2,2],[2,2,1],[2,0,2]],
  terrainRelief:{smoothSteps:true,stepRiseRatio:0,cliffShadow:.32,levelMaterials:[]}};
 const metrics={tileWidth:80,tileHeight:40,elevationHeight:10,baseThickness:0,groundDepth:5};
 const textures={ground:'grass',cliff:'rock',underlay:'soil'};
 const meshes=(column,row)=>drawFieldCellObjects(scene,{column,row},surface,metrics,textures,5)
  .filter(p=>p.type==='Mesh');
 const upper=meshes(1,1);
 assert.deepEqual(upper.map(panel=>panel.key),['soil','rock','soil','grass']);
 assert.equal(upper[0].vertices[2].color,0xa8a8a8);
 const lower=meshes(1,2);
 assert.deepEqual(lower.map(panel=>panel.key),['soil','grass']);
 for(const panel of lower)assert.ok(panel.vertices.every(vertex=>vertex.color===0xd6d6d6));
});

test('곡선 모서리에서 한 단은 지면 재질로 잇고 높은 벽은 덮임이 사라진다',()=>{
 const scene=reliefScene();
 const surface={columns:3,rows:3,terrainRows:['ggg','ggg','ggg'],terrainCodes:{g:'grass'},
  terrainRelief:{smoothSteps:true,stepRiseRatio:.375,levelMaterials:[],cornerRadius:.115,
   edgeMaterials:{grass:{cover:.6,shade:.25}}}};
 const metrics={tileWidth:80,tileHeight:40,elevationHeight:10,baseThickness:0,groundDepth:5};
 const draw=height=>drawFieldCellObjects(scene,{column:1,row:1},
  {...surface,elevations:[[0,0,0],[0,height,0],[0,0,0]]},metrics,{ground:'grass',cliff:'rock'},5)
  .filter(panel=>panel.type==='Mesh');
 const steps=draw(1);
 assert.deepEqual(steps.map(panel=>panel.key),['grass','grass','grass']);
 assert.equal(steps[0].vertices[2].color,0xbfbfbf);
 assert.ok(steps.every(panel=>panel.vertices.length>6&&panel.points.every(Number.isFinite)));
 const cliffs=draw(3);
 assert.deepEqual(cliffs.map(panel=>panel.key),['rock','grass','rock','grass','grass']);
 assert.equal(cliffs[1].vertices[0].alpha,.86);
 assert.equal(cliffs[1].vertices[2].alpha,0);
});
