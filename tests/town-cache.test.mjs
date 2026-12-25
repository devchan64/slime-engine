import test from 'node:test';
import assert from 'node:assert/strict';
import {TerrainWindowCache, terrainWindow} from '@slime/engine/camera/viewport';
import {project} from '@slime/engine/camera/elevation';
import {cacheStaticGraphicBounds} from '../src/field/adapters/static-graphics.mjs';

test('마을 그림자는 카메라별 경계를 검사하고 기존 가시성 및 회전 화면을 보존한다',()=>{
  const graphic = {visible:true,willRender(){return this.visible;}};
  const points = [{x:100,y:20},{x:120,y:40}];
  cacheStaticGraphicBounds(graphic,points);
  points.length=0;
  const camera={worldView:{left:0,top:0,right:95,bottom:100},zoom:1};
  assert.equal(graphic.willRender(camera),false);
  assert.equal(graphic.willRender({...camera,rotation:1}),true);
  camera.worldView.right=99;
  assert.equal(graphic.willRender(camera),true);
  graphic.visible=false;
  assert.equal(graphic.willRender(camera),false);
});

test('마을 평지 창은 화면과 겹치는 셀을 유지하고 사각 창 모서리 생성을 줄인다',()=>{
  const map={columns:80,rows:80,safeTown:true};
  const center=project({column:36,row:33},map);
  const bounds={left:center.x-400,right:center.x+400,top:center.y-300,bottom:center.y+300};
  const tiles=terrainWindow(map,{min:0,max:0},bounds);
  const live=new Set();
  const cache=new TerrainWindowCache((x,y)=>{
    const key=x+','+y;
    assert.ok(!live.has(key));
    live.add(key);
    return key;
  }, key=>live.delete(key));
  cache.sync(tiles);
  cache.sync({...tiles});
  assert.ok(live.size<(tiles.lastColumn-tiles.firstColumn+1)*(tiles.lastRow-tiles.firstRow+1));
  for(let row=0;row<map.rows;row++)for(let column=0;column<map.columns;column++){
    const point=project({column,row},map);
    if(Math.abs(point.x-center.x)<=440 && Math.abs(point.y-center.y)<=320)
      assert.ok(live.has(column+','+row));
  }
  assert.equal(terrainWindow(map,{min:0,max:1},bounds).diagonals,undefined);
  for(const surface of [{...map,safeTown:false},{columns:80,rows:80}]){
    assert.deepEqual(terrainWindow(surface,{min:0,max:0},bounds),tiles);
    assert.equal(terrainWindow({...surface,bridges:[{}]},{min:0,max:0},bounds).diagonals,undefined);
  }
  cache.clear();
  assert.equal(live.size,0);
});

test('셀 생성 실패 뒤 이전 창으로 돌아오면 폐기된 셀을 복구한다',()=>{
  const live=new Set();
  const cache=new TerrainWindowCache(x=>{
    if(x===1)throw Error('생성 실패');
    live.add(x);
    return x;
  },x=>live.delete(x));
  const first={firstColumn:0,lastColumn:0,firstRow:0,lastRow:0};
  cache.sync(first);
  assert.throws(()=>cache.sync({...first,firstColumn:1,lastColumn:1}));
  cache.sync(first);
  assert.deepEqual([...live],[0]);
});
