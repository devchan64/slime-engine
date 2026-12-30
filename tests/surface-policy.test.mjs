import test from 'node:test';
import assert from 'node:assert/strict';
import {findSurfaceStair,readRoadSurfaceVertexHeight} from '@slime/engine/surface';
import {elevationTileAt} from '@slime/engine/camera/elevation';
import {resolveGuardDisplayPlacement} from '@slime/engine/field';
import {resolveBridgeTextureKeys} from '@slime/engine/field/bridge-geometry';

test('폐기된 계단 목록과 색인은 평지의 선택과 경비센터 배치를 바꾸지 않는다',()=>{
  const cell={column:0,row:0}, gate={column:2,row:0};
  const map={columns:3,rows:2,terrainRows:['ggp','ggp'],terrainCodes:{g:'grass',p:'road'}};
  const stair={cell,lower:{column:1,row:0}};
  const expected=resolveGuardDisplayPlacement(gate,map);
  for(const metadata of [{elevationTiles:[stair]},{elevationTileIndex:new Map([['0,0',stair]])}]){
    const legacy={...map,...metadata};
    assert.equal(findSurfaceStair(cell,legacy),undefined);
    assert.equal(elevationTileAt(cell,legacy),undefined);
    assert.deepEqual(resolveGuardDisplayPlacement(gate,legacy),expected);
  }
});
test('도로 보정과 교량 텍스처는 소비자가 지정한다',()=>{
  const map={columns:2,rows:1,terrainRows:['pp'],terrainCodes:{p:'paving'},elevations:[[1,0]]};
  const height=surface=>readRoadSurfaceVertexHeight({column:0,row:0},.5,.5,surface);
  assert.equal(height(map),1);
  assert.equal(height({...map,smoothPavedRoads:true}),.5);
  assert.deepEqual(resolveBridgeTextureKeys('stone',{stone:'deck',connection:'joint'}),['deck','joint']);
});


import {DEFAULT_TERRAIN_RELIEF,buildSurfaceCliffs,FIELD_RENDER_METRICS as metrics,readSurfaceHeight} from '@slime/engine/surface';
import {buildElevationBorders,groundCornerLight,buildFieldCellGeometry} from '../src/field/terrain.mjs';
import {rotatedSurface,toView} from '@slime/engine/camera/rotation';

const relief={smoothSteps:true,stepRiseRatio:0,cliffShadow:.32,levelMaterials:['water']};
const slope={columns:2,rows:2,elevations:[[1,0],[1,0]],terrainRelief:relief};
const origin={column:0,row:0};

test('네 방향에서 한 단 경사의 양쪽 정점이 일치하고 가짜 측벽과 단차 선을 남기지 않는다',()=>{
 for(let rotation=0;rotation<4;rotation++){
  const view=rotatedSurface(slope,rotation);
  const upper=toView(origin,slope,rotation);
  assert.equal(readSurfaceHeight(upper,view),1);
  assert.deepEqual(buildElevationBorders(upper,view),[]);
  const ground=buildFieldCellGeometry(upper,view).find(face=>face.top);
  assert.ok(ground.points.every(p=>Number.isFinite(p.y)));
 }
 assert.equal(readRoadSurfaceVertexHeight(origin,.5,.5,slope),.5);
 assert.equal(readRoadSurfaceVertexHeight({column:1,row:0},-.5,.5,slope),.5);
 assert.deepEqual(buildSurfaceCliffs(origin,slope,metrics),[]);
 assert.equal(groundCornerLight({column:1,row:0},slope,metrics),undefined);
});

test('물가·교량·세 높이가 만나는 모서리는 보정에서 제외한다',()=>{
 const water={...slope,terrainRows:['gw','gg'],terrainCodes:{w:'water'}};
 const bridge={...slope,columns:3,bridges:[{start:origin,end:{column:2,row:0},elevation:1}]};
 for(const surface of [water,bridge,{...slope,elevations:[[1,0],[2,0]]}]){
  assert.equal(readRoadSurfaceVertexHeight(origin,.5,.5,surface),1);
  assert.equal(readRoadSurfaceVertexHeight({column:1,row:0},-.5,.5,surface),0);
 }
});

