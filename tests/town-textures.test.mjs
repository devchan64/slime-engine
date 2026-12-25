import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {townGround, townShadowTiles} from '../src/field/adapters/town-textures.mjs';

function fixture() {
  const renderer = Object.assign(new EventEmitter(), {gl:{}});
  const source = {};
  const draws = [];
  const frames = [];
  let released = 0;
  const scene = {
    game:{renderer}, textures:{get:()=>source},
    make:{renderTexture:()=>({
      texture:{add:(...frame)=>frames.push(frame)},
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
  const tile=(x,y=0)=>townGround(scene,[{x,y:y-20},{x:x+40,y:0},{x,y:20},{x:x-40,y:0}],
    'soil',x,{tileWidth:80,tileHeight:40},panel);
  const first=tile(0), second=tile(80);
  assert.equal(tile(160,5),null);
  assert.equal(first.texture,second.texture);
  assert.equal(second.depth,80);
  assert.equal(draws.length,1);
  first.emit('destroy');
  renderer.emit('restorewebgl');
  assert.equal(draws.length,2);
  second.emit('destroy');
  assert.equal(released(),1);
  assert.equal(renderer.listenerCount('restorewebgl'),0);
  assert.notEqual(tile(0).texture,first.texture);
});

test('그림자 조각의 좌표와 깊이를 유지하며 미지원 환경은 원본을 사용한다',()=>{
  const {scene,renderer,draws,frames,released}=fixture();
  const graphics=[1,3].map(depth=>({depth,setScale(){},removeFromDisplayList(){this.hidden=true;},destroy(){this.done=true;}}));
  const centers=[{x:40,y:20},{x:80,y:40}];
  assert.equal(townShadowTiles({},graphics,centers,80,40),graphics);
  assert.equal(townShadowTiles(scene,graphics,centers,4096,40),graphics);
  const tiles=townShadowTiles(scene,graphics,centers,80,40);
  assert.deepEqual(tiles.map(t=>[t.x,t.y,t.depth]),[[40,20,1],[80,40,3]]);
  assert.equal(frames.length,2);
  assert.ok(graphics.every(g=>g.hidden));
  renderer.emit('restorewebgl');
  assert.equal(draws.length,4);
  tiles.forEach(tile=>tile.emit('destroy'));
  assert.ok(graphics.every(g=>g.done));
  assert.equal(released(),1);
});