test('절벽 아래 음영은 높이에 비례하고 모서리에서 중첩되지 않으며 회전과 함께 이동한다',()=>{
 const surface={...slope,elevations:[[4,2],[4,0]]};
 const cell={column:1,row:1};
 assert.deepEqual(groundCornerLight(cell,surface,metrics).map(x=>Math.round(x*100)),[68,84,100,68]);
 for(let rotation=0;rotation<4;rotation++){
  const view=rotatedSurface(surface,rotation);
  assert.deepEqual(groundCornerLight(toView(cell,surface,rotation),view,metrics),
   groundCornerLight(cell,surface,{...metrics,rotation}));
 }
 assert.equal(groundCornerLight(origin,surface,metrics),undefined);
 assert.equal(groundCornerLight(cell,{...surface,terrainRelief:undefined},metrics),undefined);
});

test('꺾이는 한 단의 양쪽 측면은 높이가 같고 같은 층은 틈 없이 이어진다',()=>{
 const surface={columns:2,rows:2,elevations:[[1,0],[0,0]],terrainRelief:{...relief,stepRiseRatio:.375}};
 const corner=(column,row)=>readRoadSurfaceVertexHeight({column,row},.5-column,.5-row,surface);
 assert.equal(corner(0,0)-corner(1,0),.375);
 assert.equal(corner(0,0)-corner(0,1),.375);
 assert.equal(corner(1,1),corner(0,1));
 for(const [ratio,expected] of [[-1,0],[2,1],[NaN,0]]){
  surface.terrainRelief.stepRiseRatio=ratio;
  assert.equal(corner(0,0)-corner(0,1),expected);
 }
});

test('단차 비율이 생략된 지면도 공용 기본값을 따르고 명시한 0은 연속 경사를 유지한다',()=>{
 const terrainRelief={smoothSteps:true,cliffShadow:.32,levelMaterials:[]};
 const surface={...slope,terrainRelief};
 const rise=map=>readRoadSurfaceVertexHeight(origin,.5,.5,map)
  -readRoadSurfaceVertexHeight({column:1,row:0},-.5,.5,map);
 assert.equal(rise(surface),DEFAULT_TERRAIN_RELIEF.stepRiseRatio);
 assert.equal(rise(slope),0);
});

test('공용 단차는 네 칸의 모든 한 단 배치에서 회전해도 같은 모서리 높이를 유지한다',()=>{
 const terrainRelief={...DEFAULT_TERRAIN_RELIEF,levelMaterials:[]};
 const cells=[origin,{column:1,row:0},{column:0,row:1},{column:1,row:1}];
 // 중앙 꼭짓점에 닿는 네 칸의 높낮이를 조합해 안쪽 꺾임과 대각선도 검사한다.
 for(let mask=1;mask<15;mask++){
  const heights=cells.map((_,index)=>(mask>>index)&1);
  const surface={columns:2,rows:2,elevations:[heights.slice(0,2),heights.slice(2)],terrainRelief};
  const mean=heights.reduce((sum,height)=>sum+height,0)/cells.length;
  for(let rotation=0;rotation<4;rotation++){
   const view=rotatedSurface(surface,rotation);
   cells.forEach((cell,index)=>{
    const position=toView(cell,surface,rotation);
    const corner=readRoadSurfaceVertexHeight(position,.5-position.column,.5-position.row,view);
    assert.equal(corner,mean+(heights[index]-mean)*.375);
    assert.equal(readSurfaceHeight(position,view),heights[index]);
   });
  }
 }
});

test('길 옆 한 칸의 평탄한 갓길에서는 재질 경계가 아닌 실제 높이차에만 단차선을 그린다',()=>{
 const surface={
  columns:3,rows:3,elevations:[[0,0,0],[1,1,1],[1,1,1]],
  terrainRows:['mmm','mmm','rrr'],terrainCodes:{m:'mud',r:'dirt-road'},
  terrainRelief:{...DEFAULT_TERRAIN_RELIEF,levelMaterials:[]},
 };
 for(let rotation=0;rotation<4;rotation++){
  const view=rotatedSurface(surface,rotation);
  const bordersAt=row=>buildElevationBorders(toView({column:1,row},surface,rotation),view);
  assert.deepEqual(bordersAt(0),[]);
  assert.deepEqual(bordersAt(2),[]);
  const shoulder=bordersAt(1);
  assert.equal(shoulder.length,1);
  assert.equal(shoulder[0].drop,1);
  assert.equal(shoulder[0].side,rotation);
 }
});
